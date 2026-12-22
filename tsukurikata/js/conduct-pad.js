'use strict';
/* 指揮の操作面と、部員の反応（2026年12月、オーナーの「指揮モードをやりやすく楽しくしたい」）
   拍：光の丸が、曲の速さではずんで線に落ちる。落ちた所でタップする。先の拍は右から流れてくる。
   入りの合図：休んでいたパートが入る所・旋律を受け取る所では、その子の顔が流れてくる。合うと、舞台でうれしい顔になって光る。
   山場：大きく盛り上がる所は、金の大きな印。どれも同じタップでよく、別の操作は覚えなくてよい。
   見た目と手ごたえだけ。採点・部員の力・セーブには使わない（指揮の効きは、これまでどおり1打ごとの正確さだけで決まる）。 */

// 1打が何拍ぶんか。速い曲は1小節に1回だけ振る（曲の tap）
const cdStep = pf => PIECES[pf.pieceId]?.tap || 1;
// 部員が拍を保つための、曲の速さの情報（engine.js の BeatClock.start へ渡す）
const cdClockOpts = pf => ({step: cdStep(pf), to: pf.to, tm: b => tmAt(PIECES[pf.pieceId], b)});

/* ===== 入りの合図と山場 =====
   その日の楽譜（いる部員の持ち替えも済んだもの）から、合図を出すとうれしい所を選ぶ。顔はできるだけ別の部員にする */
function cdCues(perf, members){
  const pc = PIECES[perf.pieceId], step = cdStep(perf), from = perf.from, last = Math.ceil((perf.to - from) / step - 1e-6) - 1;
  const sec = 60 / bpmAt(pc, perf.interp?.tempo ?? 1, from) * step, rest = Math.max(3, Math.ceil(2.4 / sec)) * step;
  const at = b => Math.floor((b - from) / step + 0.02), list = [];
  const add = (b, weight, x) => { const j = at(b); if(j >= 2 && j < last) list.push({j, weight, ...x}); };
  const bySec = {};
  for(const n of [...perf.notes, ...perf.hits]) (bySec[n.sec] ||= []).push(n);
  for(const [id, notes] of Object.entries(bySec)){
    notes.sort((a, b) => a.b - b.b);
    let end = from, mel = from;
    for(const n of notes){
      const lead = n.role === 'mel' || n.solo, quiet = n.b - end;
      if(quiet >= rest) add(n.b, (lead ? 3 : n.role === 'cm' ? 2 : 1) + Math.min(1.5, quiet / (8 * step)), {sec: id});
      else if(lead && n.b - mel >= rest * 2) add(n.b, 2.4, {sec: id});
      end = Math.max(end, n.b + (n.db || 0));
      if(lead) mel = Math.max(mel, n.b + (n.db || 0));
    }
  }
  // フレーズの始まり：そこから旋律を吹くパート（続けて同じパートにならないよう、次のパートへ回す）
  let turn = 0;
  for(const [b, breath] of pc.phr?.at || []){
    if(b < from || b >= perf.to) continue;
    const lead = Object.keys(bySec).filter(id => bySec[id].some(n => n.role === 'mel' && n.b >= b - 0.05 && n.b < b + 2 * step));
    if(lead.length) add(b, 0.6 + 0.6 * breath, {sec: lead[turn++ % lead.length]});
  }
  // 山場：静かな所から、ぐっと大きくなって着く所
  const dyn = pc.dyn || [];
  dyn.forEach(([b, v], i) => {
    if(b < from || b >= perf.to || v < 0.78) return;
    let low = v; for(let q = i - 1; q >= 0 && b - dyn[q][0] <= 6 * step; q--) low = Math.min(low, dyn[q][1]);
    if(v - low >= 0.16) add(Math.ceil((b - from) / step - 0.02) * step + from, 3.2 + (v - low), {big: true});
  });
  // 近すぎるものは大事な方だけを残し、息をつく間をあける
  const out = [], room = Math.max(4, Math.ceil(3 / sec)), most = Math.max(2, Math.round(last / 9));
  for(const c of list.sort((a, b) => b.weight - a.weight || a.j - b.j)){
    if(out.length >= most) break;
    if(out.every(o => Math.abs(o.j - c.j) >= room)) out.push(c);
  }
  out.sort((a, b) => a.j - b.j);
  // その時に吹いている部員から、まだ顔の出ていない子を先に選ぶ
  const used = new Map();
  for(const c of out){
    if(c.big) continue;
    const b0 = from + c.j * step, on = new Set(bySec[c.sec].filter(n => n.b >= b0 - 0.05 && n.b < b0 + 2 * step).map(n => n.mid));
    const who = members.filter(m => on.has(m.id)).sort((a, b) => (used.get(a.id) || 0) - (used.get(b.id) || 0) || avgStats(b) - avgStats(a));
    c.m = who[0] || null; c.ids = who.map(m => m.id);
    if(c.m) used.set(c.m.id, (used.get(c.m.id) || 0) + 1);
  }
  return new Map(out.filter(c => c.big || c.m).map(c => [c.j, c]));
}

