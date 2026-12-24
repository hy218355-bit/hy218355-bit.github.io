'use strict';
/* 個性のある49人（はじめの23人と、いろいろな国の26人）：どちらも1年に2人までまじる・同じ部で重ならない・12年と13年でひと回り・名前と顔の対応・前の部員はそのまま・ひと言と名前と訳がそろうこと。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx=vm.createContext({console,assert,URL,document:{currentScript:{src:'http://local/js/faces.js'}}});
const html=read('index.html'),order=[...html.matchAll(/<script src="js\/([^"?]+)\.js/g)].map(m=>m[1]);
assert.ok(order.indexOf('band')<order.indexOf('faces')&&order.indexOf('faces')<order.indexOf('ui'),'faces.js は band.js のあとに読む');
for(const f of ['util','instruments','venues','scores',...order.filter(f=>f.startsWith('pieces/')),'band','game','face-cast','faces','member-says'])vm.runInContext(read('js/'+f+'.js'),ctx,{filename:f+'.js'});
const ui=read('js/ui.js'),part=(a,b)=>ui.slice(ui.indexOf(a),ui.indexOf(b));
vm.runInContext('let S=null;'+part('function memberLines(','function closeMemberNameForm('),ctx);
vm.runInContext(`
const WORLD=CHARACTERS.filter(c=>c.name);
assert.equal(CHARACTERS.length,49);assert.equal(CHARACTERS.filter(c=>c.style==='female').length,29);assert.equal(WORLD.length,26);assert.equal(WORLD.filter(c=>c.style==='female').length,14);
assert.equal(new Set(WORLD.map(c=>c.name)).size,26);for(const c of WORLD)assert.ok(/^[ァ-ヴー]+ [ァ-ヴー]+$/.test(c.name)&&c.name.length<=12,c.name);
assert.equal(new Set(WORLD.flatMap(c=>c.name.split(' '))).size,52,'同じ姓か名がある');
assert.equal(JSON.stringify(CHARACTERS.map(c=>c.base)),JSON.stringify(Array.from({length:49},(_,i)=>100+i)));
assert.equal(new Set(CHARACTERS.flatMap(c=>[c.tag,...c.says])).size,196,'同じ呼び名やひと言がある');
for(const c of CHARACTERS){assert.equal(c.says.length,3);assert.ok(c.tag.length<=9,c.tag);for(const t of c.says)assert.ok(/^「.+」$/.test(t)&&t.length<=30,t);}

const base=freshState(2026);let years=0,people=0;const flute=[];
for(let seed=1;seed<=60;seed++){
  const s={...clone(base),year:2026,startYear:2026,week:0,seq:0,members:[],recruits:null,gradMembers:null,recruitSeed:seed*7919,rep:50},seen=new Set();
  for(let y=0;y<13;y++){
    s.year=2026+y;s.members=s.members.filter(m=>m.joined>s.year-3);
    let count=0,world=0;
    const batches=[...(y?[]:[[5,{founders:true}]]),[8,{}],[2,{joiners:true}],[1,{joiners:true}]];
    for(const [n,o] of batches){
      const rs=makeRecruits(s,n,o),own=rs.filter(r=>characterOf(r)&&!characterOf(r).name),far=rs.filter(r=>characterOf(r)?.name);count+=own.length;world+=far.length;
      if(o.founders){assert.equal(own.length,1,'最初の5人に1人');assert.equal(far.length,1,'最初の5人に1人');}
      assert.equal(new Set(rs.map(r=>r.name)).size,n);
      for(const r of [...own,...far]){
        const c=characterOf(r);
        if(c.name)assert.equal(r.name,c.name);
        assert.equal(namePresentation(r),c.style,'名前と顔が合わない');assert.equal(Faces.features(r).base,c.base);assert.equal(Faces.features(r.id).base,c.base);
        assert.equal(Object.keys(r).filter(k=>!['id','name','hope','exp','grade','trait','talent'].includes(k)).length,0,'保存する項目を足した');
        if(r.hope==='fl'||r.hope==='picc'){assert.equal(c.style,'female');flute.push(r);}
        seen.add(c.base);
      }
      s.members.push(...rs.map(r=>({...r,joined:s.year})));
    }
    assert.ok(count>=1&&count<=2,'1年に1〜2人でない: '+count);assert.ok(world>=1&&world<=2,'いろいろな国の子が1年に1〜2人でない: '+world);years++;people+=count+world;
    assert.equal(new Set(s.members.map(m=>m.name)).size,s.members.length,'同じ名前の子がいる');
    if(y===11)assert.equal([...seen].filter(b=>b<123).length,23,'12年で、はじめの23人に会えない');
    const now=s.members.map(m=>characterOf(m)?.base).filter(Boolean);assert.equal(new Set(now).size,now.length,'同じ部に同じ子がいる');
  }
  assert.equal(seen.size,49,'13年で全員に会えない: '+seen.size);
}
// まじる子がいても、ほかの子の名前・希望・経験は変わらない。同じ部なら引き直さない
for(let seed=1;seed<=40;seed++){
  const s={...clone(base),year:2027,startYear:2026,week:0,seq:0,members:[],recruits:null,recruitSeed:seed,rep:50},t=clone(s);
  const rs=makeRecruits(s,12);assert.equal(JSON.stringify(rs),JSON.stringify(makeRecruits(t,12)));
  const u=clone(t);u.seq=0;u.members=CHARACTERS.map(c=>({id:'m2026-n9-1-c'+c.base,name:'仮 '+c.base,seat:null}));
  const plain=makeRecruits(u,12);assert.ok(plain.every(r=>!characterOf(r)),'今いる子と同じ子が入る');
  rs.forEach((r,i)=>{assert.equal(r.id.replace(/-c\\d+$/,''),plain[i].id);for(const k of ['hope','exp','grade','trait'])assert.equal(r[k],plain[i][k]);if(!characterOf(r))assert.equal(r.name,plain[i].name);});
}
// 前からのidは、種の終わりが c100 などでも個性のある子にならず、顔も変わらない
for(const id of ['m2026-n5','m2026-n5-c105','m2026-j3-abc100','lab'])assert.equal(characterOf({id}),null,id);
const pool=FACE_CAST.cast.length;for(let i=1;i<400;i++)assert.ok(Faces.features({id:'m2026-n'+i+'-3039',name:'佐藤 陽菜'}).base<pool);
assert.equal(characterOf({id:'m2026-n5-c105-c105'}).base,105);
// 改名しても同じ子
assert.equal(Faces.features({id:'m2026-n5-3039-c105',name:'田中 太郎',originalName:'佐藤 陽菜'}).base,105);

// ひと言：学年で変わり、カードはその子の言葉が多め。疲れたときは疲れの言葉
S={year:2026,week:5,pieceId:null,members:[]};
const m={id:'m2026-n5-3039-c105',grade:1,sta:90,stats:{pitch:30,rhythm:30,tone:30,expr:30}},own=CHARACTER[105].says;
assert.equal(JSON.stringify(characterSays(m)),JSON.stringify([own[0],own[1]]));assert.equal(characterSays({...m,grade:3})[0],own[2]);
let mine=0;for(let w=0;w<400;w++){S.week=w;if(own.includes(memberSays(m)))mine++;assert.ok(!own.includes(memberSays({...m,sta:10})));}
assert.ok(mine>200&&mine<320,mine);
assert.equal(characterSays({...m,id:'m2026-n5-3039'}).length,0);assert.equal(characterTag({id:'a'}),'');assert.match(characterTag(m),/食いしん坊/);
// ほかの100人にも、その子だけのひと言が3つずつ。学年で変わり、顔（絵）と同じ番号で決まる
assert.equal(MEMBER_SAYS.length,FACE_CAST.cast.length);const all=[...MEMBER_SAYS.flat(),...CHARACTERS.flatMap(c=>c.says)];
assert.equal(new Set(all).size,all.length,'同じひと言がある');
for(const s of MEMBER_SAYS){assert.equal(s.length,3);for(const t of s)assert.ok(/^「.+」$/.test(t)&&t.length<=30,t);}
FACE_CAST.cast.forEach((f,i)=>{assert.equal(f.base,i);if(f.style==='female')assert.ok(!/ぼく|おれ/.test(MEMBER_SAYS[i].join('')),i);else assert.ok(!/わたし/.test(MEMBER_SAYS[i].join('')),i);});
for(let i=1;i<=120;i++){
  const p={id:'m2026-n'+i+'-3039',name:i%3?'佐藤 陽菜':'佐藤 翔太',grade:1,sta:90,stats:m.stats},s=MEMBER_SAYS[Faces.features(p).base];
  assert.equal(JSON.stringify(ownSays(p)),JSON.stringify([s[0],s[1]]));assert.equal(JSON.stringify(ownSays({...p,grade:3})),JSON.stringify([s[2],s[1]]));
  assert.equal(JSON.stringify(introSays({...p,grade:3})),JSON.stringify([s[0]]));
  S.week=i;assert.ok(!s.includes(memberSays({...p,sta:10})));
}
assert.equal(JSON.stringify(ownSays(m)),JSON.stringify(characterSays(m)));assert.equal(JSON.stringify(introSays(m)),JSON.stringify(characterSays(m)));
globalThis.words=JSON.stringify([...CHARACTERS.flatMap(c=>[c.tag,...c.says]),...MEMBER_SAYS.flat()]);globalThis.report=\`\${years}年ぶんで\${people}人、フルート・ピッコロ\${flute.length}人\`;
`,ctx);
// 全言語に訳がある
const words=JSON.parse(ctx.words),langs=fs.readdirSync(path.join(root,'js/i18n')).filter(f=>f!=='langs.js');
for(const f of langs)for(const w of words)assert.ok(read('js/i18n/'+f).includes(JSON.stringify(w)+':'),f+' '+w);
// 名前は、全員ぶんが言語ごとにそろっている（［全部, 前, 後ろ］）
const nc=vm.createContext({window:{}});vm.runInContext(read('js/i18n-names-world.js'),nc);const book=nc.window.SUIBU_WORLD_NAMES,named=JSON.parse(vm.runInContext('JSON.stringify(CHARACTERS.filter(c=>c.name).map(c=>[c.name,c.familyFirst]))',ctx));
assert.deepEqual(Object.keys(book).sort(),named.map(n=>n[0]).sort());
for(const [n,f] of named){assert.equal(!!book[n].f,!!f,n);for(const k of ['en','ko','zh-Hans','zh-Hant']){assert.equal(book[n][k].length,3,n+k);for(const t of book[n][k])assert.ok(t&&!/[ぁ-ヶ]/.test(t),n+k);}}
const en=read('js/i18n-en.js');for(const w of words)assert.ok(en.includes(JSON.stringify(w)+':'),'英語 '+w);
console.log('個性のある49人（'+ctx.report+'）／1年に1〜2人ずつ／同じ部で重ならない／12年と13年でひと回り／名前・希望・前の顔／ほかの100人のひと言300／'+(langs.length+1)+'言語の訳：確認済み');
