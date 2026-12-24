'use strict';
/* 指揮モードと、録音の保存
   指揮：はずむ光が線に落ちる所でタップする。部員は自分たちの拍を保ち、速さを続けて変えるとついてくる（engine.js の BeatClock）。
   いつもの所より上を叩くと大きく、下を叩くと小さく。はじめに数回叩いてテンポを示すと、次の拍から演奏が始まる。
   操作面の絵・入りの合図・部員の反応・ふり返りは conduct-pad.js。
   保存：録音を会場の響きつきで書き出し、ファイルとして保存・共有する（iOSアプリでは共有シートから）。 */

const CD = {phase: 'idle', perf: null, clock: null, count: [], lv: [], level: 1, raf: 0, lastTap: 0, rec: null};

// 最初にテンポを示すタップの数（2拍子は2小節ぶん。1小節に1回振る曲と8拍子は4回）
const cdCountN = () => cdStep(CD.perf) > 1 || CD.perf.meter >= 6 ? 4 : CD.perf.meter <= 2 ? CD.perf.meter * 2 : CD.perf.meter;
const cdCueCalm = () => fxCalm() || U.fxMode !== 'full';
const cdCueHint = () => cdCueCalm() ? 'ラインが光ったらタップ' : '光がラインに届いたらタップ';
// はじめて指揮するときだけ、やることを3つ見せる。見た印は端末に置き、セーブへ足さない
const CD_GUIDE_KEY = 'suibu-conduct-guide-v2';
function cdGuideDue(){ try{ return !localStorage.getItem(CD_GUIDE_KEY); }catch(e){ return false; } }
function cdGuideOpen(begin){
  CD.phase = 'wait'; CD.guideGo = begin;
  $('#cdGuideCue').textContent = cdCueHint();
  const who = [...CD.cues.values()].find(c => c.m)?.m || [...CD.stageMembers.values()][0];
  $('#cdGuideFace').innerHTML = who ? memberFace(who, 38, {mood: 'joy'}) : '';
  $('#cdPad').hidden = true; cdMsg('');
  $('#cdGuide').hidden = false;
}
function cdGuideClose(){
  $('#cdGuide').hidden = true; $('#cdPad').hidden = false;
  try{ localStorage.setItem(CD_GUIDE_KEY, '1'); }catch(e){}
  const go = CD.guideGo; CD.guideGo = null;
  go?.();
  $('#cdPad').focus({preventScroll: true});
}
// 数え始めの1打の間隔。光の速さに合わせて叩いている間は、1打ごとのずれで光を動かさない。
// 光とはっきり違う速さで叩いたら、その人の速さにする
const cdOwnPace = () => { const c = CD.count; return c.slice(1).some((t, i) => Math.abs((t - c[i]) / CD.cuePeriod - 1) > 0.16); };
const cdCountPeriod = () => {
  if(CD.count.length<2||!cdOwnPace())return CD.cuePeriod;
  const iv=CD.count.slice(1).map((t,i)=>t-CD.count[i]).sort((a,b)=>a-b);
  return clamp(iv[Math.floor(iv.length/2)],0.3,1.6);
};
// 数え始めの最初の打の時刻。光に合わせている間は、見えている光（CD.grid）をそのまま続ける（少し早め・遅めに叩く人でも、光がずれていかない）
const cdCountBase = P => cdOwnPace() ? CD.count[CD.count.length - 1] - (CD.count.length - 1) * P : CD.grid;
// 最初の1打：光の近くなら光に、はなれていれば叩いた所に合わせる
function cdSetGrid(t){
  const P = CD.cuePeriod, near = CD.cueStart + Math.max(1, Math.round((t - CD.cueStart) / P)) * P;
  CD.grid = Math.abs(t - near) <= 0.22 * P ? near : t;
}
function cdCountReady(now){
  CD.count=[];CD.homes=[];CD.cueStart=now;CD.lastTap=0;
  cdBig(cdCountN());
  cdMsg(`まず${cdCountN()}回、${cdCueHint()}`);
}
function cdResetCount(now){
  // 演奏前だけ、長い中断を新しいテンポの間隔へ混ぜずに数え直す。
  if(CD.phase==='count'&&CD.count.length&&now-CD.count.at(-1)>4*cdCountPeriod())cdCountReady(now);
}
const cdBeatLabel = pc => pc.beatUnit===2?'2分音符':pc.beatUnit===1.5?'付点4分音符':pc.beatUnit===.5?'8分音符':'4分音符';
const cdBeatMark = pc => `<span class="cd-beat" role="img" aria-label="${cdBeatLabel(pc)}">${uiBeatIcon(pc.beatUnit)}</span>`;
const cdAverageTempo = (pc,bpm) => `<b class="cd-average">${cdBeatMark(pc)}<span aria-hidden="true">=</span>${bpm}</b>`;

