'use strict';
/* 今週の画面：部員の話（できごと・相談・行事）が先頭で、顔つきで出ること。
   はじめの案内：光る金のボタンが一度に1つで、次に押すものだけを指すこと。 */
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const ui = read('js/ui.js'), guide = read('js/onboarding.js'), html = read('index.html');
const between = (text, a, b) => { const i = text.indexOf(a), j = text.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, `見つからない：${a}`); return text.slice(i, j); };

// 並び：話 → 副顧問のひと言 → 先週の成果・今週の予定 → 練習の指示
const body = between(ui, "  // 部員の話（できごと・相談・行事）は", "\nfunction updateOutingSelection");
assert.match(body, /story\.length \? `<div class="week-story">/);
assert.equal((body.match(/w\.innerHTML = page\(\)/g) || []).length, 2);
assert.doesNotMatch(body, /parts\.push\(`<div class="(episode|consult-result|outing-result)/);
for(const kind of ['episode consult must', 'episode consult"', 'episode outing', 'outing-result']) assert.ok(body.includes('story.push(') && body.includes(kind), kind);
assert.match(between(ui, 'function renderAdvisor()', '\nfunction renderWeekBody'), /:scope>\.week-story,:scope>\.result'[\s\S]*insertAdjacentHTML\('afterend'/);

// できごとの顔は本人のもの。結果の顔はセーブへ足さない
assert.match(body, /\[epv\.m, epv\.o\]\.filter\(Boolean\)/);
assert.match(body, /data-story-member=/);
assert.match(ui, /U\.epResult = \{key: episodeResultKey\(\), ids\}/);
assert.doesNotMatch(read('js/game.js'), /epResult/);

// 週が進んだら先頭へ。答えのボタンがかくれるときも、顔は画面の上に残す
const screen = {y: 0, card: {top: 290, bottom: 700}, foot: 697, narrow: true};
const ctx = vm.createContext({assert, console, Math, innerHeight: 812, narrow: {get matches(){ return screen.narrow; }}, tabHidden: () => false,
  scrollTo: (x, y) => { screen.y = y; }, getComputedStyle: () => ({position: 'fixed'}),
  $: () => screen.card && {getBoundingClientRect: () => screen.card},
  document: {querySelectorAll: () => [{getBoundingClientRect: () => ({top: screen.foot})}, {getBoundingClientRect: () => ({top: 751})}]}});
vm.runInContext(between(ui, 'function revealWeek()', '\n// 選ぶ間は'), ctx);
const reveal = c => { Object.assign(screen, {y: 999}, c); vm.runInContext('revealWeek()', ctx); return screen.y; };
assert.equal(reveal({card: {top: 290, bottom: 640}}), 0);
assert.equal(reveal({card: {top: 290, bottom: 720}}), 31);
assert.equal(reveal({card: {top: 290, bottom: 1400}}), 278);
assert.equal(reveal({card: null}), 0);
assert.equal(reveal({card: {top: 290, bottom: 1400}, narrow: false}), 0);
for(const act of ['practice', 'practicemany', 'test', 'next']) assert.match(ui.slice(ui.indexOf(`else if(act === '${act}')`)).slice(0, 1400), /revealWeek\(\)/, act);

// 部の節目は数字を出さず、同じ週のぶんを1枚にまとめる
const mile = between(ui, 'if(S.mileUp?.length){', '\n}');
assert.equal((mile.match(/fxShow\(/g) || []).length, 1);
assert.doesNotMatch(mile, /\$\{x\.at\}/);

// 案内：段階ごとに、先に押すボタンを1つだけ決める
const g = vm.createContext({assert, console, localStorage: {getItem: () => null, setItem(){}}, narrow: {matches: true}, document: {querySelector: () => null, querySelectorAll: () => []}});
vm.runInContext(`const U={tab:'week'};let S={recruitSeed:1,pending:null};let step=0,drawn=0;const startYearOf=()=>2026,foundingYear=()=>true;`, g);
vm.runInContext(guide.replace(/function onboardingStep\(/, 'function realStep('), g);
vm.runInContext(`
var onboardingStep=()=>step,renderGuide=()=>{drawn++;};
U.onboarding={club:onboardingClub(S),active:true,heard:false};
step=0;assert.equal(onboardingLead(),true);
U.onboardingGo=onboardingGoKey();assert.equal(onboardingLead(),false);
// 次の段階では、また先生のボタンから
step=1;assert.equal(onboardingLead(),true);assert.equal(onboardingTarget(),true);
U.onboardingGo=onboardingGoKey();assert.equal(onboardingLead(),false);assert.equal(onboardingTarget(),true);
// 聴きはじめたら、その曲の「決める」へ
onboardingListened('pomp');assert.equal(onboardingTarget(),false);assert.equal(U.onboardingPiece,'pomp');assert.equal(drawn,1);
// 練習の段階は、スマホでは進めるボタンだけ。広い画面では先生のボタンから
step=2;assert.equal(onboardingLead(),false);narrow.matches=false;assert.equal(onboardingLead(),true);narrow.matches=true;
step=3;assert.equal(onboardingLead(),true);
step=4;assert.equal(onboardingLead(),false);U.tab='play';assert.equal(onboardingLead(),true);
U.tab='members';assert.equal(onboardingLead(),false);U.tab='week';
step='overview';assert.equal(onboardingLead(),false);
step=0;S.pending={};assert.equal(onboardingLead(),false);S.pending=null;
// 新しい部では、前の部で押したことを引きつがない
S={recruitSeed:2,pending:null};initOnboarding(S,true);assert.equal(U.onboardingPiece,null);assert.equal(onboardingLead(),true);
U.onboarding.active=false;assert.equal(onboardingLead(),false);assert.equal(onboardingTarget(),false);assert.equal(onboardingGrowth(),null);
`, g);
assert.match(html, /\.onboarding-lead :is\([^)]*\.asg-actions[^)]*\.stage-actions[^)]*\.rehearsal-actions/);
// 案内の文は、実際のボタンの名前を指す
assert.ok(guide.includes('「この内容で1週間すすめる」を押すと') && ui.includes('>この内容で1週間すすめる</button>'));
console.log('今週の並び・できごとの顔・先頭へ戻す・節目の知らせ・案内の光る1つ：OK');
