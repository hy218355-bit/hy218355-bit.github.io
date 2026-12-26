'use strict';
/* 舞台のあとで：出来と賞に合った言葉になること。話すのはその日ステージに立った部員で、開き直しても同じこと。採点・保存に触らないこと。 */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html'),ui=read('js/ui.js');
const ctx=vm.createContext({console,assert,U:{},memberFace:(m,n,o)=>`<face ${m.id} ${o.mood}>`,esc:x=>String(x)});
const pieces=[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','scores',...pieces,'band','game'])vm.runInContext(read('js/'+f+'.js'),ctx,{filename:f});
vm.runInContext(read('js/after-stage.js'),ctx,{filename:'after-stage.js'});
vm.runInContext(`
const J=x=>JSON.stringify(x),all=Object.values(AFTER.talk).flat(),lines=all.flatMap(x=>x.t),tips=[...Object.values(AFTER.judged),...Object.values(AFTER.advice)].flat(),texts=[...new Set([...lines.map(x=>x[1]),...tips])];
for(const t of texts)assert.ok(t.length<=44&&!/[「」]/.test(t),t);assert.equal(new Set(tips).size,tips.length,'同じ助言がある');
// 部員はだれでも話せるように、「わたし」「ぼく」は使わない
for(const [who,t] of lines)if(who!=='t')assert.ok(!/わたし|ぼく|おれ/.test(t),t);
// 会話は1組ずつ。部員が口火を切り、先生が答え、別の部員も加わる。続けて同じ人が話さない
for(const [kind,list] of Object.entries(AFTER.talk)){
  assert.ok(list.length>=3,kind);assert.ok(list.some(x=>!x.fit&&x.t[1][0]==='t'),kind+'：だれとでも話せる組がある');
  for(const {fit,t} of list){assert.ok(!fit||AFTER_FIT[fit],fit);assert.ok(t.length>=3&&t.length<=4);assert.equal(t[0][0],'a');for(const w of 'abt')assert.ok(t.some(x=>x[0]===w),t[0][1]);t.forEach((x,i)=>assert.ok(!i||x[0]!==t[i-1][0],x[1]));}
}
// 年下の子が年上にくだけて話したり、来年のない子が来年の話をしたりしない
for(const [kind,list] of Object.entries(AFTER.talk))for(const {fit,t} of list)for(const [who,x] of t){
  if(who!=='t'&&/来年/.test(x))assert.equal(fit,'both',x);
  if(who==='b'&&/先輩/.test(x))assert.ok(kind==='senior'||fit==='junior',x);
  if(who==='b'&&/(いいよ|助けてね|うれしいよ)/.test(x))assert.ok(['peer','older'].includes(fit),x);
}
let S=freshState(2026);S=choosePiece(assignRecruits(S,autoAssign(S)),'galop');S.members.forEach((m,i)=>{m.grade=i%3+1;});S.members[2].title='部長';
const crew=S.members.filter(m=>m.seat),kept=J(S);
const jd=(award,rep)=>({award,rep,judges:[{score:60,comment:'',marks:{good:[],next:['rhythm']}}]});
const kinds={first:[{q:20},{first:true}],poor:[{q:12},{}],fair:[{q:45},{}],good:[{q:65},{}],great:[{q:90},{}],rep:[{judge:jd('gold',true)},{canRep:true}],miss:[{judge:jd('gold',false)},{canRep:true}],gold:[{judge:jd('gold',false)},{canRep:false}],silver:[{judge:jd('silver',false)},{canRep:true}],bronze:[{judge:jd('bronze',false)},{canRep:true}],senior:[{q:70},{senior:true}]};
const seen=new Set();
// 出てきた会話が、どれか1組をそのまま話していること。話す人と学年の条件も合っていること
const whole=(kind,t)=>{const talk=t.filter(x=>!x.next),set=AFTER.talk[kind].find(x=>J(x.t.map(y=>y[1]))===J(talk.map(y=>y.text))&&(!x.fit||AFTER_FIT[x.fit](talk[0].m,talk.find((y,i)=>x.t[i][0]==='b').m)));
  assert.ok(set,kind+'：'+talk.map(x=>x.text).join('／'));const who={};talk.forEach((x,i)=>{const w=set.t[i][0];assert.equal(w==='t',x.m===null);assert.ok(!(w in who)||who[w]===x.m);who[w]=x.m;});assert.ok(crew.includes(who.a)&&crew.includes(who.b)&&who.a!==who.b);t.forEach(x=>seen.add(x.text));return who;};
for(const [kind,[p0,o]] of Object.entries(kinds))for(let i=0;i<120;i++){
  const p={...p0,recId:'r'+i,mental:[]},t=afterTalk(S,p,crew,o);assert.equal(J(t),J(afterTalk(S,p,crew,o)),'開き直しても同じ');
  assert.equal(afterMood(p,o),kind);const who=whole(kind,t),end=t.at(-1);
  if(kind==='senior'){assert.ok(!end.next,'引退公演のあとは、次の練習の話をしない');assert.equal(who.a.grade,3);assert.ok(who.b.grade<3);}
  else{assert.ok(end.next&&!end.m);assert.equal(t.filter(x=>x.next).length,1);assert.ok((p.judge?AFTER.judged.rhythm:Object.values(AFTER.advice).flat()).includes(end.text),'審査で言われた課題に答える');}
  // 来年の話は、来年もある子だけ
  for(const x of t)if(x.m&&x.m.grade===3)assert.ok(!/来年|先輩/.test(x.text),x.text);
}
// 頭が真っ白になった子がいて、出来も重い日は、その子が話し、先生も仲間も責めない
for(let i=0;i<120;i++){const p={q:20,recId:'f'+i,mental:[{mid:crew[i%crew.length].id,kind:'freeze'}]},t=afterTalk(S,p,crew,{});assert.equal(whole('freeze',t).a,crew[i%crew.length]);}
// 力を出せた子がいる日（ふつうの出来でも）は、暗い返事をしない
for(const q of [45,75]){let hit=0;for(let i=0;i<60;i++){const t=afterTalk(S,{q,recId:'z'+i,mental:[{mid:crew[0].id,kind:'zone'}]},crew,{});if(AFTER.talk.zone.some(x=>x.t[0][1]===t[0].text)){hit++;assert.equal(whole('zone',t).a,crew[0]);}}assert.ok(hit>15&&hit<55);}
// アドバイスは、いまの部の様子から。疲れ → 譜読み → まとまり → いちばん低い力
const base=clone(S),adv=f=>{const s=clone(base);for(const m of s.members){m.sta=90;m.stats={pitch:60,rhythm:60,tone:60,expr:60};m.fam={galop:[100,100,100]};}s.cohesion=90;f(s);return afterAdvice(s);};
assert.equal(adv(s=>s.members.forEach(m=>m.sta=20)),'rest');assert.equal(adv(s=>s.members.forEach(m=>m.fam={galop:[5,5,5]})),'read');assert.equal(adv(s=>{s.cohesion=10;}),'together');
for(const k of STAT_KEYS)assert.equal(adv(s=>s.members.forEach(m=>m.stats[k]=52)),k);assert.equal(adv(s=>s.members.forEach(m=>m.stats={pitch:30,rhythm:35,tone:35,expr:5})),'pitch','基礎が育つ前に、表現をすすめない');
assert.equal(adv(s=>s.members.forEach(m=>m.stats={pitch:95,rhythm:95,tone:95,expr:95})),'keep');
for(const k of ['pitch','rhythm','tone','expr','read','balance','mel']){for(const t of AFTER.judged[k])assert.ok(t.includes(MARK_LABEL[k]+'の話'),'画面の「次の課題」と同じ言葉：'+t);}
for(const k of ['pitch','rhythm','tone','expr','read','balance','mel'])assert.equal(afterJudged({judge:{judges:[{score:60,comment:'',marks:{good:[],next:[k]}}]}}),k);
// 1人の部でも、だれもいなくても止まらない。相手のいる返事は出さず、先生が答えて終わる
for(const [kind,[p0,o]] of Object.entries(kinds))for(let i=0;i<20;i++){const t=afterTalk(S,{...p0,recId:'x'+i},[crew[2]],o);assert.equal(t.length,kind==='senior'?2:3,kind);assert.ok(t[0].m===crew[2]&&t[1].m===null);}
assert.equal(afterTalk(S,{q:50,recId:'x'},[],{}).length,0);
assert.equal(JSON.stringify(S),kept,'部の状態を変えない');
globalThis.count=all.length;globalThis.unseen=J(lines.map(x=>x[1]).filter(t=>!seen.has(t)));
globalThis.words=J([...texts,'次の練習に向けて']);
`,ctx);
assert.deepEqual(JSON.parse(ctx.unseen),[],'一度も出ない言葉がある');
// 結果の画面の3つ（演奏会・コンクール・アンサンブル）に入る。同じ先生のひと言を重ねない
assert.equal((ui.match(/\$\{afterTalkHtml\(/g)||[]).length,3);assert.equal((ui.match(/animateAfterTalk\(w\)/g)||[]).length,3);assert.match(ui,/if\(w\.querySelector\('\.after-talk'\)\) return;/);assert.doesNotMatch(read('js/game.js'),/afterTalk|talkSeen/);
for(const f of ['i18n-en.js',...fs.readdirSync(path.join(root,'js/i18n')).filter(f=>f!=='langs.js').map(f=>'i18n/'+f)]){const d=read('js/'+f);for(const w of JSON.parse(ctx.words))assert.ok(d.includes(JSON.stringify(w)+':'),f+' '+w);}
assert.match(read('js/after-stage.js'),/x\.next \? '<h4 class="talk-turn">次の練習に向けて<\/h4>'/);
console.log('舞台のあとで：'+ctx.count+'組の会話がつながる／出来と賞に合う／引退公演・緊張した子／アドバイスは部の様子から／開き直しても同じ／16言語：確認済み');
