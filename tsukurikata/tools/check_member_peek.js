// 部員を押すと本人が飛び出すこと。元の操作・部の状態・裏の画面のキー操作をじゃましないこと
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),on={},win={},classes=new Set();
let now=0,paused=0,frame=null,timers=[],full=false,source=null;
const node=()=>({hidden:false,textContent:'',innerHTML:'',dataset:{},attrs:{},children:[],style:{},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},animate(){this.moved=(this.moved||0)+1;},appendChild(x){this.children.push(x);},remove(){},
  getBoundingClientRect:()=>({left:100,top:200,right:280,bottom:640,width:180,height:440})});
let parts={};
const dialog={open:false,dataset:{},flags:{},set innerHTML(v){this.html=v;parts={};},get innerHTML(){return this.html;},showModal(){this.open=true;},close(){this.open=false;},toggleAttribute(k,v){this.flags[k]=v;},querySelector:q=>parts[q]??=node()};
const conduct={hidden:true};
const ctx=vm.createContext({console,Math,JSON,URL,Map,Set,Object,Array,Number,String,
  performance:{now:()=>now},innerWidth:375,innerHeight:812,requestAnimationFrame:f=>{frame=f;return 1;},cancelAnimationFrame:()=>{frame=null;},setTimeout:(f,ms)=>{timers.push(f);return timers.length;},clearTimeout(){},
  document:{currentScript:{src:'http://local/js/faces.js'},documentElement:{classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k),remove:k=>classes.delete(k)}},addEventListener:(k,f)=>{on[k]=f;},createElement:node,querySelector:()=>source},
  window:{addEventListener:(k,f,capture)=>{win[k]={f,capture};}},
  $:q=>q==='#memberPeek'?dialog:q==='#conduct'?conduct:q.startsWith('#memberPeek ')?dialog.querySelector(q.slice(12)):null,
  hideTip(){},haptic(){},fxCalm:()=>!full,pauseGradRoll:()=>{paused++;},uiIcon:n=>`<i ${n}>`,instrumentIcon:n=>`<i ${n}>`,
  memberLines:()=>['「一つめ」','「二つめ」','「三つめ」'],memberSays:()=>'「二つめ」',farewellLine:()=>'「ありがとう」',characterTag:m=>m.id.endsWith('-c105')?'<span class="tag persona">食いしん坊</span>':'',levelAt:p=>({lv:p.lv}),talkMonth:()=>7});
for(const f of ['util.js','instruments.js','band.js','face-cast.js','faces.js','member-says.js'])vm.runInContext(fs.readFileSync(path.join(root,'js',f),'utf8'),ctx);
vm.runInContext(`
  const person=(id,name,grade,seat)=>({id,name,grade,seat});
  let S={pieceId:'galop',members:[person('a','いまの子',2,SEATS[0].id)],recruits:[person('n','入る子',1,null)],gradMembers:[person('g','卒業する子',3,SEATS[1].id)],
    recs:[{snap:{members:[person('o','前の子',3,SEATS[2].id),person('a','前の名前',1,SEATS[3].id)]}}]};
  const U={recordMember:person('a','録音の名前',1,SEATS[3].id),fxMode:'full',playing:false},E={pb:null,solo:{type:'all'}},CD={phase:'watch',perf:{pieceId:'galop'},sounding:new Set(['a']),stageMembers:new Map([['x',person('a','本番の名前',1,SEATS[3].id)],['y',person('r','休む子',1,SEATS[4].id)]])};
`,ctx);
vm.runInContext(fs.readFileSync(path.join(root,'js/member-peek.js'),'utf8'),ctx);
const run=code=>vm.runInContext(code,ctx),say=()=>dialog.querySelector('.peek-say').textContent;
// 親をたどる最小の要素。parts は、その要素が当てはまるセレクタの一覧
const el=(own,data={},parent=null,child=null)=>({dataset:data,parent,own,getBoundingClientRect:()=>({left:10,top:20,width:30,height:30}),closest(q){const want=q.split(',');for(let e=this;e;e=e.parent)if(want.some(w=>e.own.includes(w)))return e;return null;},querySelector:()=>child});
const FACE='.member-face[data-face]',BODY='.member-body[data-body]',plain=el(['p']);
const click=t=>{now+=1000;on.click({target:t});};
const opened=t=>{dialog.open=false;dialog.innerHTML='';click(t);const r=dialog.open;if(r)run('closeMemberPeek(true)');return r;};
const face=(id,grade,parent)=>el([FACE],{face:id,grade:String(grade)},parent);

