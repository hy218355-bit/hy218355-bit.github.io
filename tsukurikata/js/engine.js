'use strict';
/* 再生エンジン：演奏データを少し先まで順に予約して鳴らす（ソロ・会場・聴く位置は再生中でも切り替えられる） */

/* 拍手：録音は使わず、客席の一人ひとりの手拍子（短い雑音を共鳴させたもの）を重ねて作る。一度作った7秒をくり返し使う */
let APPLAUSE = null;
function applauseBuffer(ac){
  if(APPLAUSE && APPLAUSE.sampleRate === ac.sampleRate) return APPLAUSE;
  const sr = ac.sampleRate, dur = 7, n = Math.ceil(dur * sr);
  const buf = ac.createBuffer(2, n, sr), L = buf.getChannelData(0), R = buf.getChannelData(1);
  let seed = 12345;
  const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
  // 手の形で音色が変わるので、共鳴の高さと鋭さの違う手拍子を何種類か用意する
  const claps = [];
  for(let k = 0; k < 12; k++){
    const len = Math.floor(sr * (0.035 + 0.03 * rnd())), f = 700 + 1900 * rnd(), q = 1.2 + 2.5 * rnd();
    const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al;
    const b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
    const x = new Float32Array(len);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const tau = (0.004 + 0.006 * rnd()) * sr;
    for(let i = 0; i < len; i++){
      const v = (rnd() * 2 - 1) * Math.exp(-i / tau);
      const y = b0 * v + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = y;
      x[i] = y;
    }
    claps.push(x);
  }
  const people = 160;
  for(let p = 0; p < people; p++){
    const rate = 3 + 2 * rnd(), pan = rnd(), near = 0.25 + 0.75 * rnd() * rnd(), gl = Math.cos(pan * Math.PI / 2) * near, gr = Math.sin(pan * Math.PI / 2) * near;
    const kind = claps[Math.floor(rnd() * claps.length)];
    for(let t = rnd() / rate; t < dur - 0.1; t += (1 + 0.18 * (rnd() - 0.5)) / rate){
      const at = Math.floor(t * sr), a = 0.7 + 0.6 * rnd();
      for(let i = 0; i < kind.length && at + i < n; i++){ L[at + i] += kind[i] * a * gl; R[at + i] += kind[i] * a * gr; }
    }
  }
  let pk = 0;
  for(let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
  for(let i = 0; i < n; i++){ L[i] /= pk; R[i] /= pk; }
  return (APPLAUSE = buf);
}

class Engine {
  constructor(){
    this.ac = null; this.chain = null; this.pb = null;
    this.venueId = 'room'; this.posId = 'center';
    this.solo = {type: 'all'};
    // 電話などに止められた印。このしくみは起こし直しても無音のことがあるので、次に鳴らす前に作り直す（audio-return.js）
    this.broken = false;
  }
  ensure(){
    if(this.ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return false;
    // iPhoneのSafari：マナーモードでも音が出るように、音楽再生として扱ってもらう
    try{ if(navigator.audioSession) navigator.audioSession.type = 'playback'; }catch(e){}
    this.ac = new AC({latencyHint: 'playback'});
    // アプリでは、音のしくみが止まった・動いたをログに出す（実機で音が止まる原因を調べるため。画面には出さない）
    const ac = this.ac;
    ac.onstatechange = () => {
      if(ac.state === 'interrupted') this.broken = true;
      if(window.TSUKURIKATA_NATIVE) nativePost({type: 'log', msg: `audio ${ac.state} t=${ac.currentTime.toFixed(2)}`});
    };
    this.chain = new VenueChain(this.ac);
    this.chain.set(this.venueId, this.posId, 0);
    return true;
  }
  // iPhone では、タップの中でしか音を出し始められない。タップのたびに呼んで、あとから鳴らす音（録音の読み込み待ちなど）も出るようにしておく。
  // 音のしくみ（AudioContext）は、指を離したとき・タップしたときに作る（触れた瞬間（pointerdown）はまだ操作と見なされず、
  // そこで作ると、止まったままになって音が出なかった）
  unlock(){
    if(this.broken && !(this.pb && !this.pb.ended)) this.drop();
    if(!this.ensure()) return;
    if(this.ac.state !== 'running') this.ac.resume();
    if(this.unlocked) return;
    this.unlocked = true;
    const src = this.ac.createBufferSource(); src.buffer = this.ac.createBuffer(1, 1, this.ac.sampleRate);
    src.connect(this.ac.destination); src.start(0);
  }
  // 音のしくみを閉じて捨てる。次に鳴らすときに、新しく作られる
  drop(){
    const ac = this.ac; if(!ac) return;
    if(this.pb){ this.pb.abandon(); this.pb = null; }
    this.ac = this.chain = this.clap = null; this.unlocked = this.broken = false;
    ac.onstatechange = null;
    try{ ac.close()?.catch?.(() => {}); }catch(e){}
  }
  // 鳴らし始めてからの、実際の秒
  elapsed(){ return this.pb && this.ac ? this.ac.currentTime - this.pb.T0 : 0; }
  setVenue(id){ this.venueId = id; if(this.chain) this.chain.set(id, this.posId); }
  setPosition(id){
    this.posId = id;
    if(this.chain) this.chain.setPosition(id);
    if(this.pb) this.pb.applyWidth(POSITION[id].width);
  }
  setSolo(solo){ this.solo = solo; if(this.pb) this.pb.applySolo(solo); }
  // opts.clock を渡すと、拍の進み方をその時計（指揮）に合わせる
  play(perf, onEnd, opts = {}){
    if(!this.ensure()) return null;
    this.stop();
    if(this.ac.state === 'suspended') this.ac.resume();
    this.pb = new Playback(this, perf, onEnd, opts);
    return this.pb;
  }
  stop(){ if(this.pb){ this.pb.stop(); this.pb = null; } this.stopApplause(); }
  // 客席の拍手（heat 0〜1：熱いほど大きく長い）。客席は聴き手のまわりなので、ステージの響きの前を通さず、ホールの残響にだけ送る
  applaud(heat = 0.6, dur = 3 + 3 * heat){
    if(!this.ensure()) return;
    this.stopApplause();
    const ac = this.ac, t = ac.currentTime + 0.05;
    const src = ac.createBufferSource(); src.buffer = applauseBuffer(ac);
    const g = ac.createGain(), send = ac.createGain();
    const peak = 0.09 + 0.2 * clamp01(heat);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.35);
    g.gain.setValueAtTime(peak, t + Math.max(0.5, dur - 1.6));
    g.gain.linearRampToValueAtTime(0, t + dur);
    send.gain.value = 0.35;
    src.connect(g); g.connect(this.chain.sum); g.connect(send); send.connect(this.chain.wetIn);
    src.start(t, Math.random() * 0.6); src.stop(t + dur + 0.05);
    this.clap = {src, g, send};
    src.onended = () => { if(this.clap && this.clap.src === src) this.clap = null; try{ g.disconnect(); send.disconnect(); }catch(e){} };
  }
  stopApplause(){
    if(!this.clap) return;
    const {src, g} = this.clap, t = this.ac.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.3);
    try{ src.stop(t + 0.35); }catch(e){}
    this.clap = null;
  }
  // 再生中の位置（楽譜どおりの速さで数えた秒）。再生していなければ -1
  now(){
    if(!this.pb || !this.ac) return -1;
    const pb = this.pb;
    return pb.clock ? pb.perf.b2t(pb.clock.beatAt(this.ac.currentTime)) : this.ac.currentTime - pb.T0;
  }
}

