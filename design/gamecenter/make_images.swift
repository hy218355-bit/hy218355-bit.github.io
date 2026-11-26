// Game Center の実績の絵を作る（1024×1024・言葉を使わない＝どの言語でも同じ絵）
//   swiftc -O -o <場所>/make_images design/gamecenter/make_images.swift
//   <場所>/make_images design/gamecenter/achievements.json tsukurikata/js/icons.js design/gamecenter/images
// 紺の地に、点の多さで銅・銀・金の輪。真ん中はゲームの画面で使っている線のアイコン（icons.js）と、数字や記号の印。
// Game Center は丸く切り抜くので、大事なものは半径420の内側に置く。
import AppKit

let args = CommandLine.arguments
let list = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: args[1]))) as! [[String: Any]]
let iconsJS = try! String(contentsOfFile: args[2], encoding: .utf8)
let outDir = URL(fileURLWithPath: args[3])
try? FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

// icons.js の UI_ICON_PATHS から、名前ごとのSVGの中身を取り出す
var paths: [String: String] = [:]
let re = try! NSRegularExpression(pattern: #"^(\w+):'(.*)',$"#, options: [.anchorsMatchLines])
for m in re.matches(in: iconsJS, range: NSRange(iconsJS.startIndex..., in: iconsJS)) {
  paths[String(iconsJS[Range(m.range(at: 1), in: iconsJS)!])] = String(iconsJS[Range(m.range(at: 2), in: iconsJS)!])
}

func rgb(_ hex: UInt32, _ a: CGFloat = 1) -> NSColor {
  NSColor(srgbRed: CGFloat((hex >> 16) & 255) / 255, green: CGFloat((hex >> 8) & 255) / 255, blue: CGFloat(hex & 255) / 255, alpha: a)
}
let PAPER: UInt32 = 0xf3f0e7
// 点で輪の色：20点まで銅・45点まで銀・それより上は金
func tier(_ p: Int) -> UInt32 { p <= 20 ? 0xc58f5e : p <= 45 ? 0xcdd3da : 0xe2bd62 }

func icon(_ name: String, color: UInt32) -> NSImage {
  guard let body = paths[name] else { fatalError("アイコンがない: \(name)") }
  let hex = String(format: "#%06x", color)
  let svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" width=\"240\" height=\"240\" fill=\"none\" stroke=\"\(hex)\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\(body)</svg>"
  return NSImage(data: svg.data(using: .utf8)!)!
}

let S: CGFloat = 1024, C = S / 2
for item in list {
  let id = item["id"] as! String, pts = item["points"] as! Int
  let art = item["art"] as! [String: Any]
  let main = art["icon"] as? String, second = art["icon2"] as? String, mark = art["mark"] as? String ?? ""
  let ring = tier(pts)
  // 透明のない絵にする（RGBの3色だけ）
  let ctx = CGContext(data: nil, width: Int(S), height: Int(S), bitsPerComponent: 8, bytesPerRow: 0,
                      space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(cgContext: ctx, flipped: false)
  // 地は紺一色（ゲームの文字色 --ink）。ぼかしを入れると絵が重くなるので入れない
  ctx.setFillColor(rgb(0x203d47).cgColor); ctx.fill(CGRect(x: 0, y: 0, width: S, height: S))
  // 輪：太い色の輪と、内側の細い紙色の輪
  ctx.setStrokeColor(rgb(ring).cgColor); ctx.setLineWidth(34)
  ctx.strokeEllipse(in: CGRect(x: C - 400, y: C - 400, width: 800, height: 800))
  ctx.setStrokeColor(rgb(PAPER, 0.28).cgColor); ctx.setLineWidth(5)
  ctx.strokeEllipse(in: CGRect(x: C - 352, y: C - 352, width: 704, height: 704))

  func draw(_ name: String, size: CGFloat, center: CGPoint, color: UInt32) {
    icon(name, color: color).draw(in: NSRect(x: center.x - size / 2, y: center.y - size / 2, width: size, height: size))
  }
  func text(_ s: String, size: CGFloat, center: CGPoint, color: UInt32) {
    let font = NSFont(name: "AvenirNext-Heavy", size: size) ?? NSFont.systemFont(ofSize: size, weight: .heavy)
    let str = NSAttributedString(string: s, attributes: [.font: font, .foregroundColor: rgb(color)])
    let line = CTLineCreateWithAttributedString(str)
    let b = CTLineGetImageBounds(line, ctx)
    ctx.textPosition = CGPoint(x: center.x - b.midX, y: center.y - b.midY)
    CTLineDraw(line, ctx)
  }

  if let main, let second, second == main {
    // 同じアイコンを2つ並べる（1年のコンクールがすべて金賞）
    draw(main, size: 330, center: CGPoint(x: C - 125, y: C + 10), color: PAPER)
    draw(main, size: 330, center: CGPoint(x: C + 125, y: C + 10), color: PAPER)
  } else if let main {
    let y = mark.isEmpty ? C : C + 70
    draw(main, size: mark.isEmpty ? 470 : 390, center: CGPoint(x: C, y: y), color: PAPER)
    if let second { draw(second, size: 190, center: CGPoint(x: C + 205, y: y + 190), color: ring) }
    if !mark.isEmpty { text(mark, size: 150, center: CGPoint(x: C, y: C - 225), color: ring) }
  } else if mark == "◎" {
    // スキル◎：字ではなく、アイコンと同じ太さの二重丸で描く
    ctx.setStrokeColor(rgb(PAPER).cgColor); ctx.setLineWidth(30)
    ctx.strokeEllipse(in: CGRect(x: C - 190, y: C - 190, width: 380, height: 380))
    ctx.strokeEllipse(in: CGRect(x: C - 100, y: C - 100, width: 200, height: 200))
  } else {
    // アイコンなし：大きな印だけ（B・VS）
    text(mark, size: mark.count > 2 ? 230 : 330, center: CGPoint(x: C, y: C), color: PAPER)
  }
  NSGraphicsContext.restoreGraphicsState()
  let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
  try! rep.representation(using: .png, properties: [:])!.write(to: outDir.appendingPathComponent("\(id).png"))
}
print("実績の絵", list.count)
