'use strict';
/* アプリを離れて戻ったときの音：古いしくみを閉じて新しく作り、続きの所から鳴らすこと。
   止めていたときは鳴らさず、指揮は数え始めから。アプリ側は「閉じる → 準備 → 作る」の順を守ること。 */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html');
// 音を出さない AudioContext。予約の時刻が負なら失敗にする（本物も例外を投げる）
let made=0;const log=[];
class Param{constructor(){this.value=0;}}
for(const k of ['setValueAtTime','linearRampToValueAtTime','setTargetAtTime','exponentialRampToValueAtTime'])Param.prototype[k]=function(v,t){assert.ok(Number.isFinite(t)&&t>=0,k+' に負の時刻 '+t);};
Param.prototype.cancelScheduledValues=function(){};
const node=ac=>new Proxy({},{get:(o,k)=>k in o?o[k]:k==='connect'||k==='disconnect'?()=>{assert.notEqual(ac.state,'closed','閉じたしくみに触った');}:k==='start'?(t=0)=>{assert.ok(t>=0,'負の時刻から鳴らした '+t);log.push({ac:ac.id,t});}:k==='stop'||k==='setPeriodicWave'?()=>{}:k==='onended'?null:(o[k]=new Param())});
class AC{constructor(){this.id=++made;this.state='suspended';this.currentTime=0;this.sampleRate=48000;this.destination={};}
  resume(){assert.notEqual(this.state,'closed');this.state='running';return Promise.resolve();}close(){this.state='closed';return Promise.resolve();}
  createBuffer(c,n,sr){const d=Array.from({length:c},()=>new Float32Array(n));return{sampleRate:sr,length:n,duration:n/sr,numberOfChannels:c,getChannelData:i=>d[i],copyToChannel(){}};}createPeriodicWave(){return{};}}
