'use strict';
/* フレーズの歌い方（切れ目・山・間合い・息つぎ・ビブラート）を、全曲で確かめる。
   鳴らすときだけの仕上げなので、演奏の時刻・採点・指揮した演奏には手を出さない。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const pieces=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
const ctx=vm.createContext({console,assert,Float32Array,Map,Set,window:{},document:{addEventListener(){}},navigator:{},setTimeout,clearTimeout,setInterval,clearInterval});
for(const file of ['util','instruments','venues','samples','scores',...pieces,'band','engine'])vm.runInContext(fs.readFileSync(path.join(root,'js',file+'.js'),'utf8'),ctx,{filename:file+'.js'});
vm.runInContext(`
const play=(pid,st,x={})=>perform({members:fullBand({pitch:st,rhythm:st,tone:st,expr:st}),pieceId:pid,cohesion:st,fam:st,interp:{tempo:1,dyn:1,rub:1},venue:'hall',seed:'band',...x});
const on=b=>Math.abs(b-Math.round(b))<1e-6;
assert.ok(PIECE_IDS.length>=17);
for(const pid of PIECE_IDS){
  const pc=PIECES[pid],L=phrasesOf(pid),sung=pc.mel.filter(e=>e.m!=null);
  // 1. 切れ目：時刻順で曲の中にあり、旋律の音の途中で切らない。1つのフレーズは息の続く長さ
  assert.ok(L&&L.length>=3,pid+'：切れ目がある');
  assert.ok(pc.phr.time>0&&pc.phr.time<=1,pid+'：間合いの量');
  L.forEach((ph,i)=>{
    assert.ok(ph.z>ph.a&&(!i||ph.a===L[i-1].z)&&ph.w>=0&&ph.w<=1,pid+'：切れ目の並び '+ph.a);
    if(i)assert.ok(!sung.some(e=>e.b<ph.a-1e-3&&e.b+e.d>ph.a+1e-3),pid+'：旋律の音の途中で切らない '+ph.a);
    assert.ok(on(ph.pk)&&ph.pk>=ph.a-1e-6&&ph.pk<ph.z&&sung.some(e=>Math.abs(e.b-ph.pk)<1e-6),pid+'：山は拍の頭で鳴る旋律の音 '+ph.pk);
    const swell=Array.from({length:101},(_,k)=>phraseSwell(ph,ph.a+(ph.z-ph.a)*k/100));
    assert.ok(Math.max(...swell)<.37&&Math.min(...swell)>-.64&&Math.abs(swell.reduce((a,x)=>a+x,0)/101)<.02,pid+'：音量の山は平均0');
  });
  // 2. 間合い：育った部ほど大きく、拍は途切れも逆戻りもしない。曲の長さはほとんど変わらない
  const end=st=>{const p=play(pid,st),c=PhraseClock.of(p,0);return c?c.timeOf(p.to)-p.b2t(p.to):0;};
  const perf=play(pid,100),c=PhraseClock.of(perf,10),json=JSON.stringify(perf);
  assert.equal(c.timeOf(perf.from),10);
  for(let b=perf.from;b<perf.to;b+=.25){
    const k=(c.timeOf(b+.25)-c.timeOf(b))/(perf.b2t(b+.25)-perf.b2t(b));
    assert.ok(k>.95&&k<1.36,pid+'：1拍の長さの倍率 '+b+' '+k.toFixed(2));
    assert.ok(Math.abs(c.beatAt(c.timeOf(b))-b)<1e-6,pid+'：拍と時刻が行き来できる');
  }
  assert.ok(end(100)>0&&end(100)<perf.b2t(perf.to)*.035,pid+'：のびるのは曲の3.5%まで '+end(100).toFixed(2));
  assert.ok(end(25)<end(60)&&end(60)<end(100)&&end(25)<.15,pid+'：育つ前の部は、ほぼ楽譜どおりの速さ');
  // 曲が終わったあとも位置が進み、再生の終わりに気づける
  assert.ok(perf.b2t(c.beatAt(10+perf.total+end(100)+1.2))>perf.total+.8,pid+'：終わりを越えて進む');
  // 3. 置き直し：同じ拍の音は同じだけ動き、記録は書きかえない
  for(const n of perf.notes){
    const w=warpNote(n,c,perf,10);
    assert.ok(Math.abs((w.t-(c.timeOf(n.b)-10))-(n.t-n.tg)*(w.d/n.d))<1e-9||w.t===0,pid+'：一人ずつの出だしの癖を残す');
  }
  assert.equal(JSON.stringify(perf),json,pid+'：演奏の記録を書きかえない');
  // 4. 息つぎ：切れ目で終わる音だけ。一人ずつ少しずれ、次の音は吹き直す
  const cuts=L.filter(ph=>ph.w&&!ph.last).map(ph=>ph.z),by={};
  for(const n of perf.notes)(by[n.mid]||=[]).push(n);
  let breaths=0;
  for(const list of Object.values(by))list.forEach((n,i)=>{
    if(n.br){breaths++;
      assert.ok(LINE_ROLES.has(n.role)||n.solo,pid+'：息つぎは旋律・対旋律・ソロ');
      assert.ok(cuts.some(z=>Math.abs(z-n.b-n.db)<.011)&&n.br<=.25,pid+'：息つぎは切れ目だけ '+n.b);
      assert.equal(list[i+1].join,false,pid+'：次の音は吹き直す');}
    const f=VIB_FORM[n.inst];assert.ok(n.vw>=.3&&n.vw<=1.5);
    if(f)assert.ok(f[0]*n.vw*n.E<=21&&f[1]*n.vw*n.E<=1.7,pid+'：揺れは決めた幅の中');
  });
  assert.ok(breaths>0,pid+'：息つぎがある');
  // 練習の範囲だけを鳴らすときも、その始まりから数える
  const sp=pc.spans.at(-1),part=play(pid,100,{from:sp.from,to:sp.to}),pcK=PhraseClock.of(part,3);
  assert.equal(pcK.timeOf(sp.from),3);assert.ok(Math.abs(pcK.timeOf(sp.to)-3-part.b2t(sp.to))<3);
}
// クラリネット・ホルン・チューバ・バストロンボーンは、まっすぐ吹く
for(const id of ['cl','ebcl','bcl','hn','tuba','btb'])assert.ok(!VIB_FORM[id]);
`,ctx);
// 5. ビブラートと息つぎの予約（iPhoneで後の音が鳴らなくなる重なりを作らない・部品を残さない）
vm.runInContext(`
let made=[];
class Param{constructor(){this.value=0;this.events=[];}
 setValueAtTime(v,t){this.events.push({type:'set',v,t});return this;}linearRampToValueAtTime(v,t){this.events.push({type:'ramp',v,t});return this;}
 setTargetAtTime(v,t){this.events.push({type:'target',v,t});return this;}setValueCurveAtTime(v,t,d){this.events.push({type:'curve',t,d});return this;}cancelScheduledValues(){return this;}}
class Node{constructor(kind){this.kind=kind;for(const k of ['gain','frequency','Q','playbackRate'])this[k]=new Param();this.links=[];made.push(this);}
 connect(n){this.links.push(n);return n;}disconnect(){this.links=[];}start(t){this.from=t;}stop(t){this.to=t;}}
const ac={currentTime:0,createGain:()=>new Node('gain'),createBiquadFilter:()=>new Node('filter'),createBufferSource:()=>new Node('src'),createOscillator:()=>new Node('lfo')};
SAMPLES.ready=true;
SAMPLES.banks.sax={buf:{},kind:'sus',layers:[],samples:[{m:65,l:-1,start:0,d:4,lp:[1,3.5],lc:1,c:0}]};
const note=x=>({t:0,d:2,midi:65,T:1,E:1,env:[0,.5,1].map(f=>[(x.d||2)*f,.6]),cents:0,scoop:0,sag:0,vib:0,blat:1,att:.02,settle:.03,key:'k',art:'norm',vw:1.2,...x});
const voice=()=>new SampleVoice(ac,new Node('dest'),'asax',{alt:0});
const order=()=>{for(const n of made)for(const p of [n.gain,n.frequency,n.playbackRate])for(let i=1;i<p.events.length;i++)assert.ok(p.events[i].t>=p.events[i-1].t-1e-9,'予約は時刻順');};
let v=voice();made=[];const a=note({});const json=JSON.stringify(a);v.play(a,null,1);
let lfo=made.filter(n=>n.kind==='lfo');assert.equal(lfo.length,1,'1音に揺れは1つ');order();
assert.equal(lfo[0].links.length,3,'高さ・音量・明るさが同じ揺れに乗る');
assert.ok(made.every(n=>!lfo[0].links.includes(n)||n.gain.events.every(e=>e.type!=='curve')),'揺れの深さに曲線を使わない');
assert.ok(lfo[0].links.some(n=>n.links.includes(v.tilt.gain)));lfo[0].onended();
assert.ok(!made.some(n=>n!==v.tilt&&n.links.includes(v.tilt.gain)),'鳴り終えたら、奏者のフィルターから外す');
for(const x of [{d:.4},{E:0},{T:0},{vw:undefined}]){v=voice();made=[];v.play(note(x),null,1);assert.equal(made.filter(n=>n.kind==='lfo').length,0,'短い音・育つ前の部にはかけない');}
// 息つぎ：早く離す（0.5秒の音では3割まで）。次の音の出だしは動かさない
const off=x=>{v=voice();made=[];v.play(note(x),{t:x.d||2,join:false},1);order();return Math.max(...made.filter(n=>n.kind==='src').map(n=>n.to));};
assert.ok(Math.abs(off({})-off({br:.2})-.2)<.02);assert.ok(Math.abs(off({d:.5})-off({d:.5,br:.4})-.15)<.02);
assert.equal(JSON.stringify(a),json,'演奏の記録を書きかえない');
`,ctx);
console.log('フレーズの歌い方（全'+vm.runInContext('PIECE_IDS.length',ctx)+'曲の切れ目と山／間合い・拍と時刻の行き来・終わり／息つぎ／ビブラートの幅と予約・片づけ／記録は不変）：確認済み');
