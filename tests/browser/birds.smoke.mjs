// The pigeons in the real page, app and phone sized: they turn up once you are in, are drawn with one draw and their shade,
// go up when you come at them, are heard, come down again, and are gone with street life off.
// Run: node tests/browser/birds.smoke.mjs; SHOTS=dir for pictures.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => { const p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); } try { const f = p.endsWith('/') ? p + 'index.html' : p, b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise((ok) => srv.listen(0, ok));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const errs = [], c = await browser.newContext({ viewport: { width: 740, height: 340 }, isMobile: true, hasTouch: true }), p = await c.newPage(); p.setDefaultTimeout(100000); p.on('pageerror', (e) => errs.push(String(e.stack || e))); await c.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await p.addInitScript(() => { localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 3, autoRes: false, coached: true })); });
  await p.goto(`http://localhost:${srv.address().port}/index.html?app=android#harbor-plaza`, { timeout: 180000 });
  await p.waitForFunction(() => window.__kickline && __kickline.g.view === 'play' && __kickline.birds && __kickline.scene.birds && __kickline.scene.birds.ready);
  const now = () => p.evaluate(() => { const B = __kickline.birds, v = __kickline.scene.birds; return { flocks: B.flocks.length, n: B.flocks.reduce((k, F) => k + F.birds.length, 0), air: B.flocks.flatMap((F) => F.birds).filter((b) => b.air).length, ups: B.ups, drawn: v.mesh.count, shade: v.shade.count }; });
  let q = await now(); assert.equal(q.flocks, 1); assert.ok(q.n >= 6 && q.n <= 11);
  // beside them (6 m off, standing): they stay; then right in among them, and up they go
  const go = (d) => p.evaluate((d) => { const s = __kickline.s, F = __kickline.birds.flocks[0]; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = F.x + Math.cos(a) * d, z = F.z + Math.sin(a) * d; if (__kickline.birds.blocked(x, z)) continue; s.pos.x = x; s.pos.z = z; s.pos.y = __kickline.level.world.height(x, z); s.yaw = Math.atan2(F.x - x, F.z - z); s.vel.x = s.vel.z = 0; return; } }, d);
  await p.evaluate(() => { const so = __kickline.sound, was = so.flutter.bind(so); window.__heard = 0; so.flutter = (k) => { window.__heard = Math.max(window.__heard, k); was(k); }; });
  const ups = q.ups; await go(6.4); await p.waitForFunction(() => __kickline.scene.birds.mesh.count > 0); q = await now(); assert.equal(q.drawn, q.n, 'all of the one flock in front of you'); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/birds-0.png' });
  await go(1.5); await p.waitForFunction((n) => __kickline.birds.ups > n, ups); await p.waitForFunction(() => { const b = __kickline.birds.flocks[0].birds; return b.every((o) => o.air && o.y > 1); }); assert.ok(await p.evaluate(() => window.__heard) > 0.8); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/birds-1.png' });
  assert.equal((await now()).drawn <= q.n, true);
  // (nobody looks at them come down again: at a second and more for each picture it took a slow runner over 100 s, Dec 26 2026)
  await p.evaluate(() => { __kickline.scene.render = () => {}; });
  await go(16); await p.waitForFunction(() => { const F = __kickline.birds.flocks[0]; return F && !F.up && F.birds.every((o) => !o.air); });
  await p.evaluate(() => { __kickline.settings.traffic = false; }); await p.waitForFunction(() => !__kickline.birds && !__kickline.scene.birds);
  assert.deepEqual(errs, []); console.log('birds ok', JSON.stringify(q));
} finally { await browser.close(); srv.close(); }
