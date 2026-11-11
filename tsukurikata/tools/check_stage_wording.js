'use strict';
/* 講評と見学の文が演奏と部の実際に合うこと、去年の部との聴き比べが同じ条件で、保存した記録を変えないことを確かめる。 */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const math=Object.create(Math);let seed=20261111;math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const ctx=vm.createContext({console,assert,Math:math});
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),pieces=[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','scores',...pieces,'band','game','growth-listen'])vm.runInContext(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8'),ctx,{filename:f+'.js'});
vm.runInContext(`
// 1. 講評：「正確ですが」は、音程とリズムがそろい、間違いと裏返りがほとんどない演奏にだけ言う
const flat='音楽が平板に聞こえます。フレーズの山をどこに作るか、全員で共有しましょう。';
const a0={score:{pitch:80,rhythm:80},wrong:0,cracks:0};
assert.equal(commentFor('expr',a0,false),'正確ですが、'+flat);
for(const bad of [{score:{pitch:60,rhythm:80}},{score:{pitch:80,rhythm:60}},{wrong:12},{cracks:9}])
  assert.equal(commentFor('expr',{...a0,...bad},false),flat,'乱れのある演奏には「正確ですが」を付けない');
// 実際の演奏でも：育つ前の部には付かず、よく育った部で歌い方だけ足りないときに付く
const band=(st,expr)=>fullBand({pitch:st,rhythm:st,tone:st,expr});
const play=(members,fam)=>analyze(perform({members,pieceId:'ode',cohesion:members[0].stats.pitch,fam,interp:{tempo:1,dyn:1,rub:1},venue:'hall',seed:'band'}));
assert.equal(commentFor('expr',play(band(25,20),20),false),flat);
assert.equal(commentFor('expr',play(band(95,30),100),false),'正確ですが、'+flat);

// 2. 見学の文：部員のいる楽器は「見て」、いない楽器は「やってみたい」
let s=freshState(2026);s=assignRecruits(s,autoAssign(s));s=choosePiece(s,'ode');
const have=new Set(seated(s).map(m=>SEAT[m.seat].sec)),away=SECTIONS.map(x=>x.id).filter(x=>!have.has(x)),here=[...have];
assert.ok(away.length>=2&&here.length>=1);
const text=secs=>concertOutcome({...s,show:{y:s.year,secs}},{id:'shinkan'},30,null,null).text;
assert.ok(text([here[0]]).endsWith(SEC[here[0]].name+'を見て、目をかがやかせている子もいた。'));
assert.ok(!text([here[0]]).includes('やってみたい'));
assert.ok(text([away[0],away[1]]).endsWith(SEC[away[0]].name+'や'+SEC[away[1]].name+'をやってみたい、という子もいた。'));
assert.ok(!text([away[0],away[1]]).includes('を見て'),'いない楽器を「見て」とは書かない');
assert.ok(text([here[0],away[0]]).endsWith(SEC[here[0]].name+'を見て、目をかがやかせている子もいた。'+SEC[away[0]].name+'をやってみたい、という子もいた。'));
assert.ok(!/を見て|やってみたい/.test(text([])));
// 何も選ばないときの楽器（いない楽器が先）でも、文が部の実際に合う
const auto=concertOutcome(s,{id:'shinkan'},30,null,null);
for(const x of auto.show)assert.ok(auto.text.includes(SEC[x].name));
assert.equal(/を見て/.test(auto.text),auto.show.some(x=>have.has(x)));

// 3. 去年の部との聴き比べ
assert.equal(growthLastYear(s),undefined,'1年目には去年の記録がない');
const before=growthContexts(s,growthReference(s,'ode'),'ode','room','all');
assert.deepEqual(Object.keys(before),['before','now'],'去年の記録がなければ、これまでと同じ2つ');
// 去年の最後のコンクールの記録を作る（その日の緊張・調子・去年の曲の譜読みつき）
const old=fullBand({pitch:40,rhythm:40,tone:40,expr:40}).slice(0,9).map((m,i)=>({...m,pfams:[80,70,60,50,40].slice(0,PIECES.galop.spans.length)}));
const rec={id:'r-last',label:'2026 吹奏楽コンクール 県大会',year:2026,week:16,pieceId:'galop',venue:'hall',keep:true,result:{award:'bronze',avg:45},
  snap:{members:old,cohesion:60,fam:70,interp:{tempo:1,dyn:1,rub:1},nerves:5,fatigue:4,take:'t',form:Object.fromEntries(old.map(m=>[m.id,1.5]))}};
const ens={...rec,id:'r-ens',week:40,label:'2026 アンサンブルコンテスト'},early={...rec,id:'r-early',week:10};
let y2={...s,year:2027,recs:[...s.recs.map(r=>({...r,year:2027})),early,rec,ens]};
for(const m of y2.members)m.fam={ode:[66,34]};
assert.equal(growthLastYear(y2),rec,'去年のいちばん後のコンクール（アンサンブルは除く）');
assert.equal(growthLastYear({...y2,year:2028}),undefined,'2年前の記録は使わない');
const saved=JSON.stringify(rec),state=JSON.stringify(y2);
const pair=growthContexts(y2,growthReference(y2,'ode'),'ode','room','all',rec),last=pair.last;
assert.deepEqual(Object.keys(pair),['before','now','last']);
assert.equal(last.pieceId,'ode');assert.equal(last.from,pair.now.from);assert.equal(last.to,pair.now.to);assert.equal(last.venue,'room');assert.equal(last.take,pair.now.take);
assert.equal(last.nerves,0);assert.equal(last.form,undefined);assert.equal(last.lead,undefined);assert.equal(last.fatigue,pair.now.fatigue);
assert.equal(last.members.length,9);
for(const m of last.members){assert.deepEqual(m.pfams,[66,34],'譜読みは区間ごとに今の部の平均');assert.equal(m.stats.pitch,40,'力はその日のまま');}
const p1=perform({...last,members:clone(last.members)}),p2=perform({...pair.now,members:clone(pair.now.members)});
assert.ok(p1.notes.length>0&&p1.notes.every(n=>Number.isFinite(n.t)&&Number.isFinite(n.cents)&&n.env.every(e=>Number.isFinite(e[1]))));
assert.equal(p1.players,9);assert.ok(Math.abs(p1.fam-p2.fam)<1e-9,'同じ譜読みで比べる');
assert.equal(JSON.stringify(rec),saved,'保存した録音を変えない');assert.equal(JSON.stringify(y2),state,'部の記録を変えない');
// 4月の記録がまだない所でも、去年の記録だけで比べられる
const only=growthContexts({...y2,recs:[rec]},undefined,'ode','room','all',rec);
assert.deepEqual(Object.keys(only),['now','last']);assert.equal(only.last.from,only.now.from);
`,ctx);
// 4. 画面：結果には緊張の数字ではなく本番の大きさを言葉で出す。曲は同じボタンを2回押して決める
const ui=fs.readFileSync(path.join(root,'js/ui.js'),'utf8'),conduct=fs.readFileSync(path.join(root,'js/conduct.js'),'utf8');
assert.ok(!/緊張 −\$\{/.test(ui),'結果に緊張の数字を出さない');
assert.equal((ui.match(/\$\{stageSize\(p\.nerves\)\}/g)||[]).length,2);
const ui2=vm.createContext({});vm.runInContext(ui.slice(ui.indexOf('const stageSize'),ui.indexOf('function moodText'))+';this.stageSize=stageSize;',ui2);
assert.deepEqual([0,3,3.1,6,6.1,13].map(ui2.stageSize),['気楽な本番','気楽な本番','大事な本番','大事な本番','大きな本番','大きな本番']);
let now=1000;const armCtx=vm.createContext({U:{},performance:{now:()=>now}});
vm.runInContext(ui.slice(ui.indexOf('function disarmPiece'),ui.indexOf('function pieceCard'))+';this.armPiece=armPiece;this.disarmPiece=disarmPiece;',armCtx);
const button=label=>({textContent:label,dataset:{},isConnected:true,removeAttribute(k){delete this.dataset.armed;}});
const b1=button('決める'),b2=button('課題曲にする');
assert.equal(armCtx.armPiece(b1),false,'1回目は決めない');assert.equal(b1.textContent,'この曲で決定');assert.equal(b1.dataset.armed,'1');
now+=100;assert.equal(armCtx.armPiece(b1),false,'続けて押した2回目は数えない');
armCtx.disarmPiece();assert.equal(b1.textContent,'決める');assert.equal(b1.dataset.armed,undefined);
armCtx.armPiece(b2);now+=500;assert.equal(armCtx.armPiece(b2),true,'間をおいた2回目で決める');
// 本番を聴く画面の区間名は、表示だけ（演奏・保存に触れない）
const span=conduct.slice(conduct.indexOf('function cdSpanAt'),conduct.indexOf('// 指揮しないで本番を聴くとき'));
assert.ok(/pc\.spans\[spanAt\(/.test(span)&&!/commit|addLog|S\.[a-zA-Z]+\s*=/.test(span));
console.log('講評の「正確ですが」／見学の文（いる楽器・いない楽器）／去年の部との聴き比べ（同じ範囲・譜読み・緊張なし・記録の不変）／結果の本番の大きさ／曲を2回押しで決める／区間名の表示：確認済み');
