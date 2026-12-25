'use strict';
/* 恋の相手（game.js の loveFits・loveOthers・loveWeek・gradConfess）：新しい片思いと告白は異性の間だけで、学年は1つちがいまでのこと、
   相手になる人がいない部では恋の相談が来ないこと、前の版の同性への片思いは日誌に残さず終わり、付き合っている2人はそのままなことを確かめる。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html');
const files=['util','instruments','venues','scores',...[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]),'band','game'];
const ctx=vm.createContext({console,assert,Math,RUNS:+process.env.LOVE_RUNS||4,YEARS:+process.env.LOVE_YEARS||4});
for(const f of files)vm.runInContext(f==='game'&&process.env.LOVE_GAME?fs.readFileSync(process.env.LOVE_GAME,'utf8'):read(`js/${f}.js`),ctx,{filename:f});
vm.runInContext(`
const told=[],real=confess;let year=0;
confess=function(s,m,o,...rest){const ok=real(s,m,o,...rest);told.push({same:namePresentation(m)===namePresentation(o),ok,grade:Math.abs(m.grade-o.grade)});return ok;};
function play(seed,years,each){
 let s=freshState(2026);s.recruitSeed=seed;
 for(let g=0;g<4000&&s.year-2026<years;g++){
  each?.(s);
  if(recruitsDue(s)&&!s.pending){s=assignRecruits(s,autoAssign(s));continue;}
  if(s.phase==='choose'){s=setPolicy(choosePiece(s,'galop'),'auto');continue;}
  if(s.phase==='chooseSet'){s=chooseSetPiece(s,setOffer(s)[0]);continue;}
  if(s.phase==='end'){s=setPolicy(autoWinter(s),'auto');continue;}
  if(s.pending){s=finishStage(s);continue;}
  const ev=eventAt(s,s.week);
  if(ev?.kind==='audition'&&s.audition&&!s.audition.decided){s=setLineup(s,recommendLineup(s));continue;}
  if(ev?.kind==='concert'||ev?.kind==='contest'){s=beginStage(s);continue;}
  if(s.episode){const v=episodeView(s);s=resolveEpisode(s,v?v.choices[0].k:0);continue;}
  if(s.outing){const v=outingView(s);s=v?resolveOuting(s,ss(s).slice(0,v.n).map(m=>m.id)):{...s,outing:null};continue;}
  if(s.consult){const v=consultView(s);s=v?resolveConsult(s,v.choices[Math.floor(hash(seed,s.week,s.year)*v.choices.length)].k):{...s,consult:null};continue;}
  s=practiceWeek(s,ev?.kind==='forced'?'test':undefined);
 }
 return s;
}
let crushes=0,sameCrush=0,girls=0,all=0;const seen=new Set();
for(let i=0;i<RUNS;i++)play(900+i*17,YEARS,s=>{for(const m of s.members){const id=i+m.id;if(!seen.has(id)){seen.add(id);all++;girls+=namePresentation(m)==='female';}
 if(m.crush&&!seen.has(id+m.crush)){const o=s.members.find(x=>x.id===m.crush);if(o){seen.add(id+m.crush);crushes++;sameCrush+=namePresentation(m)===namePresentation(o);}}}});
const n=RUNS*YEARS,same=told.filter(x=>x.same).length;
console.log('1年あたり：片思い '+(crushes/n).toFixed(1)+'・気持ちを伝えた '+(told.length/n).toFixed(1)+'・付き合った '+(told.filter(x=>x.ok).length/n).toFixed(1)+'（同性は 片思い '+sameCrush+'/'+crushes+'・告白 '+same+'/'+told.length+'）。部員の女子 '+Math.round(girls/all*100)+'%');
`,ctx);
if(process.env.LOVE_GAME)process.exit();
vm.runInContext(`
assert.equal(sameCrush,0,'片思いの相手は異性');assert.equal(same,0,'気持ちを伝える相手は異性');
assert.ok(told.every(x=>x.grade<=1));assert.ok(told.length>=n*.5,'恋がなくなってはいない '+told.length+'/'+n);assert.ok(told.some(x=>x.ok)&&told.some(x=>!x.ok));
// 女子だけの部：恋の相談は来ず、片思いも生まれない
const base=play(77,1.2,null);let s=clone(base);const F=ss(s).filter(m=>namePresentation(m)==='female'),M=ss(s).filter(m=>namePresentation(m)==='male');
assert.ok(F.length>=3&&M.length>=1);
let g=clone(s);g.members=g.members.filter(m=>namePresentation(m)==='female');for(const m of g.members){delete m.crush;delete m.partner;m.dream='love';}
assert.equal(CONSULT_BY.crush.who(g).length,0);for(let w=2;w<26;w++){g.week=w;loveWeek(g);}assert.ok(g.members.every(m=>!m.crush&&!m.partner));
// 相談の相手は、いつも異性
for(const m of ss(s))for(const o of loveOthers(s,m))assert.notEqual(namePresentation(m),namePresentation(o));
// 前の版のセーブ：同性への片思いは、日誌にも思い出にも書かずに終わる。出ていた相談も流れる
let old=clone(s);old.week=6;for(const m of old.members){delete m.crush;delete m.partner;delete m.crushHold;m.dream='gold';}
const a=old.members.find(m=>m.id===F[0].id),b=old.members.find(m=>m.id===F[1].id),c=old.members.find(m=>m.id===F[2].id);
a.crush=b.id;a.crushAt={y:old.year,w:1};old.consult={id:'confess',mid:a.id,oid:b.id};
assert.equal(consultView(old),null);assert.equal(CONSULT_BY.confess.who(old).length,0);
const logs=JSON.stringify(old.log),mem=JSON.stringify(a.story??null);loveWeek(old);assert.equal(a.crush,undefined);assert.equal(a.crushAt,undefined);assert.equal(a.partner,undefined);
assert.equal(JSON.stringify(old.log),logs);assert.equal(JSON.stringify(a.story??null),mem);
// もう付き合っている2人は、そのまま
b.partner={id:c.id,name:c.name,since:{y:old.year,w:2}};c.partner={id:b.id,name:b.name,since:{y:old.year,w:2}};loveWeek(old);assert.equal(partnerOf(old,b).id,c.id);
// 異性への片思いは、これまでどおり相談に来る
a.crush=M[0].id;assert.ok(CONSULT_BY.confess.who(old).some(m=>m.id===a.id));old.consult={id:'confess',mid:a.id,oid:M[0].id};assert.ok(consultView(old).choices.length>=2);
`,ctx);
console.log('恋の相手の検査：すべて合格');
