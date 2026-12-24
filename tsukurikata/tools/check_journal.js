'use strict';
/* 日誌のタブ：4つの画面（日誌・実績・歴史・設定）の切り替え、見出しの選び方、日誌を1つも落とさないこと、設定の行がそろっていること。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html'),ui=read('js/ui.js');
// 置き場所：日誌の箱は1つ。設定・実績・歴史・案内は、みなその中にある
const from=html.indexOf('<section class="panel journal"'),to=html.indexOf('</section>\n    </div>\n  </main>',from),box=html.slice(from,to);
assert.ok(from>0&&to>from);assert.equal((html.match(/data-tab="log"/g)||[]).length,1,'日誌のタブの箱は1つだけ');
for(const id of ['log','logMore','achList','achTodo','gcOpen','hist','history','prefSfx','prefFx','prefStats','prefLanguage','langNow','passBox','passBody','saveBox','svFile','svCode','resetBox','appInfo','legal-privacy','legal-terms','legal-support','legal-credits']){
  assert.equal(html.split(`id="${id}"`).length,2,id+' が1つでない');assert.ok(box.includes(`id="${id}"`),id+' が日誌の箱の外にある');
}
assert.ok(box.includes('data-onboard="open"'),'はじめての案内へ戻れる');
// 評価とご意見：一覧の中に1行ずつ。評価は、アプリのときだけ見せる。宛先は案内のページと同じ
const row=id=>box.match(new RegExp('<a class="set-row" id="'+id+'"[^>]*>'))?.[0]||'';
assert.match(row('rateApp'),/href="https:\/\/apps\.apple\.com\/app\/id6830030864\?action=write-review" hidden>/);assert.ok(ui.includes("$('#rateApp').hidden = !window.TSUKURIKATA_NATIVE"));
const mail=row('sendVoice').match(/href="(mailto:[^"?]+)\?subject=/)?.[1];assert.ok(mail&&read('legal/documents.json').includes(mail+'?'),'宛先が案内のページと違う');
const panes=[...box.matchAll(/data-logpane="(\w+)"/g)].map(m=>m[1]),tabs=[...box.matchAll(/data-logview="(\w+)"/g)].map(m=>m[1]);
assert.deepEqual(tabs,['diary','ach','hist','set']);assert.deepEqual(panes,tabs);
// 最小の画面
const el=d=>({dataset:d,hidden:false,attrs:{},innerHTML:'',textContent:'',setAttribute(k,v){this.attrs[k]=v;}});
const B=tabs.map(v=>el({logview:v})),P=panes.map(v=>el({logpane:v})),E={};
const ctx=vm.createContext({console,document:{querySelectorAll:q=>q==='[data-logview]'?B:q==='[data-logpane]'?P:[]},$:q=>E[q]??=el({}),
  esc:s=>String(s),uiIcon:n=>`<svg ${n}>`,memberFace:m=>`<face ${m.id}>`,monthOfW:w=>w-99,wkShort:w=>w+'週',wkMonth:w=>w,WINTER_STEPS:[]});
const cut=(a,b)=>ui.slice(ui.indexOf(a),ui.indexOf(b,ui.indexOf(a)));
vm.runInContext('let S;const U={logView:"diary",logAll:false};const ACHIEVEMENTS=[{id:"a",name:"あ",desc:"い"},{id:"b",name:"う",desc:"え"},{id:"c",name:"お",desc:"か"}];'+cut('const LOG_ICONS','function initJournal')+cut('function renderAch(){','function renderHistory(){')+cut('function renderLog(){','/* ===== 部員カード・名簿'),ctx);
const run=c=>vm.runInContext(c,ctx),seen=()=>P.filter(p=>!p.hidden).map(p=>p.dataset.logpane).join();
// 切り替え：1年目は歴史を出さない。選んでも日誌へ戻す
run('S={history:[],career:[]};setLogView("hist")');assert.equal(seen(),'diary');assert.equal(B[2].hidden,true);
run('S.history=[{year:2026}];setLogView("hist")');assert.equal(seen(),'hist');assert.equal(B[2].hidden,false);assert.equal(B.filter(b=>b.attrs['aria-pressed']==='true').length,1);
run('setLogView("ない")');assert.equal(seen(),'diary');
// 実績：とったものは新しい順、まだのものは目標へ。どちらかに必ず1度だけ出る
run('S.ach={a:{y:2027,w:3},c:{y:2028,w:1}};renderAch()');
assert.ok(E['#achList'].innerHTML.indexOf('お')<E['#achList'].innerHTML.indexOf('あ'));assert.ok(!E['#achList'].innerHTML.includes('う'));assert.match(E['#achTodo'].innerHTML,/data-tip="え">う</);assert.equal(E['#achCount'].textContent,'2／3');
run('S.ach={a:{old:true},b:{old:true},c:{old:true}};renderAch()');assert.equal(E['#achTodoHead'].hidden,true);assert.equal(E['#achTodo'].innerHTML,'');
// 見出し：結果 → 本番 → できごと → 夢 → 練習 → 答えの続き
const log=(y,w,...t)=>t.map(text=>({y,w,text}));
const weeks=[log(2028,1,'【できごと】ア','→ イ','今週の練習：ウ'),log(2028,2,'県大会の結果は金賞','文化祭ステージ：エ','田中 学の夢「オ」が、かなった。'),log(2028,3,'今週の練習：カ','→ キ'),log(2029,4,'【文化祭】ク','文化祭ステージ：ケ'),...Array.from({length:6},(_,i)=>log(2029,5+i,'今週の練習：'+i))];
ctx.LOG=weeks.flat();run('S={recs:[],members:[{id:"m1",name:"田中 学"}],gradMembers:[],year:2029,recruitSeed:1,log:LOG};renderLog()');
const out=()=>E['#log'].innerHTML,heads=()=>[...out().matchAll(/log-preview">([^<]+)</g)].map(m=>m[1]);
assert.equal(heads().length,8);assert.equal(E['#logMore'].hidden,false);
run('U.logAll=true;renderLog()');assert.deepEqual(heads().slice(-4),['文化祭ステージ：ケ','今週の練習：カ','県大会の結果は金賞','【できごと】ア']);assert.equal(E['#logMore'].hidden,true);
assert.deepEqual([...out().matchAll(/log-year">(\d+)年度/g)].map(m=>m[1]),['2029','2028']);
// 日誌の文は、1つも落とさず、重ねない
const all=[...out().matchAll(/(?:log-preview"|<span)>([^<]+)<\/span>/g)].map(m=>m[1]).sort();assert.deepEqual(all,ctx.LOG.map(e=>e.text).sort());assert.match(out(),/<face m1>/);
// 新しい部・年度では、また新しい8週から
run('S={...S,year:2030};renderLog()');assert.equal(heads().length,8);
console.log('日誌のタブ：4つの画面の切り替え／1年目は歴史なし／実績と目標／見出しの選び方／文を1つも落とさない／設定の行：確認済み');
