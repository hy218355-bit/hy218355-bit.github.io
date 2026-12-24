'use strict';
/* 選曲の一覧（2026年12月25日、オーナーの「曲を増やして、難しさや時代、種類の順に並べられるように」）。
   1曲を1行にたたみ、押すと開く。行の右の▶で、開かなくてもお手本を聴ける（聴きはじめるとその行が開く）。開くのは一度に1曲。
   並べ方は「おすすめ・難しさ・時代・種類・まだの曲」。同じ並べ方をもう一度押すと、難しさと時代は反対の順になる。
   年・時代・種類は曲のファイル（js/pieces/）に、吹いた記録は game.js の pieceRecords にある。並べ方はこの端末だけに覚え、セーブには足さない。 */
const PIECE_ERAS = {baroque: ['バロック', '1750年ごろまで'], classic: ['古典派', '1750〜1820年代'], romantic: ['ロマン派', '1820〜1890年代'], modern: ['近代', '1890年ごろから']};
const PIECE_KINDS = {march: '行進曲', symphony: '交響曲・組曲', opera: 'オペラ・劇の音楽', dance: 'バレエ・踊り', chorus: '合唱の曲', chamber: 'ピアノ・弦楽の曲'};
const PIECE_SORTS = {fit: 'おすすめ', level: '難しさ', era: '時代', kind: '種類', fresh: 'まだの曲'};
const PIECE_SORT_KEY = 'suibu-piece-sort-v1';
const pieceSort = {mode: 'fit', back: false};
try{ const x = JSON.parse(localStorage.getItem(PIECE_SORT_KEY) || 'null'); if(x && PIECE_SORTS[x.mode]){ pieceSort.mode = x.mode; pieceSort.back = !!x.back; } }catch(e){}
// まだ何も吹いていない部には「まだの曲」を出さない
const pieceSortModes = rec => Object.keys(PIECE_SORTS).filter(k => k !== 'fresh' || Object.keys(rec).length);
const pieceSortNow = (modes = pieceSortModes(pieceRecords(S))) => modes.includes(pieceSort.mode) ? pieceSort.mode : 'fit';
const sortTurns = mode => mode === 'level' || mode === 'era';

// 一覧を、見出しつきのまとまりに分ける。[{key, name, note, ids}]
function pieceGroups(mode, back, {fit = {}, rec = {}, locked = () => false} = {}){
  const level = id => pieceDifficulty(id), year = id => PIECES[id].year, at = id => PIECE_IDS.indexOf(id);
  const by = (...keys) => (a, b) => keys.reduce((v, k) => v || k(a) - k(b), 0);
  let groups;
  if(mode === 'level') groups = [1, 2, 3, 4, 5].map(n => ({key: 'l' + n, level: n, ids: PIECE_IDS.filter(id => level(id) === n).sort(by(at))}));
  else if(mode === 'era') groups = Object.entries(PIECE_ERAS).map(([k, [name, note]]) => ({key: k, name, note, ids: PIECE_IDS.filter(id => PIECES[id].era === k).sort(by(year, at))}));
  else if(mode === 'kind') groups = Object.entries(PIECE_KINDS).map(([k, name]) => ({key: k, name, ids: PIECE_IDS.filter(id => PIECES[id].kind === k).sort(by(level, at))}));
  else if(mode === 'fresh') groups = [{key: 'new', name: 'まだ吹いていない曲', ids: PIECE_IDS.filter(id => !rec[id])},
    {key: 'played', name: '吹いたことがある曲', ids: PIECE_IDS.filter(id => rec[id]).sort((a, b) => (rec[b].best ? resultRank(rec[b].best) : -1) - (rec[a].best ? resultRank(rec[a].best) : -1) || at(a) - at(b))}];
  else {
    // おすすめ：鍵のない曲を先に。その中で、部の得意に合う曲を先に
    const free = PIECE_IDS.filter(id => !locked(id)), shut = PIECE_IDS.filter(locked), first = ids => ids.slice().sort((a, b) => !!fit[b] - !!fit[a] || at(a) - at(b));
    if(shut.length) groups = [{key: 'free', ids: first(free)}, {key: 'pass', ids: first(shut)}];
    else groups = [{key: 'fit', name: '部の得意に合う曲', ids: free.filter(id => fit[id])}, {key: 'rest', name: 'ほかの曲', ids: free.filter(id => !fit[id])}];
  }
  groups = groups.filter(g => g.ids.length);
  if(back && sortTurns(mode)) groups = groups.reverse().map(g => ({...g, ids: mode === 'era' ? g.ids.slice().reverse() : g.ids}));
  return groups;
}

