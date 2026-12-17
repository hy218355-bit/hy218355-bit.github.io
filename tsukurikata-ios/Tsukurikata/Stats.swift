import UIKit

/// 利用状況の記録（PostHog。2026年12月17日、オーナーの「入れられる？」「はい」）。1.2.3 から。
/// StudyQuest・雨宿り・ラインエンドと同じ置き場へ送り、全部の記録に app: "tsukurikata" を付けて分ける。追加の部品（SDK）は使わない。
/// - 送るのは `allowed` にある記録と項目だけ。値は数か、決まった英字の言葉だけを通すので、部員や学校の名前・セーブの中身は、まちがってページから来ても送られない
/// - 同じ人かどうかは、端末で作るでたらめな番号だけで見分ける。広告用の識別子は使わない。IPアドレスからの位置の推定も止める
/// - 日誌の設定「利用状況を送る」で止められる。止めたら、ためてある記録と番号を消す（また送るときは新しい番号になる）
/// - 電波がないときは端末にためておき、次に送れるときに送る。送れなくても遊びには何も影響しない
/// - 開発版と TestFlight（Apple の審査も同じ）は is_test_device: true。一度でもそうなった端末は、その後もずっと付ける（数えるときに外す）
final class Stats {
    /// 公開してよいクライアントの鍵（記録を送ることだけができる。ほかのアプリと同じ）
    private static let projectKey = "phc_ApxrGATNL85fW3KkEUbEHHuiYKb7NgKcppRdkthAdo8q"
    private static let place: Set<String> = ["year_no", "month", "phase"]
    static let allowed: [String: Set<String>] = [
        "app_opened": place,
        "month_reached": place,
        "app_left": place.union(["screen"]),
        "pass_seen": place.union(["where"]),
        "pass_buy": place.union(["where"]),
        "pass_result": place.union(["where", "result"]),
    ]
    private static let offKey = "statsOff", idKey = "statsID", dayKey = "statsFirstDay", oldKey = "statsHadSave", testKey = "statsTest"
    private static let maxQueue = 200, maxBatch = 50

