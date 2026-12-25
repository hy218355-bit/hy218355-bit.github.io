'use strict';
/* iCloudのセーブ：どちらの続きも黙って消えないこと、同じ中身で何度もたずねないこと、別の部を勝手にすすめないことを、
   端末2〜3台を机の上で動かして確かめる。アプリ側（CloudSave.swift）の受け渡しの名前がそろっていることも見る。 */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), code = fs.readFileSync(path.join(root, 'js/cloud.js'), 'utf8');
// 箱（iCloud）：ほかの端末へは sync を呼んだときに届く
function world(){ return {box: {}, at: 1e12}; }
function device(w, name, kind = 'iPhone', build = 21){
  const ls = {}, d = {w, name, kind, build, id: name, on: true, seen: {}, posts: [], asked: [], reloads: 0};
  const ctx = vm.createContext({console, URL, Intl, Set, Map, setTimeout: (f, ms) => { d.timers.push(f); return d.timers.length; }, clearTimeout: i => { if(i) d.timers[i - 1] = null; },
    Date: class extends Date { static now(){ return w.at += 1000; } },
    localStorage: {getItem: k => k in ls ? ls[k] : null, setItem: (k, v) => { ls[k] = String(v); }},
    location: {reload(){ d.reloads++; }}, window: {TSUKURIKATA_NATIVE: true}, document: {hidden: false, querySelector: () => null, getElementById: () => null, addEventListener(){}},
    nowW: s => s.phase === 'winter' ? 100 + s.winter : s.week, avgStats: () => 50, coachYears: s => s.year - s.startYear + 1, schoolName: s => s.school || '県立みなと高校', wkShort: String,
    busy: () => false, U: {}, CD: {phase: 'idle'}, FX: {q: []}, PIECES: {galop: 1}, PIECE_MOVED: {}, SAVE_KEY: 'suibu-nisshi-v2', stopPlay(){}, toast(t){ d.toast = t; }, haptic(){}, hideTip(){}, uiIcon: () => '', esc: String, memberFace: () => '',
    save(s){ ls['suibu-nisshi-v2'] = JSON.stringify(s); },
    nativePost(m){ d.posts.push(m); if(m.type !== 'cloud') return;
      if(m.act === 'put'){ if(d.on) w.box[d.id] = {meta: m.meta, save: m.save}; }
      else if(m.act === 'drop') for(const id of m.ids){ if(id !== d.id) delete w.box[id]; }
      else if(m.act === 'newid'){ d.id += "'"; d.tell(); }
      else if(m.act === 'get') ctx.onCloudSave(m.id, (d.seen[m.id] || {}).save || null); }});
  d.timers = []; d.ls = ls;
  vm.runInContext(code, ctx);
  // 窓は開かず、たずねたことだけを記録する
  vm.runInContext('var openCloudSheet=(slot,kind)=>{CLOUD.asked={slot,kind}},renderCloud=()=>{};var S=null;const api={set:s=>{S=s},get:()=>S,CLOUD,cloudDirty,cloudPut,cloudStay,cloudTake,cloudSide,cloudVs,cloudPrune,cloudOffer,cloudFresh};', ctx);
  const api = vm.runInContext('api', ctx); d.api = api;
  d.tell = () => { api.CLOUD.asked = null; ctx.onCloud({on: d.on, ok: true, me: d.id, kind, build, slots: Object.entries(d.seen).map(([id, x]) => ({id, meta: x.meta}))}); return api.CLOUD.asked; };
  d.sync = () => { d.seen = JSON.parse(JSON.stringify(w.box)); return d.tell(); };
  d.boot = s => { api.set(s ?? JSON.parse(ls['suibu-nisshi-v2'] || 'null') ?? club('fresh' + name, 2026, 0, 0)); api.CLOUD.leaving = false; return d.sync(); };
  d.play = (weeks = 1) => { const s = JSON.parse(JSON.stringify(api.get())); s.week += weeks; while(s.week >= 28){ s.week -= 28; s.year++; } s.log = (s.log || 0) + 1; api.set(s); ctx.save(s); api.cloudDirty(); api.cloudPut(); };
  d.take = async slot => { const ok = await api.cloudTake(slot); if(ok) d.boot(); return ok; };
  d.state = () => api.get();
  return d;
}
const club = (seed, year = 2026, week = 0, n = 8) => ({v: 2, recruitSeed: seed, startYear: 2026, year, week, phase: 'week', pieceId: 'galop', members: Array.from({length: n}, (_, i) => ({id: `m${i}`, name: `部員${i}`, grade: 1 + i % 3, seat: 'x'})), history: []});
const plain = x => JSON.parse(JSON.stringify(x));

