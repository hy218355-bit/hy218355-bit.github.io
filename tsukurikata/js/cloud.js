'use strict';
/* iCloudのセーブ（2026年12月25日、オーナーの「他にアプリとして必要なことある？」への提案に「よろしく」）。
   アプリの中だけで使う。部のセーブを、その人のiCloudへ自動で残し、ほかのiPhone・iPadでも続きから遊べるようにする。開発者へは何も届かない。
   ・端末ごとに別の場所へ置く。ほかの端末の分を上書きしないので、どちらかの続きが黙って消えることはない
   ・どちらが先へ進んだかは、端末ごとの「残した回数」（vec）で比べる。時計のずれには左右されない
   ・勝手に入れかえない。ほかの端末に続きがあるときだけ、2つの部を顔つきで並べて、本人が選ぶ
   ・入れかえたときは、前の部を1つこの端末に残す（日誌の設定から戻せる）
   アプリ側は CloudSave.swift。セーブ（suibu-nisshi-v2）の形は変えず、比べるための控えは別の項目（CLOUD_KEY）に置く。
   項目を消すと、アプリの控え（SaveStore）が次の読み込みで書き戻すので、消さずに中身を空にする */
const CLOUD_KEY = 'suibu-cloud-v1', CLOUD_PREV = 'suibu-cloud-prev-v1';
const CLOUD = {on: null, ok: true, me: '', kind: 'iPhone', build: 0, slots: [], putT: 0, askT: 0, later: new Set(), sheet: null, gets: {}, leaving: false};

/* ---- 比べる（画面を使わない） ---- */
// a から見た b。same 同じ／old もう入っている／new b のほうが先／split 別々に進んだ
function cloudVs(a, b){
  let more = false, less = false;
  for(const k of new Set([...Object.keys(a), ...Object.keys(b)])){ const d = (b[k] || 0) - (a[k] || 0); if(d > 0) more = true; if(d < 0) less = true; }
  return more ? less ? 'split' : 'new' : less ? 'old' : 'same';
}
const cloudMerge = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, Math.max(a[k] || 0, b[k] || 0)]));
const cloudBump = (vec, me) => ({...vec, [me]: (vec[me] || 0) + 1});
// どこまで進んだか
const cloudProg = s => s.year * 1000 + nowW(s);
// 始めたばかりの部（最初の年度の4月で、まだ何も残っていない）
const cloudFresh = s => !s.members.length || s.year === (s.startYear ?? s.year) && s.phase !== 'winter' && s.week < 4 && !(s.history || []).length && !(s.career || []).length;
// ほかの端末へ見せる札。セーブ本体を開かなくても、だれのどこまでの部かが分かるように
function cloudMeta(s){
  const f = s.members.slice().sort((a, b) => !!b.seat - !!a.seat || b.grade - a.grade || avgStats(b) - avgStats(a)).slice(0, 3)
    .map(m => ({id: m.id, name: m.name, originalName: m.originalName || m.name, grade: m.grade}));
  return {v: 1, club: s.recruitSeed || 0, prog: cloudProg(s), y: coachYears(s), w: nowW(s), n: s.members.length, school: schoolName(s), f};
}
/* たずねるのは次のときだけ（resume ほかの端末のほうが先／choose 別々に進んだ）
   ・同じ部で、この端末にまだない続きがある
   ・この端末の続きを、ほかの端末で異動して進めた
   ・この端末は始めたばかりで、ほかの端末に先まで進んだ部がある（買いかえ・入れ直し）
   別の部を別の端末で遊んでいるだけなら、たずねない。日誌の設定からいつでも選べる */