// 指揮に合わせて、楽譜どおりの時刻を置き直す。各自の出だしの癖はそのまま残し、
// 速さが急に変わったところでは、リズムの苦手な部員ほどついてこられずにばらつく
function warpNote(n, c, pf, T0){
  const span = Math.max(n.db || 0, 0.25);
  const ref = pf.b2t(n.b + span) - pf.b2t(n.b);
  const real = c.timeOf(n.b + span) - c.timeOf(n.b);
  const k = ref > 1e-4 ? real / ref : 1;
  // 正確な指揮ほど、部員の出だしのずれ（遅れ・ばらつき）が小さくなる
  const tight = 1 - LEAD_TIGHT * ((c.leadAt ? c.leadAt(n.b) : LEAD_AUTO) - LEAD_AUTO);
  const dev = ((n.t - n.tg) * k + 0.22 * Math.min(0.6, c.joltAt(n.b)) * (1 - 0.7 * (n.R ?? 0.5)) * clampG(gauss(n.key, 'cond'))) * tight;
  const w = {...n, t: Math.max(0, c.timeOf(n.b) - T0 + dev)};
  if(n.d != null){ w.d = n.d * k; if(n.env) w.env = n.env.map(([x, v]) => [x * k, v]); }
  if(n.dur != null) w.dur = n.dur * k;
  return w;
}
// 指揮した演奏そのもの（採点用）。時刻は演奏の始まりから
function warpPerf(perf, clock){
  const notes = perf.notes.map(n => warpNote(n, clock, perf, clock.t0)), hits = perf.hits.map(h => warpNote(h, clock, perf, clock.t0));
  const realDur = clock.timeOf(perf.to) - clock.t0;
  const ends = [...notes.map(n => n.t + n.d), ...hits.map(h => h.t + (h.dur || 0))];
  // 拍ごとの長さのがたつき（となりの拍との比）。なめらかに速くなる・遅くなるのは小さく、拍ごとにばらばらだと大きい
  let jit = 0, nj = 0;
  for(let b = Math.ceil(perf.from) + 1; b + 1 <= perf.to; b++){
    const d0 = clock.timeOf(b) - clock.timeOf(b - 1), d1 = clock.timeOf(b + 1) - clock.timeOf(b);
    if(d0 > 0 && d1 > 0){ jit += Math.abs(Math.log(d1 / d0)); nj++; }
  }
  return {...perf, notes, hits, realDur, total: Math.max(1, ...ends) + 0.4, conducted: true, jitter: nj ? jit / nj : 0};
}

