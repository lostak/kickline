// Kickline Radio (src/radio) in the real page, as the app runs it and with no network: off until it is turned on in Settings,
// then heard, on the air by the clock, dull in a menu and open while you ride, quiet again when it is off, and remembered.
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
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=user-gesture-required'] });
const errors = [];
async function open(query, hash, stored, size) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: size.width < 600, isMobile: size.width < 600 }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error' && /Kickline: could not|WebGLProgram|shader/i.test(m.text())) errors.push(m.text().slice(0, 600)); });
  await page.route('**/*', (rt) => { const u = rt.request().url(); if (u.startsWith(origin) || u.startsWith('blob:') || u.startsWith('data:')) return rt.continue(); return rt.abort(); });
  await page.addInitScript((stored) => { localStorage.setItem('kickline.seen2', '{"v":true}'); for (const [k, v] of Object.entries(stored)) localStorage.setItem('kickline.' + k, JSON.stringify(v)); }, stored);
  await page.goto(`${origin}/${query}${hash}`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); return { ctx, page };
}
try {
  const { ctx, page } = await open('?app=android', '', { settings: { quality: 'low', appQ: 4, autoRes: false } }, { width: 412, height: 915 });
  await page.evaluate(() => { location.hash = '#mini-ramp'; }); await page.waitForFunction(() => { const k = window.__kickline; return k.g.view === 'play' && k.s && document.getElementById('loading').classList.contains('hide'); }, null, { timeout: 300000 });
  await page.locator('canvas').first().click({ position: { x: 200, y: 300 }, force: true }); await page.evaluate(() => __kickline.closeAll());
  assert.deepEqual(await page.evaluate(() => [__kickline.radio, __kickline.settings.radio || '', performance.getEntriesByType('resource').some((r) => r.name.includes('/radio/'))]), [null, '', false], 'nothing of it until it is wanted');
  await page.evaluate(() => document.getElementById('mSet').click()); const sel = page.locator('#sRadio'); await sel.scrollIntoViewIfNeeded(); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#sRadio option')].map((o) => o.textContent)), ['Off', 'Curb Service', 'Garage Door', 'Night Bus', 'Concrete Jungle']); assert.equal(await page.locator('#sRadioVol').isVisible(), false);
  await sel.selectOption('nightbus'); await page.waitForFunction(() => { const r = __kickline.radio; return r && r.queue.length >= 2 && r.ctx.state === 'running' && r.ctx.currentTime > r.zero.ctx + 1; }, null, { timeout: 300000 });
  const loud = () => page.evaluate(async () => { const r = __kickline.radio; if (!window.__ear) { window.__ear = r.ctx.createAnalyser(); __ear.fftSize = 8192; r.gain.connect(__ear); } let e = 0, hi = 0, all = 0; const b = new Float32Array(8192), q = new Float32Array(4096); for (let k = 0; k < 8; k++) { await new Promise((ok) => setTimeout(ok, 180)); __ear.getFloatTimeDomainData(b); for (const v of b) e += v * v; __ear.getFloatFrequencyData(q); q.forEach((v, i) => { const p = 10 ** (v / 10); all += p; if ((i * r.ctx.sampleRate) / 8192 > 2500) hi += p; }); } return { rms: Math.sqrt(e / 8 / 8192), hi: hi / all, cut: r.was.cut }; });
  // (the song may change just as we look: then the line has to follow)
  const menu = await loud(), told = () => page.evaluate(async () => { const M = await import('./src/radio/compose.js'); return [document.getElementById('onAir').textContent, M.onAir('nightbus', Date.now() / 1000).title]; }); let [line, due] = await told(); for (let i = 0; i < 20 && !line.includes(due); i++) { await page.waitForTimeout(500); [line, due] = await told(); }
  assert.ok(menu.rms > 0.01, `to be heard: ${JSON.stringify(menu)}`); assert.equal(menu.cut, 900, 'dull in a menu'); assert.ok(line.includes(due) && /^On the air: /.test(line), `${line} / ${due}`); assert.equal(await page.locator('#sRadioVol').isVisible(), true);
  const box = await page.evaluate(() => ['sRadio', 'sRadioVol', 'onAir'].map((id) => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left >= 0, r.right <= innerWidth, r.width > 60]; }).flat().every(Boolean)); assert.ok(box, 'all of it on the phone\'s screen');
  // riding: open; where it is in the song goes by the clock
  await page.evaluate(() => __kickline.closeAll()); await page.waitForFunction(() => __kickline.radio.was.cut === 15000, null, { timeout: 300000 }); const ride = await loud(); assert.ok(ride.rms > 0.01, JSON.stringify(ride));
  const off = await page.evaluate(() => { const r = __kickline.radio; return Math.abs(Date.now() / 1000 - r.zero.wall - (r.ctx.currentTime - r.zero.ctx)); }); assert.ok(off < 0.6, `by the clock: ${off}`);
  await page.evaluate(() => { const r = __kickline.radio; window.__tags = r.tag; r.zero.wall -= 30; }); await page.waitForFunction(() => __kickline.radio.tag > window.__tags && __kickline.radio.queue.length, null, { timeout: 300000 });      // (half a minute asleep: it goes on where the song is by then)
  // off again, and nothing more comes; the next visit knows the station
  await page.evaluate(() => { const e = document.getElementById('sRadio'); e.value = ''; e.dispatchEvent(new Event('input')); }); await page.waitForTimeout(500); const quiet = await loud(); assert.ok(quiet.rms < 0.001, JSON.stringify(quiet)); assert.equal(await page.evaluate(() => __kickline.radio.on), false);
  await page.evaluate(() => { const e = document.getElementById('sRadio'); e.value = 'curb'; e.dispatchEvent(new Event('input')); }); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('kickline.settings')).radio), 'curb'); await ctx.close();
  assert.deepEqual(errors, [], 'no page errors'); console.log('radio smoke ok', JSON.stringify({ menu, ride, line, off }));
} finally { await browser.close(); srv.close(); }
