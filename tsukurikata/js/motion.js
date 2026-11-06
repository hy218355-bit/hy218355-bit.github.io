'use strict';
/* 画面の動き：押した手ごたえ、タブの切り替え、場面の入り、開閉。
   ゲームの値・保存・操作の判定には触らない。演出の「ふつう」はすべて、「短く」は押した沈みとタブの印だけ、
   「なし」と動きを減らす端末では動かさない。指揮の操作面は判定の時刻を守るため対象にしない */
(() => {
  const level = () => fxCalm() || U.fxMode === 'off' ? 0 : U.fxMode === 'short' ? 1 : 2;
  const SPRING = 'cubic-bezier(.2,.9,.3,1.3)', OUT = 'cubic-bezier(.2,.7,.2,1)';
  const pressable = t => { const el = t?.closest?.('button,summary,[role="button"]'); return el && !el.matches(':disabled,[aria-disabled="true"],#cdPad') ? el : null; };
  const depth = el => el.offsetWidth > 220 ? .98 : .94;
  const rise = (el, delay = 0, dist = 8) => el.animate([{opacity: 0, translate: `0 ${dist}px`}, {opacity: 1, translate: '0 0'}], {duration: 240, delay, easing: OUT, fill: 'backwards'});

  // 押している間は沈み、離すと少しはねて戻る。短いタップでも沈みが見えるように90msは保つ
  let down = null, downAt = 0, dip = null;
  function press(e){
    if(!level() || e.button > 0) return;
    const el = pressable(e.target);
    if(!el) return;
    release();
    down = el; downAt = performance.now();
    dip = el.animate([{scale: 1}, {scale: depth(el)}], {duration: 80, easing: 'ease-out', fill: 'forwards'});
  }
  function release(){
    const el = down, held = dip;
    if(!el) return;
    down = null; dip = null;
    setTimeout(() => {
      held.cancel();
      if(el.isConnected && level() > 1) el.animate([{scale: depth(el)}, {scale: 1.02}, {scale: 1}], {duration: 240, easing: OUT});
    }, Math.max(0, 90 - (performance.now() - downAt)));
  }
  document.addEventListener('pointerdown', press, {passive: true});
  for(const name of ['pointerup', 'pointercancel']) document.addEventListener(name, release, {passive: true});

  // 確かに押せたときだけ、指の位置に輪を広げる（スクロールでは出さない）
  const ring = document.createElement('i');
  ring.id = 'tapRing'; ring.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ring);
  function tapMark(e, el){
    const r = el.getBoundingClientRect();
    ring.style.left = `${e.clientX || r.left + r.width / 2}px`;
    ring.style.top = `${e.clientY || r.top + r.height / 2}px`;
    ring.animate([{opacity: .55, scale: .4}, {opacity: 0, scale: 1.7}], {duration: 360, easing: 'ease-out'});
  }

  // 押したあとに開いた欄と、選んだ印。描き直しのあとに見比べる
  const PANELS = ['#week .pgrid', '#prepBody:not([hidden])', '#memberCard:not([hidden])', '#mini:not([hidden])'];
  let opening = null;
  document.addEventListener('click', e => {
    const el = pressable(e.target);
    if(!el || level() < 2) return;
    tapMark(e, el);
    if(el.matches('summary')) opening = el.parentElement;
    const before = PANELS.map(q => !!document.querySelector(q));
    requestAnimationFrame(() => {
      PANELS.forEach((q, i) => { const p = document.querySelector(q); if(p && !before[i]) rise(p); });
      if(el.isConnected && el.getAttribute('aria-pressed') === 'true') el.animate([{scale: 1}, {scale: 1.06}, {scale: 1}], {duration: 240, easing: SPRING});
    });
  }, true);
  // details は押して開いたときだけ。開いたまま描き直した欄は動かさない
  document.addEventListener('toggle', e => {
    if(e.target !== opening) return;
    opening = null;
    if(e.target.open && level() > 1) [...e.target.children].filter(x => !x.matches('summary')).slice(0, 12).forEach(x => rise(x, 0, -6));
  }, true);

  // タブ：印はすべり、新しい画面は移った向きから入る。棒は左から伸びる
  const bar = $('#tabbar'), pill = document.createElement('i');
  pill.className = 'tab-pill'; pill.setAttribute('aria-hidden', 'true');
  bar.prepend(pill);
  const tabs = [...bar.querySelectorAll('[data-tabgo]')];
  const currentTab = () => bar.querySelector('[aria-current="page"]');
  function placePill(){
    const b = currentTab();
    bar.classList.toggle('has-pill', !!b?.offsetWidth);
    if(!b?.offsetWidth) return;
    pill.style.width = `${b.offsetWidth}px`; pill.style.height = `${b.offsetHeight}px`;
    pill.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop}px)`;
  }
  let lastTab = null;
  function enterTab(){
    const b = currentTab();
    placePill();
    if(!b || b === lastTab) return;
    const from = tabs.indexOf(lastTab), first = !lastTab;
    lastTab = b;
    if(first || level() < 2 || !b.offsetWidth) return;
    b.querySelector('svg')?.animate([{scale: 1}, {scale: 1.22, translate: '0 -2px'}, {scale: 1}], {duration: 300, easing: SPRING});
    // 画面の左右の余白より小さく動かし、横にはみ出さない
    const dist = tabs.indexOf(b) > from ? 10 : -10;
    for(const el of document.querySelectorAll('[data-tab].tab-on')){
      if(el.offsetParent) el.animate([{opacity: 0, translate: `${dist}px 0`}, {opacity: 1, translate: '0 0'}], {duration: 220, easing: OUT});
    }
    [...document.querySelectorAll('[data-tab].tab-on .track .fill')].filter(x => x.offsetParent).slice(0, 24)
      .forEach((x, i) => x.animate([{scale: '0 1', transformOrigin: '0 50%'}, {scale: '1 1', transformOrigin: '0 50%'}], {duration: 420, delay: Math.min(i, 8) * 18, easing: OUT, fill: 'backwards'}));
  }
  new MutationObserver(enterTab).observe(bar, {subtree: true, attributes: true, attributeFilter: ['aria-current']});
  addEventListener('resize', placePill);
  document.addEventListener('languagechange', placePill);

  // 週や場面が変わったときだけ、今週の画面を順に出す。同じ週の描き直しでは動かさない
  const sceneKey = () => S ? [S.year, S.phase, S.week, S.winter?.step, S.pending ? (S.pending.revealed ? 'r' : 'p') : ''].join(':') : null;
  let scene = null;
  new MutationObserver(() => {
    const key = sceneKey(), first = scene === null;
    if(key === scene) return;
    scene = key;
    const w = $('#week');
    if(first || level() < 2 || !w.offsetParent) return;
    [...w.children].slice(0, 8).forEach((el, i) => rise(el, i * 45));
    const now = $('#weekNow');
    if(now?.offsetParent) rise(now, 0, 6);
    // 次に押すボタンへ、一度だけ波を送る
    const next = [...w.querySelectorAll('.btn.primary')].find(x => x.offsetParent && !x.disabled);
    const glow = getComputedStyle(document.documentElement).getPropertyValue('--brass').trim();
    next?.animate([{boxShadow: `0 0 0 0 ${glow}`}, {boxShadow: '0 0 0 10px transparent'}], {duration: 700, delay: 320, easing: 'ease-out'});
  }).observe($('#week'), {childList: true});
})();
