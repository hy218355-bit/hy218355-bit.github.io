'use strict';
/* 舞台のあとで：出来と賞に合った言葉になること。話すのはその日ステージに立った部員で、開き直しても同じこと。採点・保存に触らないこと。 */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html'),ui=read('js/ui.js');
const ctx=vm.createContext({console,assert,U:{},memberFace:(m,n,o)=>`<face ${m.id} ${o.mood}>`,esc:x=>String(x)});
const pieces=[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','scores',...pieces,'band','game'])vm.runInContext(read('js/'+f+'.js'),ctx,{filename:f});
vm.runInContext(read('js/after-stage.js'),ctx,{filename:'after-stage.js'});
vm.runInContext(`
const texts=[],walk=x=>{if(typeof x==='string')texts.push(x);else if(Array.isArray(x))x.forEach(walk);else if(x.t)texts.push(x.t);else Object.values(x).forEach(walk);};walk(AFTER);
assert.equal(new Set(texts).size,texts.length,'同じ言葉がある');for(const t of texts)assert.ok(t.length<=42&&!/[「」]/.test(t),t);
// 部員はだれでも話せるように、「わたし」「ぼく」は使わない
{const l=[];const w=x=>Array.isArray(x)?x.forEach(w):x.t||typeof x==='string'?l.push(x.t||x):Object.values(x).forEach(w);w(AFTER.say);w(AFTER.reply);for(const t of l)assert.ok(!/わたし|ぼく|おれ/.test(t),t);}
let S=freshState(2026);S=choosePiece(assignRecruits(S,autoAssign(S)),'galop');S.members.forEach((m,i)=>{m.grade=i%3+1;});S.members[2].title='部長';
const crew=S.members.filter(m=>m.seat),kept=JSON.stringify(S),J=x=>JSON.stringify(x);
const jd=(award,rep)=>({award,rep,judges:[{score:60,comment:'',marks:{good:[],next:['rhythm']}}]});
const kinds={first:[{q:20},{first:true}],poor:[{q:12},{}],fair:[{q:45},{}],good:[{q:65},{}],great:[{q:90},{}],rep:[{judge:jd('gold',true)},{canRep:true}],miss:[{judge:jd('gold',false)},{canRep:true}],gold:[{judge:jd('gold',false)},{canRep:false}],silver:[{judge:jd('silver',false)},{canRep:true}],bronze:[{judge:jd('bronze',false)},{canRep:true}],senior:[{q:70},{senior:true}]};
const has=(list,t)=>list.some(x=>(x.t||x)===t),seen=new Set();
for(const [kind,[p0,o]] of Object.entries(kinds))for(let i=0;i<60;i++){
  const p={...p0,recId:'r'+i,mental:[]},t=afterTalk(S,p,crew,o);assert.equal(J(t),J(afterTalk(S,p,crew,o)),'開き直しても同じ');
  assert.equal(afterMood(p,o),kind);assert.ok(has(AFTER.say[kind],t[0].text),kind+t[0].text);assert.ok(has(AFTER.cheer[kind],t[1].text));assert.equal(t[1].m,null);
  assert.ok(crew.includes(t[0].m)&&crew.includes(t[2].m)&&t[0].m!==t[2].m);t.forEach(x=>seen.add(x.text));
  if(kind==='senior'){assert.equal(t.length,3);assert.equal(t[0].m.grade,3);assert.ok(t[2].m.grade<3);assert.ok(has(AFTER.reply.junior,t[2].text));}
  else{assert.equal(t.length,4);assert.ok(t[3].next&&!t[3].m);if(p.judge)assert.ok(has(AFTER.advice.rhythm,t[3].text),'審査で言われた課題に答える');}
  // 銅賞・力を出せなかった日に、はしゃいだ返事をしない
  if(['poor','bronze','silver','miss'].includes(kind))assert.ok(has(AFTER.reply.down,t[2].text));
  // 来年の話は、来年もある子だけ
  for(const x of t)if(x.m&&x.m.grade===3)assert.ok(!/来年|先輩/.test(x.text),x.text);
}
// 頭が真っ白になった子がいて、出来も重い日は、その子が話し、先生も仲間も責めない
for(let i=0;i<30;i++){const p={q:20,recId:'f'+i,mental:[{mid:crew[1].id,kind:'freeze'}]},t=afterTalk(S,p,crew,{});assert.equal(t[0].m,crew[1]);assert.ok(has(AFTER.say.freeze,t[0].text)&&has(AFTER.cheer.freeze,t[1].text)&&has(AFTER.reply.freeze,t[2].text));t.forEach(x=>seen.add(x.text));}
{let hit=0;for(let i=0;i<60;i++){const t=afterTalk(S,{q:75,recId:'z'+i,mental:[{mid:crew[0].id,kind:'zone'}]},crew,{});t.forEach(x=>seen.add(x.text));if(has(AFTER.say.zone,t[0].text)){hit++;assert.equal(t[0].m,crew[0]);}}assert.ok(hit>15&&hit<55);}
// アドバイスは、いまの部の様子から。疲れ → 譜読み → まとまり → いちばん低い力
const base=clone(S),adv=f=>{const s=clone(base);for(const m of s.members){m.sta=90;m.stats={pitch:60,rhythm:60,tone:60,expr:60};m.fam={galop:[100,100,100]};}s.cohesion=90;f(s);return afterAdvice(s,{q:50});};
assert.equal(adv(s=>s.members.forEach(m=>m.sta=20)),'rest');assert.equal(adv(s=>s.members.forEach(m=>m.fam={galop:[5,5,5]})),'read');assert.equal(adv(s=>{s.cohesion=10;}),'together');
for(const k of STAT_KEYS)assert.equal(adv(s=>s.members.forEach(m=>m.stats[k]=52)),k);assert.equal(adv(s=>s.members.forEach(m=>m.stats={pitch:30,rhythm:35,tone:35,expr:5})),'pitch','基礎が育つ前に、表現をすすめない');
assert.equal(adv(s=>s.members.forEach(m=>m.stats={pitch:95,rhythm:95,tone:95,expr:95})),'keep');
// 1人の部でも、だれもいなくても止まらない
assert.equal(afterTalk(S,{q:50,recId:'x'},[crew[0]],{}).length,3);assert.equal(afterTalk(S,{q:50,recId:'x'},[],{}).length,0);
assert.equal(JSON.stringify(S),kept,'部の状態を変えない');
globalThis.count=texts.length;globalThis.unseen=J(texts.filter(t=>!seen.has(t)&&!Object.entries(AFTER.advice).some(([k,l])=>k!=='rhythm'&&l.includes(t))));
globalThis.words=J(texts);
`,ctx);
assert.deepEqual(JSON.parse(ctx.unseen),[],'一度も出ない言葉がある');
// 結果の画面の3つ（演奏会・コンクール・アンサンブル）に入る。同じ先生のひと言を重ねない
assert.equal((ui.match(/\$\{afterTalkHtml\(/g)||[]).length,3);assert.equal((ui.match(/animateAfterTalk\(w\)/g)||[]).length,3);assert.match(ui,/if\(w\.querySelector\('\.after-talk'\)\) return;/);assert.doesNotMatch(read('js/game.js'),/afterTalk|talkSeen/);
for(const f of ['i18n-en.js',...fs.readdirSync(path.join(root,'js/i18n')).filter(f=>f!=='langs.js').map(f=>'i18n/'+f)]){const d=read('js/'+f);for(const w of JSON.parse(ctx.words))assert.ok(d.includes(JSON.stringify(w)+':'),f+' '+w);}
console.log('舞台のあとで：'+ctx.count+'の言葉／出来と賞に合う／引退公演・緊張した子／アドバイスは部の様子から／開き直しても同じ／16言語：確認済み');
