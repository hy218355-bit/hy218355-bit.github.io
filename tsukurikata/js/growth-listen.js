'use strict';
/* 保存してある4月の部と今の部を、同じ条件で短く聴く。保存した録音は書き換えない。 */
function growthReference(s, pid){
  return s.recs.find(r=>r.year===s.year && r.week===0 && r.pieceId===pid && !r.conduct && !r.result && r.snap?.members?.length);
}
// 4月の音は、違いがはっきり聞こえるほど育ってから出す（2026年12月24日、オーナーの「最初と比べるやってもほぼ下手くそなままだから出さなくていい」）。
// 最初の部では5週目ごろから。いまもいる部員の力がランク1つぶん、譜読みが半分進んだら1と数え、合わせて1.8を目安にする（測った記録は design/first-play-growth/）
const GROWTH_HEARD=1.8;
function growthApril(s, pid){
  const rec=growthReference(s,pid);if(!rec)return undefined;
  const old=new Map(rec.snap.members.map(m=>[m.id,m])),ms=seated(s).filter(m=>old.has(m.id));if(!ms.length)return undefined;
  const mean=f=>ms.reduce((a,m)=>a+f(m),0)/ms.length,read=m=>Number(m.pfam??(m.pfams?m.pfams.reduce((a,b)=>a+b,0)/m.pfams.length:0))||0;
  const power=mean(m=>avgStat(m)-avgStat(old.get(m.id))),reading=mean(m=>readMean(m,pid)-read(old.get(m.id)));
  return power/20+reading/50>=GROWTH_HEARD?rec:undefined;
}
// 去年の最後のコンクールの記録（年をまたいで育った音を聴く）。録音の整理（game.js の pruneRecs）でも、年ごとに1つ残る
function growthLastYear(s){
  return s.recs.filter(r=>r.year===s.year-1 && r.keep && r.result && !/アンサンブル|課題曲/.test(r.label) && r.snap?.members?.length).sort((a,b)=>a.week-b.week).pop();
}
// 去年の部員が、いまの曲を吹いたら。力と担当はその日のまま。譜読みは区間ごとに今の部の平均にそろえ、本番の緊張とその日の調子は外して、力と人数の違いだけを聴く
function growthLastContext(s, rec, same){
  const now=stagers(s).map(m=>readOf(m,same.pieceId)),read=PIECES[same.pieceId].spans.map((x,i)=>now.length?now.reduce((a,r)=>a+r[i],0)/now.length:0);
  const members=rec.snap.members.map(m=>{const {pfams,pfam,fam,...rest}=m;return {...rest,pfams:read};});
  return {...recCtx(rec),...same,members,lead:undefined,nerves:0,form:undefined,fatigue:fatigueOf(s)};
}
const GROWTH_SIDE={last:'去年の音',before:'4月の音',now:'いまの音'};
function growthExcerpt(pc, range, interp){
  const span=range!=='all' && pc.spans[Number(range)],from=span?.from ?? 0,end=span?.to ?? pc.beats;
  const bpm=pc.tempi[interp.tempo ?? 1],meter=pc.meter;
  const beats=Math.max(2*meter,Math.round(10*bpm/60/meter)*meter);
  return {from,to:Math.min(end,from+beats)};
}
function growthContexts(s, rec, pid, venue, range, last){
  const excerpt=growthExcerpt(PIECES[pid],range,s.interp);
  // 速さ・抑揚・揺れの条件をそろえ、同じ音のさいころで育った力を比べる。
  const ref=rec||last,same={pieceId:pid,venue,interp:{...s.interp},take:ref.snap.take ?? `growth-${ref.id}`,...excerpt};
  return {...(rec?{before:{...recCtx(rec),...same,lead:undefined}}:{}),now:perfCtx(s,same),...(last?{last:growthLastContext(s,last,same)}:{})};
}
function growthChanges(s, rec){
  const old=new Map(rec.snap.members.map(m=>[m.id,m]));
  return stagers(s).flatMap(m=>{
    const previous=old.get(m.id);if(!previous)return [];
    const gains=STAT_KEYS.map(k=>({k,before:previous.stats[k],now:m.stats[k],gain:m.stats[k]-previous.stats[k]}))
      .filter(x=>x.gain>=.5).sort((a,b)=>Number(rankOf(b.before)!==rankOf(b.now))-Number(rankOf(a.before)!==rankOf(a.now)) || b.gain-a.gain);
    return gains.length?[{m,...gains[0]}]:[];
  }).sort((a,b)=>b.gain-a.gain).slice(0,3);
}
function growthAvailable(){
  return !!(S.pieceId && S.phase!=='choose' && S.phase!=='chooseSet' && !(foundingYear(S)&&S.week===0) && seated(S).length && (growthApril(S,playPiece()) || growthLastYear(S)));
}
function growthListening(){
  const x=U.growthListen,active=U.waitPlay?.perf || (U.playing?U.shown:null);
  return x && active===x.perf ? x : null;
}
function renderGrowthListening(){
  const box=document.querySelector('#growthListen');if(!box)return;
  box.hidden=!growthAvailable();if(box.hidden)return;
  const pid=playPiece(),rec=growthApril(S,pid),last=growthLastYear(S),listening=growthListening();
  const key=`${S.recruitSeed}:${S.year}:${S.week}:${pid}:${rec?.id}:${last?.id}`;
  if(box.dataset.content!==key || U.growthCardState!==S){
    U.growthCardState=S;box.dataset.content=key;
    const faces=growthChanges(S,rec||last),sides=[...(last?['last']:[]),...(rec?['before']:[]),'now'];
    const tip=(rec?'4月の記録を、今と同じテンポ・抑揚・会場・短い範囲で聴きます。部員と担当は、その時のまま。体力や人数の変化も音に出ます。':'')+(last?'「去年の音」は、去年の最後のコンクールの部員が、いまの曲を今と同じ譜読みで吹いた音です。':'')+'録音と部員の記録は変わりません。';
    box.innerHTML=`<summary><b>${uiIcon('note')}音の成長を聴く</b><span>${last?'去年':'4月'} → いま${uiIcon('chevron')}</span></summary><div class="growth-body">
      <div class="growth-heading"><span>${esc(PIECES[pid].title)}</span><button class="help-button" type="button" aria-label="聴き比べの見方"${tipAttr('音の成長',tip)}>?</button></div>
      <div class="growth-buttons${sides.length>2?' three':''}">${sides.map(side=>`<button class="btn" type="button" data-growth="${side}" aria-pressed="false">${uiIcon('play')}<span>${GROWTH_SIDE[side]}</span></button>`).join('')}</div>
      ${faces.length?`<div class="growth-people">${faces.map(x=>{const up=rankOf(x.before)!==rankOf(x.now);return `<span class="growth-person">${memberFace(x.m,36)}<b>${esc(x.m.name)}</b><small>${STAT_LABEL[x.k]}</small><span class="growth-ranks" aria-label="${STAT_LABEL[x.k]} ${up?rankOf(x.before)+'から':''}${rankOf(x.now)}">${up?rankBadge(x.before)+uiIcon('chevron'):''}${rankBadge(x.now)}</span></span>`;}).join('')}</div>`:''}</div>`;
  }
  for(const b of box.querySelectorAll('[data-growth]')){
    const on=!!listening && listening.side===b.dataset.growth,waiting=on&&!!U.waitPlay&&!U.playing;
    b.setAttribute('aria-pressed',String(on));b.disabled=busy() || CD.phase!=='idle';
    const label=waiting?'読み込み中':on?'止める':GROWTH_SIDE[b.dataset.growth];
    const html=uiIcon(on?'stop':'play')+`<span>${label}</span>`;
    if(b.innerHTML!==html)b.innerHTML=html;
    b.setAttribute('aria-label',`${GROWTH_SIDE[b.dataset.growth]}を${waiting?'読み込み中。中止する':on?'止める':'聴く'}`);
  }
}
function openGrowthListening(){
  renderGrowthListening();const box=document.querySelector('#growthListen');
  if(!box || box.hidden)return false;
  box.open=true;box.querySelector('[data-growth]').focus({preventScroll:true});
  box.scrollIntoView({block:'center',behavior:'auto'});return true;
}
function listenGrowth(side){
  if(!GROWTH_SIDE[side] || !growthAvailable() || libraryBlocked())return;
  const pid=playPiece(),rec=growthApril(S,pid),last=growthLastYear(S),range=U.range,venue=U.venue;
  if(side==='before'&&!rec || side==='last'&&!last)return;
  const listening=growthListening();
  if(listening?.side===side){stopPlay();return;}
  stopPlay();soloAll();clearRecordedMember();U.sel=null;renderMemberCard();
  let pair=U.growthPair;
  if(!pair || pair.state!==S || pair.pid!==pid || pair.range!==range || pair.venue!==venue || pair.rec!==rec || pair.last!==last){
    const contexts=growthContexts(S,rec,pid,venue,range,last);
    pair=U.growthPair={state:S,pid,range,venue,rec,last,contexts,perfs:{}};
  }
  if(!pair.perfs[side]){
    const ctx=pair.contexts[side],members=clone(ctx.members);
    pair.perfs[side]=rememberStageMembers(perform({...ctx,members}),members,true);
  }
  const perf=pair.perfs[side],token=U.growthListen={pair,side,perf};
  const done=()=>{if(U.growthListen===token){U.growthListen=null;renderGrowthListening();}};
  const label=`${GROWTH_SIDE[side]}：${PIECES[pid].title}（${VENUE[venue].name}・聴き比べ）`;
  playPerf(perf,label,done,{},done);
  if(!U.playing&&!U.waitPlay)done();
  renderSelectors();renderGrowthListening();
  document.querySelector(`[data-growth="${side}"]`)?.focus({preventScroll:true});
}
