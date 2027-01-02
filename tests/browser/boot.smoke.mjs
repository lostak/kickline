// Browser smoke test: boots the real game (index.html + src/main.js) in headless Chromium, fully offline,
// drops into Kickline City and lands an ollie with the keyboard. Fails on any page error.
// Run: npm run test:browser   (needs `playwright` + its Chromium; CI installs them, npm test does not)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  const mlReqs = []; page.on('request', (r) => { if (r.url().includes('maplibre-gl.js')) mlReqs.push(r.url()); });
  // offline: only the local server answers; map tiles, Supabase etc. are refused (the city needs none of them)
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  // fixed clock (same daily for every run) and a seeded Math.random
  // (Date only: rAF / performance.now keep real time so frames still run)
  await page.addInitScript(() => {
    // software GL is slow: low quality keeps the frame rate up (settings are read from localStorage on boot)
    localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false }));
    const T = Date.UTC(2026, 11, 18, 12), RealDate = Date;
    globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } };
    let a = 12345;
    Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  });
  await page.goto(`${origin}/#city`, { timeout: 180000 });
  await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play', null, { timeout: 300000 });
  const st = await page.evaluate(() => { const k = window.__kickline; return { spot: k.level.spot.id, spots: k.world.spots.length, score: k.combo.score, grounded: k.s.grounded }; });
  assert.deepEqual(st, { spot: 'harbor-plaza', spots: 11, score: 0, grounded: true });
  // frames are running: the clock inside the game advances
  const t0 = await page.evaluate(() => window.__kickline.g.time);
  await page.waitForFunction((t) => window.__kickline.g.time > t + 0.3, t0, { timeout: 10000 });
  // stand still, then hold Space (crouch) and release: an ollie, scored exactly 100 points on landing
  await page.evaluate(() => { const k = window.__kickline; k.s.vel = { x: 0, y: 0, z: 0 }; });
  await page.keyboard.down('Space');
  await page.waitForTimeout(350);
  await page.keyboard.up('Space');
  await page.waitForFunction(() => (window.__kickline.combo.score > 0 || window.__kickline.combo.tricks.length > 0) && window.__kickline.s.grounded, null, { timeout: 300000 }).catch(async (e) => {
    const dbg = await page.evaluate(() => { const k = window.__kickline; return { t: k.g.time, view: k.g.view, tricks: k.combo.tricks, s: { pos: k.s.pos, grounded: k.s.grounded, bail: k.s.bail, charge: k.s.charge }, modal: [...document.querySelectorAll('.modal:not(.hide), dialog[open]')].map((m) => m.id) }; });
    throw new Error(`no ollie scored: ${JSON.stringify(dbg)} ${errors.join(' | ')}`, { cause: e });
  });
  const end = await page.evaluate(() => { const k = window.__kickline; const t = k.combo.score ? k.combo.bestCombo : k.combo.tricks[0]; return { trick: t.label || t.name, points: t.value || t.points, bail: k.s.bail }; });
  assert.deepEqual(end, { trick: 'Ollie', points: 100, bail: 0 });
  // standard shortcuts (Dec 18 2026): Ctrl+C copies instead of cycling the camera, C still cycles it,
  // F5 refreshes in place (no reload: the session survives), typing in a field fires no game key
  await page.evaluate(() => { window.__noReload = 1; });
  const cam0 = await page.evaluate(() => window.__kickline.g.camMode);
  // the slide has a key that is nobody else's (Shift five times opens Sticky Keys on Windows); Shift still does it too
  for (const key of ['KeyF', 'ShiftLeft']) {
    await page.keyboard.down(key); await page.waitForFunction(() => window.__kickline.s.prevSlide === true, null, { timeout: 60000 });
    await page.keyboard.up(key); await page.waitForFunction(() => window.__kickline.s.prevSlide === false, null, { timeout: 60000 });
  }
  await page.keyboard.press('Control+KeyC');
  assert.equal(await page.evaluate(() => window.__kickline.g.camMode), cam0, 'Ctrl+C leaves the camera alone');
  await page.keyboard.press('KeyC');
  assert.equal(await page.evaluate(() => window.__kickline.g.camMode), (cam0 + 1) % 4, 'C cycles the camera');
  await page.keyboard.press('F5');
  await page.keyboard.press('Control+KeyR');
  await page.waitForTimeout(300);
  assert.deepEqual(await page.evaluate(() => [window.__noReload, window.__kickline.g.view]), [1, 'play'], 'F5 / Ctrl+R keep the session');
  await page.evaluate(() => { const i = document.createElement('input'); i.id = '__t'; document.body.append(i); i.focus(); });
  await page.keyboard.type('mcr');
  assert.deepEqual(await page.evaluate(() => [document.getElementById('__t').value, window.__kickline.g.view, window.__kickline.g.camMode]), ['mcr', 'play', (cam0 + 1) % 4], 'typing reaches the field, not the game');
  await page.keyboard.press('Control+KeyA');
  await page.keyboard.press('Control+KeyX');
  assert.equal(await page.evaluate(() => document.getElementById('__t').value), '', 'Ctrl+A, Ctrl+X cut the text');
  await page.keyboard.press('Control+KeyZ');
  assert.equal(await page.evaluate(() => document.getElementById('__t').value), 'mcr', 'Ctrl+Z undoes it');
  await page.evaluate(() => document.getElementById('__t').blur());
  // leaving a park after a session: the recap card says where you stand on its board
  await page.evaluate(() => {
    const k = window.__kickline;
    k.g.recap.t0 = performance.now() - 120000;
    k.crew.b.parkBoard = async () => [{ name: 'Al', value: 12000 }, { name: 'Bo', value: 8000 }, { name: 'You', value: 7500, you: true }];
  });
  // load speed: a link straight into a park never loads the globe (MapLibre, its tiles, the park
  // index) behind it; going to the globe builds it then
  assert.equal(await page.evaluate(() => typeof window.maplibregl), 'undefined', 'no MapLibre while skating from a link');
  assert.equal(mlReqs.length, 0, 'MapLibre not even downloaded');
  assert.equal(await page.evaluate(() => window.__kickline.globe.ok), false);
  await page.keyboard.press('KeyM');
  await page.waitForFunction(() => window.__kickline.globe.ok === true, null, { timeout: 20000 });
  assert.equal(mlReqs.length, 1, 'MapLibre loaded once, on the way to the globe');
  await page.waitForFunction(() => /park board/.test(document.getElementById('recapCard').textContent), null, { timeout: 10000 });
  const rc = await page.evaluate(() => document.getElementById('recapCard').textContent);
  assert.match(rc, /^Last session 2:0\d at .+ · 3rd of 3 on the park board · 501 to pass Bo$/, rc);
  // opening the site itself (no link): the globe is built straight away, MapLibre preloaded in the head
  const p2 = await browser.newPage({ viewport: { width: 640, height: 360 } });
  p2.on('pageerror', (e) => errors.push(e.stack || e.message));
  const ml2 = []; p2.on('request', (r) => { if (r.url().includes('maplibre-gl.js')) ml2.push(r.url()); });
  await p2.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await p2.goto(`${origin}/`, { timeout: 180000 });
  await p2.waitForFunction(() => window.__kickline && window.__kickline.globe.ok === true, null, { timeout: 300000 });
  assert.equal(await p2.evaluate(() => window.__kickline.g.view), 'globe');
  assert.equal(ml2.length, 1, `MapLibre fetched once (preload reused): ${ml2.length}`);
  await p2.close();
  assert.deepEqual(errors, [], 'no page errors');
  console.log('browser smoke ok', JSON.stringify({ ...st, ...end }));
} finally {
  await browser.close();
  srv.close();
}
