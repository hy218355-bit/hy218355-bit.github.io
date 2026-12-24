// ゲームを早送りした部の日誌・録音名などを各言語へ訳し、日本語（かな。中国語以外は漢字も）が残らないかを確かめる。
// あわせてphrases.txtの見本（合わせ方で崩れやすい文）も訳し、日本語の残り・文と文の間の空白・言葉の入れ違いを見る。状態ファイルなしなら見本だけを確かめる。
//   SIM_DUMP=… node tsukurikata/tools/sim.js 6 auto galop best で作った状態ファイルを渡す
//   node design/i18n/check.js 状態.json [状態.json …]
const fs=require('fs'),vm=require('vm'),path=require('path');
const JS=p=>fs.readFileSync(path.resolve(__dirname,'../../tsukurikata/js',p),'utf8');
const states=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f,'utf8')));
const texts=new Set();
const walk=(x,key)=>{if(typeof x==='string'){if(/[ぁ-んァ-ヶ]/.test(x)&&x.length<400&&!/^[a-z]/.test(key||''))texts.add(x);return;}
 if(Array.isArray(x))return x.forEach(v=>walk(v,key));if(x&&typeof x==='object')for(const [k,v] of Object.entries(x))if(!['name','originalName','id','crush','partner'].includes(k))walk(v,k);};
for(const s of states){(s.log||[]).forEach(l=>texts.add(l.text));(s.recs||[]).forEach(r=>{texts.add(r.title);if(r.note)texts.add(r.note);});walk(s.history,'history');for(const m of s.members||[])walk(m.story||m.mem||m.memories,'mem');}
// 見本の文に出てくる人
const cast=['柴田 航','佐々木 環','和田 明里','石井 航','工藤 海斗'].map(name=>({name}));
const people=states.flatMap(s=>[...(s.members||[]),...(s.recs||[]).flatMap(r=>r.snap?.members||[]),...(s.gradMembers||[])]);
const samples=fs.readFileSync(path.join(__dirname,'phrases.txt'),'utf8').split('\n').filter(l=>l&&!l.startsWith('#')).map(l=>l.split('\t'));
for(const [t] of samples)texts.add(t);
const langs=(()=>{const c={window:{}};vm.runInNewContext(JS('i18n/langs.js'),c);return c.window.SUIBU_LANGS;})();
let bad=0;
for(const lang of ['en',...langs]){
 const storage=new Map([['suibu-language-v1',lang]]),handlers={};
 const ctx=vm.createContext({console,Map,Set,WeakMap,RegExp,String,Number,Object,Array,CustomEvent:class{},Node:{TEXT_NODE:3,ELEMENT_NODE:1},NodeFilter:{SHOW_ELEMENT:1,SHOW_TEXT:4},
  CanvasRenderingContext2D:class{},MutationObserver:class{observe(){}disconnect(){}},navigator:{language:lang},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  document:{readyState:'loading',body:{nodeType:1,closest:()=>false,hasAttribute:()=>false,isConnected:true},documentElement:{lang:'ja'},createTreeWalker:()=>({nextNode:()=>null}),querySelectorAll:()=>[],getElementById:()=>null,addEventListener:(t,cb)=>handlers[t]=cb,dispatchEvent:()=>{},write:()=>{}},
  requestAnimationFrame:()=>1});ctx.window=ctx;
 for(const f of ['i18n-en.js','i18n-names.js','i18n-names-ko.js','i18n-names-world.js','i18n/langs.js',...(lang==='en'?[]:['i18n/'+lang+'.js']),'i18n.js'])vm.runInContext(JS(f),ctx);
 handlers.DOMContentLoaded&&handlers.DOMContentLoaded();
 ctx.SuibuLanguage.set(lang);ctx.SuibuLanguage.names([...people,...cast]);
 const left=[...texts].map(t=>[t,ctx.SuibuLanguage.text(t)]).filter(([,u])=>(lang.startsWith('zh')?/[ぁ-んァ-ヶ]/:/[ぁ-んァ-ヶ一-龯]/).test(u));
 bad+=left.length;
 console.log(lang,'文',texts.size,'残り',left.length);
 // 「retired.A new…」のように、文が空白なしでつながっていないか（中国語・タイ語は空けない）
 const tight=/^(?:zh|th)/.test(lang)?[]:[...texts].map(t=>[t,ctx.SuibuLanguage.text(t)]).filter(([,u])=>/[\p{L}\p{N})”][.!?][”)]?(?=[\p{Lu}가-힣„])(?!\p{Lu}\.)/u.test(u));
 const mixed=lang==='en'?samples.filter(([t,want])=>ctx.SuibuLanguage.text(t)!==want).map(([t])=>[t,ctx.SuibuLanguage.text(t)]):[];
 // 訳したあとに残った日本語の記号（名前の並びの「、」、文末の「。」など）と、略語のあとの「..」
 const marks=lang.startsWith('zh')?[]:[...texts].map(t=>[t,ctx.SuibuLanguage.text(t)]).filter(([,u])=>/[、。：（）]|(?:^|[^.])\.\.(?:[^.]|$)/.test(u));
 bad+=tight.length+mixed.length+marks.length;
 if(tight.length||mixed.length||marks.length)console.log('   空白なし',tight.length,'見本とちがう',mixed.length,'記号',marks.length);
 for(const [t,u] of [...left,...tight,...mixed,...marks].slice(0,8))console.log('  ',t.slice(0,70),'\n   →',u.slice(0,90));
}
process.exitCode=bad?1:0;
