'use strict';
/* 全曲パック（2026年11月29日、オーナーの「3曲無料＋980円で全曲」「Web版も3曲だけ」）。
   無料で選べる自由曲は3曲。課題曲は大会が出す曲なので、買ったかどうかに関係なく吹ける。お手本といまの部の試聴は全曲できる。
   全曲を選べるかどうかはアプリ（StoreKit）が決め、ここでは知らせを受けて覚えるだけ。セーブには足さない。
   買う案内は選曲のときだけ（2026年12月7日、オーナーの「課金増えるようなUIUXよろしく」）：鍵のついた曲の前に、何が増えて・いくらかが見える案内カード。
   鍵のついた曲を聴きはじめると、そのカードに案内が開く。買えたら、その曲のカードへ戻して「決める」を光らせる。本番の結果や相談の途中には出さない。
   前から遊んでいる人（全曲パックを入れる前の版をダウンロードした人）は、アプリが「持っている」と知らせてくる。
   ブラウザ版では買えないので3曲だけで、全曲はApp Storeのアプリへ案内する。
   その年に選んである曲は、鍵があってもその年度の終わりまで吹ける（鍵は選曲のときだけ）。 */
const FREE_PIECES = ['galop', 'pomp', 'canon'];
const STORE_URL = 'https://apps.apple.com/app/id6830030864';
// owned：全曲を選べる／price：App Storeの表示価格／busy：買う・復元の途中／note：結果の知らせ／from：買う・復元を押した曲のカード
const PASS = {owned: false, price: '', busy: false, note: '', from: null};
const pieceLocked = id => !PASS.owned && !FREE_PIECES.includes(id);

