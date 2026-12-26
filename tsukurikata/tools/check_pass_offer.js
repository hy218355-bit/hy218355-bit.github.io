'use strict';
/* 全曲パックの案内：選曲の案内カードの中身、鍵のついた曲を聴いたときに開く案内、買えたあとにその曲へ戻ること。
   買う案内を選曲のとき以外に出さないこと、買っても曲を勝手に決めないことも確かめる。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx=vm.createContext({console,assert});
vm.runInContext(`
const PIECE_IDS=['canon','aida','flowers','carmen','hero','galop','hungarian','holst','ode','largo','menuet','pomp','seirei','spring','swan','tell','valkyrie'];
const posts=[],toasts=[],log=[];
const nativePost=m=>posts.push(m),toast=t=>toasts.push(t),uiIcon=n=>'<i data-icon="'+n+'"></i>',esc=s=>String(s);
const fxCalm=()=>true,U={fxMode:'full'},S={phase:'log'};
const window={TSUKURIKATA_NATIVE:true};
const STATS={buy:''},statPassSeen=()=>{},statPassBuy=w=>{STATS.buy=w;},statPassResult=()=>{};
// 曲のカード1枚ぶんの、最小限の画面
const button={cls:new Set(),classList:{add:c=>button.cls.add(c)},focus:()=>log.push('focus')};
const card={panel:null,scrollIntoView:o=>log.push('scroll:'+o.block+':'+o.behavior),
 querySelector:s=>s==='[data-pass-panel]'?card.panel:s==='[data-act="choose"]'?button:s==='[data-act="passopen"]'?{setAttribute(){}}:null,
 appendChild:el=>{card.panel=el;}};
const document={addEventListener(){},getElementById:()=>null,createElement:()=>({dataset:{},remove(){card.panel=null;}}),
 querySelector:s=>s==='[data-piece-card="holst"]'?card:null,
 querySelectorAll:s=>s==='[data-pass-panel]'&&card.panel?[card.panel]:[]};
`,ctx);
vm.runInContext(read('js/pass.js'),ctx,{filename:'pass.js'});
vm.runInContext(`
// 無料は3曲。ほかは鍵つき
assert.deepEqual(PIECE_IDS.filter(id=>!pieceLocked(id)).sort(),['canon','galop','pomp']);
// 案内カード：増える曲の数・これから足す曲・1回だけ、と買う・復元のボタン。値段が分かれば値段つき
let card1=passOfferCard();
for(const t of ['data-pass-offer','全曲パック','あと14曲','これから足す曲も','買うのは1回だけ','data-pass="buy"','data-pass="restore"','>買う<'])assert.ok(card1.includes(t),t);
PASS.price='¥480';assert.ok(passOfferCard().includes('¥480で買う'));
// ブラウザ版は買えないので、App Storeへの案内だけ
window.TSUKURIKATA_NATIVE=false;
assert.ok(passOfferCard().includes(STORE_URL));assert.ok(!passOfferCard().includes('data-pass="buy"'));assert.ok(passPanel().includes('App Storeのアプリで買えます'));
window.TSUKURIKATA_NATIVE=true;

// 聴きはじめたときの案内：開いていなければ開き、開いていれば閉じない
passOpen('holst');assert.ok(card.panel,'案内が開く');
const first=card.panel;passOpen('holst');assert.equal(card.panel,first,'もう一度聴いても閉じない');
passToggle('holst');assert.equal(card.panel,null,'鍵のボタンでは閉じられる');

// カードの中から買う：どの曲から買おうとしたかを覚える。やめたら忘れる
passBuy('holst');assert.equal(PASS.from,'holst');assert.equal(PASS.busy,true);assert.deepEqual(posts.at(-1),{type:'pass',act:'buy'});
onPiecePass({owned:false,price:'¥480',result:'cancel'});assert.equal(PASS.from,null);assert.equal(PASS.busy,false);assert.equal(log.length,0);
// 承認待ちのあいだは覚えたまま。あとで承認されたら、その曲へ戻して「決める」を示す（曲は決めない）
passBuy('holst');onPiecePass({owned:false,result:'pending'});assert.equal(PASS.from,'holst');assert.ok(PASS.note.includes('承認'));
onPiecePass({owned:true});
assert.deepEqual(log,['scroll:center:auto','focus']);assert.ok(button.cls.has('guide'));assert.equal(PASS.from,null);
assert.equal(posts.filter(p=>p.type!=='pass').length,0,'アプリへ送るのは全曲パックの知らせだけ');
// 持っている人には、案内カードも鍵も出さない
assert.equal(passOfferCard(),'');assert.ok(PIECE_IDS.every(id=>!pieceLocked(id)));
// 案内カードから買ったとき（曲のカードの外）は、どこへも動かさない
PASS.owned=false;log.length=0;passBuy();onPiecePass({owned:true,result:'ok'});assert.equal(log.length,0);assert.deepEqual(toasts.at(-1),'すべての曲を選べるようになりました');
`,ctx);
// 画面側：案内カードは選曲の、鍵のついた曲の前だけ。聴きはじめに開くのも選曲のときだけ
const ui=read('js/ui.js');
assert.equal(ui.split('passOfferCard(').length-1,0,'案内カードを置くのは選曲の一覧だけ');
const list=read('js/piece-list.js'),listHtml=list.slice(list.indexOf('function pieceListHtml'),list.indexOf('function renderPieceList'));
assert.equal(list.split('passOfferCard(').length-1,2);assert.equal(listHtml.split('offered = true, passOfferCard()').length-1,2,'一覧の中に1枚だけ');
assert.ok(ui.includes("if(starting && S.phase === 'choose' && pieceLocked(b.dataset.pid)) passOpen(b.dataset.pid);"));
assert.equal(ui.split('passOpen(').length-1,1);
// 16言語に訳がある
const en=read('js/i18n-en.js');
for(const t of ['あと{0}曲','これから足す曲も','買うのは1回だけ'])assert.ok(en.includes(JSON.stringify(t)),t);
console.log('全曲パックの案内：OK');
