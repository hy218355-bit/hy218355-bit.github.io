'use strict';
/* 部員の顔や全身を押すと、全身の絵を大きく出す。もう一度どこかを押すと閉じる。
   見るだけで、練習の指示・席・再生・保存には触らない。顔が選ぶボタンや見出しの中にあるときは、元の操作のまま。 */
const PEEK_AT = '.member-face[data-face],.member-body[data-body]', PEEK_NOT = 'button,label,summary,a,select,.cd-guide,#fx,#memberPeek';
let peekOpenedAt = 0;
// 名前の出どころ：本番の出場者・録音した日の部員・いまの部員・入部待ち・卒業する3年生・残っている録音の順
function peekMember(id, el){
  const stage = el.closest('#conduct') && CD.stageMembers ? [...CD.stageMembers.values()] : [], recorded = el.closest('#memberCard') && U.recordMember;
  for(const list of [stage, recorded ? [recorded] : [], S.members, S.recruits, S.gradMembers]){
    const m = (list || []).find(x => x.id === id); if(m) return m;
  }
  for(const r of (S.recs || []).slice().reverse()){ const m = r.snap?.members?.find(x => x.id === id); if(m) return m; }
  return null;
}
function openMemberPeek(m, grade = Faces.gradeOf(m)){
  const d = $('#memberPeek'), seat = SEAT[m.seat], now = grade === Faces.gradeOf(m);
  // 小さいころの姿を開いたときは、いまの楽器を重ねて書かない
  d.innerHTML = `<div class="peek-card">${memberBody(m, 0, {grade})}<b id="memberPeekName">${esc(m.name)}</b><small>${now && seat ? instrumentIcon(seat.inst) : ''}<span>${grade}年${now && seat ? '・' + esc(PART_LABEL[seat.part]) : ''}</span></small></div><button class="help-button peek-close" type="button" aria-label="閉じる">${uiIcon('close')}</button>`;
  d.dataset.motion = fxCalm() || U.fxMode !== 'full' ? 'off' : 'full';
  hideTip(); haptic('tap'); peekOpenedAt = performance.now();
  // 指揮や結果発表の上にも出るよう、ブラウザの、いちばん手前に出す仕組みを使う。裏の操作と、閉じたあとの操作先もブラウザに任せる
  if(!d.open) d.showModal();
}
function closeMemberPeek(){ const d = $('#memberPeek'); if(d.open) d.close(); }
// 押した所の部員と学年。練習の行と部員の話は、名前を押しても同じ
function peekTarget(t){
  if(!t?.closest || t.closest(PEEK_NOT)) return null;
  const el = t.closest(PEEK_AT) || t.closest('.pm .who,.story-person')?.querySelector(PEEK_AT);
  return el && !el.closest(PEEK_NOT) ? el : null;
}
document.addEventListener('click', e => {
  const d = $('#memberPeek');
  if(d.open){ if(performance.now() - peekOpenedAt > 250) closeMemberPeek(); return; }
  const el = peekTarget(e.target), m = el && S && peekMember(el.dataset.face || el.dataset.body, el);
  if(!m) return;
  // 卒業式では、見ている間に次の人へ送らない
  if(el.closest('#gradRoll')) pauseGradRoll();
  openMemberPeek(m, Number(el.dataset.grade) || undefined);
});
// 開いている間のキーは、裏の本番や結果発表へ渡さない。Escapeは絵だけを閉じる
window.addEventListener('keydown', e => {
  if(!$('#memberPeek').open) return;
  e.stopImmediatePropagation();
  if(e.key === 'Escape'){ e.preventDefault(); if(!e.repeat) closeMemberPeek(); }
}, true);