function cloudOffer(mine, slots, skip = []){
  for(const x of slots.slice().sort((a, b) => b.at - a.at)){
    if(x.build > mine.build) continue;
    const rel = cloudVs(mine.vec, x.vec); if(rel === 'same' || rel === 'old') continue;
    const same = x.club === mine.club, ahead = x.prog >= mine.prog;
    if(!same && mine.fresh && x.prog > mine.prog){ if(!skip.includes(x.club)) return {slot: x, kind: 'resume'}; continue; }
    if(rel === 'new' && ahead) return {slot: x, kind: 'resume'};
    if(same) return {slot: x, kind: 'choose'};
  }
  return null;
}
// 1アプリ1MBまでなので、もうこの端末に入っている古い控えから片づける（4つまで。どうしても多いときは8つまで）
function cloudPrune(mine, slots, me){
  const others = slots.filter(x => x.id !== me).sort((a, b) => a.at - b.at), drop = [];
  for(const x of others) if(others.length - drop.length > 3 && ['same', 'old'].includes(cloudVs(mine.vec, x.vec))) drop.push(x.id);
  for(const x of others) if(others.length - drop.length > 7 && !drop.includes(x.id)) drop.push(x.id);
  return drop;
}

/* ---- この端末の控え ---- */
function cloudSide(){
  try{ const x = JSON.parse(localStorage.getItem(CLOUD_KEY) || 'null'); if(x && x.vec) return {vec: x.vec, dirty: !!x.dirty, skip: x.skip || [], hello: !!x.hello}; }catch(e){}
  return {vec: {}, dirty: !!S?.members.length, skip: [], hello: false};
}
const cloudKeep = side => { try{ localStorage.setItem(CLOUD_KEY, JSON.stringify(side)); }catch(e){} };
const cloudMine = side => ({vec: side.dirty ? cloudBump(side.vec, CLOUD.me) : side.vec, club: S.recruitSeed || 0, prog: cloudProg(S), fresh: cloudFresh(S), build: CLOUD.build});
const cloudPrev = () => { try{ const x = JSON.parse(localStorage.getItem(CLOUD_PREV) || 'null'); return x?.raw && x.meta ? x : null; }catch(e){ return null; } };

/* ---- 残す ---- */
// 部を保存するたびに ui.js の commit から呼ばれる。まとめて5秒に1回、アプリを離れるときはすぐ
function cloudDirty(){
  if(!window.TSUKURIKATA_NATIVE || CLOUD.leaving) return;
  const side = cloudSide(); if(!side.dirty || !localStorage.getItem(CLOUD_KEY)) cloudKeep({...side, dirty: true});
  if(CLOUD.on && !CLOUD.putT) CLOUD.putT = setTimeout(cloudPut, 5000);
}
function cloudPut(){
  clearTimeout(CLOUD.putT); CLOUD.putT = 0;
  if(!CLOUD.on || CLOUD.leaving || !S.members.length) return;   // 部員がまだいない部は残さない（やり直してすぐの間は、前の部の控えが残る）
  const side = cloudSide(); if(!side.dirty) return;
  const vec = cloudBump(side.vec, CLOUD.me);
  cloudKeep({...side, vec, dirty: false});
  nativePost({type: 'cloud', act: 'put', save: JSON.stringify(S), meta: JSON.stringify({...cloudMeta(S), vec, at: Date.now(), kind: CLOUD.kind, build: CLOUD.build})});
}

// ファイルやコードから読み込んだとき：読み直す前に「まだ残していない」と印を付け、読み込む前の部を残さないようにする
function cloudImported(){ cloudDirty(); CLOUD.leaving = true; }

