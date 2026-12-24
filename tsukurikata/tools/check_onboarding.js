'use strict';
/* 案内の再開と中止、旧セーブの扱い、実際の練習と案内の対応を確かめる。 */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),stored=new Map(),report={};
const ctx=vm.createContext({console,assert,report,U:{},localStorage:{getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v)}});
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),pieces=[...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js/g)].map(m=>m[1]);
for(const f of ['util','instruments','venues','scores',...pieces,'band','game','onboarding'])vm.runInContext(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8'),ctx,{filename:f+'.js'});
vm.runInContext(`
let s=freshState(2026),original=JSON.stringify(s);
initOnboarding(s,true);assert.equal(U.onboarding.active,true);assert.equal(onboardingStep(s),0);assert.equal(JSON.stringify(s),original);
s=assignRecruits(s,autoAssign(s));assert.equal(onboardingStep(s),1);
s=choosePiece(s,'galop');assert.equal(onboardingStep(s),2);
const atPractice=JSON.stringify(s);onboardingCopy(2);saveOnboarding();assert.equal(JSON.stringify(s),atPractice);
// 練習のあとは、聴き比べをはさまず、そのまま最初の本番へ
s=practiceWeek(s);assert.equal(onboardingStep(s),3);assert.equal(eventAt(s,s.week).kind,'concert');
assert.equal(ONBOARD_STEPS.length,4);assert.equal(ONBOARD_STEPS[3][1],'本番');for(const k of [0,1,2,3])assert.ok(onboardingCopy(k).title&&onboardingCopy(k).action);assert.equal(onboardingCopy(4),undefined);
let S=s;const narrow={matches:true},renderGuide=()=>{};
// 前の版で残した印（heard）があっても、続きから読める
localStorage.setItem(ONBOARD_KEY,JSON.stringify({club:onboardingClub(s),active:true,heard:true}));
initOnboarding(s,false);assert.equal(U.onboarding.active,true);assert.equal('heard' in U.onboarding,false);assert.equal(onboardingStep(s),3);
U.onboarding.active=false;saveOnboarding();initOnboarding(s,false);assert.equal(U.onboarding.active,false);
// まだゲームを保存する前に閉じて、別の種で開き直してもスキップを保つ。
let fresh=freshState(2026);initOnboarding(fresh,true);assert.equal(U.onboarding.active,false);
initOnboarding(fresh,false,true);assert.equal(U.onboarding.active,true);
// 別の部の保存や、すでに遊んでいるセーブは勝手に案内を始めない。
let existing=freshState(2026);existing=choosePiece(assignRecruits(existing,autoAssign(existing)),'galop');existing.week=4;
original=JSON.stringify(existing);initOnboarding(existing,false);assert.equal(U.onboarding.active,false);assert.equal(JSON.stringify(existing),original);
assert.equal(onboardingStep(existing),'overview');
existing.year++;existing.week=0;assert.equal(onboardingStep(existing),'overview');
// 端末の保存が使えなくても、部の保存内容には案内を追加しない。
localStorage.getItem=()=>{throw Error('保存できない端末');};localStorage.setItem=()=>{throw Error('保存できない端末');};
assert.doesNotThrow(()=>initOnboarding(s,true));assert.equal(U.onboarding.active,true);
assert.equal('onboarding' in s,false);assert.equal('heard' in s,false);
// 全員を控えにした場合は、無音を聴かせず、部員の席を決める操作へ戻す。
const firstRow={},document={querySelector:()=>firstRow};let destination=null,focused=null;
const setTab=tab=>{destination=tab;};onboardingFocus=el=>{focused=el;};
S=clone(s);for(const m of S.members)m.seat=null;
U.onboarding={club:onboardingClub(S),active:true};U.tab='week';onboardingAction('next');
assert.equal(destination,'members');assert.equal(focused,firstRow);
report.noSeatRecovery=true;report.steps=[0,1,2,3];report.resume=true;report.skip=true;report.oldSave=true;report.blockedStorage=true;
`,ctx);
console.log(JSON.stringify(report,null,2));
