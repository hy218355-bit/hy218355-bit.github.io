'use strict';
/* 結果発表：コンクールの審査結果を、ホールのアナウンスのように1校ずつ発表する。
   金賞は「ゴールド金賞」と読み上げる（金賞と銀賞を聞き間違えないように）。最後に、次の大会への代表校を発表する。
   ほかの学校の名前と結果は、年度と大会ごとに決まった架空のもの。 */

const SCHOOL_FULL = '県立みなと高等学校';
const AWARD_CALL = {gold: 'ゴールド金賞', silver: '銀賞', bronze: '銅賞'};
const RIVAL_A = ['桜', '青', '緑', '白', '若', '朝', '夕', '星', '月', '汐', '潮', '風', '松', '柳', '梅', '藤', '楓', '椿', '葵', '鈴', '霞', '萩'];
const RIVAL_B = ['ヶ丘', '台', '浜', '野', 'が原', '坂', '川', '崎', '見', '里', '森', '沢'];
const RIVAL_HEAD = ['県立', '県立', '県立', '市立', '市立', '私立'];
const AN = {timer: 0, token: null, onDone: null};

const anVisible = el => !!(el?.isConnected&&!el.closest('[hidden],[inert]')&&!el.matches(':disabled')&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
function anDialogFocus(){
  AN.focusToken={};
  if(!AN.focusBlocks){
    AN.returnTo=document.activeElement;AN.returnId=AN.returnTo?.id;
    AN.focusBlocks=new Map(Array.from(document.querySelectorAll('.app,#tabbar,#mini,#toast,#conduct,#gradRoll,#tuneGame,#fx'),el=>[el,el.inert]));
  }
  for(const el of AN.focusBlocks.keys())el.inert=true;
  hideTip();$('#anSkip').focus({preventScroll:true});
}
function anDialogRelease(){
  if(!AN.focusBlocks)return;
  for(const [el,was] of AN.focusBlocks)el.inert=was;
  AN.focusBlocks=null;
  const old=AN.returnTo,id=AN.returnId,token=AN.focusToken={};
  AN.returnTo=null;AN.returnId=null;
  requestAnimationFrame(()=>{
    if(AN.focusToken!==token||!$('#announce').hidden||['conduct','gradRoll','tuneGame'].some(id=>!$('#'+id).hidden))return;
    const active=document.activeElement;
    // 結果を閉じる処理が自分で操作先を決めた場合は、その移動を保つ。
    if(active!==document.body&&active!==document.documentElement&&anVisible(active))return;
    [old,id&&document.getElementById(id),...document.querySelectorAll('#week [data-act="next"],#week [data-act="reveal"],#tabbar [aria-current="page"]')].find(el=>el!==document.body&&el!==document.documentElement&&anVisible(el))?.focus({preventScroll:true});
  });
}
function anReady(){
  $('#anSkip').hidden=true;$('#anDone').hidden=false;
  $('#anDone').focus({preventScroll:true});
}
function anDialogKey(e){
  const dialog=$('#announce');
  if(dialog.hidden)return;
  if(e.key==='Escape'){
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat||e.isComposing)return;
    if(!$('#anSkip').hidden)AN.skip?.();else closeAnnounce();
  }else if((e.key==='Enter'||e.key===' ')&&(e.repeat||e.isComposing)&&e.target?.closest?.('button')){
    // 長押しした「とばす」で、表示した結果まで続けて閉じない。
    e.preventDefault();e.stopImmediatePropagation();
  }else if(e.key==='Tab'){
    const items=Array.from(dialog.querySelectorAll('button,[href],[tabindex]:not([tabindex="-1"])')).filter(anVisible),first=items[0],last=items.at(-1),active=document.activeElement;
    if(!items.length){e.preventDefault();dialog.focus({preventScroll:true});}
    else if(!dialog.contains(active)||(e.shiftKey?active===first:active===last)){
      e.preventDefault();(e.shiftKey?last:first).focus({preventScroll:true});
    }
  }
}

