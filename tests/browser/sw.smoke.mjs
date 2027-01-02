// Service worker smoke (load speed, Dec 18 2026): the real sw.js in headless Chromium. After one
// visit the game boots with the server DOWN (every game file from Cache Storage), and a changed file
// on the server is picked up by the update check and announced to the page.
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
const state = { down: false, hits: [], patch: null };
const srv = createServer(async (q, r) => {
  const path = decodeURIComponent(q.url.split('?')[0]);
  state.hits.push(path);
  if (state.down) { r.writeHead(503); return r.end(); }
  let p = normalize(join(ROOT, path));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try {
    let b = await readFile(p);
    if (state.patch && p.endsWith(state.patch.file)) b = Buffer.concat([b, Buffer.from(state.patch.add)]);
    r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream', 'cache-control': 'max-age=600' });
    r.end(b);
  } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
  await ctx.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await ctx.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })); localStorage.setItem('kickline.sw', '1'); });
  const page = await ctx.newPage(); page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.goto(`${origin}/#city`, { timeout: 180000 });
  await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play', null, { timeout: 300000 });
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 300000 });
  await page.evaluate(() => Promise.all([import('/src/breath.js'), import('/src/parkpaint.js')]).then(() => 1));      // (it comes when the clock makes the air cold, perhaps only after the reload)
  // (what comes a little after you are in, boats and gulls, has come: a file still on its way is on no list)
  await page.waitForFunction(() => { const n = performance.getEntriesByType('resource').filter((e) => /\/src\//.test(e.name)).length, w = window.__came || (window.__came = [n, performance.now()]); if (w[0] !== n) window.__came = [n, performance.now()]; return n > 40 && !window.__kickline.scene.boatsDue && performance.now() - window.__came[1] > 4000; }, null, { timeout: 300000, polling: 250 });
  // the first check learns every file the page used and keeps them
  // (the game asks for a check of its own a few seconds into play, and its answer, 'skipped, checked just
  // now', can come in ahead of ours: a forced check never skips, so that one isn't the answer to wait for)
  const ask = (force) => page.evaluate((force) => new Promise((ok) => {
    navigator.serviceWorker.addEventListener('message', function f(e) { if (e.data.type === 'checked' && !(force && e.data.skipped)) { navigator.serviceWorker.removeEventListener('message', f); ok(e.data); } });
    const urls = [location.href.split('#')[0], ...performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.startsWith(location.origin))];
    navigator.serviceWorker.controller.postMessage({ type: 'check', urls, force });
  }), force);
  // (on a slow machine the game's own check may have stored them already, so look in the cache itself)
  // (twice: the first can join a check the game had already begun, with a shorter list of files)
  await ask(true);
  const first = await ask(true);
  assert.ok(!first.failed, `every file came back: ${JSON.stringify(first.why)}`);
  const { cached, missing } = await page.evaluate(async () => {
    const keys = (await (await caches.open('kickline-app-v1')).keys()).map((r) => r.url), have = new Set(keys);
    return { cached: keys.length, missing: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.startsWith(location.origin) && /\/src\/.*\.js$/.test(u) && !have.has(u)) };
  });
  assert.ok(cached > 40, `snapshot holds the game (${cached} files)`);
  assert.deepEqual(missing, [], 'every module the page used is kept');
  // repeat visit with the server down: the game still boots into Kickline City
  state.down = true; state.hits.length = 0;
  await page.reload({ timeout: 180000 });
  await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play', null, { timeout: 300000 });
  const asked = state.hits.filter((p) => !/\/sw\.js$|\/src\/swcore\.js$/.test(p));
  assert.deepEqual(asked, [], `no game file needed the server: ${asked.join(' ')}`);
  // a deploy changes a module: the check finds it, swaps it in, and tells the page
  state.down = false;
  state.patch = { file: 'src/tutorial.js', add: '\n// deploy 2\n' };
  await page.evaluate(() => { window.__updated = null; navigator.serviceWorker.addEventListener('message', (e) => { if (e.data.type === 'updated') window.__updated = e.data.changed; }); });
  // (a check where any file didn't come back keeps the old snapshot whole, by design; the next check
  // gets the update. CI's busy runner once had one fetch fail: allow that one retry, and say which)
  let second = await ask(true);
  if (second.failed) { console.log('sw check kept the old snapshot, retrying:', JSON.stringify(second.why)); second = await ask(true); }
  assert.deepEqual(second.changed.map((u) => u.replace(origin, '')), ['/src/tutorial.js'], JSON.stringify(second));
  await page.waitForFunction(() => window.__updated, null, { timeout: 5000 });
  const body = await page.evaluate(async () => (await (await caches.open('kickline-app-v1')).match(location.origin + '/src/tutorial.js')).text());
  assert.ok(body.endsWith('// deploy 2\n'), 'the new version is what the next visit gets');
  assert.deepEqual(errors, [], 'no page errors');
  // a saved version that breaks while starting (Dec 26 2026): its page never asks for anything, so the worker
  // renews it by itself, and the open after that is the repaired game
  const ctx2 = await browser.newContext({ viewport: { width: 640, height: 360 } });
  await ctx2.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await ctx2.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })); localStorage.setItem('kickline.sw', '1'); });
  const p2 = await ctx2.newPage(); p2.setDefaultTimeout(120000);
  state.patch = { file: 'src/main.js', add: '\nthis is not javascript\n' };
  await p2.goto(`${origin}/#city`, { timeout: 180000 });
  await p2.evaluate(() => navigator.serviceWorker.register('sw.js', { type: 'module', updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready));
  await p2.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 300000 });
  await p2.reload({ timeout: 180000 });                                  // now the broken version is the saved one
  assert.equal(await p2.evaluate(() => !!window.__kickline), false, 'the saved version does not start');
  state.patch = null;                                 // the repair goes live
  const savedMain = () => p2.evaluate(async () => (await (await caches.open('kickline-app-v1')).match(location.origin + '/src/main.js')).text());
  assert.match(await savedMain(), /this is not javascript/, 'the broken version is the saved one');
  const until = Date.now() + 90e3;
  while (/this is not javascript/.test(await savedMain())) { assert.ok(Date.now() < until, 'the worker renewed the saved version by itself'); await p2.waitForTimeout(1000); }
  await p2.reload({ timeout: 180000 });
  await p2.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play', null, { timeout: 300000 });
  console.log('sw smoke ok', JSON.stringify({ files: cached, offlineBoot: true, healed: true, update: second.changed.length }));
} finally {
  await browser.close();
  srv.close();
}