(async () => {
  // 1. 買いかえ・入れ直し：新しい端末では、前の部の続きをすすめる
  let w = world(), a = device(w, 'a'), b = device(w, 'b', 'iPad');
  assert.equal(a.boot(club(1, 2028, 6)), null); a.api.cloudPut();
  assert.ok(w.box.a, '前からのセーブも、開いただけで残る');
  let q = b.boot(club(2, 2026, 0, 0)); assert.equal(q.kind, 'resume'); assert.equal(q.slot.kind, 'iPhone'); assert.equal(q.slot.y, 3); assert.equal(q.slot.n, 8);
  assert.ok(!w.box.b, '部員のいない部は残さない');
  assert.ok(await b.take(q.slot)); assert.equal(b.state().year, 2028); assert.equal(b.api.CLOUD.asked, null, '入れかえた直後にまたたずねない');
  assert.equal(b.toast, '続きから始めます');
  // 2. 交代で遊ぶ：先へ進んだほうを1回だけすすめる
  assert.equal(a.sync(), null, 'まだ何も進んでいない');
  b.play(); q = a.sync(); assert.equal(q.kind, 'resume'); assert.equal(q.slot.kind, 'iPad'); await a.take(q.slot); assert.equal(a.state().week, 7);
  assert.equal(b.sync(), null); a.play(3); q = b.sync(); assert.equal(q.kind, 'resume'); await b.take(q.slot); assert.equal(b.state().week, 10);
  // 3. 別々に進めた：両方を見せて選ぶ。選んだあと、もう一方では選んだほうをすすめる
  a.play(1); b.play(4); q = a.sync(); assert.equal(q.kind, 'choose'); assert.equal(b.sync().kind, 'choose');
  a.api.cloudStay(q.slot); assert.equal(a.sync(), null, '決めたあとは静か');
  q = b.sync(); assert.equal(q.kind, 'choose', 'この端末のほうが先へ進んでいるので、すすめずに選んでもらう'); await b.take(q.slot);
  assert.equal(b.state().week, a.state().week); assert.equal(a.sync(), null); assert.equal(b.sync(), null);
  assert.equal(JSON.parse(JSON.parse(b.ls['suibu-cloud-prev-v1']).raw).week, 14, '入れかえる前の部が残っている');
  // 4. 入れかえる前の部へ戻す
  const prev = JSON.parse(b.ls['suibu-cloud-prev-v1']); assert.ok(await b.take({...prev.meta, raw: prev.raw})); assert.equal(b.state().week, 14); b.api.cloudPut();
  assert.equal(a.sync().kind, 'resume'); await a.take(a.api.CLOUD.asked.slot); assert.equal(a.state().week, 14);
  // 5. 別の部を別の端末で：どちらにもすすめない
  w = world(); a = device(w, 'a'); b = device(w, 'b');
  a.boot(club(1, 2029, 5)); a.api.cloudPut(); q = b.boot(club(2, 2026, 1)); assert.equal(q.kind, 'resume'); b.api.cloudStay(q.slot); assert.equal(b.sync(), null, 'ことわった部は、もうすすめない');
  for(let i = 0; i < 12; i++){ a.play(); b.play(); assert.equal(a.sync(), null); assert.equal(b.sync(), null); }
  // 6. ほかの端末でやり直しても、この端末の部はそのまま
  w = world(); a = device(w, 'a'); b = device(w, 'b'); a.boot(club(1, 2028, 6)); a.api.cloudPut(); q = b.boot(club(9, 2026, 0, 0)); await b.take(q.slot); b.play();
  b.api.set(club(3, 2026, 0, 0)); b.api.cloudDirty(); b.api.cloudPut(); assert.equal(JSON.parse(w.box.b.save).recruitSeed, 1, 'やり直してすぐは、前の部の控えが残る');
  b.api.set(club(3, 2026, 1)); b.api.cloudDirty(); b.api.cloudPut(); assert.equal(a.sync(), null);
  // 7. 新しい版で残した部はすすめない。ためしに開いても、こわれたセーブや知らない曲は受け取らない
  w = world(); a = device(w, 'a', 'iPhone', 30); b = device(w, 'b', 'iPad', 21); a.boot(club(1, 2028, 6)); a.api.cloudPut(); assert.equal(b.boot(club(2, 2026, 0, 0)), null);
  const keep = JSON.stringify(b.state());
  for(const raw of ['{', '{"v":1}', JSON.stringify(club(1, 2028, 6, 0)), JSON.stringify({...club(1), pieceId: 'unknown'})]) assert.equal(await b.api.cloudTake({id: 'x', vec: {x: 1}, raw}), false);
  assert.equal(JSON.stringify(b.state()), keep); assert.equal(b.reloads, 0);
  w.box.z = {meta: '{"v":1', save: ''}; w.box.y = {meta: '{"v":2,"vec":{}}', save: ''}; b.sync(); assert.equal(b.api.CLOUD.slots.length, 1, '読めない控えは飛ばす');
  // 8. 端末のバックアップから古いセーブに戻った：自分の控えを上書きせず、続きをすすめる
  w = world(); a = device(w, 'a'); a.boot(club(1, 2026, 5)); a.api.cloudPut(); const old = {...a.ls}, oldS = plain(a.state()); a.play(6);
  Object.assign(a.ls, old); a.api.set(oldS); q = a.sync(); assert.equal(a.id, "a'"); assert.equal(q.kind, 'resume'); assert.equal(q.slot.w, 11); a.play(); assert.equal(JSON.parse(w.box.a.save).week, 11);
  // 9. オフの間は残さず、たずねない
  w = world(); a = device(w, 'a'); b = device(w, 'b'); a.boot(club(1, 2028, 6)); a.api.cloudPut(); b.on = false; assert.equal(b.boot(club(2, 2026, 0, 0)), null); b.play(); assert.ok(!w.box.b);
  // 10. 片づけ：もう入っている古い分だけ。まだ見ていない続きは消さない
  const slot = (id, at, vec) => ({id, at, vec}), mine = {vec: {me: 5, p: 1, q: 1, r: 1}};
  assert.deepEqual(plain(a.api.cloudPrune(mine, [slot('p', 1, {p: 1}), slot('q', 2, {q: 1}), slot('r', 3, {r: 1}), slot('s', 0, {s: 4}), slot('me', 9, {me: 5})], 'me')), ['p']);
  assert.deepEqual(plain(a.api.cloudPrune(mine, ['s', 't', 'u', 'v', 'w'].map((id, i) => slot(id, i, {[id]: 1})), 'me')), []);
  // 11. でたらめに遊ぶ：3台・ときどき届かない。進めた分は、選ばなかったとき以外は必ずどこかに残り、選び終われば全員そろう
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for(let round = 0; round < 150; round++){
    w = world(); const ds = ['a', 'b', 'c'].map(n => device(w, n)); ds[0].boot(club(1, 2027, 3)); ds[0].api.cloudPut();
    for(const d of ds.slice(1)){ const x = d.boot(club(50 + round, 2026, 0, 0)); assert.equal(x.kind, 'resume'); await d.take(x.slot); }
    for(let i = 0; i < 25; i++){
      const d = ds[Math.floor(rnd() * 3)];
      if(rnd() < .55) d.play(1 + Math.floor(rnd() * 3));
      else { const x = d.sync(); if(x){ const lost = JSON.stringify(d.state()); if(rnd() < .6){ await d.take(x.slot); assert.equal(JSON.parse(d.ls['suibu-cloud-prev-v1']).raw, lost); } else d.api.cloudStay(x.slot); assert.equal(d.sync()?.slot.id === x.slot.id && d.api.CLOUD.asked.slot.at === x.slot.at, false, '同じ控えを2度たずねない'); } }
    }
    let n = 0, moved = true; while(moved && n++ < 30){ moved = false; for(const d of ds){ const x = d.sync(); if(x){ moved = true; if(x.slot.prog >= d.state().year * 1000 + d.state().week) await d.take(x.slot); else d.api.cloudStay(x.slot); } } }
    assert.ok(n < 30, '選び続けても終わらない');
    // どの端末の部も、箱の中に同じ中身で残っている
    for(const d of ds) assert.equal(JSON.parse(w.box[d.id].save).log, d.state().log);
    // 3台で互いに相手の部を選んだときも、どれかで1週進めれば、ほかの端末はその続きをすすめられて全員がそろう
    ds[0].play(); for(const d of ds.slice(1)){ const x = d.sync(); assert.ok(x, 'つづきに気づかない'); await d.take(x.slot); }
    const at = ds.map(d => `${d.state().year}:${d.state().week}:${d.state().log}`); assert.equal(new Set(at).size, 1, at.join(' ')); for(const d of ds) assert.equal(d.sync(), null);
  }
  // 12. アプリ側と名前がそろっている。セーブの形には足さない
  const swift = fs.readFileSync(path.join(root, '../tsukurikata-ios/Tsukurikata/CloudSave.swift'), 'utf8');
  for(const act of new Set([...code.matchAll(/act: '(\w+)'/g)].map(m => m[1]))) assert.ok(act === 'state' ? /default:\s+open\(\)/.test(swift) : swift.includes(`case "${act}"`), 'アプリ側にない: ' + act);
  for(const f of ['onCloud', 'onCloudSave']) assert.ok(swift.includes(`"${f}"`) && code.includes(`function ${f}(`), f);
  assert.ok(fs.readFileSync(path.join(root, '../tsukurikata-ios/Tsukurikata/Tsukurikata.entitlements'), 'utf8').includes('ubiquity-kvstore-identifier'));
  assert.ok(!/\bS\.\w+ *= |\bcommit\(/.test(code), 'セーブの中身は書きかえない');
  console.log('iCloudのセーブ：OK');
})().catch(e => { console.error(e); process.exit(1); });
