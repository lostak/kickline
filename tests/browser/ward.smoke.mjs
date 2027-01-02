// Lantern Ward (src/lanternward.js) in the real page: in the app with no network, at night by itself while the other maps keep
// the light you picked, its lamps and lanterns lighting the ground, its shops named, a train over the street, its own light
// in Settings, and a ride from the shrine down the steps.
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
  await page.goto(`${origin}/${query}${hash}`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); return { ctx, page };
}
const inTown = (page, id) => page.waitForFunction((id) => { const k = window.__kickline; return k && k.g.view === 'play' && k.level && k.level.made === id && document.getElementById('loading').classList.contains('hide'); }, id, { timeout: 300000 });
try {
  const { ctx, page } = await open('?app=android', '', { settings: { quality: 'low', appQ: 4, autoRes: false, cityMood: 'golden' } }, { width: 412, height: 915 });
  await page.locator('#homeTabs [data-tab=parks]').click(); const row = page.locator('#specialList button', { hasText: 'Lantern Ward' }); await row.scrollIntoViewIfNeeded(); await row.click(); await inTown(page, 'lanternward');
  await page.waitForFunction(() => { const S = window.__kickline.scene; return !S.opening && !(S.townSteps && S.townSteps.length) && !S.lampField; }, null, { timeout: 300000 });
  const a = await page.evaluate(async () => {
    const k = window.__kickline, S = k.scene, N = await import('./src/nightlight.js'), R = await import('./src/rain.js'), L = N.lampLight(), f = L.tex.image, px = (x, z) => { const i = Math.round((x + L.box.x) * L.box.y * f.width), j = Math.round((z + L.box.x) * L.box.y * f.height); return [...f.data.slice((j * f.width + i) * 4, (j * f.width + i) * 4 + 3)]; };
    return { mood: S.mood, named: ['torii', 'shrine', 'shrineLight', 'toro', 'bonbori', 'chochin', 'lanternStrings', 'trainCars', 'trainWires'].map((n) => !!S.L.getObjectByName(n)), street: px(-45, -100), dark: px(0, 290), k: N.LAMPS.k.value, wet: R.WET.k.value.x, hud: document.getElementById('hSpot').textContent, kind: document.getElementById('hMode').textContent, y: k.s.pos.y, hash: location.hash, glow: S.L.getObjectByName('chochin').material.color.r, signs: k.level.geo.signs.length };
  });
  assert.equal(a.mood, 'night'); assert.ok(a.named.every(Boolean), JSON.stringify(a.named)); assert.ok(a.street[0] > 110 && a.street[0] > a.street[2] * 1.15, `the street of lanterns: ${a.street}`); assert.ok(a.k > 0.9 && a.wet > 0.7 && a.glow > 1, JSON.stringify(a)); assert.deepEqual([a.hud, a.kind, a.hash], ['Lantern Ward', 'Night town', '#lanternward']); assert.ok(Math.abs(a.y - 15) < 0.2 && a.signs > 40);
  // a train comes over the street within a minute and a bit, whatever the clock says
  const over = await page.evaluate(() => { const S = __kickline.scene, c = S.L.getObjectByName('trainCars'), seen = []; for (let t = 0; t < 180; t += 0.5) { S.trainClock.at = t; S.view.tick(t, S.scene.fog.color); for (let i = 0; i < c.count; i++) if (Math.abs(c.instanceMatrix.array[i * 16 + 12] + 45) < 9) { seen.push(t); break; } } return { n: seen.length, first: seen[0], y: c.instanceMatrix.array[13] }; }); assert.ok(over.n > 10 && over.y > 6 && over.y < 6.6, JSON.stringify(over));
  // Settings: the light of this map, and of this map alone
  const light = () => page.evaluate(() => [document.getElementById('lCity').firstChild.textContent, document.getElementById('sCity').value, __kickline.scene.mood]);
  await page.evaluate(() => document.getElementById('mSet').click()); assert.deepEqual(await light(), ['Lantern Ward light', 'night', 'night']); await page.selectOption('#sCity', 'day'); await page.waitForFunction(() => __kickline.scene.mood === 'day', null, { timeout: 20000 });
  assert.deepEqual(await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kickline.settings')); return [s.cityMood, s.mapLight]; }), ['golden', { lanternward: 'day' }]); await page.waitForFunction(() => __kickline.scene.L.getObjectByName('chochin').material.color.r < 0.8, null, { timeout: 20000 }); await page.selectOption('#sCity', 'night'); await page.evaluate(() => __kickline.closeAll());
  // down the steps
  await page.evaluate(() => { const s = __kickline.s; s.pos.x = -43.6; s.pos.z = -217; s.vel.z = 7; window.__push = setInterval(() => { if (s.pos.y > 6 && s.bail <= 0 && Math.hypot(s.vel.x, s.vel.z) < 2) s.vel.z = 7; }, 300); }); await page.waitForFunction(() => __kickline.s.pos.y < 6, null, { timeout: 300000 }); await page.evaluate(() => clearInterval(window.__push));
  await page.evaluate(() => { location.hash = '#mini-ramp'; }); await page.waitForFunction(() => { const k = window.__kickline; return k.level && k.level.key === 'city' && k.g.view === 'play' && !k.scene.view; }, null, { timeout: 300000 });
  await page.evaluate(() => document.getElementById('mSet').click()); assert.deepEqual(await light(), ['Kickline City light', 'golden', 'golden']); await ctx.close();
  assert.deepEqual(asked.filter(([, u]) => !u.startsWith('https://fonts.googleapis.com/')), [], 'nothing asked of the network'); assert.deepEqual(errors, [], 'no page errors'); console.log('ward smoke ok', JSON.stringify({ over, street: a.street }));
} finally { await browser.close(); srv.close(); }
