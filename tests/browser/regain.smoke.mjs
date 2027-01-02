// The website when a phone's graphics crash (src/regain.js), with the real page: the browser gives them back by itself,
// refuses them for a while, or has none when the page opens; and a phone whose driver is known to crash (Pixel 10).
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
const origin = `http://127.0.0.1:${srv.address().port}`, errors = [], WAIT = { timeout: 300000 };
// a phone at a park; chip: what its graphics call themselves; the page's `noGL` note in localStorage makes the browser refuse 3D
async function phone(browser, { chip = null, hash = '#mini-ramp', settings = null, noGL = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 780 }, hasTouch: true, isMobile: true }), page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await page.addInitScript(({ chip, settings, noGL }) => {
    if (!sessionStorage.getItem('set')) { sessionStorage.setItem('set', '1'); localStorage.setItem('kickline.seen2', '{"v":true}'); if (settings) localStorage.setItem('kickline.settings', JSON.stringify(settings)); if (noGL) localStorage.setItem('noGL', '1'); }
    const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) && localStorage.getItem('noGL') ? null : get.call(this, k, ...a); };
    const P = WebGL2RenderingContext.prototype, ask = P.getParameter, del = P.deleteProgram; if (chip) P.getParameter = function (k) { return k === 0x9246 || k === 0x1F01 ? chip : ask.call(this, k); };
    window.__deleted = 0; P.deleteProgram = function (x) { window.__deleted++; return del.call(this, x); };
  }, { chip, settings, noGL });
  await page.goto(`${origin}/${hash}`, { timeout: 180000 });
  const play = () => page.waitForFunction(() => window.__kickline?.g.view === 'play', null, WAIT);
  return { ctx, page, play, get: (k) => page.evaluate((k) => JSON.parse(localStorage.getItem('kickline.' + k) || 'null'), k), note: () => page.evaluate(() => { const e = document.getElementById('gone'); return e.classList.contains('hide') ? null : e.querySelector('h2').textContent; }) };
}
const PIXEL = 'ANGLE (Imagination Technologies, Vulkan 1.3.277 (PowerVR D-Series DXT-48-1536 MC1 (0x71061212)), Imagination proprietary driver)';
const lose = (p) => p.page.evaluate(() => { window.__kickline.scene.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); });
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ args }), other = await chromium.launch({ args });
try {
  const checks = [
    async () => {      // a Pixel 10: no shader is ever deleted, shadows are copied by drawing, Medium to begin with
      const p = await phone(browser, { chip: PIXEL }); await p.play(); assert.equal((await p.get('settings')).quality, 'medium');
      assert.deepEqual(await p.page.evaluate(() => { const S = window.__kickline.scene; return [S.shadowCache.byDraw, S.settings.steadyGL]; }), [true, true]);
      await p.page.evaluate(() => { const S = window.__kickline.scene, gl = S.renderer.getContext(); gl.deleteProgram(gl.createProgram()); }); assert.equal(await p.page.evaluate(() => window.__deleted), 0, 'nothing reaches the driver');
      await p.page.reload({ timeout: 180000 }); await p.play(); assert.equal((await p.get('settings')).shy, 1); await p.ctx.close();
    },
    async () => { const p = await phone(browser, { chip: PIXEL, settings: { quality: 'high', picked: true, highV: 1 } }); await p.play(); assert.equal((await p.get('settings')).quality, 'high', 'the own choice stays'); await p.ctx.close(); },
    async () => { const p = await phone(browser, { chip: 'ANGLE (Qualcomm, Adreno (TM) 750, OpenGL ES 3.2)' }); await p.play(); const s = await p.get('settings'); assert.equal(s.quality, 'high'); assert.equal(s.steadyGL, undefined, 'other phones: as before'); await p.ctx.close(); },
    async () => {      // refused for a while: a note, the game holds still, then the same place again, a step lower
      const p = await phone(browser); await p.play(); await p.page.evaluate(() => localStorage.setItem('noGL', '1')); await lose(p);
      await p.page.waitForFunction(() => !document.getElementById('gone').classList.contains('hide'), null, WAIT); assert.equal(await p.note(), 'Getting the picture back');
      const lap = () => p.page.evaluate(() => { const K = window.__kickline; return JSON.stringify([K.s && K.s.pos, K.g.view]); }), a = await lap(); await p.page.waitForTimeout(5000); assert.equal(await lap(), a, 'nothing moves behind the note');
      const nav = p.page.waitForEvent('framenavigated', { timeout: 300000 }); await p.page.evaluate(() => localStorage.removeItem('noGL')); await nav; await p.play();
      assert.equal(await p.page.evaluate(() => window.__kickline.level.spot.id), 'mini-ramp'); assert.equal((await p.get('settings')).quality, 'medium'); assert.equal((await p.get('gpuLost')).from, 'high'); assert.equal(await p.note(), null); await p.ctx.close();
    },
    async () => {      // the page opens while the browser refuses: it waits and then starts
      const p = await phone(browser, { noGL: true }); await p.page.waitForFunction(() => !document.getElementById('gone').classList.contains('hide'), null, WAIT); assert.equal(await p.note(), 'Waiting for the graphics');
      await p.page.evaluate(() => localStorage.removeItem('noGL')); await p.play(); assert.equal(await p.note(), null); await p.ctx.close();
    },
    async () => {      // a real crash of the graphics process (a browser of its own). Chrome gives them back, but with every canvas of the page
      // emptied (the floor of Harbor Plaza came back black): the page opens the place anew, a step lower, with its textures drawn again
      const p = await phone(other, { hash: '#harbor-plaza' }); await p.play(); const cdp = await other.newBrowserCDPSession(), nav = p.page.waitForEvent('framenavigated', WAIT); await cdp.send('Browser.crashGpuProcess').catch(() => {});
      await nav; await p.play(); assert.equal((await p.get('settings')).quality, 'medium'); assert.equal(await p.note(), null, 'no note left behind'); assert.equal(await p.page.evaluate(() => window.__kickline.level.spot.id), 'harbor-plaza');
      assert.equal(await p.page.evaluate(() => window.__kickline.scene.renderer.getContext().isContextLost()), false); await p.ctx.close();
    },
  ];
  for (let i = 0; i < checks.length; i += 2) await Promise.all(checks.slice(i, i + 2).map((f) => f()));
  assert.deepEqual(errors, [], 'no page errors');
  console.log(`regain smoke ok ${checks.length} phones`);
} finally { await browser.close(); await other.close(); srv.close(); }
