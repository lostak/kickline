// Browser smoke: the CrazyGames portal build (node build.mjs --portal) on a phone screen, with a fake
// CrazyGames SDK that records every call. Offline apart from the local server: proves a featured park
// plays from its baked data with no public map server, no Esri photo and no Google Fonts, that it opens already skating, and
// that the SDK hears the right things (loading, gameplay start only once a park is drawn, stop + a
// midgame ad when leaving a long session), the cloud save comes down and goes up, and the portal's
// username replaces the guest name.
// Run: node tests/browser/portal.smoke.mjs  (PORTAL_DESKTOP=1 for a 1280x720 mouse screen)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildPortal } from '../../build.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }

const ROOT = buildPortal(mkdtempSync(join(tmpdir(), 'kl-portal-smoke-'))) + '/';
// a baked photo for FDR in the shared sidecar format (a 256 px test card: four coloured quarters)
function png(w, h, px) {
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc32(Buffer.concat([Buffer.from(t, 'latin1'), d])), 8 + d.length); return b; };
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) { raw[y * (1 + w * 3)] = 0; for (let x = 0; x < w; x++) raw.set(px(x, y), y * (1 + w * 3) + 1 + x * 3); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
{
  const lat = 39.89873, lon = -75.18008, half = 600, k = 1 / Math.cos((lat * Math.PI) / 180), R = 6378137;
  const cx = R * lon * Math.PI / 180, cy = R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)), hm = half * k;
  mkdirSync(join(ROOT, 'data/imagery'), { recursive: true });
  writeFileSync(join(ROOT, 'data/imagery/fdr.jpg'), png(256, 256, (x, y) => (y < 128 ? (x < 128 ? [200, 40, 40] : [40, 200, 40]) : (x < 128 ? [40, 40, 200] : [220, 220, 40]))));
  writeFileSync(join(ROOT, 'data/imagery/fdr.json'), JSON.stringify({ v: 1, id: 'fdr', source: 'test', licence: 'Public domain', attribution: 'Imagery: Test card (public domain)', crs: 'EPSG:3857', bbox: [cx - hm, cy - hm, cx + hm, cy + hm], w: 256, h: 256, mpp: (2 * half) / 256, date: '2026-12-20' }));
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;

// the fake SDK: environment 'crazygames', a cloud save that already holds a park best from another
// device, a signed-in user, ads that play for 300 ms
const FAKE_SDK = `(() => {
  const log = window.__cg = [];
  const store = { 'kl.keys': JSON.stringify(['kl-lines']), 'kl-lines': JSON.stringify({ fdr: 4321 }) };
  window.__cgStore = store;
  const SDK = window.CrazyGames = { SDK: {
    environment: 'uninitialized',
    init: async () => { SDK.SDK.environment = 'crazygames'; log.push('init'); },
    game: {
      gameplayStart: () => log.push('start'), gameplayStop: () => log.push('stop'),
      loadingStart: () => log.push('loadStart'), loadingStop: () => log.push('loadStop'),
      happytime: () => log.push('happy'),
      inviteLink: (p) => 'https://www.crazygames.com/game/kickline?kl=' + encodeURIComponent(p.kl),
      inviteParams: null, settings: { muteAudio: false, disableChat: false }, isInstantMultiplayer: false,
      addSettingsChangeListener: () => {}, addJoinRoomListener: () => {},
    },
    ad: { requestAd: (kind, cb) => { log.push('ad:' + kind); cb.adStarted(); setTimeout(() => cb.adFinished(), 300); } },
    data: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, clear: () => {} },
    user: { isUserAccountAvailable: true, getUser: async () => ({ username: 'Sk8 Boi!', userId: 'u1' }), addAuthListener: () => {} },
  } };
})();`;

