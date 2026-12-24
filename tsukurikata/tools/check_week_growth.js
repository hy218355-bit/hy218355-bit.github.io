'use strict';
/* 1週間を進めた直後の「育ったところ」：実際に伸びた分だけを、ランクの中の位置で見せること。計算・保存に触らず、次の演出は閉じるまで待つこと。 */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html'),ui=read('js/ui.js'),fx=read('js/fx.js');
const cut=(t,a,b)=>{const i=t.indexOf(a),j=t.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return t.slice(i,j);};
const on={},button={focus(){this.at=true;}},body={},sheet={id:'weekGrowth',open:false,innerHTML:'',showModal(){this.open=true;},close(){this.open=false;on.close({target:this});},querySelector:q=>q==='[data-gw]'?button:body,querySelectorAll:()=>[]};
const math=Object.create(Math);let seed=20261224;math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
let now=0;const ctx=vm.createContext({innerHeight:812,console,assert,Math:math,performance:{now:()=>now},setTimeout:f=>f(),document:{addEventListener:(k,f)=>{on[k]=f;},querySelector:q=>q==='#weekGrowth'?sheet:null}});
const pieces=[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','scores',...pieces,'band','game'])vm.runInContext(read('js/'+f+'.js'),ctx,{filename:f});
vm.runInContext(cut(ui,'const RANKS =','// up：')+`
var S,U={fxMode:'full',sfx:false},narrow={matches:true},played=[],toasts=[];
const rankBadge=v=>'['+rankOf(v)+']',memberFace=m=>'<face '+m.id+'>',hideTip=()=>{},fxCalm=()=>true,sfx=k=>played.push(k),fxNext=()=>{FX.on=true;FX.q.shift();};
var FX={q:[],on:false,hold:false};
`+cut(ui,'function weekSnap(s){','// 一度だけ、棒を'),ctx);
vm.runInContext(read('js/week-growth.js'),ctx,{filename:'week-growth.js'});
vm.runInContext(`
// ランクの中の位置：境目で0、次の境目の手前で1に近い
for(const [v,p] of [[0,0],[10,.5],[19.99,.9995],[20,0],[30,.5],[40,0],[45,.5],[89.9,.99],[90,0],[95,.5],[100,1]])assert.ok(Math.abs(rankPlace(v)-p)<.011,v);
assert.equal(growLevel('pitch',0),0);assert.equal(growLevel('pitch',-3),0);assert.equal(growLevel('pitch',1),1);assert.equal(growLevel('pitch',3),2);assert.equal(growLevel('pitch',6),3);assert.equal(growLevel('read',3),1);assert.equal(growLevel('read',13),3);
let s=freshState(2026);s=choosePiece(assignRecruits(s,autoAssign(s)),'galop');
for(let w=0;w<14;w++){
  const b=weekSnap(s),before=JSON.stringify(b),n=practiceWeek({...s,episode:null,consult:null,outing:null});S=n;const kept=JSON.stringify(n),g=weekGrowth(b,n);
  assert.equal(JSON.stringify(n),kept);assert.equal(JSON.stringify(b),before);
  if(g){
    assert.equal(g.rows.length,6);
    // 見せる伸びは、本当の伸びと同じ。伸びていない力に印を付けない
    for(const x of g.people){assert.equal(x.a,b.stats[x.m.id][x.k]);assert.equal(x.v,x.m.stats[x.k]);assert.ok(x.v>x.a&&x.n>0);assert.equal(x.up,rankOf(x.a)!==rankOf(x.v));}
    for(const x of g.rows)assert.equal(x.n>0,x.v-x.a>.05);
    // ランクが上がった子が先
    const ups=g.people.map(x=>x.up);assert.deepEqual([...ups],[...ups].sort((a,b)=>b-a));
    const h=weekGrowthHtml(g,1);assert.equal((h.match(/class="gw-person/g)||[]).length,Math.min(6,g.people.length));
    assert.equal(h.includes('ほか'),g.people.length>6);assert.doesNotMatch(h.replace(/style="[^"]*"|data-was="[^"]*"/g,''),/[+＋]\\d|\\d点|％|%/,'数字は出さない');
    for(const m of h.matchAll(/left:([\\d.]+)%;width:([\\d.]+)%/g))assert.ok(+m[1]>=0&&+m[1]+ +m[2]<=100.2,m[0]);
  }
  s=n;
}
// 何も伸びていなければ出さない。演出「なし」でも出さず、待たせた知らせはすぐ出す
S=s;const still=weekSnap(s);assert.equal(weekGrowth(still,s),null);assert.equal(openWeekGrowth(still,1,()=>toasts.push('a')),false);assert.equal(toasts.length,1);
`,ctx);
const run=c=>vm.runInContext(c,ctx);
run(`var b=weekSnap(s);S=practiceWeek({...s,episode:null,consult:null,outing:null});for(const m of S.members)m.stats.pitch=Math.min(100,m.stats.pitch+4);`);
run(`U.fxMode='off';toasts.length=0;`);assert.equal(run(`openWeekGrowth(b,1,()=>toasts.push('b'))`),false);assert.equal(run('toasts.length'),1);run(`U.fxMode='short'`);
// 開いている間、月の扉やカットインは待つ。閉じたら始まり、知らせもそのあと
now=1000;assert.equal(run(`openWeekGrowth(b,3,()=>toasts.push('c'))`),true);assert.ok(sheet.open&&button.at);assert.match(sheet.innerHTML,/この3週の練習の成果/);assert.equal(run('FX.hold'),true);run('FX.q.push(1,2)');assert.equal(run('toasts.length'),1);
const click=()=>on.click({target:{closest:q=>q==='[data-gw]'?{}:null}});
now=1200;click();assert.ok(sheet.open,'続けて押した指では閉じない');now=1600;click();assert.ok(!sheet.open);assert.equal(run('FX.hold'),false);assert.equal(run('FX.on'),true);assert.equal(run('toasts.length'),2);
// Escape で閉じても同じ
run('FX.on=false');now=3000;run(`openWeekGrowth(b,1,()=>toasts.push('d'))`);assert.match(sheet.innerHTML,/今週の練習の成果/);sheet.close();assert.equal(run('FX.hold'),false);assert.equal(run('toasts.length'),3);
// つなぎ：進めるボタンの両方から開き、演出は hold を見て待つ。開いた週は、今週の画面の成果をたたむ
assert.equal((ui.match(/U\.weekRes\.seen = openWeekGrowth\(b0/g)||[]).length,3);assert.match(fx,/if\(!FX\.on && !FX\.hold\) fxNext\(\)/);assert.match(ui,/r\.seen \? `<details class="weekres">/);assert.match(html,/<dialog class="week-growth" id="weekGrowth"/);
console.log('1週間のあとの育ったところ：本当の伸びと同じ／ランクの中の位置／伸びなければ出さない／演出は閉じるまで待つ／数字なし：確認済み');
