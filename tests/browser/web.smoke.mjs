// The website as a release puts it up (scripts/web.mjs): the packed game starts and plays, asks for none of the single modules and for nothing that isn't there,
// and somebody who had the game as single modules gets the whole pack with the next check, so that the start after it needs no server at all.
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { unpacked, webPack } from '../../scripts/web.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const out = mkdtempSync(join(tmpdir(), 'kl-site-')), made = await webPack(out), state = { packed: false, down: false, hits: [], lost: [] };
const srv = createServer(async (q, r) => {
  const path = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html'); state.hits.push(path); if (state.down) { r.writeHead(503); return r.end(); }
  for (const dir of state.packed ? [out, ROOT] : [ROOT]) try { let b = await readFile(join(dir, path)); if (dir === ROOT && path === '/index.html') b = unpacked(String(b)); r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); return r.end(b); } catch {}
  state.lost.push(path); r.writeHead(404); r.end();
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
const visit = async () => {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } }); await ctx.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await ctx.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })); localStorage.setItem('kickline.sw', '1'); });
  const page = await ctx.newPage(); page.setDefaultTimeout(300000); page.on('pageerror', (e) => errors.push(e.stack || e.message)); return page;
};
const plays = async (page) => { await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play', null, { timeout: 300000 }); const at = await page.evaluate(() => window.__kickline.s.pos.x + window.__kickline.s.pos.z); await page.keyboard.down('w'); await page.waitForFunction((a) => Math.abs(window.__kickline.s.pos.x + window.__kickline.s.pos.z - a) > 1, at, { timeout: 300000 }); await page.keyboard.up('w'); };
const own = () => state.hits.filter((f) => /^\/(src|pack)\/.*\.js$/.test(f));
try {
  // one who was here before: single modules, kept by the service worker
  const B = await visit(); await B.goto(`${origin}/#city`, { timeout: 180000 }); await plays(B); await B.waitForFunction(() => navigator.serviceWorker.controller);
  const check = () => B.evaluate(() => new Promise((ok) => { navigator.serviceWorker.addEventListener('message', function f(e) { if (e.data.type === 'checked' && !e.data.skipped) { navigator.serviceWorker.removeEventListener('message', f); ok(e.data); } }); navigator.serviceWorker.controller.postMessage({ type: 'check', force: true, urls: performance.getEntriesByType('resource').map((r) => r.name) }); }));
  const kept = () => B.evaluate(async () => (await (await caches.open('kickline-app-v1')).keys()).map((r) => new URL(r.url).pathname));
  await check(); assert.ok((await kept()).filter((f) => f.startsWith('/src/')).length > 200);
  // the packed site goes up (the old page may ask for some more of its modules during a check: the next one lets go of those)
  state.packed = true; const r = await check(); assert.ok(!r.failed, JSON.stringify(r)); let has = await kept(); for (let i = 0; i < 6 && has.some((f) => f.startsWith('/src/')); i++) { await B.waitForTimeout(1500); await check(); has = await kept(); } assert.deepEqual(has.filter((f) => f.startsWith('/src/')), []); assert.deepEqual(has.filter((f) => f.startsWith('/pack/')).sort(), made.files.map((f) => '/' + f), 'all of the pack');
  state.down = true; state.hits.length = 0; await B.reload({ timeout: 180000 }); await plays(B); assert.ok(await B.evaluate((m) => performance.getEntriesByType('resource').some((e) => e.name.endsWith(m)), made.main), 'it runs the pack, with the server down'); await B.context().close();
  // and somebody new
  state.down = false; state.hits.length = state.lost.length = 0; const A = await visit(); await A.goto(`${origin}/#city`, { timeout: 180000 }); await plays(A);
  const js = [...new Set(own())], start = await A.evaluate(() => performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname).filter((f) => f.endsWith('.js'))); assert.deepEqual(js.filter((f) => !f.startsWith('/pack/') && f !== '/src/swcore.js'), [], 'no single module'); for (const f of made.first) assert.ok(js.includes('/' + f), f); assert.ok(made.first.length < 52 && start.length < made.first.length + 20, `${made.first.length} files of code at the start, ${start.length} by now`); assert.deepEqual(state.lost, [], 'nothing that is not there');
  assert.deepEqual(errors, []); console.log('web smoke ok', JSON.stringify({ files: made.files.length, first: made.first.length, asked: start.length }));
} finally { await browser.close(); srv.close(); rmSync(out, { recursive: true, force: true }); }