// アプリからの知らせ。{owned, price, result}（result：ok・pending・cancel・error・restored・none）
function onPiecePass(st){
  st = st || {};
  const was = PASS.owned;
  PASS.owned = !!st.owned;
  if(st.price) PASS.price = String(st.price);
  if(st.result){
    PASS.busy = false;
    PASS.note = {pending: 'おうちの人の承認を待っています。承認されると選べるようになります。', error: '買えませんでした。時間をおいて、もう一度お試しください。',
      none: '復元できるものはありませんでした。'}[st.result] || '';
  }
  if(PASS.owned && !was && st.result) toast('すべての曲を選べるようになりました', 3500);
  statPassResult(st.result, PASS.owned && !was);
  // 承認待ちのあいだは、どの曲から買おうとしたかを覚えておく（あとで承認されたら、その曲へ戻る）
  const from = PASS.from;
  if(PASS.owned || (st.result && st.result !== 'pending')) PASS.from = null;
  passRefresh();
  if(PASS.owned && !was) passLand(from);
}
// from：買う・復元を押したときの曲（選曲のカードの中から押したときだけ）／where：押した場所（利用状況の記録だけに使う）
function passBuy(from, where){
  if(!window.TSUKURIKATA_NATIVE || PASS.busy || PASS.owned) return;
  PASS.busy = true; PASS.note = ''; PASS.from = from || null; passRefresh();
  statPassBuy(where || 'log');
  nativePost({type: 'pass', act: 'buy'});
}
function passRestore(from){
  if(!window.TSUKURIKATA_NATIVE || PASS.busy) return;
  STATS.buy = '';   // 復元の結果を、買うの結果として数えない
  PASS.busy = true; PASS.note = ''; PASS.from = from || null; passRefresh();
  nativePost({type: 'pass', act: 'restore'});
}
// 買えたら、案内を開いていた曲のカードへ戻して「決める」を光らせる（鍵がとれて並び順が変わるので、探させない）。
// 曲は決めない。決めるのは、これまでどおり本人の2回押し
function passLand(pid){
  const card = pid && document.querySelector(`[data-piece-card="${pid}"]`); if(!card) return;
  const b = card.querySelector('[data-act="choose"]'); if(!b) return;
  if(typeof openPiece === 'function') openPiece(pid);
  const calm = typeof fxCalm === 'function' && (fxCalm() || U.fxMode !== 'full');
  card.scrollIntoView({block: 'center', behavior: calm ? 'auto' : 'smooth'});
  b.classList.add('guide'); b.focus({preventScroll: true});
}
// 買う・復元のボタン（ブラウザ版は買えないので、App Storeへの案内）と、結果の知らせ
function passButtons(){
  if(!window.TSUKURIKATA_NATIVE) return `<div class="row"><a class="btn small primary" href="${STORE_URL}" target="_blank" rel="noopener">App Storeで見る</a></div>`;
  const buy = PASS.price ? `${esc(PASS.price)}で買う` : '買う';
  return `<div class="row"><button class="btn small primary" type="button" data-pass="buy"${PASS.busy ? ' disabled aria-busy="true"' : ''}>${buy}</button><button class="btn small" type="button" data-pass="restore"${PASS.busy ? ' disabled' : ''}>買ったものを復元</button></div>
    ${PASS.note ? `<p class="pass-note" role="status">${esc(PASS.note)}</p>` : ''}`;
}
// 何が増えるかを、文ではなく3つの印で見せる（増える曲の数・これから足す曲・1回だけ）
function passFacts(){
  const n = PIECE_IDS.filter(pieceLocked).length;
  return `<ul class="pass-facts"><li>${uiIcon('note')}あと${n}曲</li><li>${uiIcon('star')}これから足す曲も</li><li>${uiIcon('check')}買うのは1回だけ</li></ul>`;
}
// 選曲のカードの中に開く案内（鍵を押したとき・鍵のついた曲を聴いたとき）
function passPanel(){
  if(PASS.owned) return `<p class="pass-own">${uiIcon('check')}すべての曲を選べます</p>`;
  return `<p>${window.TSUKURIKATA_NATIVE ? '自由曲を、すべての曲から選べるようになります。1回買えば、ずっと使えます。' : '自由曲を、すべての曲から選べるようになります。全曲パックは、App Storeのアプリで買えます。'}</p>${passButtons()}`;
}
// 選曲の画面で、鍵のついた曲の前に置く案内（押さなくても、何が増えて・いくらかが見える）。日誌の「全曲パック」も同じ印とボタン
function passOffer(){
  return `<h3>${uiIcon('lock')}全曲パック</h3>${passFacts()}${passButtons()}`;
}
function passOfferCard(){
  return PASS.owned ? '' : `<div class="pass-offer" data-pass-offer>${passOffer()}</div>`;
}
// 日誌の「全曲パック」と、開いている選曲のカードを描き直す
function passRefresh(){
  const box = document.getElementById('passBody');
  if(box) box.innerHTML = PASS.owned ? passPanel() : passFacts() + passButtons();
  for(const el of document.querySelectorAll('[data-pass-panel]')) el.innerHTML = passPanel();
  for(const el of document.querySelectorAll('[data-pass-offer]')) el.innerHTML = passOffer();
  // 選曲の画面なら、鍵の有無が変わったカードを描き直す
  if(typeof S !== 'undefined' && S && S.phase === 'choose' && typeof renderWeek === 'function' && document.querySelector('[data-piece-card]')){
    // 並べ方によって順は変わるので、顔ぶれだけをくらべる
    const lockedNow = PIECE_IDS.filter(pieceLocked).sort().join(','), shown = [...document.querySelectorAll('[data-act="passopen"]')].map(b => b.dataset.pid).sort().join(',');
    // 描き直したカードにも、聴いている曲の印（止めるボタンとカードのふち）をそろえる
    if(lockedNow !== shown){ renderWeek(); if(typeof renderPieceListening === 'function') renderPieceListening(); }
  }
}
// 選曲のカードの鍵：押すと、そのカードの中に全曲パックの案内を開く（もう一度押すと閉じる）
function passToggle(pid){
  const card = document.querySelector(`[data-piece-card="${pid}"]`); if(!card) return;
  const open = card.querySelector('[data-pass-panel]');
  for(const el of document.querySelectorAll('[data-pass-panel]')) el.remove();
  for(const b of document.querySelectorAll('[data-act="passopen"]')) b.setAttribute('aria-expanded', 'false');
  if(open) return;
  const box = document.createElement('div');
  box.className = 'pass-panel'; box.dataset.passPanel = pid; box.innerHTML = passPanel();
  (card.querySelector('.piece-body') || card).appendChild(box);
  card.querySelector('[data-act="passopen"]')?.setAttribute('aria-expanded', 'true');
  statPassSeen('card');
}
// 鍵のついた曲を聴きはじめたら、そのカードに案内を開いておく（もう開いていれば何もしない）。聴きたいと思ったその場で、買えることが分かるように
function passOpen(pid){
  const card = document.querySelector(`[data-piece-card="${pid}"]`);
  if(card && !card.querySelector('[data-pass-panel]')) passToggle(pid);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pass]'); if(!b) return;
  const from = b.closest('[data-piece-card]')?.dataset.pieceCard;
  const where = b.closest('[data-pass-panel]') ? 'card' : b.closest('[data-pass-offer]') ? 'choose' : 'log';
  if(b.dataset.pass === 'buy') passBuy(from, where); else if(b.dataset.pass === 'restore') passRestore(from);
});
// アプリに、いまの状態をたずねる（答えは onPiecePass で届く）
if(window.TSUKURIKATA_NATIVE) nativePost({type: 'pass', act: 'state'});