    private let defaults = UserDefaults.standard
    private let session: URLSession
    private let file: URL?
    private var queue: [[String: Any]] = []
    private var sending = false
    private var scheduled = false
    private let time: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    /// ページを読み込む前に作る（新しく入れた人のセーブができる前に、前から遊んでいる人かを見るため）
    init(saves: SaveStore) {
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.httpCookieAcceptPolicy = .never
        config.urlCache = nil
        config.timeoutIntervalForRequest = 15
        session = URLSession(configuration: config)
        file = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            .appendingPathComponent("stats.json")
        if Self.buildMode != nil { defaults.set(true, forKey: Self.testKey) }
        if defaults.string(forKey: Self.dayKey) == nil {
            let day = ISO8601DateFormatter()
            day.formatOptions = [.withFullDate]
            day.timeZone = .current
            defaults.set(day.string(from: Date()), forKey: Self.dayKey)
            defaults.set(!saves.load().isEmpty, forKey: Self.oldKey)
        }
        if isOn, let file, let data = try? Data(contentsOf: file), let old = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] {
            queue = old
        }
    }

    var isOn: Bool { !defaults.bool(forKey: Self.offKey) }

    func setOn(_ on: Bool) {
        defaults.set(!on, forKey: Self.offKey)
        guard !on else { return }
        queue = []
        defaults.removeObject(forKey: Self.idKey)
        if let file { try? FileManager.default.removeItem(at: file) }
    }

    /// ページからの記録。一覧にないもの・決まった形でない値は捨てる
    func record(_ name: String, props: [String: Any], lang: String) {
        guard isOn, let keys = Self.allowed[name] else { return }
        var out = base(lang: lang)
        for (key, value) in props where keys.contains(key) {
            if let word = value as? String { if Self.isWord(word) { out[key] = word } }
            else if let n = value as? Int, (0...999).contains(n) { out[key] = n }
        }
        queue.append(["event": name, "uuid": UUID().uuidString.lowercased(), "distinct_id": id, "timestamp": time.string(from: Date()), "properties": out])
        if queue.count > Self.maxQueue { queue.removeFirst(queue.count - Self.maxQueue) }
        store()
        // アプリを離れるときはすぐに、それ以外は少しまとめてから送る
        if name == "app_left" { flush() } else { later() }
    }

    private static func isWord(_ s: String) -> Bool {
        (1...16).contains(s.utf8.count) && s.utf8.allSatisfy { (65...90).contains($0) || (97...122).contains($0) || $0 == 45 || $0 == 95 }
    }

    private var id: String {
        if let old = defaults.string(forKey: Self.idKey) { return old }
        let new = UUID().uuidString.lowercased()
        defaults.set(new, forKey: Self.idKey)
        return new
    }

    private func base(lang: String) -> [String: Any] {
        let info = Bundle.main.infoDictionary ?? [:]
        var out: [String: Any] = [
            "app": "tsukurikata",
            "app_version": info["CFBundleShortVersionString"] as? String ?? "",
            "app_build": info["CFBundleVersion"] as? String ?? "",
            "device": Self.device,
            "first_day": defaults.string(forKey: Self.dayKey) ?? "",
            "had_save": defaults.bool(forKey: Self.oldKey),
            "$process_person_profile": false,   // 人ごとのページを作らない
            "$geoip_disable": true,             // IPアドレスから位置を推定しない
            "$ip": "0.0.0.0",                   // 記録にIPアドレスを残さない
        ]
        if Self.isWord(lang) { out["lang"] = lang }
        if defaults.bool(forKey: Self.testKey) { out["is_test_device"] = true }
        if let mode = Self.buildMode { out["build_mode"] = mode }
        return out
    }

    private static var device: String {
        if ProcessInfo.processInfo.isiOSAppOnMac { return "mac" }
        return UIDevice.current.userInterfaceIdiom == .pad ? "ipad" : "iphone"
    }

    /// 開発版は dev、TestFlight と Apple の審査は testflight、App Store の版は nil
    private static var buildMode: String? {
        #if DEBUG
        return "dev"
        #else
        return Bundle.main.appStoreReceiptURL?.lastPathComponent == "sandboxReceipt" ? "testflight" : nil
        #endif
    }

    private static var endpoint: URL {
        #if DEBUG
        // 動作確認だけ：起動引数 -statsEndpoint で、手元の受け口へ送る
        if let s = UserDefaults.standard.string(forKey: "statsEndpoint"), let url = URL(string: s) { return url }
        #endif
        return URL(string: "https://us.i.posthog.com/batch/")!
    }

    private func store() {
        guard let file, let data = try? JSONSerialization.data(withJSONObject: queue) else { return }
        try? data.write(to: file, options: .atomic)
    }

    private func later() {
        guard !scheduled else { return }
        scheduled = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in
            self?.scheduled = false
            self?.flush()
        }
    }

    private func flush() {
        guard isOn, !sending, !queue.isEmpty else { return }
        let batch = Array(queue.prefix(Self.maxBatch))
        let body: [String: Any] = ["api_key": Self.projectKey, "batch": batch, "sent_at": time.string(from: Date())]
        guard let data = try? JSONSerialization.data(withJSONObject: body) else { queue = []; store(); return }
        sending = true
        var request = URLRequest(url: Self.endpoint)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = data
        // アプリを閉じた直後でも、送り終えるまで少しだけ待ってもらう
        var waiting = UIBackgroundTaskIdentifier.invalid
        let finish = {
            guard waiting != .invalid else { return }
            UIApplication.shared.endBackgroundTask(waiting)
            waiting = .invalid
        }
        waiting = UIApplication.shared.beginBackgroundTask(withName: "stats", expirationHandler: finish)
        session.dataTask(with: request) { [weak self] _, response, _ in
            let code = (response as? HTTPURLResponse)?.statusCode ?? 0
            DispatchQueue.main.async {
                defer { finish() }
                guard let self else { return }
                self.sending = false
                // 受け取られた分と、何度送っても断られる分は消す。つながらない・混んでいるときは残して、次の記録のときにまた送る
                let done = (200..<300).contains(code) || ((400..<500).contains(code) && code != 408 && code != 429)
                #if DEBUG
                print("STATS sent \(batch.count) status \(code)")
                #endif
                guard done else { return }
                let ids = Set(batch.compactMap { $0["uuid"] as? String })
                self.queue.removeAll { ids.contains($0["uuid"] as? String ?? "") }
                self.store()
                if !self.queue.isEmpty { self.flush() }
            }
        }.resume()
    }
}
