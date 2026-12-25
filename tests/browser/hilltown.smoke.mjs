// Fogline Heights in the real page: picked from the app's menu with no network at all, ridden down, left for a city park and
// come back to; on the web by its link, on Low, with the map, the share link and the light all working there.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [], asked = [];
async function open(query, hash, stored, size) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: size.width < 600, isMobile: size.width < 600 }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error' && /Kickline: could not|WebGLProgram|shader/i.test(m.text())) errors.push(m.text().slice(0, 600)); });
  await page.route('**/*', (rt) => { const u = rt.request().url(); if (u.startsWith(origin) || u.startsWith('blob:') || u.startsWith('data:')) return rt.continue(); asked.push([query, u]); return rt.abort(); });
  await page.addInitScript((stored) => { localStorage.setItem('kickline.seen2', '{"v":true}'); for (const [k, v] of Object.entries(stored)) localStorage.setItem('kickline.' + k, JSON.stringify(v)); }, stored);
  await page.goto(`${origin}/${query}${hash}`); await page.waitForFunction(() => window.__kickline, null, { timeout: 40000 }); return { ctx, page };
}
const inTown = (page) => page.waitForFunction(() => { const k = window.__kickline; return k.g.view === 'play' && k.level && k.level.made === 'fogline'; }, null, { timeout: 110000 });
try {
  {
    const { ctx, page } = await open('?app=android', '', { settings: { quality: 'medium', appQ: 4, autoRes: false, cityMood: 'golden' } }, { width: 412, height: 915 });
    const first = page.locator('#specialList .sec', { hasText: 'Fun maps' }).locator('xpath=following-sibling::*[1]'); assert.match(await first.textContent(), /Fogline Heights.*Hill town/); await first.click();
    await inTown(page);
    const a = await page.evaluate(() => { const k = window.__kickline, S = k.scene; return { b: k.level.geo.buildings.length, view: !!S.view, mood: S.mood, real: S.realPlace, named: ['bridge', 'steps', 'sails', 'lighthouse', 'fogbank'].map((n) => !!S.L.getObjectByName(n)), hud: document.getElementById('hSpot').textContent, kind: document.getElementById('hMode').textContent, y: k.s.pos.y, z: k.s.pos.z, hash: location.hash }; });
    assert.ok(a.b > 450 && a.view && a.named.every(Boolean), JSON.stringify(a)); assert.equal(a.mood, 'golden'); assert.equal(a.real, null); assert.equal(a.hud, 'Fogline Heights'); assert.equal(a.kind, 'Hill town'); assert.equal(a.hash, '#fogline');
    // down the first block with the push button held
    await page.evaluate(() => { const k = window.__kickline; k.s.vel.z = 12; k.s.pos.z = -224; }); await page.waitForFunction((y) => window.__kickline.s.pos.y < y - 5, a.y, { timeout: 60000 });
    await page.evaluate(() => { location.hash = '#mini-ramp'; }); await page.waitForFunction(() => { const k = window.__kickline; return k.level && k.level.key === 'city' && k.g.view === 'play' && !k.scene.view; }, null, { timeout: 40000 });
    await page.evaluate(() => { location.hash = '#fogline'; }); await inTown(page);
    assert.deepEqual(asked.filter(([q, u]) => q.includes('android') && !u.startsWith('https://fonts.googleapis.com/')), [], 'the app asked the network for something'); await ctx.close();
  }
  {
    const { ctx, page } = await open('', '#fogline', { settings: { quality: 'low', autoRes: false, cityMood: 'night' } }, { width: 1280, height: 720 }); await inTown(page);
    const b = await page.evaluate(() => { const k = window.__kickline, S = k.scene; return { far: k.level.geo.surround.R, mood: S.mood, lamps: S.lampBase, name: k.level.spot.name }; }); assert.equal(b.far, 800); assert.equal(b.mood, 'night'); assert.equal(b.lamps, 1); assert.equal(b.name, 'Fogline Heights');
    await page.keyboard.press('KeyX'); await page.waitForFunction(() => !document.getElementById('area').classList.contains('hide') && document.getElementById('areaTitle').textContent === 'Fogline Heights', null, { timeout: 20000 });
    await page.evaluate(() => window.__kickline.closeAll()); await page.waitForTimeout(200); await ctx.close();
  }
  assert.deepEqual(errors, []); console.log('hilltown smoke ok');
} finally { await browser.close(); srv.close(); }
