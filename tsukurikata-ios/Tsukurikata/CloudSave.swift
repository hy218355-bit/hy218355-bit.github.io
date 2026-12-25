import UIKit

/// iCloudのセーブ（2026年12月25日）。その人のiCloudのキー・バリューの保存箱だけを使い、開発者へは何も届かない。
/// どちらの続きを選ぶかはゲーム側（cloud.js）が決め、こちらは箱の出し入れだけをする。
/// - 端末ごとに「save.<番号>」へ置き、ほかの端末の分には書かない（消すのは、ゲームが片づけを頼んだ分だけ）
/// - セーブは縮めて置く（20年分で約90KB。箱は1アプリ1MBまで）
final class CloudSave {
    private static let prefix = "save."
    private static let onKey = "cloudSaveOn"
    private static let idKey = "cloudDeviceId"
    private static let vendorKey = "cloudDeviceVendor"
    private let store = NSUbiquitousKeyValueStore.default
    private let defaults = UserDefaults.standard
    /// ページで動かす文を渡す
    private let run: (String) -> Void
    private var observers: [NSObjectProtocol] = []
    private var opened = false

    init(run: @escaping (String) -> Void) { self.run = run }

    deinit { for o in observers { NotificationCenter.default.removeObserver(o) } }

    private var isOn: Bool { defaults.object(forKey: Self.onKey) as? Bool ?? true }

    /// この端末の番号。端末のバックアップから別の端末へ戻したときは、同じ番号を2台で使わないよう作り直す
    private var deviceId: String {
        let vendor = UIDevice.current.identifierForVendor?.uuidString ?? ""
        if let id = defaults.string(forKey: Self.idKey), defaults.string(forKey: Self.vendorKey) == vendor || vendor.isEmpty { return id }
        return newId(vendor)
    }

    @discardableResult
    private func newId(_ vendor: String) -> String {
        let id = String(UUID().uuidString.prefix(8)).lowercased()
        defaults.set(id, forKey: Self.idKey)
        if !vendor.isEmpty { defaults.set(vendor, forKey: Self.vendorKey) }
        return id
    }

    private var kind: String {
        if ProcessInfo.processInfo.isiOSAppOnMac { return "Mac" }
        return UIDevice.current.userInterfaceIdiom == .pad ? "iPad" : "iPhone"
    }

    /// ページからの頼み：state いまの状態・put 残す・get 中身・drop 片づけ・newid 番号を変える・on 残すかどうか
    func handle(_ msg: [String: Any]) {
        switch msg["act"] as? String {
        case "put":
            guard isOn, let save = msg["save"] as? String, let meta = msg["meta"] as? String,
                  let data = try? (Data(save.utf8) as NSData).compressed(using: .zlib) as Data else { return }
            store.set(["meta": meta, "save": data] as [String: Any], forKey: Self.prefix + deviceId)
            store.synchronize()
        case "get":
            guard let id = msg["id"] as? String else { return }
            send("onCloudSave", [id, read(id) ?? NSNull()])
        case "drop":
            for id in msg["ids"] as? [String] ?? [] where id != deviceId { store.removeObject(forKey: Self.prefix + id) }
            store.synchronize()
        case "newid":
            newId(UIDevice.current.identifierForVendor?.uuidString ?? "")
            tell()
        case "on":
            let on = msg["on"] as? Bool ?? true
            defaults.set(on, forKey: Self.onKey)
            // やめたら、この端末の分をiCloudから消す
            if !on { store.removeObject(forKey: Self.prefix + deviceId); store.synchronize() }
            tell()
        default:
            open()
            tell()
        }
    }

    /// ほかの端末で変わったとき・アプリへ戻ったときに、ページへ知らせる
    private func open() {
        guard !opened else { return }
        opened = true
        let center = NotificationCenter.default
        observers.append(center.addObserver(forName: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: store, queue: .main) { [weak self] _ in self?.tell() })
        observers.append(center.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            self?.store.synchronize()
            self?.tell()
        })
        store.synchronize()
    }

    private func read(_ id: String) -> String? {
        guard let slot = store.dictionary(forKey: Self.prefix + id), let data = slot["save"] as? Data,
              let raw = try? (data as NSData).decompressed(using: .zlib) as Data else { return nil }
        return String(data: raw, encoding: .utf8)
    }

    private func tell() {
        let slots = store.dictionaryRepresentation.compactMap { key, value -> [String: Any]? in
            guard key.hasPrefix(Self.prefix), let meta = (value as? [String: Any])?["meta"] as? String else { return nil }
            return ["id": String(key.dropFirst(Self.prefix.count)), "meta": meta]
        }
        let build = Int(Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "") ?? 0
        send("onCloud", [["on": isOn, "ok": FileManager.default.ubiquityIdentityToken != nil, "me": deviceId, "kind": kind, "build": build, "slots": slots] as [String: Any]])
    }

    private func send(_ name: String, _ args: [Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: args), let json = String(data: data, encoding: .utf8) else { return }
        run("if(typeof \(name)==='function')\(name).apply(null,\(json))")
    }
}
