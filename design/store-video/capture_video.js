// ストア動画の撮影専用のコピーでだけ読み込む。製品の関数でゲームを進め、画面と音を加工せずに記録する。
// 台本：1年目4月の5人の合奏 → 3年目39人の合奏 → タップで指揮 → 県大会の結果発表（実際の進行で出た賞）
// 音はシミュレータの録画に入らないので、ゲームの音の出口（AudioContextのdestination）の手前で写し取り、ログでMacへ送る。
(async()=>{
 const send=msg=>webkit.messageHandlers.native.postMessage({type:'log',msg});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const marks=[];const mark=n=>{marks.push([n,performance.now()]);send('VIDEO_MARK '+n);};
 // ゲームの音を写し取る。オフラインの書き出し（OfflineAudioContext）は対象にしない
 const rec={chunks:[[],[]],first:null,on:false,sr:0,tap:null};
 const connect=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(dest,...rest){
  if(typeof AudioDestinationNode!=='undefined'&&dest instanceof AudioDestinationNode&&!(typeof OfflineAudioContext!=='undefined'&&this.context instanceof OfflineAudioContext)){
   const ac=this.context;
   if(!rec.tap||rec.tap.context!==ac){
    const tap=ac.createGain(),sp=ac.createScriptProcessor(4096,2,2);
    connect.call(tap,ac.destination);connect.call(tap,sp);connect.call(sp,ac.destination);
    sp.onaudioprocess=e=>{if(!rec.on)return;if(rec.first===null)rec.first=e.playbackTime;for(let c=0;c<2;c++)rec.chunks[c].push(new Float32Array(e.inputBuffer.getChannelData(c)));};
    rec.tap=tap;rec.sp=sp;rec.sr=ac.sampleRate;
   }
   return connect.call(this,rec.tap,...rest);
  }
  return connect.call(this,dest,...rest);
 };
 try{
  while(typeof S==='undefined'||!S)await sleep(50);
  const lang=__LANGUAGE__,fixture=__FIXTURE__;
  stopPlay();U.fxMode='off';U.sfx=true;
  try{localStorage.setItem(CD_GUIDE_KEY,'1');}catch(e){}
  await sleep(300);
  const pick=document.querySelector('#langPicker [data-pick-language="'+lang+'"]');
  if(pick){pick.click();for(let i=0;i<40&&document.getElementById('langPicker');i++)await sleep(50);}
  await SuibuLanguage.set(lang);
  // 1年目の4月：同じ入部の5人になるよう、乱数の種だけ固定して新しい部を作る（以後は製品の関数で楽器と曲を決める）
  const random=Math.random;Math.random=()=>0.3141592;
  let fresh;try{fresh=freshState(2026);}finally{Math.random=random;}
  fresh=assignRecruits(fresh,autoAssign(fresh));
  if(fresh.phase==='choose')fresh=choosePiece(fresh,'galop');
  // 3年目の5月（掲載画像と同じ部）と、そこから通常の進行で進めた県大会の結果
  const now=fixture.state;
  let adv=clone(now);
  for(let step=0;step<180&&adv.pending?.kind!=='contest';step++){
   if(recruitsDue(adv)&&!adv.pending){adv=assignRecruits(adv,autoAssign(adv));continue;}
   if(adv.phase==='choose'){adv=choosePiece(adv,'galop');continue;}
   if(adv.phase==='chooseSet'){adv=chooseSetPiece(adv,setOffer(adv)[0]);continue;}
   if(adv.pending){adv=finishStage(adv);continue;}
   const ev=eventAt(adv,adv.week);
   if(ev?.kind==='audition'&&adv.audition&&!adv.audition.decided){adv=setLineup(adv,recommendLineup(adv));continue;}
   if(ev?.kind==='concert'||ev?.kind==='contest'){adv=beginStage(adv);continue;}
   if(ev?.kind==='forced'){adv=practiceWeek(adv,'test');continue;}
   if(adv.episode){adv=resolveEpisode(adv,episodeView(adv).choices[0].k);continue;}
   if(adv.consult){adv=resolveConsult(adv,consultView(adv).choices[0].k);continue;}
   if(adv.outing){adv=resolveOuting(adv,seated(adv).slice(0,outingView(adv).n).map(m=>m.id));continue;}
   adv=practiceWeek(adv);
  }
  if(adv.pending?.kind!=='contest')throw Error('県大会まで進めなかった');
  // 節目・スキル・実績などの知らせは、以前の週の出来事なので動画では出さない（実績は記録だけする）
  const show=st=>{for(const k of Object.keys(st))if(/Up$/.test(k))delete st[k];checkAch(st,true);commit(st);U.onboarding={club:onboardingClub(S),active:false,heard:true};renderAll();refreshNow();setTab('play');window.scrollTo(0,0);};
  show(fresh);
  const end=Date.now()+60000;
  while(!SAMPLES.ready||!VIR.man){
   if(SAMPLES.error||VIR.error)throw Error('音源の読み込みに失敗');
   if(Date.now()>end)throw Error('音源の読み込みが時間切れ');
   await sleep(150);
  }
  await document.fonts.ready;
  await Promise.all([...document.images].map(x=>x.decode?.().catch(()=>{})));
  E.unlock();
  rec.on=true;
  send('VIDEO_READY '+JSON.stringify({award:adv.pending.judge.award,level:adv.pending.judge.level,members:[fresh.members.length,now.members.length],ac:E.ac?.state}));
  await sleep(6000);   // Mac側が録画を始めるのを待つ
  // 録画と音を合わせる目印：全画面を一瞬だけ赤紫にする
  const flash=document.createElement('div');
  flash.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#ff00ff';
  document.body.appendChild(flash);const flashAc=E.ac.currentTime;mark('flash');await sleep(250);flash.remove();
  await sleep(700);
  // A：1年目の4月、5人の合奏
  mark('A');$('#btnNow').click();await sleep(7000);stopPlay();
  // B：3年目、39人の合奏
  show(now);await sleep(900);
  mark('B');$('#btnNow').click();await sleep(8500);stopPlay();
  // C：タップで指揮（曲の指定どおりの速さで、強弱をつけて叩く）
  // 合奏を止めた直後は開けないことがあるので、指揮の画面が出るまで開き直す
  for(let i=0;i<50&&$('#conduct').hidden;i++){openConduct();await sleep(200);}
  if($('#conduct').hidden)throw Error('指揮の画面が開かない');
  await sleep(900);
  const pc=PIECES[CD.perf.pieceId],P=60/bpmAt(pc,CD.perf.interp.tempo??1,CD.perf.from)*1000;
  const pad=$('#cdPad');
  const tap=level=>{const r=pad.getBoundingClientRect();const y=r.top+r.height*(1-level);
   pad.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,isPrimary:true,pointerType:'touch',clientX:r.left+r.width/2,clientY:y}));
   pad.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,isPrimary:true,pointerType:'touch',clientX:r.left+r.width/2,clientY:y}));};
  mark('C');
  const t0=performance.now();
  for(let i=0;i<34;i++){
   const due=t0+i*P;while(performance.now()<due-2)await sleep(Math.max(0,due-performance.now()-2));
   tap(i<8?0.55:i<20?0.75:0.92);
  }
  await sleep(400);closeConduct();stopPlay();
  // D：県大会の結果発表（実際の進行で出た賞）
  show(adv);await sleep(600);
  U.fxMode='full';
  const seen=new MutationObserver(()=>{if(document.querySelector('#announce .ours .aw.stamp-in')&&!marks.some(m=>m[0]==='stamp')){mark('stamp');}});
  seen.observe(document.getElementById('announce'),{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  mark('D');const p=S.pending;showAnnounce(p.judge,p.judge.level,()=>{},p.division);
  const until=Date.now()+20000;while(!marks.some(m=>m[0]==='stamp')&&Date.now()<until)await sleep(100);
  await sleep(3200);mark('end');
  rec.on=false;seen.disconnect();
  send('VIDEO_DONE '+JSON.stringify({marks,flashAc,first:rec.first,sr:rec.sr,frames:rec.chunks[0].reduce((n,a)=>n+a.length,0)}));
  // 音を16ビットのステレオにして、少しずつ送る
  const n=rec.chunks[0].reduce((s,a)=>s+a.length,0),pcm=new Int16Array(n*2);let k=0;
  for(let i=0;i<rec.chunks[0].length;i++){const L=rec.chunks[0][i],R=rec.chunks[1][i];for(let j=0;j<L.length;j++){pcm[k++]=Math.max(-32768,Math.min(32767,Math.round(L[j]*32767)));pcm[k++]=Math.max(-32768,Math.min(32767,Math.round(R[j]*32767)));}}
  const bytes=new Uint8Array(pcm.buffer),step=150000;
  for(let i=0,c=0;i<bytes.length;i+=step,c++){let s='';const part=bytes.subarray(i,i+step);for(let j=0;j<part.length;j+=8192)s+=String.fromCharCode.apply(null,part.subarray(j,j+8192));send('AUDIO_CHUNK '+c+' '+btoa(s));await sleep(30);}
  send('AUDIO_END');
 }catch(e){send('VIDEO_FAILED '+String(e.message)+' '+String(e.stack||e));}
})();