for(const k of ['Gain','BiquadFilter','Delay','StereoPanner','Convolver','DynamicsCompressor','BufferSource','Oscillator','ConstantSource','WaveShaper'])AC.prototype['create'+k]=function(){return node(this);};
const on={},doc={hidden:false,addEventListener:(k,f)=>{(on[k]||=[]).push(f);},querySelector:()=>null};
let timers=[];const ctx=vm.createContext({console,assert,Math,JSON,Promise,performance:{now:()=>0},document:doc,navigator:{},AC,log,setInterval:()=>1,clearInterval(){},setTimeout:(f,ms)=>{timers.push({f,ms});return timers.length;},clearTimeout(){},cancelAnimationFrame(){},requestAnimationFrame:()=>1,fetch(){}});
ctx.window=ctx;ctx.AudioContext=AC;ctx.TSUKURIKATA_NATIVE=true;ctx.nativePost=()=>{};
const pieces=[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','samples','scores',...pieces,'band','game','engine'])vm.runInContext(read('js/'+f+'.js'),ctx,{filename:f+'.js'});
vm.runInContext(`
var calls=[],CD={phase:'idle',stage:null},TG={snd:null},U={playing:false};
var hiddenTune={hidden:false},label={};const $=q=>q==='#tuneGame'?hiddenTune:label;
var openConduct=s=>calls.push(['conduct',s]),tgSound=x=>calls.push(['tune',x]),stopPlay=()=>{calls.push(['stop']);U.playing=false;E.stop();},followPlayback=()=>calls.push(['follow']);
var EE=typeof E==='undefined'?null:E;
`,ctx);
if(vm.runInContext('EE===null',ctx))vm.runInContext('var E=new Engine();',ctx);
vm.runInContext(read('js/audio-return.js'),ctx,{filename:'audio-return.js'});
const run=c=>vm.runInContext(c,ctx),J=c=>JSON.parse(run(`JSON.stringify(${c})`));
// 全曲：途中で離れて戻ると、新しいしくみで、同じ所から。すでに鳴った音は鳴らし直さない
for(const pid of J('PIECE_IDS')){
  run(`var perf=perform({members:fullBand({pitch:80,rhythm:80,tone:80,expr:80}),pieceId:'${pid}',cohesion:80,fam:90,venue:'hall'});E.unlock();E.play(perf,null,{});U.playing=true;`);
  const old=run('E.ac'),at=Math.min(20,run('perf.total')*.6);old.currentTime+=.25+at;
  assert.ok(Math.abs(run('E.elapsed()')-at)<1e-6);
  run('audioLeave()');assert.equal(old.state,'closed');assert.equal(run('E.ac'),null);assert.equal(run('U.playing'),true,'離れている間も、聴いている途中のまま');
  const n=log.length;run('audioBack()');const now=run('E.ac');
  assert.notEqual(now,old);assert.equal(now.state,'running');assert.ok(Math.abs(run('E.elapsed()')-at)<.3,pid+' の続きの所がずれた');
  assert.ok(log.length>n,pid+' 続きが鳴らない');assert.ok(log.slice(n).every(x=>x.ac===now.id));
  assert.ok(run(`E.pb.queues.every(q=>q.i>=q.list.length||E.pb.T0+E.pb.warp(q.list[q.i]).t>=0)`));
  run('U.playing=false;E.stop()');
}
// 指揮した録音も、拍の進み方ごと続きから
run(`var ev=[{b:0,t:0,P:.5,jolt:0}],perf=perform({members:fullBand({pitch:80,rhythm:80,tone:80,expr:80}),pieceId:'galop',cohesion:80,fam:90,venue:'hall'});ev[0].b=perf.from;
  var saved={ev,taps:[],step:1,lv:[[1,1.1],[5,.9],[20,1]]};E.unlock();E.play(perf,null,{clock:BeatClock.fromSaved(ev,E.ac.currentTime+.3),lv:saved.lv,saved});U.playing=true;E.ac.currentTime+=.3+12;`);
const beat=run('E.pb.clock.beatAt(E.ac.currentTime)');run('audioLeave();audioBack()');
assert.ok(Math.abs(run('E.pb.clock.beatAt(E.ac.currentTime)')-beat)<1);assert.equal(run('E.pb.conducted'),true);run('U.playing=false;E.stop()');
// 鳴らしていなければ、戻っても鳴らさない。次に鳴らすとき、新しいしくみができる
run('calls.length=0;audioLeave()');assert.equal(run('E.ac'),null);run('audioBack()');assert.equal(run('E.ac'),null);assert.deepEqual(J('calls'),[]);
run('E.unlock()');assert.equal(run('E.ac.state'),'running');
// 離れている間に止めたら、続きは鳴らさない。鳴らさないほうがよいとき（電話のあとなど）は、止めた状態へ
run('E.play(perf,null,{});U.playing=true;audioLeave();U.playing=false;calls.length=0;audioBack()');assert.deepEqual(J('calls'),[]);
run('E.unlock();E.play(perf,null,{});U.playing=true;audioLeave();calls.length=0;audioBack(false)');assert.deepEqual(J('calls'),[['stop']]);
// 指揮の途中は、数え始めから。チューニングは、同じ音をもう一度
run('E.unlock();CD.phase="play";CD.stage={rec:1};calls.length=0;audioLeave();audioBack()');assert.deepEqual(J('calls'),[['conduct',{rec:1}]]);run('CD.phase="idle";CD.stage=null');
run('E.unlock();TG.snd={};calls.length=0;audioLeave()');assert.equal(run('TG.snd'),null);run('audioBack()');assert.deepEqual(J('calls'),[['tune',true]]);
// 続けて離れても、最初に覚えた続きを失わない
run('E.unlock();E.play(perf,null,{});U.playing=true;E.ac.currentTime+=8;audioLeave();E.unlock();audioLeave();audioBack()');assert.ok(run('E.elapsed()')>7);run('U.playing=false;E.stop()');
// 電話などに止められた印があれば、次に押したときに作り直す
run('E.unlock()');const cut=run('E.ac');cut.state='interrupted';cut.onstatechange();assert.equal(run('audioBroken()'),true);run('E.unlock()');assert.notEqual(run('E.ac'),cut);assert.equal(cut.state,'closed');assert.equal(run('audioBroken()'),false);
// 音の時計が進まないときは、1回だけ作り直す
timers=[];run('E.play(perf,null,{});U.playing=true;audioWatch(E.pb)');const stuck=run('E.ac');timers.find(t=>t.ms===1500).f();assert.notEqual(run('E.ac'),stuck);
timers=[];run('audioWatch(E.pb)');assert.equal(timers.length,0);run('U.playing=false;E.stop()');
// 画面が隠れたら閉じ、戻った合図が来なければ自分で戻す
run('E.unlock()');timers=[];doc.hidden=true;on.visibilitychange.forEach(f=>f());assert.equal(run('E.ac'),null);doc.hidden=false;on.visibilitychange.forEach(f=>f());assert.equal(timers[0].ms,1500);
// ブラウザでは、ほかのタブを見ている間も鳴らしておく
ctx.TSUKURIKATA_NATIVE=undefined;run('AWAY.on=false;E.unlock()');const tab=run('E.ac');doc.hidden=true;on.visibilitychange.forEach(f=>f());assert.equal(run('E.ac'),tab);doc.hidden=false;timers=[];on.visibilitychange.forEach(f=>f());timers[0].f();assert.equal(run('E.ac'),tab);
// アプリ側：閉じる → 準備 → 作る の順。戻ったときは必ず通る
const swift=fs.readFileSync(path.join(root,'../tsukurikata-ios/Tsukurikata/GameViewController.swift'),'utf8'),renew=swift.slice(swift.indexOf('private func renewAudio'),swift.indexOf('private func observeAudioSession'));
const order=['audioLeave()','self.prepareAudioSession()','audioBack('].map(x=>renew.indexOf(x));assert.ok(order.every((x,i)=>x>0&&(!i||x>order[i-1])));
assert.match(swift,/didEnterBackgroundNotification[\s\S]{0,120}wentAway = true/);assert.match(swift,/if self\.wentAway \{\s*self\.wentAway = false\s*self\.renewAudio\(reason: "return", play: true\)/);
assert.equal((swift.match(/prepareAudioSession\(\)/g)||[]).length,3,'音の準備は、開く前と renewAudio の中だけ');
console.log('離れて戻ったときの音：全'+pieces.length+'曲で続きから／指揮した録音／止めていたとき／電話のあと／指揮とチューニング／作り直しは1回／アプリ側の順番：確認済み');
