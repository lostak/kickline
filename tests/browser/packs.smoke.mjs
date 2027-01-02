// Real parks in the offline app: Venice picked from the app's menu with no network at all: the traced bowls, a painted ground with sand, lawn and
// roofs of their own colors, the sea, the houses and the hills, trees but none on the beach
import { PARKS } from '../../src/packlist.js';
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
const origin = `http://127.0.0.1:${srv.address().port}`, browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [], asked = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.route('**/*', (rt) => { const u = rt.request().url(); if (u.startsWith(origin) || u.startsWith('blob:') || u.startsWith('data:')) return rt.continue(); if (!u.includes('fonts.g')) asked.push(u); return rt.abort(); });
  await page.addInitScript(() => { localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'medium', appQ: 4, autoRes: false, weather: 'clear', realSun: false })); });
  await page.goto(`${origin}/?app=android`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline, null, { timeout: 120000 });
  await page.locator('#homeTabs [data-tab=parks]').tap(); const list = page.locator('#specialList .sec', { hasText: 'Real parks' }).locator('xpath=following-sibling::*[1]'); await list.waitFor(); assert.equal(await list.locator("button").count(), PARKS.length);
  const said = await list.locator('xpath=following-sibling::p[1]').textContent(); assert.match(said, /OpenStreetMap/); assert.match(await list.locator('[data-id=venice]').textContent(), /Venice.*Los Angeles/);
  await list.locator('[data-id=venice]').scrollIntoViewIfNeeded(); await list.locator('[data-id=venice]').click();
  await page.waitForFunction(() => { const k = window.__kickline; return k.g.view === 'play' && k.level.key === 'venice' && k.level.geo.surround && k.scene.L.getObjectByName('hills'); }, null, { timeout: 120000 }).catch(async (e) => { throw new Error('Venice did not open: ' + await page.evaluate(() => document.getElementById('lStep').textContent + ' ' + window.__kickline.g.view) + e.message); });
  const v = await page.evaluate(async () => {
    const k = window.__kickline, G = k.level.geo, I = G.imagery, g = I.canvas.getContext('2d'), at = (x, z) => { const [u, w] = I.uv(x, z); return [...g.getImageData(Math.floor(u * I.canvas.width), Math.floor((1 - w) * I.canvas.height), 1, 1).data].slice(0, 3); };
    const { coversOf } = await import('./src/landpaint.js'), C = coversOf(G.pack.tiles(), G.frame, 250), inP = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].z > z) !== (P[j].z > z) && x < ((P[j].x - P[i].x) * (z - P[i].z)) / (P[j].z - P[i].z) + P[i].x) c = !c; return c; };
    const mean = (kind, not) => { const s = [0, 0, 0]; let n = 0; for (let x = -240; x <= 240; x += 12) for (let z = -240; z <= 240; z += 12) if (C.some((q) => q.kind === kind && inP(x, z, q.rings[0])) && !C.some((q) => not.includes(q.kind) && inP(x, z, q.rings[0])) && !G.buildings.some((b) => inP(x, z, b.pts))) { at(x, z).forEach((c, i) => { s[i] += c; }); n++; } return n ? [...s.map((c) => c / n), n] : null; };
    return { painted: I.painted, sand: mean('sand', ['wood']), lawn: mean('lawn', ['sand', 'wood']), trees: G.trees.length, onSand: G.trees.filter((t) => !t.fixed && !t.sp && C.some((q) => q.kind === 'sand' && inP(t.x, t.z, q.rings[0]))).length, far: !!G.surround.imagery.painted, houses: G.surround.buildings.length, sea: !!G.surround.water, feats: k.level.spot.features.length, name: document.getElementById('hSpot').textContent, pack: G.pack.id, season: document.getElementById('sSeason').hidden };
  });
  console.log(JSON.stringify(v)); assert.ok(v.painted && v.far && v.sea && v.houses > 300 && v.trees > 60 && v.feats > 5 && v.pack === 'venice' && !v.season, 'the place is there'); assert.match(v.name, /Venice/);
  assert.ok(v.sand && v.sand[0] > 180 && v.sand[0] > v.sand[2] + 40, 'sand is the color of sand'); assert.ok(v.lawn && v.lawn[1] > v.lawn[2] + 30 && v.lawn[1] >= v.lawn[0] - 6, 'lawn is green ' + v.lawn); assert.equal(v.onSand, 0, 'no guessed tree on the beach');
  // ridden a little, back to the menu, and the next one
  await page.evaluate(() => { location.hash = '#suvilahti'; }); await page.waitForFunction(() => { const k = window.__kickline; return k.g.view === 'play' && k.level.key === 'suvilahti' && document.getElementById('loading').classList.contains('hide'); }, null, { timeout: 120000 });
  assert.deepEqual(asked, [], 'asked the net for nothing');
  // its weather, with nobody to ask: the day's own out of the records
  const w = await page.evaluate(async () => { const k = window.__kickline, t = performance.now(); k.settings.weather = 'live'; while (!k.sky.live && performance.now() - t < 30000) await new Promise((ok) => setTimeout(ok, 200));
    const { usualAt } = await import('./src/usual.js'); return { live: k.sky.live, want: await usualAt('suvilahti', k.level.lon), by: document.getElementById('attrib').textContent }; });
  assert.ok(w.live && w.live.past, 'no weather'); assert.deepEqual(w.live, w.want); assert.match(w.by, /Weather: NOAA/); assert.ok(asked.length && asked.every((u) => u.startsWith('https://api.open-meteo.com/')), `${asked}`); assert.deepEqual(errors, []); await ctx.close(); console.log('packs ok');
} finally { await browser.close(); srv.close(); }
