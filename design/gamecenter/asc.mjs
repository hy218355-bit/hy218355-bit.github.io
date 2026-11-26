// Game Center の実績を App Store Connect に登録する（2026年11月26日）。ラインエンドの道具（CaveDive/scripts/gc/asc-achievements.mjs）と同じ流れ。
// 何度流しても同じ結果になる（ある物は飛ばし、違う所だけ直す）。--write を付けないときは、する事を並べるだけ。
//   python3 design/gamecenter/build.py → make_images（README）→ cd /Users/yh/Claude/release-kit && node /Users/yh/hy218355-bit.github.io/design/gamecenter/asc.mjs [--write] [--version 1.2]
// --version を付けると、その版に Game Center を付けて、実績をその版と一緒に公開する（審査に通ると公開）。
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Asc } from '/Users/yh/Claude/release-kit/src/asc.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = '6830030864';
const BUNDLE = 'io.github.hy218355-bit.tsukurikata';
const write = process.argv.includes('--write');
const vi = process.argv.indexOf('--version'), VERSION = vi > 0 ? process.argv[vi + 1] : null;
const list = JSON.parse(readFileSync(path.join(HERE, 'achievements.json'), 'utf8'));
const asc = new Asc();
const all = async (p) => {
  const out = [];
  let next = p;
  while (next) {
    const r = await asc.req('GET', next);
    out.push(...r.data);
    next = r.links?.next ? r.links.next.replace(/^https:\/\/api\.appstoreconnect\.apple\.com\/v1/, '') : null;
  }
  return out;
};
const say = (...a) => console.log(write ? '' : '（試し）', ...a);
if (list.reduce((s, a) => s + a.points, 0) > 1000) throw new Error('点の合計が1000をこえる');

// 1. アプリ ID に Game Center の機能
const b = await asc.req('GET', `/bundleIds?filter[identifier]=${BUNDLE}&include=bundleIdCapabilities&limit=5`);
const bundleId = b.data.find((x) => x.attributes.identifier === BUNDLE);
if (!bundleId) throw new Error('アプリ ID が見つからない');
const caps = (b.included || []).map((c) => c.attributes.capabilityType);
if (caps.includes('GAME_CENTER')) console.log('アプリ ID: Game Center は入っている');
else {
  say('アプリ ID に Game Center を入れる');
  if (write) await asc.req('POST', '/bundleIdCapabilities', { data: { type: 'bundleIdCapabilities', attributes: { capabilityType: 'GAME_CENTER' }, relationships: { bundleId: { data: { type: 'bundleIds', id: bundleId.id } } } } });
}

// 2. アプリの Game Center の設定
let detail = null;
try { detail = (await asc.req('GET', `/apps/${APP}/gameCenterDetail`)).data; } catch { detail = null; }
if (detail) console.log('Game Center の設定: ある', detail.id);
else {
  say('Game Center の設定を作る');
  if (write) detail = (await asc.req('POST', '/gameCenterDetails', { data: { type: 'gameCenterDetails', relationships: { app: { data: { type: 'apps', id: APP } } } } })).data;
}
if (!detail) { console.log(`実績 ${list.length} 個・${Object.keys(list[0].texts).length} 地域を作る（--write で実行）`); process.exit(0); }

