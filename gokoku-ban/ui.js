/* 五つの国・盤 — 画面。ルールは engine.js（B）にある。 */
{
  const NAT = B.NAT;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CIRC = ['①', '②', '③'];
  const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const ACTS = [
    { t: 'march', label: '進軍', sub: '兵を動かす' },
    { t: 'gather', label: '採集', sub: '土地とその隣' },
    { t: 'recruit', label: '徴兵', sub: '食2木2→3人' },
    { t: 'fort', label: '築城', sub: '木3' },
    { t: 'forge', label: '鍛冶', sub: '鉄→鉄の兵' },
    { t: 'envoy', label: '使者', sub: '食2' },
    { t: 'ally', label: '同盟', sub: '食1' },
    { t: 'pass', label: '休む', sub: '何もしない' },
  ];

  // ui.mode: pick（国選び）→ place（都の位置選び）→ plan → replay → plan … → over
  let s = null;
  const ui = { mode: 'pick', me: 0, pos: 2, plan: [], sel: null, replay: null, view: 'plan', focus: -1 };

  // ---- 予定どおり動いたときの盤（自国だけ） ----------------------------
  function project(upto) {
    const w = B.lite(s);
    const res = [];
    const k = upto == null ? ui.plan.length : upto;
    for (let i = 0; i < k; i++) {
      const a = ui.plan[i];
      const why = B.check(w, ui.me, a);
      res.push(why);
      if (why) continue;
      if (a.t === 'ally') w.nations[ui.me].f -= B.C.ALLY_FOOD;
      else B.applySolo(w, ui.me, a);
    }
    return { w, res };
  }

  // ---- 盤を描く ---------------------------------------------------------
  // view: { sp: [...], arrows: [{path, n, step}], badges: [{x,y,label}], marks: [ids], booms: [ids], hiIds: [ids] }
  function drawBoard(view) {
    const sv = $('board');
    const sp = view.sp;
    let h = '';
    // 道
    const hi = view.hiIds || [];
    for (const [a0, b0] of s.edges) {
      const a = s.spaces[a0], b = s.spaces[b0];
      const on = hi.includes(a0) && hi.includes(b0);
      h += `<line class="road${on ? ' hi' : ''}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`;
    }
    // 矢印（進軍）
    for (const ar of view.arrows || []) h += arrowSvg(ar);
    // 土地
    for (const S of s.spaces) {
      const v = sp[S.id];
      const r = S.kind === 'hub' ? 5.4 : S.kind === 'cap' ? 4.8 : 3.7;
      const col = v.owner >= 0 ? NAT[v.owner].color : 'var(--neutral)';
      const tap = view.tap && view.tap.includes(S.id);
      h += `<g class="sp${tap ? ' tap' : ''}" data-sp="${S.id}">`;
      if (v.fort) h += `<rect class="fort" x="${S.x - r - 1}" y="${S.y - r - 1}" width="${2 * r + 2}" height="${2 * r + 2}" rx="0.6"/>`;
      if (S.kind === 'cap') h += `<circle class="capr" cx="${S.x}" cy="${S.y}" r="${r + 1}" stroke="${NAT[S.home].color}"/>`;
      h += `<circle class="body" cx="${S.x}" cy="${S.y}" r="${r}" fill="${col}"${v.owner < 0 ? ' fill-opacity="0.85"' : ''}/>`;
      const n = v.owner >= 0 ? v.u + v.iu : v.mil;
      if (v.owner >= 0) h += `<text class="cnt${n ? '' : ' zero'}" x="${S.x}" y="${S.y}">${n}</text>`;
      else h += `<text class="cnt neu" x="${S.x}" y="${S.y}">${n ? n : ''}</text>`;
      if (v.iu > 0) {
        const ix = S.x + r * 0.75, iy = S.y - r * 0.75;
        h += `<rect class="iron" x="${ix - 1.5}" y="${iy - 1.5}" width="3" height="3" transform="rotate(45 ${ix} ${iy})"/><text class="ironn" x="${ix}" y="${iy}">${v.iu}</text>`;
      }
      if (S.kind === 'cap' || S.kind === 'hub' || (view.names && (view.names === true || view.names.includes(S.id)))) {
        const ly = S.y + r + (v.fort ? 2.9 : 2.1);
        h += `<text class="lbl" x="${S.x}" y="${ly}">${esc(S.name)}</text>`;
      }
      if (view.marks && view.marks.includes(S.id)) h += `<circle class="sel-ring" cx="${S.x}" cy="${S.y}" r="${r + 1.8}"/>`;
      if (view.booms && view.booms.includes(S.id)) h += boom(S.x, S.y, r + 2.4);
      h += `</g>`;
    }
    // 番号札
    for (const b of view.badges || []) {
      h += `<g class="badge" data-pick="${b.i}"><circle cx="${b.x}" cy="${b.y}" r="2.2" ${b.c ? `style="fill:${b.c}"` : ''}/><text x="${b.x}" y="${b.y}">${b.label}</text></g>`;
    }
    sv.innerHTML = h;
  }
  function boom(x, y, r) {
    let d = '';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, a2 = a + Math.PI / 8;
      d += (i ? 'L' : 'M') + (x + Math.cos(a) * r).toFixed(2) + ' ' + (y + Math.sin(a) * r).toFixed(2) + 'L' + (x + Math.cos(a2) * r * 0.72).toFixed(2) + ' ' + (y + Math.sin(a2) * r * 0.72).toFixed(2);
    }
    return `<path class="boom" d="${d}Z"/>`;
  }
  function arrowSvg(ar) {
    const pts = [ar.from].concat(ar.path).map((id) => [s.spaces[id].x, s.spaces[id].y]);
    // 国ごとに少しずらして重ならないようにする
    const off = ((ar.n + 0.5) / 5 - 0.5) * 1.6;
    const q = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      return [p[0] - (dy / L) * off, p[1] + (dx / L) * off];
    });
    // 終点は相手の円の手前で止める
    const e = q[q.length - 1], p = q[q.length - 2];
    const dx = e[0] - p[0], dy = e[1] - p[1], L = Math.hypot(dx, dy) || 1;
    const endR = s.spaces[ar.path[ar.path.length - 1]].kind === 'hub' ? 5.6 : 4.2;
    const ex = e[0] - (dx / L) * endR, ey = e[1] - (dy / L) * endR;
    const sx = q[0][0] + ((q[1][0] - q[0][0]) / (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) || 1)) * 3.6;
    const sy = q[0][1] + ((q[1][1] - q[0][1]) / (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) || 1)) * 3.6;
    const mid = q.slice(1, -1);
    const d = 'M' + [[sx, sy]].concat(mid, [[ex, ey]]).map((p) => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L');
    const col = NAT[ar.n].color;
    // 矢じり
    const ux = dx / L, uy = dy / L;
    const hx = ex - ux * 2.2, hy = ey - uy * 2.2;
    const head = `M${ex.toFixed(2)} ${ey.toFixed(2)}L${(hx - uy * 1.3).toFixed(2)} ${(hy + ux * 1.3).toFixed(2)}L${(hx + uy * 1.3).toFixed(2)} ${(hy - ux * 1.3).toFixed(2)}Z`;
    let h = `<path class="arrow" d="${d}" stroke="${col}" opacity="${ar.dim ? 0.35 : 1}"/><path d="${head}" fill="${col}" opacity="${ar.dim ? 0.35 : 1}"/>`;
    if (ar.step) {
      const bx = (sx + ex) / 2, by = (sy + ey) / 2;
      h += `<g class="stepb"><circle cx="${bx}" cy="${by}" r="1.9" fill="${col}"/><text x="${bx}" y="${by}">${ar.step}</text></g>`;
    }
    return h;
  }
  const spView = (arr) => arr.map((x) => ({ owner: x.owner, u: x.u, iu: x.iu, fort: x.fort, mil: x.mil }));
  const snapView = (snap) => snap.map((x) => ({ owner: x[0], u: x[1], iu: x[2], fort: x[3], mil: x[4] }));

  // ---- 上の帯 -----------------------------------------------------------
  function drawTop(sc) {
    if (!s) { $('when').innerHTML = ''; $('realm').innerHTML = ''; return; }
    const t = Math.min(s.turn, B.C.TURNS);
    $('when').innerHTML = s.turn ? `<b>第${t}手番</b><span>/ ${B.C.TURNS}</span><span>${B.ERA[s.era]}</span>` : (ui.mode === 'pick' ? '<span>国を選ぶ</span>' : '<span>都の位置を選ぶ</span>');
    sc = sc || B.scores(s);
    $('realm').innerHTML = NAT.map((P, n) => {
      const N = s.nations[n];
      const lord = B.overlordOf(s, n);
      const tags = [];
      if (n !== ui.me && B.allied(s, ui.me, n)) tags.push('<span class="tag ally">同盟</span>');
      if (lord >= 0) tags.push(`<span class="tag vas">${NAT[lord].short}の傘下</span>`);
      if (s.claim && s.claim.n === n) tags.push('<span class="tag claim">王手</span>');
      return `<div class="nat${n === ui.me ? ' me' : ''}${N.alive ? '' : ' gone'}" style="--c:${P.color}">
        <div class="nm">${P.short}${n === ui.me ? '<i>自国</i>' : ''}<i>${sc[n].total}点</i></div>
        <div class="rs">兵${troops(n)} 食${N.f} 木${N.w}${s.era ? ' 鉄' + N.i : ''}</div>${tags.join('')}</div>`;
    }).join('');
  }
  function troops(n, sp) { let t = 0; for (const x of sp || s.spaces) if (x.owner === n) t += x.u + x.iu; return t; }

  // ---- 画面全体 ---------------------------------------------------------
  function render() {
    if (ui.mode === 'pick') return renderPick();
    if (ui.mode === 'place') return renderPlace();
    if (ui.mode === 'replay') return renderReplay();
    renderPlan();
  }

  function renderPick() {
    // 国を選んでいるあいだは同じ島のまま（選び直しても地形は変えない）
    if (!s) { ui.seed = (Math.random() * 2147483647) | 0; s = B.newGame({ player: ui.me, seed: ui.seed }); }
    drawTop();
    $('note').innerHTML = '';
    drawBoard({ sp: spView(s.spaces), hiIds: s.landOf[ui.me].concat([s.innerOf[ui.me]]), marks: s.landOf[ui.me], names: [] });
    $('panel').innerHTML = `<div class="card"><h2>どの国を率いる？</h2>
      <p class="hint">五つの国が一つの島を分け合う。一手番に三つの行動を伏せて選び、全国が同時に公開する。盤の兵はすべて見えている。</p>
      <div class="nat-pick">${NAT.map((P, n) => `<button data-act="nation" data-v="${n}" aria-pressed="${n === ui.me}" style="--c:${P.color}"><b>${P.name}</b><small>${P.trait}：${P.desc}</small></button>`).join('')}</div>
      <button class="go" data-act="to-line">この国で始める</button>
      <button class="go sub" data-act="help">あそびかたを読む</button></div>`;
  }

  function renderPlace() {
    drawTop();
    const P = s.posOf[ui.me];
    const desc = [
      { h: '中央寄り', y: '攻めの拠点', tip: '空き地を一つ挟んで中つ原に向かう。両隣の国との山にも接し、そのぶん攻められやすい。都に兵+3・鉄の兵+1、鉄+2' },
      { h: '中ほど', y: 'どちらにも', tip: '自国の土地に挟まれ、敵と直に接しない。都に兵+2、食料+2・木+1' },
      { h: '辺縁', y: '守りと内政の拠点', tip: '島の外れ。隣国とは両脇の浜でだけ接する。一つ内側の土地に砦と兵+1、食料+3・木+2' },
    ];
    const LB = ['内', '中', '外'];
    const badges = P.map((id, i) => { const S = s.spaces[id]; return { x: S.x - 5.2, y: S.y, label: LB[i], i }; });
    const sv = spView(s.spaces);
    drawBoard({ sp: sv, hiIds: s.landOf[ui.me].concat([s.innerOf[ui.me]]), badges, marks: [P[ui.pos]], names: [] });
    $('note').innerHTML = `<span>${NAT[ui.me].name}の土地は一直線に三つ。その内側、中つ原の隣は空き地</span>`;
    $('panel').innerHTML = `<div class="card"><h2>都の位置を選ぶ</h2>
      <p class="hint">中つ原の隣の空き地には置けない。自国の三か所から選ぶ。選んだ場所が都になり、兵を厚く置く。ほかの国も同時に選び、すぐ公開される。</p>
      <div class="lines3">${desc.map((d, i) => `<button class="line-opt${i === ui.pos ? ' on' : ''}" data-act="pos" data-v="${i}"><span class="lt">${LB[i]}</span><b>${d.h}<small>　${d.y}</small></b><small>${d.tip}</small></button>`).join('')}</div>
      <button class="go" data-act="start">ここに都を置いて始める</button></div>`;
  }

  // ---- 計画 -------------------------------------------------------------
  function selTargets(w, t, probe) {
    const me = ui.me;
    const from = !probe && ui.sel && ui.sel.t === 'march' ? ui.sel.from : null;
    const out = [];
    const ok = (a) => !B.check(w, me, a);
    if (t === 'gather') {
      for (const id of B.gatherSpots(w, me)) {
        const y = B.areaYield(w, me, id);
        out.push({ a: { t, at: id }, at: id, area: y.ids, title: s.spaces[id].name + 'のあたり', sub: yieldText(y) + '（' + y.ids.map((k) => s.spaces[k].name).join('・') + '）' });
      }
    } else if (t === 'recruit' || t === 'fort' || t === 'forge') {
      for (const S of s.spaces) {
        const a = { t, at: S.id };
        if (!ok(a)) continue;
        const sp = w.spaces[S.id];
        let sub = '兵' + (sp.u + sp.iu);
        if (t === 'recruit') sub += ' → ' + (sp.u + sp.iu + B.RECRUIT_N(me, s.capOf[me] === S.id));
        if (t === 'forge') sub += '（うち鉄の兵' + sp.iu + '）→ 鉄の兵 +' + Math.min(B.C.FORGE_MAX, sp.u, w.nations[me].i);
        if (t === 'fort') sub += '　守り ' + (B.power(sp) + B.defendBonus(w, sp)) + ' → ' + (B.power(sp) + B.defendBonus(w, sp) + B.C.FORT_DEF);
        out.push({ a, at: S.id, title: S.name, sub });
      }
    } else if (t === 'envoy') {
      for (const id of B.envoyTargets(w, me)) {
        const a = { t, at: id };
        if (!ok(a)) continue;
        const sp = w.spaces[id];
        out.push({ a, at: id, title: s.spaces[id].name, sub: '土地の者 ' + sp.mil + ' → ' + Math.max(0, sp.mil - B.C.ENVOY_CUT) + (sp.mil <= B.C.ENVOY_CUT ? '　なびく' : '') });
      }
    } else if (t === 'ally') {
      for (let k = 0; k < 5; k++) {
        const a = { t, to: k };
        if (k === me || !ok(a)) continue;
        out.push({ a, title: NAT[k].name, sub: NAT[k].trait + '　' + (s.nations[k].infamy ? '裏切り' + s.nations[k].infamy + '度' : '') });
      }
    } else if (t === 'march') {
      if (from == null) {
        for (const S of s.spaces) {
          const sp = w.spaces[S.id];
          if (sp.owner !== me || B.units(sp) < 1) continue;
          if (!B.reach(w, me, S.id).length) continue;
          out.push({ a: null, from: S.id, at: S.id, title: S.name + 'から', sub: '兵' + B.units(sp) + (sp.iu ? '（鉄の兵' + sp.iu + '）' : '') });
        }
      } else {
        const fr = w.spaces[from];
        for (const r of B.reach(w, me, from)) {
          const to = w.spaces[r.to];
          out.push({ a: null, to: r.to, at: r.to, path: r.path, title: s.spaces[r.to].name + 'へ', sub: targetText(w, to), odds: odds(w, fr, to) });
        }
      }
    }
    return out;
  }
  function yieldText(y) { const p = []; if (y.f) p.push('食+' + y.f); if (y.w) p.push('木+' + y.w); if (y.i) p.push('鉄+' + y.i); return p.join(' ') || '何も採れない'; }
  function targetText(w, to) {
    const me = ui.me;
    if (to.owner === me) return '自国　兵' + B.units(to);
    if (to.owner < 0) return '空き地　土地の者 ' + to.mil + (to.mil ? '' : '（すぐ入れる）');
    const b = B.defendBonus(w, to);
    let t = NAT[to.owner].short + '　守り ' + (B.power(to) + b) + '（兵の力' + B.power(to) + (b ? '＋' + b : '') + '）';
    if (B.allied(w, me, to.owner)) t += '　同盟国：攻めると裏切り';
    return t;
  }
  function odds(w, fr, to) {
    const me = ui.me;
    if (to.owner === me) return null;
    const n = (ui.sel && ui.sel.n) || B.units(fr);
    const iu = Math.min(fr.iu, n);
    const mine = n + iu + B.attackBonus(me);
    const def = to.owner < 0 ? to.mil : B.power(to) + (B.units(to) ? B.defendBonus(w, to) : 0);
    return { mine, def };
  }
  function oddsHtml(o) {
    if (!o) return '';
    const c = o.mine > o.def ? 'win' : o.mine < o.def ? 'lose' : 'even';
    return `<span class="odds ${c}">${o.mine} 対 ${o.def}</span>`;
  }

  function renderPlan() {
    if (s.phase === 'over') return renderOver();
    const me = ui.me;
    const pr = project();
    const w = pr.w;
    drawTop();
    // 盤に描くもの
    const arrows = [], badges = [], marks = [];
    ui.plan.forEach((a, i) => {
      const bad = pr.res[i];
      if (a.t === 'march') {
        const before = project(i).w;
        const r = B.reach(before, me, a.from).find((x) => x.to === a.to);
        if (r) arrows.push({ n: me, from: a.from, path: r.path, step: CIRC[i], dim: !!bad });
      } else if (a.at != null) {
        const S = s.spaces[a.at];
        badges.push({ x: S.x + 3.8, y: S.y + 3.8, label: CIRC[i], c: NAT[me].color });
      }
    });
    let hiIds = [], tap = [];
    let opts = [];
    if (ui.sel) {
      opts = selTargets(w, ui.sel.t);
      if (ui.sel.t === 'march' && ui.sel.from != null) {
        marks.push(ui.sel.from);
        if (ui.sel.to != null) {
          const r = B.reach(w, me, ui.sel.from).find((x) => x.to === ui.sel.to);
          if (r) arrows.push({ n: me, from: ui.sel.from, path: r.path, step: CIRC[ui.plan.length] });
        }
      }
      if (!(ui.sel.t === 'march' && ui.sel.to != null)) {
        opts.forEach((o, i) => {
          if (o.at != null) { const S = s.spaces[o.at]; badges.push({ x: S.x, y: S.y - (S.kind === 'cap' ? 6.8 : S.kind === 'hub' ? 7.4 : 5.7), label: LET[i], i }); tap.push(o.at); }
        });
      }
    }
    const showNow = ui.view === 'now';
    drawBoard({ sp: spView(showNow ? s.spaces : w.spaces), arrows: showNow ? [] : arrows, badges: showNow ? [] : badges, marks, hiIds, tap, names: opts.map((o) => o.at).filter((x) => x != null).concat(marks, ui.sel && ui.sel.to != null ? [ui.sel.to] : []) });
    const note = [];
    if (ui.plan.length) note.push(`<span>${showNow ? 'いまの盤' : '予定どおり動いた盤（ほかの国の動きは入っていない）'}</span>`);
    $('note').innerHTML = note.join('');

    // 手元
    const N = w.nations[me];
    const eat = Math.ceil(troops(me, w.spaces) / 2);
    let inc = 0; for (const x of w.spaces) if (x.owner === me && x.kind === 'cap') inc += B.C.CAP_FOOD;
    const after = N.f + inc - eat;
    let h = '';
    if (!N.alive) {
      $('panel').innerHTML = `<div class="card"><h2>${esc(NAT[me].name)}は滅んだ</h2><p class="hint">土地をすべて失った。残りの国の争いを最後まで見届けるか、もう一局はじめる。</p>
        <div class="row"><button class="go" data-act="commit">次の手番を見る</button><button class="go sub" data-act="again">もう一局</button></div></div>` + lastLog();
      return;
    }
    // 申し出・王手
    for (const o of s.offers) if (o.to === me) {
      h += `<div class="card offer"><h2>${esc(NAT[o.from].name)}から同盟の申し出</h2><p class="hint">受ければ互いに攻め込まない（攻め込めば裏切り）。返事は手数を使わない。</p>
      <div class="row"><button class="go" data-act="offer" data-v="${o.from}" data-y="1">受ける</button><button class="go sub" data-act="offer" data-v="${o.from}" data-y="0">断る</button></div></div>`;
    }
    if (s.claim) {
      const c = s.claim.n;
      h += `<div class="card claim"><h2>${c === me ? 'あなたの王手' : esc(NAT[c].name) + 'が王手'}</h2><p class="hint">${c === me ? '三つの都をこの手番の終わりまで守りきれば天下。' : 'この手番のうちに、' + esc(NAT[c].short) + 'の持つ都をどれか一つ奪わないと天下を取られる。'}　${capList(c)}</p></div>`;
    }
    h += `<div class="card"><div class="res"><span>食料 <b>${N.f}</b> <small>手番の終わり ${after >= 0 ? '' : ''}<span class="${after < 0 ? 'neg' : ''}">${after >= 0 ? '→ ' + after : '→ 足りない（兵が去る）'}</span></small></span><span>木 <b>${N.w}</b></span><span>鉄 <b>${N.i}</b>${s.era ? '' : '<small> 鉄の時代から</small>'}</span></div>
      <h3>この手番の三手${ui.plan.length ? '（予定の数字で表示）' : ''}</h3><div class="slots">`;
    for (let i = 0; i < 3; i++) {
      const a = ui.plan[i];
      if (a) h += `<div class="slot${pr.res[i] ? ' bad' : ''}" style="--c:${NAT[me].color}"><span class="no">${i + 1}</span><span class="tx">${esc(B.describe(s, a))}${pr.res[i] ? `<small>この時点では無理：${esc(pr.res[i])}</small>` : ''}</span><button class="x" data-act="unplan" data-v="${i}" aria-label="取り消す">✕</button></div>`;
      else h += `<div class="slot empty"><span class="no">${i + 1}</span><span class="tx">${i === ui.plan.length ? '下から行動を選ぶ' : ''}</span></div>`;
    }
    h += `</div>`;
    if (ui.plan.length < 3) {
      h += `<div class="acts-row">${ACTS.map((A) => {
        const avail = A.t === 'pass' || selTargets(w, A.t === 'march' ? 'march' : A.t, true).length > 0;
        return `<button class="act" data-act="pick" data-v="${A.t}" aria-pressed="${ui.sel && ui.sel.t === A.t}" ${avail ? '' : 'disabled'}>${A.label}<small>${A.sub}</small></button>`;
      }).join('')}</div>`;
    }
    if (ui.sel) h += selPanel(w, opts);
    h += `<div class="row"><button class="go" data-act="commit">${ui.plan.length === 3 ? 'この三手で公開する' : ui.plan.length ? '残りは休んで公開する' : '三手とも休んで公開する'}</button>${ui.plan.length ? `<button class="go sub" data-act="view">${showNow ? '予定の盤' : 'いまの盤'}</button>` : ''}</div></div>`;
    h += lastLog();
    $('panel').innerHTML = h;
  }
  function capList(n) {
    return s.spaces.filter((x) => x.kind === 'cap' && x.owner === n).map((x) => esc(x.name) + '（兵' + B.units(x) + '）').join('・');
  }

  function selPanel(w, opts) {
    const t = ui.sel.t;
    const me = ui.me;
    let h = '<div class="card" style="background:var(--raised)">';
    if (t === 'march' && ui.sel.to != null) {
      const fr = w.spaces[ui.sel.from], to = w.spaces[ui.sel.to];
      const max = B.units(fr);
      const n = ui.sel.n;
      const o = odds(w, fr, to);
      h += `<h2>${esc(s.spaces[ui.sel.from].name)} → ${esc(s.spaces[ui.sel.to].name)}</h2><p class="hint">${esc(targetText(w, to))}</p>
        <div class="stepper"><button data-act="cnt" data-v="-1" aria-label="減らす">−</button><b>${n}人</b><button data-act="cnt" data-v="1" aria-label="増やす">＋</button><span class="hint">/ ${max}人（鉄の兵から先に出る）</span></div>
        ${o ? `<p>力 ${oddsHtml(o)}　<span class="hint">${o.mine > o.def ? 'いまの盤なら勝てる。ただし相手も同時に動く' : o.mine === o.def ? '相討ちになる' : 'いまの盤では届かない。ほかの手と合わせるか、相手が出ていくのを読む'}</span></p>` : '<p class="hint">自国の土地への移動</p>'}
        <div class="row"><button class="go" data-act="confirm">${CIRC[ui.plan.length]}に入れる</button><button class="go sub" data-act="back">戻る</button></div>`;
    } else {
      const title = { march: ui.sel.from == null ? 'どこから動かす？' : 'どこへ？', gather: 'どの道で採る？', recruit: 'どこで集める？', fort: 'どこに砦を築く？', forge: 'どこの兵を鍛える？', envoy: 'どこへ使者を送る？', ally: 'どの国に申し出る？' }[t];
      h += `<h2>${title}</h2><p class="hint">盤の記号と同じ。盤の土地を押しても選べる。</p><div class="pick-list">`;
      h += opts.map((o, i) => `<button class="opt" data-act="opt" data-v="${i}"><span class="lt">${LET[i]}</span><span class="tx">${esc(o.title)}<small>${esc(o.sub)}</small></span>${o.odds ? oddsHtml(o.odds) : ''}</button>`).join('');
      h += `</div><button class="go sub" data-act="cancel">やめる</button>`;
    }
    return h + '</div>';
  }

  function lastLog() {
    const L = s.log.filter((l) => l.turn >= s.turn - 1 && l.k !== 'turn').slice(-8);
    if (!L.length) return '';
    return `<div class="card"><h3>前の手番の出来事</h3><div class="logs">${L.map((l) => `<p class="${l.k}">${esc(l.t)}</p>`).join('')}</div></div>`;
  }

  // ---- 公開と再生 -------------------------------------------------------
  function commit() {
    const plans = [];
    for (let n = 0; n < 5; n++) {
      if (!s.nations[n].alive) { plans.push(null); continue; }
      if (n === ui.me) { const p = ui.plan.slice(); while (p.length < 3) p.push({ t: 'pass' }); plans.push(p); }
      else plans.push(B.planAI(s, n));
    }
    const before = B.snapshot(s);
    const turn = s.turn;
    const pre = B.lite(s); // 公開時点の盤（矢印の道筋を引くため）
    const logFrom = s.log.length;
    const steps = B.resolveTurn(s, plans);
    ui.replay = { plans, before, steps, k: 0, half: 0, turn, pre, logFrom, logs: s.log.slice(logFrom) };
    ui.plan = []; ui.sel = null; ui.view = 'plan';
    ui.mode = 'replay';
    render();
    save();
    $('board').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function renderReplay() {
    const R = ui.replay;
    const k = R.k; // 0..steps.length-1
    const st = R.steps[k];
    const prevSnap = k === 0 ? R.before : R.steps[k - 1].snap;
    const snap = R.half ? st.snap : prevSnap;
    const sv = snapView(snap);
    // 盤：その段の進軍の矢印
    const arrows = [], booms = [];
    for (const r of st.res) {
      if (r.march && r.path) arrows.push({ n: r.n, from: r.a.from, path: r.path, step: String(k + 1), dim: R.half && r.lost });
      if (R.half && r.battle != null) booms.push(r.battle);
      if (R.half && r.clash) booms.push(...r.clash);
    }
    drawTop();
    const named = booms.slice();
    for (const a of arrows) named.push(a.path[a.path.length - 1]);
    drawBoard({ sp: sv, arrows: R.half ? arrows.map((a) => Object.assign({}, a, { dim: true })) : arrows, booms, names: named });
    $('note').innerHTML = `<span>第${R.turn}手番　${CIRC[k]} ${R.half ? 'の結果' : 'の動き'}</span>`;
    // 手元：全国の三手を公開
    let h = `<div class="card"><h2>第${R.turn}手番　公開</h2><div class="reveal">`;
    for (let n = 0; n < 5; n++) {
      const p = R.plans[n];
      if (!p) continue;
      h += `<div class="who" style="--c:${NAT[n].color}"><b>${NAT[n].short}${n === ui.me ? '（自）' : ''}</b><ol>${p.map((a, i) => {
        const r = (R.steps[i] && R.steps[i].res.find((x) => x.n === n && x.a === a)) || null;
        const miss = r && r.ok === false;
        return `<li class="${i === k ? 'now' : ''}${miss && (i < k || (i === k && R.half)) ? ' miss' : ''}"><i>${CIRC[i]}</i>${esc(describeAt(R, a))}${miss && (i < k || (i === k && R.half)) ? '（' + esc(r.why) + '）' : ''}</li>`;
      }).join('')}</ol></div>`;
    }
    h += `</div>`;
    const logs = R.logs.filter((l) => l.step === k + 1);
    if (R.half) h += `<h3>${CIRC[k]}の結果</h3><div class="logs">${logs.length ? logs.map((l) => `<p class="${l.k}">${esc(l.t)}</p>`).join('') : '<p>ぶつかり合いはなかった</p>'}</div>`;
    const last = k === R.steps.length - 1 && R.half;
    if (last) {
      const rest = R.logs.filter((l) => l.step === 0);
      if (rest.length) h += `<h3>手番の終わり</h3><div class="logs">${rest.map((l) => `<p class="${l.k}">${esc(l.t)}</p>`).join('')}</div>`;
    }
    h += `<div class="row"><button class="go" data-act="next">${last ? (s.phase === 'over' ? '結果を見る' : '次の手番へ') : R.half ? CIRC[k + 1] + 'へ' : '結果を見る'}</button>${last ? '' : '<button class="go sub" data-act="skip">最後まで飛ばす</button>'}</div></div>`;
    $('panel').innerHTML = h;
  }
  function describeAt(R, a) {
    if (a.t === 'march') return '進軍：' + R.pre.spaces[a.from].name + '→' + R.pre.spaces[a.to].name + '（' + a.n + '人）';
    return B.describe(s, a);
  }

  function renderOver() {
    drawTop();
    drawBoard({ sp: spView(s.spaces), names: [] });
    $('note').innerHTML = '';
    const w = s.winner;
    const how = { caps: '三つの都を守りきった', unify: 'ほかに独り立ちした国がなくなった', score: '16手番を終え、勝ち点で上回った' }[s.winType];
    $('panel').innerHTML = `<div class="card"><h2>${w === ui.me ? '天下を取った' : esc(NAT[w].name) + 'が天下を取った'}</h2><p>${how}。</p>${scoreTable()}
      <button class="go" data-act="again">もう一局</button></div>${lastLog()}`;
  }
  function scoreTable() {
    const sc = B.scores(s);
    const order = [0, 1, 2, 3, 4].sort((a, b) => sc[b].total - sc[a].total);
    return `<div style="overflow-x:auto"><table class="sc"><thead><tr><th>国</th><th>都</th><th>土地</th><th>原</th><th>傘下</th><th>裏切</th><th>計</th></tr></thead><tbody>${order.map((n) => {
      const x = sc[n];
      return `<tr><td style="color:${NAT[n].color};font-weight:700">${NAT[n].short}${n === ui.me ? '（自）' : ''}${s.nations[n].alive ? '' : ' 滅'}</td><td>${x.caps}</td><td>${x.land}</td><td>${x.hub}</td><td>${x.vas}</td><td>${x.infamy ? '−' + Math.round(x.infamy * B.C.VP_INFAMY) : ''}</td><td class="t">${x.total}</td></tr>`;
    }).join('')}</tbody></table></div><p class="hint">都3・土地1・中つ原を持った手番1・傘下の国2・裏切り−2</p>`;
  }

  // ---- 操作 -------------------------------------------------------------
  function pickOpt(i) {
    const w = project().w;
    const opts = selTargets(w, ui.sel.t);
    const o = opts[i];
    if (!o) return;
    if (ui.sel.t === 'march') {
      if (ui.sel.from == null) { ui.sel.from = o.from; }
      else { ui.sel.to = o.to; ui.sel.n = B.units(w.spaces[ui.sel.from]); }
      render();
      return;
    }
    addPlan(o.a);
  }
  function addPlan(a) {
    if (ui.plan.length >= 3) return;
    ui.plan.push(a); ui.sel = null; render(); save();
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (b) {
      const act = b.dataset.act, v = b.dataset.v;
      switch (act) {
        case 'nation': ui.me = +v; renderPick(); return;
        case 'to-line': s = B.newGame({ player: ui.me, seed: ui.seed }); turnBoard(); ui.mode = 'place'; ui.pos = 1; render(); return;
        case 'pos': ui.pos = +v; render(); return;
        case 'start': {
          const picks = [0, 1, 2, 3, 4].map((n) => (n === ui.me ? ui.pos : B.aiPickPos(s, n)));
          B.placeCaps(s, picks);
          ui.mode = 'plan'; ui.plan = []; ui.sel = null; render(); save(); return;
        }
        case 'pick':
          if (v === 'pass') { addPlan({ t: 'pass' }); return; }
          ui.sel = ui.sel && ui.sel.t === v ? null : { t: v, from: null, to: null, n: 0 };
          ui.view = 'plan'; render(); return;
        case 'opt': pickOpt(+v); return;
        case 'cancel': ui.sel = null; render(); return;
        case 'back': ui.sel.to = null; render(); return;
        case 'cnt': {
          const w = project().w; const max = B.units(w.spaces[ui.sel.from]);
          ui.sel.n = Math.max(1, Math.min(max, ui.sel.n + +v)); render(); return;
        }
        case 'confirm': addPlan({ t: 'march', from: ui.sel.from, to: ui.sel.to, n: ui.sel.n }); return;
        case 'unplan': ui.plan.splice(+v, 1); ui.sel = null; render(); save(); return;
        case 'commit': commit(); return;
        case 'view': ui.view = ui.view === 'now' ? 'plan' : 'now'; render(); return;
        case 'offer': B.answerOffer(s, +v, b.dataset.y === '1'); render(); save(); return;
        case 'next': {
          const R = ui.replay;
          if (!R.half) R.half = 1;
          else if (R.k < R.steps.length - 1) { R.k++; R.half = 0; }
          else { ui.mode = 'plan'; ui.replay = null; }
          render(); return;
        }
        case 'skip': { const R = ui.replay; R.k = R.steps.length - 1; R.half = 1; render(); return; }
        case 'again': s = null; ui.mode = 'pick'; ui.plan = []; render(); save(); return;
        case 'scores': sheet('<h2>勝ち点</h2>' + (s ? scoreTable() : '') + '<button class="go" data-act="close">閉じる</button>'); return;
        case 'help': sheet($('help-t').innerHTML + '<button class="go" data-act="close">閉じる</button>'); return;
        case 'close': $('veil').hidden = true; return;
      }
    }
    // 盤の上の記号や土地を押したとき
    const bd = e.target.closest('#board [data-pick]');
    if (bd && ui.sel) { pickOpt(+bd.dataset.pick); return; }
    const g = e.target.closest('#board [data-sp]');
    if (g && ui.sel && ui.mode === 'plan') {
      const id = +g.dataset.sp;
      const opts = selTargets(project().w, ui.sel.t);
      const i = opts.findIndex((o) => o.at === id);
      if (i >= 0) pickOpt(i);
      return;
    }
    if (e.target === $('veil')) $('veil').hidden = true;
  });
  // 自国の都が盤の真下に来るよう回す（盤の見た目だけ。ルールは位置を使わない）
  function turnBoard() {
    const c = s.spaces[s.posOf[ui.me][1]];
    const rot = Math.PI / 2 - Math.atan2(c.y - 50, c.x - 50);
    for (const S of s.spaces) {
      const dx = S.x - 50, dy = S.y - 50;
      S.x = 50 + dx * Math.cos(rot) - dy * Math.sin(rot);
      S.y = 50 + dx * Math.sin(rot) + dy * Math.cos(rot);
    }
  }
  function sheet(html) { $('sheet').innerHTML = html; $('veil').hidden = false; }

  // ---- 保存（途中の局を残す） ---------------------------------------------
  function save() {
    try { localStorage.setItem('gokoku-ban', JSON.stringify({ v: 2, s, me: ui.me, mode: ui.mode === 'replay' ? 'plan' : ui.mode, plan: ui.plan })); } catch (e) { /* 保存できなくても遊べる */ }
  }
  function load(d) {
    if (!d || !d.s || d.v !== 2) return false;
    s = d.s; ui.me = d.me; ui.mode = d.mode || 'plan'; ui.plan = d.plan || [];
    if (ui.mode === 'place' || ui.mode === 'pick') { s = null; ui.mode = 'pick'; }
    return true;
  }
  function start(data) {
    let ok = false;
    if (data && data.s) ok = load(data);
    if (!ok) { try { ok = load(JSON.parse(localStorage.getItem('gokoku-ban') || 'null')); } catch (e) { ok = false; } }
    if (!ok) { ui.mode = 'pick'; s = null; }
    render();
  }
  if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ v: 2, s, me: ui.me, mode: ui.mode === 'replay' ? 'plan' : ui.mode, plan: ui.plan }));
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start);
  else start(window.claude && window.claude.hot ? window.claude.hot.data : null);
}
