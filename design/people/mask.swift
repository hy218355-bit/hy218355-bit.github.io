import Foundation
import Vision
import CoreImage
import ImageIO
import UniformTypeIdentifiers
// 全身の絵から人物を見分ける下書きのマスクを、macOSの切り抜きで作る（個性のある20人の body.png → mask.png）。
// 使い方: swift mask.swift <元の絵> <書き出すマスク> …（2つずつ）
let ctx = CIContext()
var a = Array(CommandLine.arguments.dropFirst())
while a.count >= 2 {
  let src = URL(fileURLWithPath: a.removeFirst()), dst = URL(fileURLWithPath: a.removeFirst())
  let h = VNImageRequestHandler(url: src), r = VNGenerateForegroundInstanceMaskRequest()
  try h.perform([r])
  guard let o = r.results?.first else { print("なし", src.path); continue }
  let m = try o.generateScaledMaskForImage(forInstances: o.allInstances, from: h)
  let ci = CIImage(cvPixelBuffer: m)
  let cg = ctx.createCGImage(ci, from: ci.extent, format: .L8, colorSpace: CGColorSpace(name: CGColorSpace.linearGray)!)!
  let d = CGImageDestinationCreateWithURL(dst as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(d, cg, nil); CGImageDestinationFinalize(d)
  print(src.lastPathComponent, o.allInstances.count, cg.width, cg.height)
}