/* ===== 指揮の拍 =====
   部員は自分たちの拍（はじめのテンポ出しの速さ × 楽譜の上のテンポの変化）を保ち、指揮の速さが続けて変わったときだけついていく。
   1打ごとの小さなずれ・その人のくせ（いつも少し早い・遅い）・イヤホンの音の遅れでは、速さも拍の位置も動かさない。
   前は1打のずれを次の拍で全部追いかけていたので、光より0.03秒早く叩くだけで、部員がどこまでも速くなっていた。
   ev は「拍 b の時刻 t から、1拍 P 秒で進む」という区切りの並び（jolt は速さの変わり方の大きさ）。保存した録音も、この並びで鳴らす */
const CD_CLOCK = {
  hitP: [0.07, 0.042], hitG: [0.15, 0.095],  // ぴったり・いい感じの幅（1打の間隔に対する割合と、秒の下限。速い曲でも指が追いつく幅）
  rel: 0.09, noise: 0.13, top: 2.2,          // 速さの差が、これより大きく続いたら「指揮が変えた」とみなす（人の手のぶれより大きい所から）
  follow: 0.6, phase: 0.7,                   // 変えたとみなした分の、速さと位置のついていき方
  far: 0.12, farS: 0.075, catchUp: 0.5, trim: 0.08,   // 速さは同じでも、位置がずれたまま続くときの追いつき方
  bias0: 0.35, bias: 0.15, biasMin: -0.07, biasMax: 0.17,  // その人のくせの覚え方（秒）
  home: 0.08, settle: 0.35, learn: 0.12, range: 1.6,   // 落ち着く速さへもどる力、変えた速さ・叩いている速さへ落ち着く早さ、速さを変えられる範囲
};
class BeatClock {
  constructor(ev, taps = [], step = 1){ this.ev = ev; this.P = ev[ev.length - 1].P; this.last = null; this.taps = taps; this.step = step; }
  // 入りの合図の最後のタップが b0 の1打前。次のタップが b0 になる。
  // P：はじめの1拍の秒数。step：1打が何拍ぶんか。tm：楽譜の上の1拍の長さの倍率。to：曲の終わりの拍。count：入りの合図の数
  static start(t0, b0, P, {step = 1, tm = null, to = b0, count = 1, bias = 0} = {}){
    const c = new BeatClock([{b: b0, t: t0, P, jolt: 0}], [], step);
    c.b0 = b0; c.rates = [];
    if(tm) for(let b = b0; b < to + 8; b++) c.rates.push(tm(b + 0.5));
    c.sums = [0]; for(const r of c.rates) c.sums.push(c.sums[c.sums.length - 1] + r);
    c.P = c.base = c.P0 = P / c.rate(b0);
    c.bias = bias; c.astray = 0; c.side = 0;
    c.hist = Array.from({length: count}, (_, i) => ({k: b0 - (count - i) * step, t: t0 - (count - i) * step * P}));
    c.last = c.hist[c.hist.length - 1];
    c.ev = c.lay(b0, t0, c.P, 0);
    return c;
  }
  // 保存した拍の進み方（t は演奏の始まりからの秒）から作り直す
  static fromSaved(ev, t0, taps = [], step = 1){ return new BeatClock(ev.map(e => ({...e, t: e.t + t0})), taps.map(([k, off]) => ({k, off})), step); }
  leadAt(b){ return leadAtTaps(this.taps, b, this.step); }
  // 楽譜の上のテンポの変化：その拍の長さの倍率と、はじめからの合計
  rate(b){ const R = this.rates; return R.length ? R[clamp(Math.floor(b - this.b0 + 1e-6), 0, R.length - 1)] : 1; }
  units(b){
    const x = b - this.b0, R = this.rates;
    if(x <= 0 || !R.length) return x * this.rate(this.b0);
    const i = Math.min(Math.floor(x), R.length - 1);
    return this.sums[i] + R[i] * (x - i);
  }
  // 拍 b（時刻 t）から曲の終わりまで、楽譜どおりに進む並び
  lay(b, t, P, jolt){
    const out = [{b, t, P: P * this.rate(b), jolt}];
    for(let i = Math.floor(b - this.b0 + 1e-6) + 1; i < this.rates.length; i++){
      const e = out[out.length - 1], q = P * this.rates[i];
      if(Math.abs(q / e.P - 1) > 1e-6) out.push({b: this.b0 + i, t: e.t + (this.b0 + i - e.b) * e.P, P: q, jolt: 0});
    }
    return out;
  }
  get t0(){ return this.ev[0].t; }
  seg(b){ let i = this.ev.length - 1; while(i > 0 && this.ev[i].b > b) i--; return this.ev[i]; }
  segT(t){ let i = this.ev.length - 1; while(i > 0 && this.ev[i].t > t) i--; return this.ev[i]; }
  timeOf(b){ const e = this.seg(b); return e.t + (b - e.b) * e.P; }
  beatAt(t){ const e = this.segT(t); return e.b + (t - e.t) / e.P; }
  joltAt(b){ return this.seg(b).jolt || 0; }
  // 1打の間隔（秒）
  gap(b){ return this.P * this.rate(b) * this.step; }
  // 演奏中のタップ（AudioContext の時計の秒）。いちばん近い拍を叩いたものとして、その拍を返す。
  // 同じ拍をもう一度叩いた分（余分な1打）は数えず null を返す。叩かなかった拍は、部員だけで進む
  tap(tau){
    const {step, b0} = this, K = CD_CLOCK;
    const k = b0 + Math.max(0, Math.round((this.beatAt(tau - this.bias) - b0) / step)) * step;
    if(k <= this.last.k) return null;
    const beat = this.gap(k), at = this.timeOf(k), e = tau - at - this.bias, h = this.hist;
    if(Math.abs(e) > 0.36 * beat && tau - this.last.t < 0.62 * beat) return null;   // 拍と拍の間に入った余分な1打
    h.push({k, t: tau}); if(h.length > 8) h.shift();
    // 最近 n 打の速さが、部員の拍とどれだけ違うか（正なら遅い）。手のぶれより大きい分だけを取る
    const slope = n => { const a = h[h.length - 1 - n]; return a && k - a.k <= (n + 2) * step ? (tau - a.t) / (this.units(k) - this.units(a.k)) / this.P - 1 : 0; };
    const lim = n => Math.max(K.rel / Math.sqrt(n), K.noise / (n * beat));
    const over = (x, n) => { const lo = lim(n); return clamp01((Math.abs(x) - lo) / ((K.top - 1) * lo)); };
    const s4 = slope(4); let w = over(s4, 4), d = s4;
    for(const n of [2, 7]){ const s = slope(n), v = n === 2 && s * s4 < 0 ? 0 : over(s, n); if(v > w){ w = v; d = s; } }
    let shift = w * K.phase * e;
    const side = Math.sign(e);
    this.astray = Math.abs(e) > Math.max(K.far * beat, K.farS) && (!this.astray || side === this.side) ? this.astray + 1 : 0; this.side = side;
    const astray = this.astray >= 2;
    if(astray && Math.abs(shift) < K.catchUp * Math.abs(e)) shift = K.catchUp * e;
    // ずれたままの間は、残った小さな速さの差も少しずつつめる
    let P = this.P * (1 + w * K.follow * clamp(d, -0.3, 0.3) + (astray ? K.trim * clamp(e / beat, -0.3, 0.3) : 0));
    if(astray) w = Math.max(w, 0.5);
    this.base += K.settle * w * (P - this.base) + (Math.abs(slope(7)) > 0.6 * lim(7) ? K.learn * (P * (1 + clamp(slope(7), -0.1, 0.1)) - this.base) : 0);
    P = clamp(P + K.home * (1 - w) * (this.base - P), this.P0 / K.range, this.P0 * K.range);
    if(Math.abs(P / this.P - 1) > 3e-4 || shift){
      // 次の1打で、ねらった所へ着くように進み方を引き直す（もう鳴らした拍はもどさない）
      const k1 = k + step, t1 = at + (this.units(k1) - this.units(k)) * P + shift, now = Math.max(tau, at), b = this.beatAt(now);
      const jolt = Math.abs(P / this.P - 1) + 0.5 * Math.abs(shift) / beat;
      while(this.ev.length > 1 && this.ev[this.ev.length - 1].b >= b) this.ev.pop();
      const run = (t1 - now) / (k1 - b);
      if(k1 - b > 0.05 && run > 0.05) this.ev.push({b, t: now, P: run, jolt}, ...this.lay(k1, t1, P, jolt));
      else this.ev.push(...this.lay(b, now, P, jolt));
      this.P = P;
    }
    this.bias = astray ? this.bias * 0.7 : clamp(this.bias + (this.taps.length < 4 ? K.bias0 : K.bias) * (e - shift), K.biasMin, K.biasMax);
    this.last = {k, t: tau};
    this.taps.push({t: tau, k, P, off: this.score(tau, k, e, beat)});
    return k;
  }
  // 1打の正確さ。くせを除いたずれを、ぴったり（0.07まで）・いい感じ（0.15まで）の物差しに直す（band.js の tapLead と同じ数字で、保存もこの形）
  score(tau, k, e, beat){
    const K = CD_CLOCK, wp = Math.max(K.hitP[0] * beat, K.hitP[1]), wg = Math.max(K.hitG[0] * beat, K.hitG[1]), h = this.hist;
    let a = Math.abs(e);
    // 速さを変えている途中でも、自分の拍を保って振れていれば外れにしない（部員が追いつくまでの間）
    const p1 = h[h.length - 2], p4 = h[h.length - 5];
    if(a > wg && a < 0.45 * beat && p1 && p4){
      const pace = (p1.t - p4.t) / (this.units(p1.k) - this.units(p4.k));
      if(Math.abs(tau - p1.t - pace * (this.units(k) - this.units(p1.k))) <= wp) a = wg * 0.99;
    }
    return Math.sign(e) * (a <= wp ? 0.07 * a / wp : a <= wg ? 0.07 + 0.08 * (a - wp) / (wg - wp) : Math.min(0.75, 0.151 + (a - wg) / beat));
  }
  // 保存用（時刻は演奏の始まりからの秒）
  saved(){ const t0 = this.t0; return this.ev.map(e => ({b: +e.b.toFixed(4), t: +(e.t - t0).toFixed(4), P: +e.P.toFixed(4), jolt: +(e.jolt || 0).toFixed(3)})); }
  // タップごとの拍と正確さ（指揮の効きを、聴き返すときにも同じにするため）
  savedTaps(){ return this.taps.map(x => [x.k, +x.off.toFixed(3)]); }
}

