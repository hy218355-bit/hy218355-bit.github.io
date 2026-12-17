'use strict';
/* 利用状況の記録：送るのが決めた6つの記録と項目だけなこと、ブラウザでは何も送らないこと、名前やセーブの中身がまざらないこと、
   アプリ側の一覧・プライバシーの申告とそろっていることを確かめる。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx=vm.createContext({console,assert});
vm.runInContext(`
const posts=[],nativePost=m=>posts.push(m),stats=()=>posts.filter(p=>p.type==='stat'),last=()=>stats().at(-1);
const window={TSUKURIKATA_NATIVE:true,SuibuLanguage:{get:()=>'pt-BR'},IntersectionObserver:1};
let watched=null;class IntersectionObserver{constructor(f){this.f=f;}observe(el){watched=this;}disconnect(){if(watched===this)watched=null;}}
const listeners={},els={conduct:{hidden:true},announce:{hidden:true},gradRoll:{hidden:true},passBox:{addEventListener:(n,f)=>listeners.passBox=f}};
let offer=null;
const document={hidden:false,addEventListener:(n,f)=>listeners[n]=f,getElementById:id=>els[id]||null,querySelector:()=>offer,querySelectorAll:()=>[]};
const narrow={matches:true},U={tab:'week',fxMode:'full'};
const coachYears=s=>s.year-s.startYear+1,wkMonth=w=>4+Math.floor(w/4),winterStep=s=>[{m:11},{m:1},{m:3}][s.winter.step];
const PIECE_IDS=['galop','pomp','canon','holst'],toast=()=>{},uiIcon=()=>'',esc=String,fxCalm=()=>true;
let S={phase:'choose',year:2026,startYear:2026,week:0,members:[{name:'福田 楓'}],school:'県立みなと高校'};
`,ctx);
vm.runInContext(read('js/stats.js'),ctx,{filename:'stats.js'});
vm.runInContext(read('js/pass.js'),ctx,{filename:'pass.js'});
vm.runInContext(`
const J=x=>JSON.parse(JSON.stringify(x));
// 開いたとき：いまの場所と、送るかどうかのたずね
statStart();
assert.deepEqual(J(last()),{type:'stat',name:'app_opened',lang:'pt-BR',props:{year_no:1,month:4,phase:'choose'}});
assert.deepEqual(J(posts.at(-1)),{type:'stats'});
// 月が変わったときだけ知らせる
let n=stats().length;S.phase='week';S.week=3;statProgress();assert.equal(stats().length,n,'同じ月では送らない');
S.week=4;statProgress();statProgress();assert.equal(stats().length,n+1);assert.deepEqual(J(last().props),{year_no:1,month:5,phase:'week'});
S.phase='winter';S.winter={step:1};statProgress();assert.deepEqual(J(last().props),{year_no:1,month:1,phase:'winter'});
S={...S,phase:'choose',year:2027,week:0,winter:null};statProgress();assert.deepEqual(J(last().props),{year_no:2,month:4,phase:'choose'});
// 離れたときの画面。30分以内に戻ったら「開いた」は送らない
document.hidden=true;listeners.visibilitychange();assert.equal(last().name,'app_left');assert.equal(last().props.screen,'week');
n=stats().length;document.hidden=false;listeners.visibilitychange();assert.equal(stats().length,n);
STATS.left=Date.now()-31*60*1000;listeners.visibilitychange();assert.equal(last().name,'app_opened');
els.conduct.hidden=false;assert.equal(statScreen(),'stage');els.announce.hidden=false;assert.equal(statScreen(),'result');
els.conduct.hidden=els.announce.hidden=true;narrow.matches=false;assert.equal(statScreen(),'wide');narrow.matches=true;
// 全曲パック：持っているかが分かる前は数えない。見えたら1回だけ
offer={};n=stats().length;statPassOffer();assert.equal(watched,null);listeners.passBox({target:{open:true}});assert.equal(stats().length,n);
onPiecePass({owned:false,price:'¥480'});assert.ok(watched);
watched.f([{isIntersecting:false}]);assert.equal(stats().length,n);
watched.f([{isIntersecting:true}]);assert.deepEqual(J(last()).props.where,'choose');assert.equal(last().name,'pass_seen');
n=stats().length;statPassOffer();assert.equal(watched,null);statPassSeen('choose');assert.equal(stats().length,n);
// 買う → やめた／承認待ち → 承認。復元の結果は数えない
passBuy('holst','card');assert.equal(last().name,'pass_buy');assert.equal(last().props.where,'card');
onPiecePass({owned:false,result:'cancel'});assert.equal(last().name,'pass_result');assert.equal(last().props.result,'cancel');
n=stats().length;passRestore();onPiecePass({owned:false,result:'none'});onPiecePass({owned:false});assert.equal(stats().length,n);
passBuy(undefined,'choose');onPiecePass({owned:false,result:'pending'});assert.equal(last().props.result,'pending');
onPiecePass({owned:true});assert.deepEqual([last().props.where,last().props.result],['choose','ok']);
n=stats().length;onPiecePass({owned:true});listeners.passBox({target:{open:true}});statPassSeen('card');assert.equal(stats().length,n,'持っている人の案内は数えない');
// 設定
onStats(false);assert.equal(STATS.on,false);statSet(true);assert.deepEqual(J(posts.at(-1)),{type:'stats',on:true});
// 送った中身に日本語（名前や学校）がまざらない
assert.ok(!/[^\\x00-\\x7f]/.test(JSON.stringify(stats())),'英字と数だけ');
var sent={};for(const p of stats())sent[p.name]=[...new Set([...(sent[p.name]||[]),...Object.keys(p.props)])].sort();
// ブラウザでは何も送らない
window.TSUKURIKATA_NATIVE=false;n=posts.length;S.week=8;statStart();statProgress();statPassSeen('log');statPassOffer();stat('app_opened');assert.equal(posts.length,n);
`,ctx);
// アプリ側の一覧と同じ。ほかの記録は通らない
const swift=fs.readFileSync(path.join(root,'../tsukurikata-ios/Tsukurikata/Stats.swift'),'utf8');
const place=['year_no','month','phase'],allowed={};
for(const m of swift.matchAll(/"(\w+)": place(?:\.union\(\[([^\]]*)\]\))?,/g))allowed[m[1]]=[...place,...(m[2]||'').replace(/["\s]/g,'').split(',').filter(Boolean)].sort();
assert.deepEqual(JSON.parse(JSON.stringify(ctx.sent)),allowed,'ページが送るものと、アプリが通すものが同じ');
// セルフテストでは送らない・画面の行はアプリの中だけ・位置の推定を止めている・追跡なしの申告
const vc=fs.readFileSync(path.join(root,'../tsukurikata-ios/Tsukurikata/GameViewController.swift'),'utf8');
assert.ok(/case "stat":\s*\n\s*guard !selfTest/.test(vc));
const html=read('index.html');assert.equal(html.split('data-stats-pref hidden').length-1,2);
assert.ok(html.indexOf('js/stats.js')<html.indexOf('js/pass.js')&&html.indexOf('js/pass.js')<html.indexOf('js/ui.js'));
assert.ok(swift.includes('"$geoip_disable": true')&&swift.includes('"$process_person_profile": false'));
const privacy=fs.readFileSync(path.join(root,'../tsukurikata-ios/Tsukurikata/PrivacyInfo.xcprivacy'),'utf8');
assert.ok(/NSPrivacyTracking<\/key>\s*<false\/>/.test(privacy));
assert.ok(privacy.includes('NSPrivacyCollectedDataTypeProductInteraction')&&privacy.includes('NSPrivacyCollectedDataTypePurchaseHistory'));
assert.ok(!/<key>NSPrivacyCollectedDataType(Linked|Tracking)<\/key>\s*<true\/>/.test(privacy));
// 案内の原稿が「解析を使わない」のままになっていない
const legal=read('legal/documents.json');assert.ok(legal.includes('PostHog')&&!legal.includes('アクセス解析・トラッキング用SDKも使いません'));
console.log('利用状況の記録 OK');
