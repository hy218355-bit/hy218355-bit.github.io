/* 五つの国・盤 — ルール本体（画面を持たない）。ブラウザでも Node でも動く。
   ・各国は都から伸びる三本の道（左・中・右）を持つ。中の道は島の中央「中つ原」へ、
     左右の道は隣国との境へつながる。
   ・一手番に三つの行動を伏せて選び、全国が同時に公開する。一手目→二手目→三手目の順に、
     全国の同じ番目の行動をまとめて処理する。 */
(function (rootObj, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else rootObj.B = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const NAT = [
    { name: '茜の国', short: '茜', color: '#c8434f', trait: '武勇', desc: '攻め込むとき戦う力 +2', aggr: 0.8, loyal: 0.5 },
    { name: '蒼の国', short: '蒼', color: '#2f78c4', trait: '漁労', desc: '採集のたび食料 +2', aggr: 0.45, loyal: 0.6 },
    { name: '翠の国', short: '翠', color: '#2c9462', trait: '森の民', desc: '採集のたび木 +1。自国の土地を守るとき戦う力 +1', aggr: 0.35, loyal: 0.8 },
    { name: '琥珀の国', short: '琥珀', color: '#c98a12', trait: '策謀', desc: '使者が食料1で出せる。裏切りの悪名が半分', aggr: 0.6, loyal: 0.2 },
    { name: '菫の国', short: '菫', color: '#7d55c0', trait: '信義', desc: '徴兵で1人多く集まる', aggr: 0.5, loyal: 0.95 },
  ];

  // 地形ごとの採集量（食・木・鉄）。鉄は鉄の時代から。
  const TERR = {
    cap: { label: '都', f: 0, w: 0, i: 0 },
    field: { label: '田', f: 3, w: 0, i: 0 },
    forest: { label: '森', f: 0, w: 3, i: 0 },
    coast: { label: '浜', f: 2, w: 1, i: 0 },
    plain: { label: '野', f: 1, w: 1, i: 0 },
    mine: { label: '鉱', f: 0, w: 1, i: 2 },
    hub: { label: '原', f: 2, w: 1, i: 2 },
    port: { label: '港', f: 2, w: 2, i: 0 },
  };

  const LINE = ['左の道', '中の道', '右の道'];
  const ERA = ['開拓の時代', '鉄の時代'];

  const C = {
    TURNS: 16, IRON_TURN: 6,
    START_FOOD: 6, START_WOOD: 3,
    CAP_FOOD: 2, CAP_WOOD: 1,
    RECRUIT_FOOD: 2, RECRUIT_WOOD: 2, RECRUIT_N: 3,
    FORT_WOOD: 3, FORT_DEF: 2, CAP_DEF: 2, FORGE_MAX: 4,
    ENVOY_FOOD: 2, ENVOY_CUT: 2,
    ALLY_FOOD: 1,
    MIL_INNER: 2, MIL_BORDER: 3, MIL_HUB: 5,
    WIN_CAPS: 3,
    VP_CAP: 3, VP_SPACE: 1, VP_VASSAL: 2, VP_INFAMY: 2,
  };

  const NAMES = {
    field: ['ムギホ', 'ヒバリ原', 'アゼミチ', 'ナノハナ', 'イナホ'],
    forest: ['コダマ', 'クヌギ', 'ヒグラシ', 'ミズナラ', 'ツグミ'],
    coast: ['シオサイ', 'カモメ浦', 'ナギサ', 'サザナミ', 'イサリ', 'シラホ', 'ハマユウ', 'ウシオ', 'アマモ', 'ミサゴ'],
    plain: ['カゼクサ', 'ススキ野', 'ノバラ', 'ヨモギ', 'ツユクサ'],
    mine: ['クロガネ', 'ハガネ岳', 'アカツチ', 'カナヤマ', 'イワツバメ'],
    port: ['東の港', '南の港', '西の港', '北の港', '辰の港'],
  };

  // ---- 小道具 ---------------------------------------------------------
  function rnd(s) {
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = s.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const nm = (n) => (n < 0 ? '土地の者' : NAT[n].name);
  function log(s, t, k, step) { s.log.push({ turn: s.turn, step: step || 0, t, k: k || 'info' }); if (s.log.length > 400) s.log.splice(0, s.log.length - 400); }
  const power = (sp) => sp.u + 2 * sp.iu;
  const units = (sp) => sp.u + sp.iu;
  function allied(s, a, b) { return a >= 0 && b >= 0 && a !== b && s.ally[Math.min(a, b)][Math.max(a, b)]; }
  function setAlly(s, a, b, v) { s.ally[Math.min(a, b)][Math.max(a, b)] = v; }
  function overlordOf(s, n) { const c = s.spaces[s.capOf[n]]; return c.owner !== n && c.owner >= 0 ? c.owner : -1; }

  // ---- 盤 -------------------------------------------------------------
  function buildBoard(s) {
    const used = {};
    const add = (o) => {
      const id = s.spaces.length;
      if (!o.name) { used[o.terr] = (used[o.terr] || 0); o.name = NAMES[o.terr][used[o.terr]++ % NAMES[o.terr].length]; }
      s.spaces.push(Object.assign({ id, owner: -1, u: 0, iu: 0, fort: 0, mil: 0, home: -1, lines: [] }, o));
      return id;
    };
    const P = (r, deg) => { const a = (deg * Math.PI) / 180; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; };
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const hub = add({ name: '中つ原', terr: 'hub', x: 50, y: 50, mil: C.MIL_HUB, kind: 'hub' });
    // どの国がどの席に座るかは毎回変わる
    const perm = [0, 1, 2, 3, 4];
    for (let i = 4; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    s.seat = perm.slice();
    const capP = [], borderId = [];
    for (let k = 0; k < 5; k++) capP[k] = P(36, -90 + 72 * k);
    for (let k = 0; k < 5; k++) {
      const bp = P(47, -90 + 72 * k + 36);
      borderId[k] = add({ terr: 'port', x: bp[0], y: bp[1], mil: C.MIL_BORDER, kind: 'border' });
    }
    // 席 k の右の境 = borderId[k]、左の境 = borderId[k-1]
    for (let k = 0; k < 5; k++) {
      const n = perm[k];
      const cp = capP[k];
      const cap = add({ name: NAT[n].short + 'の都', terr: 'cap', x: cp[0], y: cp[1], home: n, kind: 'cap' });
      s.capOf[n] = cap;
      const mk = (end, terrs) => {
        const e = [s.spaces[end].x, s.spaces[end].y];
        const a = lerp(cp, e, 1 / 3), b = lerp(cp, e, 2 / 3);
        const i1 = add({ terr: terrs[0], x: a[0], y: a[1], home: n, kind: 'inner' });
        const i2 = add({ terr: terrs[1], x: b[0], y: b[1], home: n, kind: 'outer', mil: C.MIL_INNER });
        return [cap, i1, i2, end];
      };
      const left = mk(borderId[(k + 4) % 5], ['field', 'coast']);
      const mid = mk(hub, ['plain', 'mine']);
      const right = mk(borderId[k], ['forest', 'coast']);
      [left, mid, right].forEach((seq, side) => {
        const lid = s.lines.length;
        s.lines.push({ id: lid, nat: n, side, seq });
        seq.forEach((sp) => s.spaces[sp].lines.push(lid));
        s.lineOf[n][side] = lid;
      });
    }
  }

  function newGame(opts) {
    opts = opts || {};
    const s = {
      v: 1,
      seed: (opts.seed != null ? opts.seed : Math.random() * 2147483647) | 0,
      turn: 0, era: 0, phase: 'line', // line → plan → (resolve) → plan … → over
      player: opts.player != null ? opts.player : -1,
      spaces: [], lines: [], capOf: [], lineOf: [[], [], [], [], []], seat: [],
      ally: [0, 1, 2, 3, 4].map(() => [false, false, false, false, false]),
      offers: [], // {from,to,turn}
      nations: NAT.map(() => ({ alive: true, f: C.START_FOOD, w: C.START_WOOD, i: 0, infamy: 0, hubVp: 0, line: -1, trust: [0, 0, 0, 0, 0] })),
      log: [], history: [], winner: -1, winType: '', lastCapture: 0, claim: null,
    };
    buildBoard(s);
    for (let n = 0; n < 5; n++) {
      const cap = s.spaces[s.capOf[n]];
      cap.owner = n; cap.u = 4;
      for (const lid of s.lineOf[n]) { const sp = s.spaces[s.lines[lid].seq[1]]; sp.owner = n; sp.u = 1; }
    }
    return s;
  }

  // ---- 開始時の道選び -------------------------------------------------
  function chooseLines(s, picks) {
    for (let n = 0; n < 5; n++) {
      const side = picks[n];
      const N = s.nations[n];
      N.line = side;
      const sp = s.spaces[s.lines[s.lineOf[n][side]].seq[1]];
      if (side === 1) { sp.u += 2; sp.iu += 1; N.i += 2; }
      else { sp.fort = 1; sp.u += 2; N.f += 3; N.w += 2; }
    }
    const t = [0, 1, 2, 3, 4].map((n) => NAT[n].short + '：' + LINE[picks[n]]).join('　');
    log(s, '本道を決めた。' + t, 'turn');
    s.turn = 1; s.phase = 'plan';
  }
  function aiPickLine(s, n) {
    const P = NAT[n];
    const r = rnd(s);
    if (r < 0.25 + P.aggr * 0.35) return 1;
    return rnd(s) < 0.5 ? 0 : 2;
  }

  // ---- 移動できる先 ---------------------------------------------------
  // 自国の土地が続くかぎり道に沿ってまっすぐ進める。最初の自国以外の土地で止まる。
  function reach(s, n, from) {
    const out = [];
    const sp0 = s.spaces[from];
    for (const lid of sp0.lines) {
      const seq = s.lines[lid].seq, i0 = seq.indexOf(from);
      for (const dir of [-1, 1]) {
        const path = [];
        for (let i = i0 + dir; i >= 0 && i < seq.length; i += dir) {
          const id = seq[i], sp = s.spaces[id];
          path.push(id);
          if (!marchAllowed(s, n, id)) break;
          if (!out.some((o) => o.to === id)) out.push({ to: id, path: path.slice(), line: lid });
          if (sp.owner !== n) break;
        }
      }
    }
    return out;
  }
  function marchAllowed(s, n, id) {
    const sp = s.spaces[id], o = sp.owner;
    if (o < 0 || o === n) return true;
    const myLord = overlordOf(s, n);
    if (o === myLord) return id === s.capOf[n]; // 傘下の国は、自分の都を取り返す独立戦だけ
    if (overlordOf(s, o) === n) return false; // 自国の傘下は攻めない
    return true;
  }

  function lineYield(s, n, lid) {
    const y = { f: 0, w: 0, i: 0, cnt: 0 };
    for (const id of s.lines[lid].seq) {
      const sp = s.spaces[id];
      if (sp.owner !== n || sp.kind === 'cap') continue;
      const T = TERR[sp.terr];
      y.f += T.f; y.w += T.w; if (s.era >= 1) y.i += T.i;
      y.cnt++;
    }
    if (y.cnt) { if (n === 1) y.f += 2; if (n === 2) y.w += 1; }
    return y;
  }
  function gatherLines(s, n) {
    return s.lines.filter((L) => lineYield(s, n, L.id).cnt > 0).map((L) => L.id);
  }
  function canRecruitAt(s, n, id) { const sp = s.spaces[id]; return sp.owner === n && (sp.kind === 'cap' || sp.fort); }
  function envoyTargets(s, n) {
    const out = [];
    for (const sp of s.spaces) {
      if (sp.owner !== -1 || sp.kind === 'hub') continue;
      if (neighbors(s, sp.id).some((j) => s.spaces[j].owner === n)) out.push(sp.id);
    }
    return out;
  }
  function neighbors(s, id) {
    const out = [];
    for (const lid of s.spaces[id].lines) {
      const seq = s.lines[lid].seq, i = seq.indexOf(id);
      if (i > 0) out.push(seq[i - 1]);
      if (i < seq.length - 1) out.push(seq[i + 1]);
    }
    return out;
  }
  const ENVOY_COST = (n) => (n === 3 ? 1 : C.ENVOY_FOOD);
  const RECRUIT_N = (n) => C.RECRUIT_N + (n === 4 ? 1 : 0);

  // 行動の妥当性（いまの盤で）。理由の文字列か null
  function check(s, n, a) {
    const N = s.nations[n];
    if (!N.alive) return '滅んでいる';
    switch (a.t) {
      case 'pass': return null;
      case 'gather': return lineYield(s, n, a.line).cnt > 0 ? null : 'この道に土地がない';
      case 'recruit':
        if (!canRecruitAt(s, n, a.at)) return '都か砦でしか集められない';
        if (N.f < C.RECRUIT_FOOD) return '食料が足りない';
        return N.w >= C.RECRUIT_WOOD ? null : '木が足りない（槍を作る）';
      case 'fort': {
        const sp = s.spaces[a.at];
        if (sp.owner !== n) return '自国の土地ではない';
        if (sp.kind === 'cap' || sp.fort) return 'もう固い';
        return N.w >= C.FORT_WOOD ? null : '木が足りない';
      }
      case 'forge': {
        const sp = s.spaces[a.at];
        if (s.era < 1) return '鉄の時代から';
        if (sp.owner !== n || sp.u < 1) return '兵がいない';
        return N.i >= 1 ? null : '鉄が足りない';
      }
      case 'envoy': {
        const sp = s.spaces[a.at];
        if (sp.owner !== -1 || sp.kind === 'hub') return '使者を送れない';
        if (!neighbors(s, a.at).some((j) => s.spaces[j].owner === n)) return '隣り合っていない';
        return N.f >= ENVOY_COST(n) ? null : '食料が足りない';
      }
      case 'ally':
        if (a.to === n || !s.nations[a.to] || !s.nations[a.to].alive) return '相手がいない';
        if (allied(s, n, a.to)) return 'もう同盟している';
        return N.f >= C.ALLY_FOOD ? null : '食料が足りない';
      case 'march': {
        const sp = s.spaces[a.from];
        if (sp.owner !== n || units(sp) < 1) return '兵がいない';
        return reach(s, n, a.from).some((r) => r.to === a.to) ? null : '届かない';
      }
    }
    return '不明な行動';
  }

  // ---- 行動の処理（進軍以外） -----------------------------------------
  function doEcon(s, n, a, step, res) {
    const N = s.nations[n];
    const why = check(s, n, a);
    if (why) { if (a.t !== 'pass') res.push({ n, a, ok: false, why }); return; }
    switch (a.t) {
      case 'pass': break;
      case 'gather': {
        const y = lineYield(s, n, a.line);
        N.f += y.f; N.w += y.w; N.i += y.i;
        res.push({ n, a, ok: true, y });
        break;
      }
      case 'recruit': {
        N.f -= C.RECRUIT_FOOD; N.w -= C.RECRUIT_WOOD; s.spaces[a.at].u += RECRUIT_N(n);
        res.push({ n, a, ok: true });
        break;
      }
      case 'fort': N.w -= C.FORT_WOOD; s.spaces[a.at].fort = 1; res.push({ n, a, ok: true }); break;
      case 'forge': {
        const sp = s.spaces[a.at];
        const k = Math.min(C.FORGE_MAX, sp.u, N.i);
        N.i -= k; sp.u -= k; sp.iu += k;
        res.push({ n, a, ok: true, k });
        break;
      }
      case 'envoy': {
        const sp = s.spaces[a.at];
        N.f -= ENVOY_COST(n);
        sp.mil = Math.max(0, sp.mil - C.ENVOY_CUT);
        let joined = false;
        if (sp.mil === 0) { sp.owner = n; sp.u = 1; joined = true; }
        res.push({ n, a, ok: true, joined });
        if (joined) log(s, sp.name + 'が' + nm(n) + 'になびいた', 'good', step);
        break;
      }
      case 'ally': {
        N.f -= C.ALLY_FOOD;
        const t = a.to;
        // 相手からも申し出が来ていれば即成立
        const back = s.offers.findIndex((o) => o.from === t && o.to === n);
        if (back >= 0) { s.offers.splice(back, 1); formAlly(s, n, t, step); res.push({ n, a, ok: true, formed: true }); break; }
        if (t === s.player && !s.auto) {
          if (!s.offers.some((o) => o.from === n && o.to === t)) s.offers.push({ from: n, to: t, turn: s.turn });
          res.push({ n, a, ok: true, pending: true });
          log(s, nm(n) + 'から同盟の申し出', 'dip', step);
        } else {
          const yes = aiAcceptAlly(s, t, n);
          if (yes) formAlly(s, n, t, step); else log(s, nm(t) + 'は' + nm(n) + 'との同盟を断った', 'dip', step);
          res.push({ n, a, ok: true, formed: yes });
        }
        break;
      }
    }
  }
  function formAlly(s, a, b, step) { setAlly(s, a, b, true); log(s, nm(a) + 'と' + nm(b) + 'が同盟を結んだ', 'dip', step); }
  function answerOffer(s, from, yes) {
    const i = s.offers.findIndex((o) => o.from === from && o.to === s.player);
    if (i < 0) return;
    s.offers.splice(i, 1);
    if (yes && s.nations[from].alive) formAlly(s, from, s.player, 0);
  }

  // ---- 戦い -----------------------------------------------------------
  // sides: [{n, u, iu, bonus}] 力が最も大きい側が勝つ。勝った側は（他の側の力の合計）の半分（切り上げ）だけ兵を失う。
  function fight(sides) {
    for (const x of sides) x.p = x.u + 2 * x.iu + (x.bonus || 0);
    sides.sort((a, b) => b.p - a.p);
    const top = sides[0];
    if (sides.length > 1 && sides[1].p === top.p) return { winner: null, sides };
    const others = sides.slice(1).reduce((t, x) => t + x.p, 0);
    let loss = Math.ceil(others / 2);
    while (loss > 0 && top.u > 0) { top.u--; loss--; }
    while (loss > 0 && top.iu > 0) { top.iu--; loss -= 2; }
    return { winner: top, sides };
  }
  function attackBonus(n) { return n === 0 ? 2 : 0; }
  function defendBonus(s, sp) {
    let b = 0;
    if (sp.kind === 'cap' && sp.owner === sp.home) b += C.CAP_DEF;
    else if (sp.kind === 'cap') b += 1;
    if (sp.fort) b += C.FORT_DEF;
    if (sp.owner === 2 && sp.home === 2) b += 1;
    return b;
  }

  function doMarches(s, list, step, res) {
    // 出発：兵を取り出す（鉄の兵から先に連れていく）
    const moving = [];
    for (const { n, a } of list) {
      const why = check(s, n, a);
      if (why) { res.push({ n, a, ok: false, why }); continue; }
      const sp = s.spaces[a.from];
      let want = Math.min(a.n || units(sp), units(sp));
      const iu = Math.min(sp.iu, want), u = want - iu;
      sp.iu -= iu; sp.u -= u;
      const r = reach(s, n, a.from).find((x) => x.to === a.to);
      moving.push({ n, a, u, iu, from: a.from, to: a.to, path: r.path, alive: true });
    }
    // 道の上ですれ違う進軍は、途中でぶつかる
    for (let i = 0; i < moving.length; i++) for (let j = i + 1; j < moving.length; j++) {
      const A = moving[i], Bm = moving[j];
      if (!A.alive || !Bm.alive || A.n === Bm.n) continue;
      const cross = A.path.includes(Bm.from) && Bm.path.includes(A.from);
      if (!cross) continue;
      const r = fight([{ n: A.n, u: A.u, iu: A.iu, bonus: attackBonus(A.n), ref: A }, { n: Bm.n, u: Bm.u, iu: Bm.iu, bonus: attackBonus(Bm.n), ref: Bm }]);
      const where = s.spaces[A.from].name + 'と' + s.spaces[Bm.from].name + 'の間';
      if (!r.winner) { A.alive = Bm.alive = false; log(s, where + 'で' + nm(A.n) + 'と' + nm(Bm.n) + 'がぶつかり、相討ち', 'war', step); }
      else {
        const W = r.winner.ref, L = W === A ? Bm : A;
        W.u = r.winner.u; W.iu = r.winner.iu; L.alive = false;
        log(s, where + 'で' + nm(W.n) + 'が' + nm(L.n) + 'の軍を破った', 'war', step);
      }
      res.push({ clash: [A.from, Bm.from], step });
    }
    // 到着
    const byDest = {};
    for (const m of moving) if (m.alive) (byDest[m.to] = byDest[m.to] || []).push(m);
    for (const k of Object.keys(byDest)) arrive(s, +k, byDest[k], step, res);
    for (const m of moving) res.push({ n: m.n, a: m.a, ok: true, march: true, path: m.path, lost: !m.alive });
  }

  function arrive(s, id, ms, step, res) {
    const sp = s.spaces[id];
    const prev = sp.owner;
    // 同じ国の軍はまとめる
    const sides = {};
    for (const m of ms) {
      const x = sides[m.n] || (sides[m.n] = { n: m.n, u: 0, iu: 0, bonus: 0, att: true });
      x.u += m.u; x.iu += m.iu;
    }
    if (prev >= 0 && sides[prev]) { sp.u += sides[prev].u; sp.iu += sides[prev].iu; delete sides[prev]; }
    const att = Object.values(sides);
    if (!att.length) return;
    for (const x of att) {
      x.bonus = attackBonus(x.n);
      if (prev >= 0 && allied(s, x.n, prev)) betray(s, x.n, prev, step);
    }
    const defU = prev >= 0 ? sp.u : sp.mil;
    const defIu = prev >= 0 ? sp.iu : 0;
    const all = att.slice();
    if (defU + defIu > 0 || (prev >= 0 && defendBonus(s, sp) > 0 && units(sp) > 0)) {
      all.push({ n: prev, u: defU, iu: defIu, bonus: prev >= 0 ? defendBonus(s, sp) : 0, def: true });
    }
    if (all.length === 1) { // 空き地に入る
      const w = all[0];
      take(s, sp, w.n, w.u, w.iu, step);
      return;
    }
    const r = fight(all);
    const names = all.map((x) => nm(x.n)).join('・');
    if (!r.winner) {
      if (prev >= 0) { sp.u = 0; sp.iu = 0; } else sp.mil = 0;
      log(s, sp.name + 'で' + names + 'が相討ち。誰も残らなかった', 'war', step);
      res.push({ battle: id, tie: true, step });
      return;
    }
    const w = r.winner;
    if (w.def) {
      if (prev >= 0) { sp.u = w.u; sp.iu = w.iu; } else sp.mil = w.u;
      log(s, sp.name + 'を' + nm(prev) + 'が守りきった（' + names + '）', prev === -1 ? 'info' : 'war', step);
    } else {
      if (prev < 0) sp.mil = 0;
      log(s, nm(w.n) + 'が' + sp.name + 'を攻め取った（' + names + '）', 'war', step);
      take(s, sp, w.n, w.u, w.iu, step);
    }
    res.push({ battle: id, winner: w.n, step });
  }

  function take(s, sp, n, u, iu, step) {
    const prev = sp.owner;
    sp.owner = n; sp.u = u; sp.iu = iu;
    if (prev !== n) s.lastCapture = s.turn;
    if (sp.kind === 'cap' && prev !== n) capCaptured(s, sp, prev, n, step);
    // 土地を失って何も残らない国は滅ぶ
    if (prev >= 0 && prev !== n && !s.spaces.some((x) => x.owner === prev)) {
      s.nations[prev].alive = false;
      log(s, nm(prev) + 'は滅んだ', 'fall', step);
    }
  }

  function capCaptured(s, sp, prev, n, step) {
    const v = sp.home;
    if (n === v) {
      log(s, nm(v) + 'が都を取り戻し、独り立ちした', 'fall', step);
      return;
    }
    if (prev === v) {
      log(s, nm(v) + 'の都が' + nm(n) + 'に落ちた。' + nm(v) + 'は' + nm(n) + 'の傘下に入る', 'fall', step);
      // 傘下に入った国の同盟は解ける
      for (let k = 0; k < 5; k++) if (k !== v) setAlly(s, v, k, false);
    } else {
      log(s, nm(n) + 'が' + sp.name + 'を奪った。' + nm(v) + 'は' + nm(n) + 'の傘下に移る', 'fall', step);
    }
  }

  function betray(s, a, b, step) {
    setAlly(s, a, b, false);
    s.nations[a].infamy += a === 3 ? 0.5 : 1;
    for (let k = 0; k < 5; k++) s.nations[k].trust[a] -= 1;
    log(s, nm(a) + 'が同盟を破り、' + nm(b) + 'に攻め込んだ（裏切り）', 'betray', step);
  }

  // ---- 一手番の処理 ---------------------------------------------------
  // plans[n] = [a1,a2,a3]。返り値：各段の結果（画面の再生用）
  function resolveTurn(s, plans) {
    const steps = [];
    s.history.push({ turn: s.turn, plans: plans.map((p) => (p ? p.slice() : null)) });
    for (let k = 0; k < 3; k++) {
      const res = [];
      const marches = [];
      // 経済の行動は国の並び順に偏りが出ないよう毎回順番を変える
      const order = [0, 1, 2, 3, 4].sort(() => rnd(s) - 0.5);
      for (const n of order) {
        if (!s.nations[n].alive || !plans[n]) continue;
        const a = plans[n][k] || { t: 'pass' };
        if (a.t === 'march') marches.push({ n, a });
        else doEcon(s, n, a, k + 1, res);
      }
      doMarches(s, marches, k + 1, res);
      steps.push({ step: k + 1, res, snap: snapshot(s) });
      if (checkEnd(s)) break;
    }
    if (s.phase !== 'over') endTurn(s);
    return steps;
  }

  function snapshot(s) { return s.spaces.map((sp) => [sp.owner, sp.u, sp.iu, sp.fort, sp.mil]); }

  function endTurn(s) {
    for (let n = 0; n < 5; n++) {
      const N = s.nations[n];
      if (!N.alive) continue;
      // 都（どこの都でも）を持っていれば食料と木が入る
      for (const sp of s.spaces) if (sp.owner === n && sp.kind === 'cap') { N.f += C.CAP_FOOD; N.w += C.CAP_WOOD; }
      // 兵の食い扶持：二人で食料1
      let tot = 0;
      for (const sp of s.spaces) if (sp.owner === n) tot += units(sp);
      const eat = Math.ceil(tot / 2);
      N.f -= eat;
      if (N.f < 0) {
        let lose = -N.f * 2; N.f = 0;
        const mine = s.spaces.filter((sp) => sp.owner === n && units(sp) > 0).sort((a, b) => units(b) - units(a));
        let gone = 0;
        while (lose > 0 && mine.some((sp) => sp.u > 0)) {
          for (const sp of mine) { if (lose > 0 && sp.u > 0) { sp.u--; lose--; gone++; } }
        }
        if (gone) log(s, nm(n) + 'は食料が尽き、兵が' + gone + '人去った', 'warn');
      }
      if (s.spaces[0].owner === n) N.hubVp++;
    }
    // 傘下の国は主の国に貢ぐ
    for (let v = 0; v < 5; v++) {
      const o = overlordOf(s, v);
      if (o < 0 || !s.nations[v].alive) continue;
      const V = s.nations[v], O = s.nations[o];
      const f = Math.min(V.f, 1), w = Math.min(V.w, 1);
      V.f -= f; V.w -= w; O.f += f; O.w += w;
    }
    s.offers = s.offers.filter((o) => s.turn - o.turn < 2);
    if (checkEnd(s) || checkClaim(s)) return;
    s.turn++;
    if (s.era === 0 && s.turn >= C.IRON_TURN) { s.era = 1; log(s, '鉄の時代が来た。鉱と中つ原から鉄が採れる', 'era'); }
    if (s.turn > C.TURNS) {
      const sc = scores(s);
      let best = 0;
      for (let n = 1; n < 5; n++) if (sc[n].total > sc[best].total) best = n;
      s.winner = best; s.winType = 'score'; s.phase = 'over';
      log(s, '時が満ちた。勝ち点で' + nm(best) + 'が天下を取った', 'end');
      return;
    }
    log(s, '第' + s.turn + '手番', 'turn');
  }

  // 三つの都：手番の終わりに押さえていれば「王手」。次の手番の終わりにもまだ押さえていれば天下。
  function capsHeld(s, n) { return s.spaces.filter((sp) => sp.kind === 'cap' && sp.owner === n).length; }
  function checkClaim(s) {
    const c = s.claim;
    if (c && s.nations[c.n].alive && capsHeld(s, c.n) >= C.WIN_CAPS && s.turn > c.turn) {
      s.winner = c.n; s.winType = 'caps'; s.phase = 'over';
      log(s, nm(c.n) + 'が三つの都を守りきり、天下を取った', 'end');
      return true;
    }
    s.claim = null;
    for (let n = 0; n < 5; n++) if (s.nations[n].alive && capsHeld(s, n) >= C.WIN_CAPS) {
      s.claim = { n, turn: s.turn };
      log(s, nm(n) + 'が三つの都を押さえた。次の手番の終わりまで守れば天下', 'end');
      break;
    }
    if (c && !s.claim) log(s, nm(c.n) + 'の王手は崩れた', 'end');
    return false;
  }

  function checkEnd(s) {
    if (s.phase === 'over') return true;
    const free = [0, 1, 2, 3, 4].filter((n) => s.nations[n].alive && overlordOf(s, n) < 0);
    if (free.length === 1) {
      s.winner = free[0]; s.winType = 'unify'; s.phase = 'over';
      log(s, nm(free[0]) + 'のほかに独り立ちした国はない。天下統一', 'end');
      return true;
    }
    return false;
  }

  function scores(s) {
    return [0, 1, 2, 3, 4].map((n) => {
      const N = s.nations[n];
      let land = 0, caps = 0;
      for (const sp of s.spaces) if (sp.owner === n) { if (sp.kind === 'cap') caps++; else land++; }
      const vas = [0, 1, 2, 3, 4].filter((v) => v !== n && s.nations[v].alive && overlordOf(s, v) === n).length;
      const total = !N.alive ? 0 : land * C.VP_SPACE + caps * C.VP_CAP + N.hubVp + vas * C.VP_VASSAL - Math.round(N.infamy * C.VP_INFAMY);
      return { land, caps, hub: N.hubVp, vas, infamy: N.infamy, total };
    });
  }

  // ---- AI -------------------------------------------------------------
  function aiAcceptAlly(s, me, from) {
    const P = NAT[me], N = s.nations[me];
    if (overlordOf(s, me) >= 0 || overlordOf(s, from) >= 0) return false;
    const sc = scores(s);
    const lead = sc[from].total - sc[me].total;
    let p = 0.35 + 0.25 * P.loyal + 0.12 * N.trust[from] - 0.04 * Math.max(0, lead) - 0.2 * s.nations[from].infamy;
    // 隣国からの申し出は、背中を守れるので受けやすい
    if (adjacentNations(s, me).includes(from)) p += 0.1;
    return rnd(s) < p;
  }
  function adjacentNations(s, n) {
    const out = new Set();
    for (const sp of s.spaces) {
      if (sp.owner !== n) continue;
      for (const j of neighbors(s, sp.id)) { const o = s.spaces[j].owner; if (o >= 0 && o !== n) out.add(o); }
    }
    return [...out];
  }

  function clone(s) { return JSON.parse(JSON.stringify(s)); }
  // 先読み用の軽い複製（記録は持たない）
  function lite(s) {
    return Object.assign({}, s, {
      spaces: s.spaces.map((x) => Object.assign({}, x)),
      nations: s.nations.map((N) => Object.assign({}, N, { trust: N.trust.slice() })),
      ally: s.ally.map((r) => r.slice()), offers: s.offers.slice(), log: [], history: [], auto: true,
    });
  }

  // 敵がこの手番に一手で寄せられる力（ある土地に対して）
  function threatMap(s, n) {
    const t = s.spaces.map(() => 0);
    for (const sp of s.spaces) {
      const o = sp.owner;
      if (o < 0 || o === n || units(sp) === 0) continue;
      if (allied(s, n, o) && NAT[o].loyal > 0.4) continue;
      if (overlordOf(s, o) === n || overlordOf(s, n) === o) continue;
      const p = power(sp) + attackBonus(o);
      for (const r of reach(s, o, sp.id)) if (s.spaces[r.to].owner === n) t[r.to] = Math.max(t[r.to], p + (s.spaces[r.to].kind === 'cap' ? 1 : 0));
      // 二歩先まで（もう一手でたどり着ける）
      for (const r of reach(s, o, sp.id)) {
        if (s.spaces[r.to].owner !== o && s.spaces[r.to].owner !== -1) continue;
        for (const j of neighbors(s, r.to)) if (s.spaces[j].owner === n) t[j] = Math.max(t[j], Math.floor(p * 0.6));
      }
    }
    return t;
  }
  function value(s, sp, n) {
    if (sp.kind === 'cap') return sp.home === n ? 14 : 11;
    if (sp.kind === 'hub') return 7 + Math.max(0, C.TURNS - s.turn) * 0.25;
    if (sp.kind === 'border') return 4;
    return sp.kind === 'inner' ? 3 : 3;
  }
  function upkeep(s, n) { let t = 0; for (const sp of s.spaces) if (sp.owner === n) t += units(sp); return Math.ceil(t / 2); }
  function income(s, n) { let f = 0; for (const sp of s.spaces) if (sp.owner === n && sp.kind === 'cap') f += C.CAP_FOOD; return f; }

  // 自国だけ動いたと仮定して、行動を一つ当てる（予想用。画面でも使う）
  function applySolo(s, n, a) {
    if (a.t === 'march') { const res = []; doMarches(s, [{ n, a }], 0, res); return res; }
    const res = []; doEcon(s, n, a, 0, res); return res;
  }

  function candidates(s, n) {
    const out = [{ t: 'pass' }];
    for (const lid of gatherLines(s, n)) out.push({ t: 'gather', line: lid });
    for (const sp of s.spaces) {
      if (sp.owner !== n) continue;
      if (canRecruitAt(s, n, sp.id)) out.push({ t: 'recruit', at: sp.id });
      if (sp.kind !== 'cap' && !sp.fort) out.push({ t: 'fort', at: sp.id });
      if (s.era >= 1 && sp.u > 0) out.push({ t: 'forge', at: sp.id });
      if (units(sp) > 0) for (const r of reach(s, n, sp.id)) {
        const tot = units(sp);
        out.push({ t: 'march', from: sp.id, to: r.to, n: tot });
        if (tot >= 3) out.push({ t: 'march', from: sp.id, to: r.to, n: Math.ceil(tot / 2) });
        if (tot >= 2) out.push({ t: 'march', from: sp.id, to: r.to, n: tot - 1 });
      }
    }
    for (const id of envoyTargets(s, n)) out.push({ t: 'envoy', at: id });
    for (let k = 0; k < 5; k++) if (k !== n && s.nations[k].alive && !allied(s, n, k)) out.push({ t: 'ally', to: k });
    return out.filter((a) => !check(s, n, a));
  }

  function scoreAction(s, n, a, T, ctx) {
    const P = NAT[n], N = s.nations[n];
    const need = upkeep(s, n) - income(s, n);
    switch (a.t) {
      case 'pass': return 0;
      case 'gather': {
        const y = lineYield(s, n, a.line);
        let v = y.f * (N.f < need * 2 + 3 ? 1.3 : 0.5) + y.w * (N.w < 4 ? 0.8 : 0.35) + y.i * (s.era ? 0.8 : 0);
        if (ctx.gathered.includes(a.line)) v *= 0.5;
        return v;
      }
      case 'recruit': {
        const sp = s.spaces[a.at];
        const spare = Math.min(N.f - C.RECRUIT_FOOD - need, N.w - C.RECRUIT_WOOD);
        let v = 2.6 + P.aggr * 1.5 + Math.max(0, T[a.at] - power(sp)) * 0.6;
        if (spare < 0) v -= 3;
        if (upkeep(s, n) > 14) v -= 2;
        return v;
      }
      case 'fort': {
        const sp = s.spaces[a.at];
        const front = T[a.at] > 0 ? 1 : 0;
        return (front ? 1.5 + value(s, sp, n) * 0.3 : -1) + (sp.kind === 'border' || sp.kind === 'hub' ? 1 : 0) - (N.w < C.FORT_WOOD + 1 ? 0.5 : 0);
      }
      case 'forge': {
        const sp = s.spaces[a.at];
        const k = Math.min(C.FORGE_MAX, sp.u, N.i);
        return k * 1.1 + (T[a.at] > 0 ? 0.6 : 0);
      }
      case 'envoy': {
        const sp = s.spaces[a.at];
        const left = Math.max(0, sp.mil - C.ENVOY_CUT);
        return (left === 0 ? value(s, sp, n) * 0.8 : 1.2) + (1 - P.aggr) * 1.2 - (N.f < need + 3 ? 2 : 0);
      }
      case 'ally': {
        if (ctx.allied) return -5;
        const threat = T.reduce((m, v, i) => (s.spaces[i].owner === n ? Math.max(m, v) : m), 0);
        const adj = adjacentNations(s, n).includes(a.to);
        return (adj ? 1.5 : 0.4) + (threat > 3 ? 1 : 0) + P.loyal * 0.8 - P.aggr * 1.2 + N.trust[a.to] * 0.3 + (rnd(s) - 0.7) * 2;
      }
      case 'march': {
        const from = s.spaces[a.from], to = s.spaces[a.to];
        const movP = Math.min(a.n, units(from)) + Math.min(from.iu, a.n) + attackBonus(n);
        const leftU = units(from) - a.n;
        const leftP = Math.max(0, power(from) - (movP - attackBonus(n))) + (from.kind === 'cap' && from.home === n ? C.CAP_DEF : 0) + (from.fort ? C.FORT_DEF : 0);
        let risk = T[a.from] > leftP ? value(s, from, n) * (leftU === 0 ? 0.9 : 0.6) : 0;
        if (to.owner === n) {
          // 守りの寄せ・前線への移動
          const gap = T[a.to] - (power(to) + defendBonus(s, to));
          let v = gap > 0 ? Math.min(gap, movP) * 0.9 + value(s, to, n) * 0.3 : 0;
          // 前線（敵や空き地に隣る土地）へ兵を寄せる
          const front = neighbors(s, a.to).some((j) => s.spaces[j].owner !== n);
          if (front && from.kind === 'cap' && T[a.from] === 0) v += 1 + P.aggr;
          if (!front) v -= 1;
          return v - risk;
        }
        let defP = to.owner < 0 ? to.mil : power(to) + defendBonus(s, to);
        if (to.owner >= 0) defP += Math.max(0, ctx.reinf[a.to] || 0);
        const margin = movP - defP;
        if (margin <= 0) return -3 - risk;
        let v = value(s, to, n) * (to.owner < 0 ? 0.85 : 1) * (0.55 + P.aggr * 0.6) + Math.min(margin, 3) * 0.3;
        if (to.owner >= 0 && allied(s, n, to.owner)) v -= 6 * P.loyal + 3 + (n === 3 ? -1.5 : 0);
        if (to.owner >= 0 && to.home === n && to.kind === 'cap') v += 8;
        // 攻め取ったあと、そこが持ちこたえられるか
        const keep = movP - Math.ceil(defP / 2);
        if (to.owner >= 0 && T[a.to] > keep + 1) v -= 2;
        if (s.turn <= 2 && to.owner >= 0) v -= 2;
        return v - risk;
      }
    }
    return 0;
  }

  // 敵が守りに寄せられる力（ある敵の土地に対して）
  function reinfMap(s, n) {
    const r = s.spaces.map(() => 0);
    for (const sp of s.spaces) {
      const o = sp.owner;
      if (o < 0 || o === n || units(sp) === 0) continue;
      for (const x of reach(s, o, sp.id)) if (s.spaces[x.to].owner === o) r[x.to] = Math.max(r[x.to], Math.floor(power(sp) * 0.5));
    }
    return r;
  }

  // 局面の評価（n の国から見て）
  function evalState(w, n) {
    const P = NAT[n], N = w.nations[n];
    if (!N.alive) return -999;
    const T = threatMap(w, n);
    let v = 0, troops = 0;
    for (const sp of w.spaces) {
      if (sp.owner !== n) continue;
      const val = value(w, sp, n);
      v += val * (0.9 + P.aggr * 0.4);
      troops += units(sp);
      v += power(sp) * 0.55;
      const gap = T[sp.id] - (power(sp) + defendBonus(w, sp));
      if (gap > 0) v -= val * 0.45 + Math.min(gap, 6) * 0.15;
      // 攻めの構え：この兵で取れそうな隣の土地
      if (units(sp) > 0) {
        let best = 0;
        for (const r of reach(w, n, sp.id)) {
          const t = w.spaces[r.to];
          if (t.owner === n) continue;
          if (t.owner >= 0 && allied(w, n, t.owner)) continue;
          const d = t.owner < 0 ? t.mil : power(t) + defendBonus(w, t);
          if (power(sp) + attackBonus(n) > d) best = Math.max(best, value(w, t, n));
        }
        v += best * 0.18 * (0.5 + P.aggr);
      }
    }
    const eat = Math.ceil(troops / 2), inc = income(w, n);
    v += Math.min(N.f, 12) * 0.3 + Math.max(0, N.f - 12) * 0.05;
    v += Math.min(N.w, 10) * 0.2 + Math.max(0, N.w - 10) * 0.03;
    v += Math.min(N.i, 8) * 0.22 * w.era + Math.min(N.i, 8) * 0.08;
    const bal = N.f + inc - eat;
    if (bal < 0) v += bal * 1.2;
    else if (bal < eat) v -= (eat - bal) * 0.25;
    v -= N.infamy * (2 + 4 * P.loyal);
    v += N.hubVp * 1;
    for (let k = 0; k < 5; k++) if (k !== n && overlordOf(w, k) === n) v += 6;
    if (overlordOf(w, n) >= 0) v -= 6;
    return v;
  }

  function aiCands(w, n) {
    const T = threatMap(w, n);
    const out = [{ t: 'pass' }];
    for (const lid of gatherLines(w, n)) out.push({ t: 'gather', line: lid });
    let forgeAt = -1;
    for (const sp of w.spaces) {
      if (sp.owner !== n) continue;
      if (canRecruitAt(w, n, sp.id)) out.push({ t: 'recruit', at: sp.id });
      if (sp.kind !== 'cap' && !sp.fort && (T[sp.id] > 0 || sp.kind === 'hub' || sp.kind === 'border')) out.push({ t: 'fort', at: sp.id });
      if (w.era >= 1 && sp.u > 0 && (forgeAt < 0 || sp.u > w.spaces[forgeAt].u)) forgeAt = sp.id;
      const tot = units(sp);
      if (tot > 0) for (const r of reach(w, n, sp.id)) {
        out.push({ t: 'march', from: sp.id, to: r.to, n: tot });
        if (tot >= 2) out.push({ t: 'march', from: sp.id, to: r.to, n: tot - 1 });
        if (tot >= 5) out.push({ t: 'march', from: sp.id, to: r.to, n: Math.ceil(tot / 2) });
      }
    }
    if (forgeAt >= 0) out.push({ t: 'forge', at: forgeAt });
    for (const id of envoyTargets(w, n)) out.push({ t: 'envoy', at: id });
    return out.filter((a) => !check(w, n, a));
  }

  function allyWish(s, n) {
    const P = NAT[n], N = s.nations[n];
    if (overlordOf(s, n) >= 0) return null;
    const adj = adjacentNations(s, n);
    const T = threatMap(s, n);
    let worst = 0;
    for (const sp of s.spaces) if (sp.owner === n) worst = Math.max(worst, T[sp.id] - power(sp) - defendBonus(s, sp));
    let best = null, bv = 0;
    for (let k = 0; k < 5; k++) {
      if (k === n || !s.nations[k].alive || allied(s, n, k) || overlordOf(s, k) >= 0) continue;
      let v = (adj.includes(k) ? 1.2 : 0.3) + (worst > 0 ? 1 : 0) + P.loyal - P.aggr * 1.3 + N.trust[k] * 0.3 - s.nations[k].infamy + (rnd(s) - 0.5) * 1.5;
      if (v > bv) { bv = v; best = k; }
    }
    return best == null ? null : { a: { t: 'ally', to: best }, v: bv };
  }

  function planAI(s, n) {
    const BEAM = 5;
    let beam = [{ w: lite(s), plan: [], v: 0 }];
    const wish = s.nations[n].f >= C.ALLY_FOOD ? allyWish(s, n) : null;
    for (let k = 0; k < 3; k++) {
      const next = [];
      for (const b of beam) {
        const cs = aiCands(b.w, n);
        if (wish && !b.plan.some((a) => a.t === 'ally')) cs.push(wish.a);
        for (const a of cs) {
          const w2 = lite(b.w);
          let bonus = 0;
          if (a.t === 'ally') { w2.nations[n].f -= C.ALLY_FOOD; bonus = wish.v * 1.2; }
          else applySolo(w2, n, a);
          if (a.t === 'gather' && b.plan.some((x) => x.t === 'gather' && x.line === a.line)) bonus -= 0.5;
          const v = evalState(w2, n) + (b.bonus || 0) + bonus + rnd(s) * 0.6;
          next.push({ w: w2, plan: b.plan.concat([a]), v, bonus: (b.bonus || 0) + bonus });
        }
      }
      next.sort((x, y) => y.v - x.v);
      // 同じ行動の並べ替えだけの候補はまとめる
      const seen = new Set(); beam = [];
      for (const x of next) {
        const key = x.plan.map((a) => JSON.stringify(a)).sort().join('|');
        if (seen.has(key)) continue;
        seen.add(key); beam.push(x);
        if (beam.length >= BEAM) break;
      }
    }
    return beam[0].plan;
  }

  // ---- 説明文 ---------------------------------------------------------
  function describe(s, a) {
    const sp = (id) => s.spaces[id].name;
    switch (a.t) {
      case 'pass': return '休む';
      case 'gather': { const L = s.lines[a.line]; return '採集：' + NAT[L.nat].short + 'の' + LINE[L.side]; }
      case 'recruit': return '徴兵：' + sp(a.at);
      case 'fort': return '築城：' + sp(a.at);
      case 'forge': return '鍛冶：' + sp(a.at);
      case 'envoy': return '使者：' + sp(a.at);
      case 'ally': return '同盟の申し出：' + NAT[a.to].name;
      case 'march': return '進軍：' + sp(a.from) + '→' + sp(a.to) + '（' + a.n + '人）';
    }
    return '?';
  }

  return {
    NAT, TERR, LINE, ERA, C,
    newGame, chooseLines, aiPickLine, resolveTurn, planAI, check, reach, lineYield, gatherLines,
    envoyTargets, neighbors, canRecruitAt, scores, overlordOf, allied, answerOffer, applySolo, clone,
    lite, snapshot, describe, units, power, capsHeld, ENVOY_COST, RECRUIT_N, attackBonus, defendBonus, threatMap, rnd,
  };
});
