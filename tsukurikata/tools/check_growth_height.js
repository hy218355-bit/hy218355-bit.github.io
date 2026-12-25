'use strict';
/* 部員の力がどこまで伸びるか（オーナーの「3年目に全員Sはやりすぎ。先生の指導力が上がって上手くいけばSが理想」）を確かめる。
   ・最初の3年で、4つともSの3年生が出ない　・指導力が上がると、Sに届く3年生が増える（全員にはならない）
   ・1・2年生のうちは4つともSにならず、学年の順に高い　・いまある力は下げない　・伸びの大きい週に高さを飛びこえない */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const seeded=Object.create(Math);let sd=20261226;seeded.random=()=>{sd=(Math.imul(sd,1664525)+1013904223)>>>0;return sd/4294967296;};
const ctx=vm.createContext({console,assert,Math:seeded});
for(const f of ['util','instruments','venues','scores',...[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]),'band','game'])vm.runInContext(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8'),ctx,{filename:f+'.js'});
vm.runInContext(`
const boss=lv=>({coach:{xp:coachNeed(lv)}}),kid=(id,grade)=>({id,grade});
// 届く高さは、学年と指導力の順に上がる。指導力は上級生ほど効く
for(const id of ['m1','m2','m3'])for(const k of STAT_KEYS){
  for(let lv=2;lv<=10;lv++)for(const g of [1,2,3])assert.ok(growReach(boss(lv),kid(id,g),k)>growReach(boss(lv-1),kid(id,g),k),'指導力が上がっても、届く高さが上がらない');
  for(const g of [2,3])assert.ok(growReach(boss(5),kid(id,g),k)>growReach(boss(5),kid(id,g-1),k),'学年が上がっても、届く高さが上がらない');
  const up=g=>growReach(boss(10),kid(id,g),k)-growReach(boss(1),kid(id,g),k);assert.ok(up(3)>up(2)&&up(2)>up(1));
  assert.equal(growReach(boss(12),kid(id,3),k),growReach(boss(10),kid(id,3),k));
}
// どんなに伸びの大きい週でも、下がらず、100を越えず、高さをはるかに越えて飛ばない
for(let v=0;v<=100;v+=2.5)for(const x of [0,1,8,30]){const a=growBy(v,x,80);assert.ok(a>=v&&a<=100);if(v<=80)assert.ok(a<92,'1週で高さを飛びこえた '+v+'→'+a);}
// いまある力は下げない：4つとも95の部員も、練習で下がらない
{let s=freshState(2026);s=choosePiece(assignRecruits(s,autoAssign(s)),'galop');for(const m of s.members)for(const k of STAT_KEYS)m.stats[k]=95;
 const n=practiceWeek(s);for(const m of n.members)for(const k of STAT_KEYS)assert.ok(m.stats[k]>=95,'前から育っていた部員の力が下がった');}
// 実際の流れ（おまかせ）で3年間。始めの指導力だけを変えて、3年目の3年生をくらべる（高い方は、指導力を持って異動した先生と同じ）
const raise=(seed,lv)=>{
  let s=freshState(2026);s.recruitSeed=seed;if(lv>1)s.coach={xp:coachNeed(lv)};
  for(let g=0;g<3000;g++){
    if(recruitsDue(s)&&!s.pending){s=assignRecruits(s,autoAssign(s));continue;}
    if(s.phase==='choose'){s=setPolicy(choosePiece(s,'galop'),'auto');continue;}
    if(s.phase==='chooseSet'){s=chooseSetPiece(s,setOffer(s)[0]);continue;}
    if(s.phase==='end'){if(s.year===2028)return s;s=setPolicy(autoWinter(s),'auto');continue;}
    if(s.pending){s=finishStage(s);continue;}
    const ev=eventAt(s,s.week);
    if(ev?.kind==='audition'&&s.audition&&!s.audition.decided){s=setLineup(s,new Set());continue;}
    if(ev?.kind==='concert'||ev?.kind==='contest'){s=beginStage(s);continue;}
    if(s.episode){const v=episodeView(s);s=resolveEpisode(s,v?v.choices[0].k:0);continue;}
    if(s.outing){const v=outingView(s);s=v?resolveOuting(s,ss(s).slice(0,v.n).map(m=>m.id)):{...s,outing:null};continue;}
    if(s.consult){const v=consultView(s);s=v?resolveConsult(s,v.choices[0].k):{...s,consult:null};continue;}
    s=practiceWeek(s,ev?.kind==='forced'?'test':undefined);
  }
  assert.fail('3年目まで進まない');
};
const sum=lv=>{
  const all=[11,28,45,62].flatMap(seed=>{const s=raise(seed,lv);return [...s.members,...(s.gradMembers||[])];}),of=g=>all.filter(m=>m.grade===g),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  return Object.fromEntries([1,2,3].map(g=>[g,{n:of(g).length,avg:mean(of(g).map(avgStat)),all:mean(of(g).map(m=>+STAT_KEYS.every(k=>m.stats[k]>=90))),any:mean(of(g).map(m=>+STAT_KEYS.some(k=>m.stats[k]>=90)))}]));
};
const first=sum(1),master=sum(10),show=b=>[1,2,3].map(g=>g+'年生 平均'+Math.round(b[g].avg)+' 全部S'+Math.round(b[g].all*100)+'% どれかS'+Math.round(b[g].any*100)+'%').join(' / ');
console.log('新米の先生の3年目：'+show(first));console.log('指導力の高い先生の3年目：'+show(master));
assert.ok(first[3].n>=12&&master[3].n>=12);
assert.ok(first[3].avg>=79&&first[3].avg<=87,'最初の代の3年生の育ち方が、ねらいから外れた');
assert.ok(first[3].all<=.03&&first[3].any<=.35,'最初の代から、Sの3年生が多い');
for(const b of [first,master]){assert.ok(b[1].avg<b[2].avg&&b[2].avg<b[3].avg,'学年の順に育っていない');assert.equal(b[1].all+b[2].all,0,'1・2年生のうちに4つともSになる');}
assert.ok(master[3].any>first[3].any+.3,'指導力が上がっても、Sに届く3年生が増えない');
assert.ok(master[3].all<.95,'指導力が高いと、ほぼ全員が4つともSになる');
`,ctx);
console.log('届く高さ：学年と指導力の順・最初の3年は全部Sなし・指導力でSが増える・力は下がらない：確認');