const FORBIDDEN = /overpass|nominatim|arcgisonline|googleapis|gstatic|maplibre|kumi\.systems|mail\.ru/;
const desktop = !!process.env.PORTAL_DESKTOP;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [], external = [];
try {
  const ctx = await browser.newContext(desktop ? { viewport: { width: 1280, height: 720 } } : { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::|WebSocket connection|AJAXError/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route('**/*', (rt) => {
    const u = rt.request().url();
    if (u.startsWith(origin)) return rt.continue();
    if (u.startsWith('https://sdk.crazygames.com/')) return rt.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_SDK });
    external.push(u);
    return rt.abort();                               // offline: terrain, vector tiles, multiplayer all refused
  });
  await page.addInitScript(() => { if (!localStorage.getItem('kickline.settings')) localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })); });
  await page.goto(origin + '/', { timeout: 180000 });

  // opens skating on the fun map: no menu, no welcome screen in front, a controls card for a new player
  await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__cg.includes('start'), null, { timeout: 300000 });
  const vis = (id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0; }, id);
  const land = await page.evaluate(() => { const k = window.__kickline; return { spot: k.level.spot.id, special: k.level.spot.special, globe: k.globe.ok, ml: typeof window.maplibregl, modal: !!document.querySelector('.modal:not(.hide)'), log: window.__cg.slice(), tip: document.getElementById('tutText').textContent, step: document.getElementById('tutStep').textContent }; });
  assert.deepEqual({ spot: land.spot, special: land.special, globe: land.globe, ml: land.ml, modal: land.modal, step: land.step }, { spot: 'kicker-canyon', special: true, globe: false, ml: 'undefined', modal: false, step: 'New here?' });
  assert.deepEqual(land.log.slice(0, 4), ['init', 'loadStart', 'loadStop', 'start'], 'loading, then straight into play');
  assert.match(land.tip, desktop ? /W push/ : /OLLIE/);
  assert.deepEqual([await vis('tut'), await vis('tutGo')], [true, true]);
  await page.screenshot({ path: process.env.PORTAL_SHOT || join(tmpdir(), 'kl-portal-land.png') });
  await page.evaluate(() => document.getElementById('tutSkip').click());
  assert.equal(await vis('tut'), false, 'Got it puts the card away');
  assert.equal(await page.evaluate(() => window.__kickline.g.view), 'play', 'and the ride goes on');

  // the globe is one tap away: the featured pins, no search, no Esri; the park list beside it
  await page.evaluate(() => document.getElementById('tMap').click());
  await page.waitForFunction(() => window.__kickline.globe.ok, null, { timeout: 300000 });
  assert.deepEqual([await vis('globe'), await vis('search'), await vis('tut')], [true, false, false]);
  const menu = await page.evaluate(() => ({ pins: document.querySelectorAll('.fpin').length, list: document.querySelectorAll('#spotList .spot[data-id]').length, status: document.getElementById('gStatus').textContent, attrib: document.getElementById('attrib').textContent, layers: window.__kickline.globe.map.getStyle().layers.map((l) => l.id), css: !!document.querySelector('link[href="vendor/maplibre-gl.css"]') }));
  assert.equal(menu.pins, menu.list); assert.ok(menu.pins > 40, `${menu.pins} pins`);
  assert.match(menu.status, new RegExp(`^${menu.pins} real skateparks`));
  assert.ok(menu.layers.includes('water') && !menu.layers.includes('sat')); assert.equal(menu.css, true);
  assert.doesNotMatch(menu.attrib, /Esri|Maxar/); assert.match(menu.attrib, /OpenMapTiles.*OpenStreetMap/);
  // the cloud save came down before the game read its saves; the portal's name replaced the guest one
  assert.equal(await page.evaluate(() => localStorage.getItem('kl-lines')), JSON.stringify({ fdr: 4321 }));
  await page.waitForFunction(() => /Sk8_Boi/.test(document.getElementById('skaterCard').textContent), null, { timeout: 10000 });
  assert.match(await page.evaluate(() => document.getElementById('skaterCard').textContent), /CrazyGames account/);
  let log = await page.evaluate(() => window.__cg.slice());
  assert.equal(log.at(-1), 'stop', 'no gameplay on the menu: ' + log);
  // the skater sheet: no free-typed names on a portal, no Google/email sign-in
  await page.evaluate(() => document.getElementById('skBtn').click());
  const sheet = await page.evaluate(() => ({ nameIn: !!document.getElementById('nameIn'), google: !!document.getElementById('googleGo'), email: !!document.getElementById('emailIn'), text: document.getElementById('skaterBody').textContent }));
  assert.deepEqual({ nameIn: sheet.nameIn, google: sheet.google, email: sheet.email }, { nameIn: false, google: false, email: false });
  assert.match(sheet.text, /CrazyGames account/);
  await page.evaluate(() => document.getElementById('skater').classList.add('hide'));

  // a featured park from its baked data, with every outside server refused
  await page.evaluate(() => { const d = document.querySelector('#spotList .spot[data-id="fdr"]').closest('details'); d.open = true; document.querySelector('#spotList .spot[data-id="fdr"]').click(); });
  // the globe flies there with the park's own photo on it; one tap skates it
  await page.waitForFunction(() => window.__kickline.globe.map.getLayer('photo-fdr'), null, { timeout: 15000 });
  assert.match(await page.evaluate(() => document.getElementById('attrib').textContent), /Imagery: Test card/);
  await page.evaluate(() => { window.__cg.length = 0; document.getElementById('skateIt').click(); });
  await page.waitForFunction(() => window.__kickline.g.view === 'play' && window.__kickline.level.key === 'fdr', null, { timeout: 300000 });
  await page.waitForFunction(() => window.__cg.includes('start'), null, { timeout: 300000 });
  const lv = await page.evaluate(() => {
    const k = window.__kickline, im = k.level.geo.imagery;
    // the park centre's pixel on the photo: the test card's quarters meet at the pin, the park sits near it
    const [u, v] = im ? im.uv(0, 0) : [NaN, NaN];
    return { key: k.level.key, baked: im && im.baked, w: im && im.canvas.width, u, v, roads: k.level.geo.roads.length, attrib: document.getElementById('attrib').textContent };
  });
  assert.equal(lv.key, 'fdr');
  // FDR lies under I-95: the columns round it are painted (pillarpaint.js), each on its own column
  await page.waitForFunction(() => { const m = window.__kickline.scene.pillars; return m && m.parent && m.visible; }, null, { timeout: 300000 });
  const paint = await page.evaluate(() => { const K = window.__kickline, S = K.scene, n = (S.pierSides + 1) * 2, p = S.pillars.geometry.attributes.position, B = K.level.geo.bridges.piers; let off = 0, count = p.count / n; for (let i = 0; i < p.count; i++) off = Math.max(off, Math.min(...B.map((q) => Math.abs(Math.hypot(q.x - p.getX(i), q.z - p.getZ(i)) - q.r)))); return { count, off }; });
  assert.ok(paint.count >= 8 && paint.off < 0.02, `painted columns: ${JSON.stringify(paint)}`);
  assert.deepEqual(lv.baked, { source: 'test', attribution: 'Imagery: Test card (public domain)', licence: 'Public domain', date: '2026-12-20' }, 'the baked photo, not tiles');
  assert.equal(lv.w, 256);
  assert.ok(lv.u > 0.3 && lv.u < 0.7 && lv.v > 0.3 && lv.v < 0.7, `park centre near the photo centre: ${lv.u}, ${lv.v}`);
  assert.match(lv.attrib, /Imagery: Test card \(public domain\)/); assert.doesNotMatch(lv.attrib, /Imagery:.*Imagery:/, 'one Imagery: prefix'); assert.doesNotMatch(lv.attrib, /Esri/);
  assert.ok(lv.roads > 0, 'streets from the baked data');
  log = await page.evaluate(() => window.__cg.slice());
  const iStart = log.indexOf('start');
  assert.ok(log.lastIndexOf('loadStart') < iStart && log.lastIndexOf('loadStop') < iStart, 'loading ended before gameplay started: ' + log);
  // the park's frames keep coming (software GL is slow; just that the clock moves)
  const t0 = await page.evaluate(() => window.__kickline.g.time);
  await page.waitForFunction((t) => window.__kickline.g.time > t + 0.2, t0, { timeout: 20000 });
  // invite links come from the portal
  const link = await page.evaluate(async () => window.__kickline.linkFor('fdr'));
  assert.equal(link, 'https://www.crazygames.com/game/kickline?kl=fdr');

  // leave after a long session: gameplay stops, then a midgame ad, game muted meanwhile; then the save goes up
  await page.evaluate(() => { window.__kickline.g.recap.t0 -= 61000; });
  await page.evaluate(() => document.getElementById('tMap').click());
  await page.waitForFunction(() => window.__cg.includes('ad:midgame'), null, { timeout: 10000 });
  log = await page.evaluate(() => window.__cg.slice());
  const iAd = log.indexOf('ad:midgame');
  assert.equal(log.slice(iStart, iAd).filter((x) => x === 'stop').length, 1, 'one stop before the ad: ' + log);
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => ({ log: window.__cg.slice(), cloud: window.__cgStore }));
  assert.ok(!after.log.slice(iAd).includes('start'), 'no gameplay on the menu after the ad: ' + after.log);
  assert.ok(after.cloud['kickline.stats'] && JSON.parse(after.cloud['kickline.stats']).visited.fdr, 'the visit went up to the cloud save');
  assert.ok(JSON.parse(after.cloud['kl.keys']).includes('kickline.stats'));
  assert.equal(after.cloud['kickline.settings'], undefined, 'device settings stay on the device');
  // a second park, with no baked photo: drawn ground; then a second leave right away: no second ad (3 minute gap)
  await page.evaluate(() => { const b = document.querySelector('#spotList .spot[data-id="taghazout"]'); b.closest('details').open = true; b.click(); document.getElementById('skateIt').click(); });
  await page.waitForFunction(() => window.__kickline.g.view === 'play' && window.__kickline.level.key === 'taghazout', null, { timeout: 300000 });
  assert.equal(await page.evaluate(() => window.__kickline.level.geo.imagery), null, 'no photo without a clean source');
  assert.doesNotMatch(await page.evaluate(() => document.getElementById('attrib').textContent), /Imagery/);
  await page.evaluate(() => { window.__kickline.g.recap.t0 -= 61000; document.getElementById('tMap').click(); });
  await page.waitForTimeout(400);
  assert.equal((await page.evaluate(() => window.__cg.filter((x) => x === 'ad:midgame').length)), 1);

  const bad = external.filter((u) => FORBIDDEN.test(u));
  assert.deepEqual(bad, [], 'a portal build never asks these');
  assert.deepEqual(errors, []);
  console.log(`ok portal smoke (${desktop ? 'desktop' : 'phone'}): opens on Kicker Canyon, globe + list, fdr from its bake with its baked photo, taghazout with none, SDK events ${log.length}, cloud save both ways, 1 ad; outside requests refused: ${[...new Set(external.map((u) => new URL(u).host))].join(', ') || 'none'}`);
} finally {
  await browser.close();
  srv.close();
}
