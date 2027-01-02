// Your own keys in the real game, pressed for real: chosen on the page, they do their trick, the old key does the other thing, every hint names them, a key the
// computer uses is refused, typing is left alone, it is kept after a reload; and a French keyboard is called by its own letters.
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
const origin = `http://127.0.0.1:${srv.address().port}`, T = { timeout: 300000, polling: 50 };
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const shot = process.env.KEYS_SHOT;
try {
  const open = async (w, h, french = false) => {
    const errors = [], ctx = await browser.newContext({ viewport: { width: w, height: h } }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.setDefaultTimeout(300000);
    await page.addInitScript((french) => { Object.defineProperty(navigator, 'keyboard', { value: { getLayoutMap: async () => new Map(french ? [['KeyW', 'z'], ['KeyA', 'q'], ['KeyQ', 'a'], ['KeyZ', 'w'], ['KeyM', ','], ['Semicolon', 'm']] : []) }, configurable: true }); if (localStorage.getItem('kickline.settings')) return; localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false, shadows: false, traffic: false, sound: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); }, french);
    const ready = () => page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s.grounded, null, T); await page.goto(`${origin}/index.html?app=android#harbor-plaza`, { timeout: 180000 }); await ready(); return { page, ctx, errors, ready };
  };
  const mine = async () => {
    const { page, ctx, errors, ready } = await open(1280, 800), cap = (g) => page.textContent(`#krList [data-key=${g}] kbd`), said = () => page.textContent('#krSay'), closed = () => page.evaluate(() => document.querySelectorAll('.modal:not(.hide)').length === 0), shut = () => page.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')));
    const landed = async (key) => { await page.evaluate(() => { window.__took = 0; const h = window.__kickline; const s = h.s; window.__f0 = (s.air && s.air.flips.length) || 0; }); await page.waitForFunction(() => window.__kickline.s.grounded && !window.__kickline.s.bail, null, T); await page.keyboard.down('Space'); await page.waitForFunction(() => window.__kickline.s.charge > 0.5, null, T); await page.keyboard.up('Space'); await page.waitForFunction(() => window.__kickline.s.air, null, T); await page.keyboard.down(key); await page.waitForFunction(() => window.__kickline.s.flip || (window.__kickline.s.air && window.__kickline.s.air.flips.length) || window.__kickline.s.grounded, null, T); await page.keyboard.up(key); return page.evaluate(() => !!(window.__kickline.s.flip || (window.__kickline.s.air && window.__kickline.s.air.flips.length))); };
    assert.equal(await landed('j'), true, 'as they came'); await page.keyboard.press('h'); await page.click('#hKeys'); await page.waitForFunction(() => window.__kickline.keyRoom && window.__kickline.keyRoom.on, null, T); assert.equal(await page.locator('#krList [data-key]').count(), 25); assert.equal(await cap('KeyJ'), 'J');
    // nothing on the page is cut
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#keyRoom button')].filter((b) => b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().height < 40).map((b) => b.textContent)), []);
    await page.click('[data-key=KeyJ]'); assert.match(await said(), /Press the key you want for Flip/); await page.keyboard.press('Shift'); assert.match(await said(), /Your computer uses Shift itself .*Sticky Keys/); await page.keyboard.press('ArrowUp'); assert.match(await said(), /always steer/); assert.equal(await cap('KeyJ'), '…'); await page.keyboard.press('u'); assert.equal(await said(), 'Flip is on U now, and Build on J.'); assert.equal(await cap('KeyJ'), 'U'); assert.equal(await cap('KeyU'), 'J');
    await page.click('[data-key=KeyK]'); await page.keyboard.press(';'); assert.equal(await said(), 'Grab is on ; now.'); await page.click('[data-key=KeyL]'); await page.keyboard.press('Escape'); assert.equal(await cap('KeyL'), 'L'); assert.ok(await page.evaluate(() => window.__kickline.keyRoom.on), 'Esc left the key, not the page');
    // held together, they light up together
    await page.evaluate(() => document.activeElement.blur()); for (const k of ['w', 'a', 'u']) await page.keyboard.down(k); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#krList .down')].map((b) => b.dataset.key)), ['KeyW', 'KeyA', 'KeyJ']); if (shot) await page.screenshot({ path: `${shot}/keys.png` }); for (const k of ['w', 'a', 'u']) await page.keyboard.up(k); assert.equal(await page.locator('#krList .down').count(), 0);
    await page.click('#krDone'); assert.equal(await page.evaluate(() => document.getElementById('help').classList.contains('hide')), false, 'back where it was opened'); const keyList = await page.textContent('#keyList'); assert.match(keyList, /UFlip trick/); assert.match(keyList, /Hold ;|; with a direction|;/); await shut();
    assert.equal(await page.textContent('#tBuild kbd'), 'J'); assert.match(await page.evaluate(() => document.getElementById('moveList').textContent), /KickflipU500/);
    // pressed for real: U flips, J does not (it builds, once you stand on the ground)
    assert.equal(await landed('u'), true, 'U flips'); await page.waitForFunction(() => window.__kickline.s.grounded, null, T); await page.keyboard.press('j'); assert.equal(await page.evaluate(() => document.body.classList.contains('making')), true, 'J builds'); await page.keyboard.press('Escape');
    // a field takes what you type
    await page.evaluate(() => { const i = document.createElement('input'); i.id = 'tq'; i.type = 'text'; document.querySelector('#help .glass').append(i); document.getElementById('help').classList.remove('hide'); i.focus(); }); await page.keyboard.type('juk;'); assert.equal(await page.inputValue('#tq'), 'juk;'); await page.evaluate(() => document.getElementById('tq').remove()); await shut();
    await page.reload(); await ready(); assert.equal(await page.textContent('#tBuild kbd'), 'J', 'kept'); assert.equal(await landed('u'), true, 'after a reload');
    // the other hand, and back as they came
    await page.keyboard.press('h'); await page.click('#hKeys'); await page.waitForFunction(() => window.__kickline.keyRoom && window.__kickline.keyRoom.on, null, T); await page.click('#krMirror'); assert.equal(await cap('KeyW'), 'I'); assert.equal(await cap('KeyJ'), 'A'); await page.click('#krDone'); await shut(); await page.keyboard.down('i'); await page.waitForFunction(() => Math.hypot(window.__kickline.s.vel.x, window.__kickline.s.vel.z) > 2, null, T); await page.keyboard.up('i');
    await page.evaluate(() => document.getElementById('tHelp').click()); await page.click('#hKeys'); await page.click('#krReset'); assert.equal(await cap('KeyW'), 'W'); assert.deepEqual(await page.evaluate(() => window.__kickline.theKeys()), {}); await page.keyboard.press('Escape'); await shut(); assert.equal(await page.textContent('#tBuild kbd'), 'U'); assert.ok(await closed()); assert.deepEqual(errors, []); await ctx.close(); console.log('own keys ok');
  };
  const french = async () => {
    const { page, ctx, errors } = await open(900, 620, true); await page.waitForFunction(() => document.querySelector('#tReplay kbd').textContent === 'W', null, T); assert.equal(await page.textContent('#tMap kbd'), ','); assert.match(await page.evaluate(() => { document.getElementById('tHelp').click(); return document.getElementById('keyList').textContent; }), /Z \/ ↑Push/);
    await page.click('#hKeys'); await page.waitForFunction(() => window.__kickline.keyRoom && window.__kickline.keyRoom.on, null, T); assert.equal(await page.textContent('#krList [data-key=KeyA] kbd'), 'Q'); await page.click('[data-key=KeyK]'); await page.keyboard.press(';'); assert.equal(await page.textContent('#krSay'), 'Grab is on M now.'); if (shot) await page.screenshot({ path: `${shot}/french.png` }); assert.deepEqual(errors, []); await ctx.close(); console.log('french ok');
  };
  await Promise.all([mine(), french()]); console.log('keymap ok');
} finally { await browser.close(); srv.close(); }