/* ---- アプリからの知らせ ---- */
function cloudSlot(x){
  try{
    const m = JSON.parse(x.meta);
    if(m.v !== 1 || !m.vec || !Number.isFinite(m.prog)) return null;
    return {...m, id: String(x.id), at: +m.at || 0, build: +m.build || 0, n: +m.n || 0, y: +m.y || 1, w: +m.w || 0, f: Array.isArray(m.f) ? m.f.slice(0, 3) : []};
  }catch(e){ return null; }
}
// {on 残すか, ok iCloudを使えるか, me この端末の番号, kind, build, slots: [{id, meta}]}
function onCloud(st){
  Object.assign(CLOUD, {on: !!st.on, ok: st.ok !== false, me: String(st.me || ''), kind: st.kind || 'iPhone', build: +st.build || 0, slots: (st.slots || []).map(cloudSlot).filter(Boolean)});
  const side = cloudSide(), own = CLOUD.slots.find(x => x.id === CLOUD.me);
  // 端末のバックアップから戻したときなど、自分の控えのほうが先へ進んでいたら、番号を変えて上書きを防ぐ（前の控えは、ほかの端末の分として選べる）
  if(CLOUD.on && own && ['new', 'split'].includes(cloudVs(side.vec, own.vec))){ nativePost({type: 'cloud', act: 'newid'}); return; }
  if(side.hello){ cloudKeep({...side, hello: false}); toast('続きから始めます', 2600); }
  if(CLOUD.on){
    const drop = cloudPrune(cloudMine(side), CLOUD.slots, CLOUD.me);
    if(drop.length){ CLOUD.slots = CLOUD.slots.filter(x => !drop.includes(x.id)); nativePost({type: 'cloud', act: 'drop', ids: drop}); }
    if(cloudSide().dirty && !CLOUD.putT) CLOUD.putT = setTimeout(cloudPut, 5000);
  }
  renderCloud(); cloudAsk();
}
function onCloudSave(id, raw){ const f = CLOUD.gets[id]; delete CLOUD.gets[id]; f?.(raw); }
const cloudGet = id => new Promise(done => { CLOUD.gets[id] = done; nativePost({type: 'cloud', act: 'get', id}); setTimeout(() => onCloudSave(id, null), 8000); });

