// 掲載画像の見出しを CoreText で組んで透明なPNGにする（タイ語の結合文字や中国語の字形も正しく出す）
//   swift text_png.swift <items.json> <results.json>
import AppKit
import Foundation

struct Item: Codable { let text: String; let font: String; let bold: Bool; let size: Double; let color: String; let maxWidth: Double; let lang: String; let out: String }
struct Result: Codable { let out: String; let size: Double; let width: Double; let height: Double; let top: Double }

func color(_ hex: String) -> NSColor {
  let v = Int(hex.dropFirst(), radix: 16) ?? 0
  return NSColor(srgbRed: CGFloat((v >> 16) & 255) / 255, green: CGFloat((v >> 8) & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1)
}
func font(_ it: Item, _ size: CGFloat) -> NSFont {
  if it.font == "avenir", let f = NSFont(name: it.bold ? "AvenirNext-Bold" : "AvenirNext-Regular", size: size) { return f }
  return NSFont.systemFont(ofSize: size, weight: it.bold ? .bold : .regular)
}
let items = try JSONDecoder().decode([Item].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
var results: [Result] = []
for it in items {
  var size = CGFloat(it.size)
  var line: CTLine
  var asc: CGFloat = 0, desc: CGFloat = 0, lead: CGFloat = 0, width: CGFloat = 0
  while true {
    let attr = NSAttributedString(string: it.text, attributes: [.font: font(it, size), .foregroundColor: color(it.color), NSAttributedString.Key(kCTLanguageAttributeName as String): it.lang])
    line = CTLineCreateWithAttributedString(attr)
    width = CGFloat(CTLineGetTypographicBounds(line, &asc, &desc, &lead))
    if width <= CGFloat(it.maxWidth) || size <= 26 { break }
    size -= 1
  }
  // 上下の記号がはみ出さないよう、実際に描く範囲で画像の高さを決める
  let ink = CTLineGetImageBounds(line, nil)
  let top = max(asc, ink.maxY) + 4, bottom = max(desc, -ink.minY) + 4
  let w = Int(ceil(max(width, ink.maxX))) + 8, h = Int(ceil(top + bottom))
  let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.textPosition = CGPoint(x: 0, y: bottom)
  CTLineDraw(line, ctx)
  let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
  try rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: it.out))
  // top：画像の上端から、そのフォントの本来の上端（ascent）までのずれ
  results.append(Result(out: it.out, size: Double(size), width: Double(width), height: Double(h), top: Double(top - asc)))
}
try JSONEncoder().encode(results).write(to: URL(fileURLWithPath: CommandLine.arguments[2]))
print("文字の画像", results.count)
