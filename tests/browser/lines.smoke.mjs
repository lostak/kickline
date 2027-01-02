// Guest lines (src/linequeue.js), in the real page with a stand-in for Supabase: a line banked as a guest is still owed
// after the page load a sign-in makes, goes up once under the account, and a lost connection loses nothing.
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

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await page.addInitScript(() => {
    if (location.protocol === 'about:') return;
    localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false }));
    if (!localStorage.getItem('kl-lines')) localStorage.setItem('kl-lines', JSON.stringify({ 'city:harbor-plaza': 5200, 'osm:9': 1800 }));   // skated before lines were owed
    window.__sent = [];
    const q = new Proxy({}, { get: (_, k) => (k === 'then' ? (ok) => Promise.resolve({ data: null, error: null }).then(ok) : () => q) });
    const chan = new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : k === 'presenceState' ? () => ({}) : k === 'send' ? async () => 'ok' : () => chan) });
    const user = localStorage.getItem('test.user');
    window.supabase = { createClient: () => ({
      auth: { getSession: async () => ({ data: { session: user ? { user: { id: user } } : null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
      from: () => q, channel: () => chan, removeChannel: async () => 'ok',
      rpc: async (name, args) => { if (name !== 'submit_score') return { data: null, error: null }; window.__sent.push([args.p_park, args.p_score]); return { data: null, error: window.__offline ? { message: 'TypeError: Failed to fetch' } : null }; },
    }) };
  });
  const boot = async () => { await page.goto('about:blank', { timeout: 180000 }); await page.goto(`${origin}/#city`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play', null, { timeout: 300000 }); };
  const owed = () => page.evaluate(() => JSON.parse(localStorage.getItem('kl-owed') || '[]').map((l) => [l.park, l.value, l.user]));
  const board = async () => { await page.evaluate(() => document.getElementById('tBoard').click()); await page.waitForFunction(() => !/Loading/.test(document.getElementById('boardBody').textContent)); return page.evaluate(() => document.getElementById('boardBody').textContent); };

  await boot();
  await page.waitForFunction(() => localStorage.getItem('kl-owed'));
  assert.deepEqual(await owed(), [['city:harbor-plaza', 5200, null], ['osm:9', 1800, null]]);
  assert.match(await board(), /sign in .* Your best lines at 2 parks go up when you do\./);
  assert.deepEqual(await page.evaluate(() => window.__sent), [], 'nothing is sent for a guest');

  await page.evaluate(() => localStorage.setItem('test.user', 'u1'));   // back from Google, signed in
  await boot();
  await page.evaluate(() => { window.__offline = true; });
  assert.match(await board(), /2 lines still to post/);
  assert.equal((await owed()).length, 2, 'a lost connection keeps them');
  await page.evaluate(() => { window.__offline = false; window.__sent.length = 0; });
  assert.match(await board(), /1 line still to post/);
  assert.doesNotMatch(await board(), /still to post/);
  await board();
  assert.deepEqual((await page.evaluate(() => window.__sent)).sort(), [['city:harbor-plaza', 5200], ['osm:9', 1800]], 'each went up once');
  assert.deepEqual(await owed(), []);
  // two lists: this week's opens first when there is one, the one you tap stays
  await page.evaluate(() => { window.__kickline.closeAll(); window.__kickline.crew.b.parkBoard = async (pk, { week } = {}) => (week ? [{ name: 'Ann', value: 9000, color: '#ff0000' }] : [{ name: 'Old', value: 20000, color: '#00ff00' }, { name: 'Ann', value: 15000, color: '#ff0000' }]); });
  const list = () => page.evaluate(() => [[...document.querySelectorAll('#boardBody li')].map((l) => l.textContent), document.querySelector('#boardBody .seg .on').textContent]);
  let T = await board(); assert.deepEqual(await list(), [['1Ann9,000'], 'This week']); assert.match(T, /9,001 takes first place\. A new week starts (in|within)/);
  await page.evaluate(() => document.querySelector('#boardBody [data-wk="0"]').click()); assert.deepEqual(await list(), [['1Old20,000', '2Ann15,000'], 'All time']);
  T = await board(); assert.deepEqual((await list())[1], 'All time', 'your pick stays'); assert.doesNotMatch(T, /takes first place/);
  if (process.env.SHOTS) { await page.setViewportSize({ width: 412, height: 915 }); await page.click('#boardBody [data-wk="1"]'); await page.screenshot({ path: process.env.SHOTS + '/board.png' }); }
  assert.deepEqual(errors, []);
  console.log('lines smoke: ok');
} finally { await browser.close(); srv.close(); }
