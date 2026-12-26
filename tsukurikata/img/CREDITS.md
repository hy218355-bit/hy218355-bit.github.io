# 絵と画面の出典

- `music-room.webp`：本作品のデザイン案のため、組み込みimage_genで制作したオリジナルの音楽室。LPで承認された原画を使用。生成記録は `design/lp/assets/after-school-v2.prompt.txt`。いすのホルンは、2026年12月26日に本物の写真をもとに作り直した：Wikimedia Commons「[French horn blue background.jpg](https://commons.wikimedia.org/wiki/File:French_horn_blue_background.jpg)」（CupcakePerson13、2020年7月2日、CC0 1.0）を切り抜き、向き・色・光を合わせて置いた。ほかに外部作品の画像は使用していない。作り方は `design/title-horn/README.md`。
- 画面の部品とSVGアイコンは本作品のために自作。指揮B案の光の予告・タップの音符も自作SVG。同梱の顔と楽器の線を使い回し、外部素材の取得なし。
- テンポの2分・4分・8分・付点4分音符は `js/icons.js` の `uiBeatIcon` で自作。色は `currentColor`。曲の拍の種類に合わせ、汎用の音符アイコンへ置き換えない。外部素材の取得なし。
- 名簿の虫眼鏡は `js/icons.js` に自作のSVGパスを追加。文字色を使い、外部素材の取得なし。
- 合奏の指揮棒は `js/icons.js` に自作の線を追加。既存の再生・停止・保存のSVGと同じく文字色を使う。
- 演奏の楽器アイコンは `js/instrument-icons.js` に自作のSVGパスを保存。canvasでも同じ線を使い回し、色は画面の文字色から受け継ぐ。外部素材やダウンロードなし。
- フォントは既存の同梱ファイルを使用。出典とライセンスは `../fonts/OFL-*.txt`。新しいダウンロードなし。

## 副顧問・朝野先生

- `advisor-asano.webp`：本作品のため、組み込みimage_genで新しく制作した架空の若い副顧問。既存の自作部員の原画を画風の参考にし、制服と区別できる紺のカーディガン・丸眼鏡にした。外部作品や素材は使っていない。
- 1254×1254pxの原画を同じ画素数のWebPへ圧縮（品質85、141,506バイト）。縮小した原稿を拡大表示せず、48〜56pxの枠でも鮮明に見せる。同じ画像を各場面で使い回す。制作記録は `design/growth-guide/portrait-source.json`。

## 部員の顔と全身（2026年12月16日）

- `people/f000-1.webp`〜`f099-3.webp`：部員100人の顔。番号の後ろが学年で、1枚に ふだん・うれしい・くやしい が並ぶ。`people/b000.webp`〜`b099.webp`：同じ100人の全身。1枚に1年・2年・3年が並ぶ。`people/s000.webp`〜`s099.webp`：同じ顔を小さく出すために縮めたもの。
- どちらも、下の「顔の原画」を見本に、Codexの組み込み画像生成で本作品のために新規制作。1人につき1枚の中へ3学年を並べて描かせ、同じ子のまま少しずつ育つようにした。外部の作品・素材・新しいダウンロードはない。部員は架空の人物。
- 指示の全文と作り方は `design/people/generate.py`、切り分けは `tools/build_people.py`、1枚ごとの大きさは `design/people/manifest.json`。
- 目や口の線を動かして表情を作っていた前の絵（`faces/moods`）は、口の形が不自然だったため使わない。

## 個性のある23人の顔と全身（2026年12月22日・23日）

- `people/f100-1.webp`〜`f122-3.webp`・`people/b100.webp`〜`b122.webp`・`people/s100.webp`〜`s122.webp`：形式は上の100人と同じ。Codexの組み込み画像生成で本作品のために新規制作。画風の見本には本作品の部員の顔だけを使い、外部の作品・素材・新しいダウンロードはない。全員が架空の人物。
- 設定は `design/people/characters.py`、指示の全文は `design/people/generate_new.py`。背景はmacOS標準の切り抜きを手がかりに、自作の `tools/build_people.py` で抜いた。

## いろいろな国の26人の顔と全身（2026年12月24日）

- `people/f123-1.webp`〜`f148-3.webp`・`people/b123.webp`〜`b148.webp`・`people/s123.webp`〜`s148.webp`：形式と作り方は上の23人と同じ。Codexの組み込み画像生成で本作品のために新規制作。画風の見本には本作品の部員の顔だけを使い、外部の作品・素材・新しいダウンロードはない。全員が架空の人物で、名前も実在の人のものではない。

## 顔の原画（上の絵の見本。ゲームには入れない）

置き場所は `design/people/originals/`。

- `plain-01.webp`〜`plain-03.webp`：高1寄りの素朴な30人（女子23人・男子7人）を、組み込みimage_genで本作品のために新規制作。最終プロンプトは `design/stage-faces/prompts.json`。外部作品は使っていない。
- `portraits-01.webp`：かわいい女子8人・かっこいい男子1人と、追加の男子1人。制作記録は `design/face-revision/prompts.json`。
- `classmates-04.webp`〜`classmates-09.webp`：60人（女子40・男子20）を組み込みimage_genで本作品向けに新規制作。プロンプトと原稿は `design/cast100/sources.json`。
- 合計100候補（女子71・男子29）。配役は `js/face-cast.js`。`tools/build_faces.py` で画素数のままWebPへ圧縮し、品質と枠は `manifest.json` に記録。

## アプリアイコン

- `app-icon.svg`：2026年12月25日にオーナーが選んだ、紙色の地に紺のトランペットの線画だけを置いた自作SVG。画像生成は使わず、管・ベル・ピストンの線を手で記述した。文字とフォントは使っていない。制作原稿は `design/icon-wordless/build.py`（線画は `design/icon-typeset/build.py` と同じもの）。
- `../icon-180.png`・`../icon-64.png`・iOSの `icon-1024.png`：同じSVGをmacOS標準のNSImageで1024pxへ描画し、`design/icon-wordless/export.py` で書き出し・縮小した。RGB・透過なし・各200KB未満。外部素材・新しいダウンロードなし。題名入りの前のアイコンは `design/icon-typeset/` に残した。
