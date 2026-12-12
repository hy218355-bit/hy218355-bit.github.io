/* 五つの国 — ゲームのルール本体（画面を持たない）。ブラウザでも Node でも動く。 */
(function (rootObj, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else rootObj.G = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---- 国 -------------------------------------------------------------
  // aggr: 好戦性 / loyal: 同盟を守る度合い（低いほど裏切る）
  const NAT = [
    { name: '茜の国', short: '茜', color: '#c8434f', trait: '武勇', desc: '兵が強い（戦う力 +10%）', aggr: 0.8, loyal: 0.5 },
    { name: '蒼の国', short: '蒼', color: '#2f78c4', trait: '漁労', desc: '漁がうまい（食料 +20%）', aggr: 0.4, loyal: 0.6 },
    { name: '翠の国', short: '翠', color: '#2c9462', trait: '森の民', desc: '木こりがうまい（木 +20%）。守りが固い（+10%）', aggr: 0.3, loyal: 0.8 },
    { name: '琥珀の国', short: '琥珀', color: '#c98a12', trait: '策謀', desc: '裏切っても悪名が半分で済む。使者の手みやげも少し安い', aggr: 0.6, loyal: 0.15 },
    { name: '菫の国', short: '菫', color: '#7d55c0', trait: '信義', desc: '人が集まる（人口の伸び +25%）。同盟を守る', aggr: 0.5, loyal: 0.95 },
  ];

  const TERR = {
    capital: { label: '都', icon: '🏯', wood: 1.15, food: 1.15, cap: 44 },
    forest: { label: '森', icon: '🌲', wood: 1.6, food: 1.0, cap: 24 },
    coast: { label: '浜', icon: '🐟', wood: 1.0, food: 1.6, cap: 24 },
    plains: { label: '野', icon: '🌾', wood: 1.0, food: 1.3, cap: 30 },
    mountain: { label: '山', icon: '⛰️', wood: 1.0, food: 0.8, cap: 22 },
  };

  const ERA = ['木の時代', '開拓の時代', '鉄の時代'];

  // 難しさ。me：プレイヤーの国の採れ高、ai：AI の国の採れ高、hate：AI がプレイヤーを狙う気持ち、omen：開戦の支度の日数
  const DIFF = {
    easy: { label: 'やさしい', me: 1.3, ai: 1, hate: -0.35, omen: 30 },
    normal: { label: 'ふつう', me: 1, ai: 1, hate: 0, omen: 20 },
    hard: { label: 'むずかしい', me: 1, ai: 1.15, hate: 0.15, omen: 15 },
  };
  function diffOf(s) { return DIFF[s.diff] || DIFF.normal; }
  function prodMul(s, n) { if (s.player < 0) return 1; const d = diffOf(s); return n === s.player ? d.me : d.ai; }

  // ---- 調整用の数値 ---------------------------------------------------
  const C = {
    WOOD: 0.07, FOOD: 0.12, IRON: 0.03, WORK: 0.06,
    EAT_POP: 0.03, EAT_SOL: 0.06,
    GROW: 0.009,
    ERA1: 150, ERA2: 400,
    ENVOY_COST: 20, ENVOY_GAIN: 26, ENVOY_CD: 8, INFL_DECAY: 0.1,
    WAR_FROM: 200, MEET_ALL: 300,
    IRON_W: 150, IRON_F: 50,
    TRIBUTE: 0.2,
    GIFT: 30,
    SPEAR_WOOD: 3, SWORD_IRON: 3, SWORD_WOOD: 1,
    IRON_POWER: 2.5,
    WALL: 0.3, CAPITAL: 1.0, FOCUS: 0.45, SPEED: 5,
    SIEGE: 3, SIEGE_WALL: 1, SIEGE_CAP: 2,
    OMEN: 20,
  };

  const NAMES = {
    forest: ['コダマ村', 'クヌギの里', 'ヒグラシ森', 'モミジ谷', 'ミズナラ村', 'ツグミの森'],
    coast: ['シオサイ浜', 'カモメ浦', 'ナギサ村', 'ウシオ港', 'サザナミ浜', 'ハマユウ浦', 'イサリ浜', 'シラホ港'],
    plains: ['ムギホ野', 'ヒバリ原', 'ナノハナ村', 'カゼクサ野', 'アゼミチ村'],
    mountain: ['クロガネ山', 'イワツバメ峠', 'アカツチ山', 'ハガネ岳', 'カナヤマ'],
  };

  // ---- 小道具 ---------------------------------------------------------
  function rnd(s) {
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = s.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const nm = (n) => NAT[n].name;
  function log(s, t, k, inv) {
    s.logSeq = (s.logSeq || 0) + 1;
    s.log.push({ id: s.logSeq, d: s.day, t: t, k: k || 'info', n: inv || [] });
    if (s.log.length > 300) s.log.splice(0, s.log.length - 300);
  }
  // 画面で見せる出来事（戦の決着など）。画面が読んだら空にする
  function fx(s, type, node, owner, prev) {
    if (!s.fx) s.fx = [];
    s.fx.push({ type, node, owner, prev: prev == null ? -1 : prev, d: s.day });
    if (s.fx.length > 40) s.fx.splice(0, s.fx.length - 40);
  }
  function D(s, a, b) { return a < b ? s.dip[a][b] : s.dip[b][a]; }
  function isHuman(s, n) { return s.player === n && !s.auto; }

  // ---- 地図 -----------------------------------------------------------
  function buildMap(s) {
    const used = { forest: 0, coast: 0, plains: 0, mountain: 0 };
    const add = (name, terrain, r, deg, pop, militia, cap0) => {
      const a = (deg * Math.PI) / 180;
      const jx = (rnd(s) - 0.5) * 2, jy = (rnd(s) - 0.5) * 2;
      const id = s.nodes.length;
      if (!name) name = NAMES[terrain][used[terrain]++ % NAMES[terrain].length];
      s.nodes.push({
        id, name, terrain, x: 50 + r * Math.cos(a) + (r ? jx : 0), y: 50 + r * Math.sin(a) + (r ? jy : 0),
        owner: -1, pop, cap0: cap0 || TERR[terrain].cap, dev: 0, sp: 0, ir: 0, wall: 0,
        militia, militia0: militia, infl: [0, 0, 0, 0, 0],
      });
      return id;
    };
    const edge = (a, b) => s.edges.push([a, b]);
    const Z = add('中つ原', 'plains', 0, 0, 30, 30, 50);
    const homeT = ['forest', 'coast', 'forest', 'coast', 'plains'];
    const innerT = ['plains', 'forest', 'plains', 'forest', 'forest'];
    // どの国がどの位置に座るかは毎回変わる
    const perm = [0, 1, 2, 3, 4];
    for (let i = 4; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); const tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp; }
    const ids = [];
    for (let k = 0; k < 5; k++) {
      const th = -90 + 72 * k;
      const c = add(NAT[perm[k]].short + 'の都', 'capital', 35, th, 30, 0);
      const h = add('', homeT[k], 48.5, th, 14, 6);
      const i = add('', innerT[k], 18.5, th, 16, 10);
      const o = add('', 'coast', 47, th + 36, 14, 10);
      const m = add('', 'mountain', 28, th + 36, 12, 14);
      ids[perm[k]] = { c, h, i, o, m, slot: k };
    }
    for (let k = 0; k < 5; k++) {
      const a = ids[perm[k]], p = ids[perm[(k + 4) % 5]];
      edge(a.c, a.h); edge(a.c, a.i);
      edge(a.h, a.o); edge(a.h, p.o);
      edge(a.i, a.m); edge(a.i, p.m);
      edge(a.o, a.m);
      edge(a.i, Z);
    }
    s.adj = s.nodes.map(() => []);
    for (const e of s.edges) { s.adj[e[0]].push(e[1]); s.adj[e[1]].push(e[0]); }
    return ids;
  }

  function newGame(opts) {
    opts = opts || {};
    const s = {
      v: 1,
      seed: (opts.seed != null ? opts.seed : (Math.random() * 2147483647)) | 0,
      day: 0, era: 0,
      player: opts.player == null ? -1 : opts.player,
      diff: opts.diff || 'normal',
      auto: false,
      nodes: [], edges: [], adj: [], nations: [], armies: [], dip: [], op: [],
      log: [], logSeq: 0, pending: [], over: null, met: [],
      stats: { wars: 0, betrayals: 0, alliances: 0, vassal: 0, destroyed: 0, rebel: 0 },
    };
    const ids = buildMap(s);
    for (let k = 0; k < 5; k++) {
      const cap = s.nodes[ids[k].c];
      cap.owner = k; cap.sp = 4;
      s.nations.push({
        id: k, alive: true, overlord: -1, capital: cap.id,
        wood: 60, food: 80, iron: 0, spears: 4, swords: 0, work: 0,
        jobs: { food: 0.45, smith: 0.1, mine: 0 }, smithPref: 'spear', ironTech: false,
        infamy: 0, starve: 0, lastWar: 0, lastLoss: -999, lastGain: -999, vassalSince: 0,
        cd: {}, envoyCd: {}, nextEv: 25 + Math.floor(rnd(s) * 25),
      });
    }
    for (let a = 0; a < 5; a++) {
      s.dip.push([]); s.op.push([]);
      for (let b = 0; b < 5; b++) {
        s.dip[a].push(a < b ? { st: 'peace', since: 0, truce: 0 } : null);
        s.op[a].push(a === b ? 0 : Math.round((rnd(s) - 0.5) * 20));
      }
      s.met.push([false, false, false, false, false]);
    }
    log(s, '五つの国が、まだ互いの顔も知らぬまま暮らしはじめた。', 'big');
    return s;
  }

  // ---- 関係 -----------------------------------------------------------
  function root(s, n) { const o = s.nations[n].overlord; return o < 0 ? n : o; }
  function rel(s, a, b) {
    if (a === b) return 'self';
    const ra = root(s, a), rb = root(s, b);
    if (ra === rb) {
      if (s.nations[b].overlord === a) return 'vassal';
      if (s.nations[a].overlord === b) return 'overlord';
      return 'sibling';
    }
    return D(s, ra, rb).st;
  }
  function friendly(s, a, b) { const r = rel(s, a, b); return r !== 'war' && r !== 'peace'; }
  function atWar(s, a, b) { return rel(s, a, b) === 'war'; }
  function vassalsOf(s, r) { return s.nations.filter((N) => N.alive && N.overlord === r).map((N) => N.id); }
  function bloc(s, r) { return [r].concat(vassalsOf(s, r)); }
  function aliveRoots(s) { return s.nations.filter((N) => N.alive && N.overlord < 0).map((N) => N.id); }
  function warsOf(s, n) { const r = root(s, n); return aliveRoots(s).filter((b) => b !== r && D(s, r, b).st === 'war'); }
  function alliesOf(s, n) { const r = root(s, n); return aliveRoots(s).filter((b) => b !== r && D(s, r, b).st === 'ally'); }
  function blocOwner(s, o) { return o < 0 ? -1 : root(s, o); }
  function borders(s, a, b) {
    a = root(s, a); b = root(s, b);
    for (const e of s.edges) {
      const x = blocOwner(s, s.nodes[e[0]].owner), y = blocOwner(s, s.nodes[e[1]].owner);
      if ((x === a && y === b) || (x === b && y === a)) return true;
    }
    return false;
  }
  function near(s, a, b) {
    if (borders(s, a, b)) return true;
    a = root(s, a); b = root(s, b);
    for (const nd of s.nodes) {
      if (nd.owner >= 0) continue;
      let fa = false, fb = false;
      for (const j of s.adj[nd.id]) { const o = blocOwner(s, s.nodes[j].owner); if (o === a) fa = true; if (o === b) fb = true; }
      if (fa && fb) return true;
    }
    return false;
  }

  // 国どうしは、領地が近づくまで互いを知らない
  function updateMet(s) {
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) {
      if (s.met[a][b] || !s.nations[a].alive || !s.nations[b].alive) continue;
      if (s.day >= C.MEET_ALL || near(s, a, b)) {
        s.met[a][b] = s.met[b][a] = true;
        if (s.player === a || s.player === b) log(s, `${nm(s.player === a ? b : a)}の領地が近づき、行き来が始まった`, 'me', [a, b]);
      }
    }
  }
  function hasMet(s, a, b) { return a === b || s.met[a][b]; }

  // ---- 力の計算 -------------------------------------------------------
  function power(sp, ir, owner) { return (sp + C.IRON_POWER * ir) * (owner === 0 ? 1.1 : 1); }
  function isCapital(s, nd) { return nd.owner >= 0 && s.nations[nd.owner].capital === nd.id; }
  function capOf(nd) { return nd.cap0 + 8 * nd.dev; }
  function nodeDef(s, nd) {
    if (nd.owner < 0) return nd.militia * (1 + 0.5 * s.era);
    const cap = isCapital(s, nd);
    const base = power(nd.sp, nd.ir, nd.owner) + nd.pop * (cap ? 0.15 : 0.06);
    return base * (1 + C.WALL * nd.wall + (cap ? C.CAPITAL : 0)) * (nd.owner === 2 ? 1.1 : 1);
  }
  function milOf(s, n) {
    let m = 0;
    for (const nd of s.nodes) if (nd.owner === n) m += power(nd.sp, nd.ir, n);
    for (const a of s.armies) if (a.owner === n) m += power(a.sp, a.ir, n);
    return m;
  }
  function pwOf(s, n) {
    let pop = 0, b = 0;
    for (const nd of s.nodes) if (nd.owner === n) { pop += nd.pop; b++; }
    const N = s.nations[n];
    return milOf(s, n) + 0.25 * pop + 3 * b + 0.5 * (N.spears + C.IRON_POWER * N.swords);
  }
  function milBloc(s, r) { return bloc(s, r).reduce((t, x) => t + milOf(s, x) * (x === r ? 1 : 0.7), 0); }
  function pwBloc(s, r) { return bloc(s, r).reduce((t, x) => t + pwOf(s, x) * (x === r ? 1 : 0.7), 0); }
  function threatOf(s, c) {
    c = root(s, c);
    let tot = 0, best = -1, bp = 0;
    const my = pwBloc(s, c);
    for (const x of aliveRoots(s)) { const p = pwBloc(s, x); tot += p; if (x !== c && p > bp) { bp = p; best = x; } }
    return best >= 0 && bp >= 1.4 * my && bp / tot >= 0.3 ? best : -1;
  }
  function summary(s, n) {
    let pop = 0, bases = 0, sol = 0;
    for (const nd of s.nodes) if (nd.owner === n) { pop += nd.pop; bases++; sol += nd.sp + nd.ir; }
    for (const a of s.armies) if (a.owner === n) sol += a.sp + a.ir;
    return { pop: Math.floor(pop), bases, sol, mil: milOf(s, n), pw: pwOf(s, n) };
  }

  // ---- 経済 -----------------------------------------------------------
  function econ(s, n) {
    const N = s.nations[n];
    let pop = 0, wb = 0, fb = 0, mount = 0, bases = 0, sol = 0;
    for (const nd of s.nodes) {
      if (nd.owner !== n) continue;
      const T = TERR[nd.terrain];
      pop += nd.pop; wb += nd.pop * T.wood; fb += nd.pop * T.food;
      if (nd.terrain === 'mountain') mount++;
      bases++; sol += nd.sp + nd.ir;
    }
    for (const a of s.armies) if (a.owner === n) sol += a.sp + a.ir;
    const j = N.jobs;
    const fw = Math.max(0, 1 - j.food - j.smith - j.mine);
    const pm = prodMul(s, n), wm = (n === 2 ? 1.2 : 1) * pm, fm = (n === 1 ? 1.2 : 1) * pm;
    const ironOK = N.ironTech && mount > 0;
    const ext = 1 + 0.05 * Math.max(0, bases - 6);
    return {
      pop, bases, mount, sol, fw, ext,
      wood: wb * fw * C.WOOD * wm,
      food: fb * j.food * C.FOOD * fm,
      foodAt1: fb * C.FOOD * fm,
      iron: ironOK ? pop * j.mine * C.IRON * (0.5 + 0.5 * Math.min(mount, 3)) * pm : 0,
      work: pop * j.smith * C.WORK,
      cons: (pop * C.EAT_POP + sol * C.EAT_SOL) * ext,
    };
  }

  // 倉に入る量。拠点が増えるほど広がる
  function storeCap(bases) { return { wood: 150 + 80 * bases, food: 150 + 80 * bases, iron: 40 + 30 * bases }; }
  function economyDay(s, n) {
    const N = s.nations[n];
    const e = econ(s, n);
    let w = e.wood, f = e.food, i = e.iron;
    if (N.overlord >= 0) {
      const O = s.nations[N.overlord];
      O.wood += w * C.TRIBUTE; O.food += f * C.TRIBUTE; if (O.ironTech) O.iron += i * C.TRIBUTE;
      w *= 1 - C.TRIBUTE; f *= 1 - C.TRIBUTE; i *= 1 - C.TRIBUTE;
    }
    const st = storeCap(e.bases);
    N.wood = Math.min(st.wood, N.wood + w); N.food = Math.min(st.food, N.food + f - e.cons); N.iron = Math.min(st.iron, N.iron + i);
    if (N.food < 0) {
      N.food = 0; N.starve++;
      if (N.starve % 2 === 0) {
        let best = null;
        for (const nd of s.nodes) if (nd.owner === n && nd.sp + nd.ir > 0 && (!best || nd.sp + nd.ir > best.sp + best.ir)) best = nd;
        if (best) {
          if (best.sp > 0) { best.sp--; N.spears++; } else { best.ir--; N.swords++; }
          best.pop += 1;
          if (N.starve === 2 && isHuman(s, n)) log(s, '食料が尽きた。兵が村へ帰りはじめている。', 'me', [n]);
        }
      }
    } else N.starve = 0;
    // 鍛冶
    N.work = Math.min(N.work + e.work, 3);
    for (let g = 0; g < 4; g++) {
      if (N.smithPref === 'sword' && N.ironTech && N.iron >= C.SWORD_IRON && N.wood >= C.SWORD_WOOD) {
        if (N.work < 1.5) break;
        N.work -= 1.5; N.iron -= C.SWORD_IRON; N.wood -= C.SWORD_WOOD; N.swords++;
      } else if (N.wood >= C.SPEAR_WOOD && N.work >= 1) {
        N.work -= 1; N.wood -= C.SPEAR_WOOD; N.spears++;
      } else break;
    }
    // 人口
    if (N.starve === 0) {
      const g = C.GROW * (n === 4 ? 1.25 : 1);
      for (const nd of s.nodes) {
        if (nd.owner !== n) continue;
        const cap = capOf(nd);
        if (nd.pop < cap) nd.pop = Math.min(cap, nd.pop + (cap - nd.pop) * g + 0.01);
      }
    }
  }

  // ---- 軍の移動と戦い -------------------------------------------------
  function travelDays(s, a, b) {
    const A = s.nodes[a], B = s.nodes[b];
    return Math.max(2, Math.round(Math.hypot(A.x - B.x, A.y - B.y) / C.SPEED));
  }
  function pathDays(s, path) { let d = 0; for (let i = 1; i < path.length; i++) d += travelDays(s, path[i - 1], path[i]); return d; }
  function newArmy(s, o) {
    s.armySeq = (s.armySeq || 0) + 1;
    o.id = s.armySeq; o.t = o.t || 0; o.sg = 0;
    if (!o.path) o.path = [o.from, o.to];
    if (!o.days) o.days = pathDays(s, o.path);
    s.armies.push(o);
    return o;
  }
  // 自分の拠点だけを通る道（なければ null）
  function route(s, n, from, to) {
    if (from === to) return null;
    const prev = {}; prev[from] = -1;
    const q = [from];
    while (q.length) {
      const x = q.shift();
      if (x === to) break;
      for (const j of s.adj[x]) if (prev[j] === undefined && s.nodes[j].owner === n) { prev[j] = x; q.push(j); }
    }
    if (prev[to] === undefined) return null;
    const path = [];
    for (let x = to; x !== -1; x = prev[x]) path.unshift(x);
    return { path, days: pathDays(s, path) };
  }
  function dispatch(s, n, from, to, sp, ir, path) {
    const A = s.nodes[from];
    sp = Math.min(sp, A.sp); ir = Math.min(ir, A.ir);
    if (sp + ir <= 0) return false;
    A.sp -= sp; A.ir -= ir;
    newArmy(s, { owner: n, from, to, sp, ir, path: path || [from, to] });
    return true;
  }
  function siegeDays(s, nd) { return C.SIEGE + C.SIEGE_WALL * nd.wall + (isCapital(s, nd) ? C.SIEGE_CAP : 0); }
  // 拠点を取り囲んでいる軍
  function besiegers(s, id) { return s.armies.filter((a) => a.sg > 0 && a.to === id); }
  // 打って出る：守り手が包囲している軍に斬りかかる
  function sally(s, n, id) {
    const nd = s.nodes[id];
    if (nd.owner !== n) return { ok: false, msg: '自分の拠点ではありません' };
    const foes = besiegers(s, id).filter((a) => atWar(s, n, a.owner));
    if (!foes.length) return { ok: false, msg: '囲んでいる敵はいません' };
    if (nd.sp + nd.ir === 0) return { ok: false, msg: '打って出る兵がいません' };
    foes.sort((x, y) => power(y.sp, y.ir, y.owner) - power(x.sp, x.ir, x.owner));
    const a = foes[0];
    const Gp = power(nd.sp, nd.ir, n) * (0.85 + 0.3 * rnd(s));
    const Ap = power(a.sp, a.ir, a.owner) * (0.85 + 0.3 * rnd(s));
    if (Gp > Ap) {
      const r = Ap / Gp;
      nd.sp = Math.round(nd.sp * (1 - 0.5 * r)); nd.ir = Math.round(nd.ir * (1 - 0.5 * r));
      s.armies = s.armies.filter((x) => x !== a);
      const back = { owner: a.owner, from: a.from, to: a.to, sp: Math.round(a.sp * 0.3), ir: Math.round(a.ir * 0.3), days: travelDays(s, a.from, a.to) };
      if (back.sp + back.ir > 0) sendHome(s, back);
      log(s, `${nm(n)}が${nd.name}から打って出て、${nm(a.owner)}の包囲を破った`, 'info', [n, a.owner]);
      fx(s, 'hold', id, n);
      return { ok: true, msg: '包囲を破った' };
    }
    const r = Gp / Ap;
    nd.sp = Math.round(nd.sp * 0.5); nd.ir = Math.round(nd.ir * 0.5);
    a.sp = Math.round(a.sp * (1 - 0.4 * r)); a.ir = Math.round(a.ir * (1 - 0.4 * r));
    if (a.sp + a.ir === 0) s.armies = s.armies.filter((x) => x !== a);
    log(s, `${nm(n)}は${nd.name}から打って出たが、押し戻された`, 'info', [n, a.owner]);
    return { ok: false, msg: '押し戻された。兵の半分を失った' };
  }
  // n の拠点へ向かってくる敵（着くまでの日数と、攻めかかるまでの日数つき）
  function threatsTo(s, n) {
    const out = [];
    for (const a of s.armies) {
      const nd = s.nodes[a.to];
      if (nd.owner !== n || a.owner === n || !atWar(s, n, a.owner)) continue;
      const arrive = a.sg > 0 ? 0 : a.days - a.t;
      out.push({ a, node: nd, arrive, strike: a.sg > 0 ? a.sg : arrive + siegeDays(s, nd), sieging: a.sg > 0 });
    }
    out.sort((x, y) => x.strike - y.strike);
    return out;
  }
  function sendHome(s, a) {
    const N = s.nations[a.owner];
    if (!N.alive) return;
    if (s.nodes[a.from].owner === a.owner) {
      newArmy(s, { owner: a.owner, from: a.to, to: a.from, sp: a.sp, ir: a.ir, days: a.days });
    } else if (s.nodes[N.capital].owner === a.owner) {
      s.nodes[N.capital].sp += a.sp; s.nodes[N.capital].ir += a.ir;
    }
  }
  function arrive(s, a) {
    const N = s.nations[a.owner];
    if (!N.alive) return;
    const nd = s.nodes[a.to];
    if (nd.owner === a.owner) { nd.sp += a.sp; nd.ir += a.ir; return; }
    if (a.gift) {
      // 同盟国への援兵：着いたらその国の兵になる
      if (nd.owner >= 0 && friendly(s, a.owner, nd.owner)) {
        nd.sp += a.sp; nd.ir += a.ir;
        log(s, `${nm(a.owner)}の援兵${a.sp + a.ir}が${nm(nd.owner)}の${nd.name}に着いた`, 'info', [a.owner, nd.owner]);
        fx(s, 'join', nd.id, nd.owner);
      } else sendHome(s, a);
      return;
    }
    if (nd.owner >= 0 && !atWar(s, a.owner, nd.owner)) { sendHome(s, a); return; }
    if (nd.owner < 0) { battle(s, a, nd); return; }
    // 取り囲む。同じ国の軍がすでに囲んでいれば合流する
    const same = s.armies.find((x) => x !== a && x.sg > 0 && x.to === a.to && x.owner === a.owner);
    if (same) { same.sp += a.sp; same.ir += a.ir; return; }
    a.sg = siegeDays(s, nd);
    s.armies.push(a);
    log(s, `${nm(a.owner)}の兵${a.sp + a.ir}が${nm(nd.owner)}の${nd.name}を取り囲んだ`, 'info', [a.owner, nd.owner]);
    fx(s, 'siege', nd.id, a.owner);
  }
  function siegeDay(s, a) {
    const nd = s.nodes[a.to];
    if (!s.nations[a.owner].alive) return true;
    if (nd.owner === a.owner) { nd.sp += a.sp; nd.ir += a.ir; return true; }
    if (nd.owner < 0) { battle(s, a, nd); return true; }
    if (!atWar(s, a.owner, nd.owner)) { sendHome(s, a); return true; }
    a.sg--;
    if (a.sg <= 0) { battle(s, a, nd); return true; }
    return false;
  }
  function battle(s, a, nd) {
    const A = power(a.sp, a.ir, a.owner) * (0.85 + 0.3 * rnd(s));
    const Df = nodeDef(s, nd) * (0.85 + 0.3 * rnd(s));
    const def = nd.owner;
    const inv = def >= 0 ? [a.owner, def] : [a.owner];
    if (A > Df) {
      const r = Df / A, keep = 1 - 0.6 * r;
      let sp = Math.round(a.sp * keep), ir = Math.round(a.ir * keep);
      if (sp + ir === 0) { if (a.ir > 0) ir = 1; else sp = 1; }
      if (def >= 0) {
        let dest = null;
        for (const j of s.adj[nd.id]) {
          const u = s.nodes[j];
          if (u.owner === def && (!dest || u.sp + u.ir > dest.sp + dest.ir)) dest = u;
        }
        if (dest) { dest.sp += Math.floor(nd.sp * 0.3); dest.ir += Math.floor(nd.ir * 0.3); }
        const d = D(s, root(s, a.owner), root(s, def));
        if (d) d.lastCap = s.day;
      }
      log(s, def >= 0 ? `${nm(a.owner)}が${nm(def)}の${nd.name}を攻め落とした` : `${nm(a.owner)}が${nd.name}を力で従えた`, 'info', inv);
      fx(s, 'fall', nd.id, a.owner, def);
      capture(s, nd, a.owner, sp, ir, a.from);
    } else {
      const r = A / Df;
      const back = { owner: a.owner, from: a.from, to: a.to, sp: Math.round(a.sp * 0.45), ir: Math.round(a.ir * 0.45), days: a.days };
      if (def >= 0) {
        nd.sp = Math.round(nd.sp * (1 - 0.45 * r)); nd.ir = Math.round(nd.ir * (1 - 0.45 * r));
      } else nd.militia *= 1 - 0.45 * r;
      log(s, `${nm(a.owner)}は${nd.name}を攻めたが、押し返された`, 'info', inv);
      fx(s, 'hold', nd.id, def);
      if (back.sp + back.ir > 0) sendHome(s, back);
    }
  }
  function capture(s, nd, n, sp, ir, from) {
    const old = nd.owner;
    const wasCap = old >= 0 && s.nations[old].capital === nd.id;
    nd.owner = n; nd.sp = sp; nd.ir = ir;
    nd.pop *= old < 0 ? 0.8 : 0.85;
    nd.wall = Math.max(0, nd.wall - 1);
    nd.infl = [0, 0, 0, 0, 0];
    s.nations[n].lastGain = s.day;
    if (old >= 0) s.nations[old].lastLoss = s.day;
    if (wasCap) capitalFallen(s, old, n, nd.id, from);
  }
  function capitalFallen(s, loser, winner, nodeId, from) {
    if (isHuman(s, loser)) { s.pending.push({ type: 'surrender', to: winner, node: nodeId, from }); return; }
    if (isHuman(s, winner)) { s.pending.push({ type: 'conquer', loser, node: nodeId, from }); return; }
    const mode = rnd(s) < 0.75 - 0.5 * NAT[winner].aggr ? 'vassal' : 'destroy';
    capitulate(s, loser, winner, mode, nodeId, from);
  }
  function resetDip(s, v) {
    for (let x = 0; x < 5; x++) if (x !== v) { const d = D(s, v, x); d.st = 'peace'; d.since = s.day; d.truce = 0; }
  }
  function freeVassals(s, o) {
    for (const v of vassalsOf(s, o)) {
      s.nations[v].overlord = -1; resetDip(s, v);
      log(s, `${nm(v)}は${nm(o)}のくびきを離れ、独立した`, 'big', [v, o]);
    }
  }
  function makeVassal(s, v, o) {
    o = root(s, o);
    if (v === o) return;
    freeVassals(s, v);
    const N = s.nations[v];
    N.overlord = o; N.vassalSince = s.day;
    resetDip(s, v);
    s.stats.vassal++;
    log(s, `${nm(v)}は${nm(o)}の傘下に入った`, 'big', [v, o]);
  }
  function capitulate(s, loser, winner, mode, nodeId, from) {
    const L = s.nations[loser];
    const nd = s.nodes[nodeId];
    if (mode === 'vassal') {
      const sp = nd.sp, ir = nd.ir;
      nd.owner = loser; nd.sp = 0; nd.ir = 0;
      if (sp + ir > 0) {
        if (from != null && s.nodes[from].owner === winner) {
          newArmy(s, { owner: winner, from: nodeId, to: from, sp, ir });
        } else { const c = s.nodes[s.nations[winner].capital]; c.sp += sp; c.ir += ir; }
      }
      log(s, `${nm(loser)}の都が落ちた。`, 'big', [loser, winner]);
      makeVassal(s, loser, winner);
    } else {
      freeVassals(s, loser);
      L.alive = false; L.overlord = -1;
      for (const x of s.nodes) {
        if (x.owner !== loser) continue;
        x.owner = -1;
        x.militia0 = Math.max(x.militia0, 10);
        x.militia = Math.max(x.militia0, power(x.sp, x.ir, loser) * 0.8);
        x.sp = 0; x.ir = 0; x.infl = [0, 0, 0, 0, 0];
      }
      s.armies = s.armies.filter((a) => a.owner !== loser);
      const w = root(s, winner);
      s.nations[w].infamy += 8;
      for (const x of aliveRoots(s)) if (x !== w) s.op[x][w] = clamp(s.op[x][w] - 12, -100, 100);
      s.stats.destroyed++;
      log(s, `${nm(loser)}は滅びた。残された村は主を失い、空白の地に戻った。`, 'big', [loser, winner]);
    }
  }
  function rebel(s, v) {
    const N = s.nations[v], o = N.overlord;
    if (o < 0) return;
    N.overlord = -1; resetDip(s, v);
    const d = D(s, v, o); d.st = 'war'; d.since = s.day; d.lastCap = s.day;
    N.infamy += 5; N.lastWar = s.day; s.nations[o].lastWar = s.day;
    s.stats.rebel++;
    log(s, `${nm(v)}が${nm(o)}に背き、独立を宣言した！`, 'big', [v, o]);
  }

  // ---- 外交 -----------------------------------------------------------
  function setWar(s, a, b) {
    const d = D(s, a, b);
    if (d.st === 'war') return;
    d.st = 'war'; d.since = s.day; d.lastCap = s.day;
    s.nations[a].lastWar = s.day; s.nations[b].lastWar = s.day;
  }
  function pushPending(s, p) {
    if (s.pending.some((q) => q.type === p.type && q.from === p.from && q.against === p.against)) return;
    s.pending.push(p);
  }
  function declareWar(s, a, b) {
    a = root(s, a); b = root(s, b);
    if (a === b) return false;
    const d = D(s, a, b);
    if (d.st === 'war') return false;
    const others = aliveRoots(s).filter((x) => x !== a && x !== b);
    if (d.st === 'ally') {
      const k = a === 3 ? 0.5 : 1;
      s.nations[a].infamy += 35 * k;
      for (const x of others) s.op[x][a] = clamp(s.op[x][a] - 25 * k, -100, 100);
      s.stats.betrayals++;
      log(s, `${nm(a)}が同盟を破り、${nm(b)}に襲いかかった！`, 'big', [a, b]);
    } else {
      if (s.day < d.truce) {
        s.nations[a].infamy += 12;
        for (const x of others) s.op[x][a] = clamp(s.op[x][a] - 10, -100, 100);
      }
      log(s, `${nm(a)}が${nm(b)}に宣戦を布告した`, 'big', [a, b]);
    }
    s.op[b][a] = Math.min(s.op[b][a] - 40, -40);
    setWar(s, a, b);
    s.stats.wars++;
    for (const x of others) {
      const xa = D(s, x, a).st === 'ally', xb = D(s, x, b).st === 'ally';
      if (xb && !xa) {
        if (isHuman(s, x)) pushPending(s, { type: 'call', from: b, against: a, defensive: true });
        else if (rnd(s) < 0.3 + 0.65 * NAT[x].loyal) { setWar(s, x, a); log(s, `${nm(x)}が同盟国の${nm(b)}を守るため参戦した`, 'big', [x, a, b]); }
        else s.op[b][x] = clamp(s.op[b][x] - 15, -100, 100);
      } else if (xa && !xb) {
        if (isHuman(s, x)) pushPending(s, { type: 'call', from: a, against: b, defensive: false });
        else if (s.op[x][b] < 15 && rnd(s) < 0.15 + 0.4 * NAT[x].aggr) { setWar(s, x, b); log(s, `${nm(x)}が${nm(a)}に味方して参戦した`, 'big', [x, a, b]); }
      }
    }
    return true;
  }
  function makePeace(s, a, b) {
    const d = D(s, a, b);
    if (d.st !== 'war') return;
    d.st = 'peace'; d.since = s.day; d.truce = s.day + 150;
    log(s, `${nm(a)}と${nm(b)}が和平を結んだ`, 'big', [a, b]);
  }
  function makeAlly(s, a, b) {
    const d = D(s, a, b);
    if (d.st !== 'peace') return;
    d.st = 'ally'; d.since = s.day;
    s.stats.alliances++;
    log(s, `${nm(a)}と${nm(b)}が同盟を結んだ`, 'big', [a, b]);
  }
  function breakAlly(s, a, b) {
    const d = D(s, a, b);
    if (d.st !== 'ally') return;
    d.st = 'peace'; d.since = s.day; d.truce = s.day + 45;
    s.op[b][a] = clamp(s.op[b][a] - 20, -100, 100);
    s.nations[a].infamy += 6;
    log(s, `${nm(a)}が${nm(b)}との同盟を解いた`, 'big', [a, b]);
  }
  // c が p からの申し出をどう見るか（15 以上で受ける）
  function evalAlly(s, c, p) {
    if (s.nations[c].overlord >= 0 || s.nations[p].overlord >= 0) return -999;
    if (D(s, c, p).st !== 'peace') return -999;
    let sc = s.op[c][p] - s.nations[p].infamy;
    const th = threatOf(s, c);
    if (th === p) sc -= 40; else if (th >= 0 && D(s, p, th).st !== 'ally') sc += 25;
    const wc = warsOf(s, c);
    if (wc.length) sc += 10;
    if (wc.some((x) => x !== p && D(s, p, x).st === 'ally')) sc -= 30;
    sc -= 18 * alliesOf(s, c).length;
    sc += c === 3 ? 8 : 10 * NAT[c].loyal - 5;
    return sc;
  }
  // c が p との和平をどう見るか（30 以上で受ける）
  function evalPeace(s, c, p) {
    const d = D(s, c, p);
    if (d.st !== 'war') return -999;
    const wd = s.day - d.since;
    if (wd < 15) return -50;
    const mc = milBloc(s, c) + 3, mp = milBloc(s, p) + 3;
    let sc = wd / 3 + clamp((mp / mc - 1) * 40, -60, 60) + (warsOf(s, c).length - 1) * 25 - NAT[c].aggr * 20;
    if (s.nations[c].lastGain >= s.day - 30) sc -= 20;
    return sc;
  }
  // c が p の「傘下に入れ」をどう見るか（0 以上で受ける）
  function evalDemand(s, c, p) {
    if (s.nations[c].overlord >= 0 || s.nations[p].overlord >= 0) return -999;
    const d = D(s, c, p);
    const ratio = (pwBloc(s, p) + 1) / (pwBloc(s, c) + 1);
    let sc = (ratio - 2.2) * 30;
    if (d.st === 'war') sc += Math.min(20, (s.day - d.since) / 4); else sc += (s.op[c][p] - 40) / 2;
    if (s.day - s.nations[c].lastLoss < 60) sc += 15;
    sc -= NAT[c].aggr * 15;
    return sc;
  }
  function cdOK(s, a, key, days) {
    const N = s.nations[a];
    if (s.day < (N.cd[key] || 0)) return false;
    N.cd[key] = s.day + days;
    return true;
  }

  function aiDip(s, a) {
    const P = NAT[a], N = s.nations[a];
    const roots = aliveRoots(s).filter((x) => x !== a);
    const myMil = milBloc(s, a) + 3;
    const th = threatOf(s, a);
    const wars = roots.filter((b) => D(s, a, b).st === 'war');

    for (const b of wars) {
      const d = D(s, a, b), wd = s.day - d.since, bm = milBloc(s, b) + 3;
      if (wd < 20) continue;
      if (bm > 3.2 * myMil && s.day - N.lastLoss < 60 && rnd(s) < 0.5 && cdOK(s, a, 'submit' + b, 60)) {
        if (isHuman(s, b)) { pushPending(s, { type: 'submit_offer', from: a }); continue; }
        if (rnd(s) < 0.9 - 0.6 * NAT[b].aggr) { makeVassal(s, a, b); return; }
      }
      const want = bm > 1.35 * myMil || wd > 110 + 40 * P.aggr || (wars.length >= 2 && bm >= myMil * 0.8);
      if (want && cdOK(s, a, 'peace' + b, 25)) {
        if (isHuman(s, b)) pushPending(s, { type: 'peace_offer', from: a });
        else if (evalPeace(s, b, a) >= 30) makePeace(s, a, b);
      } else if (isHuman(s, b) && myMil > 3 * bm && wd > 25 && cdOK(s, a, 'demand' + b, 80)) {
        pushPending(s, { type: 'submit_demand', from: a });
      }
    }

    const allies = roots.filter((b) => D(s, a, b).st === 'ally');
    // 残るは同盟国だけ。天下を分け合う気は誰にもない
    if (allies.length && allies.length === roots.length && cdOK(s, a, 'endgame', 30) && rnd(s) < 0.5) {
      const b = allies.slice().sort((x, y) => milBloc(s, x) - milBloc(s, y))[0];
      if (P.loyal < 0.35) declareWar(s, a, b); else breakAlly(s, a, b);
      return;
    }
    for (const b of allies) {
      const d = D(s, a, b), bm = milBloc(s, b) + 3, age = s.day - d.since;
      if (th === b && P.loyal < 0.9) { breakAlly(s, a, b); continue; }
      if (s.nations[b].infamy > 45 && P.loyal > 0.5) { breakAlly(s, a, b); continue; }
      const shared = wars.some((c) => D(s, b, c).st === 'war');
      if (age > 400 && !shared && rnd(s) < 0.04 * (1.2 - P.loyal)) { breakAlly(s, a, b); continue; }
      if (age > 40 && borders(s, a, b)) {
        const ratio = myMil / bm, busy = warsOf(s, b).some((c) => c !== a && D(s, a, c).st !== 'war');
        if (P.loyal < 0.35 && wars.length <= 1 && ratio > (busy ? 1.0 : 1.25) && rnd(s) < (busy ? 0.25 : 0.12)) { declareWar(s, a, b); return; }
        if (P.loyal < 0.7 && wars.length === 0 && ratio > 2 && s.op[a][b] < 10 && rnd(s) < 0.05) { declareWar(s, a, b); return; }
      }
    }

    if (allies.length < 2) {
      const strong = wars.find((b) => milBloc(s, b) + 3 > myMil);
      const fear = th >= 0 ? th : strong != null ? strong : -1;
      if (fear >= 0 || rnd(s) < 0.06) {
        const cand = roots.filter((c) => c !== fear && hasMet(s, a, c) && D(s, a, c).st === 'peace' && (fear >= 0 || s.op[a][c] >= 20) &&
          (fear < 0 || D(s, c, fear).st !== 'ally') && s.op[a][c] - s.nations[c].infamy > -15);
        cand.sort((x, y) => (s.op[a][y] + (fear >= 0 && D(s, y, fear).st === 'war' ? 30 : 0)) - (s.op[a][x] + (fear >= 0 && D(s, x, fear).st === 'war' ? 30 : 0)));
        const c = cand[0];
        if (c != null && cdOK(s, a, 'ally' + c, 40)) {
          if (isHuman(s, c)) pushPending(s, { type: 'ally_offer', from: a });
          else if (evalAlly(s, c, a) >= 15) makeAlly(s, a, c);
        }
      }
    }

    // 戦の支度：狙いを決めたら、しばらく国境に兵を集めてから宣戦する
    if (N.plan) {
      const b = N.plan.t;
      const valid = s.nations[b].alive && s.nations[b].overlord < 0 && D(s, a, b).st === 'peace' && near(s, a, b);
      if (!valid) { N.plan = null; }
      else if (s.day >= N.plan.at) {
        N.plan = null;
        if (warDesire(s, a, b, wars.length, th) > -0.15) { declareWar(s, a, b); return; }
        log(s, `${nm(a)}は${nm(b)}との国境から兵を引いた`, 'omen_off', [a, b]);
      }
      return;
    }
    if (s.day >= C.WAR_FROM && wars.length < (P.aggr > 0.7 ? 2 : 1) && myMil >= 20) {
      let best = -1, bd = 0;
      for (const b of roots) {
        const d = D(s, a, b);
        if (d.st !== 'peace' || s.day < d.truce || !near(s, a, b)) continue;
        const des = warDesire(s, a, b, wars.length, th);
        if (des > bd) { bd = des; best = b; }
      }
      if (best >= 0 && rnd(s) < 0.5) {
        N.plan = { t: best, at: s.day + diffOf(s).omen };
        log(s, `斥候の知らせ：${nm(a)}が${nm(best)}との国境に兵を集めている`, 'omen', [a, best]);
      }
    }
  }
  function warDesire(s, a, b, nWars, th) {
    const P = NAT[a], N = s.nations[a];
    let my = milBloc(s, a) + 3, their = milBloc(s, b) + 3;
    for (const x of aliveRoots(s)) {
      if (x === b || x === a) continue;
      const xa = D(s, a, x).st === 'ally', xb = D(s, b, x).st === 'ally';
      if (xa && !xb) my += 0.4 * milBloc(s, x);
      if (xb && !xa) their += 0.6 * milBloc(s, x);
    }
    let des = (my / their) * (0.6 + 0.8 * P.aggr) - s.op[a][b] / 200 - 1.4 + Math.min(0.6, (s.day - Math.max(N.lastWar, C.WAR_FROM)) / 1200);
    if (th === b) des += 0.25 + (warsOf(s, b).length ? 0.2 : 0);
    if (s.player >= 0 && b === root(s, s.player)) des += diffOf(s).hate;
    if (nWars) des -= 0.4;
    if (aliveRoots(s).length === 2) des += 0.4;
    return des;
  }

  // ---- 同盟国どうしの頼みごと -----------------------------------------
  // n の兵 k 人を、他国の拠点 target へ送る道を探す（自分の領地を通り、最後の一歩で入る）
  function giftPlan(s, n, target, k) {
    let best = null;
    for (const y of s.adj[target]) {
      if (s.nodes[y].owner !== n) continue;
      const last = travelDays(s, y, target);
      for (const x of s.nodes) {
        if (x.owner !== n || x.sp + x.ir === 0) continue;
        const r = x.id === y ? { path: [y], days: 0 } : route(s, n, x.id, y);
        if (!r) continue;
        const days = r.days + last, enough = x.sp + x.ir >= k;
        if (!best || (enough && !best.enough) || (enough === best.enough && (enough ? days < best.days : x.sp + x.ir > best.have))) {
          best = { from: x.id, path: r.path.concat([target]), days, enough, have: x.sp + x.ir };
        }
      }
    }
    return best;
  }
  function sendGift(s, n, target, k) {
    const g = giftPlan(s, n, target, k);
    if (!g) return null;
    const A = s.nodes[g.from];
    k = Math.min(k, A.sp + A.ir);
    const ir = Math.min(A.ir, Math.round((k * A.ir) / (A.sp + A.ir))), sp = k - ir;
    A.sp -= sp; A.ir -= ir;
    newArmy(s, { owner: n, from: g.from, to: target, sp, ir, path: g.path, gift: true });
    return { k, days: g.days };
  }
  // helper が援兵を届けられる、n のいちばん危ない拠点（届けられなければ -1）
  function needyNode(s, n, helper, k) {
    const reach = (id) => !!giftPlan(s, helper, id, k || 1);
    for (const x of threatsTo(s, n)) if (reach(x.node.id)) return x.node.id;
    const front = (nd) => s.adj[nd.id].reduce((w, j) => { const o = s.nodes[j].owner; return w + (o >= 0 && atWar(s, n, o) ? 3 : 0); }, 0) + (s.nations[n].capital === nd.id ? 1 : 0);
    const own = s.nodes.filter((x) => x.owner === n && reach(x.id)).sort((x, y) => front(y) - front(x) || (x.sp + x.ir) - (y.sp + y.ir));
    return own.length ? own[0].id : -1;
  }
  // t が n の頼みをどれだけ聞きたいか（0 以上で聞く）
  function willHelp(s, t, n) {
    const tr = root(s, t);
    let w = s.op[tr][n] + 30 * NAT[t].loyal - 25 - s.nations[n].infamy / 2;
    if (warsOf(s, t).some((x) => warsOf(s, n).indexOf(x) >= 0)) w += 20;
    if (threatsTo(s, t).length) w -= 30;
    return w;
  }
  function askHelp(s, n, t, kind) {
    if (D(s, n, t).st !== 'ally') return no('同盟国にしか頼めません');
    const key = (kind === 'food' ? 'askF' : 'askT') + t;
    if (s.day < (s.nations[n].cd[key] || 0)) return no(`少し前に頼んだばかりです（あと${s.nations[n].cd[key] - s.day}日）`);
    const T = s.nations[t];
    if (willHelp(s, t, n) < 0) { s.nations[n].cd[key] = s.day + 15; s.op[t][n] = clamp(s.op[t][n] - 3, -100, 100); return no(`${nm(t)}は今は手が離せないと断った`); }
    if (kind === 'food') {
      if (T.food < 100) return no(`${nm(t)}にも余る食料がない`);
      s.nations[n].cd[key] = s.day + 30;
      T.food -= 40; s.nations[n].food += 40;
      s.op[t][n] = clamp(s.op[t][n] - 4, -100, 100);
      log(s, `${nm(t)}が食料40を送ってくれた`, 'me', [t, n]);
      return ok(`${nm(t)}から食料40が届いた`);
    }
    const total = summary(s, t).sol;
    const k = Math.min(12, Math.floor(total * 0.3));
    if (k < 2) return no(`${nm(t)}には貸せる兵がいない`);
    const target = needyNode(s, n, t, k);
    if (target < 0) return no(`${nm(t)}の領地は、こちらの拠点と接していない`);
    const g = sendGift(s, t, target, k);
    s.nations[n].cd[key] = s.day + 30;
    s.op[t][n] = clamp(s.op[t][n] - 6, -100, 100);
    log(s, `${nm(t)}が援兵${g.k}を${s.nodes[target].name}へ送った（${g.days}日で着く）`, 'me', [t, n]);
    return ok(`${nm(t)}の援兵${g.k}が${g.days}日で${s.nodes[target].name}に着く`);
  }
  // AI の同盟国が、人間のプレイヤーに頼みごとをする
  function aiAskHuman(s, a) {
    const me = s.player;
    if (me < 0 || s.auto || !s.nations[me].alive || D(s, a, me) == null || a === me) return;
    if (root(s, me) !== me || D(s, a, me).st !== 'ally') return;
    if (s.day < (s.nations[a].cd['askP'] || 0)) return;
    const th = threatsTo(s, a);
    const myTroops = summary(s, me).sol;
    if (th.length && myTroops >= 8) {
      const target = th[0].node.id;
      const k = Math.min(8, Math.floor(myTroops * 0.25));
      if (giftPlan(s, me, target, k)) { s.nations[a].cd['askP'] = s.day + 40; pushPending(s, { type: 'ask_troops', from: a, node: target, k }); return; }
    }
    const e = econ(s, a);
    if (s.nations[a].food < e.cons * 12 && s.nations[me].food >= 80) {
      s.nations[a].cd['askP'] = s.day + 50;
      pushPending(s, { type: 'ask_food', from: a, k: 40 });
    }
  }

  function aiVassal(s, v) {
    const N = s.nations[v], o = N.overlord;
    if (o < 0 || s.day - N.vassalSince < 60) return;
    const vm = milOf(s, v) + 2, om = milOf(s, o) + 2;
    let p = 0.01;
    if (vm > 0.9 * om) p = 0.3; else if (vm > 0.55 * om && warsOf(s, o).length) p = 0.2; else if (vm > 0.7 * om) p = 0.08;
    if (s.day - s.nations[o].lastLoss < 40) p += 0.15;
    p *= 1.3 - NAT[v].loyal;
    if (rnd(s) < p) rebel(s, v);
  }

  function opinionDrift(s) {
    const roots = aliveRoots(s);
    for (const a of roots) {
      const th = threatOf(s, a);
      for (const b of roots) {
        if (a === b) continue;
        let o = s.op[a][b];
        o += clamp(-s.nations[b].infamy * 0.5 - o, -2, 2);
        const st = D(s, a, b).st;
        if (st === 'ally' && o < 60) o += 3;
        if (st === 'war') o -= 2;
        if (th === b && st !== 'ally') o -= 5;
        if (roots.some((c) => c !== a && c !== b && D(s, a, c).st === 'war' && D(s, b, c).st === 'war')) o += 4;
        if (st === 'peace' && borders(s, a, b)) o -= 1;
        s.op[a][b] = clamp(o, -100, 100);
      }
    }
  }

  // ---- AI の内政と軍事 ------------------------------------------------
  const r5up = (v) => Math.ceil(v * 20 - 1e-9) / 20;
  const r5 = (v) => Math.round(v * 20) / 20;
  function aiJobs(s, n) {
    const N = s.nations[n], e = econ(s, n);
    let need = e.cons * 1.12;
    const days = e.cons > 0 ? N.food / e.cons : 99;
    if (days < 25) need *= 1.3; else if (days > 160) need *= 0.55; else if (days > 90) need *= 0.8;
    // 隣に空白の地があれば、使者に持たせる分も獲る
    const hasNeutral = s.nodes.some((x) => x.owner < 0 && s.adj[x.id].some((j) => s.nodes[j].owner === n));
    if (hasNeutral && days < 120) need += Math.min(1.6, 0.25 * e.foodAt1);
    if (N.overlord >= 0) need /= 1 - C.TRIBUTE;
    const ff = r5up(clamp(need / Math.max(0.01, e.foodAt1), 0.15, 0.9));
    const rest = 1 - ff;
    const ironOK = N.ironTech && e.mount > 0;
    const weap = N.spears + N.swords;
    const fm = ironOK ? r5(rest * 0.35) : 0;
    const fs = weap < 6 ? r5(rest * 0.3) : 0;
    N.jobs = { food: ff, smith: Math.min(fs, Math.max(0, 1 - ff - fm)), mine: fm };
    N.smithPref = ironOK ? 'sword' : 'spear';
  }
  function wallCost(nd) {
    if (nd.wall === 0) return { wood: 40, iron: 0, era: 0 };
    if (nd.wall === 1) return { wood: 100, iron: 0, era: 1 };
    if (nd.wall === 2) return { wood: 120, iron: 30, era: 2 };
    return null;
  }
  function devCost(nd) {
    if (nd.dev >= 3) return null;
    return { wood: 50 * (nd.dev + 1), food: 20 * (nd.dev + 1), era: 1 };
  }
  function aiBuild(s, n) {
    const N = s.nations[n];
    const cap = s.nodes[N.capital];
    if (s.era === 2 && !N.ironTech) {
      const e = econ(s, n);
      if (N.wood >= C.IRON_W + (e.mount ? 0 : 150) && N.food >= C.IRON_F + 20) learnIron(s, n);
    }
    if (cap.owner === n && cap.wall < 2 && buildWall(s, n, cap.id).ok) return;
    if (N.wood < 140) return;
    const own = s.nodes.filter((x) => x.owner === n);
    const hot = own.filter((x) => s.adj[x.id].some((j) => { const o = s.nodes[j].owner; return o >= 0 && o !== n && !friendly(s, n, o); }));
    hot.sort((x, y) => x.wall - y.wall);
    if (hot.length && hot[0].wall < 2 && N.wood >= 160 && buildWall(s, n, hot[0].id).ok) return;
    if (s.era >= 1 && N.wood >= 220) {
      own.sort((x, y) => (x.dev - y.dev) || (y.pop - x.pop));
      for (const x of own) if (x.pop > capOf(x) * 0.8 && develop(s, n, x.id).ok) return;
    }
    if (N.wood >= 300 && cap.owner === n && cap.wall < 3) buildWall(s, n, cap.id);
  }
  function aiRecruit(s, n) {
    const N = s.nations[n], P = NAT[n], e = econ(s, n);
    const atW = warsOf(s, n).length > 0 || !!N.plan;
    let target = Math.floor((e.pop + e.sol) * (0.18 + 0.2 * Math.max(P.aggr, 0.45) + (atW ? 0.14 : 0) + (threatOf(s, n) >= 0 ? 0.06 : 0)));
    const maxSol = Math.floor(((e.foodAt1 * 0.8 * (N.overlord >= 0 ? 1 - C.TRIBUTE : 1)) / e.ext - e.pop * C.EAT_POP) / C.EAT_SOL);
    target = Math.min(target, maxSol);
    // 鉄剣への持ち替え
    if (N.swords > 0) for (const nd of s.nodes) if (nd.owner === n && nd.sp > 0 && N.swords > 0) upgrade(s, n, nd.id);
    let sol = e.sol;
    for (let g = 0; g < 2 && sol < target && N.spears + N.swords > 0; g++) {
      let best = null;
      for (const nd of s.nodes) if (nd.owner === n && nd.pop >= 8 && (!best || nd.pop > best.pop)) best = nd;
      if (!best) break;
      if (!recruit(s, n, best.id, N.swords > 0 ? 'sword' : 'spear', 1).ok) break;
      sol++;
    }
  }
  function pathNext(s, n, from, to) {
    const prev = {}; prev[from] = -1;
    const q = [from];
    while (q.length) {
      const x = q.shift();
      if (x === to) break;
      for (const j of s.adj[x]) if (prev[j] === undefined && s.nodes[j].owner === n) { prev[j] = x; q.push(j); }
    }
    if (prev[to] === undefined) return -1;
    let x = to;
    while (prev[x] !== from) { x = prev[x]; if (x === -1) return -1; }
    return x;
  }
  function aiMilitary(s, n) {
    const N = s.nations[n], P = NAT[n];
    const own = s.nodes.filter((x) => x.owner === n);
    if (!own.length) return;
    const total = own.reduce((t, x) => t + x.sp + x.ir, 0);
    if (total === 0) return;
    const atW = warsOf(s, n).length > 0;
    const hostileAdj = (id) => s.adj[id].some((j) => { const o = s.nodes[j].owner; return o >= 0 && atWar(s, n, o); });
    const reserve = (nd) => (N.capital === nd.id ? Math.max(4, Math.round(total * (atW ? 0.35 : 0.25))) : hostileAdj(nd.id) ? 2 : 1);
    const likesForce = P.aggr - (n === 3 ? 0.3 : 0) >= 0.45;

    // 使者
    if (N.overlord < 0 || true) {
      const e = econ(s, n);
      const spare = N.food - envoyCost(n) - e.cons * 15;
      if (spare > 0) {
        let bestT = null, bs = -1;
        for (const sN of own) for (const j of s.adj[sN.id]) {
          const t = s.nodes[j];
          if (t.owner >= 0) continue;
          if (s.day < (N.envoyCd[t.id] || 0)) continue;
          const sc = t.infl[n] + t.pop * 0.5 + (t.terrain === 'mountain' ? 6 : 0);
          if (sc > bs) { bs = sc; bestT = t; }
        }
        if (bestT) envoy(s, n, bestT.id);
      }
    }

    // 攻撃
    const cands = [];
    for (const sN of own) {
      const g = sN.sp + sN.ir, res = reserve(sN);
      if (g - res < 3) continue;
      const frac = (g - res) / g;
      const A = power(sN.sp, sN.ir, n) * frac;
      for (const j of s.adj[sN.id]) {
        const t = s.nodes[j];
        if (t.owner === n) continue;
        const Dn = nodeDef(s, t);
        if (t.owner < 0) {
          const toEnemy = atW && s.adj[t.id].some((k) => { const o = s.nodes[k].owner; return o >= 0 && atWar(s, n, o); });
          if (!likesForce && !toEnemy && t.infl[n] < 60 && N.food > 30) continue;
          if (A >= 1.45 * Dn + 2) cands.push({ s: sN, t, frac, sc: 10 + t.pop - Dn + (toEnemy ? 20 : atW ? -15 : 0) });
        } else if (atWar(s, n, t.owner)) {
          if (A < 1.4 * Dn + 1) continue;
          // 取ったあと守りきれるか
          let counter = 0;
          for (const k of s.adj[t.id]) { const u = s.nodes[k]; if (u.id !== sN.id && u.owner >= 0 && atWar(s, n, u.owner)) counter = Math.max(counter, power(u.sp, u.ir, u.owner)); }
          if (!isCapital(s, t) && counter > (A - 0.6 * Dn) * 1.1) continue;
          cands.push({ s: sN, t, frac, sc: (isCapital(s, t) ? 100 : 20) + t.pop - Dn });
        }
      }
    }
    cands.sort((x, y) => y.sc - x.sc);
    const used = {}, hit = {};
    let attacks = 0;
    for (const c of cands) {
      if (used[c.s.id] || hit[c.t.id]) continue;
      if (dispatch(s, n, c.s.id, c.t.id, Math.round(c.s.sp * c.frac), Math.round(c.s.ir * c.frac))) {
        used[c.s.id] = 1; hit[c.t.id] = 1;
        if (++attacks >= 2) break;
      }
    }

    // 囲まれた拠点：勝てるなら打って出る
    for (const x of own) {
      const foes = besiegers(s, x.id).filter((a) => atWar(s, n, a.owner));
      if (!foes.length) continue;
      const fp = Math.max(...foes.map((a) => power(a.sp, a.ir, a.owner)));
      if (power(x.sp, x.ir, n) > 1.6 * fp) sally(s, n, x.id);
    }

    // 配置換え
    const have = {}, w = {};
    for (const x of own) have[x.id] = x.sp + x.ir;
    for (const a of s.armies) if (a.owner === n && have[a.to] !== undefined) have[a.to] += a.sp + a.ir;
    let focus = null, fd = 1e9;
    let sw = 0;
    for (const x of own) {
      let ww = 0;
      for (const j of s.adj[x.id]) {
        const u = s.nodes[j];
        if (u.owner === n) continue;
        if (u.owner < 0) ww += 0.4;
        else if (atWar(s, n, u.owner)) {
          ww += 3 + power(u.sp, u.ir, u.owner) * 0.15;
          const dd = nodeDef(s, u) - (isCapital(s, u) ? 8 : 0);
          if (dd < fd) { fd = dd; focus = x; }
        } else if (!friendly(s, n, u.owner)) ww += 0.8 + power(u.sp, u.ir, u.owner) * 0.04;
      }
      if (N.plan) for (const j of s.adj[x.id]) { const u = s.nodes[j]; if (u.owner >= 0 && root(s, u.owner) === N.plan.t) { ww += 3; break; } }
      if (N.capital === x.id) ww = Math.max(ww, 1) + (atW ? 2 : 1);
      for (const a of s.armies) if (a.to === x.id && a.owner !== n && atWar(s, n, a.owner)) ww += 2 + power(a.sp, a.ir, a.owner) * 0.25;
      w[x.id] = ww; sw += ww;
    }
    if (focus) { const add = Math.max(6, sw * C.FOCUS); w[focus.id] += add; sw += add; }
    if (sw <= 0) return;
    const tot2 = own.reduce((t, x) => t + have[x.id], 0);
    const want = {};
    for (const x of own) want[x.id] = (tot2 * w[x.id]) / sw;
    for (const x of own) {
      const g = x.sp + x.ir;
      if (g === 0 || used[x.id]) continue;
      let surplus = w[x.id] === 0 ? g : Math.min(g, Math.floor(have[x.id] - want[x.id]));
      if (surplus < (w[x.id] === 0 ? 1 : 2)) continue;
      let d = null, dd = 0.99;
      for (const y of own) { const df = want[y.id] - have[y.id]; if (y !== x && df > dd) { dd = df; d = y; } }
      if (!d) continue;
      const nx = pathNext(s, n, x.id, d.id);
      if (nx < 0) continue;
      const amt = w[x.id] === 0 ? g : Math.min(surplus, Math.ceil(dd));
      const ir = Math.min(x.ir, Math.round((amt * x.ir) / g)), sp = Math.min(x.sp, amt - ir);
      if (dispatch(s, n, x.id, nx, sp, ir)) { have[x.id] -= sp + ir; have[d.id] += sp + ir; }
    }
  }
  function aiAct(s, n) {
    const N = s.nations[n];
    if ((s.day + n) % 9 === 0 || N.food < 5) aiJobs(s, n);
    aiBuild(s, n);
    aiRecruit(s, n);
    aiMilitary(s, n);
  }

  // ---- プレイヤーも AI も使う行動 -------------------------------------
  const ok = (msg) => ({ ok: true, msg: msg || '' });
  const no = (msg) => ({ ok: false, msg });
  function setJobs(s, n, j) {
    const N = s.nations[n];
    let f = clamp(r5(j.food), 0, 1), sm = clamp(r5(j.smith), 0, 1), m = clamp(r5(j.mine), 0, 1);
    if (f + sm + m > 1.0001) return no('合わせて100%までです');
    N.jobs = { food: f, smith: sm, mine: m };
    return ok();
  }
  function recruit(s, n, id, type, count) {
    const N = s.nations[n], nd = s.nodes[id];
    if (nd.owner !== n) return no('自分の拠点ではありません');
    const stock = type === 'sword' ? N.swords : N.spears;
    const k = Math.min(count, stock, Math.floor(nd.pop - 3));
    if (stock <= 0) return no(type === 'sword' ? '鉄剣がありません' : '槍がありません。鍛冶に人を回しましょう');
    if (k <= 0) return no('これ以上は人を出せません');
    nd.pop -= k;
    if (type === 'sword') { N.swords -= k; nd.ir += k; } else { N.spears -= k; nd.sp += k; }
    return ok(`${k}人を兵にした`);
  }
  function disband(s, n, id, count) {
    const N = s.nations[n], nd = s.nodes[id];
    if (nd.owner !== n) return no('自分の拠点ではありません');
    let k = Math.min(count, nd.sp + nd.ir);
    if (k <= 0) return no('兵がいません');
    const total = k;
    const a = Math.min(k, nd.sp); nd.sp -= a; N.spears += a; k -= a;
    nd.ir -= k; N.swords += k;
    nd.pop += total;
    return ok(`${total}人を村に帰した`);
  }
  function upgrade(s, n, id) {
    const N = s.nations[n], nd = s.nodes[id];
    if (nd.owner !== n) return no('自分の拠点ではありません');
    const k = Math.min(nd.sp, N.swords);
    if (k <= 0) return no('持ち替える兵か鉄剣がありません');
    nd.sp -= k; nd.ir += k; N.swords -= k; N.spears += k;
    return ok(`${k}人が鉄剣に持ち替えた`);
  }
  function buildWall(s, n, id) {
    const N = s.nations[n], nd = s.nodes[id];
    if (nd.owner !== n) return no('自分の拠点ではありません');
    const c = wallCost(nd);
    if (!c) return no('これ以上は築けません');
    if (s.era < c.era) return no(`${ERA[c.era]}になれば築けます`);
    if (c.iron && !N.ironTech) return no('製鉄を学ぶ必要があります');
    if (N.wood < c.wood || N.iron < c.iron) return no('資材が足りません');
    N.wood -= c.wood; N.iron -= c.iron; nd.wall++;
    return ok('守りを固めた');
  }
  function develop(s, n, id) {
    const N = s.nations[n], nd = s.nodes[id];
    if (nd.owner !== n) return no('自分の拠点ではありません');
    const c = devCost(nd);
    if (!c) return no('これ以上は広げられません');
    if (s.era < c.era) return no(`${ERA[c.era]}になれば開拓できます`);
    if (N.wood < c.wood || N.food < c.food) return no('資材が足りません');
    N.wood -= c.wood; N.food -= c.food; nd.dev++;
    return ok('土地を切り開いた');
  }
  function learnIron(s, n) {
    const N = s.nations[n];
    if (N.ironTech) return no('すでに学んでいます');
    if (s.era < 2) return no('鉄の時代になれば学べます');
    if (N.wood < C.IRON_W || N.food < C.IRON_F) return no('資材が足りません');
    N.wood -= C.IRON_W; N.food -= C.IRON_F; N.ironTech = true;
    log(s, `${nm(n)}が製鉄を身につけた`, isHuman(s, n) ? 'me' : 'info', [n]);
    return ok('製鉄を学んだ');
  }
  function envoyCost(n) { return Math.round(C.ENVOY_COST * (n === 3 ? 0.9 : 1)); }
  function canEnvoy(s, n, id) {
    const nd = s.nodes[id];
    if (nd.owner >= 0) return false;
    return s.adj[id].some((j) => s.nodes[j].owner === n);
  }
  function envoy(s, n, id) {
    const N = s.nations[n], nd = s.nodes[id];
    if (nd.owner >= 0) return no('空白の地ではありません');
    if (!canEnvoy(s, n, id)) return no('自分の拠点と隣り合っていません');
    if (s.day < (N.envoyCd[id] || 0)) return no('使者はまだ戻っていません');
    if (N.food < envoyCost(n)) return no('手みやげの食料が足りません');
    N.food -= envoyCost(n);
    N.envoyCd[id] = s.day + C.ENVOY_CD;
    nd.infl[n] += C.ENVOY_GAIN;
    if (joinIfReady(s, n, nd)) return ok(`${nd.name}が仲間になった`);
    return ok('使者を送った');
  }
  function joinIfReady(s, n, nd) {
    if (nd.owner >= 0 || nd.infl[n] < 100) return false;
    nd.owner = n; nd.sp = Math.round(nd.militia * 0.5); nd.ir = 0; nd.infl = [0, 0, 0, 0, 0];
    s.nations[n].lastGain = s.day;
    log(s, `${nd.name}の人々が${nm(n)}に加わった`, isHuman(s, n) ? 'me' : 'info', [n]);
    fx(s, 'join', nd.id, n);
    return true;
  }
  // 出陣の前に、何が起きるかを調べる
  function sendInfo(s, n, from, to) {
    const A = s.nodes[from], B = s.nodes[to];
    const info = { kind: 'move', A: power(A.sp, A.ir, n), D: 0, days: 0 };
    if (A.owner === n && B.owner === n) {
      const r = route(s, n, from, to);
      if (!r) { info.kind = 'blocked'; info.why = '自分の領地を通って行けません'; return info; }
      info.path = r.path; info.days = r.days;
      return info;
    }
    if (A.owner !== n || s.adj[from].indexOf(to) < 0) { info.kind = 'blocked'; info.why = '隣り合った自分の拠点からしか出せません'; return info; }
    info.days = travelDays(s, from, to);
    if (B.owner === n) return info;
    info.D = nodeDef(s, B);
    if (B.owner < 0) { info.kind = 'neutral'; return info; }
    const r = rel(s, n, B.owner);
    if (r === 'war') info.kind = 'attack';
    else if (r === 'vassal' || r === 'sibling') { info.kind = 'blocked'; info.why = '同じ陣営の拠点には攻め込めません'; }
    else if (r === 'overlord') info.kind = 'rebel';
    else if (s.nations[n].overlord >= 0) { info.kind = 'blocked'; info.why = '傘下の国は勝手に戦を始められません'; }
    else if (r === 'ally') info.kind = 'betray';
    else info.kind = 'war';
    return info;
  }
  function send(s, n, from, to, frac) {
    const info = sendInfo(s, n, from, to);
    if (info.kind === 'blocked') return no(info.why);
    const A = s.nodes[from], B = s.nodes[to];
    let sp = Math.round(A.sp * frac), ir = Math.round(A.ir * frac);
    if (sp + ir <= 0) { if (A.ir > 0) ir = 1; else if (A.sp > 0) sp = 1; else return no('兵がいません'); }
    if (info.kind === 'rebel') rebel(s, n);
    else if (info.kind === 'war' || info.kind === 'betray') declareWar(s, n, B.owner);
    dispatch(s, n, from, to, sp, ir, info.path);
    return ok(info.kind === 'move' ? `兵を動かした（${info.days}日で着く）` : '出陣した');
  }
  // プレイヤーの外交
  function dipAction(s, n, t, act) {
    const N = s.nations[n], T = s.nations[t];
    if (!T.alive) return no('その国はもうありません');
    if (act === 'rebel') { if (N.overlord !== t) return no('宗主国ではありません'); rebel(s, n); return ok('独立を宣言した'); }
    if (act === 'gift') {
      if (N.food < C.GIFT) return no('食料が足りません');
      N.food -= C.GIFT;
      const tr = root(s, t);
      s.op[tr][n] = clamp(s.op[tr][n] + (s.op[tr][n] > 50 ? 4 : 8), -100, 100);
      return ok(`${nm(t)}に食料を贈った`);
    }
    if (!hasMet(s, n, t)) return no('まだ行き来のない国です');
    if (N.overlord >= 0) return no('傘下にいるあいだは、自分で外交はできません');
    if (T.overlord >= 0) return no(`${nm(t)}は${nm(T.overlord)}の傘下です`);
    const d = D(s, n, t);
    if (act === 'war') { if (d.st === 'war') return no('すでに戦っています'); declareWar(s, n, t); return ok('宣戦を布告した'); }
    if (act === 'ally') {
      if (d.st !== 'peace') return no(d.st === 'war' ? '戦っている相手とは組めません' : 'すでに同盟しています');
      if (!cdOK(s, n, 'ally' + t, 10)) return no('少し前に断られたばかりです');
      if (evalAlly(s, t, n) >= 15) { makeAlly(s, n, t); return ok('同盟が成った'); }
      return no(`${nm(t)}は首を縦に振らなかった`);
    }
    if (act === 'break') { if (d.st !== 'ally') return no('同盟していません'); breakAlly(s, n, t); return ok('同盟を解いた'); }
    if (act === 'peace') {
      if (d.st !== 'war') return no('戦っていません');
      if (!cdOK(s, n, 'peace' + t, 10)) return no('少し前に断られたばかりです');
      if (evalPeace(s, t, n) >= 30) { makePeace(s, n, t); return ok('和平が成った'); }
      return no(`${nm(t)}は戦いをやめる気がない`);
    }
    if (act === 'submit') { makeVassal(s, n, t); return ok(`${nm(t)}の傘下に入った`); }
    if (act === 'askTroops') return askHelp(s, n, t, 'troops');
    if (act === 'askFood') return askHelp(s, n, t, 'food');
    if (act === 'demand') {
      if (!cdOK(s, n, 'demand' + t, 20)) return no('少し前に断られたばかりです');
      if (evalDemand(s, t, n) >= 0) { makeVassal(s, t, n); return ok(`${nm(t)}が傘下に入った`); }
      s.op[t][n] = clamp(s.op[t][n] - 10, -100, 100);
      return no(`${nm(t)}は従うことを拒んだ`);
    }
    return no('?');
  }
  function hint(s, n, t, act) {
    let v = 0;
    if (act === 'ally') v = evalAlly(s, t, n) - 15;
    else if (act === 'peace') v = evalPeace(s, t, n) - 30;
    else if (act === 'demand') v = evalDemand(s, t, n);
    else if (act === 'ask') v = willHelp(s, t, n) - 5;
    else return '';
    return v >= 5 ? '受けそう' : v >= -10 ? 'あと一歩' : '難しい';
  }
  function resolve(s, choice) {
    const p = s.pending.shift();
    if (!p) return;
    const me = s.player;
    if (p.type === 'event') {
      const msg = applyEvent(s, me, p.ev, p.d, +choice);
      log(s, `${EVENTS[p.ev].title}：${msg}`, 'me', [me]);
    } else if (p.type === 'ask_troops') {
      if (choice === 'yes') {
        const g = sendGift(s, me, p.node, p.k);
        if (g) { s.op[p.from][me] = clamp(s.op[p.from][me] + 18, -100, 100); log(s, `${nm(me)}が${nm(p.from)}の${s.nodes[p.node].name}へ援兵${g.k}を送った（${g.days}日で着く）`, 'me', [me, p.from]); }
      } else { s.op[p.from][me] = clamp(s.op[p.from][me] - 12, -100, 100); log(s, `${nm(me)}は${nm(p.from)}の援兵の頼みを断った`, 'me', [me, p.from]); }
    } else if (p.type === 'ask_food') {
      if (choice === 'yes' && s.nations[me].food >= p.k) {
        s.nations[me].food -= p.k; s.nations[p.from].food += p.k;
        s.op[p.from][me] = clamp(s.op[p.from][me] + 12, -100, 100);
        log(s, `${nm(me)}が${nm(p.from)}へ食料${p.k}を送った`, 'me', [me, p.from]);
      } else s.op[p.from][me] = clamp(s.op[p.from][me] - 6, -100, 100);
    } else if (p.type === 'ally_offer') {
      if (choice === 'yes') makeAlly(s, me, p.from); else s.op[p.from][me] = clamp(s.op[p.from][me] - 5, -100, 100);
    } else if (p.type === 'peace_offer') {
      if (choice === 'yes') makePeace(s, me, p.from);
    } else if (p.type === 'call') {
      if (!s.nations[p.against].alive || s.nations[p.against].overlord >= 0 || s.nations[me].overlord >= 0) return;
      if (choice === 'yes') {
        if (D(s, me, p.against).st === 'ally') declareWar(s, me, p.against);
        else if (D(s, me, p.against).st !== 'war') { setWar(s, me, p.against); log(s, `${nm(me)}が${nm(p.from)}に味方して参戦した`, 'big', [me, p.from, p.against]); }
        s.op[p.from][me] = clamp(s.op[p.from][me] + 15, -100, 100);
      } else if (p.defensive) {
        s.op[p.from][me] = clamp(s.op[p.from][me] - 25, -100, 100);
        s.nations[me].infamy += 8;
        log(s, `${nm(me)}は同盟国の${nm(p.from)}を助けなかった`, 'big', [me, p.from]);
      } else s.op[p.from][me] = clamp(s.op[p.from][me] - 5, -100, 100);
    } else if (p.type === 'submit_offer') {
      if (choice === 'yes' && s.nations[p.from].alive && s.nations[p.from].overlord < 0) makeVassal(s, p.from, me);
    } else if (p.type === 'submit_demand') {
      if (choice === 'yes' && s.nations[me].overlord < 0) makeVassal(s, me, p.from);
    } else if (p.type === 'conquer') {
      capitulate(s, p.loser, me, choice === 'vassal' ? 'vassal' : 'destroy', p.node, p.from);
    } else if (p.type === 'surrender') {
      capitulate(s, me, p.to, choice === 'vassal' ? 'vassal' : 'destroy', p.node, p.from);
    }
    checkEnd(s);
  }

  // ---- 出来事 ---------------------------------------------------------
  // 各国にときどき起きる。プレイヤーには選択肢として出し、AI は自分で選ぶ
  const ownNodes = (s, n) => s.nodes.filter((x) => x.owner === n);
  const EVENTS = {
    harvest: {
      title: '豊作',
      w: (s, n) => 3,
      make: () => ({}),
      text: () => '今年は作物がよく実った。',
      choices: [
        { label: '蔵に蓄える', sub: '食料 +40', fn: (s, n) => { s.nations[n].food += 40; return '食料を40蓄えた'; } },
        { label: '祭りを開く', sub: '食料 +10、すべての拠点で人口 +2', fn: (s, n) => { s.nations[n].food += 10; for (const x of ownNodes(s, n)) x.pop += 2; return '祭りで人が集まった'; } },
      ],
      ai: (s, n) => (s.nations[n].food < 120 ? 0 : 1),
    },
    refugees: {
      title: '流れ者',
      w: (s, n) => 2,
      make: (s) => ({ k: 6 + Math.floor(rnd(s) * 6) }),
      text: (s, n, d) => `よその土地を追われた${d.k}人が、住まわせてほしいと都に来た。`,
      choices: [
        { label: '受け入れる', sub: (s, n, d) => `食料 −${d.k * 3}、都の人口 +${d.k}`, need: (s, n, d) => s.nations[n].food >= d.k * 3,
          fn: (s, n, d) => { const N = s.nations[n]; N.food -= d.k * 3; s.nodes[N.capital].pop += d.k; return `${d.k}人が都に住みついた`; } },
        { label: '追い返す', sub: '何も起きない', fn: () => '流れ者は去っていった' },
      ],
      ai: (s, n, d) => (s.nations[n].food > d.k * 3 + econ(s, n).cons * 20 ? 0 : 1),
    },
    bandits: {
      title: '山賊',
      w: (s, n) => 2.5,
      make: (s, n) => {
        const own = ownNodes(s, n);
        const edge = own.filter((x) => s.nations[n].capital !== x.id);
        const nd = (edge.length ? edge : own)[Math.floor(rnd(s) * (edge.length ? edge.length : own.length))];
        return { node: nd.id, str: Math.round(5 + s.day / 25), pay: Math.round(15 + s.day / 12) };
      },
      text: (s, n, d) => `${s.nodes[d.node].name}の近くに、山賊が出た（力 ${d.str}）。食料を${d.pay}よこせと言ってきた。いまの守りの力は${Math.round(nodeDef(s, s.nodes[d.node]))}。`,
      choices: [
        { label: '食料を渡す', sub: (s, n, d) => `食料 −${d.pay}`, need: (s, n, d) => s.nations[n].food >= d.pay,
          fn: (s, n, d) => { s.nations[n].food -= d.pay; return '山賊は食料を持って去った'; } },
        { label: '迎え撃つ', sub: '勝てば木 +25。負ければ人と蓄えを奪われる',
          fn: (s, n, d) => {
            const nd = s.nodes[d.node], N = s.nations[n];
            if (nd.owner !== n) return '山賊はどこかへ消えた';
            if (nodeDef(s, nd) * (0.85 + 0.3 * rnd(s)) >= d.str * (0.85 + 0.3 * rnd(s))) {
              N.wood += 25; fx(s, 'hold', nd.id, n);
              return `${nd.name}で山賊を追い払い、木を25手に入れた`;
            }
            nd.pop *= 0.75; nd.sp = Math.floor(nd.sp / 2); nd.ir = Math.floor(nd.ir / 2);
            N.food *= 0.8; N.wood *= 0.8;
            return `${nd.name}が山賊に荒らされた。人と蓄えを奪われた`;
          } },
      ],
      ai: (s, n, d) => (nodeDef(s, s.nodes[d.node]) > d.str * 1.1 || s.nations[n].food < d.pay ? 1 : 0),
    },
    smith: {
      title: '旅の鍛冶',
      w: (s, n) => 2,
      make: () => ({}),
      text: () => '腕のいい鍛冶が通りかかった。木を出せば、槍を打っていくという。',
      choices: [
        { label: '槍を打ってもらう', sub: '木 −30、槍 +5', need: (s, n) => s.nations[n].wood >= 30,
          fn: (s, n) => { s.nations[n].wood -= 30; s.nations[n].spears += 5; return '槍が5本増えた'; } },
        { label: '断る', sub: '何も起きない', fn: () => '鍛冶は次の国へ向かった' },
      ],
      ai: (s, n) => (s.nations[n].wood >= 60 ? 0 : 1),
    },
    rain: {
      title: '長雨',
      w: (s, n) => 1.5,
      make: () => ({}),
      text: () => '雨がやまない。このままでは蔵の食料が傷む。',
      choices: [
        { label: '蔵を建て直す', sub: '木 −35', need: (s, n) => s.nations[n].wood >= 35, fn: (s, n) => { s.nations[n].wood -= 35; return '蔵を守りきった'; } },
        { label: 'しのぐ', sub: '食料の4分の1が傷む', fn: (s, n) => { s.nations[n].food *= 0.75; return '食料の4分の1が傷んだ'; } },
      ],
      ai: (s, n) => (s.nations[n].wood >= 70 ? 0 : 1),
    },
    merchant: {
      title: '商人',
      w: (s, n) => 2,
      make: () => ({}),
      text: () => '海の向こうの商人が、品を取り替えないかと言ってきた。',
      choices: [
        { label: '木を食料に', sub: '木 −40、食料 +50', need: (s, n) => s.nations[n].wood >= 40, fn: (s, n) => { s.nations[n].wood -= 40; s.nations[n].food += 50; return '木40を食料50に替えた'; } },
        { label: '食料を木に', sub: '食料 −40、木 +50', need: (s, n) => s.nations[n].food >= 40, fn: (s, n) => { s.nations[n].food -= 40; s.nations[n].wood += 50; return '食料40を木50に替えた'; } },
        { label: '断る', sub: '何も起きない', fn: () => '商人は船に戻った' },
      ],
      ai: (s, n) => { const N = s.nations[n]; return N.wood > N.food + 60 && N.wood >= 40 ? 0 : N.food > N.wood + 80 && N.food >= 40 ? 1 : 2; },
    },
    guide: {
      title: '顔の利く旅人',
      w: (s, n) => (s.nodes.some((x) => x.owner < 0 && canEnvoy(s, n, x.id)) ? 2 : 0),
      make: (s, n) => { const c = s.nodes.filter((x) => x.owner < 0 && canEnvoy(s, n, x.id)); return { node: c[Math.floor(rnd(s) * c.length)].id }; },
      text: (s, n, d) => `${s.nodes[d.node].name}に顔の利く旅人が、口をきいてやろうと言う。`,
      choices: [
        { label: '頼む', sub: '食料 −10、なびき具合 +45', need: (s, n) => s.nations[n].food >= 10,
          fn: (s, n, d) => {
            const nd = s.nodes[d.node];
            if (nd.owner >= 0) return '旅人の口ききは間に合わなかった';
            s.nations[n].food -= 10; nd.infl[n] += 45;
            return joinIfReady(s, n, nd) ? `${nd.name}が仲間になった` : `${nd.name}の人々の気持ちがこちらに傾いた`;
          } },
        { label: '断る', sub: '何も起きない', fn: () => '旅人は去った' },
      ],
      ai: () => 0,
    },
    plague: {
      title: '流行り病',
      w: (s, n) => (s.day > 120 ? 1 : 0),
      make: (s, n) => { const own = ownNodes(s, n).sort((x, y) => y.pop - x.pop); return { node: own[0].id }; },
      text: (s, n, d) => `${s.nodes[d.node].name}で病がはやりはじめた。`,
      choices: [
        { label: '薬草を配る', sub: '食料 −25、人口 −5%', need: (s, n) => s.nations[n].food >= 25,
          fn: (s, n, d) => { s.nations[n].food -= 25; s.nodes[d.node].pop *= 0.95; return '病はおさまった'; } },
        { label: '耐える', sub: '人口 −20%', fn: (s, n, d) => { s.nodes[d.node].pop *= 0.8; return `${s.nodes[d.node].name}の人が2割減った`; } },
      ],
      ai: (s, n) => (s.nations[n].food >= 60 ? 0 : 1),
    },
    vein: {
      title: '鉱脈',
      w: (s, n) => (s.era === 2 && s.nations[n].ironTech && ownNodes(s, n).some((x) => x.terrain === 'mountain') ? 2 : 0),
      make: () => ({}),
      text: () => '山で、質のいい鉱脈が見つかった。',
      choices: [{ label: '掘り出す', sub: '鉄 +25', fn: (s, n) => { s.nations[n].iron += 25; return '鉄を25掘り出した'; } }],
      ai: () => 0,
    },
  };
  function choiceSub(c, s, n, d) { return typeof c.sub === 'function' ? c.sub(s, n, d) : c.sub; }
  function choiceOK(c, s, n, d) { return !c.need || c.need(s, n, d); }
  function applyEvent(s, n, key, d, i) {
    const E = EVENTS[key];
    let c = E.choices[i];
    if (!c || !choiceOK(c, s, n, d)) c = E.choices.find((x) => choiceOK(x, s, n, d)) || E.choices[E.choices.length - 1];
    return c.fn(s, n, d);
  }
  function eventsDay(s) {
    for (const N of s.nations) {
      if (!N.alive || s.day < (N.nextEv || 0)) continue;
      N.nextEv = s.day + 40 + Math.floor(rnd(s) * 30);
      if (!ownNodes(s, N.id).length) continue;
      const keys = Object.keys(EVENTS), ws = keys.map((k) => EVENTS[k].w(s, N.id));
      let r = rnd(s) * ws.reduce((a, b) => a + b, 0), key = keys[0];
      for (let i = 0; i < keys.length; i++) { r -= ws[i]; if (r <= 0) { key = keys[i]; break; } }
      const d = EVENTS[key].make(s, N.id);
      if (isHuman(s, N.id)) s.pending.push({ type: 'event', ev: key, d });
      else applyEvent(s, N.id, key, d, EVENTS[key].ai(s, N.id, d));
    }
  }

  // ---- 一日 -----------------------------------------------------------
  function checkEnd(s) {
    if (s.over) return;
    if (s.player >= 0 && !s.nations[s.player].alive) { s.over = { result: 'lose', day: s.day, winner: -1 }; return; }
    const roots = aliveRoots(s);
    if (roots.length === 1) {
      const w = roots[0];
      const res = s.player < 0 ? 'watch' : w === s.player ? 'win' : s.nations[s.player].overlord === w ? 'vassal' : 'lose';
      s.over = { result: res, day: s.day, winner: w };
      log(s, `${nm(w)}が天下をひとつにまとめた。`, 'big', [w]);
    }
  }
  function step(s) {
    if (s.over || s.pending.length) return false;
    s.day++;
    if (s.era === 0 && s.day >= C.ERA1) { s.era = 1; log(s, '開拓の時代が来た。土地を切り開き、石垣を積めるようになった。', 'big'); }
    if (s.era === 1 && s.day >= C.ERA2) { s.era = 2; log(s, '鉄の時代が来た。山を持つ国は、製鉄を学べば鉄の剣を打てる。', 'big'); }
    for (const N of s.nations) if (N.alive) economyDay(s, N.id);
    // 軍
    const arrived = [], sieges = [];
    for (const a of s.armies) {
      if (a.sg > 0) sieges.push(a);
      else { a.t++; if (a.t >= a.days) arrived.push(a); }
    }
    for (const a of sieges) if (s.armies.indexOf(a) >= 0 && siegeDay(s, a)) s.armies = s.armies.filter((x) => x !== a);
    if (arrived.length) {
      s.armies = s.armies.filter((a) => arrived.indexOf(a) < 0);
      for (const a of arrived) arrive(s, a);
    }
    // 空白の地
    for (const nd of s.nodes) {
      if (nd.owner >= 0) continue;
      for (let k = 0; k < 5; k++) if (nd.infl[k] > 0) nd.infl[k] = Math.max(0, nd.infl[k] - C.INFL_DECAY);
      if (nd.militia < nd.militia0) nd.militia = Math.min(nd.militia0, nd.militia + 0.05);
    }
    for (const N of s.nations) {
      if (!N.alive) continue;
      if (N.infamy > 0) N.infamy = Math.max(0, N.infamy - 0.04);
      if (isHuman(s, N.id)) continue;
      if (s.pending.length) break;
      if ((s.day + N.id) % 3 === 0) aiAct(s, N.id);
      if ((s.day + N.id * 2) % 10 === 0) { if (N.overlord < 0) { aiDip(s, N.id); aiAskHuman(s, N.id); } else aiVassal(s, N.id); }
    }
    eventsDay(s);
    if (s.day % 10 === 0) { updateMet(s); opinionDrift(s); }
    checkEnd(s);
    return true;
  }
  function dateOf(day) {
    const y = Math.floor(day / 120) + 1, q = Math.floor((day % 120) / 30), d = (day % 30) + 1;
    return { y, season: '春夏秋冬'[q], d, text: `${y}年 ${'春夏秋冬'[q]} ${d}日` };
  }

  return {
    NAT, TERR, ERA, C,
    EVENTS, choiceSub, choiceOK, DIFF, diffOf,
    newGame, step, econ, summary, dateOf, storeCap,
    root, rel, friendly, atWar, bloc, vassalsOf, aliveRoots, warsOf, alliesOf, D, borders,
    power, nodeDef, capOf, isCapital, milOf, pwOf, pwBloc, milBloc, threatOf, travelDays,
    setJobs, recruit, disband, upgrade, buildWall, develop, learnIron, envoy, canEnvoy, envoyCost,
    hasMet, giftPlan, willHelp, needyNode, wallCost, devCost, sendInfo, route, siegeDays, besiegers, sally, threatsTo, pathDays, send, dipAction, hint, resolve, checkEnd, evalAlly, evalPeace, evalDemand,
    aiAct, aiDip, aiAskHuman,
  };
});
