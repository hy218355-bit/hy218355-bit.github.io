'use strict';
/* 今週の重点：選ばなければこれまでと同じ。力の重点は練習した全員のその力だけ、パートの重点はそのパートの部員だけがよく伸び、
   効いた部員だけ体力を多く使う。その週かぎりで消え、練習の指示・曲・席は変えない。 */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const math=Object.create(Math);let seed=1;math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const ctx=vm.createContext({console,assert,Math:math,reseed:()=>{seed=20261111;}});
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),pieces=[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','scores',...pieces,'band','game'])vm.runInContext(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8'),ctx,{filename:f+'.js'});
vm.runInContext(`
reseed();
let s=freshState(2026);s=assignRecruits(s,autoAssign(s));s=choosePiece(s,'ode');s.consult=null;s.episode=null;
// 同じパートが2人いて、1人は休む部を作る（2週目：行事のない、個人練習の週）
s.week=5;
for(const m of s.members){m.sta=80;for(const k of STAT_KEYS)m.stats[k]=40;}
const run=(focus,plan)=>{reseed();let x=clone(s);if(focus!==undefined)x.weekFocus=focus;return practiceWeek(x,plan);};
const by=x=>Object.fromEntries(x.members.map(m=>[m.id,m]));
const rester=s.members[0].id,plan={[rester]:'rest'};
const base=run(undefined,plan),B=by(base);

// 1. 選ばない・ありえない重点・部員のいないパートは、これまでとまったく同じ
const empty=SECTIONS.map(x=>x.id).find(id=>!s.members.some(m=>secOf(m)===id));
assert.ok(empty,'部員のいないパートがある部で確かめる');
for(const f of [null,'','xx',empty]){
  const r=run(f,plan);
  assert.equal(JSON.stringify(r.members),JSON.stringify(base.members),'重点なしと同じ：'+f);
  assert.equal(JSON.stringify(r.log),JSON.stringify(base.log));
  assert.equal(r.cohesion,base.cohesion);
}
assert.equal(focusOf({weekFocus:empty,members:s.members}),null);
assert.equal(setFocus(s,'xx').weekFocus,undefined);assert.equal(setFocus(setFocus(s,'pitch'),'').weekFocus,undefined);

// 2. 力の重点：練習した全員の、その力だけがよく伸びる。ほかの力・譜読み・まとまりは同じ。体力は効いた部員だけ多く使う
for(const k of STAT_KEYS){
  const r=run(k,plan),R=by(r);
  for(const m of s.members){
    const a=B[m.id],b=R[m.id],menu=a.last.menu;
    assert.equal(b.last.menu,menu,'練習の指示は変えない');
    if(m.id===rester){assert.deepEqual(b.stats,a.stats);assert.equal(b.sta,a.sta);assert.equal(b.last.weekFocus,undefined);continue;}
    assert.equal(b.last.focus,1);
    for(const j of STAT_KEYS){
      if(j===k)assert.ok(b.stats[j]>a.stats[j],menu+'でも'+STAT_LABEL[k]+'が伸びる');
      else assert.equal(b.stats[j],a.stats[j],'ほかの力は同じ');
    }
    // 譜読みは、力が上がったぶんごくわずかに速くなるだけ（譜読みの速さはその人の力で決まる）
    for(const i in a.fam.ode){const d=b.fam.ode[i]-a.fam.ode[i];assert.ok(d>=0&&d<=0.3,'譜読みはほぼ同じ：'+d);}
    // 体力：消費が statCost 倍（回復の6は同じ）
    const cost=MENU_BY[menu].cost*(1-SKILLS.tough.cost*skillLv(m,'tough'));
    assert.ok(Math.abs((a.sta-b.sta)-cost*(FOCUS.statCost-1))<1e-6,'体力を多く使う');
    // 伸び方：その力を伸ばす練習なら stat 倍、伸ばさない練習なら floor ぶん
    const g0=MENU_BY[menu].gain[k]||0,d0=a.stats[k]-m.stats[k],d1=b.stats[k]-m.stats[k];
    if(g0>=FOCUS.floor)assert.ok(Math.abs(d1/d0-FOCUS.stat)<0.08,'その力の練習は'+FOCUS.stat+'倍');
    else assert.ok(d1<0.72*FOCUS.floor*FOCUS.stat*1.6&&d1>d0);
  }
  assert.equal(r.cohesion,base.cohesion);
  assert.ok(r.log.some(l=>(l.t||l.text||l).includes('今週の重点：'+STAT_LABEL[k])),'日誌に残す');
  assert.equal(r.weekFocus,undefined,'その週かぎり');
}
// 表現は、基礎がないと重点を置いてもほとんど伸びない（フレーズ練習と同じ）
{ let low=clone(s);for(const m of low.members)for(const k of STAT_KEYS)m.stats[k]=12;
  reseed();const a=practiceWeek(clone(low),'tune');reseed();const b=practiceWeek({...clone(low),weekFocus:'expr'},'tune');
  for(const m of b.members){const d=m.stats.expr-by(a)[m.id].stats.expr;assert.ok(d>=0&&d<0.8,'基礎のない部の表現：'+d);}
  reseed();const c=practiceWeek({...clone(s),weekFocus:'expr'},'tune');
  assert.ok(c.members.every(m=>m.stats.expr-40>1.2),'基礎が育てば表現も伸びる');
}

// 3. パートの重点：そのパートの部員だけ、力も譜読みもよく伸びる
const sec=secOf(s.members.find(m=>m.id!==rester)),r=run(sec,plan),R=by(r);
let hit=0;
for(const m of s.members){
  const a=B[m.id],b=R[m.id],menu=a.last.menu;
  if(secOf(m)!==sec||m.id===rester){assert.deepEqual(b.stats,a.stats,'ほかのパートは同じ');assert.deepEqual(b.fam,a.fam);assert.equal(b.sta,a.sta);assert.equal(b.last.weekFocus,undefined);continue;}
  hit++;
  for(const j of Object.keys(MENU_BY[menu].gain)){const d0=a.stats[j]-m.stats[j],d1=b.stats[j]-m.stats[j];assert.ok(d0>0&&Math.abs(d1/d0-FOCUS.sec)<0.12,j+'が'+FOCUS.sec+'倍：'+d1/d0);}
  assert.ok(readMean(b,'ode')>readMean(a,'ode'),'譜読みも進む');
  const cost=MENU_BY[menu].cost*(1-SKILLS.tough.cost*skillLv(m,'tough'));
  assert.ok(Math.abs((a.sta-b.sta)-cost*(FOCUS.secCost-1))<1e-6);
}
assert.ok(hit>=1);
assert.ok(r.log.some(l=>(l.t||l.text||l).includes('今週の重点：'+SEC[sec].name)));
// そのパートが全員休みなら、何も起きず、日誌にも書かない
{ const all=Object.fromEntries(s.members.filter(m=>secOf(m)===sec).map(m=>[m.id,'rest']));
  const a=run(undefined,all),b=run(sec,all);
  assert.equal(JSON.stringify(b.members),JSON.stringify(a.members));assert.equal(JSON.stringify(b.log),JSON.stringify(a.log));
}

// 4. 重点を選ぶだけでは、練習の指示・方針・曲・席・力を変えない。次の週・テスト・予想には持ちこさない
const f=setFocus(s,'pitch');
assert.equal(JSON.stringify({...f,weekFocus:undefined}),JSON.stringify({...s,weekFocus:undefined}));
assert.equal(s.weekFocus,undefined,'元の部は変えない');
reseed();assert.equal(practiceWeek(f,'test').weekFocus,undefined);
assert.equal(setPolicy(f,'basics').weekFocus,'pitch','方針を変えても重点は残る');
// 副顧問の体力の見込みと同じ式
const m1=s.members.find(m=>m.id!==rester);
assert.ok(Math.abs(practiceCost(f,m1,'tune')/practiceCost(s,m1,'tune')-FOCUS.statCost)<1e-9);
assert.equal(practiceCost(f,m1,'rest'),MENU_BY.rest.cost,'休むぶんは変わらない');
`,ctx);
// 5. 画面：重点は1行と一覧だけ。選ぶと保存し、練習の一覧を閉じる。副顧問は同じ体力の式を使う
const ui=fs.readFileSync(path.join(root,'js/ui.js'),'utf8'),adv=fs.readFileSync(path.join(root,'js/advisor.js'),'utf8'),game=fs.readFileSync(path.join(root,'js/game.js'),'utf8');
assert.ok(/\$\{foundingYear\(S\) && S\.week < 4 \? '' : focusLine\(\)\}\s*<div class="transport">/.test(ui),'進めるボタンのすぐ上に出す（最初の年の4月は出さない）');
assert.ok(/dataset\.fset != null\)\{ haptic\('tap'\); commit\(setFocus\(S, b\.dataset\.fset\)\); closePracticePicker\(\)/.test(ui));
assert.ok(/practiceCost\(s, m, planFor\(s, m\), ev \|\| \{\}\)/.test(adv));
assert.equal((game.match(/delete s\.weekFocus/g)||[]).length,5,'週の終わり・テスト・予想・年度がわり・選び直しで消す');
console.log('今週の重点（選ばなければ同じ／力は全員のその力だけ／パートはその部員だけ／体力／基礎のない表現／その週かぎり／指示を変えない／副顧問の見込み）：確認済み');
