// The page where you make your own deck (src/deckroom.js), in the app on four screens: every button in reach, a photo, words and a sticker put on, pushed, made bigger and
// turned with real fingers, taken back; then worn, seen under the board in the game, kept after a restart, and never sent to anyone.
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`, T = { timeout: 300000, polling: 50 };
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ALL = { phone: [412, 915, 28, 24, 0], small: [320, 640, 24, 48, 0], side: [915, 412, 0, 0, 34], tablet: [1280, 800, 24, 24, 0] }, SIZES = process.env.ONLY ? { [process.env.ONLY]: ALL[process.env.ONLY] } : ALL;
try {
  await Promise.all(Object.entries(SIZES).map(async ([view, [width, height, sat, sab, sal]]) => {
    const errors = [], ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.setDefaultTimeout(300000);
    await page.route('**/*', (rt) => (/^(blob|data):/.test(rt.request().url()) || rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
    await page.addInitScript(() => { if (localStorage.getItem('kickline.seen2')) return; localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, weather: 'clear' })); });
    const start = async () => { await page.waitForFunction(() => window.__kickline && document.querySelector('.hero img'), null, T); await page.evaluate(([t, b, l]) => { const s = document.documentElement.style; s.setProperty('--sat', t + 'px'); s.setProperty('--sab', b + 'px'); s.setProperty('--sal', l + 'px'); }, [sat, sab, sal]); };
    await page.goto(`${origin}/index.html?app=android`, { timeout: 180000 }); await start();
    const fits = async (what) => { for (const b of await page.evaluate(() => [...document.querySelectorAll('#deckRoom button, #deckRoom input:not([type=file])')].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return { n: e.textContent || e.id || e.title, in: !!e.closest('.dk-sw'), l: r.left, t: r.top, r: r.right, b: r.bottom, h: r.height, cut: e.scrollWidth - e.clientWidth }; }))) { assert.ok(b.t >= sat - 1 && b.b <= height - sab + 1 && b.h >= 40, `${view}, ${what}: ${JSON.stringify(b)}`); if (!b.in) assert.ok(b.l >= sal && b.r <= width && b.cut <= 1, `${view}, ${what}: ${JSON.stringify(b)}`); }
      const over = await page.evaluate(() => { const r = (id) => document.getElementById(id).getBoundingClientRect(), a = r('dkStage'), b = r('dkTools'), R = window.__kickline.deckRoom, { k, ox, oy } = R.V, T = 1018 / 280; return { meet: a.right > b.left + 1 && a.bottom > b.top + 1, k, out: R.lay ? ox < 0 || oy < 0 || ox + k * T > a.width + 1 || oy + k > a.height : ox < 0 || oy < 0 || ox + k > a.width || oy + k * T > a.height + 1 }; }); assert.ok(!over.meet && !over.out && over.k > 50, `${view}, ${what}: ${JSON.stringify(over)}`); };
    const d = () => page.evaluate(() => { const R = window.__kickline.deckRoom; return { at: R.at, lay: R.lay, k: R.V.k, items: R.d.items.map((q) => ({ ...q, src: q.src && q.src.length })) }; });
    if (view === 'phone') { await page.evaluate(() => document.getElementById('tLocker').click()); await page.waitForSelector('#gStations [data-st=deck]', T); await page.tap('#gStations [data-st=deck]'); await page.waitForSelector('[data-pick=deck-own]', T); assert.equal(await page.evaluate(() => document.querySelector('[data-pick]').dataset.pick), 'deck-own', 'your own is the first one'); await page.tap('[data-pick=deck-own]'); } else await page.evaluate(() => window.__kickline.openDeckRoom(() => { window.__made = 1; }));
    await page.waitForSelector('#deckRoom:not(.hide)', T); await page.waitForFunction(() => window.__kickline.deckRoom.V, null, T); await fits('first');
    await page.setInputFiles('#dkFile', { name: 'no.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') }); await page.waitForFunction(() => /not a picture/.test(document.getElementById('dkSay').textContent), null, T); assert.equal((await d()).items.length, 0);
    await page.setInputFiles('#dkFile', `${ROOT}data/pics/venice.webp`); await page.waitForSelector('#dkFill', T); await fits('photo'); let q = (await d()).items[0]; assert.ok(Math.abs(q.ar - 1.6) < 0.01 && q.src > 3000 && q.src < 90000, `${view}: ${JSON.stringify(q)}`);
    await page.tap('#dkFill'); q = (await d()).items[0]; assert.ok(q.s / q.ar >= 1 && q.s >= 1018 / 280 && Math.abs(q.r + Math.PI / 2) < 1e-6, `${view}: ${JSON.stringify(q)}`);
    await page.tap('#dkWords'); await page.fill('#dkText', 'SEND IT'); await fits('words'); await page.evaluate(() => document.activeElement.blur()); await page.tap('#dkArt'); await fits('stickers'); await page.tap('[data-art=bolt]'); await fits('sticker'); let now = await d(); assert.deepEqual(now.items.map((o) => o.t || o.a || o.k), ['p', 'SEND IT', 'bolt']); assert.equal(now.at, 2);
    // real fingers: one pushes it, two make it bigger and turn it
    const cdp = await ctx.newCDPSession(page), P = (pts) => pts.map(([x, y], id) => ({ x, y, id })), fingers = async (...steps) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: P(steps[0]) }); for (const s of steps.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: P(s) }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    const where = () => page.evaluate(() => { const R = window.__kickline.deckRoom, r = R.stage.getBoundingClientRect(), q = R.q, { k, ox, oy } = R.V, T = 1018 / 280; return R.lay ? [r.left + ox + (1 - q.y) * T * k, r.top + oy + q.x * k] : [r.left + ox + q.x * k, r.top + oy + q.y * T * k]; });
    const was = now.items[2], k = now.k, lay = now.lay; let [X, Y] = await where(); const go = 60; await fingers([[X, Y]], [[X + (lay ? 20 : 0), Y - (lay ? 0 : 20)]], [[X + (lay ? go : 0), Y - (lay ? 0 : go)]]); q = (await d()).items[2]; assert.ok(Math.abs(was.y - q.y - go / k / (1018 / 280)) < 0.01, `${view}: the piece goes where the finger goes ${was.y} -> ${q.y}`);
    [X, Y] = await where(); await fingers([[X - 15, Y], [X + 15, Y]], [[X - 15, Y - 15], [X + 15, Y + 15]], [[X, Y - 30], [X, Y + 30]]); const big = (await d()).items[2]; assert.ok(Math.abs(big.s / q.s - 2) < 0.1 && Math.abs(big.r - Math.PI / 2) < 0.06, `${view}: twice as far apart and a quarter turn: ${JSON.stringify([q, big])}`);
    await page.tap('#dkUndo'); assert.ok(Math.abs((await d()).items[2].s - q.s) < 1e-6, `${view}: one step back is the whole pinch`); await page.tap('#dkOff'); assert.equal((await d()).items.length, 2); await page.tap('#dkUndo'); assert.equal((await d()).items.length, 3); await page.tap('#dkColor'); await fits('color');
    if (view === 'phone') {
      // the phone's Back is Done here; then it is worn, its picture is on the board, and a restart still has it. Others get a plain deck
      assert.equal(await page.evaluate(() => window.__kickline.stepBack()), 'modal'); await page.waitForFunction(() => window.__kickline.prog.d.look.deck === 'deck-own', null, T); assert.ok(await page.evaluate(() => document.getElementById('deckRoom').classList.contains('hide') && !document.getElementById('locker').classList.contains('hide')), 'back in the Locker');
      const colors = () => page.evaluate(async () => { const K = window.__kickline; let most = 0; for (let i = 0; i < 200; i++) { let map = null; K.scene.figure.parts.board.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.map && m.map.image && m.map.image.height > m.map.image.width * 3) map = m.map.image; }); if (map) { const c = document.createElement('canvas'); c.width = 16; c.height = 58; const g = c.getContext('2d'); g.drawImage(map, 0, 0, 16, 58); const set = new Set(), D = g.getImageData(0, 0, 16, 58).data; for (let j = 0; j < D.length; j += 4) set.add((D[j] >> 4) + ',' + (D[j + 1] >> 4) + ',' + (D[j + 2] >> 4)); most = Math.max(most, set.size); if (set.size > 40) return set.size; } await new Promise((ok) => setTimeout(ok, 100)); } return most; });
      const seen = await colors(); assert.ok(seen > 40, `your photo is under the board: ${seen}`); const ids = await page.evaluate(() => window.__kickline.crew.lookIds()); assert.ok(!JSON.stringify(ids).includes('deck-own') && !JSON.stringify(ids).includes('data:'), JSON.stringify(ids));
      await page.reload(); await start(); assert.equal(await page.evaluate(() => window.__kickline.prog.look().deck.pattern), 'own'); await page.evaluate(() => document.querySelector('[data-city=harbor-plaza]').click()); await page.waitForFunction(() => window.__kickline.scene.figure && window.__kickline.scene.figure.parts.board, null, T); assert.ok(await colors() > 40, 'still there after a restart');
    } else { await page.tap('#dkDone'); await page.waitForFunction(() => window.__made, null, T); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('kickline.owndeck')).items.length), 3); }
    assert.deepEqual(errors, []); console.log('deck page', view, 'board', Math.round(k), 'px wide'); await ctx.close();
  }));
  console.log('deckroom smoke ok');
} finally { await browser.close(); srv.close(); }
