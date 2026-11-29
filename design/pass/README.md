# 全曲パック（App Store の商品）

2026年11月29日、オーナーの「3曲無料＋980円で全曲」「Web版も3曲だけ」。方針は`tsukurikata-ios/Monetization.md`。

- `iap.json`：商品の原稿（`release-kit/src/iap-create.mjs`へ渡す）。非消耗型`tsukurikata.allpieces`、日本を基準に480円（11月29日、オーナーの「４８０円で」。最初の案は980円）、ファミリー共有なし、中国本土を除く。名前30字・説明45字までで21地域。「自由曲」はゲームの訳と同じ言い方にそろえる。
- `review-ja.png`：審査用の画面（シミュレータで、選曲のカードの中に購入の案内を開いたところ）。
- 登録：`cd /Users/yh/Claude/release-kit && node src/iap-create.mjs /Users/yh/hy218355-bit.github.io/design/pass/iap.json [--dry-run] [--shot design/pass/review-ja.png]`。何度流しても同じ結果。
- はじめての課金は、版（1.2）と一緒に審査に出す。
