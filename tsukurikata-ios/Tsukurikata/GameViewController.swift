import UIKit
import WebKit
import AVFoundation
import StoreKit

/// ゲームを動かす画面。ページからの知らせ（セーブ・再生中かどうか・エラー）を受けて、アプリ側の処理をする
final class GameViewController: UIViewController {
    private var webView: WKWebView!
    private let saves = SaveStore()
    /// CIの動作確認用：起動引数 -selftest のとき、ページの中で数秒ぶんの演奏を書き出して結果を出力し、終了する
    private let selfTest = ProcessInfo.processInfo.arguments.contains("-selftest")
    private let tapFeedback = UIImpactFeedbackGenerator(style: .light)
    private let resultFeedback = UINotificationFeedbackGenerator()
    private var audioPlaying = false
    /// ほかのアプリやホーム画面へ移ったか。戻ったときに音の準備をやり直す
    private var wentAway = false
    private var audioObservers: [NSObjectProtocol] = []
    /// 録音の保存：ページから少しずつ届く WAV をためておく
    private var incoming: (id: String, url: URL, handle: FileHandle)?
    /// Game Center の実績（セルフテストでは使わない）
    private lazy var gameCenter = GameCenter(host: self)
    /// 全曲パック（ページを読み込む前に作る）
    private var pass: PiecePass!
    /// 利用状況の記録（ページを読み込む前に作る。セルフテストでは使わない）
    private var stats: Stats!
    /// iCloudのセーブ（ページが頼むまで動かない。セルフテストでは使わない）
    private lazy var cloud = CloudSave { [weak self] js in self?.webView.evaluateJavaScript(js, completionHandler: nil) }

    override func loadView() {
        // WebKitが音を作り始める前に準備し、再生開始後に出力を切り替えない。
        prepareAudioSession()
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(folder: "Game/tsukurikata"), forURLScheme: BundleSchemeHandler.scheme)
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsInlineMediaPlayback = true

