'use strict';
/* 本番の結果の画面：賞と当日の顔が先、講評は印と「押すと開く」、次へは下に固定。
   印は実際に言った講評とだけ組になり、採点・賞・講評の文は変わらないこと。全言語で日本語が残らないこと。 */
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const ui = read('js/ui.js'), html = read('index.html');
const between = (text, a, b) => { const i = text.indexOf(a), j = text.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, `見つからない：${a}`); return text.slice(i, j); };

const ctx = vm.createContext({console, Math, window: {}});
vm.runInContext(read('js/util.js').split('/* ===== 部員')[0], ctx);
for(const f of ['instruments.js', 'venues.js', 'scores.js']) vm.runInContext(read('js/' + f), ctx);
for(const f of [...html.matchAll(/js\/(pieces\/[\w-]+\.js)/g)].map(m => m[1])) vm.runInContext(read('js/' + f), ctx);
vm.runInContext(read('js/band.js'), ctx);
const run = code => JSON.parse(vm.runInContext(`JSON.stringify((()=>{${code}})())`, ctx));

// 印と講評の組。弱い部から強い部まで、審査員が言ったことだけが印になる
const out = run(`
  const cases = [], base = {score: {}, focus: {pitch: 1, rhythm: 1, tone: 1, expr: 1, balance: 1}, secs: {}, ceiling: 1, penalty: 0, fullness: 0, wrong: 0, cracks: 0, drift: 0, missingMel: [], lack: {pts: 0, miss: []}, disruption: 0, thin: 0, silent: false};
  const perf = {pieceId: Object.keys(PIECES)[0], interp: {tempo: 1, dyn: 1, rub: 1}, bandE: .7, cohesion: .7, jitter: 0};
  const keep = worstSec; worstSec = () => null;
  for(const v of [10, 40, 65, 71, 80, 95]) for(const x of [{}, {wrong: 6}, {thin: 8}, {fullness: 3}, {disruption: 5}, {missingMel: ['a']}, {lack: {pts: 3, miss: ['fl', 'low', 'sax']}}]){
    const a = {...base, ...x, score: {pitch: v, rhythm: Math.min(100, v + 5), tone: v, expr: Math.max(0, v - 6), balance: v}};
    const j = judge(perf, a, 'pref'), set = judge(perf, {...a, score: {...a.score, pitch: 30}}, 'pref');
    cases.push({v, x: Object.keys(x)[0] || '', j, m: judgeMarks(j), two: mergeJudges(set, j, 'pref', SET_W), tm: judgeMarks(mergeJudges(set, j, 'pref', SET_W))});
  }
  worstSec = keep; return cases;`.replace('SET_W', '.4').replace('SET_W', '.4'));
const said = {pitch: /音程がよく合い|音程にばらつき/, rhythm: /縦の線/, tone: /芯のある音色|音の出だしが不安定/, expr: /歌心が|音楽の流れに|音楽が平板/, balance: /旋律がよく聞こえ|旋律が埋もれ/, thick: /厚みのある響きに/, mel: /パートの旋律が聞こえにくく/, read: /譜面が手の内/, lineup: /不安定な奏者/, size: /響きの厚みはまだ|響きに厚みが出て/, lead: /指揮の拍/};
for(const c of out){
  const text = c.j.judges.map(x => x.comment).join('');
  for(const k of [...c.m.good, ...c.m.next]) assert.match(text, said[k], `${c.v}点で言っていない印：${k}`);
  for(const j of [c.m, c.tm]) assert.equal(j.good.filter(k => j.next.includes(k)).length, 0, '同じ力が両方に出ない');
  if(c.v >= 80) assert.equal(c.m.next.filter(k => !['read', 'size', 'lineup', 'mel'].includes(k) && k !== 'expr').length, 0);
  if(c.v <= 40) assert.equal(c.m.good.filter(k => k !== 'thick').length, 0);
  if(c.x === 'wrong') assert.ok(c.m.next.includes('read'));
  if(c.x === 'thin') assert.ok(c.m.next.includes('size'));
  if(c.x === 'disruption') assert.ok(c.m.next.includes('lineup'));
  if(c.x === 'fullness') assert.ok(c.m.good.includes('thick'));
  // いない楽器は、印では責めない（講評の文だけ）
  if(c.x === 'lack') assert.match(text, /などがいないため/);
}
// 印のない前の結果（更新の前に出た結果）も、そのまま読める
assert.deepEqual(run(`return judgeMarks({judges: [{score: 70, comment: 'a'}, {score: 60, comment: 'b'}]});`), {good: [], next: []});