/* ===== フレーズの間合い =====
   指揮していない演奏の、拍の進み方。フレーズの切れ目で少しのばし、山の前でためる（band.js の phraseStretch）。
   全員が同じ流れに乗るので合奏はずれない。指揮しているときは指揮（BeatClock）に任せて使わない。
   時刻を置き直すのは鳴らすときだけ。perf の時刻・採点・図・保存は変えず、再生の位置は now() が楽譜どおりの時刻に直して返す */
class PhraseClock {
  static of(perf, T0){
    const pc = PIECES[perf.pieceId], list = phrasesOf(perf.pieceId);
    const S = list ? perf.rubUse * clamp01(perf.bandE) * pc.phr.time : 0;
    return S > 0.005 ? new PhraseClock(perf, list, S, T0) : null;
  }
  constructor(perf, list, S, T0){
    this.t0 = T0; this.b0 = perf.from; this.step = 1 / 16; this.at = [0];
    const L = Math.max(1, Math.round(0.75 * perf.bpm / 60)), n = Math.ceil((perf.to + 8 - perf.from) / this.step);
    for(let i = 0, t = perf.b2t(this.b0); i < n; i++){
      const t1 = perf.b2t(this.b0 + (i + 1) * this.step);
      this.at.push(this.at[i] + (t1 - t) * phraseStretch(list, this.b0 + (i + 0.5) * this.step, S, L));
      t = t1;
    }
  }
  timeOf(b){
    const x = (b - this.b0) / this.step, i = clamp(Math.floor(x), 0, this.at.length - 2);
    return this.t0 + this.at[i] + (this.at[i + 1] - this.at[i]) * (x - i);
  }
  beatAt(t){
    const x = t - this.t0, A = this.at;
    let lo = 0, hi = A.length - 2;
    while(lo < hi){ const mid = (lo + hi + 1) >> 1; if(A[mid] <= x) lo = mid; else hi = mid - 1; }
    return this.b0 + (lo + (x - A[lo]) / (A[lo + 1] - A[lo])) * this.step;
  }
  joltAt(){ return 0; }
}

