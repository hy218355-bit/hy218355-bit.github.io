'use strict';
/* タイトル画面（2026年12月26日、オーナーの「タイトル画面も作って。ホームからもアプデ情報見れるようにして」）。
   アプリを開いたときに1回だけ、夕方の音楽室と、いまの部員たちを見せる。始めたばかりなら、だれもいない音楽室にホルンが1本。
   ・並ぶ顔ぶれは開くたびに替わる。部員を押すと、ふだんどおり飛び出してひと言話す（member-peek.js）
   ・開いている間は、年度の始まりなどの場面を FX.hold で待たせ、「はじめる」「つづきから」を押したら始める
   ・言語を選ぶ画面が出ているときは、選び終えてから出す
   見た目だけで、部・保存・音には触らない。ストアの画像づくりなど、起動引数 -tab で開いたときは出さない */
const TITLE = {raf: 0, leaving: 0};
const titleFull = () => U.fxMode === 'full' && !fxCalm();
// 出すとき：起動引数で画面を指定していない・途中から描き直したのでもない
const titleWanted = data => !window.TSUKURIKATA_LAUNCH?.tab && !data?.S && !!document.querySelector('#titleScreen')?.showModal;
const titleStarted = () => !!(S.members.length || (S.career || []).length);

// 並ぶ部員：席のある子から選び、2列の集合写真のように置く。前の列に3年生を入れ、後ろの列は前の子のあいだから顔を出す
// max は多くても並べる人数。前がf人なら後ろはf-1人（3人までは前の列だけ）
function titleCrew(max){
  const seated = S.members.filter(m => m.seat).map(m => [Math.random(), m]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const n = Math.min(max, seated.length), all = n < 5 ? Math.min(n, 3) : n - (n + 1) % 2, front = n < 5 ? all : (all + 1) / 2;
  const row = seated.slice(0, all).sort((a, b) => b.grade - a.grade);
  return {front, list: row.map((m, i) => ({m, back: i >= front, x: i < front ? (i + .5) / front : (i - front + 1) / front}))};
}
// 日本語は「吹奏楽部の／つくりかた」で折る。ほかの言語は、その言語の題名をそのまま
function titleName(){
  const t = window.SuibuLanguage?.text('吹奏楽部のつくりかた') ?? '吹奏楽部のつくりかた';
  return t === '吹奏楽部のつくりかた' ? '<span>吹奏楽部の</span><span>つくりかた</span>' : esc(t);
}
function renderTitle(){
  const d = $('#titleScreen'), on = titleStarted(), {front, list: crew} = titleCrew(innerWidth >= 700 ? 9 : 5);
  d.classList.toggle('empty', !crew.length);
  d.innerHTML = `<div class="title-room" aria-hidden="true"></div><canvas class="title-dust" aria-hidden="true"></canvas>
    <h2 class="title-name" id="titleName" tabindex="-1" data-no-i18n>${titleName()}</h2>
    <div class="title-crew" style="--front:${front}">${crew.map((c, i) => `<span class="title-member${c.back ? ' back' : ''}" style="--i:${i};--x:${c.x.toFixed(3)}">${memberBody(c.m, 0)}</span>`).join('')}</div>
    <div class="title-foot">
      <button class="title-go" type="button" data-title-go><b>${on ? 'つづきから' : 'はじめる'}</b>${on ? `<span class="title-where"><span>${esc(schoolName(S))}</span><span>顧問${coachYears(S)}年目</span><span>${nowWhen()}</span></span>` : ''}</button>
      <button class="title-news" type="button" data-news-open>${uiIcon('history')}<span>アップデート情報</span><small data-no-i18n>${NEWS[0].v}</small></button>
    </div>`;
}
function openTitle(){
  const d = $('#titleScreen'); if(d.open) return;
  if(document.getElementById('langPicker')){ document.addEventListener('languagepicked', openTitle, {once: true}); return; }
  hideTip(); renderTitle(); d.showModal(); scrollTo(0, 0);
  $('#titleName').focus({preventScroll: true});
  if(titleFull()) fxSky(d.querySelector('.title-dust'), 'summer', TITLE);
}
function leaveTitle(){
  const d = $('#titleScreen'); if(!d.open || TITLE.leaving) return;
  haptic('tap'); if(titleStarted()) sfx('mile');
  titleRelease();
  if(!titleFull()){ d.close(); return; }
  d.classList.add('leaving'); TITLE.leaving = setTimeout(() => d.close(), 280);
}
// 待たせていた場面は、タイトルが消える前に裏で始める（あいだにゲームの画面が一瞬見えないように）
function titleRelease(){ FX.hold = false; if(FX.q.length && !FX.on) fxNext(); }
function titleClosed(){
  const d = $('#titleScreen');
  clearTimeout(TITLE.leaving); TITLE.leaving = 0; cancelAnimationFrame(TITLE.raf);
  d.classList.remove('leaving'); d.innerHTML = '';
  if(FX.hold) titleRelease();
}
function initTitle(){
  const d = $('#titleScreen'); if(!d) return;
  d.addEventListener('close', titleClosed);
  // 戻るキーやEscapeでは消さない。始めるのは、いつもボタンから
  d.addEventListener('cancel', e => { if(e.target === d) e.preventDefault(); });
  d.addEventListener('click', e => { if(e.target.closest('[data-title-go]')) leaveTitle(); });
  document.addEventListener('languagechange', () => { const h = $('#titleName'); if(h) h.innerHTML = titleName(); });
}
