'use strict';
/* 1週間の練習を終えた直後に、どこがどれだけ育ったかを見せる（2026年12月24日、オーナーの「1週間を進める押した時に、どう上がったのか出してほしい」）。
   棒は、いまのランクの中でどこまで来たか。伸びた分だけ色を変え、伸びの大きさは上向きの印1〜3つで見せる（数字は出さない）。
   表示だけで、練習の計算・部員・保存には触らない。演出「なし」では出さず、今週の画面の「先週の練習の成果」を開いて見せる。 */
const GROW = {after: null, openedAt: 0};
// 伸びの大きさ。譜読みとまとまりは、1週で動く幅が大きい
const growLevel = (k, d) => d <= .05 ? 0 : k === 'read' || k === 'coh' ? d >= 12 ? 3 : d >= 5 ? 2 : 1 : d >= 5 ? 3 : d >= 2 ? 2 : 1;
// いまのランクの中での位置（0〜1）
function rankPlace(v){
  const x = clamp(Number(v) || 0, 0, 100), i = RANKS.findIndex(([t]) => x >= t - 1e-9), lo = RANKS[i][0], hi = i ? RANKS[i - 1][0] : 100;
  return clamp((x - lo) / (hi - lo), 0, 1);
}
// すすめる前の写し b と、いまの部から、見せるものを決める。何も伸びていなければ null
function weekGrowth(b, s){
  const row = (k, l, a, v) => ({k, l, a, v, n: growLevel(k, v - a), up: v > a && rankOf(a) !== rankOf(v)});
  const rows = [...STAT_KEYS.map(k => row(k, STAT_LABEL[k], b[k], bandAvg(s, k))), row('coh', 'まとまり', b.coh, s.cohesion),
    ...(b.read != null && b.pid === s.pieceId ? [row('read', '譜読み', b.read, readAvg(s, s.pieceId))] : [])];
  // 部員は、ランクが上がった力を先に、そのほかはいちばん伸びた力を1つ
  const people = s.members.filter(m => b.stats[m.id]).map(m => {
    const best = STAT_KEYS.map(k => row(k, STAT_LABEL[k], b.stats[m.id][k], m.stats[k])).filter(x => x.n).sort((x, y) => y.up - x.up || (y.v - y.a) - (x.v - x.a))[0];
    return best && {m, ...best};
  }).filter(Boolean).sort((x, y) => y.up - x.up || (y.v - y.a) - (x.v - x.a));
  return people.length || rows.some(x => x.n) ? {rows, people} : null;
}
const growMarks = n => `<span class="gw-marks">${n ? `${'<i class="chg-mark up" aria-hidden="true"></i>'.repeat(n)}<span class="sr-only">上がった</span>` : ''}</span>`;
// 伸びた分が細くて見えないことのないよう、少しでも伸びたら見える幅にする
function growBar(x){
  const to = rankPlace(x.v) * 100, from = x.up ? 0 : Math.min(rankPlace(x.a) * 100, to), gap = x.n ? Math.max(to - from, 7) : 0, left = Math.max(0, Math.min(from, 100 - gap));
  return `<span class="gw-bar" data-was="${(rankPlace(x.a) * 100).toFixed(1)}"${x.up ? ' data-up' : ''}><i class="base" style="width:${left.toFixed(1)}%"></i><i class="gain" style="left:${left.toFixed(1)}%;width:${gap.toFixed(1)}%"></i></span>`;
}
// 朝野先生にまかせて進めたとき（ui.js の deputy）：先生が決めたことを、本人の顔とひと言で
const DEPUTY_KIND = {episode: 'できごと', consult: '相談', outing: '行事'};
function deputyDone(done){
  const row = x => { const ms = x.ids.map(id => S.members.find(m => m.id === id)).filter(Boolean);
    return ms.length ? `<li><span class="gw-faces">${ms.slice(0, 3).map(m => memberFace(m, 36)).join('')}</span><span><small>${DEPUTY_KIND[x.kind]}</small><b>${esc(x.label)}</b></span></li>` : ''; };
  return done.length ? `<h3>朝野先生が決めたこと</h3><ul class="gw-done">${done.map(row).join('')}</ul>` : '';
}
function weekGrowthHtml(g, n, done = []){
  // 低い画面では1段だけにして、送らなくても見えるようにする
  const most = narrow.matches ? innerHeight < 740 ? 3 : 6 : innerHeight < 860 ? 5 : 10, shown = g.people.slice(0, done.length ? Math.min(most, 3) : most), more = g.people.length - shown.length;
  return `<div class="gw-sheet"><h2 id="weekGrowthTitle">${n > 1 ? `この${n}週の練習の成果` : '今週の練習の成果'}</h2><div class="gw-body">
    <div class="gw-band">${g.rows.map(x => `<div class="gw-row${x.up ? ' up' : ''}"><span class="nm">${x.l}</span>${growMarks(x.n)}${rankBadge(x.v)}${growBar(x)}</div>`).join('')}</div>
    ${shown.length ? `<h3>よく伸びた</h3><div class="gw-people">${shown.map(x => `<div class="gw-person${x.up ? ' up' : ''}">${memberFace(x.m, 56, {mood: x.up ? 'joy' : 'normal'})}<b>${esc(x.m.name)}</b><small>${x.l}${growMarks(x.n)}</small>
      <span class="gw-ranks">${x.up ? `${rankBadge(x.a)}<i class="chg-to" aria-hidden="true"></i>` : ''}${rankBadge(x.v)}</span>${growBar(x)}</div>`).join('')}</div>` : ''}
    ${more > 0 ? `<p class="gw-more">ほか${more}人も</p>` : ''}${deputyDone(done)}</div>
    <div class="gw-foot"><button class="btn primary" type="button" data-gw="next">${n > 1 ? '進む' : '次の週へ'}</button></div></div>`;
}
// 棒を前の位置から伸ばす。ランクが上がった棒は、いちど端まで行ってから次のランクへ
function weekGrowthMove(d){
  const ease = 'cubic-bezier(.25,.8,.3,1)', parts = [...d.querySelectorAll('.gw-row, .gw-person')];
  parts.forEach((el, i) => {
    const bar = el.querySelector('.gw-bar'), base = bar.querySelector('.base'), gain = bar.querySelector('.gain'), wait = 220 + i * 70, up = 'up' in bar.dataset, first = up ? 420 : 0;
    if(el.matches('.gw-person')) el.animate([{opacity: 0, translate: '0 14px', scale: .94}, {opacity: 1, translate: '0 0', scale: 1}], {duration: 300, delay: wait - 120, easing: ease, fill: 'backwards'});
    if(up) base.animate([{width: bar.dataset.was + '%'}, {width: '100%', offset: .85}, {width: '100%', opacity: 0}], {duration: first, delay: wait, easing: 'ease-in', fill: 'backwards'});
    gain.animate([{width: 0}, {width: gain.style.width}], {duration: 560, delay: wait + first, easing: ease, fill: 'backwards'});
    el.querySelectorAll('.gw-marks .chg-mark').forEach((x, k) => x.animate([{opacity: 0, translate: '0 7px'}, {opacity: 1, translate: '0 0'}], {duration: 220, delay: wait + first + 240 + k * 90, easing: ease, fill: 'backwards'}));
    if(up) [...el.querySelectorAll('.rk')].pop().animate([{scale: 0}, {scale: 1.45, offset: .6}, {scale: 1}], {duration: 380, delay: wait + first, easing: ease, fill: 'backwards'});
  });
}
// 見せたら true。月の扉やカットインは、閉じてから始める（fx.js の FX.hold）
function openWeekGrowth(b, n = 1, after = null, done = []){
  const d = document.querySelector('#weekGrowth'), g = U.fxMode === 'off' ? null : weekGrowth(b, S);
  if(!g || !d){ after && setTimeout(after); return false; }
  GROW.after = after; GROW.openedAt = performance.now(); FX.hold = true;
  d.innerHTML = weekGrowthHtml(g, n, done);
  hideTip(); if(!d.open) d.showModal();
  d.querySelector('.gw-body').scrollTop = 0;
  d.querySelector('[data-gw]').focus({preventScroll: true});
  haptic('success'); if([...g.rows, ...g.people].some(x => x.up)) sfx('mile');
  if(!fxCalm() && U.fxMode === 'full') weekGrowthMove(d);
  return true;
}
function closeWeekGrowth(){
  const d = document.querySelector('#weekGrowth');
  if(d?.open) d.close();
}
// ボタン・Escape のどちらで閉じても、待たせていた演出と知らせをここから始める
function weekGrowthClosed(){
  const d = document.querySelector('#weekGrowth');
  // 閉じた知らせは少し遅れて届く。その前に開き直していたら、新しいほうを消さない
  if(d.open) return;
  const after = GROW.after; GROW.after = null;
  d.innerHTML = '';
  FX.hold = false; if(FX.q.length && !FX.on) fxNext();
  document.querySelector('#week [data-act="practice"]')?.focus({preventScroll: true});
  after?.();
}
// 画面の部品より先に読み込まれるので、document で受ける（close は上へ伝わらないので、下りのときに受ける）
document.addEventListener('close', e => { if(e.target.id === 'weekGrowth') weekGrowthClosed(); }, true);
// 進めるボタンと同じ場所にあるので、続けて押した指では閉じない
document.addEventListener('click', e => { if(e.target.closest('[data-gw]') && performance.now() - GROW.openedAt > 450){ haptic('tap'); closeWeekGrowth(); } });
