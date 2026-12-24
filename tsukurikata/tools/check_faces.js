'use strict';
/* 39人の顔の内訳・名前との対応・旧セーブを変えないことを確かめる。 */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..'),ctx=vm.createContext({URL,document:{currentScript:{src:'http://local/js/faces.js'}},console});
for(const file of ['util.js','instruments.js','band.js','face-cast.js','faces.js'])vm.runInContext(fs.readFileSync(path.join(root,'js',file),'utf8'),ctx);
vm.runInContext(`
if(FACE_CAST.cast.length!==100||Faces.catalog.length!==149)throw Error('100人と、個性のある49人でない');
if(Faces.catalog.some((f,i)=>f.base!==i))throw Error('番号の順でない');
if(Faces.catalog.filter(f=>f.base<39&&f.style==='female'&&f.standout).length!==8)throw Error('かわいい女子が8人でない');
if(Faces.catalog.filter(f=>f.base<39&&f.style==='male'&&f.standout).length!==1)throw Error('かっこいい男子が1人でない');
if(Faces.catalog.filter(f=>f.base<39&&!f.standout).length!==30)throw Error('自然な顔立ちの30人でない');
if(new Set(FACE_CAST.cast.map(f=>f.sheet+':'+f.cell)).size!==100)throw Error('原画が重複');
// 名前を作る処理は、比率を入れる前と同じ。既存名も変更しない。
function originalName(used,...seed){for(let k=0;k<50;k++){const n=SURNAMES[Math.floor(hash(...seed,'s',k)*SURNAMES.length)]+' '+GIVEN[Math.floor(hash(...seed,'g',k)*GIVEN.length)];if(!used.has(n)){used.add(n);return n;}}return '新入部員';}
const a=new Set(),b=new Set();for(let i=1;i<=200;i++)if(makeName(a,'recruit',2026,i)!==originalName(b,'recruit',2026,i))throw Error('名前生成が元に戻っていない');
for(const name of GIVEN_FEMALE)if(Faces.features({id:'m2026-n5',name:'佐藤 '+name}).style!=='female')throw Error(name+'に男性の顔');
for(const name of GIVEN_MALE)if(Faces.features({id:'m2026-n1',name:'佐藤 '+name}).style!=='male')throw Error(name+'に女性の顔');
const old={id:'m2026-n5',name:'佐藤 陽菜',grade:1,sta:90},before=JSON.stringify(old),first=Faces.features(old);
if(first!==Faces.features({...old,grade:3}))throw Error('進級で顔が変わった');
for(const size of [26,32,36,54,88,112]){const html=Faces.image(old,size);if(!html.includes('data-presentation="female"')||/<svg|blob:|data:image/.test(html))throw Error('原画の表示でない');}
// 学年で顔と全身の絵が変わり、同じ子の絵のまま。学年の分からない子は1年の絵
const num=String(first.base).padStart(3,'0');
for(const grade of [1,2,3]){
  const m={...old,grade},body=memberBody(m,200),row=(grade-1)*50;
  // 小さい顔は縮めてある絵（縦が学年）、大きい顔は学年ごとの絵
  for(const [size,file,y] of [[36,'s'+num+'.webp',row],[48,'s'+num+'.webp',row],[104,'f'+num+'-'+grade+'.webp',0]]){
    const face=Faces.image(m,size),joy=Faces.image(m,size,{mood:'joy'}),regret=Faces.image(m,size,{mood:'regret'});
    if(!face.includes(file)||!face.includes('background-position:0% '+y+'%'))throw Error('学年の顔でない');
    if(!joy.includes('background-position:50% '+y+'%')||!regret.includes('background-position:100% '+y+'%'))throw Error('表情の絵でない');
  }
  if(!body.includes('b'+num+'.webp')||!body.includes('background-position:'+(grade-1)*50+'% 0'))throw Error('学年の全身でない');
}
if(!Faces.image({...old,grade:undefined},88).includes('f'+num+'-1.webp')||!memberBody({...old,grade:3},100,{grade:1}).includes('data-grade="1"'))throw Error('学年の指定');
if(JSON.stringify(old)!==before)throw Error('前の部員を変更した');
for(let i=0;i<1000;i++)Faces.features({id:'old-save-'+i,name:'佐藤 陽菜'});if(Faces.cacheSize()>256)throw Error('キャッシュが増え続ける');
`,ctx);
// 149人ぶんの絵がそろっていて、記録と同じ。顔は3学年×3表情、全身は3学年
const art=JSON.parse(fs.readFileSync(path.join(root,'../design/people/manifest.json'),'utf8')),dir=path.join(root,'img/people');
assert.deepEqual(art.map(x=>x.base),Array.from({length:149},(_,i)=>i));
const files=new Set();let bytes=0;
for(const x of art){
  assert.equal(x.faces.length,3);
  for(const f of [...x.faces,x.small,x.body]){files.add(f.file);bytes+=f.bytes;assert.equal(fs.statSync(path.join(dir,f.file)).size,f.bytes,f.file);}
  for(const f of x.faces)assert.deepEqual([f.width,f.height],[792,264]);
  assert.deepEqual([x.small.width,x.small.height],[384,384]);
  assert.deepEqual([x.body.width,x.body.height],[990,792]);
  assert.ok(Math.min(...x.heights)>.85,'全身が途中で切れている: '+x.base);
}
assert.deepEqual(fs.readdirSync(dir).filter(f=>f.endsWith('.webp')).sort(),[...files].sort(),'使わない絵が残っている');
// 全身の背景を抜いたぶん（約1.8MB）と、個性のある23人のぶん（約4MB）、上限を17MBから上げた（2026年12月22日）。いろいろな国の26人のぶん（約5MB）でさらに上げた（12月24日）
assert.ok(bytes<27.5e6,'絵が大きすぎる');
console.log(`149人の絵（3学年の顔と表情・全身、${(bytes/1e6).toFixed(1)}MB）／元の39人の内訳維持／名前生成／名前と顔の対応／旧セーブ不変／キャッシュ：確認済み`);
const ui=fs.readFileSync(path.join(root,'js/ui.js'),'utf8');vm.runInContext(ui.slice(ui.indexOf('const RANKS ='),ui.indexOf('// up：')),ctx);
for(const [v,r] of [[-10,'G'],[0,'G'],[19,'G'],[20,'F'],[89,'A'],[90,'S'],[101,'S']])assert.equal(vm.runInContext('rankOf('+v+')',ctx),r);
console.log('ランクの境界：確認済み');