// 画面：賞と顔 → 印 → 講評（たたむ）→ 録音。次へは1つだけ、固定の場所に
const card = between(ui, 'function renderStageResult(w, ev){', '\nconst playRecButton');
const contest = card.slice(card.indexOf('const j = p.judge'));
const order = ['class="result-hero"', 'class="stamp"', 'crewHtml(crew, ', 'class="result-marks"', 'class="judge-more"', 'class="judges"', 'result-listen', 'result-actions'].map(x => contest.indexOf(x));
assert.deepEqual(order, order.slice().sort((a, b) => a - b)); assert.ok(order.every(x => x >= 0));
assert.match(contest, /U\.judgeOpen === p\.recId \|\| !marked \? ' open' : ''/);
assert.equal((ui.match(/class="transport result-actions"/g) || []).length, 3);
assert.match(html, /\.tabbed \.result-actions\{position:fixed/);
assert.match(html, /\.tabbed:has\(\.mini:not\(\[hidden\]\)\) \.result-actions\{bottom/);
// 顔は録音の写しから描き、セーブへ足さない
assert.match(ui, /const stageCrew = p => \(S\.recs\.find\(r => r\.id === p\.recId\)\?\.snap\.members/);
assert.doesNotMatch(read('js/game.js'), /judgeOpen|stageCrew/);
// 顔の並び：重ならず、スマホの枠（290px）に収まり、最後の段が1人だけにならない
const crewCtx = vm.createContext({Math, hash: (...a) => vm.runInContext(`hash(${a.map(x => JSON.stringify(x)).join(',')})`, ctx)});
vm.runInContext(between(ui, 'const awardMood', 'function crewHtml('), crewCtx);
const crew = code => JSON.parse(vm.runInContext(`JSON.stringify(${code})`, crewCtx));
for(let n = 1; n <= 39; n++){
  const {size, gap, cols} = crew(`crewGrid(${n})`);
  assert.ok(gap >= 4 && cols * size + (cols - 1) * gap <= 290, `${n}人が1段に収まらない`);
  assert.ok(Math.floor((290 + gap) / (size + gap)) >= cols);
  if(n > 1) assert.ok(n % cols !== 1 || cols === 1, `${n}人の最後の段が1人だけ`);
}
assert.doesNotMatch(html.match(/\.stage-crew[^\n]*\n[^\n]*/)[0], /margin:[^;}]*-/);
// 表情：賞に合わせる。銅賞に笑った顔を混ぜない。だれが違う笑い方かは、描き直しても変わらない
assert.deepEqual(['gold', 'silver', 'bronze'].map(a => crew(`awardMood('${a}')`)), ['joy', 'smile', 'regret']);
assert.equal(crew(`awardMood('gold', true)`), 'smile');
const moods = m => Array.from({length: 400}, (_, i) => crew(`crewMood({id: 'm2026-j${i}-ab12'}, '${m}')`));
assert.ok(moods('regret').every(x => x === 'regret'));
assert.ok(moods('joy').filter(x => x === 'joy').length > 320 && moods('joy').includes('smile'));
assert.ok(moods('smile').filter(x => x === 'smile').length > 260);
assert.deepEqual(moods('joy'), moods('joy'));
// 表情の絵は、原画の全部の枚数ぶんそろっていて、並びが同じ。原画は変えない
const faceDir = path.join(root, 'img/faces'), sheets = JSON.parse(fs.readFileSync(path.join(faceDir, 'manifest.json'), 'utf8')).sheets;
const art = JSON.parse(fs.readFileSync(path.join(root, '../design/face-moods/manifest.json'), 'utf8'));
assert.equal(art.length, sheets.length * 3);
for(const s of sheets) for(const mood of ['joy', 'smile', 'regret']){
  const a = art.find(x => x.file === `${mood}-${s.file}`), file = path.join(faceDir, 'moods', a.file);
  assert.equal(a.width / s.cols, a.height / s.rows); assert.ok(a.width / s.cols >= 48 * 3);
  assert.equal(fs.statSync(file).size, a.bytes); assert.ok(a.bytes <= 100000);
  assert.equal(fs.statSync(path.join(faceDir, s.file)).size, s.bytes, '原画が変わった');
}
// 賞の名前を、印のすぐ下でくり返さない
assert.doesNotMatch(contest.match(/const headTxt = .*/)[0], /[金銀銅]賞/);

// 訳：結果の画面に出る文が、どの言語でも日本語のまま残らない
const labels = run('return Object.values(MARK_LABEL);'), secs = run('return SECTIONS.map(s => s.name);');
const texts = new Set([...labels, 'よかった所', '次の課題', '審査員の講評', 'いつも以上の音', '緊張で頭が真っ白に', 'ステージに立った25人', '課題曲 50.7点', '自由曲 76点', '66.0点', '大事な本番', 'A部門', 'B部門', '代表', '聴く', 'もう一度聴く', '本番の録音', '演奏の出来', '点',
  ...['2分音符', '付点4分音符', '♩', '♪'].flatMap(b => [`あなたの指揮 ${b}=128、安定度84%（おまかせより+1.2点）`, `あなたの指揮 ${b}=96、安定度70%（おまかせより−0.4点）`, `あなたの指揮 ${b}=96、安定度70%`]),
  ...[...contest.match(/const headTxt = .*/)[0].matchAll(/'([^']*[ぁ-ん][^']*)'/g)].map(m => m[1]), '支部大会への代表に選ばれた！', '全国大会への代表に選ばれた！', '県の代表に選ばれた！', '少人数で、ぴったり息が合った。', '少人数でもよく合っていた。', '少人数のむずかしさを知った。']);
for(const a of secs){ texts.add(`${a}がいないため、その受け持ちをほかの楽器で補っていました。この曲本来の響きには、まだ届いていません。`); for(const b of secs) if(a !== b) for(const e of ['', 'など']) texts.add(`${a}や${b}${e}がいないため、その受け持ちをほかの楽器で補っていました。この曲本来の響きには、まだ届いていません。`); }
for(const c of out) for(const x of [...c.j.judges, ...c.two.judges]) texts.add(x.comment);
const langs = (() => { const c = {window: {}}; vm.runInNewContext(read('js/i18n/langs.js'), c); return Object.keys(c.window.SUIBU_LANGS).length && Array.isArray(c.window.SUIBU_LANGS) ? c.window.SUIBU_LANGS : Object.keys(c.window.SUIBU_LANGS); })();
let left = 0;
for(const lang of ['en', ...langs]){
  const storage = new Map([['suibu-language-v1', lang]]), handlers = {};
  const t = vm.createContext({console, Map, Set, WeakMap, RegExp, String, Number, Object, Array, CustomEvent: class{}, Node: {TEXT_NODE: 3, ELEMENT_NODE: 1}, NodeFilter: {SHOW_ELEMENT: 1, SHOW_TEXT: 4}, CanvasRenderingContext2D: class{}, MutationObserver: class{observe(){} disconnect(){}}, navigator: {language: lang}, localStorage: {getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v)},
    document: {readyState: 'loading', body: {nodeType: 1, closest: () => false, hasAttribute: () => false, isConnected: true}, documentElement: {lang: 'ja'}, createTreeWalker: () => ({nextNode: () => null}), querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, addEventListener: (k, f) => { handlers[k] = f; }, dispatchEvent(){}, write(){}, createElement: () => ({style: {}, setAttribute(){}, append(){}}), head: {append(){}}}, addEventListener(){}, dispatchEvent(){}, requestAnimationFrame: () => 1});
  t.window = t;
  for(const f of ['i18n-en.js', 'i18n-names.js', 'i18n-names-ko.js', 'i18n/langs.js', ...(lang === 'en' ? [] : [`i18n/${lang}.js`]), 'i18n.js']) vm.runInContext(read('js/' + f), t);
  handlers.DOMContentLoaded?.(); t.SuibuLanguage.set(lang);
  for(const x of texts){ const u = t.SuibuLanguage.text(x); if(/[ぁ-んァ-ヶ]/.test(u)){ left++; if(left <= 12) console.log(lang, x, '→', u); } }
}
assert.equal(left, 0, `日本語が残った文 ${left}件`);
console.log(`結果の画面（賞と顔・印・講評・次へ）と ${texts.size}文 × ${langs.length + 1}言語：OK`);
