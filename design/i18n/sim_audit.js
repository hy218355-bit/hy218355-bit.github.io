// 確認専用：シミュレータ（WebKit）で、全言語・各画面の「文字が自分の枠からはみ出して隣に重なる」所を探す
(async()=>{
 const send=msg=>webkit.messageHandlers.native.postMessage({type:'log',msg});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 try{
  while(!S)await wait(50);
  await wait(300);if(titleScreen.open)titleScreen.close();   // タイトルは別に見る
  const fixture=__FIXTURE__;stopPlay();U.fxMode='off';U.sfx=false;
  const adv=want=>{let state=structuredClone(fixture.state);
   for(let i=0;i<180;i++){
    if(want==='consult'&&state.consult)break;
    if(want==='aud'&&eventAt(state,state.week)?.kind==='audition'&&state.audition&&!state.audition.decided)break;
    if(want==='stage'&&eventAt(state,state.week)?.kind==='contest'&&!state.pending)break;
    if(want==='ens'&&state.phase==='winter'&&winterStep(state).id==='ens'&&!state.winter.ens)break;
    if(want==='year'&&state.phase==='winter'&&winterStep(state).id==='grad'){state.winter.gradDone=true;break;}
    if(want==='episode'&&state.episode)break;
    if(want==='outing'&&state.outing)break;
    if(want==='result'&&state.pending?.kind==='contest'){break;}
    if(want==='concert'&&state.pending?.kind==='concert'){break;}
    if(want==='choose'&&state.phase==='choose')break;
    if(want==='end'&&state.phase==='end')break;
    if(want==='grad'&&state.phase==='winter'&&winterStep(state).id==='grad')break;
    if(want==='plan'&&state.phase==='winter'&&winterStep(state).id==='plan')break;
    if(state.phase==='winter'){if(winterStep(state).id==='plan')state=chooseWinterPlan(state,'kiso');else if(winterStep(state).id==='ens'&&!state.winter.ens)state=runEnsemble(state,autoEnsemble(state));else state=winterNext(state);continue;}
    if(state.phase==='end'){state=startWinter(state);continue;}
    if(recruitsDue(state)&&!state.pending){state=assignRecruits(state,autoAssign(state));continue;}
    if(state.phase==='choose'){state=choosePiece(state,'galop');continue;}
    if(state.phase==='chooseSet'){state=chooseSetPiece(state,setOffer(state)[0]);continue;}
    if(state.pending){state=finishStage(state);continue;}
    const ev=eventAt(state,state.week);
    if(ev?.kind==='audition'&&state.audition&&!state.audition.decided){state=setLineup(state,recommendLineup(state));continue;}
    if(ev?.kind==='concert'||ev?.kind==='contest'){state=beginStage(state);continue;}
    if(ev?.kind==='forced'){state=practiceWeek(state,'test');continue;}
    if(state.episode){state=resolveEpisode(state,episodeView(state).choices[0].k);continue;}
    if(state.consult){state=resolveConsult(state,consultView(state).choices[0].k);continue;}
    if(state.outing){state=resolveOuting(state,seated(state).slice(0,outingView(state).n).map(m=>m.id));continue;}
    state=practiceWeek(state);
   }return state;};
  const states={week:structuredClone(fixture.state),fresh:freshState(2026)};
  for(const k of ['consult','episode','outing','aud','stage','result','concert','choose','end','plan','ens','grad','year'])states[k]=adv(k);
  // 答えたあとの「変わったこと」。項目の名前がいちばん長い組み合わせで見る
const d=adv('consult'),v=consultView(d);states.done=resolveConsult(d,v.choices[0].k);states.done.lastConsult.fx={club:[['morale','やる気'],['cohesion','まとまり'],['rep','評判'],['stamina','体力'],['read','譜読み'],['hall','会場慣れ']].map(([k,l],i)=>({k,l,a:40,b:i%2?30:60})),people:states.done.members.slice(0,5).map((m,i)=>({id:m.id,name:m.name,items:[{k:'pitch',l:'音程',a:40,b:60},{k:'mental',l:'本番の強さ',a:30,b:50},{k:'bent',l:'リズム',a:0,b:.2},{k:'read',l:'譜読み',a:20,b:60}].slice(i%3)})),more:3};
  const visible=e=>{for(let x=e;x&&x!==document.body;x=x.parentElement){if(x.tagName==='DETAILS'&&!x.open&&!e.closest('summary'))return false;}const b=e.getBoundingClientRect();return b.width>0&&b.height>0;};
  const scan=()=>{const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
   while(w.nextNode()){const t=w.currentNode;if(!t.data.trim())continue;let e=t.parentElement;if(!e||e.closest('script,style,svg,select,option,#langPicker'))continue;
    if(!e.checkVisibility||!e.checkVisibility())continue;
    let host=e;while(host&&getComputedStyle(host).display.startsWith('inline')&&!getComputedStyle(host).display.includes('-')&&!/flex|grid/.test(getComputedStyle(host.parentElement).display))host=host.parentElement;
    if(!host||!visible(host))continue;const cs=getComputedStyle(host);if(cs.overflowX!=='visible')continue;
    const r=document.createRange();r.selectNodeContents(t);const tb=r.getBoundingClientRect(),hb=host.getBoundingClientRect();
    if(!tb.width)continue;
    if(tb.right>hb.right+2)out.push((host.className||host.tagName)+' in '+(host.parentElement.className||host.parentElement.tagName)+' +'+Math.round(tb.right-hb.right)+' «'+t.data.trim().slice(0,30)+'»');
    else if(tb.right>innerWidth+1&&!host.closest('[style*="overflow"],.scroll'))out.push('画面外 '+(host.className||host.tagName)+' «'+t.data.trim().slice(0,30)+'»');}
   const L=SuibuLanguage.get();const tx=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(tx.nextNode()){const t=tx.currentNode,e=t.parentElement;if(!e||e.closest('script,style,#langPicker,#prefLanguage'))continue;if(L==='ja')break;if(/[\u3041-\u309f\u30a1-\u30fa]/.test(t.data)||(!/^zh/.test(L)&&/[\u4e00-\u9fff]/.test(t.data)))out.push('日本語残り '+(e.className||e.tagName)+' «'+t.data.trim().slice(0,40)+'»');}
   const ms=[...document.querySelectorAll('.cal .mo')].filter(x=>x.checkVisibility()).map(x=>x.getBoundingClientRect()).sort((a,b)=>a.left-b.left);ms.forEach((b,i)=>{if(i&&b.left<ms[i-1].right-1)out.push('月の重なり '+Math.round(ms[i-1].right-b.left));});
   return out;};
  const langs=__LANGS__;
  for(const l of langs){
   const pick=document.querySelector('#langPicker [data-pick-language="'+l+'"]');if(pick)pick.click();
   await SuibuLanguage.set(l);
   const found={};U.lineup=false;
   for(const k in states){commit(structuredClone(states[k]));U.onboarding={club:onboardingClub(S),active:k==='fresh',heard:true};renderAll();refreshNow();
    for(const tab of (k==='week'?['week','play','members','log']:['week'])){setTab(tab);if(k==='aud'){document.querySelector('[data-act="lineupopen"]')?.click();await wait(500);}await wait(250);
     // 選曲の一覧は、たたんだままと、全部開いたところ（並べ方5通り）の両方を見る
     if(k==='choose')for(const m of ['level','era','kind','fresh','fit']){pieceSort.mode=m;renderPieceList();await wait(160);for(const x of scan())(found[x]=found[x]||[]).push('choose/'+m);for(const c of document.querySelectorAll('.pcard.fold')){c.toggleAttribute('data-open',true);c.querySelector('.piece-body').hidden=false;}}
     if(tab==='log'){document.querySelector('[data-logview="ach"]').click();await wait(200);for(const x of scan())(found[x]=found[x]||[]).push('week/ach');
      // 設定のiCloudの欄（3種類の行）と、どの部で続けるかの窓
      const slot=(id,o)=>({...cloudMeta(S),id,vec:{[id]:3},at:Date.now(),kind:'iPad',build:21,...o});Object.assign(CLOUD,{on:true,ok:false,me:'me',build:21,slots:[]});localStorage.setItem(CLOUD_PREV,JSON.stringify({raw:'{}',meta:{...slot('p'),kind:'iPhone'}}));
      document.querySelector('[data-logview="set"]').click();for(const slots of [[],[slot('a',{prog:cloudProg(S)+9,w:102}),slot('b',{build:99})]]){CLOUD.slots=slots;renderCloud();document.querySelectorAll('#cloudBox,#appInfo,#appInfo details').forEach(d=>{d.open=true;});await wait(300);for(const x of scan())(found[x]=found[x]||[]).push('week/set');}
      openCloudSheet(CLOUD.slots[0],'choose');await wait(300);for(const x of scan())(found[x]=found[x]||[]).push('week/cloud');{const d=document.querySelector('#cloudSheet'),g=d.querySelector('.gw-body');if(g.scrollWidth>g.clientWidth+1)(found['窓のはみ出し']=[]).push('week/cloud');for(const e of d.querySelectorAll('.cc-ahead'))if(e.scrollWidth>e.clientWidth+1)(found['札が切れる '+e.textContent]=[]).push('week/cloud');}closeCloudSheet();await wait(100);document.querySelector('[data-logview="diary"]').click();await wait(100);}
     document.querySelectorAll('.app details').forEach(d=>{if(d.checkVisibility())d.open=true;});await wait(350);
     if(tab==='members'){const m=S.members.find(m=>m.grade===3&&m.seat);if(m){U.sel=m.id;placeCard('roster');renderSelectors();renderMemberCard();renderRoster();await wait(300);document.querySelectorAll('#memberCard details').forEach(d=>d.open=true);await wait(200);}}
     for(const x of scan()){(found[x]=found[x]||[]).push(k+'/'+tab);}
     if(document.documentElement.scrollWidth>innerWidth)(found['横はみ出し'+(document.documentElement.scrollWidth-innerWidth)]=[]).push(k+'/'+tab);
    }}
   send('AUDIT '+l+' '+innerWidth+' '+JSON.stringify(Object.fromEntries(Object.entries(found).map(([a,b])=>[a,[...new Set(b)].slice(0,3).join(',')+(b.length>3?'…':'')]))));
  }
  send('AUDIT_DONE');
 }catch(e){send('CAPTURE_FAILED '+String(e.message)+' '+String(e.stack||e));}
})();