// 指揮を開いている間は、裏の画面を押したり、Tabで移ったりしない。
const cdVisible = el => !!(el?.isConnected && !el.closest('[hidden],[inert]') && !el.matches(':disabled') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
function cdDialogFocus(target){
  CD.focusToken={};
  if(!CD.focusBlocks){
    CD.returnTo=document.activeElement;
    CD.returnId=CD.returnTo?.id;
    CD.focusBlocks=new Map(Array.from(document.querySelectorAll('.app,#tabbar,#mini'),el=>[el,el.inert]));
  }
  for(const el of CD.focusBlocks.keys())el.inert=true;
  $('#conduct').appendChild($('#toast'));
  (target||$('#cdClose')).focus({preventScroll:true});
}
function cdDialogRelease(){
  if(!CD.focusBlocks)return;
  for(const [el,was] of CD.focusBlocks)el.inert=was;
  CD.focusBlocks=null;
  hideTip();
  document.body.appendChild($('#toast'));
  const old=CD.returnTo,id=CD.returnId,token=CD.focusToken={};
  CD.returnTo=null;CD.returnId=null;
  // 課題曲から自由曲や結果へ進むときは、その画面への移動をじゃましない。
  requestAnimationFrame(()=>{
    if(CD.focusToken!==token||!$('#conduct').hidden||['announce','gradRoll','tuneGame'].some(id=>!$('#'+id).hidden))return;
    const choices=[old,id&&document.getElementById(id),...document.querySelectorAll('#week [data-act="reveal"],#week [data-act="next"],#btnConduct,#tabbar [aria-current="page"]')];
    choices.find(el=>el!==document.body&&el!==document.documentElement&&cdVisible(el))?.focus({preventScroll:true});
  });
}
function cdResultFocus(){
  requestAnimationFrame(()=>{
    if(CD.phase!=='done'||$('#conduct').hidden)return;
    const active=document.activeElement;
    if($('#conduct').contains(active)&&cdVisible(active))return;
    const title=$('#cdResult h3');
    if(title){title.tabIndex=-1;title.focus({preventScroll:true});}
  });
}
function cdDialogKey(e){
  const dialog=$('#conduct');
  if(dialog.hidden)return;
  if(e.key==='Escape'){
    e.preventDefault();e.stopImmediatePropagation();
    if(e.isComposing||e.repeat)return;
    if(!$('#tip').hidden){hideTip();return;}
    if(CD.phase==='watch'&&!$('#cdMember').hidden){showCdMember(null);return;}
    closeConduct();
  }else if(e.key==='Tab'){
    const items=Array.from(dialog.querySelectorAll('button,[href],input,select,textarea,summary,[tabindex]:not([tabindex="-1"])')).filter(cdVisible),first=items[0],last=items.at(-1),active=document.activeElement;
    if(!items.length){e.preventDefault();dialog.focus({preventScroll:true});}
    else if(!dialog.contains(active)||(e.shiftKey?active===first:active===last)){
      e.preventDefault();(e.shiftKey?last:first).focus({preventScroll:true});
    }
  }
}

// 音を作る条件は保ち、音符がない出場者も当日の記録から舞台に残す。
function stagePerformance(rec){return rememberStageMembers(perform(recCtx(rec)),rec.snap.members,false);}
function cdSetMembers(perf){
  CD.stageMembers=stageMembers(perf);
  CD.who=new Set([...CD.stageMembers.values()].map(m=>m.id));
  CD.sounding=new Set([...perf.notes,...perf.hits].map(n=>n.mid));
}
function cdMemberById(id){return id&&[...(CD.stageMembers?.values()||[])].find(m=>m.id===id);}

// stage を渡すと本番の指揮（{rec, ev}）。終わると、その指揮で演奏した結果が採点される
function openConduct(stage = null){
  if(!stage && busy()) return;
  stopPlay();
  if(!E.ensure()) return;
  if(E.ac.state === 'suspended') E.ac.resume();
  CD.stage = stage;
  CD.sel=null;$('#cdMember').hidden=true;
  $('#conduct').classList.remove('watch'); $('#cdClose').textContent = 'やめる'; $('#cdEyebrow').textContent = '指揮';
  soloAll();   // 指揮するときは、全員の音で
  CD.perf = stage ? stagePerformance(stage.rec) : currentPerformance();
  // 舞台にいる部員（本番ならオーディションで選んだメンバー）を、指揮台から見えるように描く
  cdSetMembers(CD.perf);
  CD.phase = 'count'; CD.count = []; CD.lv = []; CD.level = 1; CD.clock = null; CD.rec = null; CD.lastTap = 0; CD.idleHint = false; CD.tmHint = null; CD.homes = [];
  CD.hits = new Map(); CD.joy = new Map(); CD.warmAt = new Map(); CD.heat = 0; CD.beatF = 0; CD.tok = null;
  CD.judge = {p: 0, g: 0, e: 0, l: 0}; CD.combo = 0; CD.best = 0;
  cdClearJudge();
  CD.cues = cdCues(CD.perf, [...CD.stageMembers.values()]);
  const pc = PIECES[CD.perf.pieceId];
  $('#cdTitle').textContent = pc.title;
  $('#cdEyebrow').textContent = stage ? stage.ev.title : '指揮';
  $('#cdVenue').textContent = VENUE[CD.perf.venue || U.venue].name;
  $('#cdPlayers').textContent = `${CD.stageMembers.size}人`;
  $('#cdRef').textContent = bpmAt(pc, CD.perf.interp.tempo ?? 1, CD.perf.from);
  for(const el of document.querySelectorAll('#conduct .cd-stats .cd-beat')){
    el.innerHTML=uiBeatIcon(pc.beatUnit);el.setAttribute('aria-label',cdBeatLabel(pc));
  }
  $('#cdTempo').textContent = '--';
  $('#cdResult').hidden = true; $('#cdPad').hidden = false;
  const ready = () => { CD.phase = 'count'; cdCountReady(E.ac.currentTime); };
  CD.cuePeriod=clamp(60/bpmAt(pc,CD.perf.interp.tempo??1,CD.perf.from)*cdStep(CD.perf),0.3,1.6);
  cdBuildPad();
  const begin = () => {
    if(SAMPLES.use && !SAMPLES.ready && SAMPLES.loading && !SAMPLES.error){
      // 録音を読み込み終わるまでは待ってもらう（合成音で始まらないように）
      CD.phase = 'wait';
      cdMsg('録音を読み込んでいます…');
      SAMPLES.loading.then(() => { if(CD.phase === 'wait') ready(); }, () => { if(CD.phase === 'wait') ready(); });
    } else ready();
  };
  const guide = cdGuideDue();
  if(guide) cdGuideOpen(begin); else begin();
  $('#conduct').hidden = false;
  document.documentElement.classList.add('conducting');
  renderRecordingLibrary();
  drawStage(-1, $('#cdStage'), CD.who); $('#cdProg').style.width = '0';
  cdDialogFocus(guide ? $('#cdGuideGo') : $('#cdPad'));
  cancelAnimationFrame(CD.raf);
  CD.raf = requestAnimationFrame(cdFrame);
}
// 本番を聴くとき：いま吹いている所の名前（曲の区間）を、進み具合の線の下に出す
function cdSpanAt(t){
  const pf=U.shown,pc=pf&&PIECES[pf.pieceId];
  const name=pc&&pf.t2b&&t>=0?pc.spans[spanAt(pc,pf.t2b(Math.min(t,pf.total)))]?.name||'':'';
  if(CD.spanName!==name){CD.spanName=name;$('#cdSpan').textContent=name;}
}
// 指揮しないで本番を聴くとき：タップする所は出さず、舞台の部員だけを大きく見せる
function openWatch(perf, title){
  CD.spanName=null;$('#cdSpan').textContent='';
  cancelAnimationFrame(CD.raf);
  CD.sel=null;$('#cdMember').hidden=true;soloAll();
  CD.phase = 'watch'; CD.stage = null; CD.perf = perf;
  cdSetMembers(perf);
  $('#cdTitle').textContent = title;
  $('#cdEyebrow').textContent = '本番';
  $('#cdClose').textContent = 'とばす';
  cdMsg(`${VENUE[perf.venue].name}で演奏中。鳴っている部員が光る。`);
  $('#cdResult').hidden = true; $('#cdPad').hidden = true;
  $('#conduct').classList.add('watch');
  $('#conduct').hidden = false;
  document.documentElement.classList.add('conducting');
  drawStage(-1, $('#cdStage'), CD.who); $('#cdProg').style.width = '0';
  renderRecordingLibrary();
  cdDialogFocus();
}
function closeWatch(){
  if(CD.phase !== 'watch') return;
  CD.phase = 'idle';
  clearTimeout(CD.intro); CD.intro = 0;
  document.querySelector('.cd-curtain')?.classList.remove('shut');
  // 見ているあいだに選んだ部員と「この子の音だけ」は、本番が終わったらもどす
  CD.sel = null; $('#cdMember').hidden = true; soloAll();
  $('#conduct').hidden = true; $('#conduct').classList.remove('watch'); $('#cdClose').textContent = 'やめる'; $('#cdEyebrow').textContent = '指揮';
  document.documentElement.classList.remove('conducting');
  renderRecordingLibrary();
  cdDialogRelease();
}
function closeConduct(){
  // 見ているだけの本番は、止めて結果へ（入場の途中や、課題曲と自由曲のあいだなら、鳴っていないので、そのまま結果へ）
  if(CD.phase === 'watch'){ const idle = !!CD.intro || !U.playing; stopPlay(); closeWatch(); if(idle) reveal(); return; }
  cancelAnimationFrame(CD.raf);
  cdClearJudge();
  $('#cdGuide').hidden = true; CD.guideGo = null;
  const playing = CD.phase === 'play' || CD.phase === 'done';
  CD.phase = 'idle';
  if(playing) stopPlay();
  if(CD.stage && S.pending && !S.pending.revealed){ CD.stage = null; renderAll(); }
  $('#conduct').hidden = true;
  document.documentElement.classList.remove('conducting');
  renderRecordingLibrary();
  cdDialogRelease();
}
const cdMsg = s => { $('#cdMsg').textContent = s; };

// 入りの合図のカチッという音（会場の響きは通さない）
function cdClick(at, strong){
  const ac = E.ac, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.value = strong ? 1650 : 1250;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(strong ? 0.22 : 0.15, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
  o.connect(g); g.connect(ac.destination); o.start(at); o.stop(at + 0.06);
}

// 入力が届くまで待たされた時間を除く。時刻を取れない端末はこれまでの音の時計を使う。
function cdInputTime(e, now, received = performance.now()){
  let stamp=e.timeStamp;
  if(!Number.isFinite(stamp)||stamp<=0)return now;
  // 昔のブラウザが使う時刻の起点にも合わせる。
  if(stamp>1e12){
    if(!Number.isFinite(performance.timeOrigin))return now;
    stamp-=performance.timeOrigin;
  }
  const age=received-stamp;
  if(!Number.isFinite(age)||age < -5)return now;
  if(age>250)return null;
  return Math.max(0,now-Math.max(0,age)/1000);
}
// 指の高さで音量を変える。数え始めに叩いた所を「いつもの所」とし、その近くはふつうの大きさ
function cdLevelAt(y, height){
  if(y == null || !CD.homes.length) return 1;
  const home = CD.homes.reduce((a, b) => a + b, 0) / CD.homes.length, d = home - y, under = height - home;
  const free = 24, low = Math.min(free, under * 0.4);   // 下のはじに近い所を叩く人は、下のふつうの幅をせまくして、小さくもできるように
  const up = clamp(home - 12 - free, 50, 110), down = clamp(under - 6 - low, 24, 110);
  return d > free ? 1 + 0.45 * clamp01((d - free) / up) : -d > low ? 1 - 0.5 * clamp01((-d - low) / down) : 1;
}
const cdBig = text => { $('#cdBig').textContent = text; };
function cdTap(e){
  if(CD.phase !== 'count' && CD.phase !== 'play' || !E.ac) return;
  if(e.isPrimary===false||(e.pointerType==='mouse'&&e.button!==0))return;
  e.preventDefault();
  const now = E.ac.currentTime, tapped = cdInputTime(e,now);
  if(tapped===null)return;
  cdResetCount(tapped);
  if(tapped-CD.lastTap<0.12)return; // 二度押し
  CD.lastTap = tapped;
  const pad = $('#cdPad').getBoundingClientRect(), y = e.clientY != null ? e.clientY - pad.top : null;
  if(CD.phase === 'count' && y != null) CD.homes.push(y);
  const level = cdLevelAt(y, pad.height);
  cdPress(e.clientX != null ? e.clientX - pad.left : null, y);
  $('#cdLevel').style.top = `${(level >= 1 ? 0.5 - (level - 1) / 0.9 : 0.5 + (1 - level)) * 100}%`;
  if(CD.phase === 'count'){
    if(!CD.count.length) cdSetGrid(tapped);
    CD.count.push(tapped);
    haptic('tap');
    const N = cdCountN(), j = CD.count.length - 1 - N, {from, meter} = CD.perf, step = cdStep(CD.perf);
    cdClick(now, step > 1 ? CD.count.length === 1 : (((from + j) % meter) + meter) % meter === 0);
    if(CD.count.length < N){ cdBig(N - CD.count.length); return; }
    // 次の打から始める。光とほとんど同じ速さなら指定のテンポ、続けて少し違うなら、叩いた速さの平均にする
    let P = cdCountPeriod();
    const mean = (tapped - CD.count[0]) / (N - 1);
    if(!cdOwnPace() && Math.abs(mean / P - 1) > 0.07) P = clamp(mean, 0.3, 1.6);
    const base = cdCountBase(P), habit = CD.count.reduce((a, t, i) => a + t - base - i * P, 0) / N;
    CD.clock = BeatClock.start(base + N * P, from, P / step, {...cdClockOpts(CD.perf), count: N, bias: clamp(habit, -0.08, 0.08)});
    CD.level = 1; CD.lv = [[0, 1]];
    CD.phase = 'play';
    cdBig('');
    $('#cdTempo').textContent = Math.round(60 * step / P);
    cdMsg('演奏が始まった。このままタップを続けよう');
    playPerf(CD.perf, CD.stage ? `${CD.stage.rec.label}（あなたの指揮）` : `あなたの指揮：${PIECES[CD.perf.pieceId].title}（${VENUE[U.venue].name}）`, cdFinish, {clock: CD.clock});
    E.pb?.setLevel(1, CD.clock.t0);
    return;
  }
  // 同じ拍をもう一度叩いた分は、数えないし、外れにもしない
  if(CD.clock.tap(tapped) == null) return;
  const x = CD.clock.taps[CD.clock.taps.length - 1];
  cdJudge(x.off);
  cdReact(Math.round((x.k - CD.perf.from) / cdStep(CD.perf)), cdKind(x.off));
  if(CD.idleHint)cdMsg(cdCueHint());
  CD.idleHint = false;
  if(CD.clock.taps.length === 8 && !CD.tmHint) cdMsg('');
  if(Math.abs(level - CD.level) > 0.04){
    CD.level = level;
    E.pb?.setLevel(level);
    CD.lv.push([+(now - CD.clock.t0).toFixed(3), +level.toFixed(2)]);
  }
}
// 押した反応：指の所の波と、面の色（どちらも描き直しだけで、要素は作らない）
function cdPress(x, y){
  const now = E.ac.currentTime, pad = $('#cdPad');
  if(x != null) CD.press = {t: now, x, y};
  pad.classList.add('is-pressed'); clearTimeout(CD.pressT);
  CD.pressT = setTimeout(() => pad.classList.remove('is-pressed'), 120);
}

// 1打ごとの判定：部員の拍に合っていたか（その人のくせは除いてある。幅は engine.js の CD_CLOCK）
const CD_JUDGE = {p: 'ぴったり', g: 'いい感じ', e: '早い', l: '遅い'};
const cdKind = off => { const a = Math.abs(off); return a <= 0.07 ? 'p' : a <= 0.15 ? 'g' : off < 0 ? 'e' : 'l'; };
function cdClearJudge(){
  const el=$('#cdFeedback');
  el.textContent='';el.className='cd-feedback';
  $('#cdCombo').textContent='';
}
function cdJudge(off){
  const kind = cdKind(off);
  CD.judge[kind]++;
  CD.combo = kind === 'p' || kind === 'g' ? CD.combo + 1 : 0;
  CD.best = Math.max(CD.best, CD.combo);
  // 同じ場所に文字を置き、速い拍でも重ならないようにする。
  const el = $('#cdFeedback');
  el.className = 'cd-feedback ' + kind;
  el.textContent = CD_JUDGE[kind];
  $('#cdCombo').textContent = CD.combo >= 4 ? `${CD.combo}連続` : '';
}

function cdFrame(){
  CD.raf = requestAnimationFrame(cdFrame);
  if(E.ac){cdResetCount(E.ac.currentTime);cdDrawPad(E.ac.currentTime);}
  if(CD.phase !== 'play' || !CD.clock || !E.ac) return;
  const bt = CD.clock.beatAt(E.ac.currentTime), b = bt - CD.perf.from, step = cdStep(CD.perf);
  CD.beatF = b < 0 ? 0 : b / step % 1;
  if(b < 0) return;
  const bpm = String(Math.round(60 / (CD.clock.P * CD.clock.rate(bt))));
  if(bpm !== $('#cdTempo').textContent) $('#cdTempo').textContent = bpm;
  // 楽譜の上でテンポが変わる曲（だんだん速くなる、など）は、光も部員も楽譜どおりに変わる。指定のテンポを表示しなおし、変わり始める少し前に知らせる
  const pc = PIECES[CD.perf.pieceId];
  if(pc.tmap || pc.tcurve){
    const ti = CD.perf.interp.tempo ?? 1, ref = bpmAt(pc, ti, bt), ahead = bpmAt(pc, ti, bt + 4);
    if(String(ref) !== $('#cdRef').textContent) $('#cdRef').textContent = ref;
    if(!CD.tmHint && Math.abs(ahead - ref) >= 2){
      CD.tmHint = true;
      cdMsg(ahead > ref ? 'ここから速くなる。光についていこう。' : 'ここからゆっくりになる。光についていこう。');
    }
  }
  if(E.ac.currentTime - (CD.clock.last?.t ?? CD.clock.t0) > 4 * CD.clock.gap(bt) && !CD.idleHint){
    CD.idleHint = true; CD.combo = 0;
    cdClearJudge();
    cdMsg('タップが止まっても、部員は最後のテンポで吹き続ける。');
  }
}

// 演奏が終わったら、指揮の様子をまとめて録音に残す（途中で止めたときは残さない）
function cdFinish(natural){
  if(CD.phase !== 'play') return;
  CD.phase = 'done';
  $('#cdClose').textContent='閉じる';
  cdClearJudge();
  cdResultFocus();
  if(!natural){
    $('#cdPad').hidden = true; cdMsg('');
    $('#cdResult').hidden = false;
    if(CD.stage){
      $('#cdResult').innerHTML = `<h3>指揮を降りた</h3><p>残りは部員だけで演奏した。結果は部員まかせのときと同じになる。</p>
        <div class="transport"><button class="btn primary" type="button" data-cd="reveal">結果を見る</button></div>`;
      return;
    }
    $('#cdResult').innerHTML = `<h3>途中で止めた</h3><p>最後まで振ると、その演奏が録音に残る。</p>
      <div class="transport"><button class="btn primary" type="button" data-cd="retry">もう一度指揮する</button><button class="btn quiet" type="button" data-cd="close">閉じる</button></div>`;
    return;
  }
  const c = CD.clock, taps = c.taps, pc = PIECES[CD.perf.pieceId], step = cdStep(CD.perf);
  // 拍の間隔（楽譜の上でテンポが変わる曲は、その分をならして比べる）
  const iv = [];
  for(let i = 1; i < taps.length; i++) if(taps[i].k - taps[i - 1].k === step) iv.push((taps[i].t - taps[i - 1].t) / step / tmAt(pc, taps[i - 1].k));
  const mean = iv.length ? iv.reduce((a, b) => a + b, 0) / iv.length : c.P;
  const sd = iv.length > 2 ? Math.sqrt(iv.reduce((a, b) => a + (b - mean) ** 2, 0) / iv.length) : 0;
  const bpm = Math.round(60 / mean), grade = cdGrade();
  const stab = Math.round(100 * clamp(1 - 2.2 * sd / mean, 0, 1));
  const followed = taps.length >= 4;
  const comment = !followed ? '途中から指揮が止まり、部員は最初のテンポのまま吹き切った。'
    : grade.stars >= 3 ? 'ぶれない指揮で、部員も安心して吹けた。'
    : grade.stars >= 2 ? 'ところどころテンポが揺れたが、部員はよくついてきた。'
    : 'テンポが大きく揺れ、リズムの苦手な部員ほどついてくるのに苦労した。';
  const J = CD.judge;
  const judgeRow = `<p class="cd-num judge"><span>ぴったり<b>${J.p}</b></span><span>いい感じ<b>${J.g}</b></span><span>早い・遅い<b>${J.e + J.l}</b></span><span>最大連続<b>${CD.best}</b></span></p>`;
  const review = cdReview() + judgeRow, tempoRow = `<p class="cd-tempo-row">平均テンポ${cdAverageTempo(pc,bpm)}</p>`;
  const conduct = {ev: c.saved(), lv: CD.lv, bpm, stab, judge: {...J, best: CD.best}, taps: c.savedTaps(), ...(step > 1 ? {step} : {})};
  if(CD.stage){
    // 本番：この指揮で演奏した結果で採点し直す
    commit(conductStage(S, conduct));
    E.applaud(stageHeat(S.pending));
    const g = S.pending.conducted?.gain;
    CD.rec = S.recs.find(r => r.id === S.pending.recId);
    renderAll();
    $('#cdPad').hidden = true; cdMsg('');
    $('#cdResult').hidden = false;
    $('#cdResult').innerHTML = `<h3>演奏おわり</h3>
      ${review}
      <p>${comment}</p>
      ${g != null ? `<p class="cd-gain">${g >= 0.05 ? `あなたの指揮で、おまかせより <b>+${g.toFixed(1)}点</b>` : g <= -0.05 ? `おまかせより <b>−${Math.abs(g).toFixed(1)}点</b>。タップを拍にぴったり合わせると、部員の出だしがそろう` : 'おまかせとほぼ同じ出来'}</p>` : ''}
      <div class="transport"><button class="btn primary" type="button" data-cd="reveal">結果を見る</button></div>`;
    haptic(grade.stars >= 3 ? 'success' : 'tap');
    return;
  }
  const rec = addRec(S, `あなたの指揮：${pc.title}（${nowWhen()}）`, {pieceId: CD.perf.pieceId, venue: U.venue});
  rec.span = {from: CD.perf.from, to: CD.perf.to};
  rec.conduct = conduct;
  commit(S);
  renderSelectors();
  CD.rec = rec;
  $('#cdPad').hidden = true;
  cdMsg('');
  $('#cdResult').hidden = false;
  $('#cdResult').innerHTML = `<h3>演奏おわり</h3>
    ${review}
    <p>${comment}</p>
    ${tempoRow}
    <p class="small">この演奏は「録音」に残った。会場の響きつきで保存して、何度でも聴き返せる。</p>
    <div class="transport"><button class="btn primary" type="button" data-cd="again" aria-pressed="false">${uiIcon('play')}もう一度聴く</button><button class="btn" type="button" data-cd="save">${uiIcon('download')}保存する</button><button class="btn" type="button" data-cd="retry">${uiIcon('conduct')}もう一度指揮する</button><button class="btn quiet" type="button" data-cd="close">閉じる</button></div>`;
  haptic(grade.stars >= 3 ? 'success' : 'tap');
}

// 結果の同じボタンで聴く・止める。別の録音の再生や待機を取り違えない。
function renderConductResultPlayback(){
  const save=$('#cdResult [data-cd="save"]');
  if(save){save.disabled=!!U.saving||!!U.nativeFile;save.setAttribute('aria-busy',String(!!U.saving&&U.savingRecording===CD.rec?.id));}
  const button=$('#cdResult [data-cd="again"]');if(!button)return;
  const on=CD.phase==='done'&&!!CD.rec&&activeLibraryRecording()?.id===CD.rec.id;
  const waiting=on&&!!U.waitPlay,label=waiting?'読み込みをやめる':on?'止める':'もう一度聴く';
  button.setAttribute('aria-pressed',String(on));button.dataset.waiting=String(waiting);
  button.innerHTML=uiIcon(on?'stop':'play')+label;
}
function listenConductResult(){
  if(CD.phase!=='done'||!CD.rec)return;
  if(activeLibraryRecording()?.id===CD.rec.id)stopPlay();
  else playRecording(CD.rec,CD.rec.label);
}

/* ===== 録音の再生（指揮した録音は、そのときの拍の進み方で）と保存 ===== */
const recPerf = rec => rememberStageMembers(perform({...recCtx(rec), ...(rec.span || {})}),rec.snap.members,true,rec);
function playRecording(rec, label, onEnd = null, onWaitCancel = null){
  if(!E.ensure()) return;
  // 前の個人録音を終えてから切り替え、本人だけの指定を次へ残さない。
  stopPlay();
  setVenue(rec.venue);
  const perf = recPerf(rec);
  const opts = rec.conduct ? {clock: BeatClock.fromSaved(rec.conduct.ev, E.ac.currentTime + 0.3, rec.conduct.taps, rec.conduct.step), lv: rec.conduct.lv, saved: rec.conduct} : {};
  playPerf(perf, label, onEnd, opts, onWaitCancel);
}
// 録音の中の、ひとりの部員の音だけを聴く（鳴り終わったら全員に戻す）
function playMemberRec(rec, m, label){
  stopPlay();
  U.solo = `member:${m.id}`;
  E.setSolo({type: 'member', id: m.id});
  const reset = () => { U.solo = 'all'; E.setSolo({type: 'all'}); renderSelectors(); };
  playRecording(rec, label, reset, reset);
  if(!U.playing && !U.waitPlay) reset(); else renderSelectors();
}

const recFileName = rec => `吹奏楽部のつくりかた_${rec.year}年度_${rec.label.replace(/[\\/:*?"<>|（）()・]/g, '_').replace(/_+/g, '_').replace(/_$/, '')}`;
// who を渡すと、その部員の音だけを書き出す
async function saveRecording(rec, who = null){
  if(U.saving || U.nativeFile) return;
  U.saving = true;U.savingRecording=rec.id;
  renderRecordingLibrary();renderConductResultPlayback();
  toast('録音を書き出しています… 0%');
  try{
    if(SAMPLES.loading) await SAMPLES.loading.catch(() => {});
    if(VIR.loading) await VIR.loading;
    const buf = await renderPerf(recPerf(rec), {venue: rec.venue, pos: U.pos, conduct: rec.conduct, solo: who ? {type: 'member', id: who.id} : null,
      onProgress: p => toast(`録音を書き出しています… ${Math.round(p * 100)}%`)});
    const school = $('#school').textContent.replace(/\s*\d+年度.*$/, '').replace(/\s+/g, '');
    const meta = {title: rec.label + (who ? `（${who.name}）` : ''), artist: school, album: `吹奏楽部のつくりかた ${rec.year}年度`, comment: `${VENUE[rec.venue].name}で録音`};
    const wav = encodeWav(buf, meta);
    if(await deliverFile(wav, recFileName(rec) + (who ? '_' + who.name.replace(/\s+/g, '') : '') + '.wav', meta)===false)throw new Error('保存できなかった');
  }catch(e){
    toast('書き出せませんでした。もう一度試してください。', 4000);
  }finally{
    U.saving = false;U.savingRecording=null;
    renderRecordingLibrary();renderConductResultPlayback();
  }
}
let nativeFileSerial=0;
async function deliverFile(buf, name, meta){
  if(window.TSUKURIKATA_NATIVE){
    // アプリ：共有シートを閉じるまで待ち、同じ一時ファイルへ重ねて渡さない。
    if(U.nativeFile)return false;
    toast('保存の準備をしています…');
    const u8 = new Uint8Array(buf), CH = 393216, n = Math.ceil(u8.length / CH), id = 'f' + Date.now() + '-' + (++nativeFileSerial);
    const done=new Promise(resolve=>{U.nativeFile={id,resolve};});
    renderRecordingLibrary();renderConductResultPlayback();
    try{
      for(let i = 0; i < n; i++){
        if(U.nativeFile?.id!==id)break;
        const part = u8.subarray(i * CH, (i + 1) * CH);
        let s = '';
        for(let j = 0; j < part.length; j += 8192) s += String.fromCharCode.apply(null, part.subarray(j, j + 8192));
        window.webkit.messageHandlers.native.postMessage({type: 'file', id, i, n, name, data: btoa(s), title: meta.title, artist: meta.artist, album: meta.album});
        if(i % 6 === 5) await new Promise(r => setTimeout(r, 0));
      }
    }catch(e){window.onNativeFileDone(false,id);}
    return done;
  }
  // ブラウザ：書き出しに時間がかかると共有の許可が切れるので、ボタンを押してもらってから共有・ダウンロードする
  const file = new File([buf], name, {type: meta.type || 'audio/wav'});
  toast('書き出しました', 0, '保存する', async () => {
    if(navigator.canShare && navigator.canShare({files: [file]})){
      try{ await navigator.share({files: [file], title: meta.title}); toast(''); return; }catch(e){ if(e.name === 'AbortError'){ toast(''); return; } }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast('');
  });
}
// アプリ側の保存が終わったとき
window.onNativeFileDone = (ok,id) => {
  const file=U.nativeFile;if(!file||file.id!==id)return;
  U.nativeFile=null;
  renderRecordingLibrary();renderConductResultPlayback();
  toast(ok ? '' : '保存できませんでした。', ok ? 0 : 4000);
  file.resolve(!!ok);
};

// 画面下の小さな知らせ（ボタンつきもある）。空文字で消す
function toast(text, ms = 0, action = null, onAction = null){
  const el = $('#toast');
  // 指揮の結果から書き出すときも、保存のボタンをその画面の中で押せるようにする。
  ($('#conduct').hidden?document.body:$('#conduct')).appendChild(el);
  clearTimeout(U.toastT);
  if(!text){ el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button" class="btn small primary">${esc(action)}</button>` : ''}`;
  if(action) el.querySelector('button').onclick = onAction;
  if(ms) U.toastT = setTimeout(() => { el.hidden = true; }, ms);
}

function bindConduct(){
  $('#btnConduct').addEventListener('click', () => openConduct());
  $('#btnSave').addEventListener('click', () => { const rec = S.recs.find(r => r.id === $('#recSel').value); if(rec) saveRecording(rec); });
  $('#cdClose').addEventListener('click', closeConduct);
  $('#cdGuideGo').addEventListener('click', cdGuideClose);
  const pad = $('#cdPad');
  pad.addEventListener('pointerdown', cdTap);
  pad.addEventListener('keydown', e => { if((e.key === ' ' || e.key === 'Enter')&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey){ e.preventDefault();if(!e.repeat) cdTap(e); } });
  $('#cdResult').addEventListener('click', e => {
    const b = e.target.closest('[data-cd]'); if(!b) return;
    const act = b.dataset.cd;
    if(act === 'again') listenConductResult();
    else if(act === 'save' && CD.rec) saveRecording(CD.rec);
    else if(act === 'retry'){ stopPlay(); openConduct(); }
    else if(act === 'close'){ stopPlay(); closeConduct(); }
    else if(act === 'reveal'){ closeConduct(); setTab('week'); reveal(); }
  });
  document.addEventListener('keydown', cdDialogKey, {capture:true});
}
