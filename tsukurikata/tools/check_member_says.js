'use strict';
/* いまの様子のひと言（member-says.js の TALK）：同じ週に同じ言葉を何人も言わない・同じ子が続けて同じことを言わない・体の様子や担当と合う・仲間の呼び方・全言語の訳 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx=vm.createContext({console,assert,URL,document:{currentScript:{src:'http://local/js/faces.js'}}});
const order=[...read('index.html').matchAll(/<script src="js\/([^"?]+)\.js/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','scores',...order.filter(f=>f.startsWith('pieces/')),'band','game','face-cast','faces','member-says'])vm.runInContext(read('js/'+f+'.js'),ctx,{filename:f+'.js'});
const ui=read('js/ui.js'),part=(a,b)=>ui.slice(ui.indexOf(a),ui.indexOf(b));
vm.runInContext('let S=null;const monthOfW='+ui.match(/const monthOfW = (.*);/)[1]+';'+part('// 同じ週に同じ言葉を','function closeMemberNameForm('),ctx);
vm.runInContext(`
const flat=x=>typeof x==='string'?[x]:Object.values(x).flatMap(flat),talk=flat(TALK),own=[...MEMBER_SAYS.flat(),...CHARACTERS.flatMap(c=>c.says)];
for(const t of talk){assert.ok(/^「.+」$/.test(t)&&t.length<=32,t);assert.ok(!/ぼく|おれ|わたし|あたし/.test(t),'だれが言ってもおかしくない言葉にする: '+t);assert.ok(!own.includes(t),'その子だけのひと言と同じ: '+t);}
for(const p of ORCH_INST)assert.ok(TALK.inst[p]?.length>=2,p+' の話がない');
for(const k of Object.keys(TRAITS))assert.ok(TALK.trait[k]?.length,k+' の話がない');
`.replace('ORCH_INST',"new Set(SEATS.map(s=>s.sec==='perc'?'perc':s.inst))"),ctx);
vm.runInContext(`
// 1〜3年の33人の部を作り、週を進めながら聞く
function band(seed,n=33){
  const s={...clone(freshState(2028)),startYear:2026,phase:'week',week:0,seq:0,members:[],recruits:null,recruitSeed:seed,rep:60,pieceId:'galop'};
  s.members=makeRecruits(s,n).map((r,i)=>({...r,grade:i%3+1,joined:2028-i%3,sta:35+hash(seed,i,'sta')*60,mental:40,sp:[],stats:Object.fromEntries(STAT_KEYS.map(k=>[k,20+hash(seed,i,k)*70])),seat:SEATS[i]?.id||null,pfam:hash(seed,i,'fam')*100,title:['部長','学生指揮','パートリーダー','パートリーダー'][i]||null,
    last:{menu:['long','tune','metro','phrase','piece','tutti','hall','rest'][Math.floor(hash(seed,i,'menu')*8)],d:{pitch:hash(seed,i,'d')*6}}}));
  s.members[32]&&(s.members[32].seat=null);return s;
}
let said=0,twice=0,again=0,kinds=new Set(),few=99,many=0;
for(const seed of [11,22,33]){
  S=band(seed);const last=new Map();
  for(let w=0;w<30;w++){
    S.week=w;const cnt=new Map();
    for(const m of S.members){
      const lines=memberLines(m),t=memberSays(m);assert.ok(lines.length&&lines.every(x=>typeof x==='string'&&!/undefined|null|\\{0\\}/.test(x)),lines.join());assert.equal(new Set(lines).size,lines.length);
      assert.equal(memberSays(m),t,'開き直すと変わる');said++;kinds.add(t);cnt.set(t,(cnt.get(t)||0)+1);if(last.get(m.id)===t)again++;last.set(m.id,t);
      const n=ownSays(m).length+lines.length;few=Math.min(few,n);many=Math.max(many,n);
      if(m.sta>=30)assert.ok(!TALK.tired.includes(t));else assert.ok(TALK.tired.includes(t));
      if(!m.seat)assert.ok(!lines.some(x=>TALK.stage.includes(x)||TALK.concert.includes(x)));
      const inst=talkInst(m);for(const [k,v] of Object.entries(TALK.inst))if(k!==inst)assert.ok(!lines.some(x=>v.includes(x)),'ほかの楽器の話をした');
    }
    for(const [t,c] of cnt)if(c>1)twice+=c-1;
  }
}
assert.ok(twice/said<.02,'同じ週に同じ言葉が多い '+twice+'/'+said);assert.ok(again/said<.05,'続けて同じことを言う '+again+'/'+said);
assert.ok(few>=4&&many<=14,few+'〜'+many);assert.ok(kinds.size>200,kinds.size);
// 季節に合わない言葉は話さない。書いてある言葉は、どれも本当にある
for(const [t,months] of Object.entries(SAY_MONTHS)){assert.ok(own.includes(t),t);const c=CHARACTERS.find(c=>c.says.includes(t)),i=c?c.says.indexOf(t):-1;if(!c)continue;const p={id:'m2026-n5-1-c'+c.base,name:'仮',grade:i<3?i+1:1};for(const k of [4,5,6,7,8,9,10,11,1,3])assert.equal(ownSays(p,k).includes(t),months.includes(k),t+k);assert.ok(ownSays(p).includes(t));}
// 疲れたら、疲れの言葉だけ。最後の舞台の上では、舞台の話
S=band(5);const a=S.members[0];S.week=3;assert.ok(memberLines({...a,sta:10}).every(t=>TALK.tired.includes(t)));
assert.ok(TALK.stage.includes(memberLines(a,'galop',true)[0]));
// 1年生しかいない部で、先輩の話をしない
S=band(7,5);S.members.forEach(m=>{m.grade=1;m.joined=2028;});for(let w=0;w<9;w++){S.week=w;for(const m of S.members)assert.ok(!memberLines(m).some(t=>/先輩/.test(t)),'いない先輩の話をした');}
// 仲間の呼び方：姓、決まった名前の子は呼び名、改名した子は付けた名前のまま。上の学年は先輩
const y={id:'a',name:SURNAMES[0]+' 花',grade:1},o=(name,grade,id='b')=>talkName(y,{id,name,grade}),w=CHARACTERS.find(c=>c.name&&!c.familyFirst);
assert.equal(o(SURNAMES[1]+' 翔',3),SURNAMES[1]+'先輩');assert.equal(o(SURNAMES[1]+' 翔',1),SURNAMES[1]+'さん');assert.equal(o('ポチ',1),'ポチさん');
assert.equal(o(w.name,2,'m2026-n5-1-c'+w.base),w.name.split(' ')[0]+'先輩');
globalThis.words=JSON.stringify([...talk,...STAT_KEYS.flatMap(k=>['「'+STAT_LABEL[k]+'がどうしても苦手で……」'])]);
globalThis.report=\`\${said}回聞いて、同じ週の重なり\${twice}・続けて同じ\${again}・\${kinds.size}種類、1人\${few}〜\${many}通り\`;
`,ctx);
// 全言語に訳がある。仲間の名前の入る所も残っている
const words=JSON.parse(ctx.words).filter(w=>!/どうしても苦手/.test(w)),dict=f=>{const s=read(f);return JSON.parse(s.slice(s.indexOf(']=')>0&&f.includes('i18n/')?s.indexOf(']=')+2:s.indexOf('=')+1,f.includes('i18n/')?s.lastIndexOf(';'):s.indexOf(';\nwindow.SUIB')));};
const langs=fs.readdirSync(path.join(root,'js/i18n')).filter(f=>f!=='langs.js').map(f=>'js/i18n/'+f);
for(const f of ['js/i18n-en.js',...langs]){const d=dict(f);for(const w of words){assert.ok(d[w],f+' '+w);assert.equal(d[w].includes('{0}'),w.includes('{0}'),f+' '+w);assert.ok(!/[ぁ-ん]/.test(d[w]),f+' '+d[w]);}}
console.log('いまの様子のひと言'+words.length+'（'+ctx.report+'）／楽器・癖・体力・学年／仲間の呼び方／'+(langs.length+1)+'言語の訳：確認済み');
