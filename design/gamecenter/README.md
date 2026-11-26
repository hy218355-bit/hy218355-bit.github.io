# Game Center の実績

2026年11月26日、オーナーが次に作るものとして「Game Centerの実績」を選んだ。ゲームの実績23個（`game.js`の`ACHIEVEMENTS`）を、Game Center にも同じ数・同じ意味で出す。順位表は作らない。

## しくみ

- ゲーム（`ui.js`の`gcSync`）は、付いている実績のid一覧が変わったときだけ、アプリへ`{type:'gc', ids}`を送る。ページを開いたときも送るので、前から遊んでいる人の実績も付く。
- アプリ（`tsukurikata-ios/Tsukurikata/GameCenter.swift`）は`tsukurikata.ach.<id>`として報告する。サインイン前に届いた分は覚えておき、サインインしたら送る。ゲームの中に実績のカットインがあるので、Game Center の達成の帯は出さない。
- サインインの画面は起動のときには出さない。日誌の実績の下の「Game Centerで見る」を押したときだけ出す。サインインできない端末（Game Center が使えない・制限されている）では、このボタンを隠す。ブラウザ版では出さない。
- セーブには何も足さない。セルフテスト（撮影・CI）では Game Center を使わない。

## 原稿と道具

- `build.py`：実績の名前と説明を、ゲームの訳（`design/i18n`）から21地域ぶん集めて`achievements.json`にする。ASCの決まり（名前30字・説明120字）に入らないものだけ`short.json`の短い言い方を使う。点は難しさで15〜80点、合計810点（上限1000点。実績を足す余地を残す）。
- `make_images.swift`：1024×1024の絵（`images/`）。紺の地に、点の多さで銅（20点まで）・銀（45点まで）・金の輪。真ん中はゲームの画面の線のアイコン（`icons.js`）と、数字や記号の印。言葉を使わないので、どの言語でも同じ絵。一覧は`overview.png`。
  - `swiftc -O -o <場所>/make_images design/gamecenter/make_images.swift` → `<場所>/make_images design/gamecenter/achievements.json tsukurikata/js/icons.js design/gamecenter/images`
- `asc.mjs`：ASCへの登録（アプリIDのGame Center・Game Centerの設定・実績・21地域の言葉と絵）。何度流しても同じ結果になる。`--write`なしは試し。`--version 1.2`で、その版にGame Centerを付けて実績を版と一緒に公開する。
  - `cd /Users/yh/Claude/release-kit && node /Users/yh/hy218355-bit.github.io/design/gamecenter/asc.mjs [--write] [--version 1.2]`

## 確かめたこと

- ブラウザでアプリの中の状態をまねて、`gcSync`が付いた実績だけを1回送り、同じ内容は送り直さないこと、ボタンで`gcshow`を送ることを確かめた。375px・ライト・ダークで、ボタンがはみ出さない。
- シミュレータでは Game Center にサインインできない（サーバーとの通信の誤り）ので、ボタンが隠れることを確かめた。実機での表示は1.2を入れたあとにオーナー側で見る。
