'use strict';
/* 部員を押すと、本人が押した所から飛び出し、舞台の明かりの中に立つ。押すたびに跳ねて別のひと言を話し、
   演奏中は自分が吹いている間だけ ♪ が立ちのぼる。ほかの所を押すと、元の場所へ帰る。
   見るだけで、練習の指示・席・保存には触らない。顔が選ぶボタンや見出しの中にあるときは、元の操作のまま。 */
const PEEK_AT = '.member-face[data-face],.member-body[data-body]', PEEK_NOT = 'button,label,summary,a,select,.cd-guide,#fx,#memberPeek';
const PEEK = {raf: 0, openedAt: 0, from: null, m: null, lines: [], line: 0, inStage: false, fromStage: false, noteAt: 0, sounding: false, closing: 0};
const peekFull = () => !fxCalm() && U.fxMode === 'full';
// 名前の出どころ：本番の出場者・録音した日の部員・いまの部員・入部待ち・卒業する3年生・残っている録音の順
function peekMember(id, el){
  const stage = el.closest('#conduct') && CD.stageMembers ? [...CD.stageMembers.values()] : [], recorded = el.closest('#memberCard') && U.recordMember;
  for(const list of [stage, recorded ? [recorded] : [], S.members, S.recruits, S.gradMembers]){
    const m = (list || []).find(x => x.id === id); if(m) return m;
  }
  for(const r of (S.recs || []).slice().reverse()){ const m = r.snap?.members?.find(x => x.id === id); if(m) return m; }
  return null;
}
// 話すこと。いまの部員と本番の出場者は、カードと同じひと言から始めて順に。入部前の子は自己紹介だけ。小さいころの姿は話さない
function peekLines(m, grade, inStage){
  if(grade !== Faces.gradeOf(m)) return [];
  if(inStage && !CD.sounding?.has(m.id)) return ['「みんなの音を、よく聴いています」'];
  if(!inStage && !S.members.includes(m)) return (S.gradMembers || []).includes(m) ? [farewellLine(m), ...ownSays(m)] : (S.recruits || []).includes(m) ? introSays(m) : ownSays(m);
  // その子だけのひと言と、いまの様子の言葉をかわるがわる
  const piece = inStage ? CD.perf.pieceId : S.pieceId, own = ownSays(m, talkMonth()), now = memberLines(m, piece, inStage), any = TALK.any[Math.floor(hash(m.id, S.year, S.week, 'any') * TALK.any.length)];
  const lines = [...new Set([...Array(Math.max(own.length, now.length)).keys()].flatMap(i => [own[i], now[i]]).concat(inStage ? [] : any).filter(Boolean))], first = Math.max(0, lines.indexOf(memberSays(m, piece, inStage)));
  return [...lines.slice(first), ...lines.slice(0, first)];
}
function peekSay(){
  const p = $('#memberPeek .peek-say'), text = PEEK.lines[PEEK.line % PEEK.lines.length];
  if(!text) return;
  p.textContent = text;
  if(peekFull()) p.animate([{opacity: 0, transform: 'translateY(10px) scale(.7)'}, {opacity: 1, transform: 'translateY(-3px) scale(1.05)', offset: .6}, {opacity: 1, transform: 'none'}], {duration: 260, delay: PEEK.line ? 0 : 360, easing: 'ease-out', fill: 'backwards'});
}
// 押した所から弧をえがいて飛び、着地でひざを曲げる
const peekPath = (x, y) => [
  {opacity: 0, transform: `translate(${x}px,${y}px) scale(.12) rotate(-14deg)`},
  {opacity: 1, transform: `translate(${x * .55}px,${y * .55 - 70}px) scale(.55) rotate(-4deg)`, offset: .34},
  {opacity: 1, transform: 'translate(0,-26px) scale(.99,1.03) rotate(2deg)', offset: .66},
  {opacity: 1, transform: 'translate(0,0) scale(1.05,.94)', offset: .8},
  {opacity: 1, transform: 'translate(0,-5px) scale(.99,1.02)', offset: .91},
  {opacity: 1, transform: 'none'}];
