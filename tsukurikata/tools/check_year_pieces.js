// 曲は年度のはじめに自由曲1曲・A部門なら課題曲1曲だけ。途中で増やさず、定期演奏会もその年の曲で吹く
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const store={};
const ctx=vm.createContext({console,Math,JSON,Object,Array,Set,Map,WeakMap,Float32Array,Number,String,Error,Infinity,NaN,setTimeout,assert,
 localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}}});
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const pieces=[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js(?:\?[^ "]*)?"/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','scores',...pieces,'band','game'])
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),ctx,{filename:f+'.js'});
vm.runInContext(`
const finals=[];
let s=freshState(2026),guard=0,done=0,chosen=null;
// 2年目からA部門に出られるように、部員を足して進める
const fill=x=>{const y=clone(x),base=y.members[0];if(!base)return y;
 for(const seat of SEATS)if(y.members.length<20&&!y.members.some(m=>m.seat===seat.id))y.members.push({...clone(base),id:'add'+seat.id,name:'追加'+seat.id,originalName:'追加'+seat.id,seat:seat.id});
 return y;};
const same=()=>{if(!chosen||s.phase==='choose'||s.phase==='chooseSet')return;
 assert.equal(s.pieceId,chosen.piece,'自由曲が年度の途中で変わらない');assert.equal(s.setPiece||null,chosen.set,'課題曲が年度の途中で変わらない');};
while(guard++<4000&&done<4){
 if(recruitsDue(s)&&!s.pending){s=assignRecruits(s,autoAssign(s));continue;}
 if(s.phase==='choose'){if(s.year>2026)s=fill(s);s=choosePiece(s,'galop');chosen=null;if(s.phase==='week')chosen={piece:s.pieceId,set:null};continue;}
 if(s.phase==='chooseSet'){s=chooseSetPiece(s,setOffer(s)[0]);chosen={piece:s.pieceId,set:s.setPiece};continue;}
 same();
 if(s.phase==='end'){assert.equal(setActive(s),false,'定期演奏会のあとは2曲の練習をしない');s=autoWinter(s);done++;continue;}
 if(s.pending){s=finishStage(s);continue;}
 const ev=eventAt(s,s.week);
 if(ev&&ev.kind==='audition'&&s.audition&&!s.audition.decided){s=setLineup(s,new Set());continue;}
 if(ev&&(ev.kind==='concert'||ev.kind==='contest')){
  if(ev.final&&s.setPiece){assert.equal(setActive(s),true,'定期演奏会まで2曲の配分が続く');assert.equal(pieceShares(s).length,2);}
  s=beginStage(s);
  if(ev.final){const p=s.pending,first=p.setRecId&&s.recs.find(r=>r.id===p.setRecId),last=s.recs.find(r=>r.id===p.recId);
   finals.push({a:!!s.setPiece,first:first?.pieceId||null,last:last.pieceId});
   assert.equal(last.pieceId,chosen.piece,'定期演奏会の2曲目は自由曲');assert.equal(first?.pieceId||null,chosen.set,'定期演奏会の1曲目は課題曲、B部門はなし');}
  continue;
 }
 if(ev&&ev.kind==='forced'){s=practiceWeek(s,'test');continue;}
 if(s.episode){s=resolveEpisode(s,episodeView(s)?.choices[0]?.k??0);continue;}
 if(s.outing){const v=outingView(s);s=v?resolveOuting(s,ss(s).slice(0,v.n).map(m=>m.id)):{...s,outing:null};continue;}
 if(s.consult){const v=consultView(s);s=v?resolveConsult(s,v.choices[0].k):{...s,consult:null};continue;}
 s=practiceWeek(s);
}
assert.equal(finals.length,4);assert(finals.some(x=>x.a),'A部門の定期演奏会を確かめた');assert(finals.some(x=>!x.a),'B部門の定期演奏会を確かめた');
// 前のセーブ：曲を選ぶ途中ならその年の曲で続け、選び終えた別の曲はそのまま残す
const old=(o)=>{const x={...freshState(2026),phase:'week',week:24,pieceId:'galop',setPiece:'aida',contestPiece:'galop',finalWeek:26,autumnFrom:20,finalExtra:null,...o};save(x);return load();};
let a=old({chooseFinal:true});assert.equal(a.finalExtra,'aida');assert(!('chooseFinal' in a));assert.equal(setActive(a),true);
a=old({chooseFinal:'extra',pieceId:'aida'});assert.equal(a.finalExtra,null,'課題曲を定期演奏会の曲にしていた年は重ねない');assert.equal(setActive(a),false);
a=old({chooseFinal:false,pieceId:'largo',finalExtra:'galop'});assert.equal(a.pieceId,'largo');assert.equal(a.finalExtra,'galop');assert.equal(setActive(a),false);assert.equal(pieceShares(a).length,1);
a=old({chooseFinal:true,setPiece:null});assert.equal(a.finalExtra,null);
console.log(JSON.stringify(finals));
`,ctx);
console.log('自由曲と課題曲は1年に1曲ずつ／定期演奏会はその年の曲／前のセーブの移しかえ：確認済み');