// 3. 実績・地域ごとの名前と説明・絵（地域ごとに1枚、同じ絵）
const have = await all(`/gameCenterDetails/${detail.id}/gameCenterAchievements?limit=200`);
let made = 0, locMade = 0, locFixed = 0, imgMade = 0;
for (const [i, a] of list.entries()) {
  for (const [loc, x] of Object.entries(a.texts)) if ([...x.name].length > 30 || [...x.desc].length > 120) throw new Error(`${a.id} ${loc} が長い`);
  let g = have.find((q) => q.attributes.vendorIdentifier === a.gc);
  if (!g) {
    say('実績を作る', a.gc, a.points, a.texts.ja.name);
    made++;
    if (!write) continue;
    g = (await asc.req('POST', '/gameCenterAchievements', {
      data: {
        type: 'gameCenterAchievements',
        attributes: { referenceName: `${String(i + 1).padStart(2, '0')} ${a.texts.ja.name}`, vendorIdentifier: a.gc, points: a.points, showBeforeEarned: true, repeatable: false },
        relationships: { gameCenterDetail: { data: { type: 'gameCenterDetails', id: detail.id } } },
      },
    })).data;
  } else if (g.attributes.points !== a.points) {
    say('点を直す', a.gc, a.points);
    if (write) await asc.req('PATCH', `/gameCenterAchievements/${g.id}`, { data: { type: 'gameCenterAchievements', id: g.id, attributes: { points: a.points } } });
  }
  const locs = await all(`/gameCenterAchievements/${g.id}/localizations?limit=50`);
  const buf = readFileSync(path.join(HERE, 'images', `${a.id}.png`));
  for (const [locale, x] of Object.entries(a.texts)) {
    let l = locs.find((q) => q.attributes.locale === locale);
    const attrs = { name: x.name, beforeEarnedDescription: x.desc, afterEarnedDescription: x.desc };
    if (!l) {
      say('  言葉を入れる', locale, x.name);
      locMade++;
      if (!write) continue;
      l = (await asc.req('POST', '/gameCenterAchievementLocalizations', {
        data: { type: 'gameCenterAchievementLocalizations', attributes: { locale, ...attrs }, relationships: { gameCenterAchievement: { data: { type: 'gameCenterAchievements', id: g.id } } } },
      })).data;
    } else if (Object.entries(attrs).some(([k, v]) => l.attributes[k] !== v)) {
      say('  言葉を直す', locale, x.name);
      locFixed++;
      if (write) await asc.req('PATCH', `/gameCenterAchievementLocalizations/${l.id}`, { data: { type: 'gameCenterAchievementLocalizations', id: l.id, attributes: attrs } });
    }
    let img = null;
    try { img = (await asc.req('GET', `/gameCenterAchievementLocalizations/${l.id}/gameCenterAchievementImage`)).data; } catch { img = null; }
    // 上げ終えた物（処理中・済み）は飛ばす。途中で止まった物（AWAITING_UPLOAD）と失敗した物は上げ直す
    if (img && ['UPLOAD_COMPLETE', 'COMPLETE'].includes(img.attributes.assetDeliveryState?.state)) continue;
    say('  絵を上げる', locale, a.id);
    imgMade++;
    if (!write) continue;
    if (img) await asc.req('DELETE', `/gameCenterAchievementImages/${img.id}`);
    const up = (await asc.req('POST', '/gameCenterAchievementImages', {
      data: { type: 'gameCenterAchievementImages', attributes: { fileSize: buf.length, fileName: `${a.id}.png` }, relationships: { gameCenterAchievementLocalization: { data: { type: 'gameCenterAchievementLocalizations', id: l.id } } } },
    })).data;
    for (const op of up.attributes.uploadOperations) {
      const headers = {};
      for (const h of op.requestHeaders || []) headers[h.name] = h.value;
      const r = await fetch(op.url, { method: op.method, headers, body: buf.subarray(op.offset, op.offset + op.length) });
      if (!r.ok) throw new Error(`絵を上げられない ${a.id}: ${r.status}`);
    }
    await asc.req('PATCH', `/gameCenterAchievementImages/${up.id}`, { data: { type: 'gameCenterAchievementImages', id: up.id, attributes: { uploaded: true } } });
  }
}
console.log(`${write ? '済んだ' : '（試し）する事'}: 実績 ${made}・言葉 ${locMade}（直す ${locFixed}）・絵 ${imgMade}（今ある実績 ${have.length}/${list.length}）`);

// 4. 版に Game Center を付け、実績をその版と一緒に公開する
if (VERSION) {
  const v = (await asc.req('GET', `/apps/${APP}/appStoreVersions?filter[platform]=IOS&filter[versionString]=${VERSION}&limit=1`)).data[0];
  if (!v) throw new Error(`版 ${VERSION} がない`);
  let gv = null;
  try { gv = (await asc.req('GET', `/appStoreVersions/${v.id}/gameCenterAppVersion`)).data; } catch { gv = null; }
  if (gv) console.log('版の Game Center: ある');
  else {
    say(`版 ${VERSION} に Game Center を付ける`);
    if (write) await asc.req('POST', '/gameCenterAppVersions', { data: { type: 'gameCenterAppVersions', relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } });
  }
  const gs = await all(`/gameCenterDetails/${detail.id}/gameCenterAchievements?limit=200`);
  const rel = await all(`/gameCenterDetails/${detail.id}/achievementReleases?limit=200`);
  const released = new Set(rel.map((r) => r.relationships?.gameCenterAchievement?.data?.id).filter(Boolean));
  let n = 0;
  for (const g of gs) {
    if (released.has(g.id)) continue;
    n++;
    if (write) await asc.req('POST', '/gameCenterAchievementReleases', { data: { type: 'gameCenterAchievementReleases', relationships: { gameCenterDetail: { data: { type: 'gameCenterDetails', id: detail.id } }, gameCenterAchievement: { data: { type: 'gameCenterAchievements', id: g.id } } } } });
  }
  say(`実績の公開の申し込み ${n} 個（版 ${VERSION} と一緒に審査）`);
}
