// 部の何年分かを、画面なしで早送りする（育成・評判・オーディションのバランスを見る）
//   node tsukurikata/tools/sim.js [年数] [方針] [曲] [メンバー]
//   例：node tsukurikata/tools/sim.js 5 auto galop best
// 方針は auto / basics / manual / focus、メンバーは all（全員出る）か best（オーディションでおすすめを選ぶ）
// focusは検証用。練習はおまかせのまま、毎週「今週の重点」だけを選ぶ（SIM_FOCUS=stat / sec でどちらかだけ、always で体力を見ずに毎週、worst はいちばん育っている所をわざと選ぶ）。
// manualは検証用。予定と今の力・譜読み・体力だけを見て、画面から選べる練習を指示する。
const fs = require('fs'), vm = require('vm'), path = require('path');
const [YEARS = '3', POL = 'auto', PIECE = 'galop', LINEUP = 'all'] = process.argv.slice(2);
// 比較のときだけ入部条件をそろえる。指定がなければ、これまでどおり毎回違う部で進める。
const simMath = Object.create(Math);
if(process.env.SIM_SEED){let seed=(Number(process.env.SIM_SEED)+Number(process.env.SIM_RUN||0))>>>0;simMath.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const ctx = vm.createContext({console, Math:simMath, JSON, Object, Array, Set, Map, WeakMap, Float32Array, Number, String, Error, Infinity, NaN, setTimeout,
  YEARS: +YEARS, POL, PIECE, LINEUP, FOCUS_MODE: process.env.SIM_FOCUS || 'mix'});
// 曲（js/pieces/*.js）は index.html に書いた順に読む
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const pieces = [...html.matchAll(/src="js\/(pieces\/[^"?]+)\.js(?:\?[^ "]*)?"/g)].map(m => m[1]);
for(const f of ['util', 'instruments', 'venues', 'scores', ...pieces, 'band', 'game'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'), ctx, {filename: f + '.js'});

// 検証用：重点の数字を変えて比べる（例 SIM_FOCUS_K=stat=1.5,sec=2.5）
if(process.env.SIM_FOCUS_K) vm.runInContext('Object.assign(FOCUS,' + JSON.stringify(Object.fromEntries(process.env.SIM_FOCUS_K.split(',').map(x => x.split('=')).map(([k, v]) => [k, +v]))) + ')', ctx);
vm.runInContext(`
let s = freshState(2026), guard = 0, done = 0;
const policy = POL === 'manual' || POL === 'focus' ? 'auto' : POL;
// 今の画面で見えるもの（今週の練習・部とパートのランク・体力・次の本番までの週）だけで重点を選ぶ。
const pickFocus = s => {
  // worst は確かめ用：いちばん育っている力・パートをわざと選ぶ
  const dir = FOCUS_MODE === 'worst' ? -1 : 1, mode = FOCUS_MODE === 'worst' ? 'mix' : FOCUS_MODE, ms = s.members, menus = ms.map(m => planFor(s, m));
  const staOf = list => list.reduce((a, m) => a + m.sta, 0) / (list.length || 1);
  const next = stageIn(s, 1);
  if(mode !== 'always'){
    // 本番の週と前の週は、体力が減っていたら重点を置かない
    if(next && staOf(ms) < 70) return null;
  }
  const group = menus.filter(id => id === 'tutti' || id === 'hall').length >= ms.length / 2;
  // 部でいちばん低い力（表現は、基礎が育ってから）
  const stat = () => STAT_KEYS.filter(k => k !== 'expr' || STAT_KEYS.every(b => bandAvg(s, b) >= 45)).sort((a, b) => (bandAvg(s, a) - bandAvg(s, b)) * dir)[0];
  const sec = () => {
    const secs = SECTIONS.map(x => ({id: x.id, ms: ms.filter((m, i) => secOf(m) === x.id && menus[i] !== 'rest')})).filter(x => x.ms.length && (mode === 'always' || staOf(x.ms) >= 45));
    if(!secs.length) return null;
    // 伸びしろの合計が大きいパート（人数が多く、まだ育っていないパート）
    const room = x => x.ms.reduce((a, m) => a + STAT_KEYS.reduce((v, k) => v + growRoom(m.stats[k]), 0), 0);
    return secs.sort((a, b) => (room(b) - room(a)) * dir)[0].id;
  };
  if(mode === 'stat') return stat();
  if(mode === 'sec') return sec();
  return group ? stat() : sec();
};
const manualPlan = s => {
  const next = stageIn(s, 3), left = next ? next.w : 99;
  const plan = Object.fromEntries(s.members.map(m => {
    let id = decideMenu(s, m);
    const rd = pieceShares(s).reduce((v,[pid,sh])=>v+sh*readMean(m,pid),0);
    // 読めてまとまった人は個別の課題へ。新しい子は同じ週でも合奏を続ける。
    if(id === 'tutti' && s.cohesion >= 95 && rd >= 98 && left !== 1) id = DRILL[statOrder(m)[0]];
    // 基礎の弱いうちはフレーズ練習が伸びにくい。先に基礎をそろえてから表現へ進む。
    if(id === 'phrase' && basicsOf(m) < 50) id = DRILL[statOrder(m,['pitch','rhythm','tone'])[0]];
    return [m.id, id];
  }));
  return plan;
};
const stat = () => ({部員: s.members.length, 評判: Math.round(s.rep), 平均: Math.round(STAT_KEYS.reduce((a, k) => a + bandAvg(s, k), 0) / 4),
  まとまり: Math.round(s.cohesion),
  譜読み: Math.round(s.pieceId ? readAvg(s, s.pieceId) : 0), 体力: Math.round(s.stamina), やる気: Math.round(s.morale), 顧問Lv: coachLevel(s)});
const grades = () => [1, 2, 3].map(g => { const ms = s.members.filter(m => m.grade === g); return g + '年' + ms.length + '人' + (ms.length ? '（平均' + Math.round(ms.reduce((a, m) => a + avgStat(m), 0) / ms.length) + '）' : ''); }).join(' ');
while(guard++ < 2000 && done < YEARS){
  if(recruitsDue(s) && !s.pending){ s = assignRecruits(s, autoAssign(s)); continue; }
  if(s.phase === 'choose'){ s = choosePiece(s, PIECE); s = setPolicy(s, policy); continue; }
  if(s.phase === 'chooseSet'){ s = chooseSetPiece(s, setOffer(s)[0]); continue; }
  if(s.phase === 'end'){ console.log('== ' + s.year + '年度の終わり ' + grades() + ' ' + JSON.stringify(stat())); s = autoWinter(s); s = setPolicy(s, policy); done++; continue; }
  if(s.pending){ s = finishStage(s); continue; }
  const ev = eventAt(s, s.week);
  if(ev && ev.kind === 'audition' && s.audition && !s.audition.decided){
    const out = LINEUP === 'best' ? recommendLineup(s) : new Set();
    console.log('  オーディション：' + seated(s).length + '人中 ' + (seated(s).length - out.size) + '人が出る（予想 ' + predictContest(s, out).avg.toFixed(1) + '点）');
    s = setLineup(s, out); continue;
  }
  if(ev && (ev.kind === 'concert' || ev.kind === 'contest')){
    s = beginStage(s);
    const p = s.pending;
    console.log(s.year + ' ' + wkShort(s.week) + ' ' + ev.title + '：' + (p.kind === 'concert' ? '出来 ' + Math.round(p.q) + '点' + (p.recruits ? '・入部 ' + p.recruits + '人' : '')
      : {gold: '金賞', silver: '銀賞', bronze: '銅賞'}[p.judge.award] + (p.judge.rep ? '（代表）' : '') + ' 平均' + p.judge.avg.toFixed(1)) + ' ' + JSON.stringify(stat()));
    continue;
  }
  if(ev && ev.kind === 'forced'){ s = practiceWeek(s, 'test'); continue; }
  if(s.episode){ s = resolveEpisode(s, episodeView(s)?.choices[0]?.k ?? 0); continue; }
  // 行事には、★のついた（行くと特に伸びる）部員から先に、選べるだけ連れて行く
  if(s.outing){ const v = outingView(s); const ms = v ? ss(s).slice().sort((a, b) => v.fit.has(b.id) - v.fit.has(a.id) || Math.random() - 0.5) : [];
    s = v ? resolveOuting(s, ms.slice(0, v.n).map(m => m.id)) : {...s, outing: null}; continue; }
  // 相談には、ふつうの顧問のように、どれかの答えを選ぶ
  if(s.consult){ const v = consultView(s); s = v ? resolveConsult(s, v.choices[Math.floor(Math.random() * v.choices.length)].k) : {...s, consult: null}; continue; }
  s.policy = policy;
  if(POL === 'focus'){ const f = pickFocus(s); if(f) s = setFocus(s, f); }
  s = practiceWeek(s, POL === 'manual' ? manualPlan(s) : undefined);
}
`, ctx);
// 確かめ用：SIM_DUMP にファイル名を渡すと、早送りした部の状態（日誌を含む）を書き出す（訳の取り残しの検査に使う）
if(process.env.SIM_DUMP) fs.writeFileSync(process.env.SIM_DUMP, vm.runInContext('JSON.stringify(s)', ctx));
