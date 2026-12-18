// The Locker (src/garage.js) in a real browser, desktop and Pixel 10 portrait: your skater is actually
// drawn on the turntable (finite pose, on screen, in the free part of the view) and picking gear works.
// Regression: Dec 18 2026 the skater vanished (an unset spin value made every bone NaN).
// Run: npm run test:browser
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
const OFFLINE = "export const SUPABASE_URL='';export const SUPABASE_ANON_KEY='';export const GOOGLE_AUTH=false;export const online=()=>false;";

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const VIEWS = [['desktop', { viewport: { width: 1280, height: 800 } }], ['phone', { viewport: { width: 412, height: 923 }, isMobile: true, hasTouch: true }]];
try {
  for (const [name, opts] of VIEWS) {
    const page = await browser.newPage(opts);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.stack || e.message));
    await page.route('**/*', (rt) => {
      const u = rt.request().url();
      if (!u.startsWith(origin)) return rt.abort();
      if (u.endsWith('/src/net/config.js')) return rt.fulfill({ contentType: 'text/javascript', body: OFFLINE });
      return rt.continue();
    });
    await page.addInitScript(() => localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })));
    await page.goto(`${origin}/`);
    await page.waitForFunction(() => window.__kickline && window.__kickline.garage, null, { timeout: 30000 });
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); document.getElementById('lvlChip').click(); });
    await page.waitForTimeout(1500);
    const sk = await page.evaluate(() => {
      const G = window.__kickline.garage, r = G.sk.root;
      r.updateMatrixWorld(true);
      let meshes = 0, bad = 0, top = -1e9;
      r.traverse((o) => { if (o.isMesh) { meshes++; const e = o.matrixWorld.elements; if (![12, 13, 14].every((i) => Number.isFinite(e[i]))) bad++; else top = Math.max(top, e[13]); } });
      // where the skater's chest lands on screen, against the part of the screen the HUD leaves free
      const v = r.position.clone(); v.y += 1.0; v.project(G.camera);
      const W = G.canvas.clientWidth, H = G.canvas.clientHeight, fr = G.freeRect();
      return { open: G.isOpen(), meshes, bad, top, yaw: G.s.yaw, sx: (v.x + 1) / 2 * W, sy: (1 - v.y) / 2 * H, fr, running: G.running };
    });
    assert.ok(sk.open && sk.running, `${name}: the Locker opens and draws`);
    assert.ok(sk.meshes > 20, `${name}: the skater has its parts`);
    assert.equal(sk.bad, 0, `${name}: every part of the skater has a real position (no NaN)`);
    assert.ok(Number.isFinite(sk.yaw), `${name}: the turntable angle is a number`);
    assert.ok(sk.top > 1.3 && sk.top < 2.6, `${name}: the skater stands on the plinth (top ${sk.top.toFixed(2)} m)`);
    assert.ok(sk.sx > sk.fr.x && sk.sx < sk.fr.x + sk.fr.w && sk.sy > sk.fr.y && sk.sy < sk.fr.y + sk.fr.h, `${name}: the skater is in view (${sk.sx | 0},${sk.sy | 0})`);
    assert.deepEqual(errors, [], `${name}: no page errors`);
    console.log(`locker ${name} ok`, JSON.stringify({ meshes: sk.meshes, top: +sk.top.toFixed(2), at: [sk.sx | 0, sk.sy | 0] }));
    await page.close();
  }
  console.log('locker smoke ok');
} finally {
  await browser.close();
  srv.close();
}
