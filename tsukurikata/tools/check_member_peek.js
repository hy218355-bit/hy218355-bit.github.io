// 部員の顔・全身を押すと全身が大きく出ること。元の操作・部の状態・裏の画面のキー操作をじゃましないこと
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),on={},win={};
let now=0,paused=0;
const dialog={open:false,dataset:{},innerHTML:'',shown:0,showModal(){this.open=true;this.shown++;},close(){this.open=false;}};
const ctx=vm.createContext({console,Math,JSON,URL,Map,Set,Object,Array,Number,String,
  performance:{now:()=>now},
  document:{currentScript:{src:'http://local/js/faces.js'},addEventListener:(k,f)=>{on[k]=f;}},
  window:{addEventListener:(k,f,capture)=>{win[k]={f,capture};}},
  $:q=>q==='#memberPeek'?dialog:null,hideTip(){},haptic(){},fxCalm:()=>false,pauseGradRoll:()=>{paused++;},uiIcon:n=>`<i ${n}>`,instrumentIcon:n=>`<i ${n}>`});
for(const f of ['util.js','instruments.js','band.js','face-cast.js','faces.js'])vm.runInContext(fs.readFileSync(path.join(root,'js',f),'utf8'),ctx);
vm.runInContext(`
  const person=(id,name,grade,seat)=>({id,name,grade,seat});
  let S={members:[person('a','いまの子',2,SEATS[0].id)],recruits:[person('n','入る子',1,null)],gradMembers:[person('g','卒業する子',3,SEATS[1].id)],
    recs:[{snap:{members:[person('o','前の子',3,SEATS[2].id),person('a','前の名前',1,SEATS[3].id)]}}]};
  const U={recordMember:person('a','録音の名前',1,SEATS[3].id),fxMode:'full'},CD={stageMembers:new Map([['x',person('a','本番の名前',1,SEATS[3].id)]])};
`,ctx);
vm.runInContext(fs.readFileSync(path.join(root,'js/member-peek.js'),'utf8'),ctx);
// 親をたどる最小の要素。part は、その要素が当てはまるセレクタの一覧
const el=(parts,data={},parent=null,child=null)=>({dataset:data,parent,closest(q){const want=q.split(',');for(let e=this;e;e=e.parent)if(want.some(w=>e.parts.includes(w)))return e;return null;},parts,querySelector:()=>child});
const FACE='.member-face[data-face]',BODY='.member-body[data-body]';
const click=t=>{now+=1000;on.click({target:t});};
const opened=t=>{dialog.open=false;dialog.innerHTML='';click(t);const r=dialog.open;dialog.open=false;return r;};
const face=(id,grade,parent)=>el([FACE],{face:id,grade:String(grade)},parent);

assert.ok(opened(face('a',2)));assert.match(dialog.innerHTML,/いまの子/);assert.match(dialog.innerHTML,/2年・/);
// 小さいころの姿では、いまの楽器を書かない
assert.ok(opened(el([BODY],{body:'a',grade:'1'})));assert.match(dialog.innerHTML,/data-grade="1"/);assert.match(dialog.innerHTML,/<span>1年<\/span>/);
// 本番と録音のカードでは、その日の名前
assert.ok(opened(face('a',1,el(['#conduct']))));assert.match(dialog.innerHTML,/本番の名前/);
assert.ok(opened(face('a',1,el(['#memberCard']))));assert.match(dialog.innerHTML,/録音の名前/);
for(const [id,name] of [['n','入る子'],['g','卒業する子'],['o','前の子']]){assert.ok(opened(face(id,3)));assert.match(dialog.innerHTML,new RegExp(name));}
assert.ok(!opened(face('いない',1)),'だれか分からない顔では開かない');
// 選ぶボタン・見出し・指揮の案内・演出の中の顔は、元の操作のまま
for(const p of ['button','label','summary','a','.cd-guide','#fx'])assert.ok(!opened(face('a',2,el([p]))),p);
// 練習の行は名前を押しても開き、行の中のボタンでは開かない
const who=el(['.pm .who'],{},null,face('a',2));
assert.ok(opened(el(['b'],{},who)));assert.ok(!opened(el(['button'],{},who)));
assert.ok(!opened(el(['p'])));
// 卒業式では自動送りを止める
paused=0;assert.ok(opened(face('g',3,el(['#gradRoll']))));assert.equal(paused,1);
// 開いた直後の二度押しでは閉じず、そのあとはどこを押しても閉じる
click(face('a',2));assert.ok(dialog.open);now+=100;on.click({target:el(['p'])});assert.ok(dialog.open);now+=300;on.click({target:el(['p'])});assert.ok(!dialog.open);
// キーは裏へ渡さず、Escapeは絵だけを閉じる（長押しでは閉じない）
assert.equal(win.keydown.capture,true);
const key=(k,repeat=false)=>{let stop=0;win.keydown.f({key:k,repeat,preventDefault(){},stopImmediatePropagation(){stop++;}});return stop;};
assert.equal(key('Escape'),0);
click(face('a',2));assert.equal(key(' '),1);assert.ok(dialog.open);assert.equal(key('Escape',true),1);assert.ok(dialog.open);assert.equal(key('Escape'),1);assert.ok(!dialog.open);
// 画面の部品と、本番のカードの全身
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),ui=fs.readFileSync(path.join(root,'js/ui.js'),'utf8');
assert.match(html,/<dialog class="member-peek" id="memberPeek" aria-labelledby="memberPeekName"><\/dialog>/);
assert.ok(html.indexOf('js/member-peek.js')>html.indexOf('js/ui.js'));
assert.match(html,/\.member-face\[data-face\][^{]*\{cursor:pointer/,'iPhoneでは、押せる印のない要素のクリックが届かない');
assert.match(ui,/el\.innerHTML = `\$\{memberBody\(m,196\)\}/);
console.log('部員の全身：開く・閉じる・元の操作・その日の名前 すべて合格');