function openMemberPeek(m, {grade = Faces.gradeOf(m), at = null, inStage = false} = {}){
  const d = $('#memberPeek'), seat = SEAT[m.seat], now = grade === Faces.gradeOf(m);
  clearTimeout(PEEK.closing); PEEK.closing = 0;
  Object.assign(PEEK, {m, inStage, lines: peekLines(m, grade, inStage), line: 0, noteAt: 0, sounding: false, openedAt: performance.now(), from: at});
  // 小さいころの姿を開いたときは、いまの楽器を重ねて書かない
  d.innerHTML = `<div class="peek-stage"><i class="peek-beam" aria-hidden="true"></i><p class="peek-say" aria-live="polite"${PEEK.lines.length ? '' : ' hidden'}></p>
    <button class="peek-figure" type="button" aria-label="${esc(m.name)}"><i class="peek-floor" aria-hidden="true"></i><span class="peek-jump">${memberBody(m, 0, {grade})}</span><span class="peek-notes" aria-hidden="true"></span></button>
    <div class="peek-name"><b id="memberPeekName">${esc(m.name)}</b>${characterTag(m)}<small>${now && seat ? instrumentIcon(seat.inst) : ''}<span>${grade}年${now && seat ? '・' + esc(PART_LABEL[seat.part]) : ''}</span></small></div>
    <button class="btn small peek-listen" type="button" aria-pressed="false" hidden></button></div><button class="help-button peek-close" type="button" aria-label="閉じる">${uiIcon('close')}</button>`;
  d.dataset.motion = peekFull() ? 'full' : 'off';
  hideTip(); haptic('tap');
  // 指揮や結果発表の上にも出るよう、ブラウザの、いちばん手前に出す仕組みを使う。裏の操作と、閉じたあとの操作先もブラウザに任せる
  if(!d.open) d.showModal();
  // 裏に開いた同じ部員のカードは、帰るまで見せない
  document.documentElement.classList.toggle('peeking', PEEK.fromStage);
  peekListenSync(); peekSay();
  if(peekFull()){
    const foot = d.querySelector('.peek-figure').getBoundingClientRect(), [x, y] = at || [innerWidth / 2, innerHeight];
    d.querySelector('.peek-jump').animate(peekPath(x - (foot.left + foot.width / 2), y - foot.bottom + 20), {duration: 560, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'backwards'});
  }
  cancelAnimationFrame(PEEK.raf); PEEK.raf = requestAnimationFrame(peekFrame);
}
function closeMemberPeek(now = false){
  const d = $('#memberPeek'); if(!d.open || (PEEK.closing && !now)) return;
  const end = () => { clearTimeout(PEEK.closing); PEEK.closing = 0; cancelAnimationFrame(PEEK.raf); PEEK.m = null; document.documentElement.classList.remove('peeking'); if(d.open) d.close(); };
  if(now || !peekFull()) return end();
  // 元の場所へ帰る。動きが終わる知らせを待たず、時間で必ず閉じる
  const foot = d.querySelector('.peek-figure').getBoundingClientRect(), [x, y] = PEEK.from || [innerWidth / 2, innerHeight];
  d.dataset.motion = 'out';
  d.querySelector('.peek-jump').animate([{transform: 'none', opacity: 1}, {transform: `translate(${x - (foot.left + foot.width / 2)}px,${y - foot.bottom + 20}px) scale(.12)`, opacity: 0}], {duration: 190, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'forwards'});
  PEEK.closing = setTimeout(end, 180);
}
function peekHop(){
  if(PEEK.closing) return;
  haptic('tap');
  if(peekFull()) $('#memberPeek .peek-jump').animate([{transform: 'none'}, {transform: 'scale(1.05,.93)', offset: .16}, {transform: 'translateY(-34px) scale(.98,1.03)', offset: .48}, {transform: 'scale(1.05,.94)', offset: .8}, {transform: 'none'}], {duration: 420, easing: 'ease-out'});
  if(PEEK.lines.length > 1){ PEEK.line++; peekSay(); }
}
// 本人の音だけを聴くボタン。裏のカードの同じボタンをそのまま使い、押された印と文言もそろえる
const peekListenSource = () => document.querySelector(PEEK.inStage ? '#cdMember:not([hidden]) [data-cdm="solo"]' : '#memberCard:not([hidden]) [data-mact="solo"]:not([hidden]),#memberCard:not([hidden]) [data-mact="recordsolo"]');
function peekListenSync(){
  const b = $('#memberPeek .peek-listen'), from = PEEK.fromStage ? peekListenSource() : null;
  if(!b) return;
  b.hidden = !from;
  if(!from) return;
  const on = from.getAttribute('aria-pressed') === 'true', key = `${on}|${from.textContent}`;
  if(b.dataset.key !== key){ b.dataset.key = key; b.setAttribute('aria-pressed', String(on)); b.innerHTML = `${uiIcon(on ? 'members' : 'play')}<span>${esc(from.textContent.trim())}</span>`; }
}
function peekFrame(t){
  const d = $('#memberPeek'), m = PEEK.m;
  if(!d.open || !m) return;
  // 本番が終わったら、結果の前に帰る
  if(PEEK.inStage && ($('#conduct').hidden || CD.phase !== 'watch')){ closeMemberPeek(true); return; }
  peekListenSync();
  const p = U.playing && U.ptr?.[m.seat], on = !!(p && p.mid === m.id && (!E.pb || E.pb.audible(p.mid, E.solo)) && levelAt(p, U.lastT).lv > .06);
  if(on !== PEEK.sounding){ PEEK.sounding = on; d.toggleAttribute('data-sounding', on); }
  if(on && t - PEEK.noteAt > 420 && peekFull()){
    PEEK.noteAt = t;
    const note = document.createElement('i'), side = Math.random() < .5 ? -1 : 1, x = side * (34 + Math.random() * 26);
    note.innerHTML = uiIcon('note'); d.querySelector('.peek-notes').appendChild(note);
    note.animate([{opacity: 0, transform: `translate(${x * .5}px,20px) scale(.5)`}, {opacity: 1, transform: `translate(${x}px,-20px) scale(1)`, offset: .3}, {opacity: 0, transform: `translate(${x * 1.5}px,-96px) scale(.9) rotate(${side * 16}deg)`}], {duration: 1200, easing: 'ease-out', fill: 'forwards'});
    setTimeout(() => note.remove(), 1200);
  }
  PEEK.raf = requestAnimationFrame(peekFrame);
}
// 舞台の部員を押したとき。押した所から飛び出し、閉じるとカードが残る
function peekFromStage(m, e, inStage){ PEEK.fromStage = true; openMemberPeek(m, {at: [e.clientX, e.clientY], inStage}); }
// 押した所の部員と学年。練習の行と部員の話は、名前を押しても同じ
function peekTarget(t){
  if(!t?.closest || t.closest(PEEK_NOT)) return null;
  const el = t.closest(PEEK_AT) || t.closest('.pm .who,.story-person')?.querySelector(PEEK_AT);
  return el && !el.closest(PEEK_NOT) ? el : null;
}
document.addEventListener('click', e => {
  const d = $('#memberPeek');
  if(d.open){
    if(performance.now() - PEEK.openedAt < 250) return;
    if(e.target.closest('.peek-listen')){ peekListenSource()?.click(); peekListenSync(); }
    else if(e.target.closest('.peek-figure')) peekHop();
    else closeMemberPeek();
    return;
  }
  const el = peekTarget(e.target), m = el && S && peekMember(el.dataset.face || el.dataset.body, el);
  if(!m) return;
  // 卒業式では、見ている間に次の人へ送らない
  if(el.closest('#gradRoll')) pauseGradRoll();
  const r = el.getBoundingClientRect();
  PEEK.fromStage = false;
  openMemberPeek(m, {grade: Number(el.dataset.grade) || undefined, at: [r.left + r.width / 2, r.top + r.height / 2], inStage: !!el.closest('#conduct.watch')});
});
// 開いている間のキーは、裏の本番や結果発表へ渡さない。Escapeは部員だけを帰す
window.addEventListener('keydown', e => {
  if(!$('#memberPeek').open) return;
  e.stopImmediatePropagation();
  if(e.key === 'Escape'){ e.preventDefault(); if(!e.repeat) closeMemberPeek(); }
}, true);
