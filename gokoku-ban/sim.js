/* AI 同士の自動対戦。node gokoku-ban/sim.js [局数] */
const B = require('./engine.js');
const N = +process.argv[2] || 300;
const win = [0, 0, 0, 0, 0], type = {}, lineWin = [0, 0, 0], linePick = [0, 0, 0];
let turns = 0, stall = 0, betrayals = 0, allies = 0, falls = 0, starve = 0, seatWin = [0,0,0,0,0];
const lens = [];
for (let g = 0; g < N; g++) {
  const s = B.newGame({ seed: g * 7919 + 13 });
  s.auto = true;
  const picks = [0, 1, 2, 3, 4].map((n) => B.aiPickPos(s, n));
  B.placeCaps(s, picks);
  picks.forEach((p) => linePick[p]++);
  let maxGap = 0, last = 1;
  while (s.phase !== 'over') {
    const plans = [0, 1, 2, 3, 4].map((n) => (s.nations[n].alive ? B.planAI(s, n) : null));
    B.resolveTurn(s, plans);
    if (s.lastCapture === s.turn - 1 || s.lastCapture === s.turn) { maxGap = Math.max(maxGap, s.turn - last); last = s.turn; }
  }
  maxGap = Math.max(maxGap, s.turn - last);
  if (maxGap >= 5) stall++;
  win[s.winner]++; type[s.winType] = (type[s.winType] || 0) + 1;
  lineWin[s.nations[s.winner].pos]++;
  seatWin[s.seat.indexOf(s.winner)]++;
  turns += s.turn; lens.push(s.turn);
  for (const l of s.log) { if (l.k === 'betray') betrayals++; if (/同盟を結んだ/.test(l.t)) allies++; if (l.k === 'fall' && /落ち/.test(l.t)) falls++; if (/食料が尽き/.test(l.t)) starve++; }
}
const pct = (x) => ((100 * x) / N).toFixed(1) + '%';
const hist={}; lens.forEach(l=>{const b=l>16?'満了':l<=8?'〜8':l<=12?'9〜12':'13〜16'; hist[b]=(hist[b]||0)+1});
console.log('長さ', hist);
console.log('局数', N, '平均手番', (turns / N).toFixed(1), '最短', Math.min(...lens), '最長', Math.max(...lens));
console.log('国別勝率', B.NAT.map((p, i) => p.short + ' ' + pct(win[i])).join('  '));
console.log('席別勝率', seatWin.map(pct).join(' '));
console.log('勝ち方', type);
console.log('都の位置 選ばれた(内/中/外)', linePick, ' 勝者の位置', lineWin, ' 勝率(内/中/外)', lineWin.map((w, i) => (w / linePick[i] * 100).toFixed(1) + '%').join(' '));
console.log('膠着(5手番以上奪取なし)の局', pct(stall), ' 1局あたり 裏切り', (betrayals / N).toFixed(2), '同盟', (allies / N).toFixed(2), '都落ち/滅亡', (falls / N).toFixed(2), '飢え', (starve / N).toFixed(2));
