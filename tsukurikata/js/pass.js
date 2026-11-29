'use strict';
/* 全曲パック（2026年11月29日、オーナーの「3曲無料＋980円で全曲」「Web版も3曲だけ」）。
   無料で選べる自由曲は3曲。課題曲は大会が出す曲なので、買ったかどうかに関係なく吹ける。お手本といまの部の試聴は全曲できる。
   全曲を選べるかどうかはアプリ（StoreKit）が決め、ここでは知らせを受けて覚えるだけ。セーブには足さない。
   前から遊んでいる人（全曲パックを入れる前の版をダウンロードした人）は、アプリが「持っている」と知らせてくる。
   ブラウザ版では買えないので3曲だけで、全曲はApp Storeのアプリへ案内する。
   その年に選んである曲は、鍵があってもその年度の終わりまで吹ける（鍵は選曲のときだけ）。 */
const FREE_PIECES = ['galop', 'pomp', 'canon'];
const STORE_URL = 'https://apps.apple.com/app/id6830030864';
// owned：全曲を選べる／price：App Storeの表示価格／busy：買う・復元の途中／note：結果の知らせ
const PASS = {owned: false, price: '', busy: false, note: ''};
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
  if(PASS.owned && !was && st.result) toast('すべての曲を選べるようになった', 3500);
  passRefresh();
}
function passBuy(){
  if(!window.TSUKURIKATA_NATIVE || PASS.busy || PASS.owned) return;
  PASS.busy = true; PASS.note = ''; passRefresh();
  nativePost({type: 'pass', act: 'buy'});
}
function passRestore(){
  if(!window.TSUKURIKATA_NATIVE || PASS.busy) return;
  PASS.busy = true; PASS.note = ''; passRefresh();
  nativePost({type: 'pass', act: 'restore'});
}
// 全曲パックの案内（選曲のカードの中と、日誌の「全曲パック」で同じものを使う）
function passPanel(){
  if(PASS.owned) return `<p class="pass-own">${uiIcon('check')}すべての曲を選べます</p>`;
  if(!window.TSUKURIKATA_NATIVE){
    return `<p>自由曲を、すべての曲から選べるようになります。全曲パックは、App Storeのアプリで買えます。</p>
      <div class="row"><a class="btn small primary" href="${STORE_URL}" target="_blank" rel="noopener">App Storeで見る</a></div>`;
  }
  const buy = PASS.price ? `${esc(PASS.price)}で買う` : '買う';
  return `<p>自由曲を、すべての曲から選べるようになります。1回買えば、ずっと使えます。</p>
    <div class="row"><button class="btn small primary" type="button" data-pass="buy"${PASS.busy ? ' disabled aria-busy="true"' : ''}>${buy}</button><button class="btn small" type="button" data-pass="restore"${PASS.busy ? ' disabled' : ''}>買ったものを復元</button></div>
    ${PASS.note ? `<p class="pass-note" role="status">${esc(PASS.note)}</p>` : ''}`;
}
// 日誌の「全曲パック」と、開いている選曲のカードを描き直す
function passRefresh(){
  const box = document.getElementById('passBody');
  if(box) box.innerHTML = passPanel();
  for(const el of document.querySelectorAll('[data-pass-panel]')) el.innerHTML = passPanel();
  // 選曲の画面なら、鍵の有無が変わったカードを描き直す
  if(typeof S !== 'undefined' && S && S.phase === 'choose' && typeof renderWeek === 'function' && document.querySelector('[data-piece-card]')){
    const lockedNow = PIECE_IDS.filter(pieceLocked).join(','), shown = [...document.querySelectorAll('[data-act="passopen"]')].map(b => b.dataset.pid).join(',');
    if(lockedNow !== shown) renderWeek();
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
  card.appendChild(box);
  card.querySelector('[data-act="passopen"]')?.setAttribute('aria-expanded', 'true');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pass]'); if(!b) return;
  if(b.dataset.pass === 'buy') passBuy(); else if(b.dataset.pass === 'restore') passRestore();
});
// アプリに、いまの状態をたずねる（答えは onPiecePass で届く）
if(window.TSUKURIKATA_NATIVE) nativePost({type: 'pass', act: 'state'});
