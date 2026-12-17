'use strict';
/* 歌い方の仕上げ（フレーズの中の強弱）と、強さで変わる音色を確かめる。
   どちらも聴くときの音だけに使い、採点に使う値（音の強さの流れ・出だしの時刻・長さ・点数）は変えない。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const pieces=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
const boot=()=>{
  const ctx=vm.createContext({console,assert,Float32Array,Map,Set});
  for(const file of ['util','instruments','venues','scores',...pieces,'band','samples'])vm.runInContext(fs.readFileSync(path.join(root,'js',file+'.js'),'utf8'),ctx,{filename:file+'.js'});
  return ctx;
};
const SETUP=`
const band=stats=>fullBand({pitch:stats,rhythm:stats,tone:stats,expr:stats});
const play=(pid,stats,fam,lead=()=>1)=>perform({members:band(stats),pieceId:pid,cohesion:stats,fam,interp:{tempo:1,dyn:1,rub:1},venue:'hall',seed:'band',lead});
const strip=perf=>JSON.stringify(perf.notes.map(n=>{const {sg,br,vw,join,...rest}=n;return rest;}));
`;
// 1. 仕上げを外した演奏と、音の強さの流れ・時刻・長さ・点数が同じ
const on=boot(),off=boot();
vm.runInContext(SETUP,on);vm.runInContext(SETUP+'singLine=function(){};',off);
const CHECK=`(()=>{const out={};for(const pid of PIECE_IDS){const perf=play(pid,100,100),a=analyze(perf);
  out[pid]={notes:strip(perf),hits:JSON.stringify(perf.hits),score:JSON.stringify(a.score),penalty:a.penalty,shaped:perf.notes.filter(n=>n.sg).length};}return out;})()`;
const withShape=vm.runInContext(CHECK,on),without=vm.runInContext(CHECK,off);
for(const pid of Object.keys(withShape)){
  assert.equal(withShape[pid].notes,without[pid].notes,pid+'：音符の記録（強さ・時刻・長さ）は変えない');
  assert.equal(withShape[pid].hits,without[pid].hits,pid+'：打楽器は変えない');
  assert.equal(withShape[pid].score,without[pid].score,pid+'：採点は変えない');
  assert.equal(withShape[pid].penalty,without[pid].penalty,pid+'：減点は変えない');
  assert.ok(withShape[pid].shaped>0,pid+'：お手本には歌い方がつく');
  assert.equal(without[pid].shaped,0);
}
// 2. 仕上げの大きさと、かかる音
vm.runInContext(`
for(const pid of PIECE_IDS){
  const pc=PIECES[pid],perf=play(pid,100,100),line=n=>LINE_ROLES.has(n.role)||n.solo;
  let sum=0,dur=0,tapered=0;
  for(const n of perf.notes){
    if(!n.sg){continue;}
    assert.ok(line(n),pid+'：旋律・対旋律・ソロだけにかける');
    // フレーズの音量の山（PHRASE.vol）を引いた残りが、音ごとの抑揚と抜き
    const ph=phraseAt(phrasesOf(pid),n.b),arch=b=>ph&&!n.orn?PHRASE.vol*phraseSwell(ph,b)*n.E:0,g0=n.sg[0]-arch(n.b),g1=n.sg[1]-arch(n.b+n.db);
    if(n.orn)continue;
    assert.ok(g0>=SING.lo-1e-9&&g0<=SING.hi+1e-9,pid+'：出だしは決めた幅の中');
    assert.ok(g1<=g0+1e-9&&g1>=g0-Math.max(SING.taper,PHRASE.taper1)-1e-9,pid+'：抜く量は決めた幅の中');
    if(g1<g0-1e-9){
      tapered++;
      assert.ok((n.db>=1||n.br)&&n.d>=.45&&!n.acc&&n.art!=='stac',pid+'：抜くのは、のばす音だけ');
      assert.ok(n.b+n.db<pc.beats-1e-6,pid+'：曲の最後の音は抜かない');
      assert.ok(n.env[n.env.length-1][1]<=n.env[0][1]*1.03+1e-9,pid+'：cresc. の途中の音は抜かない');
    }
  }
  for(const n of perf.notes)if(line(n)&&!n.orn){sum+=(n.sg?n.sg[0]:0)*n.d;dur+=n.d;}
  assert.ok(Math.abs(sum/dur)<0.35,pid+'：旋律全体の大きさはほぼ変えない（平均 '+(sum/dur).toFixed(2)+'dB）');
  assert.ok(perf.hits.every(h=>!h.sg));
  // 育つ前の部は、ほとんど平らなまま
  const young=play(pid,20,0,null);   // 指揮はおまかせ
  assert.ok(young.notes.every(n=>!n.sg||Math.max(Math.abs(n.sg[0]),Math.abs(n.sg[1]))<0.75),pid+'：育つ前の部には、ほとんどかからない');
  // 同じ楽譜を吹く人は、同じ歌い方になる
  const by={};
  for(const n of perf.notes)if(!n.orn)(by[n.part+':'+n.b+':'+n.role]||=[]).push(n.sg?n.sg.join():'');
  assert.ok(Object.values(by).every(g=>new Set(g).size===1),pid+'：同じパートの部員は同じ歌い方');
}
// となりの音と同じ強さのまま並ぶ所が減る（直す前は、多くの曲で8〜9割が同じ強さだった）
const flat=pid=>{
  const perf=play(pid,100,100),tp=perf.notes.filter(n=>n.role==='mel'&&!n.orn).reduce((m,n)=>((m[n.mid]||=[]).push(n),m),{});
  const list=Object.values(tp).sort((a,b)=>b.length-a.length)[0];let same=0,all=0;
  for(let i=1;i<list.length;i++){const a=list[i-1],b=list[i];if(Math.abs(b.b-(a.b+a.db))>1e-6)continue;all++;
    if(Math.abs((a.env[0][1]-b.env[0][1]))<0.005&&Math.abs((a.sg?a.sg[0]:0)-(b.sg?b.sg[0]:0))<0.1)same++;}
  return same/all;
};
for(const pid of ['tell','holst','spring','galop','ode'])assert.ok(flat(pid)<0.4,pid+'：旋律のとなりの音が同じ強さで並ぶ割合 '+Math.round(100*flat(pid))+'%');
`,on);
// 3. 強さと音色
vm.runInContext(`
class Param{
 constructor(){this.value=0;this.events=[];}
 setValueAtTime(v,t){this.events.push({type:'set',v,t});return this;}
 linearRampToValueAtTime(v,t){this.events.push({type:'ramp',v,t});return this;}
 setTargetAtTime(v,t,tau){this.events.push({type:'target',v,t,tau});return this;}
 setValueCurveAtTime(v,t,d){this.events.push({type:'curve',t,d});return this;}
 cancelScheduledValues(){return this;}
}
class Node{
 constructor(){this.gain=new Param();this.frequency=new Param();this.Q=new Param();this.playbackRate=new Param();this.links=[];}
 connect(n){this.links.push(n);return n;}disconnect(){}start(){}stop(){}
}
const ac={currentTime:0,createGain:()=>new Node(),createBiquadFilter:()=>new Node(),createBufferSource:()=>new Node(),createOscillator:()=>new Node()};
SAMPLES.ready=true;
// 段が1つの録音（アルトサックス）と、弱い・強いの2段がある録音（トランペット）
SAMPLES.banks.sax={buf:{},kind:'sus',layers:[],samples:[{m:65,l:-1,start:0,d:4,lp:[1,3.5],lc:1,c:0}]};
SAMPLES.banks.tpt={buf:{},kind:'sus',layers:[0,1],samples:[{m:70,l:0,start:0,d:4,lp:[1,3.5],lc:1,c:0},{m:70,l:1,start:5,d:4,lp:[1,3.5],lc:1,c:0}]};
const note=(v0,v1,extra={})=>({t:0,d:2,midi:65,T:1,E:1,env:[0,.25,.5,.75,1].map(f=>[2*f,v0+(v1-v0)*f]),cents:0,scoop:0,sag:0,vib:0,blat:1,att:.02,settle:.03,key:'k',art:'norm',...extra});
const voiceOf=inst=>new SampleVoice(ac,new Node(),inst,{alt:0});
const startDb=(inst,v,midi=inst==='tp'?70:65)=>{const x=voiceOf(inst);x.play({...note(v,v),midi},null,1);return x.tilt.gain.events[0].v;};
assert.equal(voiceOf('asax').tilt.type,'highshelf');
// 段が1つの楽器は、強弱の全域で音色が動く
assert.ok(startDb('asax',.3)<startDb('asax',.55)-2&&startDb('asax',.55)<startDb('asax',.8)-2,'アルトサックスは強く吹くほど明るい');
assert.ok(Math.abs(startDb('asax',.55))<1e-9,'mf のあたりは録音のまま');
// 段のある楽器は、録音が入れかわる範囲では足し引きせず、その外だけ動かす
assert.equal(startDb('tp',.4),0);assert.equal(startDb('tp',.7),0);
assert.ok(startDb('tp',1)>3&&startDb('tp',1)<4,'トランペットの ff は明るく');
assert.ok(startDb('tp',.15)<-2,'トランペットの pp はやわらかく');
// 明るくしたぶんは音量で引く（聞こえる大きさを保つ）
const peak=(inst,v)=>{const x=voiceOf(inst),before=ac.createGain;let made=[];ac.createGain=()=>{const n=new Node();made.push(n);return n;};x.play({...note(v,v),midi:inst==='tp'?70:65},null,1);ac.createGain=before;
  return Math.max(...made.flatMap(n=>n.gain.events.map(e=>e.v||0)));};
const plain=v=>INST.tp.gain*SUS_GAIN*SAMPLE_BANK.tp.g*(0.03+0.97*Math.pow(v,1.8));
assert.ok(peak('tp',1)<plain(1)&&peak('tp',1)>plain(1)*0.8,'ff は明るくしたぶん少し下げる');
assert.ok(Math.abs(peak('tp',.6)-plain(.6))<1e-9,'録音が入れかわる範囲の音量はそのまま');
// 音の中で強さが変わると、音色もいっしょに動く。予約の時刻は前へ戻らない
const v=voiceOf('asax'),first=note(.4,.9),json=JSON.stringify(first);
v.play(first,null,1);
const ev=v.tilt.gain.events;
assert.equal(ev[0].type,'set');assert.ok(ev.length>2&&ev.at(-1).type==='ramp'&&ev.at(-1).v>ev[0].v+5,'cresc. で明るくなる');
v.play({...note(.9,.9),t:2,join:true,slur:true,key:'k2'},null,1);
v.play({...note(.5,.5),t:4.5,key:'k3'},null,1);
v.play({...note(.5,.5,{sg:[0,-3]}),t:7,key:'k4'},null,1);
for(const p of [v.tilt.gain,v.tilt.frequency])for(let i=1;i<p.events.length;i++)assert.ok(p.events[i].t>=p.events[i-1].t,'音色の予約は時刻順');
assert.ok(v.tilt.gain.events.every(e=>e.type==='set'||e.type==='ramp'),'曲線の予約は使わない（iPhoneで後の音が鳴らなくなるため）');
assert.ok(v.tilt.gain.events.at(-1).v<v.tilt.gain.events.at(-2).v||v.tilt.gain.events.at(-1).v<-0.5,'抜く音は、音色もやわらかくなる');
assert.equal(JSON.stringify(first),json,'演奏の記録を書きかえない');
// 強さが変わらない音には、余計な予約を足さない
const steady=voiceOf('tp');steady.play({...note(.6,.6),midi:70},null,1);
assert.equal(steady.tilt.gain.events.length,1);
`,on);
console.log('歌い方の仕上げ（採点・音符の記録は不変／幅と対象／育つ前は平ら／同じパートは同じ／平らな並びの解消）／強さで変わる音色（1段の録音は全域・2段は外側だけ／音量の補い／時刻順／曲線なし／記録の不変）：確認済み');
