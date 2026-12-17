'use strict';
/* 間合いとビブラートの試作（2026年12月17日、オーナーの「はい」）。製品の js は変えず、この確認ページの中だけで足す。
   PROTO.shape(perf, {time, vib, arch}) が、できあがった演奏の時刻・長さ・揺れだけを置き直す。採点・セーブには使わない。 */
const PROTO = {
  // フレーズの切れ目（拍）。木星は旋律に休みがなく、8分音符2つの前（のばす音の終わり）が切れ目。big：8小節ごとの大きな切れ目
  PHR: {holst: {b: [2, 14, 26, 38, 50, 62, 74, 86, 98, 110, 123], big: [26, 50, 74, 98]}},
  T: {arch: 0.045, endBig: 0.16, endSmall: 0.08, pre: 0.07, peak: 0.05, gapBig: 0.2, gapSmall: 0.11, taperBig: 3, taperSmall: 2, vol: 1.5},
  // 楽器ごとの揺れ：高さ（±セント）・音量（±dB）・明るさ（±dB）。クラリネット・ホルン・チューバは、いまと同じくかけない
  V: {picc: [3, .3, .2], fl: [13, 1.1, 1], ob: [11, .7, .6], fg: [9, .6, .5], asax: [14, .7, .6], tsax: [14, .7, .6], bsax: [6, .3, .2],
    tp: [7, .5, .5], tb: [6, .35, .3], euph: [13, .6, .5], cb: [9, .3, .2]},
  line: n => LINE_ROLES.has(n.role) || n.solo,
  // フレーズの山：高い音・長い音・小節の頭ほど点が高い。拍の頭の音だけから選ぶ。最後の音が山でもよい
  peaks(pid){
    const {b} = PROTO.PHR[pid], pc = PIECES[pid], out = [];
    for(let i = 0; i + 1 < b.length; i++){
      const L = pc.mel.filter(e => e.m != null && e.b >= b[i] - 1e-6 && e.b < b[i + 1] - 1e-6 && Math.abs(e.b - Math.round(e.b)) < 1e-6);
      let best = L[0], bs = -1e9;
      for(const e of L){ const s = e.m + 1.5 * Math.log2(e.d) + (Math.abs(e.b / pc.meter - Math.round(e.b / pc.meter)) < 1e-6 ? 2 : 0) - (e.b - b[i] < 1 ? 3 : 0); if(s > bs){ bs = s; best = e; } }
      out.push(best.b);
    }
    return out;
  },
  // 拍 b での、1拍の長さの倍率
  mul(pid, S){
    const {b: B, big} = PROTO.PHR[pid], pk = PROTO.peaks(pid), T = PROTO.T, last = B[B.length - 1];
    return b => {
      if(b < B[0] || b >= last) return 1;
      let i = 0; while(b >= B[i + 1]) i++;
      const a = B[i], z = B[i + 1], u = (b - a) / (z - a);
      // フレーズの中ほどへ向かって少し流れ、終わりへ向かってゆるむ（平均は0なので、全体の長さはほぼ変わらない）
      let x = T.arch * ((u < .45 ? .5 * ((.45 - u) / .45) ** 2 : ((u - .45) / .55) ** 2) - .258);
      // 終わりののばす音の、最後の1拍をのばす（曲の最後は楽譜の rit. に任せる）
      if(z < last && b >= z - 1) x += 2 * (big.includes(z) ? T.endBig : T.endSmall) * (b - (z - 1));
      // 山の前の1拍で少しためて、山の音をたっぷり
      if(b >= pk[i] - 1 && b < pk[i]) x += 2 * T.pre * (b - (pk[i] - 1));
      if(b >= pk[i] && b < pk[i] + 1) x += T.peak;
      return 1 + S * x;
    };
  },
  shape(perf, {time = true, vib = true, arch = false} = {}){
    const pid = perf.pieceId, P = PROTO.PHR[pid], T = PROTO.T, S = perf.rubUse * clamp01(perf.bandE);
    const pk = PROTO.peaks(pid), STEP = 1 / 16, end = PIECES[pid].beats + 8;
    const mul = time ? PROTO.mul(pid, S) : () => 1, cum = [perf.b2t(0)];
    for(let i = 1; i * STEP < end; i++) cum.push(cum[i - 1] + (perf.b2t(i * STEP) - perf.b2t((i - 1) * STEP)) * mul((i - .5) * STEP));
    const W = b => { const x = Math.max(0, b) / STEP, i = Math.min(Math.floor(x), cum.length - 2); return cum[i] + (cum[i + 1] - cum[i]) * (x - i); };
    const put = n => {
      const sp = Math.max(n.db || 0, .25), k = (W(n.b + sp) - W(n.b)) / (perf.b2t(n.b + sp) - perf.b2t(n.b));
      const w = {...n, tg: W(n.b), t: Math.max(0, W(n.b) + (n.t - n.tg))};
      if(n.d != null){ w.d = n.d * k; w.env = n.env.map(([x, v]) => [x * k, v]); }
      if(n.dur != null) w.dur = n.dur * k;
      return w;
    };
    const notes = perf.notes.map(put), hits = perf.hits.map(put), by = {};
    for(const n of notes) (by[n.mid] ||= []).push(n);
    for(const L of Object.values(by)) L.forEach((n, i) => {
      const line = PROTO.line(n), e = n.b + n.db;
      let pi = 0; while(pi < P.b.length - 2 && n.b >= P.b[pi + 1] - 1e-6) pi++;
      const a = P.b[pi], z = P.b[pi + 1], isPk = Math.abs(n.b - pk[pi]) < .01;
      // 音量の山：フレーズの山の音へ向かってふくらむ
      if(arch && line && n.b >= a){
        const p = clamp((pk[pi] - a) / (z - a), .35, .8), at = b => { const u = clamp01((b - a) / (z - a)); return Math.sin(Math.PI * (u < p ? u / p / 2 : .5 + (u - p) / (1 - p) / 2)) - 2 / Math.PI; };
        const g = n.sg || [0, 0]; n.sg = [g[0] + T.vol * at(n.b) * n.E, g[1] + T.vol * at(e) * n.E];
      }
      // 息つぎ：切れ目の前の音を早めに抜いて離し、次の音を吹き直す（一人ずつ少しずらす）
      const big = P.big.includes(e);
      if(time && line && e < P.b[P.b.length - 1] && P.b.some(x => Math.abs(x - e) < .01)){
        const gap = Math.min(n.d * .3, (big ? T.gapBig : T.gapSmall) * S * (.75 + .5 * hash(n.mid, 'breath', e))), k = (n.d - gap) / n.d;
        const ev = n.env; if(ev[ev.length - 1][1] <= ev[0][1] * 1.03){ const g = n.sg || [0, 0]; n.sg = [g[0], g[1] - (big ? T.taperBig : T.taperSmall) * n.E]; }
        n.d -= gap; n.env = n.env.map(([x, v]) => [x * k, v]); n.leg = false;
        if(L[i + 1]) L[i + 1].join = false;
      }
      // ビブラート：長い音・山の音ほど深く。伴奏は浅く
      const v = PROTO.V[n.inst];
      if(vib && v){
        const w = clamp((line ? .85 + .3 * Math.log2(Math.max(.5, n.db)) + (isPk ? .25 : 0) : .5) * (.85 + .3 * n.env[0][1]), .3, 1.5) * n.E * Math.sqrt(n.T);
        n.v2 = {c: v[0] * w, a: v[1] * w, b: v[2] * w, on: .8 + .4 * hash(n.key, 'von'), ph: hash(n.key, 'vph'), r: .96 + .08 * hash(n.key, 'vr')};
      }
    });
    const ends = [...notes.map(n => n.t + n.d), ...hits.map(h => h.t + (h.dur || 0))];
    return {...perf, notes, hits, b2t: W, bars: perf.bars.map((_, i) => W(perf.from + i * perf.meter)), total: Math.max(...ends) + .4};
  },
  // samples.js の写しに、新しいビブラートを足す（n.v2 がある音だけ。ない音は製品とまったく同じ）
  patch(src){
    const rep = (a, b) => { if(src.split(a).length !== 2) throw new Error('samples.js が変わっている：' + a.slice(0, 50)); src = src.replace(a, () => b); };
    rep('const vib = n.vib > 0.5 && endT - s > 0.6 ? n.vib : 0;', 'const V2 = n.v2, vib = V2 ? (V2.c > 0.5 && endT - s > 0.45 ? V2.c : 0) : n.vib > 0.5 && endT - s > 0.6 ? n.vib : 0;');
    rep('    let lfo = null, vibOn = 0;\n    if(vib){', `    let lfo = null, vibOn = 0, vd = null;
    if(vib && V2){
      const D = endT - s, r = this.vibRate * V2.r;
      vibOn = s + Math.min(0.4, D * 0.3) * V2.on;
      // まっすぐ入って、だんだん深く、終わりで少しおさまる
      vd = [[vibOn, 0], [vibOn + Math.min(0.3, D * 0.22), 0.55], [s + D * 0.78, 1], [endT, 0.5]];
      const follow = (param, k) => { param.setValueAtTime(0, s); for(const [t, x] of vd) param.linearRampToValueAtTime(x * k, t); };
      lfo = ac.createOscillator();
      // 速さも、少しゆっくり始まって、奥で少し速くなる
      lfo.frequency.setValueAtTime(r * 0.93, s); lfo.frequency.linearRampToValueAtTime(r * 1.05, s + D * 0.78); lfo.frequency.linearRampToValueAtTime(r * 0.98, endT);
      // 一人ずつ揺れの始まりをずらす（同時に始めると、合奏が1つの機械のように揺れる）
      lfo.start(s + V2.ph / r); lfo.stop(relEnd + 0.05);
      this.srcs.push(lfo);
      // 音量と明るさも、高さといっしょに揺れる
      const ag = ac.createGain(), al = ac.createGain(), tl = ac.createGain();
      g.disconnect(); g.connect(ag); ag.connect(this.in);
      follow(al.gain, Math.pow(10, V2.a / 20) - 1); lfo.connect(al); al.connect(ag.gain);
      follow(tl.gain, V2.b); lfo.connect(tl); tl.connect(this.tilt.gain);
    } else if(vib){`);
    rep(`        vg.gain.setValueAtTime(0, vibOn);
        vg.gain.linearRampToValueAtTime(base * (Math.pow(2, vib / 1200) - 1), Math.min(endT, vibOn + 0.4));`, `        const top = base * (Math.pow(2, vib / 1200) - 1);
        if(vd){ vg.gain.setValueAtTime(0, s); for(const [t, x] of vd) vg.gain.linearRampToValueAtTime(x * top, t); }
        else { vg.gain.setValueAtTime(0, vibOn); vg.gain.linearRampToValueAtTime(top, Math.min(endT, vibOn + 0.4)); }`);
    return src;
  },
};