/* ---- たずねる ---- */
// 演奏・本番・結果・演出・ほかの窓・文字を書いている途中では出さない
function cloudIdle(){
  if(document.hidden || CLOUD.sheet || CLOUD.leaving || document.getElementById('langPicker') || document.querySelector('dialog[open]') || document.activeElement?.matches?.('input,textarea')) return false;
  if(['conduct', 'announce', 'gradRoll', 'tuneGame'].some(id => { const el = document.getElementById(id); return el && !el.hidden; })) return false;
  return !busy() && !U.playing && !U.waitPlay && CD.phase === 'idle' && !FX.on && !FX.q.length && !FX.hold;
}
function cloudAsk(){
  clearTimeout(CLOUD.askT); CLOUD.askT = 0;
  if(!CLOUD.on || CLOUD.sheet) return;
  const side = cloudSide(), x = cloudOffer(cloudMine(side), CLOUD.slots.filter(s => s.id !== CLOUD.me && !CLOUD.later.has(s.id)), side.skip);
  if(!x) return;
  if(cloudIdle()) openCloudSheet(x.slot, x.kind); else CLOUD.askT = setTimeout(cloudAsk, 1500);
}
const cloudWhen = w => w >= 100 ? `${[11, 1, 3][w - 100] ?? 3}月` : wkShort(w);
const cloudTime = at => { try{ return new Intl.DateTimeFormat(window.SuibuLanguage?.get() || 'ja', {month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit'}).format(at); }catch(e){ return ''; } };
const cloudDevice = kind => kind === 'iPad' ? 'tablet' : 'phone';
const cloudInfo = x => `<span class="cc-faces">${x.f.map(m => memberFace(m, 40)).join('')}</span><b>${esc(x.school || '')}</b><span class="cc-when"><span>顧問${x.y}年目</span><span>${cloudWhen(x.w)}</span></span>`;
function cloudCard(x, side, from, picked, ahead){
  return `<button type="button" class="cloud-card" data-cloud-pick="${side}" aria-pressed="${picked}">${ahead ? '<span class="cc-ahead">先へ進んだ部</span>' : ''}<span class="cc-from">${uiIcon(cloudDevice(x.kind))}${from}</span>${cloudInfo(x)}<small><span>${x.n}人</span>${x.at ? `<time data-no-i18n>${esc(cloudTime(x.at))}</time>` : ''}</small></button>`;
}
// kind：resume・choose はこちらからたずねたとき、hand は設定から自分で開いたとき
function openCloudSheet(slot, kind){
  const d = document.querySelector('#cloudSheet'); if(!d || CLOUD.sheet) return;
  const own = CLOUD.slots.find(x => x.id === CLOUD.me), pick = kind === 'choose' ? null : 'other', far = Math.sign(slot.prog - cloudProg(S));
  CLOUD.sheet = {slot, kind, pick}; FX.hold = true;
  d.innerHTML = `<div class="gw-sheet"><h2 id="cloudTitle">どの部で続ける？</h2><div class="gw-body"><div class="cloud-pair">
      ${cloudCard({...cloudMeta(S), kind: CLOUD.kind, at: own?.at || 0}, 'mine', 'この端末', false, far < 0)}
      ${cloudCard(slot, 'other', slot.raw ? '入れかえる前' : `<span data-no-i18n>${esc(slot.kind || 'iPhone')}</span>`, pick === 'other', far > 0)}</div>
    <p class="cloud-note">選ばなかった部も、日誌の「設定」から戻せます。</p></div>
    <div class="gw-foot"><button class="btn primary" type="button" data-cloud="go"${pick ? '' : ' disabled'}>この部で続ける</button></div></div>`;
  hideTip(); if(!d.open) d.showModal();
  d.querySelector(pick ? '[data-cloud="go"]' : '.cloud-card').focus({preventScroll: true});
}
function cloudPick(side){
  const x = CLOUD.sheet, d = document.querySelector('#cloudSheet'); if(!x) return;
  x.pick = side; haptic('tap');
  for(const b of d.querySelectorAll('[data-cloud-pick]')) b.setAttribute('aria-pressed', String(b.dataset.cloudPick === side));
  d.querySelector('[data-cloud="go"]').disabled = false;
}
async function cloudGo(){
  const x = CLOUD.sheet; if(!x?.pick || CLOUD.leaving) return;
  haptic('tap');
  if(x.pick === 'mine'){ if(x.kind !== 'hand') cloudStay(x.slot); closeCloudSheet(); return; }
  const go = document.querySelector('#cloudSheet [data-cloud="go"]'); go.disabled = true; go.setAttribute('aria-busy', 'true');
  if(await cloudTake(x.slot)) return;
  if(CLOUD.sheet !== x) return;
  go.disabled = false; go.removeAttribute('aria-busy'); toast('読み込めませんでした。もう一度お試しください。', 3200);
}
// この端末の部を選んだ：同じ部なら、ほかの端末の続きも見たことにして残す。別の部なら、その部のことはもうたずねない
function cloudStay(slot){
  const side = cloudSide();
  if(slot.club !== (S.recruitSeed || 0) && cloudFresh(S)){ cloudKeep({...side, skip: [...side.skip, slot.club].slice(-20)}); return; }
  cloudKeep({...side, vec: cloudMerge(side.vec, slot.vec), dirty: true}); cloudPut();
}
function cloudParse(raw){
  try{ const s = JSON.parse(raw); return s && s.v === 2 && Array.isArray(s.members) && s.members.length && [s.pieceId, s.setPiece].every(p => !p || PIECES[p] || PIECE_MOVED[p]) ? s : null; }catch(e){ return null; }
}
// ほかの端末の部に入れかえる：いまの部を控えに取り、書きかえて、ページを読み直す
async function cloudTake(slot){
  const raw = slot.raw || await cloudGet(slot.id), s = raw && cloudParse(raw);
  if(!s) return false;
  const side = cloudSide(), mine = cloudMine(side);
  clearTimeout(CLOUD.putT); CLOUD.putT = 0;
  stopPlay();
  try{
    if(S.members.length) localStorage.setItem(CLOUD_PREV, JSON.stringify({raw: JSON.stringify(S), meta: {...cloudMeta(S), kind: CLOUD.kind, at: Date.now()}}));
    localStorage.setItem(SAVE_KEY, raw);
  }catch(e){ save(S); return false; }
  // 選んだ部を、その札（vec）のまま、この端末の分としても置く。中身が同じなので、ほかの端末は「もう入っている」と分かり、たずね直さない
  // 入れかえる前の部へ戻したときは、それが新しい続きになる
  cloudKeep({...side, vec: cloudMerge(mine.vec, slot.vec || {}), dirty: !slot.vec, hello: true});
  if(slot.vec && CLOUD.on) nativePost({type: 'cloud', act: 'put', save: raw, meta: JSON.stringify({...cloudMeta(s), vec: slot.vec, at: slot.at, kind: CLOUD.kind, build: CLOUD.build})});
  CLOUD.leaving = true; location.reload();
  return true;
}
function closeCloudSheet(){ const d = document.querySelector('#cloudSheet'); if(d?.open) d.close(); }
function cloudSheetClosed(){
  const x = CLOUD.sheet, d = document.querySelector('#cloudSheet'); if(!x || d.open) return;
  // 相手の端末で遊び続けている間に何度も出さない。次は、アプリへ戻ったときにたずねる
  if(x.kind !== 'hand') CLOUD.later.add(x.slot.id);
  CLOUD.sheet = null; d.innerHTML = ''; FX.hold = false; if(FX.q.length && !FX.on) fxNext();
  renderCloud(); cloudAsk();
}

/* ---- 日誌の設定 ---- */
function renderCloud(){
  const box = document.querySelector('#cloudBox'); if(!box) return;
  box.hidden = CLOUD.on === null; if(box.hidden) return;
  document.querySelector('#cloudNow').textContent = CLOUD.on ? 'オン' : 'オフ';
  const others = CLOUD.slots.filter(x => x.id !== CLOUD.me).sort((a, b) => b.at - a.at), prev = cloudPrev();
  const row = (x, key, from) => `<li>${`<div class="cloud-row"><span class="cc-from">${uiIcon(cloudDevice(x.kind))}${from}</span>${cloudInfo(x)}</div>`}${x.build > CLOUD.build ? '<p>新しい版で残した部です。アプリを更新すると続けられます。</p>' : `<button class="btn small" type="button" data-cloud-open="${esc(key)}">この部で続ける</button>`}</li>`;
  const list = [...(CLOUD.on ? others.map(x => row(x, x.id, `<span data-no-i18n>${esc(x.kind || 'iPhone')}</span>`)) : []), ...(prev ? [row(prev.meta, 'prev', '入れかえる前')] : [])];
  document.querySelector('#cloudBody').innerHTML = `<div class="cloud-switch"><span>iCloudに残す</span><div class="seg">${[['on', 'オン'], ['off', 'オフ']].map(([v, l]) => `<button type="button" data-cloud-on="${v}" aria-pressed="${CLOUD.on === (v === 'on')}">${l}</button>`).join('')}</div></div>
    <p>ご自分のiCloudに自動で残し、ほかのiPhoneやiPadでも続きから遊べます。${CLOUD.on && !CLOUD.ok && !others.length ? '<br>ほかの端末に出てこないときは、端末の「設定」でiCloudがオンか確かめてください。' : ''}</p>${list.length ? `<ul class="cloud-list">${list.join('')}</ul>` : ''}`;
}
function cloudInit(){
  const d = document.querySelector('#cloudSheet'), body = document.querySelector('#cloudBody');
  if(!window.TSUKURIKATA_NATIVE || !d || !body) return;
  document.querySelector('#cloudBox>summary').insertAdjacentHTML('afterbegin', uiIcon('cloud'));
  d.addEventListener('close', cloudSheetClosed);
  d.addEventListener('click', e => { const p = e.target.closest('[data-cloud-pick]'); if(p) cloudPick(p.dataset.cloudPick); else if(e.target.closest('[data-cloud="go"]')) cloudGo(); });
  body.addEventListener('click', e => {
    const o = e.target.closest('[data-cloud-open]'), t = e.target.closest('[data-cloud-on]');
    if(t){ const on = t.dataset.cloudOn === 'on'; if(on !== CLOUD.on){ haptic('tap'); nativePost({type: 'cloud', act: 'on', on}); if(on) cloudKeep({...cloudSide(), dirty: true}); } }
    if(o && !busy()){ haptic('tap'); stopPlay(); const p = cloudPrev(), x = o.dataset.cloudOpen === 'prev' ? p && {...p.meta, raw: p.raw} : CLOUD.slots.find(s => s.id === o.dataset.cloudOpen); if(x) openCloudSheet(x, 'hand'); }
  });
  document.addEventListener('visibilitychange', () => { if(document.hidden) cloudPut(); else { CLOUD.later.clear(); cloudAsk(); } });
  document.addEventListener('languagechange', renderCloud);
  nativePost({type: 'cloud', act: 'state'});
}
