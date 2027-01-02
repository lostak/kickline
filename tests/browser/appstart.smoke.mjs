// The Android app's start and its safety net, in the browser (?app=android with a stand-in for the app's bridge):
// a fresh install starts on High, every kind of graphics crash steps down and stays down, a phone that was on
// Medium is asked once. android/ci/crash-check.sh does the crashes for real on an emulator phone.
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
// one phone: what it has stored, how its last run ended. Returns { page, q(): the quality now }
async function phone(stored = {}, { exit, url = '', hash = '', late = 0, battery } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }), page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  if (late) await page.route('**/src/story/game.js*', async (rt) => { await new Promise((ok) => setTimeout(ok, late)); await rt.continue(); });      // a slow phone reads the story file for seconds
  if (battery) await page.addInitScript((level) => { const b = Object.assign(new EventTarget(), { level, charging: false }); navigator.getBattery = async () => b; }, battery);
  await page.addInitScript(({ stored, exit }) => {
    if (!sessionStorage.getItem('set')) { sessionStorage.setItem('set', '1'); localStorage.setItem('kickline.seen2', '{"v":true}'); for (const [k, v] of Object.entries(stored)) localStorage.setItem('kickline.' + k, JSON.stringify(v)); }
    if (exit !== undefined && !sessionStorage.getItem('told')) window.KicklineApp = { lastExit: () => { sessionStorage.setItem('told', '1'); return exit; }, version: () => 'test', playing() {} };
  }, { stored, exit });
  await page.goto(`${origin}/?app=android${url}${hash}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 });
  const get = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem('kickline.' + k) || 'null'), k);
  return { ctx, page, get, q: async () => (await get('settings')).quality };
}
try {
  const on = (quality) => ({ settings: { quality, appQ: 4 } });
  const checks = [
    async () => { const p = await phone(); assert.equal(await p.q(), 'high', 'fresh install'); assert.equal(await p.page.locator('#highOffer').isVisible(), false); await p.ctx.close(); },
    async () => { const p = await phone(on('high'), { exit: 'native' }); assert.equal(await p.q(), 'medium', 'the driver took the app down'); assert.equal((await p.get('gpuLost')).why, 'driver'); await p.page.reload({ timeout: 180000 }); await p.page.waitForFunction(() => window.__kickline); assert.equal(await p.q(), 'medium', 'once, not again on the next page'); await p.ctx.close(); },
    async () => { const p = await phone({ ...on('high'), drawing: 5 }); assert.equal(await p.q(), 'medium', 'an older phone: the note is still there'); await p.ctx.close(); },
    async () => { const p = await phone({ ...on('high'), drawing: 5 }, { exit: 'other' }); assert.equal(await p.q(), 'high', 'closed by hand'); await p.ctx.close(); },
    async () => { const p = await phone(on('low'), { url: '&q=medium&recovered=1' }); assert.equal(await p.q(), 'low', 'a rebuilt page never moves up'); await p.ctx.close(); },
    async () => {
      const p = await phone({ settings: { quality: 'medium', appQ: 3 } }); assert.equal(await p.q(), 'medium', 'not moved'); const box = p.page.locator('#highOffer');
      assert.equal(await box.isVisible(), true, 'asked'); await box.getByText('Turn on High').click(); assert.equal(await p.q(), 'high'); assert.equal((await p.get('settings')).picked, true); assert.equal(await box.isVisible(), false);
      await p.page.reload({ timeout: 180000 }); await p.page.waitForFunction(() => window.__kickline); assert.equal(await box.isVisible(), false, 'once'); assert.equal(await p.q(), 'high'); await p.ctx.close();
    },
    async () => { const p = await phone({ settings: { quality: 'medium', appQ: 3 }, gpuLost: { at: 1, from: 'high', to: 'medium' } }); assert.equal(await p.q(), 'medium'); assert.equal(await p.page.locator('#highOffer').isVisible(), false, 'a phone that crashed is not asked'); await p.ctx.close(); },
    async () => {      // the page hears about it: reload, same spot, a step down
      const p = await phone(on('high'), { hash: '#mini-ramp' }); await p.page.waitForFunction(() => window.__kickline.g.view === 'play', null, { timeout: 300000 });
      assert.ok(await p.get('drawing'), 'the note is up while it draws'); const S = await p.page.evaluate(() => { const S = window.__kickline.scene; return [S.shadowCache.enabled, S.shadowCache.byDraw, S.post && S.post.main.samples]; }); assert.deepEqual(S, [true, true, 4], 'kept shadows, copied by drawing');
      const nav = p.page.waitForEvent('framenavigated', { timeout: 20000 }); await p.page.evaluate(() => { window.__kickline.scene.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); }); await nav;
      await p.page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play', null, { timeout: 300000 });
      assert.equal(await p.q(), 'medium'); assert.equal(await p.page.evaluate(() => window.__kickline.level.spot.id), 'mini-ramp'); await p.ctx.close();
    },
    // switched on where High had already stepped down: less sharp at once, never sharper (it was 1.5 after 0.8), and back to what it was
    async () => {
      const p = await phone({ ...on('high'), fit: { q: 'high', day: Math.floor(Date.now() / 86400000), rung: { pr: 1, msaa: 4, bloom: true } } }, { hash: '#mini-ramp' }); await p.page.waitForFunction(() => window.__kickline.g.view === 'play', null, { timeout: 300000 });
      const r = await p.page.evaluate(() => { const S = window.__kickline.scene, s = document.getElementById('sSaver'), turn = (on) => { s.checked = on; s.dispatchEvent(new Event('input')); return S.rung.pr; }; const was = S.rung.pr; return { was, on: turn(true), off: turn(false) }; });
      assert.ok(r.on <= r.was * 0.76 || r.on < 0.9, JSON.stringify(r)); assert.ok(r.on <= r.was && r.off >= r.on, JSON.stringify(r)); console.log('saver', JSON.stringify(r)); await p.ctx.close();
    },
    // the battery saver on the menu: the time and the battery a full-screen app hides, one tap on, kept, and off again
    async () => {
      const p = await phone(on('medium'), { battery: 0.64 }), box = p.page.locator('#saver'), b = box.locator('button'); await box.waitFor();
      await p.page.waitForFunction(() => /^\d{1,2}:\d\d.* · Battery 64%$/.test(document.querySelector('#saver small').textContent), null, { timeout: 5000 });
      assert.equal(await b.textContent(), 'Save battery: off'); const at = await b.boundingBox(); assert.ok(at.height >= 40 && at.x >= 0 && at.x + at.width <= 412, JSON.stringify(at));
      if (process.env.SHOTS) await p.page.screenshot({ path: process.env.SHOTS + '/saver-menu.png' });
      await b.tap(); assert.equal(await b.textContent(), 'Save battery: on'); assert.equal((await p.get('settings')).saver, true);
      await p.page.reload({ timeout: 180000 }); await p.page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); assert.equal(await b.textContent(), 'Save battery: on', 'kept');
      assert.equal(await p.page.evaluate(() => document.getElementById('sSaver').checked), true, 'the settings say the same');
      await b.tap(); assert.equal((await p.get('settings')).saver, false); await p.ctx.close();
    },
    // the Circuit and the app's own daily: from the card to a star that is still there after a restart; a stop you haven't reached stays shut
    async () => {
      const p = await phone(on('low')), { page } = p, play = () => page.waitForFunction(() => window.__kickline.g.view === 'play', null, { timeout: 300000 }), text = (s) => page.locator(s).innerText();
      const end = async (score) => { await page.evaluate((n) => { const K = window.__kickline; K.combo.score = n; K.g.daily.t = 0.1; }, score); await page.locator('#result').waitFor({ timeout: 20000 }); };
      assert.match(await text('#dailyCard .meta'), /· 90 s$/); await page.locator('#homeTabs [data-tab=challenges]').tap(); assert.match(await text('#circuitCard .meta'), /^Stop 1 of 42: Harbor Plaza$/);
      await page.locator('#circuitCard [data-stops]').tap(); assert.equal(await page.locator('#stopList [data-stop]').count(), 42); assert.equal(await page.locator('#stopList [data-stop]:disabled').count(), 41);
      const wide = await page.evaluate(() => [...document.querySelectorAll('#stopList h3,#stopList p')].filter((e) => e.scrollWidth > e.clientWidth + 1).length); assert.equal(wide, 0, 'words cut in the list');
      await page.locator('#stopList [data-stop="1"]').tap(); await play(); assert.equal(await page.evaluate(() => location.hash), '#stop-1'); assert.equal(await text('#hMode'), 'Circuit · stop 1');
      await end(4000); assert.equal(await text('#rTitle'), 'Stop 1 · Harbor Plaza'); assert.match(await text('#rBody'), /★☆☆[^]*One more star. Stop 2 is open\./); assert.equal(await page.locator('#rCopy').isVisible(), false);
      await page.locator('#rNext').tap(); await play(); assert.equal(await page.evaluate(() => window.__kickline.level.spot.id), 'mini-ramp'); await page.waitForTimeout(500); await end(0); assert.match(await text('#rBody'), /No stars yet/); assert.equal(await page.locator('#rNext').isVisible(), false);
      await page.locator('#rMap').tap(); assert.match(await text('#circuitCard .meta'), /^Stop 2 of 42: Backyard Mini · 1 of 126 ★$/);
      await page.evaluate(() => { location.hash = '#stop-30'; }); await play(); assert.equal(await text('#hMode'), 'Circuit · stop 2', 'not past the last open stop');
      await page.evaluate(() => { location.hash = ''; }); await page.reload({ timeout: 180000 }); await page.waitForFunction(() => !!window.__kickline, null, { timeout: 300000 }); if (await page.evaluate(() => window.__kickline.g.view) === 'play') await page.locator('#tMap').tap();
      await page.locator('#homeTabs [data-tab=challenges]').tap(); assert.match(await text('#circuitCard .meta'), /1 of 126 ★$/, 'kept');
      await page.locator('#homeTabs [data-tab=play]').tap(); await page.locator('#playDaily').tap(); await play(); assert.match(await text('#hMode'), /^Daily #\d+$/); await end(0); assert.match(await text('#rShare'), /^Kickline Offline Daily #\d+ · /); assert.equal(await page.locator('#rCopy').isVisible(), true); await p.ctx.close();
    },
    // Dec 26 2026, the real app on a busy phone: "Cannot access 'g' before initialization", every 3 seconds until the story was there
    async () => { const p = await phone({}, { late: 4500 }); assert.equal(await p.page.evaluate(() => window.__kickline.g.view), 'globe', 'it opens all the same'); await p.ctx.close(); },
  ];
  for (let i = 0; i < checks.length; i += 3) await Promise.all(checks.slice(i, i + 3).map((f) => f()));
  assert.deepEqual(errors, [], 'no page errors');
  console.log(`app start smoke ok ${checks.length} phones`);
} finally { await browser.close(); srv.close(); }