function rivalSchools(year, level, n){
  const used = new Set(), out = [];
  for(let k = 0; out.length < n && k < 400; k++){
    const nm = RIVAL_A[Math.floor(hash(year, level, 'a', k) * RIVAL_A.length)] + RIVAL_B[Math.floor(hash(year, level, 'b', k) * RIVAL_B.length)];
    if(used.has(nm)) continue;
    used.add(nm);
    out.push(RIVAL_HEAD[Math.floor(hash(year, level, 'h', k) * RIVAL_HEAD.length)] + nm + '高等学校');
  }
  return out;
}
// 出場校の並び（プログラム順）と、それぞれの賞・代表。自分の学校の結果に合うように、ほかの学校の金賞と代表を決める
// B部門（div === 'B'）は、出場校がA部門と別で、代表校の発表はない
function contestBoard(year, levelId, j, div = null){
  const L = LEVELS[levelId], key = div === 'B' ? levelId + 'B' : levelId;
  const n = levelId === 'pref' ? 12 : 10;
  const rv = div !== 'B' ? rivalResult(S, year, levelId) : null;
  const rivals = rivalSchools(year, key, n).filter(name => name !== rv?.name).slice(0, n - 1).map(name => {
    const h = hash(year, key, name, 'aw');
    return {name, award: h < 0.3 ? 'gold' : h < 0.72 ? 'silver' : 'bronze'};
  });
  // ライバル校は、決まった結果で出る（代表かどうかも）
  if(rv) rivals[Math.floor(hash(year, key, 'rivalpos') * rivals.length)] = {name: rv.name, award: rv.award, rep: rv.rep, rival: true};
  const nRep = L.rep && div !== 'B' ? 3 : 0;
  const need = Math.max(0, nRep - (j.rep ? 1 : 0) - (rv?.rep ? 1 : 0));
  const golds = () => rivals.filter(r => r.award === 'gold' && !r.rival);
  const byH = (a, b) => hash(year, levelId, a.name, 'up') - hash(year, levelId, b.name, 'up');
  for(const r of rivals.filter(r => r.award === 'silver' && !r.rival).sort(byH)){ if(golds().length >= need) break; r.award = 'gold'; }
  golds().sort((a, b) => hash(year, levelId, a.name, 'rep') - hash(year, levelId, b.name, 'rep')).slice(0, need).forEach(r => { r.rep = true; });
  const pos = Math.floor(hash(year, levelId, 'pos') * n);
  const list = [...rivals.slice(0, pos), {name: SCHOOL_FULL, award: j.award, rep: j.rep, ours: true}, ...rivals.slice(pos)];
  list.forEach((r, i) => { r.no = i + 1; });
  return {L, list, nRep};
}

