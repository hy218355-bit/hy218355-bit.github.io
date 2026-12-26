'use strict';
/* アップデート情報（2026年12月26日、オーナーの希望）。タイトル画面・今週の画面の上・日誌の「設定」から、同じ1枚（#newsSheet）を開く。
   ・新しい版を先頭に足す。先頭の版の番号は、アプリの版（MARKETING_VERSION）と同じにする。日付は、公開したあとに書く（先頭は「現在のバージョン」と出る）
   ・遊ぶ人へのお知らせなので、文は「です・ます」で書く。1つは短い1文（長いときは、折れてよい所に「、」を入れる）。遊ぶ人に見える変化だけにする。公開した版の文は、ストアの新機能の欄と食いちがわせない
   ・自分から開いたときだけ見せる。勝手に開く窓や、新着の印は出さない。セーブには関係しない */
const NEWS = [
  {v: '1.3.1', items: [
    ['conduct', '指揮が、やりやすく楽しくなりました'],
    ['note', '新しい曲を6つ追加しました。並べ替えもできます'],
    ['members', '入部してくる仲間が49人増えました'],
    ['talk', '部員を押すと、ひと言話してくれます'],
    ['stage', '本番のあと、部員と先生が話します'],
    ['trend', 'だれがどう伸びたか、毎週見られます'],
    ['week', '2年目から、本番まで一気に進めます'],
    ['check', 'アプリに戻ると、音が消える不具合を直しました'],
  ]},
  {v: '1.3', at: '2026.12.21', items: [
    ['note', '「星条旗よ永遠なれ」など、新しい曲を4つ追加しました'],
    ['check', '一部の文字の形が、そろっていないのを直しました'],
  ]},
  {v: '1.2.3', at: '2026.12.19', items: [
    ['breath', '息つぎやビブラートで、演奏が歌うようになりました'],
    ['globe', '日本語以外の文字の乱れを直しました'],
    ['sliders', '名前なしの利用状況を送り始めました（設定で止められます）'],
  ]},
  {v: '1.2.2', at: '2026.12.17', items: [
    ['members', '部員100人の絵を新しくしました。3年間で顔も姿も育ちます'],
    ['award', '本番の結果で、賞とみんなの顔が先に見られます'],
    ['week', '今週の画面で、部員の話が先頭に出ます'],
    ['check', '部員の名前が切れるのを直しました'],
  ]},
  {v: '1.2.1', at: '2026.12.10', items: [
    ['lock', '「全曲パック」の中身を、分かりやすくしました'],
    ['check', '選曲の画面のはみ出しを直しました'],
  ]},
  {v: '1.2', at: '2026.12.03', items: [
    ['globe', '16の言語で遊べるようになりました'],
    ['note', 'フルートが主役の曲を2つ追加しました'],
    ['lock', '「全曲パック」を追加しました'],
    ['award', 'Game Centerの実績に対応しました'],
    ['star', '毎週の練習で「今週の重点」を選べます'],
    ['play', '去年の部の音と聴き比べられます'],
  ]},
  {v: '1.0', at: '2026.11.20', items: [['crest', 'はじめて公開しました']]},
];
// 日本語と中国語は、「、」「。」と（ ）の切れ目で折る。iPhoneのWebViewは言葉の途中で折るので、切れ目ごとに分けて置く
function newsLine(text){
  const t = window.SuibuLanguage?.text(text) ?? text, lang = window.SuibuLanguage?.get() ?? 'ja';
  if(lang !== 'ja' && !lang.startsWith('zh')) return esc(t);
  return t.match(/（[^）]*）|[^、。，（]*[、。，]|[^、。，（]+/g).map(x => `<span>${esc(x)}</span>`).join('');
}
const newsItems = n => `<ul>${n.items.map(([icon, text]) => `<li>${uiIcon(icon)}<p data-news="${esc(text)}" data-no-i18n>${newsLine(text)}</p></li>`).join('')}</ul>`;
// 先頭（いまの版）は開いておき、前の版は1行ずつ。押すと開く
function renderNews(){
  const [now, ...past] = NEWS;
  $('#newsNow').textContent = now.v;
  $('#newsBody').innerHTML = `<div class="news-now"><h4><b data-no-i18n>${now.v}</b><small>現在のバージョン</small></h4>${newsItems(now)}</div>`
    + past.map(n => `<details class="news-past"><summary data-no-i18n><b>${n.v}</b><time datetime="${n.at.replace(/\./g, '-')}">${n.at}</time></summary>${newsItems(n)}</details>`).join('');
}
function openNews(){
  const d = $('#newsSheet'); if(d.open) return;
  hideTip(); haptic('tap');
  for(const x of d.querySelectorAll('.news-past[open]')) x.open = false;
  d.showModal(); d.querySelector('.gw-body').scrollTop = 0; $('#newsTitle').focus({preventScroll: true});   // 閉じるボタンに金の枠を付けない
}
function initNews(){
  renderNews();
  $('#newsBox').insertAdjacentHTML('afterbegin', uiIcon('history')); document.querySelector('.top-news').innerHTML = uiIcon('history');
  document.addEventListener('click', e => { if(e.target.closest('[data-news-open]')) openNews(); });
  // 閉じるボタンか、広い画面では外側を押すと閉じる（Escapeはブラウザが閉じる）
  $('#newsSheet').addEventListener('click', e => { if(e.target.closest('[data-news-close]') || e.target.id === 'newsSheet') $('#newsSheet').close(); });
}
document.addEventListener('languagechange', () => { for(const p of document.querySelectorAll('[data-news]')) p.innerHTML = newsLine(p.dataset.news); });
