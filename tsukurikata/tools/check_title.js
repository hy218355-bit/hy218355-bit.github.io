'use strict';
/* タイトル画面（title.js）：出すとき・出さないとき、並ぶ部員、文字、場面を待たせて押したら始めること。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html'),ui=read('js/ui.js');
const log=[],cls=()=>({set:new Set(),toggle(c,on){on?this.set.add(c):this.set.delete(c)},add(c){this.set.add(c)},remove(c){this.set.delete(c)},contains(c){return this.set.has(c)}});
const heard={},el=()=>({innerHTML:'',open:false,classList:cls(),showModal(){this.open=true;log.push('open');},close(){this.open=false;log.push('close');heard.close?.();},addEventListener:(t,f)=>heard[t]=f,focus(){},querySelector:()=>({}),insertAdjacentHTML(){}});
const E={'#titleScreen':el(),'#titleName':el()},timers=[],docs={};let picker=null;
const ctx=vm.createContext({window:{},innerWidth:375,U:{fxMode:'full'},S:{members:[],career:[]},FX:{hold:true,on:false,q:['春']},TITLE_LOG:log,
 document:{querySelector:q=>E[q],getElementById:id=>id==='langPicker'?picker:null,addEventListener:(t,f)=>docs[t]=f},$:q=>E[q],esc:s=>String(s).replace(/</g,'&lt;'),
 uiIcon:n=>`<svg data-i="${n}"></svg>`,memberBody:m=>`<span class="member-body" data-body="${m.id}"></span>`,schoolName:()=>'県立みなと高校',coachYears:()=>3,nowWhen:()=>'5月 第2週',NEWS:[{v:'1.3.1'}],
 fxCalm:()=>false,fxSky:()=>log.push('dust'),fxNext(){ctx.FX.on=true;ctx.FX.q.shift();log.push('scene');},hideTip(){},haptic(){},sfx:n=>log.push('sfx:'+n),scrollTo(){},cancelAnimationFrame(){},setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout(){},Math});
vm.runInContext(read('js/title.js')+';Object.assign(this,{TITLE,titleWanted,titleStarted,titleCrew,renderTitle,openTitle,leaveTitle,initTitle})',ctx);
// 出すとき：ふつうに開いたとき。撮影用の起動引数や、途中からの描き直しでは出さない
assert.equal(ctx.titleWanted(null),true);assert.equal(ctx.titleWanted({S:{}}),false);ctx.window.TSUKURIKATA_LAUNCH={tab:'play'};assert.equal(ctx.titleWanted(null),false);ctx.window.TSUKURIKATA_LAUNCH={tab:''};assert.equal(ctx.titleWanted(null),true);
// 並ぶ部員：席のある子だけ、重ならず、前の列は後ろより1人多く、前に上級生。横は 0〜1 の中
const mem=(n,seat=1)=>Array.from({length:n},(_,i)=>({id:'m'+i,grade:1+i%3,seat:seat&&i%7!==6?'s'+i:null}));
for(let n=0;n<=39;n++)for(const max of [5,9])for(let k=0;k<20;k++){ctx.S.members=mem(n);const seated=ctx.S.members.filter(m=>m.seat).length,{front,list}=ctx.titleCrew(max);
 assert.ok(list.length<=max&&list.length<=seated);if(seated)assert.ok(list.length>=1);if(seated>=max)assert.equal(list.length,max);assert.equal(new Set(list.map(c=>c.m.id)).size,list.length);assert.ok(list.every(c=>c.m.seat));
 const f=list.filter(c=>!c.back),b=list.filter(c=>c.back);assert.equal(f.length,front);if(b.length){assert.equal(b.length,front-1);assert.ok(Math.min(...f.map(c=>c.m.grade))>=Math.max(...b.map(c=>c.m.grade)));}
 assert.ok(list.every(c=>c.x>0&&c.x<1)&&new Set(list.map(c=>c.x)).size===list.length);}
// 始めたばかり：だれもいない音楽室に「はじめる」。続きがあれば、学校・年・いまの週
ctx.initTitle();ctx.S.members=[];ctx.renderTitle();assert.ok(E['#titleScreen'].innerHTML.includes('はじめる')&&!E['#titleScreen'].innerHTML.includes('title-where')&&E['#titleScreen'].classList.contains('empty'));
ctx.S.members=mem(20);ctx.renderTitle();const h=E['#titleScreen'].innerHTML;for(const t of ['つづきから','県立みなと高校','顧問3年目','5月 第2週','アップデート情報','1.3.1','data-news-open','<span>吹奏楽部の</span><span>つくりかた</span>'])assert.ok(h.includes(t),t);assert.ok(!E['#titleScreen'].classList.contains('empty'));
// ほかの言語は、その言語の題名。言語を選ぶ画面があるときは、選び終えてから出す
ctx.window.SuibuLanguage={text:()=>'School Band Story'};ctx.renderTitle();assert.ok(E['#titleScreen'].innerHTML.includes('>School Band Story</h2>'));delete ctx.window.SuibuLanguage;
picker={};ctx.openTitle();assert.equal(E['#titleScreen'].open,false);picker=null;docs.languagepicked();assert.equal(E['#titleScreen'].open,true);assert.ok(log.includes('dust'));
// 開いている間は場面を待たせ、押したら、消える前に始める。続けて押しても1回だけ
assert.equal(ctx.FX.hold,true);log.length=0;ctx.leaveTitle();ctx.leaveTitle();assert.deepEqual(log,['sfx:mile','scene']);assert.equal(ctx.FX.hold,false);timers.at(-1)();assert.deepEqual(log,['sfx:mile','scene','close']);assert.equal(E['#titleScreen'].innerHTML,'');assert.equal(ctx.TITLE.leaving,0);
// 演出「短く」「なし」では、光の粒も消える動きもなし
for(const m of ['short','off']){ctx.U.fxMode=m;Object.assign(ctx.FX,{hold:true,on:false,q:[]});log.length=0;ctx.openTitle();ctx.leaveTitle();assert.deepEqual(log,['open','sfx:mile','close'],m);assert.equal(ctx.FX.hold,false);}
// Escapeでは消えない（中のほかの窓の取り消しは止めない）
let stop=0;heard.cancel({target:E['#titleScreen'],preventDefault:()=>stop++});heard.cancel({target:{},preventDefault:()=>stop++});assert.equal(stop,1);
// 起動の順：場面を待たせてから描き、タイトルを出してから、隠していた画面を見せる
const at=s=>{const i=ui.indexOf(s);assert.ok(i>0,s);return i;};assert.ok(at('titleWanted(data)')<at('if(title) openTitle();')&&at('if(title) openTitle();')<at("classList.remove('boot')"));
assert.ok(/<html[^>]*class="boot"/.test(html)&&html.includes('html.boot :is(.app,.tabbar,.mini){visibility:hidden}'));assert.ok(html.indexOf('js/news.js')<html.indexOf('js/title.js')&&html.indexOf('js/title.js')<html.indexOf('js/ui.js'));
assert.ok(fs.existsSync(path.join(root,'img/music-room.webp')));
console.log('タイトル画面：出すとき／並ぶ部員（0〜39人）／文字と言語／場面の順／演出の設定／起動の順：確認済み');