const pieceBest = r => r.best ? `これまでの最高：${LEVELS[r.best.level].name}${AWARD_NM[r.best.award]}（${r.best.y}年度）` : '吹いたことがある';
// 吹いた記録の小さな印：大会の賞はメダル、大会に出ていない年だけならチェック
const awardMedal = b => `<span class="pmedal ${b.award}">${uiIcon('award')}</span>`;
function pieceMark(r){
  if(!r) return '';
  return `<span class="piece-mark" role="img" aria-label="${pieceBest(r)}">${r.best ? awardMedal(r.best) : uiIcon('check')}</span>`;
}
const pieceRecordHtml = r => r ? `<p class="piece-record">${r.best ? awardMedal(r.best) : uiIcon('check')}<span>${pieceBest(r)}</span></p>` : '';
const starRow = n => `<span class="difficulty-stars" aria-hidden="true">${Array.from({length: 5}, (_, i) => `<span class="difficulty-star${i < n ? ' on' : ''}">${uiIcon('star')}</span>`).join('')}</span>`;

// 1曲の行。押すと下が開く（中身は、これまでの曲のカードと同じ聴く・決めるボタン）
function pieceRow(id, {fit = {}, rec = {}} = {}){
  const pc = PIECES[id], open = U.pieceOpen === id, n = pieceDifficulty(id), shut = pieceLocked(id);
  return `<div class="pcard fold" data-piece-card="${id}"${open ? ' data-open' : ''}>
    <div class="piece-row"><button class="piece-top" type="button" data-piece-open="${id}" aria-expanded="${open}" aria-controls="pb-${id}"><span class="piece-kind">${uiIcon('k-' + pc.kind)}</span><span class="piece-name"><b>${pc.title}</b><small>${starRow(n)}<span class="sr-only">難しさ ${n}/5</span><span class="piece-by">${pc.composer}</span></small></span>${fit[id] ? '<span class="fit-dot" role="img" aria-label="部の得意に合う"></span>' : ''}${pieceMark(rec[id])}${shut ? `<span class="piece-lock">${uiIcon('lock')}</span>` : ''}</button><button class="btn piece-play" type="button" data-act="model" data-mini data-pid="${id}" aria-pressed="false" aria-label="${esc(pc.title)}をお手本で聴く">${uiIcon('play')}</button></div>
    <div class="piece-body" id="pb-${id}"${open ? '' : ' hidden'}>${pieceBody(id, {tag: fit[id] ? `部の得意に合う（${fit[id]}）` : '', act: 'choose', label: '決める', rec: rec[id]})}</div></div>`;
}
function pieceListHtml(){
  const rec = pieceRecords(S), fit = pieceFit(), modes = pieceSortModes(rec), mode = pieceSortNow(modes);
  const groups = pieceGroups(mode, pieceSort.back, {fit, rec, locked: pieceLocked}), any = PIECE_IDS.some(pieceLocked);
  // はじめて開いたときは、先頭の1曲を開いておく（押すと開くことが、見て分かるように）
  if(U.pieceOpen === undefined) U.pieceOpen = groups[0].ids[0];
  // 全曲パックの案内は、おすすめ順では鍵のついた曲の前、ほかの並べ方では最初のまとまりのあと
  let offered = !any;
  const body = groups.map((g, i) => {
    const before = !offered && g.key === 'pass' ? (offered = true, passOfferCard()) : '';
    const head = g.level ? `<h3 class="piece-group" aria-label="難しさ ${g.level}">${starRow(g.level)}</h3>` : g.name ? `<h3 class="piece-group">${g.name}${g.note ? `<small>${g.note}</small>` : ''}</h3>` : '';
    const rows = g.ids.map(id => pieceRow(id, {fit, rec})).join('');
    const after = !offered && mode !== 'fit' && i === 0 ? (offered = true, passOfferCard()) : '';
    return before + head + rows + after;
  }).join('');
  return `<div class="piece-sort" role="group" aria-label="曲の並べ方">${modes.map(k => `<button class="chip" type="button" data-piece-sort="${k}" aria-pressed="${k === mode}"${k === mode && sortTurns(k) ? ` data-turn="${pieceSort.back ? 'down' : 'up'}"` : ''}>${PIECE_SORTS[k]}${k === mode && sortTurns(k) ? `<i class="sort-turn" aria-hidden="true"></i><span class="sr-only">${pieceSort.back ? '反対の順' : ''}</span>` : ''}</button>`).join('')}</div>${body}`;
}
function renderPieceList(){
  const box = $('#pieceList'); if(!box) return;
  box.innerHTML = pieceListHtml();
  box.dataset.sort = pieceSortNow();
  renderPieceListening();
}
function sortPieces(mode){
  if(pieceSort.mode === mode && sortTurns(mode)) pieceSort.back = !pieceSort.back; else { pieceSort.mode = mode; pieceSort.back = false; }
  try{ localStorage.setItem(PIECE_SORT_KEY, JSON.stringify(pieceSort)); }catch(e){}
  disarmPiece();
  renderPieceList(); renderGuide();
  $(`#pieceList [data-piece-sort="${mode}"]`)?.focus({preventScroll: true});
}
// 行を開く。前に開いていた行が上で閉じても、押した行が指の下から動かないよう、画面の位置をそろえる
function openPiece(pid, on = true){
  const card = $(`[data-piece-card="${pid}"].fold`); if(!card) return;
  const y = card.getBoundingClientRect().top;
  if(U.pieceArm) disarmPiece();
  U.pieceOpen = on ? pid : null;
  for(const c of document.querySelectorAll('.pcard.fold')){
    const it = c.dataset.pieceCard === U.pieceOpen;
    c.toggleAttribute('data-open', it);
    c.toggleAttribute('data-fresh', it && !fxCalm() && U.fxMode === 'full');
    c.querySelector('.piece-top').setAttribute('aria-expanded', String(it));
    c.querySelector('.piece-body').hidden = !it;
  }
  const dy = card.getBoundingClientRect().top - y;
  if(Math.abs(dy) > 1) scrollBy(0, dy);
  if(on) showPieceEnd(card);
}
// 開いた曲の「決める」が、下の固定の操作や再生バーに隠れるときだけ、その分を送る。曲名は画面に残す
function showPieceEnd(card){
  if(!narrow.matches || tabHidden('week')) return;
  const bars = [...document.querySelectorAll('.tabbar, #mini')].filter(el => getComputedStyle(el).position === 'fixed');
  const tab = Math.min(innerHeight, ...bars.filter(el => !el.hidden).map(el => el.getBoundingClientRect().top));
  // 聴きはじめの曲では、再生バーがこのあと出る。その高さも空けておく
  const floor = tab - ($('#mini').hidden ? 76 : 8), r = card.getBoundingClientRect(), by = Math.min(r.bottom - floor, r.top - 12);
  if(by > 1) scrollBy({top: by, behavior: fxCalm() || U.fxMode !== 'full' ? 'auto' : 'smooth'});
}
document.addEventListener('click', e => {
  const sort = e.target.closest('[data-piece-sort]');
  if(sort){ haptic('tap'); sortPieces(sort.dataset.pieceSort); return; }
  const top = e.target.closest('[data-piece-open]');
  if(top){ haptic('tap'); openPiece(top.dataset.pieceOpen, top.getAttribute('aria-expanded') !== 'true'); renderGuide(); }
});

