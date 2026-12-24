'use strict';
/* 選曲の一覧（js/piece-list.js）と曲ごとの記録（game.js の pieceRecords）：全曲に年・時代・種類があること、どの並べ方でも1曲も落ちず重ならないこと、
   反対の順、鍵・全曲パックの案内の位置、これまでの記録と今年の目標を確かめる。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html');
const files=['util','instruments','venues','scores',...[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]),'band','game'];
const store={},ctx=vm.createContext({console,assert,Math,localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},document:{addEventListener(){},querySelectorAll:()=>[]}});
for(const f of files)vm.runInContext(read(`js/${f}.js`),ctx,{filename:f});
const ui=read('js/ui.js');
vm.runInContext(`
const U={},PASS={owned:false},FREE=['galop','pomp','canon'],pieceLocked=id=>!PASS.owned&&!FREE.includes(id),passOfferCard=()=>'<i data-pass-offer></i>';
const uiIcon=n=>'<i class="'+n+'"></i>',AWARD_NM={gold:'金賞',silver:'銀賞',bronze:'銅賞'},tipAttr=()=>'',difficultyBadge=()=>'',$=()=>null;
let S=freshState(2026);S.members=[];
const pieceFit=()=>({aida:'リズム'}),disarmPiece=()=>{},renderGuide=()=>{};
`,ctx);
vm.runInContext(ui.slice(ui.indexOf('function pieceBody('),ui.indexOf('const listenBtns = id =>')),ctx);
vm.runInContext(read('js/piece-list.js'),ctx,{filename:'piece-list.js'});
vm.runInContext(`
// 年・時代・種類。年は作曲者の行に書いた年と同じ
const range={baroque:[1600,1760],classic:[1760,1825],romantic:[1825,1900],modern:[1885,1950]};
for(const id of PIECE_IDS){const p=PIECES[id];
 assert.ok(PIECE_ERAS[p.era],id+' 時代');assert.ok(PIECE_KINDS[p.kind],id+' 種類');assert.equal(p.year,+p.composer.match(/\\d{4}/)[0],id+' 年');
 assert.ok(p.year>=range[p.era][0]&&p.year<range[p.era][1],id+' 年と時代');}
for(const e in PIECE_ERAS)assert.ok(PIECE_IDS.filter(id=>PIECES[id].era===e).length>=2,e);
for(const k in PIECE_KINDS)assert.ok(PIECE_IDS.filter(id=>PIECES[id].kind===k).length>=2,k);
// どの並べ方でも、全曲が1回ずつ
const rec={galop:{years:1,best:{level:'pref',award:'gold',avg:75,rep:false,y:2026}},ode:{years:1,best:null}},all=PIECE_IDS.slice().sort().join();
for(const mode in PIECE_SORTS)for(const back of [false,true])for(const locked of [()=>false,pieceLocked]){
 const g=pieceGroups(mode,back,{fit:{aida:1},rec,locked}),ids=g.flatMap(x=>x.ids);
 assert.equal(ids.slice().sort().join(),all,mode);assert.ok(g.every(x=>x.ids.length));}
const flat=(m,b,o={})=>pieceGroups(m,b,{rec,...o}).flatMap(x=>x.ids),up=(ids,f)=>ids.every((id,i)=>!i||f(ids[i-1])<=f(id));
assert.ok(up(flat('level'),pieceDifficulty));assert.ok(up(flat('level',true).reverse(),pieceDifficulty));
assert.equal(flat('era')[0],'canon');for(const g of pieceGroups('era',false))assert.ok(up(g.ids,id=>PIECES[id].year));
assert.equal(flat('era',true).join(),flat('era').reverse().join(),'反対の順は、ちょうど逆');
assert.equal(flat('kind',true).join(),flat('kind').join(),'種類に反対の順はない');
assert.deepEqual(flat('fresh').slice(-2),['galop','ode'],'吹いた曲はあと、賞のよい順');
assert.equal(flat('fit',false,{fit:{aida:1}})[0],'aida','得意に合う曲が先');
assert.deepEqual(pieceGroups('fit',false,{locked:pieceLocked}).map(g=>g.key),['free','pass'],'鍵のない曲が先');
// 画面：最初の1曲だけ開く。案内は1枚で、おすすめ順では無料の曲のあと
const count=(s,t)=>s.split(t).length-1;
let h=pieceListHtml();assert.equal(count(h,'data-piece-open='),PIECE_IDS.length);assert.equal(count(h,'aria-expanded="true"'),1);assert.equal(U.pieceOpen,'galop');
assert.ok(h.indexOf('data-pass-offer')>h.indexOf('data-piece-open="canon"')&&h.indexOf('data-pass-offer')<h.indexOf('data-piece-open="aida"'));
assert.equal(count(h,'data-act="choose"'),3);assert.equal(count(h,'data-act="passopen"'),PIECE_IDS.length-3);assert.equal(count(h,'data-mini'),PIECE_IDS.length,'開かなくても聴ける');
assert.ok(!h.includes('まだの曲'),'何も吹いていない部には出さない');
for(const m of ['level','era','kind']){sortPieces(m);h=pieceListHtml();assert.equal(count(h,'data-pass-offer'),1,m);assert.equal(count(h,'aria-pressed="true"'),1);}
sortPieces('level');assert.equal(pieceSort.back,false);sortPieces('level');assert.equal(pieceSort.back,true);sortPieces('fit');assert.equal(pieceSort.back,false);
PASS.owned=true;assert.equal(count(pieceListHtml(),'data-pass-offer'),0);
// 曲ごとの記録：これまでの年・課題曲・前の学校・今年
const title=id=>PIECES[id].title;
S={...S,year:2029,startYear:2027,phase:'choose',season:[],career:[{school:'A',years:1,from:2026,pieces:{pomp:{years:2,best:{level:'block',award:'silver',avg:70,rep:false,y:2026}}}},{school:'B',years:1,from:2025}],
 history:[{year:2027,piece:title('galop'),results:[{level:'pref',award:'silver',avg:60}]},{year:2028,piece:title('galop'),set:title('hero'),results:[{level:'pref',award:'gold',rep:true,avg:80},{level:'block',award:'bronze',avg:65}]}]};
let r=pieceRecords(S);
assert.deepEqual(Object.keys(r).sort(),['galop','hero','pomp']);assert.equal(r.galop.years,2);assert.deepEqual([r.galop.best.level,r.galop.best.award,r.galop.best.y],['block','bronze',2028]);
assert.equal(r.hero.years,1);assert.equal(r.pomp.best.y,2026);
assert.equal(Object.keys(pieceRecords({...S,season:[{level:'pref',award:'gold',avg:78}],contestPiece:'ode',setPiece:'hero'})).length,4,'今年の曲も数える');
assert.equal(Object.keys(pieceRecords(freshState(2026))).length,0);
// 異動しても記録は続く
const next=transferState({...S,ach:{}});assert.deepEqual(Object.keys(pieceRecords(next)).sort(),['galop','hero','pomp']);assert.equal(pieceRecords(next).galop.years,2);
assert.ok(yearSoFar(S).includes('3／27'));assert.equal(yearSoFar(freshState(2026)),'','1年目には出さない');
// 今年の目標は、これまでのいちばんよい結果の1つ先
const goal=results=>yearGoal({...S,season:[],history:[{year:2028,piece:title('galop'),results}]}),A=divisionFor(S)==='A';
assert.equal(goal([]),'県大会で金賞');assert.equal(goal([{level:'pref',award:'silver',avg:60}]),'県大会で金賞');
assert.equal(goal([{level:'pref',award:'gold',avg:78}]),A?'県の代表':'部員15人でA部門へ');assert.equal(goal([{level:'pref',award:'gold',rep:true,avg:80}]),'支部大会で金賞');
assert.equal(goal([{level:'block',award:'gold',rep:true,avg:84}]),'全国大会へ');assert.equal(goal([{level:'national',award:'silver',avg:84}]),'全国大会で金賞');assert.equal(goal([{level:'national',award:'gold',avg:90}]),'まだ吹いていない曲で金賞');
`,ctx);
console.log('選曲の一覧（並べ方5通り・鍵・案内）／曲ごとの記録／今年の目標：OK');