assert.ok(opened(face('a',2)));assert.match(dialog.innerHTML,/いまの子/);assert.match(dialog.innerHTML,/2年・/);
// 小さいころの姿では、いまの楽器を書かず、話さない
click(el([BODY],{body:'a',grade:'1'}));assert.match(dialog.innerHTML,/data-grade="1"/);assert.match(dialog.innerHTML,/<span>1年<\/span>/);assert.match(dialog.innerHTML,/peek-say"[^>]* hidden/);run('closeMemberPeek(true)');
// 本番と録音のカードでは、その日の名前
conduct.hidden=false;
assert.ok(opened(face('a',1,el(['#conduct','#conduct.watch']))));assert.match(dialog.innerHTML,/本番の名前/);
conduct.hidden=true;
assert.ok(opened(face('a',1,el(['#memberCard']))));assert.match(dialog.innerHTML,/録音の名前/);
for(const [id,name] of [['n','入る子'],['g','卒業する子'],['o','前の子']]){assert.ok(opened(face(id,run(`peekMember('${id}',{closest:()=>null}).grade`))));assert.match(dialog.innerHTML,new RegExp(name));}
assert.ok(!opened(face('いない',1)),'だれか分からない顔では開かない');
// 選ぶボタン・見出し・指揮の案内・演出の中の顔は、元の操作のまま
for(const p of ['button','label','summary','a','.cd-guide','#fx'])assert.ok(!opened(face('a',2,el([p]))),p);
// 練習の行は名前を押しても開き、行の中のボタンでは開かない
const who=el(['.pm .who'],{},null,face('a',2));
assert.ok(opened(el(['b'],{},who)));assert.ok(!opened(el(['button'],{},who)));assert.ok(!opened(plain));
// 卒業式では自動送りを止め、最後の言葉を話す
paused=0;click(face('g',3,el(['#gradRoll'])));assert.equal(paused,1);assert.equal(say(),'「ありがとう」');run('closeMemberPeek(true)');
// 入部前の子は、自己紹介をひとつだけ。もういない子も、その子の言葉で話す
click(face('n',1));assert.deepEqual(JSON.parse(run('JSON.stringify(PEEK.lines)')),JSON.parse(run('JSON.stringify(ownSays(S.recruits[0]).slice(0,1))')));run('closeMemberPeek(true)');
click(face('o',3));assert.equal(say(),JSON.parse(run('JSON.stringify(ownSays(S.recs[0].snap.members[0]))'))[0]);run('closeMemberPeek(true)');
// 話すのは、カードと同じひと言から。その子だけのひと言と、いまの様子の言葉をかわるがわる話し、ひと回りして戻る
click(face('a',2));assert.equal(say(),'「二つめ」');
const own=JSON.parse(run('JSON.stringify(ownSays(S.members[0]))'));assert.equal(own.length,3);const any=run("TALK.any[Math.floor(hash('a',S.year,S.week,'any')*TALK.any.length)]");
const figure=el(['.peek-figure']),heard=[say()];for(let i=0;i<8;i++){click(figure);assert.ok(dialog.open);heard.push(say());}
assert.deepEqual(heard,['「二つめ」',own[2],'「三つめ」',any,own[0],'「一つめ」',own[1],'「二つめ」',own[2]]);run('closeMemberPeek(true)');
// 開いた直後の二度押しでは閉じず、そのあとはほかの所を押すと閉じる
click(face('a',2));now+=100;on.click({target:plain});assert.ok(dialog.open);now+=300;on.click({target:plain});assert.ok(!dialog.open);
// キーは裏へ渡さず、Escapeは部員だけを帰す（長押しでは帰さない）
assert.equal(win.keydown.capture,true);
const key=(k,repeat=false)=>{let stop=0;win.keydown.f({key:k,repeat,preventDefault(){},stopImmediatePropagation(){stop++;}});return stop;};
assert.equal(key('Escape'),0);
click(face('a',2));assert.equal(key(' '),1);assert.ok(dialog.open);assert.equal(key('Escape',true),1);assert.ok(dialog.open);assert.equal(key('Escape'),1);assert.ok(!dialog.open);

// 本番の舞台から：裏の同じカードを隠し、聴くボタンはカードのものをそのまま使う
conduct.hidden=false;let pressed=0;
source=Object.assign(node(),{textContent:'この子の音だけ聴く',attrs:{'aria-pressed':'false'},click(){pressed++;this.attrs['aria-pressed']='true';this.textContent='全員の音にもどす';}});
run("peekFromStage(CD.stageMembers.get('x'),{clientX:50,clientY:300},true)");
const listen=()=>dialog.querySelector('.peek-listen');
assert.ok(classes.has('peeking'));assert.equal(listen().hidden,false);assert.match(listen().innerHTML,/この子の音だけ聴く/);
click(el(['.peek-listen']));assert.equal(pressed,1);assert.ok(dialog.open);assert.equal(listen().attrs['aria-pressed'],'true');assert.match(listen().innerHTML,/全員の音にもどす/);
// 本人が吹いている間だけ光る。ほかの人だけを聴いているときは光らない
run("U.playing=true;U.ptr={[SEATS[3].id]:{mid:'a',lv:.5}};");frame(5000);assert.equal(dialog.flags['data-sounding'],true);
run("E.pb={audible:()=>false};");frame(6000);assert.equal(dialog.flags['data-sounding'],false);
// 本番が終わったら、結果の前に帰る
conduct.hidden=true;frame(7000);assert.ok(!dialog.open);assert.ok(!classes.has('peeking'));
// 休みの部員は、聴いていると話す。顔から開いたときは聴くボタンを出さない
conduct.hidden=false;run("peekFromStage(CD.stageMembers.get('y'),{clientX:50,clientY:300},true)");assert.equal(say(),'「みんなの音を、よく聴いています」');run('closeMemberPeek(true)');conduct.hidden=true;
click(face('a',2));assert.equal(listen().hidden,true);assert.ok(!classes.has('peeking'));run('closeMemberPeek(true)');
// 演出ふつうだけ動く。帰る動きが終わる知らせを待たず、時間で必ず閉じる
click(face('a',2));assert.ok(!dialog.querySelector('.peek-jump').moved);run('closeMemberPeek(true)');
full=true;click(face('a',2));assert.equal(dialog.dataset.motion,'full');assert.equal(dialog.querySelector('.peek-jump').moved,1);
timers=[];click(plain);assert.ok(dialog.open);assert.equal(timers.length,1);timers[0]();assert.ok(!dialog.open);
// 画面の部品と、つなぎ方
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),ui=fs.readFileSync(path.join(root,'js/ui.js'),'utf8');
assert.match(html,/<dialog class="member-peek" id="memberPeek" aria-labelledby="memberPeekName"><\/dialog>/);
assert.ok(html.indexOf('js/member-peek.js')>html.indexOf('js/ui.js'));
assert.match(html,/\.member-face\[data-face\][^{]*\{cursor:pointer/,'iPhoneでは、押せる印のない要素のクリックが届かない');
assert.match(ui,/el\.innerHTML = `\$\{memberBody\(m,196\)\}/);
assert.match(ui,/if\(next\) peekFromStage\(next, e, true\);/);assert.match(ui,/if\(m\) peekFromStage\(m, e, false\);/);
// 全身の絵は背景が抜けている（VP8Xの透明の印）
for(const f of fs.readdirSync(path.join(root,'img/people')).filter(f=>/^b\d{3}\.webp$/.test(f))){const b=fs.readFileSync(path.join(root,'img/people',f));assert.equal(b.toString('latin1',12,16),'VP8X',f);assert.ok(b[20]&16,f+' の背景が抜けていない');}
console.log('部員が飛び出す：開く・話す・聴く・帰る・元の操作 すべて合格');
