// ストア動画を組み立てる：シミュレータの録画から台本の区間を切り出し、字幕の帯を重ね、ゲームの音と合わせてH.264＋AACで書き出す。
//   swiftc -O -o <場所>/compose design/store-video/compose.swift
//   <場所>/compose <plan.json>
// plan.json：{"video","audio","out","width","height","fps","sampleRate","segments":[{"src":目印からの秒,"dur":秒,"caption":"字幕のPNG","captionAt":"top|bottom","crop":[x,y,幅,高さ]}]}
// 録画の中の目印（全画面の赤紫）を探し、その時刻を0として区間を切り出す。画面の中身は書き換えず、縦横比を保って拡大縮小する。
import AVFoundation
import CoreImage
import Foundation
setvbuf(stdout, nil, _IONBF, 0)

struct Segment: Decodable { let src: Double; let dur: Double; let caption: String?; let crop: [Double]?; let captionAt: String? }
struct Plan: Decodable { let video: String; let audio: String; let out: String; let width: Int; let height: Int; let fps: Int; let sampleRate: Int; let segments: [Segment] }

func fail(_ s: String) -> Never { FileHandle.standardError.write((s + "\n").data(using: .utf8)!); exit(1) }
let plan = try! JSONDecoder().decode(Plan.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
let asset = AVURLAsset(url: URL(fileURLWithPath: plan.video))
let semaphore = DispatchSemaphore(value: 0)
var tracks: [AVAssetTrack] = []
asset.loadTracks(withMediaType: .video) { t, _ in tracks = t ?? []; semaphore.signal() }
semaphore.wait()
guard let track = tracks.first else { fail("録画に映像がない") }

func reader() -> (AVAssetReader, AVAssetReaderTrackOutput) {
  let r = try! AVAssetReader(asset: asset)
  let o = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
  o.alwaysCopiesSampleData = false
  r.add(o); r.startReading(); return (r, o)
}

// 1. 目印（赤紫）の時刻を探す
func isFlash(_ pb: CVPixelBuffer) -> Bool {
  CVPixelBufferLockBaseAddress(pb, .readOnly); defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
  let w = CVPixelBufferGetWidth(pb), h = CVPixelBufferGetHeight(pb), row = CVPixelBufferGetBytesPerRow(pb)
  let base = CVPixelBufferGetBaseAddress(pb)!.assumingMemoryBound(to: UInt8.self)
  var hit = 0, n = 0
  for y in stride(from: h / 4, to: h * 3 / 4, by: h / 20) {
    for x in stride(from: w / 4, to: w * 3 / 4, by: w / 20) {
      let p = base + y * row + x * 4  // BGRA
      if p[2] > 200 && p[1] < 90 && p[0] > 200 { hit += 1 }
      n += 1
    }
  }
  return hit * 10 > n * 9
}
var flash = -1.0
do {
  let (r, o) = reader()
  while let sb = o.copyNextSampleBuffer() {
    let t = CMSampleBufferGetPresentationTimeStamp(sb).seconds
    if let pb = CMSampleBufferGetImageBuffer(sb), isFlash(pb) { flash = t; break }
    if t > 40 { break }
  }
  r.cancelReading()
}
if flash < 0 { fail("録画の中に目印が見つからない") }
print("目印", String(format: "%.3f", flash))

// 2. 書き出しの準備
let outURL = URL(fileURLWithPath: plan.out)
try? FileManager.default.removeItem(at: outURL)
let writer = try! AVAssetWriter(outputURL: outURL, fileType: .mp4)
let vIn = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: plan.width, AVVideoHeightKey: plan.height,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 12_000_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoExpectedSourceFrameRateKey: plan.fps, AVVideoMaxKeyFrameIntervalKey: plan.fps]])
vIn.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: vIn, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: plan.width, kCVPixelBufferHeightKey as String: plan.height])
writer.add(vIn)
let audioAsset = AVURLAsset(url: URL(fileURLWithPath: plan.audio))
var aTracks: [AVAssetTrack] = []
audioAsset.loadTracks(withMediaType: .audio) { t, _ in aTracks = t ?? []; semaphore.signal() }
semaphore.wait()
guard let aTrack = aTracks.first else { fail("音がない") }
let aIn = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVNumberOfChannelsKey: 2, AVSampleRateKey: plan.sampleRate, AVEncoderBitRateKey: 256_000])
aIn.expectsMediaDataInRealTime = false
writer.add(aIn)
writer.startWriting(); writer.startSession(atSourceTime: .zero)

