'use strict';
/* 指揮はあくまで演奏の補助：ぴったり振っても上がるのは数点。ふつうの人が光に合わせて振って、おまかせより下がらないこと。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),ctx=vm.createContext({assert,console,window:{},setTimeout(){},clearTimeout(){}});
const pieces=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','scores',...pieces,'band','game'])vm.runInContext(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8'),ctx,{filename:f+'.js'});
const engine=fs.readFileSync(path.join(root,'js/engine.js'),'utf8');
vm.runInContext(engine.slice(engine.indexOf('// 指揮に合わせて、楽譜'),engine.indexOf('/* ===== フレーズの間合い')),ctx);
vm.runInContext(`
let seed=3;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296},nrm=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(2*Math.PI*rnd());
const members=fullBand({pitch:60,rhythm:58,tone:60,expr:55}).filter((m,i)=>i%2===0);let lo=9,hi=0;
for(const id of PIECE_IDS){
 const pc=PIECES[id],step=pc.tap||1,base={pieceId:id,members,venue:'hall',cohesion:60,take:5},auto=quality(analyze(perform(base)));
 const play=(bias,sd)=>{
  const c=BeatClock.start(0,0,60/bpmAt(pc,1,0),{step,count:4,to:pc.beats,tm:b=>tmAt(pc,b)});let last=-9;
  for(let k=0;k<pc.beats;k+=step){const t=Math.max(last+.13,c.timeOf(k)+bias+sd*nrm());last=t;c.tap(t);}
  const saved=c.savedTaps(),taps=saved.map(([k,off])=>({k,off}));
  return quality(analyze(warpPerf(perform({...base,lead:b=>leadAtTaps(taps,b,step)}),BeatClock.fromSaved(c.saved(),0,saved,step))))-auto;
 };
 const best=play(0,0),usual=play(-.03,.03);
 assert.ok(best>.5&&best<5,id+'：ぴったり振ったときの差 '+best.toFixed(1));
 assert.ok(usual>0&&usual<=best+.6,id+'：ふつうに振ったときの差 '+usual.toFixed(1)+'（ぴったり '+best.toFixed(1)+'）');
 lo=Math.min(lo,usual);hi=Math.max(hi,best);
}
console.log('全21曲：ふつうに振って +'+lo.toFixed(1)+'点から、ぴったりで +'+hi.toFixed(1)+'点まで：確認済み');
`,ctx);
