'use strict';
/* 次の本番まで、朝野先生にまかせて進める（game.js の deputyWeek・deputyStops）：1年目には出さないこと、本番・人選・入部で必ず止まること、
   人選・楽器・曲・方針を先生が決めないこと、できごと・相談・行事が残らず日誌に残ること、同じ部なら同じ答えになること、
   立ち止まる回数が減り、自分で進めたときと力が変わらないことを確かめる。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html');
const files=['util','instruments','venues','scores',...[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]),'band','game'];
const ctx=vm.createContext({console,assert,Math});
for(const f of files)vm.runInContext(read(`js/${f}.js`),ctx,{filename:f});
vm.runInContext(`
function play(seed,years,dep){
 let s=freshState(2026),stops={},decided={episode:0,consult:0,outing:0},stat={};s.recruitSeed=seed;
 for(let g=0;g<2500&&s.year-2026<years;g++){
  const y=s.year-2025,one=()=>{stops[y]=(stops[y]||0)+1;};
  if(recruitsDue(s)&&!s.pending){one();s=assignRecruits(s,autoAssign(s));continue;}
  if(s.phase==='choose'){one();stat[y]=['pitch','rhythm','tone','expr'].reduce((a,k)=>a+bandAvg(s,k),0)/4;s=setPolicy(choosePiece(s,'galop'),'auto');continue;}
  if(s.phase==='chooseSet'){one();s=chooseSetPiece(s,setOffer(s)[0]);continue;}
  if(s.phase==='end'){one();s=setPolicy(autoWinter(s),'auto');continue;}
  if(s.pending){one();s=finishStage(s);continue;}
  const ev=eventAt(s,s.week);
  if(ev?.kind==='audition'&&s.audition&&!s.audition.decided){one();s=setLineup(s,recommendLineup(s));continue;}
  if(ev?.kind==='concert'||ev?.kind==='contest'){one();assert.ok(deputyStops(s),'本番では必ず止まる');s=beginStage(s);continue;}
  if(dep&&deputyOpen(s)){one();const before=s,again=deputyWeek(s);let n=0;
   do{const q=s,r=deputyWeek(s);s=r.s;n++;
    if(n===1){assert.equal(JSON.stringify(again.done),JSON.stringify(r.done),'同じ部なら同じ答え');assert.equal(again.s.log.length,r.s.log.length);}
    for(const x of r.done){decided[x.kind]++;assert.ok(x.label&&x.ids.length);assert.ok(x.ids.every(id=>q.members.some(m=>m.id===id)),'本人の顔が出せる');}
    assert.ok(s.week===q.week+1||s.phase!==q.phase||s.year!==q.year,'1週ずつ進む');assert.ok(n<=16);
    assert.ok(!episodeView(q)||r.done.some(x=>x.kind==='episode'));assert.ok(!consultView(q)||r.done.some(x=>x.kind==='consult'));
   }while(!deputyStops(s));
   assert.equal(s.policy,before.policy,'方針は変えない');assert.equal(s.pieceId,before.pieceId);assert.equal(s.setPiece,before.setPiece);
   assert.equal(before.members.map(m=>m.id+m.seat+!!m.out).join(),before.members.map(m=>{const x=s.members.find(z=>z.id===m.id);return x.id+x.seat+!!x.out;}).join(),'席と人選は変えない');
   continue;}
  if(dep)assert.equal(s.year,2026,'1年目は、自分で決める');
  if(s.episode){one();const v=episodeView(s);s=resolveEpisode(s,v?v.choices[0].k:0);continue;}
  if(s.outing){const v=outingView(s);if(v)one();s=v?resolveOuting(s,ss(s).slice().sort((a,b)=>v.fit.has(b.id)-v.fit.has(a.id)).slice(0,v.n).map(m=>m.id)):{...s,outing:null};continue;}
  if(s.consult){const v=consultView(s);if(v)one();s=v?resolveConsult(s,v.choices[Math.floor(hash(seed,s.week,s.year)*v.choices.length)].k):{...s,consult:null};continue;}
  one();s=practiceWeek(s,ev?.kind==='forced'?'test':undefined);
 }
 return {stops,decided,stat,s};
}
const runs=3,sum=(a,f)=>a.reduce((n,x)=>n+f(x),0)/a.length;
const dep=[],own=[];for(let i=0;i<runs;i++){dep.push(play(500+i*13,3,true));own.push(play(500+i*13,3,false));}
for(const y of [2,3]){const d=sum(dep,x=>x.stops[y]),o=sum(own,x=>x.stops[y]);assert.ok(d<o*.72,y+'年目の立ち止まりが減る '+d+'/'+o);assert.ok(Math.abs(sum(dep,x=>x.stat[y])-sum(own,x=>x.stat[y]))<4,y+'年目の力はほとんど同じ');}
for(const k of ['episode','consult','outing'])assert.ok(sum(dep,x=>x.decided[k])>=1,k);
console.log('立ち止まる回数（2・3年目の平均）：まかせる '+(sum(dep,x=>x.stops[2]+x.stops[3])/2).toFixed(0)+'回、自分で '+(sum(own,x=>x.stops[2]+x.stops[3])/2).toFixed(0)+'回');
`,ctx);
// 画面：1年目は従来の「次の予定まで進める」。まかせるのはボタンを押したときだけ
const ui=read('js/ui.js');
assert.ok(ui.includes("${deputyOpen(S) ? deputyButton() : '<button class=\"btn\" type=\"button\" data-act=\"practicemany\">次の予定まで進める</button>'}"));
assert.equal(ui.split('deputyWeek(').length-1,1,'先生が決めるのは、このボタンからだけ');
console.log('先生にまかせて進む：止まる所・決めない所・日誌・力：OK');
