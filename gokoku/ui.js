/* 五つの国 — 画面と操作 */
(function () {
  'use strict';
  const $ = (q) => document.querySelector(q);
  const SAVE = 'gokoku-save-v1';
  const WALL = ['なし', '柵', '石垣', '城壁'];
  const TERR_NOTE = {
    capital: '国の中心。ここが落ちれば国は終わる。',
    forest: '木がよく採れる。',
    coast: '魚がよく獲れる。',
    plains: '作物が育ち、人が多く住める。',
    mountain: '鉄の時代になれば、鉄が掘れる。',
  };
  const DISPLAY = "'Shippori Mincho B1','Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif";
  const BODY = "'Zen Kaku Gothic New','Hiragino Sans','Yu Gothic UI','Noto Sans JP',system-ui,sans-serif";

  let S = null;      // ゲームの状態
  let P = -1;        // プレイヤーの国（観戦なら -1）
  const ui = {
    sel: -1, tab: 'base', frac: 1, speed: 0.5, lastSpeed: 0.5, seen: {}, autoPause: true, advise: true, fx: [], marks: [], hover: -1, lastLog: 0, toasts: [], down: false, dirty: false,
    acc: 0, last: 0, pick: 0, diff: 'normal', paneHtml: '', veilKey: '', confirm: null, notice: [], help: false,
    colors: null, frame: 0, started: false,
  };

  // ---- 小道具 ---------------------------------------------------------
  const nat = (n) => G.NAT[n];
  const col = (n) => (n >= 0 ? G.NAT[n].color : 'var(--neutral)');
  const fl = Math.floor;
  function attrs(d) { let s = ''; for (const k in d) s += ` data-${k}="${d[k]}"`; return s; }
  function B(act, label, small, data, cls) {
    return `<button class="btn ${cls || ''}" data-act="${act}"${attrs(data || {})}>${label}${small ? `<small>${small}</small>` : ''}</button>`;
  }
  function toast(t, big) {
    if (!t) return;
    ui.toasts.push({ t, big: !!big, until: performance.now() + (big ? 4200 : 2800) });
    if (ui.toasts.length > 2) ui.toasts.splice(0, ui.toasts.length - 2);
    renderToasts();
  }
  function say(res) { if (res && res.msg) toast(res.msg); refresh(); }
  function renderToasts() {
    $('#toasts').innerHTML = ui.toasts.map((x) => `<div class="toast${x.big ? ' big' : ''}">${x.t}</div>`).join('');
  }
  function save() { try { if (S && !S.over) localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) { /* 保存できなくても遊べる */ } }
  function loadSave() {
    try { const t = localStorage.getItem(SAVE); if (!t) return null; const o = JSON.parse(t); return o && o.v === 1 && !o.over ? o : null; } catch (e) { return null; }
  }
  function clearSave() { try { localStorage.removeItem(SAVE); } catch (e) { /* 何もしない */ } }

  // ---- 盤を描く -------------------------------------------------------
  const cv = $('#map'), cx = cv.getContext('2d');
  let W = 0, H = 0, sc = 1, ox = 0, oy = 0, dpr = 1;
  function fit() {
    const r = cv.parentElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const top = 24, bottom = 14;
    sc = Math.min(W / 104, (H - top - bottom) / 100);
    ox = (W - 100 * sc) / 2; oy = top + (H - top - bottom - 98 * sc) / 2 - 1 * sc;
  }
  const px = (x) => ox + x * sc, py = (y) => oy + y * sc;
  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const g = (n) => cs.getPropertyValue(n).trim();
    ui.colors = { sea: g('--sea'), land: g('--land'), edge: g('--land-edge'), road: g('--road'), neutral: g('--neutral'), ink: g('--ink'), bg: g('--bg'), panel: g('--panel'), danger: g('--danger') };
  }
  function shape(x, y, r, square) {
    cx.beginPath();
    if (!square) { cx.arc(x, y, r, 0, Math.PI * 2); return; }
    const q = r * 0.35, a = r * 0.98;
    cx.moveTo(x - a + q, y - a); cx.lineTo(x + a - q, y - a); cx.quadraticCurveTo(x + a, y - a, x + a, y - a + q);
    cx.lineTo(x + a, y + a - q); cx.quadraticCurveTo(x + a, y + a, x + a - q, y + a);
    cx.lineTo(x - a + q, y + a); cx.quadraticCurveTo(x - a, y + a, x - a, y + a - q);
    cx.lineTo(x - a, y - a + q); cx.quadraticCurveTo(x - a, y - a, x - a + q, y - a);
    cx.closePath();
  }
  function nodeR(nd) { return Math.max(10, (nd.terrain === 'capital' ? 4.3 : 3.5) * sc); }
  function pill(x, y, text, stroke, c) {
    cx.font = `700 10px ${BODY}`;
    const w = Math.max(18, cx.measureText(text).width + 8), h = 13;
    cx.beginPath();
    cx.rect(x - w / 2, y - h / 2, w, h);
    cx.fillStyle = c.panel; cx.fill();
    cx.lineWidth = 1.5; cx.strokeStyle = stroke; cx.stroke();
    cx.fillStyle = c.ink; cx.fillText(text, x, y + 0.5);
  }
  function draw(now) {
    if (!S || !W) return;
    if (!ui.colors || ui.frame % 45 === 0) readColors();
    ui.frame++;
    const c = ui.colors;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.fillStyle = c.sea; cx.fillRect(0, 0, W, H);
    // 島
    cx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const r = 52.5 + 2.2 * Math.sin(a * 5 + 0.6) + 1.2 * Math.sin(a * 11 + 2);
      const x = px(50 + r * Math.cos(a)), y = py(50 + r * Math.sin(a));
      if (i) cx.lineTo(x, y); else cx.moveTo(x, y);
    }
    cx.closePath(); cx.fillStyle = c.land; cx.fill();
    cx.lineWidth = 2; cx.strokeStyle = c.edge; cx.stroke();
    // 領地のにじみ
    for (const nd of S.nodes) {
      if (nd.owner < 0) continue;
      const x = px(nd.x), y = py(nd.y), R = 11.5 * sc;
      const g = cx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, nat(nd.owner).color + '66'); g.addColorStop(1, nat(nd.owner).color + '00');
      cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, R, 0, Math.PI * 2); cx.fill();
    }
    // 道
    for (const e of S.edges) {
      const a = S.nodes[e[0]], b = S.nodes[e[1]];
      let stroke = c.road, lw = 1.5, dash = [3, 4];
      if (a.owner >= 0 && a.owner === b.owner) { stroke = nat(a.owner).color; lw = 2.5; dash = []; }
      else if (a.owner >= 0 && b.owner >= 0 && G.atWar(S, a.owner, b.owner)) { stroke = c.danger; lw = 2; dash = [2, 3]; }
      if (ui.sel >= 0 && (a.id === ui.sel || b.id === ui.sel)) { lw += 1; if (stroke === c.road) stroke = c.ink; }
      cx.setLineDash(dash); cx.lineWidth = lw; cx.strokeStyle = stroke;
      cx.beginPath(); cx.moveTo(px(a.x), py(a.y)); cx.lineTo(px(b.x), py(b.y)); cx.stroke();
    }
    cx.setLineDash([]);
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    // 拠点
    for (const nd of S.nodes) {
      const x = px(nd.x), y = py(nd.y), cap = nd.terrain === 'capital', r = nodeR(nd);
      if (nd.wall > 0) {
        cx.setLineDash([4, 3]); cx.lineWidth = 0.8 + nd.wall; cx.strokeStyle = c.ink;
        shape(x, y, r + 4, cap); cx.stroke(); cx.setLineDash([]);
      }
      shape(x, y, r, cap);
      cx.fillStyle = nd.owner >= 0 ? nat(nd.owner).color : c.neutral; cx.fill();
      cx.lineWidth = nd.owner === P && P >= 0 ? 3 : 1.5; cx.strokeStyle = c.ink; cx.stroke();
      if (nd.owner < 0) {
        let ring = 0;
        for (let k = 0; k < 5; k++) {
          if (nd.infl[k] <= 0) continue;
          cx.beginPath(); cx.lineWidth = 3; cx.strokeStyle = nat(k).color;
          cx.arc(x, y, r + 3.5 + ring * 3.5, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.min(100, nd.infl[k])) / 100); cx.stroke();
          ring++;
        }
      }
      cx.fillStyle = nd.owner >= 0 ? '#fff' : c.ink;
      cx.font = `800 ${Math.round(r * 1.02)}px ${DISPLAY}`;
      cx.fillText(G.TERR[nd.terrain].label, x, y + 1);
      const n = nd.owner >= 0 ? String(nd.sp + nd.ir) : '守' + Math.round(G.nodeDef(S, nd));
      pill(x, y + r + 9, n, nd.owner >= 0 ? nat(nd.owner).color : c.road, c);
    }
    // 札と同じ番号を、地図の拠点にも付ける
    for (const m of ui.marks) {
      const nd = S.nodes[m.id], r = nodeR(nd), bx = px(nd.x) + r * 0.85, by = py(nd.y) - r * 0.85;
      const hov = ui.hover === m.id;
      cx.beginPath(); cx.arc(bx, by, hov ? 10 : 8.5, 0, Math.PI * 2);
      cx.fillStyle = m.call ? c.panel : c.ink; cx.fill();
      cx.lineWidth = 2; cx.strokeStyle = m.call ? c.ink : c.panel; cx.stroke();
      cx.fillStyle = m.call ? c.ink : c.bg; cx.font = `800 ${hov ? 12 : 11}px ${BODY}`; cx.fillText(m.label, bx, by + 0.5);
    }
    if (ui.hover >= 0) {
      const nd = S.nodes[ui.hover], r = nodeR(nd);
      cx.lineWidth = 3; cx.strokeStyle = c.ink; cx.setLineDash([]);
      shape(px(nd.x), py(nd.y), r + 6 + 2 * Math.sin(now / 160), nd.terrain === 'capital'); cx.stroke();
    }
    // 選んだ拠点
    if (ui.sel >= 0) {
      const nd = S.nodes[ui.sel], x = px(nd.x), y = py(nd.y), r = nodeR(nd);
      const pulse = 1.5 * Math.sin(now / 260);
      cx.lineWidth = 2; cx.strokeStyle = c.ink;
      shape(x, y, r + 8 + pulse, nd.terrain === 'capital'); cx.stroke();
      cx.font = `700 11px ${BODY}`;
      const w = cx.measureText(nd.name).width + 10;
      const lx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, x)), ly = Math.max(34, y - r - 18);
      cx.fillStyle = c.ink; cx.fillRect(lx - w / 2, ly - 8, w, 16);
      cx.fillStyle = c.bg; cx.fillText(nd.name, lx, ly + 0.5);
    }
    // 行軍
    for (const a of S.armies) {
      const Bn = S.nodes[a.to];
      let x, y;
      const hostile = P >= 0 && Bn.owner === P && a.owner !== P && G.atWar(S, P, a.owner);
      if (a.sg > 0) {
        // 取り囲んでいる軍は、拠点のすぐ外に陣取る
        const A = S.nodes[a.from], d = Math.hypot(A.x - Bn.x, A.y - Bn.y) || 1, off = (nodeR(Bn) + 15) / sc;
        x = px(Bn.x + ((A.x - Bn.x) / d) * off); y = py(Bn.y + ((A.y - Bn.y) / d) * off);
        cx.setLineDash([3, 3]); cx.lineWidth = 2; cx.strokeStyle = c.danger;
        shape(px(Bn.x), py(Bn.y), nodeR(Bn) + 6, Bn.terrain === 'capital'); cx.stroke(); cx.setLineDash([]);
      } else {
        const path = a.path || [a.from, a.to];
        let tt = Math.min(a.days, a.t + ui.acc) * (G.pathDays(S, path) / a.days), i = 1;
        for (; i < path.length - 1; i++) { const d = G.travelDays(S, path[i - 1], path[i]); if (tt <= d) break; tt -= d; }
        const A = S.nodes[path[i - 1]], Bp = S.nodes[path[i]], f = Math.min(1, tt / G.travelDays(S, path[i - 1], path[i]));
        x = px(A.x + (Bp.x - A.x) * f); y = py(A.y + (Bp.y - A.y) * f);
        if (hostile) {
          cx.setLineDash([5, 4]); cx.lineWidth = 2; cx.strokeStyle = c.danger;
          cx.beginPath(); cx.moveTo(x, y); cx.lineTo(px(Bn.x), py(Bn.y)); cx.stroke(); cx.setLineDash([]);
        }
      }
      const R = hostile ? 11 : 9;
      cx.beginPath(); cx.moveTo(x, y - R); cx.lineTo(x + R, y); cx.lineTo(x, y + R); cx.lineTo(x - R, y); cx.closePath();
      cx.fillStyle = nat(a.owner).color; cx.fill();
      cx.lineWidth = hostile ? 2.5 : 1.5; cx.strokeStyle = hostile ? c.danger : c.panel; cx.stroke();
      cx.fillStyle = '#fff'; cx.font = `700 9px ${BODY}`; cx.fillText(String(a.sp + a.ir), x, y + 0.5);
      if (a.sg > 0) pill(x, y + R + 8, `囲${a.sg}日`, c.danger, c);
    }
    drawFx(now, c);
  }
  // 戦の決着などを、拠点の上に輪と文字で一瞬見せる
  const FX = { fall: '陥落', hold: '撃退', siege: '包囲', join: '加入' };
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function drawFx(now, c) {
    ui.fx = ui.fx.filter((f) => now - f.t < 1900);
    for (const f of ui.fx) {
      const nd = S.nodes[f.node], x = px(nd.x), y = py(nd.y), r = nodeR(nd);
      const k = (now - f.t) / 1900, a = 1 - k;
      const mineHit = P >= 0 && ((f.type === 'fall' && f.prev === P) || (f.type === 'siege' && nd.owner === P));
      const colr = f.type === 'hold' ? c.ink : mineHit ? c.danger : f.owner >= 0 ? nat(f.owner).color : c.ink;
      cx.globalAlpha = Math.max(0, a);
      if (!reduce) {
        cx.lineWidth = 3; cx.strokeStyle = colr;
        cx.beginPath(); cx.arc(x, y, r + 4 + k * 26, 0, Math.PI * 2); cx.stroke();
      }
      const label = FX[f.type];
      cx.font = `800 12px ${DISPLAY}`;
      const w = cx.measureText(label).width + 12, ly = y - r - 16 - (reduce ? 0 : k * 8);
      cx.fillStyle = colr; cx.fillRect(x - w / 2, ly - 9, w, 18);
      cx.fillStyle = '#fff'; cx.fillText(label, x, ly + 0.5);
      cx.globalAlpha = 1;
    }
  }
  cv.addEventListener('click', (ev) => {
    if (!S) return;
    const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    let best = -1, bd = 1e9;
    for (const nd of S.nodes) {
      const d = Math.hypot(px(nd.x) - x, py(nd.y) + 4 - y);
      if (d < bd && d < Math.max(26, nodeR(nd) + 12)) { bd = d; best = nd.id; }
    }
    ui.sel = best;
    if (best >= 0) ui.tab = 'base';
    refresh();
  });

  // ---- 上の帯 ---------------------------------------------------------
  function renderTop() {
    $('#date').textContent = G.dateOf(S.day).text;
    $('#era').textContent = G.ERA[S.era];
    for (const b of document.querySelectorAll('.speed button')) b.setAttribute('aria-pressed', String(+b.dataset.v === ui.speed));
    renderAlerts();
    renderAdvice();
    const st = $('#stock');
    if (P < 0) { st.innerHTML = '<span class="sub">観戦中。五つの国はすべて自分で動く。</span>'; return; }
    const N = S.nations[P], e = G.econ(S, P), cap = G.storeCap(e.bases);
    const k = N.overlord >= 0 ? 1 - G.C.TRIBUTE : 1;
    const net = e.food * k - e.cons;
    const sign = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1);
    const chip = (seal, v, sub, neg, title) => `<span class="chip" title="${title}"><i class="seal">${seal}</i><b class="v">${v}</b>${sub ? `<small class="${neg ? 'neg' : ''}">${sub}</small>` : ''}</span>`;
    st.innerHTML =
      chip('木', fl(N.wood), sign(e.wood * k), false, `木（倉 ${cap.wood}）`) +
      chip('食', fl(N.food), sign(net), net < 0, `食料（倉 ${cap.food}）`) +
      (N.ironTech ? chip('鉄', fl(N.iron), sign(e.iron * k), false, '鉄') : '') +
      chip('槍', N.spears, '', false, '槍の在庫') +
      (N.ironTech ? chip('剣', N.swords, '', false, '鉄剣の在庫') : '') +
      chip('兵', e.sol, '', false, '兵の数');
  }
  function renderRealm() {
    let h = '';
    for (let k = 0; k < 5; k++) {
      const N = S.nations[k];
      let st = '', cls = '';
      if (!N.alive) cls = 'gone';
      else if (P >= 0 && k !== P) {
        const r = G.rel(S, P, k);
        if (r === 'war') { st = '戦'; cls = 'war'; }
        else if (N.plan && N.plan.t === G.root(S, P)) { st = '構'; cls = 'war'; }
        else if (r === 'ally') { st = '盟'; cls = 'ally'; }
        else if (r === 'vassal') { st = '従'; cls = 'ally'; }
        else if (r === 'overlord') { st = '主'; cls = 'war'; }
        else if (!G.hasMet(S, P, k)) st = '？';
      } else if (k === P) st = '自';
      const ov = N.alive && N.overlord >= 0 && N.overlord !== P && k !== P ? `<span class="st">${nat(N.overlord).short}従</span>` : '';
      h += `<button data-act="nation" data-t="${k}" class="${N.alive ? '' : 'gone'}" aria-label="${nat(k).name}"><i class="dot" style="--c:${nat(k).color}"></i>${nat(k).short}${st ? `<span class="st ${cls}">${st}</span>` : ''}${ov}</button>`;
    }
    const el = $('#realm');
    if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
  }

  // ---- 帳面：拠点 -----------------------------------------------------
  function odds(A, Dv) {
    const r = A / Math.max(0.1, Dv);
    if (r >= 1.36) return '<span class="odds-good">勝てる</span>';
    if (r >= 1.1) return '<span class="odds-good">やや有利</span>';
    if (r >= 0.9) return '<span>五分</span>';
    if (r >= 0.74) return '<span class="odds-bad">不利</span>';
    return '<span class="odds-bad">無謀</span>';
  }
  function ownerLabel(nd) {
    if (nd.owner < 0) return '空白の地';
    if (nd.owner === P) return 'あなたの拠点';
    return nat(nd.owner).name;
  }
  function relTag(t) {
    if (P < 0 || t < 0 || t === P) return '';
    const r = G.rel(S, P, t);
    if (r === 'war') return '<span class="tag war">交戦中</span>';
    if (r === 'ally') return '<span class="tag ally">同盟</span>';
    if (r === 'vassal') return '<span class="tag ally">あなたの傘下</span>';
    if (r === 'overlord') return '<span class="tag war">宗主国</span>';
    if (r === 'sibling') return '<span class="tag mute">同じ陣営</span>';
    return '<span class="tag mute">平時</span>';
  }
  function sendButton(from, to) {
    const info = G.sendInfo(S, P, from, to);
    const A = S.nodes[from];
    if (info.kind === 'blocked') return `<small class="sub">${info.why}</small>`;
    const none = A.sp + A.ir === 0;
    const data = { from, to };
    if (info.kind === 'move') return B('send', '兵を移す', '', data, none ? 'dim' : '');
    const o = none ? '' : odds(info.A * (ui.frac === 1 ? 1 : 0.5), info.D);
    const label = { neutral: '攻める', attack: '攻める', war: '宣戦して攻める', betray: '裏切って攻める', rebel: '背いて攻める' }[info.kind];
    const cls = info.kind === 'neutral' || info.kind === 'attack' ? 'pri' : 'warn';
    return `${o} ${B('send', label, '', data, cls + (none ? ' dim' : ''))}`;
  }
  function fracSeg() {
    return `<span class="seg" role="group" aria-label="出す兵の割合"><button data-act="frac" data-v="0.5" aria-pressed="${ui.frac === 0.5}">半分</button><button data-act="frac" data-v="1" aria-pressed="${ui.frac === 1}">全軍</button></span>`;
  }
  const ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  function dirArrow(from, to) {
    const A = S.nodes[from], Bn = S.nodes[to];
    const a = Math.atan2(Bn.y - A.y, Bn.x - A.x);
    return ARROWS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
  }
  // 地図の駒と同じ見た目の小さな駒。番号は地図の札と対応する
  function mini(nd, label, call) {
    // 同じ拠点が二つの一覧に出るときは、先に付けた番号をそのまま使う
    const had = ui.marks.find((m) => m.id === nd.id);
    if (had) { label = had.label; call = had.call; } else ui.marks.push({ id: nd.id, label, call: !!call });
    return `<span class="mini ${nd.terrain === 'capital' ? 'cap' : ''} ${nd.owner < 0 ? 'neu' : ''}" style="--c:${col(nd.owner)}">${G.TERR[nd.terrain].label}<i class="${call ? 'call' : ''}">${label}</i></span>`;
  }
  function who(nd, mark, title, sub, fromId, call) {
    const dir = fromId != null ? `<span class="dir" title="${S.nodes[fromId].name}から見た向き">${dirArrow(fromId, nd.id)}</span>` : '';
    return `<div class="who" data-act="sel" data-id="${nd.id}" data-hover="${nd.id}" tabindex="0" role="button">${mini(nd, mark, call)}<span class="txt"><b>${dir}${title}</b><small>${sub}</small></span></div>`;
  }
  function verdict(att, def) {
    const r = att / Math.max(0.1, def);
    if (r < 0.75) return '<span class="odds-good">このままなら守りきれる</span>';
    if (r < 1) return '<span>守れそうだが、油断はできない</span>';
    if (r < 1.3) return '<span class="odds-bad">五分。兵を足さないと危ない</span>';
    return '<span class="odds-bad">このままでは落ちる</span>';
  }
  function threatBox(nd) {
    const th = G.threatsTo(S, P).filter((x) => x.node.id === nd.id);
    if (!th.length) return '';
    let att = 0;
    for (const x of th) att += G.power(x.a.sp, x.a.ir, x.a.owner);
    const def = G.nodeDef(S, nd), first = th[0];
    let h = '<div class="danger-box"><h3>敵が来ている</h3>';
    for (const x of th) {
      h += `<p><b>${nat(x.a.owner).name}</b>の兵 ${x.a.sp + x.a.ir}（力 ${Math.round(G.power(x.a.sp, x.a.ir, x.a.owner))}）　` +
        (x.sieging ? `取り囲まれている。<b>あと${x.strike}日</b>で攻めかかってくる` : `<b>あと${x.arrive}日</b>で着き、${G.siegeDays(S, nd)}日囲んでから攻めてくる`) + '</p>';
    }
    h += `<p>守りの力 ${Math.round(def)} 対 攻め ${Math.round(att)}：<span class="verdict">${verdict(att, def)}</span></p>`;
    const sieging = th.filter((x) => x.sieging);
    if (sieging.length && nd.sp + nd.ir > 0) {
      const big = sieging.reduce((m, x) => Math.max(m, G.power(x.a.sp, x.a.ir, x.a.owner)), 0);
      h += `<div class="row">${odds(G.power(nd.sp, nd.ir, P), big)} ${B('sally', '打って出る', '勝てば包囲が解ける。負ければ兵が半分に', { id: nd.id }, 'warn')}</div>`;
    }
    const allies = G.alliesOf(S, P).filter((a) => G.giftPlan(S, a, nd.id, 1));
    if (allies.length) h += `<div class="row">${allies.map((a) => B('dip', `${nat(a).short}に援兵を頼む`, G.hint(S, P, a, 'ask'), { t: a, a: 'askTroops' })).join('')}</div><p class="sub">同盟国の援兵は、いちばん危ない拠点へ送られてくる。</p>`;
    h += `<p class="sub">下の「ここへ兵を呼ぶ」で、${first.strike}日以内に着く拠点から兵を呼べば間に合う。壁を築くのも効く。</p></div>`;
    return h;
  }
  function callGroup(nd) {
    const rows = [];
    for (const x of S.nodes) {
      if (x.owner !== P || x.id === nd.id || x.sp + x.ir === 0) continue;
      const r = G.route(S, P, x.id, nd.id);
      if (r) rows.push({ x, r });
    }
    if (!rows.length) return '';
    rows.sort((a, b) => a.r.days - b.r.days);
    const th = G.threatsTo(S, P).filter((t) => t.node.id === nd.id);
    const limit = th.length ? th[0].strike : 0;
    let h = `<div class="group"><div class="row"><h3 style="flex:1">ここへ兵を呼ぶ</h3>${fracSeg()}</div>`;
    let letter = 0;
    rows.forEach(({ x, r }) => {
      const k = ui.marks.some((m) => m.id === x.id) ? -1 : letter++;
      const late = limit && r.days > limit;
      h += `<div class="march">${who(x, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.charAt(k) || '·', `${x.name}から`, `兵 ${x.sp + x.ir}・${r.days}日で着く${limit ? (late ? '・<span class="odds-bad">間に合わない</span>' : '・<span class="odds-good">間に合う</span>') : ''}`, null, true)}${B('send', '呼ぶ', '', { from: x.id, to: nd.id }, late ? '' : 'pri')}</div>`;
    });
    return h + '</div>';
  }
  // 次にやるとよいことを一つだけ出す
  function advice() {
    if (P < 0 || !ui.advise) return null;
    const N = S.nations[P], e = G.econ(S, P), cap = S.nodes[N.capital];
    const k = N.overlord >= 0 ? 1 - G.C.TRIBUTE : 1, net = e.food * k - e.cons;
    const th = G.threatsTo(S, P);
    if (th.length) return { hot: true, text: `${th[0].node.name}が狙われている。兵を呼ぶか、打って出る`, sel: th[0].node.id };
    const omen = S.nations.find((x) => x.alive && x.plan && x.plan.t === G.root(S, P));
    if (omen) {
      const front = S.nodes.find((x) => x.owner === P && S.adj[x.id].some((j) => S.nodes[j].owner >= 0 && G.root(S, S.nodes[j].owner) === omen.id));
      return { hot: true, text: `${nat(omen.id).name}が攻めてきそう。あと${Math.max(0, omen.plan.at - S.day)}日ほど。${front ? front.name + 'を固める' : '国境を固める'}`, sel: front ? front.id : null };
    }
    if (net < 0 && N.food / -net < 40) return { text: '食料が足りなくなる。漁と畑に人を回す', tab: 'nation' };
    if (S.era === 2 && !N.ironTech && N.wood >= G.C.IRON_W && N.food >= G.C.IRON_F) return { text: '製鉄を学べる', tab: 'nation' };
    if (cap.owner === P && cap.wall === 0 && N.wood >= 40) return { text: '都に柵を築く（木40）', sel: cap.id };
    if (N.spears === 0 && N.jobs.smith === 0) return { text: '槍がない。鍛冶に人を回す', tab: 'nation' };
    if (N.food >= G.envoyCost(P) + 30) {
      const t = S.nodes.find((x) => x.owner < 0 && G.canEnvoy(S, P, x.id) && S.day >= (N.envoyCd[x.id] || 0));
      if (t) return { text: `${t.name}へ使者を送る（食${G.envoyCost(P)}）`, sel: t.id };
    }
    if (N.spears >= 5 && cap.owner === P && cap.pop > 12) return { text: `槍が${N.spears}本ある。都で兵を集める`, sel: cap.id };
    if (S.era >= 1) {
      const d = S.nodes.find((x) => x.owner === P && x.pop > G.capOf(x) * 0.85 && G.devCost(x) && N.wood >= G.devCost(x).wood + 30 && N.food >= G.devCost(x).food + 30);
      if (d) return { text: `${d.name}を開拓して、人を増やす`, sel: d.id };
    }
    return null;
  }
  function renderAdvice() {
    const v = advice();
    ui.adv = v;
    const h = v ? `<button data-act="adv" class="${v.hot ? 'hot' : ''}"><span class="k">${v.hot ? '急' : '次'}</span><span>${v.text}</span></button>` : '';
    const el = $('#advice');
    if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; el.parentElement.classList.toggle('has-advice', !!v); }
  }
  function renderAlerts() {
    const el = $('#alerts');
    let h = '';
    if (P >= 0 && S) {
      const th = G.threatsTo(S, P);
      for (const x of th.slice(0, 3)) {
        h += `<button data-act="sel" data-id="${x.node.id}"><i class="dot" style="--c:${nat(x.a.owner).color}"></i><span>${nat(x.a.owner).short} ${x.a.sp + x.a.ir}人 → ${x.node.name}</span><b>${x.sieging ? `包囲 あと${x.strike}日` : `着まで${x.arrive}日`}</b></button>`;
      }
      if (th.length > 3) h += `<span class="more">ほか${th.length - 3}隊</span>`;
    }
    if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
  }
  function paneBase() {
    if (ui.sel < 0) return '<p class="hint">地図の拠点を選ぶと、ここに様子が出ます。四角い駒が都、丸い駒が村です。</p>';
    const nd = S.nodes[ui.sel], T = G.TERR[nd.terrain];
    const mine = nd.owner === P && P >= 0;
    let h = `<div class="nd-head"><span class="piece ${nd.terrain === 'capital' ? 'cap' : ''} ${nd.owner < 0 ? 'neu' : ''}" style="--c:${col(nd.owner)}">${T.label}</span>
      <div><h2>${nd.name}</h2><p class="sub">${ownerLabel(nd)} ${relTag(nd.owner)}・${TERR_NOTE[nd.terrain]}</p></div></div>`;
    h += '<div class="facts">';
    h += `<div class="fact"><span>人口</span><b>${fl(nd.pop)}<small> / ${G.capOf(nd)}</small></b></div>`;
    if (nd.owner >= 0) h += `<div class="fact"><span>兵</span><b>${nd.sp + nd.ir}<small> 槍${nd.sp} 鉄${nd.ir}</small></b></div>`;
    else h += `<div class="fact"><span>地形</span><b>${T.label}</b></div>`;
    h += `<div class="fact"><span>守りの力</span><b>${Math.round(G.nodeDef(S, nd))}</b></div>`;
    h += `<div class="fact"><span>壁</span><b>${WALL[nd.wall]}</b></div></div>`;
    if (P < 0) return h;
    const N = S.nations[P];

    if (mine) {
      h += threatBox(nd);
      h += `<div class="group"><h3>兵を集める</h3><div class="row">`;
      h += B('recruit', '槍兵 +1', '', { id: nd.id, type: 'spear', n: 1 }, N.spears < 1 ? 'dim' : '');
      h += B('recruit', '槍兵 +5', '', { id: nd.id, type: 'spear', n: 5 }, N.spears < 1 ? 'dim' : '');
      if (N.ironTech) {
        h += B('recruit', '鉄剣兵 +5', '', { id: nd.id, type: 'sword', n: 5 }, N.swords < 1 ? 'dim' : '');
        if (nd.sp > 0 && N.swords > 0) h += B('upgrade', '鉄剣に持ち替え', '', { id: nd.id });
      }
      if (nd.sp + nd.ir > 0) h += B('disband', '村に帰す −5', '', { id: nd.id });
      h += `</div><p class="sub">槍の在庫 ${N.spears} 本${N.ironTech ? `・鉄剣 ${N.swords} 本` : ''}。兵にした人は働き手から外れ、食料を倍食べる。</p></div>`;

      h += `<div class="group"><h3>築く</h3><div class="row">`;
      const wc = G.wallCost(nd);
      if (wc) {
        const lock = S.era < wc.era ? `${G.ERA[wc.era]}から` : wc.iron && !N.ironTech ? '製鉄が要る' : `木${wc.wood}${wc.iron ? ` 鉄${wc.iron}` : ''}`;
        const cant = S.era < wc.era || N.wood < wc.wood || N.iron < wc.iron || (wc.iron && !N.ironTech);
        h += B('wall', `${WALL[nd.wall + 1]}を築く`, lock, { id: nd.id }, cant ? 'dim' : '');
      }
      const dc = G.devCost(nd);
      if (dc) {
        const lock = S.era < dc.era ? `${G.ERA[dc.era]}から` : `木${dc.wood} 食${dc.food}`;
        h += B('dev', '開拓する', lock, { id: nd.id }, S.era < dc.era || N.wood < dc.wood || N.food < dc.food ? 'dim' : '');
      }
      h += '</div></div>';

      h += `<div class="group"><div class="row"><h3 style="flex:1">兵を出す</h3>${fracSeg()}</div><p class="sub">番号は地図の札と同じ。矢印はこの拠点から見た向き。</p>`;
      let mk = 0;
      for (const j of S.adj[nd.id]) {
        const t = S.nodes[j];
        const days = G.travelDays(S, nd.id, j);
        h += `<div class="march">${who(t, String(++mk), t.name, `${ownerLabel(t)}・守り ${Math.round(G.nodeDef(S, t))}・${days}日`, nd.id)}${sendButton(nd.id, j)}</div>`;
      }
      h += '</div>';
      h += callGroup(nd);
      return h;
    }

    if (nd.owner < 0) {
      h += '<div class="group"><h3>なびき具合（100で仲間になる）</h3>';
      let any = false;
      for (let k = 0; k < 5; k++) {
        if (k !== P && nd.infl[k] <= 0) continue;
        any = true;
        h += `<div class="infl"><span>${k === P ? 'あなた' : nat(k).short}</span><div class="bar" style="--c:${nat(k).color}"><i style="width:${Math.min(100, nd.infl[k])}%"></i></div><b>${fl(nd.infl[k])}</b></div>`;
      }
      if (!any) h += '<p class="sub">まだどの国にもなびいていない。</p>';
      if (G.canEnvoy(S, P, nd.id)) {
        const wait = (N.envoyCd[nd.id] || 0) - S.day;
        h += `<div class="row">${B('envoy', '使者を送る', wait > 0 ? `戻りまで${wait}日` : `食${G.envoyCost(P)}`, { id: nd.id }, 'pri' + (wait > 0 || N.food < G.envoyCost(P) ? ' dim' : ''))}</div>`;
      } else h += '<p class="sub">自分の拠点と隣り合えば、使者を出せる。</p>';
      h += '</div>';
    }
    const from = S.adj[nd.id].filter((j) => S.nodes[j].owner === P);
    if (from.length) {
      h += `<div class="group"><div class="row"><h3 style="flex:1">ここへ兵を出す</h3>${fracSeg()}</div>`;
      let mk = 0;
      for (const j of from) {
        const a = S.nodes[j];
        h += `<div class="march">${who(a, String(++mk), `${a.name}から`, `兵 ${a.sp + a.ir}（力 ${Math.round(G.power(a.sp, a.ir, P))}）・${G.travelDays(S, j, nd.id)}日`, nd.id)}${sendButton(j, nd.id)}</div>`;
      }
      h += '</div>';
    }
    return h;
  }

  // ---- 帳面：国 -------------------------------------------------------
  function paneNation() {
    if (P < 0) return paneWatch();
    const N = S.nations[P], e = G.econ(S, P), cap = G.storeCap(e.bases), j = N.jobs;
    const ironOK = N.ironTech && e.mount > 0;
    const k = N.overlord >= 0 ? 1 - G.C.TRIBUTE : 1;
    const row = (key, label, v, out, locked) => `<div class="job ${locked ? 'locked' : ''}"><span>${label}</span><div class="bar"><i style="width:${Math.round(v * 100)}%"></i></div><span class="pct">${Math.round(v * 100)}%</span>
      <span class="pm">${key ? `<button data-act="job" data-k="${key}" data-v="-0.05" aria-label="${label}を減らす">−</button><button data-act="job" data-k="${key}" data-v="0.05" aria-label="${label}を増やす">＋</button>` : '<small class="sub">残り全員</small>'}</span>
      <span class="out">${out}</span></div>`;
    let h = `<div class="group"><h3>仕事の割り振り（働き手 ${fl(e.pop)} 人）</h3>`;
    h += row('', '木こり', e.fw, `木 +${(e.wood * k).toFixed(1)}/日`);
    h += row('food', '漁と畑', j.food, `食料 +${(e.food * k).toFixed(1)}/日`);
    h += row('smith', '鍛冶', j.smith, `武器 ${e.work.toFixed(2)}本/日（槍1本＝木${G.C.SPEAR_WOOD}）`);
    h += row('mine', '鉱夫', j.mine, ironOK ? `鉄 +${(e.iron * k).toFixed(1)}/日` : N.ironTech ? '山の拠点を持てば掘れる' : '製鉄を学べば掘れる', !ironOK);
    h += '</div>';
    if (N.ironTech) {
      h += `<div class="group"><h3>鍛冶で打つもの</h3><div class="row"><span class="seg"><button data-act="pref" data-v="spear" aria-pressed="${N.smithPref === 'spear'}">槍</button><button data-act="pref" data-v="sword" aria-pressed="${N.smithPref === 'sword'}">鉄剣（鉄${G.C.SWORD_IRON}・木${G.C.SWORD_WOOD}）</button></span></div><p class="sub">鉄剣兵は槍兵の${G.C.IRON_POWER}倍強い。</p></div>`;
    }
    const net = e.food * k - e.cons;
    h += `<div class="group"><h3>帳簿</h3><dl class="ledger">
      <dt>食料</dt><dd>獲れ高 ${(e.food * k).toFixed(1)} − 食べる分 ${e.cons.toFixed(1)} ＝ <span class="${net < 0 ? 'neg' : ''}">${net >= 0 ? '+' : '−'}${Math.abs(net).toFixed(1)}/日</span>${net < 0 && N.food > 0 ? `（あと${fl(N.food / -net)}日で尽きる）` : ''}</dd>
      <dt>倉</dt><dd>木 ${fl(N.wood)}/${cap.wood}・食料 ${fl(N.food)}/${cap.food}${N.ironTech ? `・鉄 ${fl(N.iron)}/${cap.iron}` : ''}</dd>
      <dt>領地</dt><dd>拠点 ${e.bases}・人口 ${fl(e.pop)}・兵 ${e.sol}${e.bases > 6 ? '（拠点が6を超えると、食べる分が増える）' : ''}</dd>
      ${N.overlord >= 0 ? `<dt>貢ぎ物</dt><dd>稼ぎの2割を${nat(N.overlord).name}に納めている</dd>` : ''}
    </dl></div>`;
    const next = S.era === 0 ? G.C.ERA1 : S.era === 1 ? G.C.ERA2 : 0;
    h += `<div class="group"><h3>時代</h3><p><b>${G.ERA[S.era]}</b>${next ? `　次の「${G.ERA[S.era + 1]}」まで ${next - S.day} 日` : ''}</p>`;
    if (S.era === 2 && !N.ironTech) h += `<div class="row">${B('iron', '製鉄を学ぶ', `木${G.C.IRON_W} 食${G.C.IRON_F}`, {}, 'pri' + (N.wood < G.C.IRON_W || N.food < G.C.IRON_F ? ' dim' : ''))}</div><p class="sub">学んだうえで山の拠点を持つと、鉄が掘れる。${e.mount ? '' : 'いまは山を持っていない。'}</p>`;
    else if (S.era < 2) h += `<p class="sub">${S.era === 0 ? '開拓の時代：土地を広げ、石垣を積める。' : '鉄の時代：製鉄を学び、鉄剣と城壁を作れる。'}</p>`;
    h += '</div>';
    h += `<div class="group"><h3>設定（難しさ：${G.diffOf(S).label}）</h3><div class="toggle"><span>敵が攻めてきたら時を止める</span><span class="seg"><button data-act="autopause" data-v="1" aria-pressed="${ui.autoPause}">入</button><button data-act="autopause" data-v="0" aria-pressed="${!ui.autoPause}">切</button></span></div><div class="toggle"><span>次の一手の助言を出す</span><span class="seg"><button data-act="advise" data-v="1" aria-pressed="${ui.advise}">入</button><button data-act="advise" data-v="0" aria-pressed="${!ui.advise}">切</button></span></div></div>`;
    return h;
  }
  function paneWatch() {
    let h = '<div class="group"><h3>五つの国</h3>';
    for (let k2 = 0; k2 < 5; k2++) {
      const N = S.nations[k2], m = G.summary(S, k2);
      h += `<div class="nation ${N.alive ? '' : 'gone'}" style="--c:${nat(k2).color}"><header><h2>${nat(k2).name}</h2><span class="meta">${N.alive ? (N.overlord >= 0 ? `${nat(N.overlord).name}の傘下` : nat(k2).trait) : '滅亡'}</span></header>
      ${N.alive ? `<p class="meta">拠点 ${m.bases}・人口 ${m.pop}・兵 ${m.sol}　${othersLine(k2)}</p>` : ''}</div>`;
    }
    return h + '</div>';
  }

  // ---- 帳面：外交 -----------------------------------------------------
  function opWord(o) { return o >= 50 ? '信頼' : o >= 20 ? '友好' : o > -20 ? 'ふつう' : o > -50 ? '警戒' : '敵意'; }
  function othersLine(t) {
    if (S.nations[t].overlord >= 0) return '';
    const al = G.alliesOf(S, t).filter((x) => x !== P).map((x) => nat(x).short);
    const wa = G.warsOf(S, t).filter((x) => x !== P).map((x) => nat(x).short);
    const va = G.vassalsOf(S, t).filter((x) => x !== P).map((x) => nat(x).short);
    const parts = [];
    if (al.length) parts.push('同盟：' + al.join('・'));
    if (wa.length) parts.push('交戦：' + wa.join('・'));
    if (va.length) parts.push('傘下：' + va.join('・'));
    return parts.join('　');
  }
  function paneDip() {
    if (P < 0) return paneWatch();
    const me = S.nations[P];
    const alive = S.nations.filter((N) => N.alive);
    let h = '<div class="group"><h3>勢力のつりあい</h3><div class="balance">';
    for (const N of alive) h += `<i style="--c:${nat(N.id).color};flex:${Math.max(1, G.pwOf(S, N.id)).toFixed(0)}" title="${nat(N.id).name}"></i>`;
    h += '</div><p class="sub">ひとつの国が大きくなりすぎると、ほかの国は手を組んで抑えにかかる。</p></div>';
    if (me.overlord >= 0) {
      h += `<div class="group"><p>いまは<b>${nat(me.overlord).name}</b>の傘下。稼ぎの2割を納め、戦は宗主国に従う。</p><div class="row">${B('dip', '独立を宣言する', '宗主国と戦になる', { t: me.overlord, a: 'rebel' }, 'warn')}</div></div>`;
    }
    for (let t = 0; t < 5; t++) {
      if (t === P) continue;
      const N = S.nations[t];
      if (!N.alive) { h += `<div class="nation gone" style="--c:${nat(t).color}"><header><h2>${nat(t).name}</h2><span class="meta">滅亡</span></header></div>`; continue; }
      const m = G.summary(S, t), met = G.hasMet(S, P, t), r = G.rel(S, P, t);
      const tr = G.root(S, t), op = fl(S.op[tr][P]);
      h += `<div class="nation" style="--c:${nat(t).color}"><header><h2>${nat(t).name}</h2>${met ? relTag(t) : '<span class="tag mute">未接触</span>'}${N.plan && N.plan.t === G.root(S, P) ? `<span class="tag war">戦の支度 あと${Math.max(0, N.plan.at - S.day)}日</span>` : ''}${N.overlord >= 0 && N.overlord !== P ? `<span class="tag mute">${nat(N.overlord).short}の傘下</span>` : ''}<span class="meta">${nat(t).trait}</span></header>`;
      h += `<p class="meta">拠点 ${m.bases}・兵 ${m.sol}${N.overlord < 0 && met ? `・あなたへの気持ち：${opWord(op)}（${op > 0 ? '+' : ''}${op}）` : ''}</p>`;
      const ol = othersLine(t);
      if (ol) h += `<p class="meta">${ol}</p>`;
      if (!met) { h += '<p class="sub">まだ行き来がない。領地が近づけば使者を出せる。</p></div>'; continue; }
      h += '<div class="row">';
      const gift = B('dip', '贈り物', `食${G.C.GIFT}`, { t, a: 'gift' }, me.food < G.C.GIFT ? 'dim' : '');
      if (me.overlord >= 0) { if (N.overlord < 0) h += gift; }
      else if (r === 'vassal') h += gift + '<small class="sub">稼ぎの2割が届く。こちらが弱れば背く。</small>';
      else if (N.overlord >= 0) h += `<small class="sub">話は宗主国の${nat(N.overlord).name}と。</small>`;
      else if (r === 'peace') {
        h += B('dip', '同盟を申し込む', G.hint(S, P, t, 'ally'), { t, a: 'ally' }, 'pri') + gift;
        h += B('dip', '傘下に入れと迫る', G.hint(S, P, t, 'demand'), { t, a: 'demand' });
        h += B('dip', '宣戦布告', '', { t, a: 'war' }, 'warn');
      } else if (r === 'war') {
        h += B('dip', '和平を申し込む', G.hint(S, P, t, 'peace'), { t, a: 'peace' }, 'pri');
        h += B('dip', '傘下に入れと迫る', G.hint(S, P, t, 'demand'), { t, a: 'demand' });
        h += B('dip', '降って傘下に入る', '', { t, a: 'submit' }, 'warn');
      } else if (r === 'ally') {
        h += B('dip', '援兵を頼む', G.hint(S, P, t, 'ask'), { t, a: 'askTroops' }, 'pri') + B('dip', '食料を頼む', G.hint(S, P, t, 'ask'), { t, a: 'askFood' });
        h += gift + B('dip', '同盟を解く', '', { t, a: 'break' });
        h += B('dip', '裏切って攻める', '', { t, a: 'war' }, 'warn');
      }
      h += '</div></div>';
    }
    return h;
  }
  function paneLog() {
    let h = '<ul class="log">';
    for (let i = S.log.length - 1; i >= 0 && i >= S.log.length - 80; i--) {
      const l = S.log[i];
      h += `<li><time>${G.dateOf(l.d).text}</time><span class="${l.k === 'big' ? 'big' : ''}">${l.t}</span></li>`;
    }
    return h + '</ul>';
  }
  function renderPane() {
    if (ui.down) { ui.dirty = true; return; }
    ui.dirty = false;
    for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === ui.tab));
    ui.marks = [];
    const h = ui.tab === 'base' ? paneBase() : ui.tab === 'nation' ? paneNation() : ui.tab === 'dip' ? paneDip() : paneLog();
    if (h !== ui.paneHtml) { $('#pane').innerHTML = h; ui.paneHtml = h; }
  }

  // ---- 前面に出る札 ---------------------------------------------------
  function sheet(title, body, choices) {
    return `<div class="sheet" role="dialog" aria-modal="true"><h2>${title}</h2>${body || ''}<div class="choices">${choices}</div></div>`;
  }
  function choice(act, v, label, small, cls) { return `<button class="btn ${cls || ''}" data-act="${act}" data-v="${v}"><b>${label}</b>${small ? `<small>${small}</small>` : ''}</button>`; }
  function pendingSheet(p) {
    const f = p.from != null ? nat(p.from).name : '';
    switch (p.type) {
      case 'ally_offer': return sheet(`${f}が同盟を申し込んできた`, '<p>結べば互いに攻めない約束になる。相手が攻められたら、助けを求められる。</p>', choice('resolve', 'yes', '結ぶ', '', 'pri') + choice('resolve', 'no', '断る'));
      case 'peace_offer': return sheet(`${f}が和平を求めている`, '<p>受ければ戦は終わり、しばらくは互いに手を出さない約束になる。</p>', choice('resolve', 'yes', '受ける', '', 'pri') + choice('resolve', 'no', '戦いを続ける'));
      case 'call': return p.defensive
        ? sheet(`同盟国の${f}が攻められた`, `<p>${nat(p.against).name}が攻め込んだ。${f}が助けを求めている。</p>`, choice('resolve', 'yes', '参戦する', `${nat(p.against).name}と戦になる`, 'pri') + choice('resolve', 'no', '見捨てる', '信用を失い、悪名が立つ', 'warn'))
        : sheet(`同盟国の${f}が戦を始めた`, `<p>相手は${nat(p.against).name}。共に戦わないかと誘っている。</p>`, choice('resolve', 'yes', '参戦する', `${nat(p.against).name}と戦になる`, 'pri') + choice('resolve', 'no', '見送る'));
      case 'submit_offer': return sheet(`${f}が傘下に入りたいと言ってきた`, '<p>受ければ戦は終わる。相手は稼ぎの2割を納め、こちらの戦に従う。こちらが弱れば背くこともある。</p>', choice('resolve', 'yes', '受け入れる', '', 'pri') + choice('resolve', 'no', '断って戦いを続ける'));
      case 'submit_demand': return sheet(`${f}が「傘下に入れ」と迫っている`, '<p>入れば攻められなくなる。稼ぎの2割を納め、戦は宗主国に従う。力をつければ独立もできる。</p>', choice('resolve', 'yes', '傘下に入る') + choice('resolve', 'no', '断る', '', 'pri'));
      case 'conquer': return sheet(`${nat(p.loser).name}の都を落とした`, '<p>この国をどうするか。</p>', choice('resolve', 'vassal', '傘下にする', '都は返す。稼ぎの2割が届き、戦では味方になる。いつか背くかもしれない', 'pri') + choice('resolve', 'destroy', '滅ぼす', '都を奪う。残りの村は空白の地に戻り、他国からは恐れられる', 'warn'));
      case 'event': {
        const E = G.EVENTS[p.ev], N = S.nations[P];
        const have = `<p class="sub">いまの蓄え：木 ${fl(N.wood)}・食料 ${fl(N.food)}・槍 ${N.spears}${N.ironTech ? `・鉄 ${fl(N.iron)}` : ''}</p>`;
        const cs = E.choices.map((c, i) => {
          const okc = G.choiceOK(c, S, P, p.d);
          return `<button class="btn ${i === 0 && okc ? 'pri' : ''} ${okc ? '' : 'dim'}" data-act="resolve" data-v="${i}"${okc ? '' : ' disabled'}><b>${c.label}</b><small>${G.choiceSub(c, S, P, p.d)}${okc ? '' : '（足りない）'}</small></button>`;
        }).join('');
        return sheet(E.title, `<p>${E.text(S, P, p.d)}</p>${have}`, cs);
      }
      case 'ask_troops': {
        const g = G.giftPlan(S, P, p.node, p.k), nd = S.nodes[p.node];
        const th = G.threatsTo(S, p.from).find((x) => x.node.id === p.node);
        return sheet(`${f}が援兵を求めている`, `<p>${f}の${nd.name}に敵が迫っている${th ? `（${th.sieging ? `あと${th.strike}日で攻めかかる` : `あと${th.arrive}日で着く`}）` : ''}。兵を${p.k}人貸してほしいという。</p>
          <p class="sub">${g ? `${S.nodes[g.from].name}から出せば${g.days}日で着く。` : ''}送った兵は${f}の兵になり、戻ってこない。</p>`,
          choice('resolve', 'yes', `兵を${p.k}人送る`, '頼みを聞けば、信頼が大きく上がる', 'pri') + choice('resolve', 'no', '断る', '信頼が下がる'));
      }
      case 'ask_food': return sheet(`${f}が食料を求めている`, `<p>${f}の蔵が空になりかけている。食料を${p.k}分けてほしいという。</p><p class="sub">いまの食料 ${fl(S.nations[P].food)}</p>`,
        choice('resolve', 'yes', `食料を${p.k}送る`, '信頼が上がる', 'pri') + choice('resolve', 'no', '断る', '信頼が少し下がる'));
      case 'surrender': return sheet('都が落ちた', `<p>${nat(p.to).name}の兵が都に入った。道はふたつ。</p>`, choice('resolve', 'vassal', '傘下に入る', '都は返される。力を蓄えれば、いつか独立を狙える', 'pri') + choice('resolve', 'destroy', '滅びを選ぶ', 'ここで終わる', 'warn'));
    }
    return '';
  }
  function helpSheet() {
    return sheet('あそびかた', `<ul>
      <li>五つの国がひとつの島を分け合っている。ほかの四国をすべて滅ぼすか傘下に入れれば、天下統一。</li>
      <li><b>国</b>の札で働き手を割り振る。木こりは木、漁と畑は食料、鍛冶は槍を作る。</li>
      <li>空白の地は、<b>使者</b>を送ってなびかせるか、兵で攻めて取る。使者なら人が減らない。</li>
      <li>兵は拠点で集める。槍が1本要り、食料を倍食べる。</li>
      <li>拠点を選び、隣の拠点へ兵を出す。相手の「守りの力」より強ければ勝てる。壁と都は守りを固くする。</li>
      <li>敵の拠点に着いた兵は、まず数日取り囲む（壁があれば長く、都はさらに長い）。守る側はその間に、自分の領地のどこからでも兵を呼べる。勝てそうなら打って出てもいい。</li>
      <li>攻めてくる国は、その前に国境へ兵を集める（「構」の印）。支度は${G.C.OMEN}日ほど。その間に守りを固めたり、贈り物をしたりすれば、思いとどまることもある。</li>
      <li>地図の下の「次」の札は、次にやるとよいことの助言。押すとその場所に飛ぶ。</li>
      <li>ときどき出来事が起きる（豊作・流れ者・山賊・旅の鍛冶・商人など）。どうするかを選ぶ。</li>
      <li>敵が攻めてきたら時が止まる（「国」の札で切れる）。地図の上の赤い札を押すと、狙われた拠点に飛ぶ。</li>
      <li>時が進むと時代が変わる。開拓の時代で土地を広げ、鉄の時代で鉄剣を打てる。鉄は山でしか掘れない。</li>
      <li>同盟国には援兵や食料を頼める。逆に頼まれることもあり、聞けば信頼が上がる。</li>
      <li><b>外交</b>の札で同盟・宣戦・和平ができる。同盟国を攻めれば裏切りになり、すべての国の信用を失う。</li>
      <li>都を落とされたら、滅ぶか傘下に入るかを選ぶ。傘下からは独立を狙える。</li>
    </ul>`, choice('help', 'close', 'つづける', '', 'pri') + choice('help', 'restart', '最初の画面に戻る', 'いまの対局は保存されている'));
  }
  function overSheet() {
    const o = S.over, w = o.winner >= 0 ? nat(o.winner).name : '';
    const d = G.dateOf(o.day).text;
    const stats = `<p class="sub">${G.diffOf(S).label}・${d}・戦 ${S.stats.wars} 回・裏切り ${S.stats.betrayals} 回・滅びた国 ${S.stats.destroyed}</p>`;
    const again = choice('over', 'again', 'もう一度', '', 'pri');
    if (o.result === 'win') return sheet('天下統一', `<p>${w}が島をひとつにまとめた。</p>${stats}`, again);
    if (o.result === 'vassal') return sheet('傘下のまま、世は定まった', `<p>${w}が天下を取り、あなたの国はその下で生き延びた。</p>${stats}`, again);
    if (o.result === 'watch') return sheet(`${w}が天下を取った`, stats, again);
    return sheet('国は滅びた', `<p>都は落ち、名前だけが残った。</p>${stats}`, again + (o.winner < 0 ? choice('over', 'watch', '行く末を見届ける', '残った国の争いを眺める') : ''));
  }
  function renderVeil() {
    let key = '', html = '';
    if (!S) { key = ''; }
    else if (S.over) { key = 'over' + S.over.result + S.over.day; html = overSheet(); }
    else if (ui.confirm) { key = 'c' + ui.confirm.id; html = sheet(ui.confirm.title, ui.confirm.body, choice('confirm', 'yes', ui.confirm.yes, '', ui.confirm.danger ? 'warn' : 'pri') + choice('confirm', 'no', 'やめる')); }
    else if (ui.notice.length) { const n = ui.notice[0]; key = 'n' + n.id; html = sheet(n.title, n.body, choice('notice', 'ok', n.ok || 'わかった', '', 'pri')); }
    else if (S.pending.length && P >= 0) { const p = S.pending[0]; key = 'p' + p.type + p.from + S.day + S.pending.length; html = pendingSheet(p); }
    else if (ui.help) { key = 'help'; html = helpSheet(); }
    const v = $('#veil');
    if (key === ui.veilKey) return;
    ui.veilKey = key;
    v.hidden = !key; v.innerHTML = html;
    if (key) { const b = v.querySelector('.btn'); if (b) b.focus({ preventScroll: true }); }
  }
  let seq = 0;
  function ask(o, fn) { ui.confirm = Object.assign({ id: ++seq, fn }, o); renderVeil(); }
  function notify(title, body, ok, start) { ui.notice.push({ id: ++seq, title, body: body || '', ok, start }); }

  function refresh() {
    if (!S) return;
    renderTop(); renderRealm(); renderPane(); renderVeil();
  }

  // ---- 操作 -----------------------------------------------------------
  function doSend(from, to) {
    const info = G.sendInfo(S, P, from, to);
    const go = () => say(G.send(S, P, from, to, ui.frac));
    const t = S.nodes[to].owner;
    if (info.kind === 'war') {
      const d = G.D(S, P, G.root(S, t));
      const al = G.alliesOf(S, t).filter((x) => x !== P).map((x) => nat(x).name);
      ask({ title: `${nat(t).name}に宣戦して攻める？`, body: `<p>${S.day < d.truce ? '和平の約束がまだ生きている。破れば悪名が立つ。' : 'いまは平時。兵を出せば戦になる。'}${al.length ? `同盟国の${al.join('・')}が参戦してくるかもしれない。` : ''}</p>`, yes: '宣戦して出陣', danger: true }, go);
    } else if (info.kind === 'betray') {
      ask({ title: `同盟国の${nat(t).name}を裏切る？`, body: '<p>同盟を破って攻め込む。すべての国からの信用を失い、長く悪名が残る。</p>', yes: '裏切って出陣', danger: true }, go);
    } else if (info.kind === 'rebel') {
      ask({ title: `宗主国の${nat(t).name}に背く？`, body: '<p>独立を宣言し、そのまま攻め込む。</p>', yes: '背いて出陣', danger: true }, go);
    } else go();
  }
  function doDip(t, a) {
    const go = () => { const r = G.dipAction(S, P, t, a); if (r.msg) toast(r.msg); refresh(); };
    const name = nat(t).name;
    if (a === 'war') {
      const d = G.D(S, P, t);
      if (d.st === 'ally') return ask({ title: `同盟国の${name}を裏切る？`, body: '<p>同盟を破って戦を仕掛ける。すべての国からの信用を失い、長く悪名が残る。</p>', yes: '裏切る', danger: true }, go);
      const al = G.alliesOf(S, t).filter((x) => x !== P).map((x) => nat(x).name);
      return ask({ title: `${name}に宣戦を布告する？`, body: `<p>${S.day < d.truce ? '和平の約束がまだ生きている。破れば悪名が立つ。' : ''}${al.length ? `同盟国の${al.join('・')}が参戦してくるかもしれない。` : '戦になれば、和平が成るまで続く。'}</p>`, yes: '宣戦する', danger: true }, go);
    }
    if (a === 'break') return ask({ title: `${name}との同盟を解く？`, body: '<p>相手の気持ちは冷え、少し悪名が立つ。裏切りほどではない。</p>', yes: '同盟を解く' }, go);
    if (a === 'submit') return ask({ title: `${name}の傘下に入る？`, body: '<p>戦は終わる。稼ぎの2割を納め、戦は宗主国に従う。力をつければ独立できる。</p>', yes: '傘下に入る', danger: true }, go);
    if (a === 'rebel') return ask({ title: `${name}からの独立を宣言する？`, body: '<p>宗主国とただちに戦になる。</p>', yes: '独立する', danger: true }, go);
    go();
  }
  function jobChange(k, dv) {
    const N = S.nations[P], j = { food: N.jobs.food, smith: N.jobs.smith, mine: N.jobs.mine };
    j[k] = Math.round((j[k] + dv) * 20) / 20;
    if (j[k] < 0) return;
    if (k === 'mine' && !(N.ironTech && G.econ(S, P).mount > 0)) return toast(N.ironTech ? '山の拠点がありません' : '製鉄を学ぶと掘れるようになります');
    if (j.food + j.smith + j.mine > 1.0001) return toast('木こりがもういません。ほかを減らしてください');
    G.setJobs(S, P, j); refresh();
  }
  function setSpeed(v) { if (v > 0) ui.lastSpeed = v; ui.speed = v; refresh(); if (v === 0) save(); }
  function act(a, d) {
    switch (a) {
      case 'speed': return setSpeed(+d.v);
      case 'tab': ui.tab = d.tab; return refresh();
      case 'sel': ui.sel = +d.id; ui.tab = 'base'; return refresh();
      case 'nation': ui.tab = 'dip'; return refresh();
      case 'frac': ui.frac = +d.v; return refresh();
      case 'recruit': return say(G.recruit(S, P, +d.id, d.type, +d.n));
      case 'disband': return say(G.disband(S, P, +d.id, 5));
      case 'upgrade': return say(G.upgrade(S, P, +d.id));
      case 'wall': return say(G.buildWall(S, P, +d.id));
      case 'dev': return say(G.develop(S, P, +d.id));
      case 'envoy': return say(G.envoy(S, P, +d.id));
      case 'sally': return say(G.sally(S, P, +d.id));
      case 'advise': ui.advise = d.v === '1'; try { localStorage.setItem('gokoku-advise', d.v); } catch (e) { /* 無視 */ } return refresh();
      case 'adv': { const v = ui.adv; if (!v) return; if (v.sel != null) ui.sel = v.sel; ui.tab = v.tab || 'base'; return refresh(); }
      case 'autopause': ui.autoPause = d.v === '1'; try { localStorage.setItem('gokoku-autopause', d.v); } catch (e) { /* 無視 */ } return refresh();
      case 'send': return doSend(+d.from, +d.to);
      case 'job': return jobChange(d.k, +d.v);
      case 'pref': S.nations[P].smithPref = d.v; return refresh();
      case 'iron': return say(G.learnIron(S, P));
      case 'dip': return doDip(+d.t, d.a);
      case 'resolve': G.resolve(S, d.v); collectLog(); save(); return refresh();
      case 'confirm': { const c = ui.confirm; ui.confirm = null; if (d.v === 'yes' && c) c.fn(); collectLog(); return refresh(); }
      case 'notice': { const n = ui.notice.shift(); if (n && n.start) return setSpeed(0.5); return refresh(); }
      case 'help':
        if (d.v === 'open') ui.help = true;
        else { ui.help = false; if (d.v === 'restart') { save(); return showStart(); } }
        return refresh();
      case 'over':
        if (d.v === 'watch') { S.player = -1; P = -1; S.over = null; G.checkEnd(S); ui.speed = 1.25; return refresh(); }
        clearSave(); return showStart();
      case 'pick': ui.pick = +d.n; return renderStart();
      case 'diff': ui.diff = d.v; try { localStorage.setItem('gokoku-diff', d.v); } catch (e) { /* 無視 */ } return renderStart();
      case 'start': return begin(G.newGame({ player: ui.pick, diff: ui.diff }), true);
      case 'watch': return begin(G.newGame({ player: -1 }), false);
      case 'continue': { const o = loadSave(); if (o) begin(o, false); return; }
    }
  }
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]');
    if (!b) return;
    act(b.dataset.act, b.dataset);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && ev.target.matches && ev.target.matches('[role="button"][data-act]')) act(ev.target.dataset.act, ev.target.dataset);
    if (ev.key === ' ' && S && ui.started && !ev.target.closest('button') && !$('#veil').innerHTML) { ev.preventDefault(); setSpeed(ui.speed ? 0 : ui.lastSpeed); }
  });
  const dock = $('#dock');
  const pane = $('#pane');
  pane.addEventListener('pointerover', (ev) => { const r = ev.target.closest('.march'); const w = r && r.querySelector('[data-hover]'); ui.hover = w ? +w.dataset.hover : -1; });
  pane.addEventListener('pointerleave', () => { ui.hover = -1; });
  pane.addEventListener('focusin', (ev) => { const w = ev.target.closest('[data-hover]'); ui.hover = w ? +w.dataset.hover : -1; });
  dock.addEventListener('pointerdown', () => { ui.down = true; });
  const release = () => { if (!ui.down) return; ui.down = false; setTimeout(() => { if (ui.dirty && !ui.down) renderPane(); }, 60); };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  // ---- 進行 -----------------------------------------------------------
  function collectLog() {
    for (const l of S.log) {
      if (l.id <= ui.lastLog) continue;
      ui.lastLog = l.id;
      const mine = P >= 0 && l.n.indexOf(P) >= 0;
      if (l.k === 'big' || l.k === 'me' || mine) toast(l.t, l.k === 'big');
      if (/時代が来た/.test(l.t)) {
        notify(l.t.split('。')[0], S.era === 1
          ? '<ul><li>拠点で「開拓する」と、人口の上限が8増える。</li><li>柵の上に石垣を積める。</li><li>空白の地の守りも固くなっている。</li></ul>'
          : '<ul><li>「国」の札で製鉄を学べる。</li><li>山の拠点を持ち、鉱夫を置くと鉄が掘れる。</li><li>鉄剣兵は槍兵の2.5倍強い。山を持たない国は、山を取りに来る。</li></ul>');
      } else if (l.k === 'omen' && P >= 0 && l.n[1] === G.root(S, P)) {
        notify(`${nat(l.n[0]).name}が戦の支度をしている`, `<p>斥候の知らせ。${nat(l.n[0]).name}がこちらとの国境に兵を集めている。<b>${G.C.OMEN}日ほど</b>で攻めてきそうだ。</p>
          <ul><li>国境の拠点に兵を回し、柵や石垣を築く。こちらが強ければ、思いとどまることもある。</li>
          <li>「外交」で贈り物をして機嫌を取る。ほかの国と同盟を結ぶのも効く。</li></ul>`, '備える');
        if (ui.autoPause) ui.speed = 0;
      } else if (l.k === 'omen_off' && P >= 0 && l.n[1] === G.root(S, P)) {
        toast(`${nat(l.n[0]).name}は国境から兵を引いた`, true);
      } else if (mine && l.n[0] !== P && /宣戦を布告|襲いかかった|独立を宣言/.test(l.t)) {
        notify(l.t, '<p>時を止めた。兵の配置と外交を見直そう。</p>');
      }
    }
  }
  function watchThreats() {
    if (P < 0) return;
    const fresh = [];
    for (const x of G.threatsTo(S, P)) {
      if (x.sieging && !ui.seen['sg' + x.a.id]) {
        ui.seen['sg' + x.a.id] = ui.seen[x.a.id] = 1;
        if (ui.autoPause && ui.speed > 0) { ui.speed = 0; ui.sel = x.node.id; ui.tab = 'base'; }
        toast(`${x.node.name}が取り囲まれた。${x.strike}日後に攻めかかってくる`, true);
        continue;
      }
      if (ui.seen[x.a.id]) continue;
      ui.seen[x.a.id] = 1;
      fresh.push(x);
    }
    if (!fresh.length) return;
    const x = fresh[0];
    const more = fresh.length > 1 ? `ほか${fresh.length - 1}隊も動いている。` : '';
    if (ui.autoPause && ui.speed > 0) {
      ui.speed = 0; ui.sel = x.node.id; ui.tab = 'base';
      toast(`敵襲！ ${nat(x.a.owner).name}の兵${x.a.sp + x.a.ir}が${x.node.name}へ。${more}時を止めた`, true);
    } else toast(`${nat(x.a.owner).name}の兵${x.a.sp + x.a.ir}が${x.node.name}へ向かっている。${more}`, true);
  }
  function afterStep() {
    if (S.fx && S.fx.length) {
      const now = performance.now();
      for (const f of S.fx) ui.fx.push({ type: f.type, node: f.node, owner: f.owner, t: now, prev: f.prev });
      S.fx = [];
    }
    collectLog();
    watchThreats();
    if (S.day % 20 === 0) save();
    if (S.over) clearSave();
    refresh();
  }
  function running() {
    return ui.started && ui.speed > 0 && !S.over && !S.pending.length && !ui.confirm && !ui.notice.length && !ui.help;
  }
  function tick(now) {
    requestAnimationFrame(tick);
    if (!S) return;
    const dt = Math.min(250, now - ui.last);
    ui.last = now;
    if (running()) {
      ui.acc += (dt * ui.speed) / 1000;
      let n = 0;
      while (ui.acc >= 1 && n < 10) { ui.acc -= 1; n++; if (!G.step(S)) { ui.acc = 0; break; } if (P >= 0 && G.threatsTo(S, P).some((x) => !ui.seen[x.sieging ? 'sg' + x.a.id : x.a.id])) { ui.acc = 0; break; } }
      if (n) afterStep();
    }
    if (ui.toasts.length && now > ui.toasts[0].until) { ui.toasts = ui.toasts.filter((x) => now <= x.until); renderToasts(); }
    draw(now);
  }

  // ---- はじまり -------------------------------------------------------
  function renderStart() {
    const el = $('#pick');
    el.innerHTML = G.NAT.map((n, k) => `<button data-act="pick" data-n="${k}" aria-pressed="${k === ui.pick}" style="--c:${n.color}">
      <span class="piece cap" style="--c:${n.color}">${n.short.charAt(0)}</span><span><b>${n.name}</b>　${n.trait}<small>${n.desc}</small></span></button>`).join('');
    const DD = { easy: '採れ高が3割多く、AI はあまり狙ってこない。支度にも30日かかる', normal: 'AI 同士と同じ条件', hard: 'AI の採れ高が15%多く、こちらを狙いやすい。支度は15日' };
    $('#diff').innerHTML = `<span class="seg" role="group" aria-label="難しさ">${Object.keys(G.DIFF).map((k) => `<button data-act="diff" data-v="${k}" aria-pressed="${ui.diff === k}">${G.DIFF[k].label}</button>`).join('')}</span><small class="sub">${DD[ui.diff]}</small>`;
    const go = $('#go');
    go.style.setProperty('--c', G.NAT[ui.pick].color);
    go.innerHTML = `<button class="btn pri" data-act="start">${G.NAT[ui.pick].name}で始める</button>` +
      (loadSave() ? '<button class="btn" data-act="continue">つづきから</button>' : '') +
      '<button class="btn" data-act="watch">観戦する<small>五国ともAIに任せる</small></button>';
  }
  try { const v = localStorage.getItem('gokoku-diff'); if (v && G.DIFF[v]) ui.diff = v; } catch (e) { /* 無視 */ }
  function showStart() {
    ui.started = false; ui.help = false; ui.confirm = null; ui.notice = [];
    $('#start').hidden = false;
    renderStart(); renderVeil();
  }
  function begin(state, fresh) {
    S = state; P = S.auto ? -1 : S.player;
    ui.started = true; ui.sel = P >= 0 ? S.nations[P].capital : -1; ui.tab = P >= 0 && fresh ? 'nation' : 'base';
    ui.lastLog = S.logSeq || 0; ui.toasts = []; ui.acc = 0; ui.paneHtml = ''; ui.veilKey = '?'; ui.confirm = null; ui.notice = []; ui.help = false;
    ui.speed = P < 0 ? 1.25 : 0; ui.lastSpeed = 0.5; ui.seen = {};
    for (const a of S.armies) ui.seen[a.id] = 1;
    try { ui.autoPause = localStorage.getItem('gokoku-autopause') !== '0'; ui.advise = localStorage.getItem('gokoku-advise') !== '0'; } catch (e) { ui.autoPause = true; ui.advise = true; }
    const rs = document.documentElement.style;
    if (P >= 0) { rs.setProperty('--me', nat(P).color); rs.setProperty('--on-me', '#fff'); } else { rs.removeProperty('--me'); rs.removeProperty('--on-me'); }
    $('#start').hidden = true;
    renderToasts(); fit();
    if (fresh && P >= 0) {
      notify(`${nat(P).name}の長として`, `<ul>
        <li>まずこの下の<b>国</b>の札で、働き手を割り振る。食料が赤字にならないように。</li>
        <li><b>拠点</b>の札に切り替え、地図で都の隣の村を選び、<b>使者</b>を送る。4回ほどで仲間になる。</li>
        <li>槍がたまったら都で兵を集める。都が落ちれば終わりなので、柵も早めに。</li>
        <li>ほかの国とは、領地が近づくまで行き来がない。</li>
        <li>敵が攻めてきたら時が止まる。敵は拠点を数日取り囲んでから攻めかかるので、その間に兵を呼ぶか、壁を築くか、打って出る。</li>
        <li>時の速さは右上で変えられる。平和なうちは ▶▶ や ▶▶▶ で進めるとよい。</li>
      </ul>`, '始める', true);
    } else if (!fresh) toast('時は止まっている。右上の ▶ で動かす');
    refresh();
  }

  window.addEventListener('resize', fit);
  if (window.ResizeObserver) new ResizeObserver(fit).observe(cv.parentElement);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  window.__gokoku = () => S; // 動作確認用
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ S }));
  function boot(data) {
    if (data && data.S && data.S.v === 1) begin(data.S, false); else showStart();
    ui.last = performance.now();
    requestAnimationFrame(tick);
  }
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
})();
