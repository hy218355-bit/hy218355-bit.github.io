import Foundation
import Vision
import AppKit
// 使い方: swift lm.swift 画像 列 行 … 升目ごとに顔の点を測って JSON で出す
var out:[[String:Any]]=[]
let a=CommandLine.arguments
var i=1
while i+2<a.count {
  let path=a[i],cols=Int(a[i+1])!,rows=Int(a[i+2])!; i+=3
  let img=NSImage(contentsOfFile:path)!
  var r=NSRect(origin:.zero,size:img.size)
  let cg=img.cgImage(forProposedRect:&r,context:nil,hints:nil)!
  let W=Double(cg.width)/Double(cols),H=Double(cg.height)/Double(rows)
  for c in 0..<(cols*rows) {
    let rect=CGRect(x:Double(c%cols)*W,y:Double(c/cols)*H,width:W,height:H)
    let cell=cg.cropping(to:rect)!
    let q=VNDetectFaceLandmarksRequest()
    try? VNImageRequestHandler(cgImage:cell,options:[:]).perform([q])
    var d:[String:Any]=["file":(path as NSString).lastPathComponent,"cell":c]
    if let f=q.results?.first, let l=f.landmarks {
      let sz=CGSize(width:cell.width,height:cell.height)
      func p(_ x:VNFaceLandmarkRegion2D?)->[[Double]]{ (x?.pointsInImage(imageSize:sz) ?? []).map{[Double($0.x),Double(cell.height)-Double($0.y)]} }
      d["le"]=p(l.leftEye);d["re"]=p(l.rightEye);d["lp"]=p(l.leftPupil);d["rp"]=p(l.rightPupil)
      d["lips"]=p(l.outerLips);d["inner"]=p(l.innerLips);d["lb"]=p(l.leftEyebrow);d["rb"]=p(l.rightEyebrow);d["nose"]=p(l.nose);d["face"]=p(l.faceContour)
      d["conf"]=Double(f.confidence);d["roll"]=f.roll?.doubleValue ?? 0
    }
    out.append(d)
  }
}
print(String(data:try! JSONSerialization.data(withJSONObject:out),encoding:.utf8)!)
