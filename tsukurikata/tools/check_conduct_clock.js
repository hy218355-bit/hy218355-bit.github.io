'use strict';
/* 指揮についてくる部員の拍（BeatClock）：手のぶれや、いつも少し早い・遅いくせでは速さが流れず、
   速さを続けて変えればついてくること、楽譜のテンポの変化・余分な1打・叩き忘れ・保存した録音を確かめる。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),ctx=vm.createContext({assert,console,window:{},setTimeout(){},clearTimeout(){},TABLE:!!process.env.TABLE});
const pieces=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','scores',...pieces,'band','game'])vm.runInContext(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8'),ctx,{filename:f+'.js'});
const engine=fs.readFileSync(path.join(root,'js/engine.js'),'utf8');
vm.runInContext(engine.slice(engine.indexOf('// 指揮に合わせて、楽譜'),engine.indexOf('/* ===== フレーズの間合い')),ctx);
vm.runInContext(`
let seed=11;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296},nrm=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(2*Math.PI*rnd());
const kind=x=>Math.abs(x)<=.07?'p':Math.abs(x)<=.15?'g':'x';
// 光（部員の拍）を見て叩く人。bias：くせ（秒）、sd：手のぶれ（秒）
function follow({bpm,bias=0,sd=0,n=160,miss=0,extra=0,opts={}}){
 const P=60/bpm,step=opts.step||1,c=BeatClock.start(0,0,P/step,{count:4,to:n*step,...opts}),j={p:0,g:0,x:0};let last=-9,lo=9,hi=0,done=0;
 for(let i=0;i<n;i++){
  if(rnd()<miss)continue;
  let t=c.timeOf(i*step)+bias+sd*nrm();t=Math.max(t,last+.13);last=t;
  if(c.tap(t)!=null){j[kind(c.taps.at(-1).off)]++;done++;}
  if(rnd()<extra){t=last+P*.4;last=t;const before=JSON.stringify(c.ev);if(c.tap(t)==null)assert.equal(JSON.stringify(c.ev),before,'余分な1打では何も変えない');}
  lo=Math.min(lo,c.P/c.P0);hi=Math.max(hi,c.P/c.P0);
 }
 return {c,p:j.p/done,ok:(j.p+j.g)/done,lo,hi};
}
const avg=(o,k=30)=>{const r=Array.from({length:k},()=>follow(o));return {p:r.reduce((a,x)=>a+x.p,0)/k,ok:r.reduce((a,x)=>a+x.ok,0)/k,lo:Math.min(...r.map(x=>x.lo)),hi:Math.max(...r.map(x=>x.hi))};};
const table=[];
for(const bpm of [57,80,120,152])for(const [bias,sd]of [[0,.02],[-.03,.03],[.04,.03],[-.05,.02],[0,.045]]){
 const r=avg({bpm,bias,sd});table.push({拍:bpm,くせ:bias,ぶれ:sd,ぴったり:Math.round(r.p*100),合った:Math.round(r.ok*100),速さ:r.lo.toFixed(2)+'〜'+r.hi.toFixed(2)});
 assert.ok(r.lo>.8&&r.hi<1.25,bpm+' '+bias+' '+sd+'：光についていくだけで速さが流れた '+r.lo.toFixed(2)+'〜'+r.hi.toFixed(2));
 assert.ok(r.ok>.93,bpm+' '+bias+'：ふつうの人が外れすぎる '+r.ok.toFixed(2));
 if(sd<=.03)assert.ok(r.p>.75,'ぴったりが少ない '+r.p.toFixed(2));
}
if(TABLE)console.table(table);
// くせだけの人（ぶれなし）は、速さも拍の位置もまったく動かさない
for(const bias of [-.05,-.03,.03,.05]){const {c}=follow({bpm:100,bias});assert.ok(Math.abs(c.P-.6)<1e-9);assert.ok(Math.abs(c.timeOf(150)-90)<1e-6);assert.ok(Math.abs(c.bias-bias)<.002);}
// 叩き忘れ1割・余分5％でも崩れない
{const r=avg({bpm:112,bias:-.02,sd:.025,miss:.1,extra:.05});assert.ok(r.lo>.85&&r.hi<1.18&&r.ok>.93,JSON.stringify(r));}
// 自分の速さで振り続ければ、部員がついてくる
function lead(bpm,rate,n=48){const P=60/bpm,c=BeatClock.start(0,0,P,{count:4,to:n});let t=0;for(let k=0;k<n;k++){c.tap(t);t+=P*rate(k);}return {c,end:c.P/P,want:rate(n-1),off:Math.abs(c.timeOf(n)-t)/(P*rate(n-1))};}
for(const bpm of [72,100,126])for(const r of [.8,.88,1.12,1.25]){const q=lead(bpm,k=>k<8?1:r);assert.ok(Math.abs(q.end/r-1)<.05,bpm+'拍で'+r+'倍：速さが届かない '+q.end.toFixed(3));assert.ok(q.off<.4,bpm+' '+r+'：位置がそろわない '+q.off.toFixed(2));}
{const q=lead(90,k=>1+.012*k);assert.ok(q.end>1.35,'だんだん遅くする指揮についてくる '+q.end.toFixed(2));}
// 楽譜の上でテンポが変わる全曲：光についていくだけで、楽譜どおりに速く・遅くなる
for(const id of PIECE_IDS){
 const pc=PIECES[id],step=pc.tap||1,n=Math.ceil(pc.beats/step),opts={step,tm:b=>tmAt(pc,b),to:pc.beats};
 assert.ok(!pc.tap||(pc.meter===pc.tap&&pc.spans.every(s=>s.from%step===0)),id+'：1小節に1回の振りが小節の頭に来る');
 assert.ok(60/bpmAt(pc,1,0)*step>=.4,id+'：1打の間隔が短すぎる');
 const {c,ok}=follow({bpm:bpmAt(pc,1,0)/step,bias:-.03,sd:.02,n,opts});
 assert.ok(ok>.95,id+' '+ok);
 for(let i=1;i<c.ev.length;i++){const a=c.ev[i-1],b=c.ev[i];assert.ok(b.b>=a.b-1e-9&&b.t>=a.t-1e-9,id+'：拍がもどった');assert.ok(Math.abs(a.t+(b.b-a.b)*a.P-b.t)<1e-6,id+'：拍の進み方に切れ目がある');}
 for(let b=1;b<pc.beats-1;b+=7){const real=c.timeOf(b+1)-c.timeOf(b),want=60/pc.tempi[1]*tmAt(pc,b+.5);assert.ok(Math.abs(real/want-1)<.2,id+' '+b+'拍目の速さ');}
 assert.ok(JSON.stringify(c.saved()).length<30000,id+'：保存が大きすぎる');
}
// 保存した録音は、同じ時刻・拍・正確さで鳴る。前の版の録音（2打ごとの区切り・step なし）もそのまま
{const {c}=follow({bpm:57,sd:.03,n:60,opts:{step:3}}),r=BeatClock.fromSaved(JSON.parse(JSON.stringify(c.saved())),50,c.savedTaps(),3);
 for(let b=0;b<180;b+=2.5){assert.ok(Math.abs(r.timeOf(b)-50-(c.timeOf(b)-c.t0))<.02);assert.ok(Math.abs(r.leadAt(b)-c.leadAt(b))<.02);}
 const old=BeatClock.fromSaved([{b:0,t:0,P:.5,jolt:0},{b:1,t:.5,P:.52,jolt:.04}],10,[[0,.01],[1,.2]]);
 assert.equal(old.timeOf(1),10.5);assert.equal(old.leadAt(0),1);assert.ok(old.leadAt(1)<.6);assert.equal(old.leadAt(4),LEAD_AUTO);
 assert.equal(leadAtTaps([{k:0,off:0},{k:3,off:0}],5.9,3),1,'1小節に1回の振りは、次の小節まで効く');}
console.log('くせ・ぶれ・叩き忘れ・余分な1打で速さが流れない／続けて変えた速さについてくる／全21曲のテンポの変化／1小節に1回の振り／保存した録音：確認済み');
`,ctx);
