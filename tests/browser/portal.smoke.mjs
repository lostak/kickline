// Browser smoke: the CrazyGames portal build (node build.mjs --portal) on a phone screen, with a fake
// CrazyGames SDK that records every call. Offline apart from the local server: proves a featured park
// plays from its baked data with no public map server, no Esri photo, no Google Fonts and no globe, and
// that the SDK hears the right things (loading, gameplay start only once a park is drawn, stop + a
// midgame ad when leaving a long session), the cloud save comes down and goes up, and the portal's
// username replaces the guest name.
// Run: node tests/browser/portal.smoke.mjs  (PORTAL_DESKTOP=1 for a 1280x720 mouse screen)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildPortal } from '../../build.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }

const ROOT = buildPortal(mkdtempSync(join(tmpdir(), 'kl-portal-smoke-'))) + '/';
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
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::|WebSocket connection/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route('**/*', (rt) => {
    const u = rt.request().url();
    if (u.startsWith(origin)) return rt.continue();
    if (u.startsWith('https://sdk.crazygames.com/')) return rt.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_SDK });
    external.push(u);
    return rt.abort();                               // offline: terrain, vector tiles, multiplayer all refused
  });
  await page.addInitScript(() => { if (!localStorage.getItem('kickline.settings')) localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); });
  await page.goto(origin + '/');

  // the menu: a park list, no globe or search, the portal's wording, a credit without Esri
  await page.waitForFunction(() => document.querySelectorAll('#spotList .spot[data-id]').length > 40, null, { timeout: 30000 });
  const menu = await page.evaluate(() => {
    const vis = (id) => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none'; };
    return { portal: document.body.classList.contains('portal'), globe: vis('globe'), search: vis('search'), status: document.getElementById('gStatus').textContent, attrib: document.getElementById('attrib').textContent, map: document.getElementById('tMap').firstChild.textContent, brand: document.querySelector('#brand .portal') && getComputedStyle(document.querySelector('#brand .portal')).display };
  });
  assert.deepEqual({ portal: menu.portal, globe: menu.globe, search: menu.search, map: menu.map, brand: menu.brand }, { portal: true, globe: false, search: false, map: 'Menu', brand: 'block' });
  assert.match(menu.status, /Real skateparks/);
  assert.doesNotMatch(menu.attrib, /Esri|Maxar/); assert.match(menu.attrib, /OpenStreetMap/);
  // the cloud save came down before the game read its saves; the portal's name replaced the guest one
  assert.equal(await page.evaluate(() => localStorage.getItem('kl-lines')), JSON.stringify({ fdr: 4321 }));
  await page.waitForFunction(() => /Sk8_Boi/.test(document.getElementById('skaterCard').textContent), null, { timeout: 10000 });
  assert.match(await page.evaluate(() => document.getElementById('skaterCard').textContent), /CrazyGames account/);
  let log = await page.evaluate(() => window.__cg.slice());
  assert.deepEqual(log.slice(0, 2), ['init', 'loadStart']);
  assert.ok(log.includes('loadStop'), 'loading ends at the menu: ' + log);
  assert.ok(!log.includes('start'), 'no gameplay on the menu: ' + log);
  // the skater sheet: no free-typed names on a portal, no Google/email sign-in
  await page.evaluate(() => document.getElementById('skBtn').click());
  const sheet = await page.evaluate(() => ({ nameIn: !!document.getElementById('nameIn'), google: !!document.getElementById('googleGo'), email: !!document.getElementById('emailIn'), text: document.getElementById('skaterBody').textContent }));
  assert.deepEqual({ nameIn: sheet.nameIn, google: sheet.google, email: sheet.email }, { nameIn: false, google: false, email: false });
  assert.match(sheet.text, /CrazyGames account/);
  await page.evaluate(() => document.getElementById('skater').classList.add('hide'));

  // a featured park from its baked data, with every outside server refused
  await page.evaluate(() => { const d = document.querySelector('#spotList .spot[data-id="fdr"]').closest('details'); d.open = true; document.querySelector('#spotList .spot[data-id="fdr"]').click(); });
  await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play', null, { timeout: 60000 });
  await page.waitForFunction(() => window.__cg.includes('start'), null, { timeout: 30000 });
  const lv = await page.evaluate(() => { const k = window.__kickline; return { key: k.level.key, imagery: k.level.geo.imagery, buildings: k.level.geo.buildings.length, roads: k.level.geo.roads.length, spot: k.level.spot.name }; });
  assert.equal(lv.key, 'fdr'); assert.equal(lv.imagery, null, 'no photo without a clean source');
  assert.ok(lv.roads > 0, 'streets from the baked data');
  log = await page.evaluate(() => window.__cg.slice());
  const iStart = log.indexOf('start');
  assert.ok(log.lastIndexOf('loadStart') < iStart && log.lastIndexOf('loadStop') < iStart, 'loading ended before gameplay started: ' + log);
  // the park's frames keep coming (software GL is slow; just that the clock moves)
  const t0 = await page.evaluate(() => window.__kickline.g.time);
  await page.waitForFunction((t) => window.__kickline.g.time > t + 0.2, t0, { timeout: 20000 });
  // invite links come from the portal
  const link = await page.evaluate(async () => (await import('./src/portal.js')).linkFor('fdr'));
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
  // a second leave right away: no second ad (3 minute gap)
  await page.evaluate(() => document.querySelector('#spotList .spot[data-id="fdr"]').click());
  await page.waitForFunction(() => window.__kickline.g.view === 'play', null, { timeout: 60000 });
  await page.evaluate(() => { window.__kickline.g.recap.t0 -= 61000; document.getElementById('tMap').click(); });
  await page.waitForTimeout(400);
  assert.equal((await page.evaluate(() => window.__cg.filter((x) => x === 'ad:midgame').length)), 1);

  const bad = external.filter((u) => FORBIDDEN.test(u));
  assert.deepEqual(bad, [], 'a portal build never asks these');
  assert.deepEqual(errors, []);
  console.log(`ok portal smoke (${desktop ? 'desktop' : 'phone'}): park list, fdr from its bake with no photo, SDK events ${log.length}, cloud save both ways, 1 ad; outside requests refused: ${[...new Set(external.map((u) => new URL(u).host))].join(', ') || 'none'}`);
} finally {
  await browser.close();
  srv.close();
}