function showAnnounce(j, levelId, onDone, div = null){
  clearTimeout(AN.timer);
  const {L, list, nRep} = contestBoard(S.year, levelId, j, div);
  const ours = list.find(r => r.ours);
  const rec=S.recs.find(r=>r.id===S.pending?.recId);
  const performers=rec?.snap?.members||stagers(S);
  const crew=performers.slice(0,8).map(m=>memberFace(m,28,{mood:crewMood(m,awardMood(j.award))})).join('');
  AN.onDone = onDone;
  const token = AN.token = {};
  $('#anTitle').textContent = `${L.name}${div ? `（${div}部門）` : ''}　審査結果発表`;
  $('#anList').innerHTML = '';
  $('#anRep').innerHTML = '';
  $('#anSkip').hidden = false; $('#anDone').hidden = true;
  $('#announce').hidden = false;
  $('#announce').dataset.motion=fxCalm()||U.fxMode==='off'?'off':U.fxMode;
  document.documentElement.classList.add('announcing');
  anDialogFocus();
  const steps = [];
  const row = r => {
    const li = document.createElement('li');
    li.className = r.ours ? 'ours' : r.rival ? 'rival' : '';
    li.innerHTML = `<span class="no">${r.no}</span><span class="nm">${esc(r.name)}${r.rival ? '<small class="rtag">ライバル</small>' : ''}</span><span class="aw ${r.award}"></span>${r.ours&&crew?`<span class="an-crew" aria-hidden="true">${crew}</span>`:''}`;
    return li;
  };
  const say = (el, text) => { el.innerHTML = (text === '……' ? '' : uiIcon('award')) + esc(text); el.classList.add('on'); };
  steps.push([600, () => {}]);
  for(const r of list){
    let li;
    steps.push([r.ours ? 900 : 650, () => { li = row(r); $('#anList').appendChild(li); li.scrollIntoView({block: 'nearest'}); }]);
    if(r.ours){
      // 自分の学校だけは、ひと呼吸おいてから
      steps.push([1600, () => { say(li.querySelector('.aw'), '……'); }]);
      steps.push([100, () => {
        const aw = li.querySelector('.aw');
        aw.classList.add('stamp-in');
        say(aw, AWARD_CALL[r.award]);
        if(r.award === 'gold'){ haptic('success'); E.applaud(0.75, 3); } else haptic(r.award === 'bronze' ? 'warning' : 'tap');
      }]);
      steps.push([1400, () => {}]);
    } else {
      steps.push([450, () => { say(li.querySelector('.aw'), AWARD_CALL[r.award]); }]);
    }
  }
  if(nRep){
    steps.push([900, () => { $('#anRep').innerHTML = `<p class="lead">続いて、${L.rep}への代表校を発表します。</p><ol></ol>`; $('#anRep').scrollIntoView({block: 'nearest'}); }]);
    for(const r of list.filter(x => x.rep)){
      steps.push([r.ours ? 1500 : 1100, () => {
        const li = document.createElement('li');
        li.className = r.ours ? 'ours' : '';
        li.innerHTML = `<span class="no">プログラム${r.no}番</span><span class="nm">${esc(r.name)}</span>${r.ours ? '<span class="aw rep stamp-in on">代表</span>' : ''}`;
        $('#anRep ol').appendChild(li); li.scrollIntoView({block: 'nearest'});
        if(r.ours){ haptic('success'); E.applaud(1, 4.5); }
      }]);
    }
    if(!ours.rep) steps.push([900, () => { const p = document.createElement('p'); p.className = 'lead'; p.textContent = j.award === 'gold' ? '金賞。でも、代表には届かなかった。' : '代表には届かなかった。'; $('#anRep').appendChild(p); }]);
  }
  steps.push([700, anReady]);
  let i = 0;
  const next = () => {
    if(AN.token !== token || i >= steps.length) return;
    const [wait, fn] = steps[i++];
    AN.timer = setTimeout(() => { if(AN.token !== token) return; fn(); next(); }, fxCalm() || U.fxMode === 'off' ? 0 : U.fxMode === 'short' ? Math.min(wait,120) : wait);
  };
  AN.skip = () => {
    // 残りを一度に出す（拍手や振動は鳴らさない）
    clearTimeout(AN.timer);
    AN.token = null;
    $('#anList').innerHTML = '';
    for(const r of list){ const li = row(r); say(li.querySelector('.aw'), AWARD_CALL[r.award]); $('#anList').appendChild(li); }
    if(nRep) $('#anRep').innerHTML = `<p class="lead">${L.rep}への代表校</p><ol>${list.filter(x => x.rep).map(r => `<li class="${r.ours ? 'ours' : ''}"><span class="no">プログラム${r.no}番</span><span class="nm">${esc(r.name)}</span>${r.ours ? '<span class="aw rep on">代表</span>' : ''}</li>`).join('')}</ol>`;
    anReady();
    $('#announce .an-body').querySelector('.ours')?.scrollIntoView({block: 'center'});
  };
  if(fxCalm() || U.fxMode === 'off') AN.skip(); else next();
}
function closeAnnounce(){
  if($('#announce').hidden)return;
  clearTimeout(AN.timer);
  AN.token = null;
  $('#announce').hidden = true;
  document.documentElement.classList.remove('announcing');
  AN.skip=null;
  anDialogRelease();
  const cb = AN.onDone; AN.onDone = null;
  if(cb) cb();
}
function bindAnnounce(){
  $('#anSkip').addEventListener('click', () => AN.skip && AN.skip());
  $('#anDone').addEventListener('click', closeAnnounce);
  document.addEventListener('keydown',anDialogKey,{capture:true});
}
