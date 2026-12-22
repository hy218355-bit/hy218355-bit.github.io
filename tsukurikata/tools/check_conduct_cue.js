'use strict';
/* 光の届く時刻と本当の判定が合い、表示だけで演奏や保存内容を変えないこと、入りの合図が実際に吹く部員に出ることを確かめる。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),ctx=vm.createContext({assert,console,setTimeout:()=>1,clearTimeout(){},window:{}});
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const pieces=[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
for(const file of ['util','instruments','venues','scores',...pieces,'band','game'])vm.runInContext(fs.readFileSync(path.join(root,'js',file+'.js'),'utf8'),ctx,{filename:file+'.js'});
const engine=fs.readFileSync(path.join(root,'js/engine.js'),'utf8');
vm.runInContext(engine.slice(engine.indexOf('const CD_CLOCK'),engine.indexOf('/* ===== フレーズの間合い')),ctx);
vm.runInContext(`
const node=()=>({style:{},textContent:'',className:'',classList:{add(){},remove(){},toggle(){}},appendChild(){},remove(){},getBoundingClientRect:()=>({left:0,top:0,width:300,height:300})});
const performance={now:()=>1000},requestAnimationFrame=()=>1;
const nodes={},$=id=>nodes[id]||=(node()),document={createElement:node};
const E={ac:{currentTime:0},pb:{setLevel(){}}},U={venue:'room',fxMode:'full'};let played,calm=false;
const fxCalm=()=>calm,playPerf=perf=>{played=perf;},avgStats=m=>STAT_KEYS.reduce((a,k)=>a+m.stats[k],0)/4;
`,ctx);
for(const f of ['conduct','conduct-pad'])vm.runInContext(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8'),ctx,{filename:f+'.js'});
vm.runInContext(`
const clicks=[];cdClick=(at,strong)=>clicks.push(strong);
const near=(a,b,d=1e-7)=>assert.ok(Math.abs(a-b)<d,a+' ≠ '+b);
const T=(t,extra={})=>{E.ac.currentTime=t;cdTap({preventDefault(){},...extra});};
function begin(perf,period){
 CD.perf={interp:{tempo:1},...perf};CD.phase='count';CD.count=[];CD.homes=[];CD.cueStart=10;CD.cuePeriod=period;CD.lastTap=0;CD.stage=null;CD.clock=null;
 CD.judge={p:0,g:0,e:0,l:0};CD.combo=CD.best=0;CD.cues=new Map();CD.hits=new Map();CD.joy=new Map();CD.heat=0;CD.sparks=[];CD.waves=[];CD.sounding=new Set();clicks.length=0;
}
const mark=(q,j)=>q.marks.find(m=>m.j===j);
for(const meter of [2,3,4,8]){
 begin({meter,pieceId:'pomp',from:meter*2,to:meter*2+32},.6);
 const n=cdCountN(),before=JSON.stringify(CD.perf);
 assert.equal(n,({2:4,3:3,4:4,8:4})[meter]);
 let q=cdCueState(10.3);near(mark(q,-n).t,10.6);assert.equal(mark(q,-n).beat,meter===8?5:1);
 for(let i=0;i<n;i++){
  T(10.6+i*.6);
  if(i<n-1){assert.equal(CD.phase,'count');assert.equal($('#cdBig').textContent,n-1-i);q=cdCueState(E.ac.currentTime+.3);near(q.f,.5);near(mark(q,i+1-n).t,10.6+(i+1)*.6);assert.equal(q.count,i+1);}
 }
 assert.equal(CD.phase,'play');assert.equal(played,CD.perf);
 assert.deepEqual(clicks,({2:[true,false,true,false],3:[true,false,false],4:[true,false,false,false],8:[false,false,false,false]})[meter],'小節の1拍目で数え始める音を強める');
 const start=10.6+n*.6;near(CD.clock.t0,start);
 q=cdCueState(start-.15);assert.equal(mark(q,0).beat,1);near(mark(q,0).t,start);near(q.f,.75);
 T(start);assert.equal(CD.judge.p,1,'光の届く時刻がぴったりの判定と合う');
 const clock=JSON.stringify(CD.clock.ev),taps=JSON.stringify(CD.clock.taps);
 for(let i=0;i<500;i++)cdCueState(start+i*.01);
 assert.equal(JSON.stringify(CD.clock.ev),clock);assert.equal(JSON.stringify(CD.clock.taps),taps);assert.equal(JSON.stringify(CD.perf),before);
 q=cdCueState(CD.clock.timeOf(CD.perf.to)-.01);assert.ok(q.marks.every(m=>m.j<=31),'曲の終わりの先に合図を出さない');
}
// 光に合わせて叩く人が少し早めでも、数えている間に光は速くならず、指定のテンポで始まる。
begin({meter:4,pieceId:'spring',from:0,to:140},.6);
for(let i=0;i<4;i++){const t=mark(cdCueState(E.ac.currentTime=i?CD.count[i-1]+.1:10),i-4).t;T(t-.03);}
near(CD.clock.P,.6);near(CD.clock.t0,10.6+4*.6);near(CD.clock.bias,-.03);
// 1打だけずれても入りはずれず、はっきり違う速さなら、その人の速さで始まる。
begin({meter:4,pieceId:'spring',from:0,to:140},.6);[10.6,11.24,11.8,12.4].forEach(t=>T(t));near(CD.clock.P,.6);near(CD.clock.t0,13);
// 光からはなれた所で叩き始めたら、叩いた所に合わせる。
begin({meter:4,pieceId:'spring',from:0,to:140},.6);[10.9,11.5,12.1,12.7].forEach(t=>T(t));near(CD.clock.t0,13.3);
begin({meter:4,pieceId:'spring',from:0,to:140},.6);[10.6,11.05,11.5,11.95].forEach(t=>T(t));near(CD.clock.P,.45);near(CD.clock.t0,12.4);
begin({meter:4,pieceId:'spring',from:0,to:140},.6);[10.6,11.26,11.92,12.58].forEach(t=>T(t));near(CD.clock.P,.66,1e-6);near(CD.clock.t0,13.24,.05);
// 全曲の練習区間を、楽譜の途中の拍から数える。1小節に1回振る曲は、小節の頭だけに光が来る。
for(const id of PIECE_IDS)for(const span of PIECES[id].spans){
 const meter=PIECES[id].meter||4;begin({meter,pieceId:id,from:span.from,to:span.to},.5);
 const step=cdStep(CD.perf);CD.phase='play';CD.clock=BeatClock.start(10,span.from,.5/step,{...cdClockOpts(CD.perf),count:4});
 const q=cdCueState(10);assert.equal(q.i,0);assert.equal(q.beat,span.from%meter+1,id+'の区間の先頭');near(q.marks.find(m=>m.j===0).t,10);
 if(step>1){assert.equal(step,meter);assert.equal(span.from%step,0);assert.ok(q.marks.every(m=>m.beat===1));}
 else assert.equal(mark(q,1).beat,(span.from+1)%meter+1);
 near(mark(q,1).t,CD.clock.timeOf(span.from+step));
}
// 春の「鳥の歌」は3拍目、終わりの区間は4拍目から。途中の拍を1拍目へ戻さない。
for(const [from,first,accent]of [[54,3,[false,false,true,false]],[111,4,[false,true,false,false]]]){
 begin({meter:4,pieceId:'spring',from,to:from+16},.5);assert.equal(mark(cdCueState(10),-4).beat,first);
 for(let i=0;i<4;i++)T(10.5+i*.5);
 assert.deepEqual(clicks,accent);assert.equal(cdCueState(CD.clock.t0).beat,first);
 assert.equal(cdCueState(CD.clock.timeOf(from+(5-first)%4)).beat,1);
}
// テンポ出しを中断したら数え直し、古い間隔を新しいテンポへ混ぜない。
for(const mode of ['full','short','off']){
 U.fxMode=mode;begin({meter:4,pieceId:'spring',from:111,to:140},.5);
 const perf=JSON.stringify(CD.perf);
 for(const t of [10,10.5])T(t);
 E.ac.currentTime=12.5;cdFrame();assert.equal(CD.count.length,2,'4拍までは続きを受け付ける');
 E.ac.currentTime=12.501;cdFrame();assert.equal(CD.count.length,0,'4拍を超えた中断で最初から数え直す');
 assert.equal(CD.phase,'count');assert.equal($('#cdMsg').textContent,'まず4回、'+cdCueHint());assert.equal($('#cdBig').textContent,4);near(CD.cueStart,12.501);
 assert.equal(mark(cdCueState(12.501),-4).beat,4,'途中の区間の開始拍から予告を戻す');
 for(const t of [13,13.5,14,14.5])T(t);
 assert.equal(CD.phase,'play');assert.deepEqual(CD.count,[13,13.5,14,14.5]);near(CD.clock.P,.5);near(CD.clock.t0,15,.002);
 const before=JSON.stringify(CD.count);E.ac.currentTime=20;cdFrame();assert.equal(JSON.stringify(CD.count),before,'演奏中は数え直さない');
 assert.equal(JSON.stringify(CD.perf),perf);assert.equal(cdCueHint(),mode==='full'?'光がラインに届いたらタップ':'ラインが光ったらタップ');
}
U.fxMode='full';
// 描画がしばらく止まっていた場合も、次の入力で古い数え始めを引き継がない。
begin({meter:4,pieceId:'spring',from:0,to:140},.5);CD.count=[10,10.5];CD.grid=10;CD.lastTap=10.5;T(14);assert.deepEqual(CD.count,[14]);assert.equal(CD.phase,'count');assert.equal($('#cdBig').textContent,3);
for(const [off,kind]of [[-.2,'e'],[.05,'p'],[.1,'g'],[.2,'l']]){CD.judge={p:0,g:0,e:0,l:0};cdJudge(off);assert.equal(CD.judge[kind],1);}
CD.phase='wait';assert.equal(cdCueState(0),null);CD.phase='idle';assert.equal(cdCueState(0),null);CD.phase='done';assert.equal(cdCueState(0),null);
// 音量は、数え始めに叩いた所を「ふつう」にする。近くを叩く間は変わらず、上は大きく下は小さく。
for(const [h,home]of [[310,265],[206,175],[310,120]]){
 CD.homes=[home-4,home+4];
 for(const d of h>250?[-20,0,17]:[-20,0,10])assert.equal(cdLevelAt(home+d,h),1,'いつもの所の近くでは音量を変えない');
 near(cdLevelAt(12,h),home>150?1.45:cdLevelAt(12,h));assert.ok(cdLevelAt(12,h)>1.3);assert.ok(cdLevelAt(h-2,h)<.9);
 for(let y=0,last=9;y<=h;y+=5){const v=cdLevelAt(y,h);assert.ok(v<=last+1e-9&&v>=.5&&v<=1.45);last=v;}
}
assert.equal(cdLevelAt(null,300),1,'キーボードではふつうの大きさ');
// 入りの合図：全曲・3つの人数で、その拍に吹いている部員にだけ出し、近づきすぎない。楽譜は変えない。
const full=fullBand({pitch:80,rhythm:78,tone:76,expr:70}),five=['asax1','hn1','tuba','euph','tp1'];
const seats=new Set(SEATS.map(s=>s.id)),lead=SEATS.filter(s=>['asax','hn','tuba','euph','tp'].includes(s.inst)).filter((s,i,a)=>a.findIndex(x=>x.inst===s.inst)===i).map(s=>s.id);
let total=0;
for(const id of PIECE_IDS)for(const ms of [full.filter(m=>lead.includes(m.seat)),full.filter((m,i)=>i%2===0),full])for(const sp of [null,PIECES[id].spans.at(-1)]){
 const perf=perform({pieceId:id,members:ms,venue:'hall',cohesion:60,...(sp?{from:sp.from,to:sp.to}:{})}),before=JSON.stringify([perf.notes.length,perf.notes[3]]);
 const q=cdCues(perf,ms),js=[...q.keys()],step=cdStep(perf),n=Math.ceil((perf.to-perf.from)/step);total+=js.length;
 assert.deepEqual([...cdCues(perf,ms).entries()].map(([j,c])=>[j,c.m?.id]),[...q.entries()].map(([j,c])=>[j,c.m?.id]),'同じ演奏なら同じ合図');
 assert.equal(JSON.stringify([perf.notes.length,perf.notes[3]]),before);
 if(!sp)assert.ok(js.length>=5,id+' '+ms.length+'人：合図が少ない '+js.length);
 js.forEach((j,i)=>{assert.ok(j>=2&&j<n);if(i)assert.ok(j-js[i-1]>=4,id+'：合図が近すぎる');});
 for(const c of q.values())if(!c.big){
  const b=perf.from+c.j*step;assert.ok(ms.includes(c.m));
  assert.ok([...perf.notes,...perf.hits].some(x=>x.mid===c.m.id&&x.b>=b-.05&&x.b<b+2*step),id+'：吹かない部員の顔を出さない');
 }
}
// 合ったときだけ、合図の子がうれしい顔になる。外しても減るのは少し。採点用の記録には何も足さない。
begin({meter:4,pieceId:'spring',from:0,to:140},.5);CD.phase='play';CD.clock=BeatClock.start(10,0,.5,cdClockOpts(CD.perf));CD.warmAt=new Map();CD.sounding=new Set(['a','b','c']);
CD.cues=new Map([[1,{j:1,ids:['a'],m:{id:'a'}}],[2,{j:2,ids:['b'],m:{id:'b'}}],[3,{j:3,big:true}]]);
T(10);T(10.5);assert.ok(CD.joy.has('a'));assert.ok(cdStageLook('a').joy);assert.ok(!cdStageLook('b').joy);
const heat=CD.heat;T(11.16);assert.ok(!CD.joy.has('b'));assert.ok(CD.heat<heat&&CD.heat>=0);T(11.5);
assert.deepEqual(Object.keys(CD.clock.taps[0]).sort(),['k','off','P','t'].sort());
calm=true;assert.equal(Math.abs(cdStageLook('c').dy),0,'動かさない設定では、部員をゆらさない');calm=false;
console.log('数え始めと入り／光の時刻と判定／全曲の区間／中断と数え直し／音量のいつもの所／入りの合図（全曲・5人・半分・39人で計'+total+'回）／部員の反応：確認済み');
`,ctx);
