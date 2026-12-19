# 利用状況の記録（PostHog）

2026年12月17日、オーナーの「入れられる？」→「はい」。1.2.3 から。iPhone・iPadアプリだけで、Web版には入れない。

## 目的

- どこまで遊ばれているか（何年目の何月でやめるか）
- 全曲パックの案内を見た人のうち、何人が買うか

## 送る記録

StudyQuest・雨宿り・ラインエンドと同じ置き場（project 477067）。**必ず `properties.app = 'tsukurikata'` で絞り、`is_test_device` を外して数える。**

| 記録 | いつ | 付ける項目 |
| --- | --- | --- |
| `app_opened` | 起動したとき。30分より長く離れて戻ったとき | 場所 |
| `month_reached` | 年か月が変わったとき | 場所 |
| `app_left` | アプリを離れたとき | 場所・`screen`（week／play／members／log、stage 本番と指揮、result 結果発表、graduation 卒業式、language 言語選び、wide iPadなど全部が並ぶ画面） |
| `pass_seen` | 全曲パックの案内が見えたとき（1回の起動で、同じ年の同じ場所は1回） | 場所・`where`（choose 選曲の案内カード、card 曲のカードの中、log 日誌） |
| `pass_buy` | 買うボタンを押したとき | 場所・`where` |
| `pass_result` | その結果 | 場所・`where`・`result`（ok／pending／cancel／error） |

- 場所＝`year_no`（顧問の何年目か）・`month`・`phase`（choose 選曲前／chooseSet 課題曲／week ふだんの週／end 秋の本番のあと／winter 冬）
- 全部に付くもの：`app`・`app_version`・`app_build`・`device`（iphone／ipad／mac）・`lang`・`first_day`（この仕組みの入った版を初めて開いた日）・`had_save`（その日より前から遊んでいたか）・端末ごとのでたらめな番号（`distinct_id`）
- 開発版と TestFlight（Apple の審査も同じ）は `is_test_device: true`。一度付いた端末は、App Store の版に替えても付いたまま
- 復元の結果、セーブの中身、名前、選んだ曲、賞、エラーは送らない

## 守ること

- 項目を足すときは、`tsukurikata/js/stats.js`・`Stats.swift` の `allowed`・プライバシーポリシー（`tsukurikata/legal/documents.json`。16言語）・この表・App Store の申告を一緒に直す。`node tsukurikata/tools/check_stats.js` が、ページとアプリの一覧のずれを見つける
- 値は0〜999の数か、16字までの英字の言葉だけ。日本語の文字はアプリ側で捨てる
- 日誌の設定「利用状況を送る」をオフにすると、ためた記録と番号を消し、以後は何も送らない

## 1.2.3 を出したときにしたこと（2026年12月19日）

オーナーが文面を見て「はい」。

1. 公開用のプライバシーポリシーとサポートのページを main へ上げた（4de9571）
2. App Store の「App のプライバシー」を「データの収集なし」から変えた：使用状況データ＝製品の操作、購入＝購入履歴、識別子＝デバイスID（端末ごとの番号を送るので足した）。3つとも、ユーザーに関連付けない・トラッキングに使わない・目的はアナリティクス。ストアには「Data Not Linked to You」で出る
3. 審査メモに、匿名の利用状況だけを送り、日誌の設定で止められることを書いた（`design/app-store/l10n/review-notes-1.2.3.txt`）
4. TestFlight で `pass_result` を確かめるのは省いた（テスターがいない）。公開後に PostHog で、買う・やめる・承認待ちの結果が入るかを見る

## 動作確認

手元の受け口へ送るには、開発版を起動引数 `-statsEndpoint http://127.0.0.1:ポート/batch/` で開く。セルフテストでは何も送らない。