/* 2年目からの、選曲の上に置く「これまで」（オーナーの「周回しやすいような体験」）。去年の結果・ライバル・吹いた曲の数と、今年の目標を1つだけ。
   目標は、これまでのいちばんよい結果の1つ先。ボタンにはせず、選曲をしばらない。 */
function yearGoal(s){
  const best = allResults(s).sort((a, b) => resultRank(b) - resultRank(a))[0], A = divisionFor(s) === 'A';
  if(!best || best.level === 'pref' && best.award !== 'gold') return '県大会で金賞';
  if(best.level === 'pref' && !best.rep) return A ? '県の代表' : `部員${A_MIN}人でA部門へ`;
  if(best.level === 'pref' || best.level === 'block' && best.award !== 'gold') return '支部大会で金賞';
  if(best.level === 'block') return '全国大会へ';
  return best.award !== 'gold' ? '全国大会で金賞' : 'まだ吹いていない曲で金賞';
}
function yearSoFar(s){
  const h = (s.history || []).at(-1); if(!h) return '';
  const last = (h.results || []).at(-1), rv = (s.rivalLog || []).filter(x => x.y === h.year).at(-1), n = Object.keys(pieceRecords(s)).length;
  const cell = (icon, label, value) => `<li>${icon}<small>${label}</small><b>${value}</b></li>`;
  return `<section class="so-far" aria-label="これまで"><ul>${cell(last ? awardMedal(last) : uiIcon('stage'), '去年', last ? `${LEVELS[last.level].name}${AWARD_NM[last.award]}` : '出場なし')}${rv ? cell(uiIcon('swap'), 'ライバル', rv.win ? '勝ち' : '負け') : ''}${cell(uiIcon('note'), '吹いた曲', `${n}／${PIECE_IDS.length}`)}</ul>
    <p>${uiIcon('star')}<span>今年の目標：<b>${yearGoal(s)}</b></span></p></section>`;
}
// 日誌の実績：吹いた曲を集める一覧。まだの曲は薄く、押すと記録か、どんな曲かが出る
function renderPieceBook(){
  const el = $('#pieceBook'); if(!el) return;
  const rec = pieceRecords(S), n = Object.keys(rec).length;
  $('#pieceBookCount').textContent = `${n}／${PIECE_IDS.length}`;
  const ids = PIECE_IDS.slice().sort((a, b) => !!rec[b] - !!rec[a] || (rec[b]?.best ? resultRank(rec[b].best) : 0) - (rec[a]?.best ? resultRank(rec[a].best) : 0));
  el.innerHTML = ids.map(id => { const r = rec[id], pc = PIECES[id];
    const tip = r ? pieceBest(r) : `${pc.composer}。${pc.full}。`;
    return `<button type="button" class="${r ? 'got' : ''}" data-tipname="${esc(pc.title)}" data-tip="${esc(tip)}">${r ? r.best ? awardMedal(r.best) : uiIcon('check') : uiIcon('k-' + pc.kind)}<span>${pc.title}</span></button>`; }).join('');
}