// 3. 映像：区間ごとに、出力の1コマに対応する録画のコマを選んで、拡大縮小と字幕を重ねる
let ci = CIContext(options: [.useSoftwareRenderer: false])
let W = CGFloat(plan.width), H = CGFloat(plan.height)
var captions: [String: CIImage] = [:]
func caption(_ path: String?) -> CIImage? {
  guard let path else { return nil }
  if let c = captions[path] { return c }
  guard let img = CIImage(contentsOf: URL(fileURLWithPath: path)) else { fail("字幕が読めない: " + path) }
  captions[path] = img; return img
}
let (r2, o2) = reader()
var current: CVPixelBuffer? = nil
var pending: CMSampleBuffer? = o2.copyNextSampleBuffer()
// 出力するコマの順に、録画のどの時刻を使うか
var wanted: [(Double, Segment)] = []
for seg in plan.segments {
  let n = Int((seg.dur * Double(plan.fps)).rounded())
  for i in 0..<n { wanted.append((flash + seg.src + Double(i) / Double(plan.fps), seg)) }
}
var frame = 0
func nextFrame() -> CVPixelBuffer? {
  guard frame < wanted.count else { return nil }
  let (ts, seg) = wanted[frame]
  while let sb = pending, CMSampleBufferGetPresentationTimeStamp(sb).seconds <= ts {
    if let pb = CMSampleBufferGetImageBuffer(sb) { current = pb }
    pending = o2.copyNextSampleBuffer()
  }
  guard let src = current else { fail("区間の先に録画がない") }
  var img = CIImage(cvPixelBuffer: src)
  // 切り出し（録画の左上を原点とする x, y, 幅, 高さ）。なければ全体
  if let c = seg.crop, c.count == 4 {
    let srcH = img.extent.height
    img = img.cropped(to: CGRect(x: c[0], y: srcH - c[1] - c[3], width: c[2], height: c[3])).transformed(by: CGAffineTransform(translationX: -c[0], y: -(srcH - c[1] - c[3])))
  }
  let s = W / img.extent.width
  img = img.transformed(by: CGAffineTransform(scaleX: s, y: s))
  img = img.transformed(by: CGAffineTransform(translationX: 0, y: (H - img.extent.height) / 2))
  if let cap = caption(seg.caption) {
    let y = seg.captionAt == "bottom" ? 0 : H - cap.extent.height
    img = cap.transformed(by: CGAffineTransform(translationX: 0, y: y)).composited(over: img)
  }
  img = img.cropped(to: CGRect(x: 0, y: 0, width: W, height: H))
  var out: CVPixelBuffer? = nil
  CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &out)
  ci.render(img, to: out!, bounds: CGRect(x: 0, y: 0, width: W, height: H), colorSpace: CGColorSpace(name: CGColorSpace.sRGB))
  return out
}
// 4. 音：組み立て済みのWAVをそのままAACにする。映像と音は並行して渡す（片方だけ先に渡すと書き出しが止まる）
let ar = try! AVAssetReader(asset: audioAsset)
let ao = AVAssetReaderTrackOutput(track: aTrack, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false])
ar.add(ao); ar.startReading()
let group = DispatchGroup()
group.enter(); group.enter()
vIn.requestMediaDataWhenReady(on: DispatchQueue(label: "video")) {
  while vIn.isReadyForMoreMediaData {
    guard let pb = nextFrame() else { vIn.markAsFinished(); r2.cancelReading(); group.leave(); return }
    adaptor.append(pb, withPresentationTime: CMTime(value: CMTimeValue(frame), timescale: CMTimeScale(plan.fps)))
    frame += 1
  }
}
aIn.requestMediaDataWhenReady(on: DispatchQueue(label: "audio")) {
  while aIn.isReadyForMoreMediaData {
    guard let sb = ao.copyNextSampleBuffer() else { aIn.markAsFinished(); group.leave(); return }
    aIn.append(sb)
  }
}
group.wait()
print("コマ数", frame)
writer.finishWriting { semaphore.signal() }
semaphore.wait()
if writer.status != .completed { fail("書き出しに失敗: \(String(describing: writer.error))") }
print("書き出し", plan.out)
