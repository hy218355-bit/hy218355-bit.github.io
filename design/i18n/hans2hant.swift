// 簡体字の訳から繁体字の訳を作る（ICUの字の変換のあと、台湾でふつうの言い方へ直す）
//   swift hans2hant.swift <簡体字のファイル> <繁体字のファイル>
import Foundation
let src = try String(contentsOfFile: CommandLine.arguments[1], encoding: .utf8)
var out = src.applyingTransform(StringTransform("Hans-Hant"), reverse: false) ?? src
// 字の変換だけでは大陸の言い方が残るので、ゲームに出る語を台湾の言い方へ
let words: [(String, String)] = [
  ("加載", "載入"), ("保存", "儲存"), ("通過", "透過"), ("視頻", "影片"), ("屏幕", "螢幕"), ("點擊", "點選"), ("默認", "預設"),
  ("文件", "檔案"), ("質量", "品質"), ("用戶", "使用者"), ("網絡", "網路"), ("設置", "設定"), ("軟件", "軟體"), ("程序", "程式"),
  ("賬號", "帳號"), ("菜單", "選單"), ("信息", "資訊"), ("數據", "資料"), ("鏈接", "連結"), ("創建", "建立"), ("刪除", "刪除"),
  ("音頻", "音訊"), ("打開", "開啟"), ("界面", "介面"), ("支持", "支援"), ("短信", "簡訊"), ("郵件", "郵件"), ("在線", "線上"),
  ("音准", "音準"), ("圓號", "法國號"), ("大管", "低音管"), ("大號", "低音號"), ("小軍鼓", "小鼓"), ("顫音琴", "鐵琴"), ("馬林巴", "馬林巴木琴"), ("不准", "不準"), ("离線", "離線"), ("文化節", "校慶"), ("帕赫貝爾", "帕海貝爾"), ("格魯克", "葛路克"), ("歡樂頌", "快樂頌"), ("維瓦爾第", "韋瓦第"),
  ("阿萊城的姑娘", "阿萊城姑娘"), ("彈錯", "吹錯"), ("週週", "週週"), ("本周", "本週"), ("下周", "下週"), ("上周", "上週"),
  ("每周", "每週"), ("周末", "週末"), ("第一周", "第一週"), ("1周", "1週"), ("幾周", "幾週"), ("隊伍", "隊伍"), ("視圖", "檢視"),
  ("激活", "啟用"), ("屏蔽", "封鎖"), ("搜索", "搜尋"), ("全屏", "全螢幕"), ("撤銷", "復原"), ("刷新", "重新整理"),
  ("服務器", "伺服器"), ("設備", "裝置"), ("導出", "匯出"), ("訪問分析", "存取分析"), ("標識符", "識別碼"), ("獲取", "取得"),
  ("恢復備份", "回復備份"), ("運營者", "營運者"), ("巴松", "低音管"), ("選拔", "甄選"),
  ("應用", "App"), ("圖標", "圖示"), ("亨德爾", "韓德爾"), ("威廉・退爾", "威廉・泰爾"), ("德沃夏克", "德弗札克"), ("勃拉姆斯", "布拉姆斯"), ("埃爾加", "艾爾加"), ("奧芬巴赫", "奧芬巴哈"), ("瓦格納", "華格納"), ("自新大陸", "新世界"), ("許可協議", "授權合約"), ("致謝・許可", "致謝・授權")
]
for (a, b) in words { out = out.replacingOccurrences(of: a, with: b) }
// 「〜周」は週の意味でだけ使っているので、数字や「第〜周」のあとの周を週にそろえる
if let re = try? NSRegularExpression(pattern: "([0-9０-９一二三四五六七八九十幾每第這那上下本}])周") {
  out = re.stringByReplacingMatches(in: out, range: NSRange(out.startIndex..., in: out), withTemplate: "$1週")
}
// 「中」の意味の里は裡に（公里・千里・里程と、地名の一字の行はそのまま）
if let re = try? NSRegularExpression(pattern: "(?<=[\\u4E00-\\u9FFF])(?<![公千萬])里(?!程)") {
  out = re.stringByReplacingMatches(in: out, range: NSRange(out.startIndex..., in: out), withTemplate: "裡")
}
try out.write(toFile: CommandLine.arguments[2], atomically: true, encoding: .utf8)
// サックスは台湾では「薩克斯風」
if let re = try? NSRegularExpression(pattern: "薩克斯(?!風)") {
  out = re.stringByReplacingMatches(in: out, range: NSRange(out.startIndex..., in: out), withTemplate: "薩克斯風")
  try out.write(toFile: CommandLine.arguments[2], atomically: true, encoding: .utf8)
}
