import Foundation
import StoreKit

/// 全曲パック（買い切り・2026年11月29日、オーナーの「3曲無料＋980円で全曲」）。
/// Apple の StoreKit 2 だけを使い、通信は Apple とだけ。こちらでは何も集めない。
/// - 前から遊んでいる人（全曲パックを入れる前のビルドをダウンロードした人）は、買わなくても全曲を選べる。
///   判定は2つ：全曲パックの入った版を初めて開いたとき、すでにセーブがあった／App Store の最初のダウンロードの版が前のビルド
/// - ページへは {owned, price, result} を知らせる。result は ok・pending・cancel・error・restored・none（ボタンを押したときだけ）
final class PiecePass {
    static let productID = "tsukurikata.allpieces"
    /// 全曲パックを入れたビルド番号。これより前のビルドを最初にダウンロードした人は、前からの利用者
    /// （1.1 の直しに 7〜9 を使えるよう、1.2 は 10 から）
    static let firstPaidBuild = 10
    private static let legacyKey = "passLegacy"
    private static let checkedKey = "passLegacyChecked"
    private let send: ([String: Any]) -> Void
    private var price = ""
    private var updates: Task<Void, Never>?

    /// ページを読み込む前に作る（新しく入れた人のセーブができる前に、前からの利用者かを見るため）
    init(saves: SaveStore, send: @escaping ([String: Any]) -> Void) {
        self.send = send
        let d = UserDefaults.standard
        if !d.bool(forKey: Self.checkedKey) {
            d.set(true, forKey: Self.checkedKey)
            if !saves.load().isEmpty { d.set(true, forKey: Self.legacyKey) }
        }
        // アプリの外で済んだ購入（保護者の承認の後・別の端末・返金）を受け取って、ページへ知らせる
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                guard case .verified(let tx) = result else { continue }
                await tx.finish()
                await self?.report(result: nil)
            }
        }
    }

    deinit { updates?.cancel() }

    /// ページからの頼み：state（いまの状態）・buy（購入）・restore（購入を復元）
    func handle(_ act: String) {
        Task { [weak self] in
            guard let self else { return }
            switch act {
            case "buy": await self.report(result: await self.buy())
            case "restore": await self.report(result: await self.restore())
            default: await self.report(result: nil)
            }
        }
    }

    private func report(result: String?) async {
        if price.isEmpty, let p = try? await Product.products(for: [Self.productID]).first { price = p.displayPrice }
        var out: [String: Any] = ["owned": await owned(), "price": price]
        if let result { out["result"] = result }
        let state = out
        await MainActor.run { send(state) }
    }

    /// 全曲を選べるか。端末に残っている記録で答えるので、通信がなくても分かる（返金されたものは数えない）
    private func owned() async -> Bool {
        if UserDefaults.standard.bool(forKey: Self.legacyKey) { return true }
        for await result in Transaction.currentEntitlements {
            if case .verified(let tx) = result, tx.productID == Self.productID, tx.revocationDate == nil { return true }
        }
        if await downloadedBeforePass() {
            UserDefaults.standard.set(true, forKey: Self.legacyKey)
            return true
        }
        return false
    }

    /// App Store で最初にダウンロードしたときのビルドが、全曲パックより前か（消して入れ直した人のため）。
    /// テスト用の環境では版が「1.0」になるので、本番の App Store の記録だけを見る
    private func downloadedBeforePass() async -> Bool {
        guard let r = try? await AppTransaction.shared, case .verified(let t) = r, t.environment == .production,
              let build = Int(t.originalAppVersion) else { return false }
        return build < Self.firstPaidBuild
    }

    private func buy() async -> String {
        do {
            guard let p = try await Product.products(for: [Self.productID]).first else { return "error" }
            if price.isEmpty { price = p.displayPrice }
            switch try await p.purchase() {
            case .success(let v):
                guard case .verified(let tx) = v else { return "error" }
                await tx.finish()
                return "ok"
            case .pending: return "pending"   // 保護者の承認待ちなど。済んだら Transaction.updates で知らせる
            case .userCancelled: return "cancel"
            @unknown default: return "cancel"
            }
        } catch {
            return "error"
        }
    }

    /// 購入を復元：App Store と記録を合わせる（サインインを求められることがある）
    private func restore() async -> String {
        do { try await AppStore.sync() } catch StoreKitError.userCancelled { return "cancel" } catch { return "error" }
        return await owned() ? "restored" : "none"
    }
}
