'use strict';
/* 部員100人と、個性のある23人（band.js の CHARACTERS）の顔と全身。1人ずつ1年・2年・3年の絵があり、学年が上がると少しずつ変わる。
   名前はこの作品の配役表に合わせ、顔の情報をセーブに足さない。絵は tools/build_people.py で作る。 */
const Faces=(()=>{
const root=new URL('../img/people/',document.currentScript.src).href;
// 個性のある23人は番号100から。くじの候補には入れず、idで決まった子だけがこの顔になる
const atlas=[...FACE_CAST.cast,...CHARACTERS.map(({base,style})=>Object.freeze({base,style,standout:true}))],ART='3',SMALL=48,STAMP=96;
const pools=Object.fromEntries(['female','male'].map(style=>[style,FACE_CAST.cast.filter(face=>face.style===style).sort((a,b)=>hash('portrait-cast-v2',a.base)-hash('portrait-cast-v2',b.base))]));
const legacyPools=Object.fromEntries(['female','male'].map(style=>[style,pools[style].filter(face=>face.base<39)]));
const draws=new Map();
const featuresCache=new Map();
const stageImages=new Map(),stageStamps=new Map();
function features(member){
  const m=typeof member==='object'?member:{id:String(member)},own=characterOf(m);
  if(own)return atlas[own.base];
  const id=String(m.id),style=namePresentation(m),key=id+'|'+style;
  if(featuresCache.has(key))return featuresCache.get(key);
  const match=/-(?:j|n)(\d+)$/.exec(id),seq=match?Number(match[1]):null;
  const newer=/-(?:j|n)(\d+)-([0-9a-f]+)$/.exec(id);
  let pool=seq!==null?legacyPools[style]:pools[style];
  if(newer){
    const drawKey=newer[2]+'|'+style;
    if(!draws.has(drawKey)){
      if(draws.size>=32)draws.delete(draws.keys().next().value);
      draws.set(drawKey,pool.slice().sort((a,b)=>hash('cast100',drawKey,a.base)-hash('cast100',drawKey,b.base)));
    }
    pool=draws.get(drawKey);
  }
  // 昔のidは元の39人から同じ顔、新しいidはセーブごとに混ぜた100人から選ぶ。
  const index=newer?(Number(newer[1])-1)%pool.length:seq!==null&&seq>0?(seq-1)%pool.length:Math.floor(hash(id,'portrait-cast-v2',style)*pool.length);
  const face=Object.freeze({...pool[index%pool.length]});
  if(featuresCache.size>=256)featuresCache.delete(featuresCache.keys().next().value);
  featuresCache.set(key,face);return face;
}
const gradeOf=m=>Math.min(3,Math.max(1,Math.round(Number(m?.grade)||1)));
const faceFile=(face,grade)=>`${root}f${String(face.base).padStart(3,'0')}-${grade}.webp?v=${ART}`;
// 小さく出す顔は、なめらかに縮めてある絵を使う（横に表情、縦に学年）
const smallFile=face=>`${root}s${String(face.base).padStart(3,'0')}.webp?v=${ART}`;
const bodyFile=face=>`${root}b${String(face.base).padStart(3,'0')}.webp?v=${ART}`;
// 1枚の中に、ふだん・うれしい・くやしいが横に並ぶ。ほほえみと疲れは、ふだんの顔を使う
const MOOD_AT={joy:1,regret:2};
function portrait(face,size,extra='',grade=1,mood='normal'){
  const small=size<=SMALL;
  return `<span class="member-face" aria-hidden="true" data-template="${face.base}" data-presentation="${face.style}" data-standout="${face.standout}" data-grade="${grade}" ${extra} style="--face-size:${size}px;background-image:url('${small?smallFile(face):faceFile(face,grade)}');background-size:300% ${small?300:100}%;background-position:${(MOOD_AT[mood]||0)*50}% ${small?(grade-1)*50:0}%"></span>`;
}
function image(member,size=36,options={}){
  const m=typeof member==='object'?member:{id:String(member)},mood=options.mood||((m.sta??100)<30?'tired':'normal');
  return portrait(features(m),size,`data-face="${esc(String(m.id))}" data-mood="${mood}"`,gradeOf(m),mood);
}
// 全身の絵。1枚の中に1年・2年・3年が並び、背の高さの差もそのまま出る
function body(member,height=240,options={}){
  const m=typeof member==='object'?member:{id:String(member)},grade=options.grade||gradeOf(m);
  return `<span class="member-body" aria-hidden="true" data-body="${esc(String(m.id))}" data-grade="${grade}" style="--body-height:${height}px;background-image:url('${bodyFile(features(m))}');background-position:${(grade-1)*50}% 0"></span>`;
}
// 舞台の顔は一度だけ読み、丸い小さな絵を作って毎フレーム使い回す。元の絵は丸い絵ができたら手放す。
function stageStamp(face,grade,mood='normal'){
  const key=face.base+'-'+grade+(MOOD_AT[mood]?'-'+mood:'');
  if(stageStamps.has(key))return stageStamps.get(key);
  let img=stageImages.get(key);
  if(!img){
    img=new Image();img.decoding='async';stageImages.set(key,img);
    img.onload=()=>document.dispatchEvent(new Event('facesready'));
    img.src=smallFile(face);
  }
  if(!img.complete||!img.naturalWidth)return null;
  const stamp=document.createElement('canvas');stamp.width=stamp.height=STAMP;
  const g=stamp.getContext('2d'),side=img.naturalHeight/3;
  g.imageSmoothingQuality='high';g.beginPath();g.arc(STAMP/2,STAMP/2,STAMP/2,0,Math.PI*2);g.clip();
  g.drawImage(img,(MOOD_AT[mood]||0)*side,(grade-1)*side,side,side,0,0,STAMP,STAMP);
  // 長く続けても増え続けないよう、古い学年の絵から捨てる
  if(stageStamps.size>=120)stageStamps.delete(stageStamps.keys().next().value);
  stageStamps.set(key,stamp);stageImages.delete(key);return stamp;
}
function draw(g,member,x,y,size,mood='normal'){
  const face=features(member),grade=gradeOf(member);
  // 表情の絵を読み終わるまでは、ふだんの顔を出しておく
  const stamp=stageStamp(face,grade,mood)||(mood!=='normal'&&stageStamp(face,grade));if(!stamp)return false;
  g.drawImage(stamp,x-size/2,y-size/2,size,size);return true;
}
return {image,draw,features,catalog:atlas,body,gradeOf,preview:(base,size=112,grade=1,mood='normal')=>portrait(atlas[base],size,'',grade,mood),fingerprint:member=>features(member).base,cacheSize:()=>featuresCache.size,stageCacheSize:()=>({images:stageImages.size,stamps:stageStamps.size})};
})();
const memberFace=(m,size,options)=>Faces.image(m,size,options);
const memberBody=(m,height,options)=>Faces.body(m,height,options);
