import UIKit
import GameKit

/// ゲームの実績を Game Center にも残す（2026年11月26日、オーナーが「Game Centerの実績」を選んだ）。
/// - サインインの画面は起動のときには出さない。日誌の「Game Centerで見る」を押したときだけ出す。サインイン済みの人には、いつもの「おかえりなさい」の帯だけが出る
/// - ゲームの中に実績のカットインがあるので、Game Center の達成の帯は出さない（同じ知らせを二度出さない）
/// - ページは付いている実績の一覧（ゲームの実績のid）を送ってくる。サインイン前に届いた分は覚えておき、サインインしたら送る。付いている物をもう一度送っても何も起きない
final class GameCenter: NSObject, GKGameCenterControllerDelegate {
    static let prefix = "tsukurikata.ach."
    private weak var host: UIViewController?
    private var signInView: UIViewController?
    private var pending: [String] = []
    /// ページへ「開けるかどうか」を知らせる（日誌のボタンを出す・隠す）
    var onAvailability: ((Bool) -> Void)?

    init(host: UIViewController) {
        self.host = host
        super.init()
    }

    var available: Bool { GKLocalPlayer.local.isAuthenticated || signInView != nil }

    func start() {
        // 起動のとき・後でサインインしたときなど、何度か呼ばれる
        GKLocalPlayer.local.authenticateHandler = { [weak self] view, _ in
            guard let self else { return }
            self.signInView = view
            self.onAvailability?(self.available)
            if GKLocalPlayer.local.isAuthenticated { self.flush() }
        }
    }

    func report(_ ids: [String]) {
        pending = ids
        flush()
    }

    private func flush() {
        guard GKLocalPlayer.local.isAuthenticated, !pending.isEmpty else { return }
        let list = pending.map { id -> GKAchievement in
            let a = GKAchievement(identifier: Self.prefix + id)
            a.percentComplete = 100
            a.showsCompletionBanner = false
            return a
        }
        GKAchievement.report(list) { error in
            if let error { print("GC report failed \(error.localizedDescription)") }
        }
    }

    /// 日誌の「Game Centerで見る」：サインイン済みなら実績の画面、まだならサインインの画面
    func show() {
        guard let host else { return }
        if GKLocalPlayer.local.isAuthenticated {
            let vc = GKGameCenterViewController(state: .achievements)
            vc.gameCenterDelegate = self
            host.present(vc, animated: true)
        } else if let view = signInView {
            host.present(view, animated: true)
        } else {
            onAvailability?(false)
        }
    }

    func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
        gameCenterViewController.dismiss(animated: true)
    }
}
