// The skating round in the real game, on the keys: a kickflip down the plaza's five stairs is counted, named, paid and
// ticked off in the trick list; then a handplant on the quarter pipe.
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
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
const wait = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 60000, polling: 50 });
try {
  const errors = [], page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await page.addInitScript(() => localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 3, autoRes: false, coached: true, shadows: false, traffic: false })));
  await page.goto(`${origin}/index.html?app=android#harbor-plaza`);
  await wait(page, () => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.level.spot.id === 'harbor-plaza');
  // the keys are pressed from inside the page, by where the rider is: this machine draws a few frames a second
  await page.evaluate(() => {
    const K = window.__kickline; window.key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code === 'Space' ? ' ' : code.slice(-1).toLowerCase(), bubbles: true }));
    window.put = (x, z, yaw, v) => { const s = K.s; K.combo.reset(); Object.assign(s, { grounded: true, air: null, grind: null, manual: null, lip: null, bail: 0, flip: null, yaw, pos: { x, y: K.world.height(x, z), z }, vel: { x: Math.sin(yaw) * v, y: 0, z: Math.cos(yaw) * v } }); };
    window.drive = (f) => { const go = () => { if (f(K.s) !== true) requestAnimationFrame(go); }; go(); };
  });
  await page.evaluate(() => { put(14, -12, Math.PI / 2, 8); key('Space', true); let up = false, flip = false; drive((s) => { if (!up && s.pos.x > 18.6) { key('Space', false); up = true; } if (up && !flip && s.air) { key('KeyJ', true); key('KeyJ', false); flip = true; return true; } }); });
  await wait(page, () => window.__kickline.combo.tricks.length >= 2 || window.__kickline.s.bail > 0);
  const A = await page.evaluate(() => { const k = window.__kickline; return { tricks: k.combo.tricks.map((t) => [t.name, t.points]), bail: k.s.bail, book: Object.keys(k.prog.d.book), stairs: k.prog.stat('bestStairs'), toast: document.getElementById('toast').textContent }; });
  assert.ok(A.bail <= 0 && A.tricks.some(([n]) => /Kickflip/.test(n)) && A.tricks.some(([n, p]) => n === 'Down 5 stairs' && p === 480), JSON.stringify(A)); assert.ok(A.book.includes('Kickflip')); assert.equal(A.stairs, 5); assert.match(A.toast, /New trick: Kickflip/);
  const list = await page.evaluate(() => { const m = document.getElementById('moves'); m.classList.remove('hide'); const r = { count: document.getElementById('moveCount').textContent, got: [...document.querySelectorAll('#moveList tr.got td:first-child')].map((e) => e.textContent) }; return r; });
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/book.png` });
  assert.match(list.count, /^\d+ of 69 landed$/); assert.ok(list.got.includes('Kickflip') && !list.got.includes('Heelflip'), JSON.stringify(list)); await page.evaluate(() => document.getElementById('moves').classList.add('hide'));
  await page.evaluate(() => { put(10, 2, Math.PI / 2, 11.5); let on = false; drive((s) => { if (!on && s.air && s.air.vert && s.vel.y < 2.5) { key('KeyW', true); key('KeyA', true); key('KeyI', true); on = true; } return on; }); });
  await wait(page, () => window.__kickline.s.lip && window.__kickline.s.lip.t > 0.7); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/plant.png` });
  const B = await page.evaluate(() => { const k = window.__kickline, p = k.scene.skater.parts, V = k.scene.camera.position.clone(), y = (o) => o.getWorldPosition(V).y; const r = { lip: k.s.lip && k.s.lip.name, over: y(p.board) - y(p.legs[0].hip) }; for (const c of ['KeyI', 'KeyW', 'KeyA']) key(c, false); return r; });
  assert.equal(B.lip, 'Invert'); assert.ok(B.over > 0.05, `feet over your head: ${B.over}`); await wait(page, () => window.__kickline.combo.tricks.some((t) => t.name === 'Invert') || window.__kickline.combo.score > 0);
  await wait(page, () => window.__kickline.s.grounded); assert.ok((await page.evaluate(() => window.__kickline.s.bail)) <= 0, 'and rides away');
  assert.deepEqual(errors, [], 'no page errors'); console.log('tricks smoke ok', JSON.stringify({ ...A, ...list, ...B }));
} finally { await browser.close(); srv.close(); }
