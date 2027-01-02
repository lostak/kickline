// Hop on a rail in the real game and land back on it: Space on a keyboard, the OLLIE button on a phone.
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
const wait = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 300000, polling: 50 });
try {
  for (const phone of [false, true]) {
    const errors = [], ctx = await browser.newContext(phone ? { viewport: { width: 640, height: 320 }, isMobile: true, hasTouch: true } : { viewport: { width: 480, height: 270 } }), page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.stack || e.message));
    await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
    await page.addInitScript(() => localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 3, autoRes: false, coached: true, shadows: false })));
    await page.goto(`${origin}/index.html${phone ? '?app=android' : ''}#skyway-bomb`, { timeout: 180000 });
    await wait(page, () => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.level.spot.id === 'skyway-bomb');
    // set the rider down on the longest metal rail in the place, rolling along it
    const rail = await page.evaluate(() => {
      const k = window.__kickline, s = k.s, far = (r) => Math.hypot(...[0, 1, 2].map((i) => r.pts[1][i] - r.pts[0][i]));
      const at = k.level.spot.start, r = k.world.rails.filter((q) => q.kind === 'rail' && !q.loop && Math.hypot(q.pts[0][0] - at.x, q.pts[0][2] - at.z) < 150).sort((a, b) => far(b) - far(a))[0], [a, b] = r.pts, L = far(r);
      k.combo.reset(); s.grounded = false; s.air = null; s.manual = null; s.bail = 0; s.pos = { x: a[0], y: a[1], z: a[2] };
      s.grind = { rail: r, seg: 0, t: 0.02, sgn: 1, speed: 4, bal: 0, time: 0, kind: 'straight', name: '50-50 Grind', pts: 250 };
      return { id: r.id, L };
    });
    if (phone) { const b = await page.evaluate(() => { const e = [...document.querySelectorAll('button,[data-k]')].find((x) => /^ollie$/i.test(x.textContent.trim()) && x.offsetWidth); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      const cdp = await ctx.newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [b] }); await wait(page, () => window.__kickline.s.prevOllie); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else { await page.keyboard.down('Space'); await wait(page, () => window.__kickline.s.prevOllie); await page.keyboard.up('Space'); }
    await wait(page, () => window.__kickline.combo.tricks.length >= 1 && !window.__kickline.s.prevOllie);
    await wait(page, () => { const s = window.__kickline.s; return s.grind || s.grounded; });
    const S = await page.evaluate(() => { const k = window.__kickline; return { on: k.s.grind && k.s.grind.rail.id, bail: k.s.bail, tricks: k.combo.tricks.map((t) => t.name) }; });
    assert.equal(S.on, rail.id, `back on the same rail: ${JSON.stringify(S)}`); assert.ok(S.bail <= 0);
    assert.deepEqual(errors, [], 'no page errors'); console.log('regrind smoke ok', phone ? 'phone' : 'keyboard', JSON.stringify({ rail, ...S }));
    await ctx.close();
  }
} finally { await browser.close(); srv.close(); }
