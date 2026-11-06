// できごと・相談・行事で変わったところ：日誌の文はこれまでどおり、画面には上下と人を渡す
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const ctx=vm.createContext({console,Math,JSON,Object,Array,Set,Map,WeakMap,Float32Array,Number,String,Error,Infinity,NaN,setTimeout,assert});
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const pieces=[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js(?:\?[^ "]*)?"/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','scores',...pieces,'band','game'])
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),ctx,{filename:f+'.js'});
vm.runInContext(`
let s=freshState(2026);s.members=fullBand({pitch:50,rhythm:50,tone:50,expr:50});s.pieceId='galop';s.phase='week';s.week=6;
for(const m of s.members){m.sta=90;m.mental=40;m.fam={galop:[50,50,50]};m.bent={};m.sp={};m.trait='steady';}
const before=effectSnap(s),[a,b]=s.members;
a.stats.pitch+=1.5;a.mental+=6;a.bent.tone=.1;b.stats.expr-=.5;b.sta-=20;s.morale+=4;
assert.deepEqual(effectList(before,s),['部のやる気+4',a.name+' 音程+1.5 本番の強さ+6 音色の伸び+10%',b.name+' 表現−0.5 体力−20']);
let d=effectDetail(before,s);assert.deepEqual(d.club.map(x=>[x.k,x.b>x.a]),[['morale',true]]);
assert.deepEqual(d.people.map(p=>p.id),[a.id,b.id]);assert.equal(d.people[1].items[0].b<d.people[1].items[0].a,true);assert.equal(d.more,0);
for(const m of s.members.slice(2,8))m.stats.tone+=1;
d=effectDetail(before,s);assert.equal(d.people.length,5);assert.equal(d.more,3);assert.equal(effectList(before,s).at(-1),'ほか3人も');
const none=effectSnap(s),q=effectDetail(none,s);assert.equal(q.club.length+q.people.length,0);assert.deepEqual(effectList(none,s),[]);
`,ctx);
console.log('日誌の文の形／上下と人の受け渡し／5人までとほかの人数／変化なし：確認済み');