// ステージの奥行き：後ろの列ほど音が遅れて届き、高音が減り、直接届く音（dir）が小さくなる。
// 響きの量は席によらず同じにする（響きに送る量を 1 - dir だけ足す）ので、奥の列は少し小さく、響きがちに聞こえる。
// ホルンはベルが後ろを向いているので、直接届く音が少なく、こもった間接音が多い
const ROW_DEPTH = [
  {lp: 0,     delay: 0,      dir: 1},
  {lp: 14000, delay: 0.0015, dir: 0.93},
  {lp: 11000, delay: 0.003,  dir: 0.85},
  {lp: 9500,  delay: 0.0045, dir: 0.8},
];
const HORN_DEPTH = {lp: 5500, delay: 0.002, dir: 0.7};

class Playback {
  constructor(engine, perf, onEnd, opts = {}){
    const ac = this.ac = engine.ac;
    this.engine = engine; this.perf = perf; this.onEnd = onEnd;
    this.opts = opts;
    this.conducted = !!opts.clock;
    // opts.at：続きから鳴らすときの、はじめからの秒。はじまりの時刻を、そのぶん前に置く
    this.T0 = this.conducted ? opts.clock.t0 : ac.currentTime + 0.25 - (opts.at || 0);
    this.clock = opts.clock || PhraseClock.of(perf, this.T0);
    // 聴くときの音量（採点には関わらない）：曲ごとの大きさをそろえる倍率（outGain）と、人数の少ない部の上乗せ。
    // 5人の部は39人の部より 9dB ほど小さいが、録音のマイクを近づけるように、差を 4dB ほどにして聴かせる（部が大きくなると音も大きくなるのは残す）
    const players = new Set([...perf.notes.map(x => x.mid), ...perf.hits.map(h => h.mid)]).size;
    this.out = (PIECES[perf.pieceId]?.outGain ?? 1) * Math.pow(SEATS.length / clamp(players, 1, SEATS.length), 0.15);
    this.listenCurve=PIECES[perf.pieceId]?.listenGain;
    this.listenOutputs=[];
    this.listenLive=!!this.clock?.last;
    this.listenValue=this.listenCurve?interp(this.listenCurve,perf.from):1;
    this.bus = ac.createGain();
    this.bus.gain.value = this.out;
    this.connectListeningOutput(this.bus,engine.chain.input);
    this.mem = {};
    this.srcs = [];
    this.voices = [];
    const width = POSITION[engine.posId].width;
    const byMem = {};
    for(const n of perf.notes) (byMem[n.mid] ||= []).push(n);
    this.queues = Object.entries(byMem).map(([mid, list]) => ({mid, list, i: 0, voice: null}));
    // 同じパートの何人目か（録音の使い分けに使う）
    const byPart = {};
    for(const q of this.queues) (byPart[q.list[0].part] ||= []).push(q.mid);
    this.rank = {};
    for(const ids of Object.values(byPart)) ids.sort().forEach((id, i) => { this.rank[id] = i; });
    this.hits = perf.hits;
    this.hi = 0;
    if(opts.at) this.skipTo(ac.currentTime + 0.05);
    // 部員ごとの出口：ソロ用の音量 → 座席の左右
    const seatOf = {};
    for(const n of perf.notes) seatOf[n.mid] = n.seat;
    for(const h of perf.hits) seatOf[h.mid] ||= h.seat;
    this.wet = ac.createGain();
    this.wet.gain.value = this.out;
    if(engine.chain.wetIn) this.connectListeningOutput(this.wet,engine.chain.wetIn);
    for(const [mid, seat] of Object.entries(seatOf)){
      const st = SEAT[seat];
      const rd = st.inst === 'hn' ? HORN_DEPTH : ROW_DEPTH[st.row] || ROW_DEPTH[0];
      const g = ac.createGain();
      let node = g;
      if(rd.lp){ const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = rd.lp; f.Q.value = 0.5; node.connect(f); node = f; }
      if(rd.delay){ const d = ac.createDelay(0.05); d.delayTime.value = rd.delay; node.connect(d); node = d; }
      const p = makePan(ac, st.pan * width);
      node.connect(p);
      if(rd.dir < 1){
        const d = ac.createGain(); d.gain.value = rd.dir; p.connect(d); d.connect(this.bus);
        const s = ac.createGain(); s.gain.value = 1 - rd.dir; p.connect(s); s.connect(this.wet);
      } else p.connect(this.bus);
      this.mem[mid] = {g, p, seat};
    }
    this.applySolo(engine.solo, true);
    // 指揮した録音：振りの大きさ（全体の音量）の変化
    if(opts.lv) for(const [t, g] of opts.lv) this.setLevel(g, Math.max(0, this.T0 + t));
    this.pump();
    this.timer = setInterval(() => this.pump(), 60);
    this.ended = false;
  }
  // 小さい音の区間だけを補う。直接音と残響を同じ倍率にし、指揮の強弱とは別に扱う。
  connectListeningOutput(input,dest){
    const curve=this.listenCurve,pf=this.perf;
    if(!curve||pf.from>=curve[curve.length-1][0]&&this.listenValue===1){input.connect(dest);return;}
    const node=this.ac.createGain();node.gain.value=this.listenValue;
    input.connect(node);node.connect(dest);this.listenOutputs.push(node);
    if(!this.listenLive){
      const points=[...curve.filter(([b])=>b>pf.from&&b<pf.to),[pf.to,interp(curve,pf.to)]];
      node.gain.setValueAtTime(this.listenValue,Math.max(0,this.T0));
      for(const [b,v]of points)node.gain.linearRampToValueAtTime(v,Math.max(0,this.clock?this.clock.timeOf(b):this.T0+pf.b2t(b)));
    }
  }
  updateListeningGain(){
    if(!this.listenLive||!this.listenOutputs.length||this.listenDone)return;
    const b=Math.max(this.perf.from,this.clock.beatAt(this.ac.currentTime)),v=interp(this.listenCurve,b);
    if(Math.abs(v-this.listenValue)>0.0001){
      for(const node of this.listenOutputs)node.gain.setTargetAtTime(v,this.ac.currentTime,0.06);
      this.listenValue=v;
    }
    if(b>=this.listenCurve[this.listenCurve.length-1][0])this.listenDone=true;
  }
  // 時刻 t より前に始まる音は、もう鳴らし終えたことにする
  skipTo(t){
    const past = n => this.T0 + this.warp(n).t < t;
    for(const q of this.queues) while(q.i < q.list.length && past(q.list[q.i])) q.i++;
    while(this.hi < this.hits.length && past(this.hits[this.hi])) this.hi++;
  }
  // 音のしくみごと捨てるとき：予約を止めるだけで、音量などには触らない
  abandon(){ this.ended = true; clearInterval(this.timer); }
  warp(n){ return n && this.clock ? warpNote(n, this.clock, this.perf, this.T0) : n; }
  // 指揮の振りの大きさ（全体の音量）
  setLevel(g, at = this.ac.currentTime){
    this.bus.gain.setTargetAtTime(g * this.out, at, 0.12);
    this.wet.gain.setTargetAtTime(g * this.out, at, 0.12);
  }
  pump(until = this.ac.currentTime + (this.conducted ? 0.3 : 1.4)){
    this.updateListeningGain();
    const W = n => this.warp(n);
    for(const q of this.queues){
      while(q.i < q.list.length){
        const n = W(q.list[q.i]);
        if(this.T0 + n.t >= until) break;
        const next = W(q.list[q.i + 1]);
        if(!q.voice){
          // 音色の力が低いほど、息の雑音・音量の揺れ・鼻にかかった響きが増える
          const iT = 1 - n.T;
          const ms = q.list.map(x => x.midi).sort((a, b) => a - b);
          const Voice = sampleCfg(n.inst) ? SampleVoice : WindVoice;
          q.voice = new Voice(this.ac, this.mem[q.mid].g, n.inst, {
            trem: 0.3 * Math.pow(iT, 1.2), noise: 0.5 + 1.8 * Math.pow(iT, 1.3),
            vibRateMul: 0.94 + 0.12 * hash(q.mid, 'vr'), midi: ms[Math.floor(ms.length / 2)],
            // うまい奏者どうしでも、ほんの少しの音程差と出だしの差は残る（合奏らしい厚み）
            alt: this.rank[q.mid] || 0, det: 2.2 * clampG(gauss(q.mid, 'det')), dt: 0.006 * clampG(gauss(q.mid, 'dt')),
          });
          q.voice.start(Math.max(this.ac.currentTime, this.T0 + n.t - 0.05));
          this.voices.push(q.voice);
        }
        const end = q.voice.play(n, next, this.T0);
        if(!next) q.voice.stop(end + 0.3);
        q.i++;
      }
    }
    while(this.hi < this.hits.length){
      const h = W(this.hits[this.hi]);
      if(this.T0 + h.t >= until) break;
      this.hi++;
      strike(this.ac, this.mem[h.mid].g, h, this.T0, this.srcs);
    }
    if(this.srcs.length > 400) this.srcs = this.srcs.slice(-300);
  }
  audible(mid, solo){
    if(solo.type === 'all') return true;
    if(solo.type === 'member') return mid === solo.id;
    if(solo.type === 'sec') return SEAT[this.mem[mid].seat].sec === solo.id;
    return true;
  }
  applySolo(solo, instant){
    const now = this.ac.currentTime;
    for(const [mid, m] of Object.entries(this.mem)){
      const v = this.audible(mid, solo) ? 1 : 0;
      if(instant) m.g.gain.value = v;
      else m.g.gain.setTargetAtTime(v, now, 0.04);
    }
  }
  applyWidth(w){
    const now = this.ac.currentTime;
    for(const m of Object.values(this.mem)) if(m.p.pan) m.p.pan.setTargetAtTime(SEAT[m.seat].pan * w, now, 0.1);
  }
  stop(){
    if(this.ended) return;
    this.ended = true;
    clearInterval(this.timer);
    const now = this.ac.currentTime;
    // 保存した指揮の強弱を取り消し、止めた音が後の予約で戻らないようにする。
    for(const node of [this.bus, this.wet]){
      const gain = node.gain, value = gain.value;
      if(typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(now);
      else gain.cancelScheduledValues(now);
      gain.linearRampToValueAtTime(value, now);
      gain.setTargetAtTime(0, now, 0.04);
    }
    for(const v of this.voices) v.stop(now + 0.3);
    for(const s of this.srcs){ try{ s.stop(now + 0.3); }catch(e){} }
    const outputs=[this.bus,this.wet,...this.listenOutputs];
    setTimeout(() => { for(const node of outputs)try{node.disconnect();}catch(e){} }, 800);
  }
  // 自然に終わったとき：残響が消えるまで待ってから片づける
  finish(){
    if(this.ended) return;
    this.ended = true;
    clearInterval(this.timer);
    const outputs=[this.bus,this.wet,...this.listenOutputs];
    setTimeout(() => { for(const node of outputs)try{node.disconnect();}catch(e){} }, 4000);
  }
}

/* ===== 録音を音声ファイルに書き出す =====
   会場の響きもつけて、実際の再生と同じしくみで（ただし速く）鳴らし、WAV にまとめる。
   指揮した演奏は、保存してある拍の進み方（conduct.ev）と振りの大きさ（conduct.lv）で鳴らす。 */
async function renderPerf(perf, {venue = 'hall', pos = 'center', conduct = null, solo = null, onProgress = null} = {}){
  const sr = 44100;
  const clock = conduct ? BeatClock.fromSaved(conduct.ev, 0.5, conduct.taps, conduct.step) : null;
  // 指揮していない演奏は、フレーズの間合いでのびるぶんも足す
  const sway = clock ? null : PhraseClock.of(perf, 0);
  const dur = clock ? clock.timeOf(perf.to) - clock.t0 + 1.5 : perf.total + (sway ? Math.max(0, sway.timeOf(perf.to) - perf.b2t(perf.to)) : 0);
  const len = Math.ceil((dur + 3.5) * sr);
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const off = new OAC(2, len, sr);
  // 会場の響きのデコードを待つ（読み込めていなければ、計算で作った響きのまま）
  if(VIR.man) await new Promise(res => { if(venueIR(off, venue, pos, res)) res(); setTimeout(res, 6000); });
  const chain = new VenueChain(off);
  chain.set(venue, pos, 0);
  const pb = new Playback({ac: off, chain, posId: pos, solo: solo || {type: 'all'}}, perf, null, {clock, lv: conduct?.lv});
  clearInterval(pb.timer);
  const total = len / sr;
  for(let t = 0.5; t < total; t += 0.5){
    off.suspend(t).then(() => { pb.pump(t + 1.4); if(onProgress) onProgress(t / total); off.resume(); });
  }
  return off.startRendering();
}

// 16bit ステレオの WAV。最大音量を -1dB にそろえ、題名などを INFO に書く
function encodeWav(buf, info = {}){
  const L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  let pk = 1e-6;
  for(let i = 0; i < L.length; i++){ const a = Math.abs(L[i]), b = Math.abs(R[i]); if(a > pk) pk = a; if(b > pk) pk = b; }
  const g = 0.89 / pk;
  // 最後の無音は切る
  let n = L.length;
  while(n > buf.sampleRate && Math.abs(L[n - 1]) * g < 3e-5 && Math.abs(R[n - 1]) * g < 3e-5) n--;
  n = Math.min(L.length, n + Math.floor(0.3 * buf.sampleRate));
  const enc = new TextEncoder();
  const tags = Object.entries({INAM: info.title, IART: info.artist, IPRD: info.album, ICMT: info.comment, ISFT: '吹奏楽部のつくりかた'})
    .filter(([, v]) => v).map(([k, v]) => { const b = enc.encode(v + '\0'); return [k, b.length % 2 ? new Uint8Array([...b, 0]) : b, b.length]; });
  const listLen = 4 + tags.reduce((a, [, b]) => a + 8 + b.length, 0);
  const dataLen = n * 4;
  const out = new ArrayBuffer(44 + 8 + listLen + dataLen);
  const v = new DataView(out);
  let p = 0;
  const str = s => { for(const c of s) v.setUint8(p++, c.charCodeAt(0)); };
  const u32 = x => { v.setUint32(p, x, true); p += 4; };
  const u16 = x => { v.setUint16(p, x, true); p += 2; };
  str('RIFF'); u32(out.byteLength - 8); str('WAVE');
  str('fmt '); u32(16); u16(1); u16(2); u32(buf.sampleRate); u32(buf.sampleRate * 4); u16(4); u16(16);
  str('LIST'); u32(listLen); str('INFO');
  for(const [k, b, raw] of tags){ str(k); u32(raw); new Uint8Array(out, p, b.length).set(b); p += b.length; }
  str('data'); u32(dataLen);
  for(let i = 0; i < n; i++){
    v.setInt16(p, Math.max(-1, Math.min(1, L[i] * g)) * 32767, true); p += 2;
    v.setInt16(p, Math.max(-1, Math.min(1, R[i] * g)) * 32767, true); p += 2;
  }
  return out;
}
