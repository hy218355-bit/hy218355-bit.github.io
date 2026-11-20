# App Storeの動画（アプリプレビュー）

2026年11月20日。オーナーの「何をするゲームか分かりにくい。演奏動画入れたい」で作った。中身はオーナーが選んだ「成長の聴き比べ＋指揮＋金賞」、言語は「日本語と英語だけ」。字幕はオーナーの「最初は下手でも　少しずつ上手くなっていく　吹奏楽育成シミュレーション」に合わせた。

## 流れ（23.8秒）

| 区間 | 画面 | 字幕（日本語） | 字幕（英語） |
| --- | --- | --- | --- |
| A 5.4秒 | 1年目の4月、5人の合奏 | 吹奏楽育成シミュレーション／最初は下手でも／1年目の4月。部員は5人 | A school band training sim / They start out shaky / Year 1, April: five players |
| B 6.6秒 | 3年目、39人で同じ曲 | 少しずつ上手くなっていく／3年目。39人で同じ曲を | Then they get better / Year 3: the same piece with 39 players |
| C 7.0秒 | タップで指揮 | タップで指揮する／テンポも強弱も、あなたの手で | Tap to conduct / Set the tempo and dynamics yourself |
| D 4.8秒 | 県大会の結果発表（実際の進行で出た金賞） | 吹奏楽育成シミュレーション／めざせ、金賞／コンクールの結果発表 | A school band training sim / Go for gold / Competition results |

iPhoneは886×1920、iPadは1200×1600（舞台・指揮・発表を4:3で切り出す）。30コマ/秒、H.264＋AAC。字幕は下の紺の帯に、紙色・真鍮色で入れる。

## 作り方

1. `capture_video.py --device <シミュレータ> --language ja|en --out <素材>`：撮影用の製品のコピーに`capture_video.js`だけを差し込み、`simctl io recordVideo`で画面を録る。音はシミュレータの録画に入らないので、ゲームの音の出口の手前で写し取ってログでMacへ送る（`game.wav`）。始めに全画面を一瞬だけ赤紫にして、映像と音の時刻を合わせる。部は掲載画像と同じ3年目の部、1年目は乱数の種だけ固定した新しい部。能力は上書きせず、製品の関数で進める。
2. `swiftc -O -o <場所>/compose compose.swift`、`text_png`は`../store-features/l10n/text_png.swift`から作る。
3. `python3 build.py <素材> ja|en iphone|ipad <text_png> <compose> <出力.mp4>`：区間の切り出し・字幕・音のつなぎ（30msのフェード）。

録る前にシミュレータの言語を合わせる（`../store-features/README.md`の撮影の注意）。撮影中に見つけた製品の不具合（予約が遅れた音で曲線を使うとiPhoneで後の音が止まる）は`samples.js`で直した。

ASCには日本語へ日本語の動画、ほかの20地域へ英語の動画を、掲載画像と同じ枠（`IPHONE_61`・`IPAD_PRO_3GEN_129`）で上げる（`release-kit/src/upload-preview.mjs`、表紙は10秒の39人の舞台）。確認用の動画は`review/`（各16〜18MBなのでリポジトリに入れない）。
