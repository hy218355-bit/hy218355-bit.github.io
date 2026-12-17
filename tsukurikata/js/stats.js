'use strict';
/* 利用状況の記録（2026年12月17日、オーナーが「入れられる？」→「はい」）。iPhone・iPadアプリだけで、ブラウザ版では何もしない。
   送るのは、開いた・何年目の何月まで進んだ・離れたときの画面・全曲パックの案内を見た／買うを押した／その結果、の6つだけ。
   部員や学校の名前、セーブの中身、録音、選んだ曲や賞は送らない。アプリ側（Stats.swift）も、決めた項目のほかは捨てる。
   送るかどうかはアプリが覚えていて、日誌の設定「利用状況を送る」で止められる。セーブには足さない。
   項目と見方は tsukurikata-ios/Analytics.md。項目を足すときは、Stats.swift の一覧とプライバシーポリシーも直す */
// on：送っているか（アプリの答えが来るまでは null）／at：最後に知らせた年と月／seen：見たと知らせた案内／buy：買うを押した場所／left：アプリを離れた時刻
// known：全曲パックを持っているかの知らせが届いた（届く前は、持っている人にも案内が一瞬出るので数えない）
const STATS = {on: null, at: '', seen: {}, buy: '', left: 0, watch: null, known: false};
const STATS_REOPEN = 30 * 60 * 1000;   // 30分より長く離れて戻ったら、もう一度「開いた」とする

function statPlace(){
  const w = S.phase === 'winter';
  return {year_no: coachYears(S), month: w ? winterStep(S).m : wkMonth(S.week), phase: S.phase};
}
function stat(name, more){
  if(!window.TSUKURIKATA_NATIVE || typeof S === 'undefined' || !S) return;
  nativePost({type: 'stat', name, lang: window.SuibuLanguage?.get() || 'ja', props: {...statPlace(), ...more}});
}
// いま見えている画面。広い画面ではタブがなく全部が並ぶので wide
function statScreen(){
  if(document.getElementById('langPicker')) return 'language';
  for(const [id, name] of [['announce', 'result'], ['conduct', 'stage'], ['gradRoll', 'graduation']]){
    const el = document.getElementById(id); if(el && !el.hidden) return name;
  }
  return narrow.matches ? U.tab : 'wide';
}
const statMonth = () => { const p = statPlace(); return `${p.year_no}:${p.month}`; };
// 起動のとき：いまの場所を覚えて「開いた」を送り、送るかどうかをアプリにたずねる
function statStart(){
  if(!window.TSUKURIKATA_NATIVE) return;
  STATS.at = statMonth();
  stat('app_opened');
  nativePost({type: 'stats'});
  document.addEventListener('visibilitychange', () => {
    if(document.hidden){ STATS.left = Date.now(); stat('app_left', {screen: statScreen()}); }
    else if(STATS.left && Date.now() - STATS.left > STATS_REOPEN) stat('app_opened');
  });
  document.getElementById('passBox')?.addEventListener('toggle', e => { if(e.target.open) statPassSeen('log'); });
}
// 部を保存するたびに呼ばれ、月が変わったときだけ送る
function statProgress(){
  if(!window.TSUKURIKATA_NATIVE || !STATS.at) return;
  const at = statMonth(); if(at === STATS.at) return;
  STATS.at = at; stat('month_reached');
}
// 全曲パックの案内を見た（choose 選曲の画面の案内・card 曲のカードの中・log 日誌）。同じ年の同じ場所は1回だけ
function statPassSeen(where){
  if(!window.TSUKURIKATA_NATIVE || !STATS.known || PASS.owned) return;
  const key = `${coachYears(S)}:${where}`; if(STATS.seen[key]) return;
  STATS.seen[key] = true; stat('pass_seen', {where});
}
// 選曲の画面の案内は長い一覧の途中にあるので、半分より多く見えたときに数える
function statPassOffer(){
  if(!window.TSUKURIKATA_NATIVE || !('IntersectionObserver' in window)) return;
  STATS.watch?.disconnect(); STATS.watch = null;
  if(!STATS.known || PASS.owned) return;
  const el = document.querySelector('[data-pass-offer]'); if(!el || STATS.seen[`${coachYears(S)}:choose`]) return;
  STATS.watch = new IntersectionObserver(list => {
    if(!list.some(x => x.isIntersecting)) return;
    STATS.watch?.disconnect(); STATS.watch = null; statPassSeen('choose');
  }, {threshold: .5});
  STATS.watch.observe(el);
}
function statPassBuy(where){ STATS.buy = where; stat('pass_buy', {where}); }
// 買うを押したあとの結果（ok・pending・cancel・error）。承認待ちは、あとで承認されたときに ok を送る
function statPassResult(result, owned){
  if(!STATS.known){ STATS.known = true; statPassOffer(); }
  const r = result || (owned ? 'ok' : '');
  if(!STATS.buy || !r) return;
  stat('pass_result', {where: STATS.buy, result: r});
  if(r !== 'pending') STATS.buy = '';
}
// アプリからの知らせ：送っているかどうか。設定の行は、この知らせが来たとき（アプリの中）だけ出す
function onStats(on){ STATS.on = !!on; if(typeof renderPrefs === 'function') renderPrefs(); }
function statSet(on){ STATS.on = on; nativePost({type: 'stats', on}); }