/* ===== いまどこにいるか =====
   表示は音の時計を読むだけで、指揮や判定の時計を動かさない。
   i：いまの打（演奏の最初が0。入りの合図は−）、f：次の打までの進み（0〜1）、marks：これから届く打（t は届く時刻） */
function cdCueState(now){
  if(CD.phase !== 'count' && CD.phase !== 'play') return null;
  const {from, to, meter} = CD.perf, step = cdStep(CD.perf), N = cdCountN(), count = CD.count;
  const beat = j => (((from + j * step) % meter) + meter) % meter + 1, last = Math.ceil((to - from) / step - 1e-6) - 1;
  let i, at;
  if(CD.phase === 'play'){
    at = j => CD.clock.timeOf(from + j * step);
    i = Math.floor((CD.clock.beatAt(now) - from) / step + 1e-9);
  } else {
    // はじめは、曲の速さで光がはずんでいる。叩きはじめたら、叩いた速さで続く
    const P = cdCountPeriod(), n = count.length, base = n ? cdCountBase(P) : CD.cueStart + P;
    at = j => base + (j + N) * P;
    i = Math.floor((now - base) / P + 1e-9) - N;
  }
  const t0 = at(i), f = clamp01((now - t0) / Math.max(0.05, at(i + 1) - t0)), marks = [];
  for(let j = i - 1; j <= i + 7; j++){
    // まだ1回も叩いていない間は、曲の始まりが決まらないので、数えるための光だけを流す
    const play = j >= 0 && (CD.phase === 'play' || count.length > 0);
    if(play && j > last) break;
    marks.push({j, t: at(j), beat: beat(j), play, cue: play ? CD.cues?.get(j) || null : null, hit: play ? CD.hits?.get(j) || null : count.length > j + N ? 'p' : null});
  }
  return {i, f, beat: beat(i), last, marks, count: count.length};
}