        let content = config.userContentController
        content.addUserScript(WKUserScript(source: saves.restoreScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        content.addUserScript(WKUserScript(source: Self.errorReporter, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        content.addUserScript(WKUserScript(source: Self.launchScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if selfTest, let url = Bundle.main.url(forResource: "selftest", withExtension: "js"),
           let js = try? String(contentsOf: url, encoding: .utf8) {
            content.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        content.add(MessageProxy(self), name: "native")

        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.scrollView.delegate = self
        // ノッチやホームバーの余白はページ側（CSSの safe-area）で取る
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false
        webView.allowsLinkPreview = false
        webView.isOpaque = false
        webView.backgroundColor = UIColor(named: "Paper")
        webView.scrollView.backgroundColor = UIColor(named: "Paper")
        #if DEBUG
        if #available(iOS 16.4, *) { webView.isInspectable = true }   // MacのSafariの「開発」メニューから中身を調べられる
        #endif
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        observeAudioSession()
        stats = Stats(saves: saves)
        pass = PiecePass(saves: saves) { [weak self] state in self?.tellPass(state) }
        webView.load(URLRequest(url: BundleSchemeHandler.startURL))
        if !selfTest {
            gameCenter.onAvailability = { [weak self] on in self?.tellGameCenter(on) }
            gameCenter.start()
        }
        if selfTest {
            DispatchQueue.main.asyncAfter(deadline: .now() + 420) { Self.finishSelfTest(ok: false, detail: "timeout") }
        }
    }

    fileprivate func receive(_ body: Any) {
        guard let msg = body as? [String: Any], let type = msg["type"] as? String else { return }
        switch type {
        case "save":
            if let items = msg["data"] as? [String: String] { saves.save(items) }
        case "playing":
            audioPlaying = (msg["on"] as? Bool) == true
            if audioPlaying { logAudioState(reason: "play") }
            // 演奏を聴いているあいだは画面を暗くしない（画面がロックされると音が止まるため）
            UIApplication.shared.isIdleTimerDisabled = audioPlaying
        case "haptic":
            switch msg["kind"] as? String {
            case "success": resultFeedback.notificationOccurred(.success)
            case "warning": resultFeedback.notificationOccurred(.warning)
            default: tapFeedback.impactOccurred()
            }
        case "gc":
            guard !selfTest else { break }
            gameCenter.report(msg["ids"] as? [String] ?? [])
            tellGameCenter(gameCenter.available)
        case "pass":
            pass.handle(msg["act"] as? String ?? "state")
        case "stat":
            guard !selfTest, let name = msg["name"] as? String else { break }
            stats.record(name, props: msg["props"] as? [String: Any] ?? [:], lang: msg["lang"] as? String ?? "")
        case "stats":
            // 日誌の設定「利用状況を送る」：on があれば変え、いまの状態をページへ知らせる
            if let on = msg["on"] as? Bool { stats.setOn(on) }
            webView.evaluateJavaScript("if(typeof onStats==='function')onStats(\(stats.isOn))", completionHandler: nil)
        case "cloud":
            if !selfTest { cloud.handle(msg) }
        case "gcshow":
            if !selfTest { gameCenter.show() }
        case "review":
            requestReview(reason: msg["reason"] as? String ?? "")
        case "file":
            receiveFile(msg)
        case "log":
            Self.output("[web] \(msg["msg"] ?? "")")
        case "selftest":
            Self.finishSelfTest(ok: (msg["ok"] as? Bool) == true, detail: "\(msg["detail"] ?? "")")
        default:
            break
        }
    }

    /// 全曲パックの状態をページへ知らせる
    private func tellPass(_ state: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: state), let json = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("if(typeof onPiecePass==='function')onPiecePass(\(json))", completionHandler: nil)
    }

    /// 日誌の「Game Centerで見る」を出すかどうかをページへ知らせる
    private func tellGameCenter(_ on: Bool) {
        webView.evaluateJavaScript("if(typeof onGameCenter==='function')onGameCenter(\(on))", completionHandler: nil)
    }

    /// 評価のお願い（Apple標準の窓）。ページが「金賞」「卒業式のあと」の区切りで知らせる。
    /// こちらでは120日に1回までにし、実際に出すかどうかはAppleが決める（1年に3回まで）。演奏中は出さない。
    private static let reviewKey = "reviewAskedAt"
    private func requestReview(reason: String) {
        let last = UserDefaults.standard.double(forKey: Self.reviewKey)
        let now = Date().timeIntervalSince1970
        guard !selfTest, now - last >= 120 * 24 * 60 * 60 else {
            Self.output("REVIEW skip \(reason)")
            return
        }
        // 次の画面が出てから、少し間をおいて出す
        Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 1_200_000_000)
            guard let self, !self.audioPlaying, UIApplication.shared.applicationState == .active,
                  let scene = self.view.window?.windowScene else { return }
            UserDefaults.standard.set(now, forKey: Self.reviewKey)
            AppStore.requestReview(in: scene)
            Self.output("REVIEW ask \(reason)")
        }
    }

    deinit {
        for observer in audioObservers { NotificationCenter.default.removeObserver(observer) }
    }

    /// 再生中のsetCategory・setActiveはWebKitを中断させるため、ページの音がないとき（開く前と、renewAudioで閉じたあと）だけ行う。
    private func prepareAudioSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            if session.category != .playback || session.mode != .default {
                try session.setCategory(.playback, mode: .default)
            }
            try session.setActive(true)
            logAudioState(reason: "prepared-before-web")
        } catch {
            Self.output("AUDIO prepare failed \(error.localizedDescription)")
        }
    }

    private func logAudioState(reason: String) {
        // 出力先の個人名などは記録せず、種類と音量だけを診断へ残す。
        let session = AVAudioSession.sharedInstance()
        let ports = session.currentRoute.outputs.map { $0.portType.rawValue }.joined(separator: ",")
        Self.output("AUDIO \(reason) category=\(session.category.rawValue) volume=\(session.outputVolume) ports=\(ports)")
    }

    private func resumeWebAudio(reason: String) {
        guard audioPlaying, UIApplication.shared.applicationState == .active else { return }
        logAudioState(reason: reason)
        webView.evaluateJavaScript("if(typeof E!=='undefined' && E.ac && E.pb && !E.pb.ended && E.ac.state!=='running'){E.ac.resume().catch(function(e){nativePost({type:'log',msg:'audio resume: '+e.message});});}", completionHandler: nil)
    }

    /// 離れて戻ったときや電話のあと：ページの音を閉じる → 音の準備をやり直す → ページが新しく作る（続きから鳴らす）。
    /// この順番なら、鳴っている音を準備のやり直しで切ることがない。
    private func renewAudio(reason: String, play: Bool) {
        webView.evaluateJavaScript("typeof audioLeave==='function' && audioLeave()") { [weak self] _, _ in
            guard let self, UIApplication.shared.applicationState != .background else { return }
            self.prepareAudioSession()
            self.logAudioState(reason: reason)
            self.webView.evaluateJavaScript("typeof audioBack==='function' && audioBack(\(play))", completionHandler: nil)
        }
    }

    private func observeAudioSession() {
        let center = NotificationCenter.default
        audioObservers.append(center.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self else { return }
            if self.wentAway {
                self.wentAway = false
                self.renewAudio(reason: "return", play: true)
            } else if self.audioPlaying {
                self.resumeWebAudio(reason: "foreground")
            }
        })
        audioObservers.append(center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in
            self?.wentAway = true
        })
        audioObservers.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] notice in
            guard let self, UIApplication.shared.applicationState == .active, !self.wentAway,
                  let kind = notice.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                  kind == AVAudioSession.InterruptionType.ended.rawValue else { return }
            let options = AVAudioSession.InterruptionOptions(rawValue: notice.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0)
            // 電話などが終わったとき、ページの音が止められていたら作り直す。続きを鳴らすのは、システムから再開を許された場合だけ。
            self.webView.evaluateJavaScript("typeof audioBroken==='function' && audioBroken()") { [weak self] broken, _ in
                if (broken as? Bool) == true { self?.renewAudio(reason: "interruption", play: options.contains(.shouldResume)) }
            }
        })
        audioObservers.append(center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self, UIApplication.shared.applicationState == .active else { return }
            self.renewAudio(reason: "media-reset", play: true)
        })
    }

    // MARK: ファイルの保存（録音の WAV は m4a にして、セーブの書き出しはそのまま、共有シートを出す）

    private func receiveFile(_ msg: [String: Any]) {
        guard let id = msg["id"] as? String, let i = msg["i"] as? Int, let n = msg["n"] as? Int,
              let name = msg["name"] as? String, let b64 = msg["data"] as? String,
              let data = Data(base64Encoded: b64) else { return }
        if i == 0 {
            if let old = incoming { try? old.handle.close() }
            let dir = FileManager.default.temporaryDirectory.appendingPathComponent("recordings", isDirectory: true)
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            let safe = name.replacingOccurrences(of: "/", with: "_")
            let url = dir.appendingPathComponent(safe)
            try? FileManager.default.removeItem(at: url)
            FileManager.default.createFile(atPath: url.path, contents: nil)
            guard let handle = try? FileHandle(forWritingTo: url) else { fileDone(false, id: id); return }
            incoming = (id, url, handle)
        }
        guard let file = incoming, file.id == id else { return }
        file.handle.write(data)
        guard i == n - 1 else { return }
        try? file.handle.close()
        incoming = nil
        // 録音（WAV）は m4a にしてから、それ以外（セーブの書き出しなど）はそのまま共有シートへ
        if file.url.pathExtension.lowercased() == "wav" {
            exportM4A(wav: file.url, id: id, title: msg["title"] as? String, artist: msg["artist"] as? String, album: msg["album"] as? String)
        } else {
            deliver(file.url, id: id)
        }
    }

    /// AAC（m4a）にすると WAV の5分の1ほどの大きさになる。題名・学校名・年度も書き込む
    private func exportM4A(wav: URL, id: String, title: String?, artist: String?, album: String?) {
        let out = wav.deletingPathExtension().appendingPathExtension("m4a")
        try? FileManager.default.removeItem(at: out)
        guard let session = AVAssetExportSession(asset: AVURLAsset(url: wav), presetName: AVAssetExportPresetAppleM4A) else {
            deliver(wav, id: id); return
        }
        session.outputURL = out
        session.outputFileType = .m4a
        let tags: [(AVMetadataIdentifier, String?)] = [(.commonIdentifierTitle, title), (.commonIdentifierArtist, artist), (.commonIdentifierAlbumName, album)]
        session.metadata = tags.compactMap { key, value in
            guard let value else { return nil }
            let item = AVMutableMetadataItem()
            item.identifier = key
            item.value = value as NSString
            item.extendedLanguageTag = "und"
            return item
        }
        session.exportAsynchronously { [weak self] in
            let ok = session.status == .completed
            DispatchQueue.main.async {
                if ok { try? FileManager.default.removeItem(at: wav) }
                self?.deliver(ok ? out : wav, id: id)
            }
        }
    }

    private func deliver(_ url: URL, id: String) {
        if selfTest {
            // 動作確認：共有シートは出さず、できたファイルの大きさを記録する
            let size = (try? FileManager.default.attributesOfItem(atPath: url.path)[.size] as? Int) ?? 0
            Self.output("FILE \(url.pathExtension) \(size) bytes")
            fileDone(size > 0, id: id)
            return
        }
        let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let pop = share.popoverPresentationController {
            pop.sourceView = view
            pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 120, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        share.completionWithItemsHandler = { [weak self] _, _, _, _ in self?.fileDone(true, id: id) }
        present(share, animated: true)
    }

    private func fileDone(_ ok: Bool, id: String) {
        // 別のファイルの古い完了通知で、次の保存を終わらせない。
        guard let data = try? JSONSerialization.data(withJSONObject: [ok, id] as [Any]),
              let args = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.onNativeFileDone && window.onNativeFileDone.apply(null, \(args))", completionHandler: nil)
    }

    private static func output(_ line: String) {
        print(line)
        fflush(stdout)
        // 動作確認のときは、CIから読めるようにアプリの書類フォルダにも書く
        if ProcessInfo.processInfo.arguments.contains("-selftest"),
           let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first {
            let file = dir.appendingPathComponent("selftest.txt")
            let old = (try? String(contentsOf: file, encoding: .utf8)) ?? ""
            try? (old + line + "\n").write(to: file, atomically: true, encoding: .utf8)
        }
    }

    private static func finishSelfTest(ok: Bool, detail: String) {
        output("SELFTEST \(ok ? "OK" : "FAIL") \(detail)")
        exit(ok ? 0 : 1)
    }

    /// アプリの中で動いていることと、起動引数（-tab play など。スクリーンショット用）をページに伝える
    private static func launchScript() -> String {
        let tab = UserDefaults.standard.string(forKey: "tab") ?? ""
        let safe = tab.filter { $0.isLetter }
        return "window.TSUKURIKATA_NATIVE = true; window.TSUKURIKATA_LAUNCH = {tab: '\(safe)'};"
    }

    /// ページで起きたエラーをアプリのログに出す
    private static let errorReporter = """
    (function(){
      var post = function(m){ try{ webkit.messageHandlers.native.postMessage({type: 'log', msg: m}); }catch(e){} };
      window.addEventListener('error', function(e){ post('error: ' + e.message + ' (' + String(e.filename || '').split('/').pop() + ':' + e.lineno + ')'); });
      window.addEventListener('unhandledrejection', function(e){ var r = e.reason; post('rejection: ' + (r && r.message ? r.message : String(r))); });
    })();
    """
}

extension GameViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        // ゲームの外へのリンクはSafariで開く
        if let url = action.request.url, url.scheme != BundleSchemeHandler.scheme, url.scheme != "about" {
            if action.navigationType == .linkActivated { UIApplication.shared.open(url) }
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    // メモリ不足などでページの処理が落ちたら読み直す（セーブは残っている）
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }
}

extension GameViewController: UIScrollViewDelegate {
    // ピンチやダブルタップで画面が拡大されないようにする
    func viewForZooming(in scrollView: UIScrollView) -> UIView? { nil }
}

/// WKUserContentController は登録した相手を強く持つので、画面を弱く参照する中継役をはさむ
private final class MessageProxy: NSObject, WKScriptMessageHandler {
    weak var target: GameViewController?

    init(_ target: GameViewController) { self.target = target }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.receive(message.body)
    }
}