/* ===== 操作面を描く ===== */
function cdBuildPad(){
  const pc = PIECES[CD.perf.pieceId], step = cdStep(CD.perf), ti = CD.perf.interp?.tempo ?? 1;
  let fast = 9; for(let b = CD.perf.from; b < CD.perf.to; b += step) fast = Math.min(fast, 60 / bpmAt(pc, ti, b) * step);
  CD.flow = clamp(66 / fast, 64, 150);   // 1秒に流れる幅。どの曲でも、先の3〜4打が見える
  CD.sparks = []; CD.waves = []; CD.press = null; CD.size = '';
  $('#cdLevel').style.top = '50%';
}
function cdDrawPad(now){
  const cv = $('#cdFx'), q = cdCueState(now);
  if(!cv?.getContext) return;
  const box = cv.parentElement, boxW = box.clientWidth, boxH = box.clientHeight;
  if(!boxW || !boxH) return;
  // iPadの広い操作面では、光も顔も大きく描く
  const zoom = clamp(Math.min(boxH / 310, boxW / 351), 1, 1.7), W = boxW / zoom, H = boxH / zoom;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  if(cv.width !== Math.round(boxW * dpr) || cv.height !== Math.round(boxH * dpr)){ cv.width = Math.round(boxW * dpr); cv.height = Math.round(boxH * dpr); }
  const g = cv.getContext('2d');
  g.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0); g.clearRect(0, 0, W, H);
  if(!q) return;
  // 色は1秒に1回だけ読み直す（明るさの切り替えに合わせる）
  if(!CD.tok || now - CD.tokAt > 1 || now < CD.tokAt){ CD.tok = tok(); CD.tokAt = now; }
  const C = CD.tok, c = C.conduct, calm = cdCueCalm();
  const tight = H < 272, X = Math.round(Math.min(96, W * 0.25)), Y = tight ? 60 : 80, faceR = tight ? 16 : 19, faceY = Y + faceR + (tight ? 10 : 12);
  const size = tight + '|' + zoom.toFixed(2);
  if(CD.size !== size){ CD.size = size; box.classList.toggle('tight', tight); box.style.setProperty('--zoom', zoom.toFixed(2)); }
  const near = q.marks.find(m => m.j === q.i), next = q.marks.find(m => m.j === q.i + 1);
  const hit = q.f < 0.14 || (next && next.t - now < 0.03);
  $('#cdPad').classList.toggle('on-beat', hit && (CD.phase === 'play' || q.marks.length > 0));
  // 線
  const line = g.createLinearGradient(0, 0, W, 0); line.addColorStop(0, 'transparent'); line.addColorStop(0.16, c.rule); line.addColorStop(0.9, c.rule); line.addColorStop(1, 'transparent');
  g.strokeStyle = line; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, Y); g.lineTo(W, Y); g.stroke();
  // これから届く拍
  for(const m of q.marks){
    const d = m.j - q.i, x = calm ? X + d * 58 : X + (m.t - now) * CD.flow;
    if(x < -30 || x > W + 30 || (calm && d < 1)) continue;
    const past = m.t < now - 0.001, fade = past ? clamp01(1 - (now - m.t) / 0.45) : clamp01((W - x) / 40);
    if(fade <= 0) continue;
    const down = m.beat === 1 && cdStep(CD.perf) === 1;
    g.globalAlpha = fade * (m.play || q.count === 0 || m.j < 0 ? 1 : 0.8);
    if(m.cue?.big) cdDrawBig(g, x, Y, C, now, calm);
    else if(m.cue){
      const joy = m.hit === 'p' || m.hit === 'g', r = faceR * (past && joy && !calm ? 1 + 0.28 * Math.sin(Math.min(1, (now - m.t) / 0.28) * Math.PI) : 1);
      g.strokeStyle = C.brass; g.lineWidth = 2; g.beginPath(); g.moveTo(x, Y); g.lineTo(x, faceY - r); g.stroke();
      g.fillStyle = C.brass; g.beginPath(); g.arc(x, faceY, r + 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = c.sheet; g.beginPath(); g.arc(x, faceY, r, 0, Math.PI * 2); g.fill();
      Faces.draw(g, m.cue.m, x, faceY, r * 2, joy ? 'joy' : 'normal');
      if(SEAT[m.cue.m.seat] && !tight) drawInstrument(g, SEAT[m.cue.m.seat].inst, x, faceY + r + 13, 17, c.ink);
      g.fillStyle = C.brass; g.beginPath(); g.arc(x, Y, 6.5, 0, Math.PI * 2); g.fill();
    } else {
      g.fillStyle = down ? C.brass : c.brass;
      g.beginPath(); g.arc(x, Y, down ? 6.5 : 4.5, 0, Math.PI * 2); g.fill();
    }
  }
  g.globalAlpha = 1;
  // 叩く所の輪と、はずむ光
  const lit = near?.beat === 1 && cdStep(CD.perf) === 1 ? C.brass : c.brass;
  g.strokeStyle = lit; g.lineWidth = hit ? 3.5 : 2; g.globalAlpha = hit ? 1 : 0.75;
  g.beginPath(); g.arc(X, Y, hit ? 15 : 12.5, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  if(calm){
    // 動かさない設定：輪の光り方と、次の拍までの残りを4つの印で示す
    if(hit){ g.fillStyle = lit; g.beginPath(); g.arc(X, Y, 9, 0, Math.PI * 2); g.fill(); }
    for(let k = 0; k < 4; k++){ g.fillStyle = k <= Math.floor(q.f * 4) ? c.brass : c.rule; g.fillRect(X - 17 + k * 9, Y - 28, 6, 3); }
  } else {
    const high = tight ? 38 : 50, y = f => Y - 9 - high * 4 * f * (1 - f);
    for(let k = 4; k >= 0; k--){
      const f = q.f - k * 0.035; if(f < 0 && k) continue;
      g.globalAlpha = k ? 0.16 * (1 - k / 5) : 1; g.fillStyle = C.brass;
      g.beginPath(); g.arc(X, y(clamp01(f)), 9 - k * 0.8, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 0.55; g.fillStyle = c.paper; g.beginPath(); g.arc(X - 2.5, y(q.f) - 2.5, 2.6, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  }
  // 合ったときの輪とはじける粒、指の置いた所の波
  CD.sparks = CD.sparks.filter(s => now - s.t < s.d);
  if(!calm) for(const s of CD.sparks){
    const k = (now - s.t) / s.d; g.globalAlpha = (1 - k) * 0.9; g.strokeStyle = g.fillStyle = s.gold ? C.brass : c.brass;
    if(s.ring){ g.lineWidth = 3 * (1 - k) + 0.5; g.beginPath(); g.arc(X, Y, 14 + s.ring * k, 0, Math.PI * 2); g.stroke(); }
    else { g.beginPath(); g.arc(X + s.vx * k, Y + s.vy * k + 34 * k * k, 2.6 * (1 - k) + 0.6, 0, Math.PI * 2); g.fill(); }
  }
  g.globalAlpha = 1;
  if(CD.press && now - CD.press.t < 0.3 && !calm){
    const k = (now - CD.press.t) / 0.3; g.globalAlpha = 0.45 * (1 - k); g.strokeStyle = C.brass; g.lineWidth = 2.5;
    g.beginPath(); g.arc(CD.press.x / zoom, CD.press.y / zoom, 18 + 34 * k, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  }
}
// 山場の印：金の丸と、まわりの光
function cdDrawBig(g, x, y, C, now, calm){
  const a = calm ? 0 : now * 0.8;
  g.strokeStyle = C.brass; g.lineWidth = 2.5; g.lineCap = 'round';
  for(let k = 0; k < 8; k++){ const r = a + k * Math.PI / 4; g.beginPath(); g.moveTo(x + Math.cos(r) * 15, y + Math.sin(r) * 15); g.lineTo(x + Math.cos(r) * 21, y + Math.sin(r) * 21); g.stroke(); }
  g.fillStyle = C.brass; g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill();
}

/* ===== 1打の手ごたえ ===== */
// 合うほど部員がのってくる（heat）。外しても減るのは少しだけ
function cdReact(j, kind){
  const now = E.ac.currentTime, good = kind === 'p' || kind === 'g', cue = CD.cues?.get(j);
  CD.hits.set(j, kind);
  CD.heat = clamp01(CD.heat + (kind === 'p' ? 0.045 : kind === 'g' ? 0.03 : -0.06));
  if(!good){ haptic('tap'); return; }
  CD.waves.push({t: now, s: kind === 'p' ? 1 : 0.55, big: !!cue?.big});
  if(CD.waves.length > 6) CD.waves.shift();
  const gold = kind === 'p', n = cue ? 14 : gold ? 7 : 0;
  CD.sparks.push({t: now, d: cue ? 0.6 : 0.34, ring: cue ? 34 : gold ? 20 : 11, gold});
  for(let k = 0; k < n; k++){ const a = -Math.PI * (0.08 + 0.84 * (k + 0.5) / n), v = (cue ? 46 : 30) * (0.75 + 0.5 * hash('spark', j, k)); CD.sparks.push({t: now, d: 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gold: true}); }
  // 合図が届いた子たちは、しばらくうれしい顔で光る。山場は全員
  if(cue) for(const id of cue.big ? CD.sounding : cue.ids) CD.joy.set(id, now + (cue.big ? 1.2 : 2.4));
  haptic(cue ? 'success' : 'tap');
}
// 舞台の部員の見え方（ui.js の drawStage が、指揮している間だけ聞く）：拍に合わせた小さなゆれ・顔・光
function cdStageLook(id){
  if(CD.phase !== 'play' || !CD.clock || !E.ac) return null;
  const now = E.ac.currentTime, left = (CD.joy.get(id) || 0) - now, calm = cdCueCalm();
  if(!CD.warmAt.has(id)) CD.warmAt.set(id, 0.3 + 0.65 * hash(id, 'warm'));
  const sway = calm || !CD.sounding.has(id) ? 0 : (0.6 + 2 * CD.heat + (left > 0 ? 2 : 0)) * Math.sin(Math.PI * (CD.beatF || 0));
  return {dy: -sway, joy: left > 0 || CD.heat > CD.warmAt.get(id), glow: calm ? (left > 0 ? 0.7 : 0) : clamp01(left / 0.8) * 0.85};
}
// 舞台の明かり：合うほどあたたかくなり、1打ごとに指揮台から波が届く
function cdStageLight(g, G, C, gold){
  if(CD.phase !== 'play' || !E.ac) return;
  const now = E.ac.currentTime, y = G.H - 6;
  if(CD.heat > 0.02){
    const r = g.createRadialGradient(G.cx, y, 10, G.cx, y, G.W * 0.75);
    r.addColorStop(0, gold); r.addColorStop(1, 'transparent');
    g.globalAlpha = 0.34 * CD.heat; g.fillStyle = r; g.fillRect(0, 0, G.W, G.H); g.globalAlpha = 1;
  }
  if(cdCueCalm()) return;
  for(const w of CD.waves){
    const k = (now - w.t) / 0.7; if(k < 0 || k >= 1) continue;
    g.globalAlpha = (w.big ? 0.7 : 0.4) * w.s * (1 - k); g.strokeStyle = gold; g.lineWidth = w.big ? 5 : 2.5;
    g.beginPath(); g.arc(G.cx, y, 14 + k * G.W * 0.72, Math.PI, Math.PI * 2); g.stroke();
  }
  g.globalAlpha = 1;
}

/* ===== 終わったあとのふり返り ===== */
const CD_BEST_KEY = 'suibu-conduct-best-v1';
// 合った割合（叩かなかった拍も数える）と、♪の数（0〜3）
function cdGrade(){
  const n = Math.max(1, Math.ceil((CD.perf.to - CD.perf.from) / cdStep(CD.perf) - 1e-6)), rate = clamp01((CD.judge.p + 0.7 * CD.judge.g) / n);
  return {rate, n, stars: rate >= 0.88 ? 3 : rate >= 0.6 ? 2 : rate >= 0.3 ? 1 : 0};
}
// 曲を通して振ったときの、これまででいちばん。端末だけに残し、セーブへは足さない
function cdBest(rate){
  if(CD.perf.from !== 0 || CD.perf.to !== PIECES[CD.perf.pieceId].beats) return false;
  try{
    const all = JSON.parse(localStorage.getItem(CD_BEST_KEY) || '{}'), old = all[CD.perf.pieceId], v = Math.round(rate * 1000) / 10;
    if(old >= v) return false;
    all[CD.perf.pieceId] = v; localStorage.setItem(CD_BEST_KEY, JSON.stringify(all));
    return old != null;
  }catch(e){ return false; }
}
function cdReview(){
  const {rate, n, stars} = cdGrade(), best = cdBest(rate), W = 320, x = j => (6 + (W - 12) * (n > 1 ? j / (n - 1) : 0.5)).toFixed(1);
  const ticks = Array.from({length: n}, (_, j) => { const k = CD.hits.get(j) || 'm', h = {p: 20, g: 13, e: 7, l: 7, m: 3}[k]; return `<path class="t-${k}" d="M${x(j)} ${24 - h}V24"/>`; }).join('');
  const cues = [...CD.cues.values()].filter(c => c.m), got = c => ['p', 'g'].includes(CD.hits.get(c.j));
  return `<div class="cd-grade" role="img" aria-label="指揮の出来 3つのうち${stars}つ">${[0, 1, 2].map(k => `<i class="${k < stars ? 'on' : ''}">${uiIcon('note')}</i>`).join('')}</div>${best ? '<p class="cd-newbest">これまででいちばん</p>' : ''}
    <svg class="cd-strip" viewBox="0 0 ${W} 26" preserveAspectRatio="none" aria-hidden="true">${ticks}</svg>
    ${cues.length ? `<div class="cd-cued"><span>入りの合図</span><div style="--cols:${cues.length <= 8 ? cues.length : Math.ceil(cues.length / 2)}">${cues.map(c => `<i class="${got(c) ? 'got' : ''}">${memberFace(c.m, 32, {mood: got(c) ? 'joy' : 'normal'})}</i>`).join('')}</div></div>` : ''}`;
}
