// The stick and the buttons where you put them, in the real game on phones: Settings > Arrange opens, everything can be dragged, made bigger and swapped,
// nothing ends up under anything else or off the screen, it is kept after a reload and a turn of the phone, a moved button still does its trick, the stick
// comes to the thumb when asked to, and the phone buzzes as hard as you land.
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
const shot = process.env.PADS_SHOT;
try {
  const go = async (name, w, h) => {
    const errors = [], ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.setDefaultTimeout(300000);
    await page.addInitScript(() => { window.__felt = []; Object.defineProperty(navigator, 'vibrate', { value: (p) => { window.__felt.push(p); return true; }, configurable: true }); if (localStorage.getItem('kickline.settings')) return; localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, coached: true, shadows: false, traffic: false, sound: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '"done"'); });
    const ready = () => page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s.grounded, null, T);
    const notch = () => page.evaluate(() => { const r = document.documentElement.style, side = innerWidth > innerHeight; r.setProperty('--sat', side ? '0px' : '30px'); r.setProperty('--sab', '20px'); r.setProperty('--sal', side ? '34px' : '0px'); dispatchEvent(new Event('resize')); return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); });
    const look = () => page.evaluate(() => {
      const P = ['#stick', ...['ollie', 'flip', 'shove', 'special', 'grab', 'slide', 'walk'].map((k) => `#tbtns [data-k="${k}"]`)], css = getComputedStyle(document.documentElement), v = (n) => parseFloat(css.getPropertyValue(n)) || 0, bad = [], at = {}, tools = [...document.querySelectorAll('#tools > button')].filter((b) => b.offsetParent).map((b) => [b.id, b.getBoundingClientRect()]);
      const R = P.map((q) => [q, document.querySelector(q).getBoundingClientRect()]); const on = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.6 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.6;
      R.forEach(([n, r], i) => { at[n.replace(/.*"(\w+)".*|#/, '$1')] = [r.left, r.top, r.width, r.height].map(Math.round); if (r.left < v('--sal') || r.right > innerWidth - v('--sar') || r.top < v('--sat') || r.bottom > innerHeight - v('--sab')) bad.push(`${n} off the screen`); for (const [m, q] of [...R.slice(i + 1), ...tools]) if (on(r, q)) bad.push(`${n} on ${m}`); const b = document.querySelector(n); if (b.scrollWidth > b.clientWidth + 1 && n !== '#stick') bad.push(`${n} is cut`); }); return { bad, at };
    });
    const arrange = async () => { await page.evaluate(() => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); document.getElementById('settings').classList.remove('hide'); }); await page.evaluate(() => document.getElementById('sPads').click()); await page.waitForFunction(() => window.__kickline.pads && window.__kickline.pads.on, null, T); };
    await page.goto(`${origin}/index.html?app=android#harbor-plaza`, { timeout: 180000 }); await ready(); await notch(); const first = await look(); assert.deepEqual(first.bad, [], `${name}, as it comes`); assert.equal(await page.evaluate(() => window.__kickline.pads), null, 'nothing fetched that nobody asked for');
    // the page to do it on: nothing of it cut, and clear of the pieces
    await arrange(); const box = await page.evaluate(() => { const g = document.querySelector('#padRoom .glass').getBoundingClientRect(), low = Math.min(...[...document.querySelectorAll('#stick, #tbtns button')].map((b) => b.getBoundingClientRect().top)), bad = []; for (const b of document.querySelectorAll('#padRoom button, #padRoom label')) { const r = b.getBoundingClientRect(); if (r.left < g.left || r.right > g.right + 0.5 || r.bottom > g.bottom + 0.5 || b.scrollWidth > b.clientWidth + 1) bad.push(b.id || b.textContent); if (b.tagName === 'BUTTON' && r.height < 44) bad.push(`${b.id} ${r.height}`); } return { bad, top: g.top, bottom: g.bottom, low, paused: document.body.classList.contains('arranging') }; }); assert.deepEqual(box.bad, [], name); assert.ok(box.bottom < box.low, `${name}: the card (${box.bottom}) over the pieces (${box.low})`); assert.ok(box.bottom < h * 0.36 + 6, `${box.bottom}`);
    if (shot) await page.screenshot({ path: `${shot}/${name}-arrange.png` });
    const drag = async (k, dx, dy) => { const a = (await look()).at[k], x = a[0] + a[2] / 2, y = a[1] + a[3] / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 5 }); await page.mouse.up(); return [a, (await look()).at[k]]; };
    const [a, b] = await drag('walk', 0, -140); assert.ok(Math.abs(b[1] - a[1] + 140) <= 2 || h < 500, `${name}: ${a} to ${b}`); await drag('flip', 400, 400); await drag('stick', 30, -40); await drag('ollie', -60, -700); const moved = await look(); assert.deepEqual(moved.bad, [], name); assert.notDeepEqual(moved.at, first.at);
    await page.evaluate(() => { const i = document.getElementById('pdSize'); i.value = i.max; i.dispatchEvent(new Event('input')); const e = document.getElementById('pdSee'); e.value = 0.5; e.dispatchEvent(new Event('input')); }); const big = await look(); assert.deepEqual(big.bad, [], `${name}, as big as they go`); assert.ok(big.at.flip[2] >= first.at.flip[2]); if (shot) await page.screenshot({ path: `${shot}/${name}-moved.png` });
    await page.click('#pdDone'); assert.equal(await page.evaluate(() => !document.getElementById('settings').classList.contains('hide') && !document.body.classList.contains('arranging')), true); await page.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide'))); const kept = await look(); assert.deepEqual(kept.at, big.at); assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('stick')).opacity), '0.5');
    // still there after a reload, and apart for the other way up
    await page.reload(); await ready(); await page.waitForFunction(() => window.__kickline.pads, null, T); await notch(); const again = await look(); assert.deepEqual(again.at, big.at, `${name} after a reload`);
    await page.setViewportSize({ width: h, height: w }); await notch(); const turned = await look(); assert.deepEqual(turned.bad, [], `${name} turned`); await page.setViewportSize({ width: w, height: h }); await notch(); assert.deepEqual((await look()).at, big.at, `${name} turned back`);
    // the moved button is the button: OLLIE where it now is pops, and the phone feels it and the landing
    await page.evaluate(() => { window.__felt.length = 0; }); const o = again.at.ollie, cdp = await ctx.newCDPSession(page), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); const C = [o[0] + o[2] / 2, o[1] + o[3] / 2]; await touch('touchStart', [{ x: C[0], y: C[1] }]); await page.waitForFunction(() => window.__kickline.s.charge > 0.3, null, T); await touch('touchEnd', []); await page.waitForFunction(() => window.__felt.length >= 2, null, T); const felt = await page.evaluate(() => window.__felt.slice(0, 2)); assert.equal(felt[0], 14); assert.ok([].concat(felt[1])[0] > 14, JSON.stringify(felt));
    // the other hand, and the stick that comes to the thumb
    await arrange(); await page.click('#pdReset'); assert.deepEqual((await look()).at, first.at, 'as it came'); await page.click('#pdLeft'); await page.click('#pdFloat'); const left = await look(); assert.deepEqual(left.bad, [], `${name} left-handed`); assert.ok(left.at.stick[0] > left.at.ollie[0] + left.at.ollie[2], 'the stick is on the right'); if (shot) await page.screenshot({ path: `${shot}/${name}-left.png` }); await page.click('#pdDone'); await page.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')));
    const [tx, ty] = await page.evaluate(() => { for (let y = innerHeight * 0.5; y < innerHeight * 0.9; y += 7) for (let x = innerWidth * 0.55; x < innerWidth - 20; x += 9) if (document.elementFromPoint(x, y)?.id === 'c') return [x, y]; return []; }); assert.ok(tx, 'an open piece of the picture'); await touch('touchStart', [{ x: tx, y: ty }]); await touch('touchMove', [{ x: tx, y: ty - 50 }]);
    const held = await page.waitForFunction(() => { const r = document.getElementById('stick').getBoundingClientRect(), k = window.__kickline; return Math.hypot(k.s.vel.x, k.s.vel.z) > 1 && [r.left + r.width / 2, r.top + r.height / 2]; }, null, T).then((q) => q.jsonValue()); assert.ok(Math.abs(held[0] - tx) < 70 && Math.abs(held[1] - ty) < 70, `${held} for ${tx}, ${ty}`); await touch('touchEnd', []); assert.deepEqual((await look()).at.stick, left.at.stick, 'and back home');
    // from Controls in the middle of the game, and back into it; and over the globe
    await page.evaluate(() => { document.getElementById('tHelp').click(); document.getElementById('hPads').click(); }); await page.waitForFunction(() => window.__kickline.pads.on, null, T); await page.click('#pdDone'); assert.equal(await page.evaluate(() => [...document.querySelectorAll('.modal')].filter((m) => !m.classList.contains('hide')).length), 0, 'back in the game');
    await page.evaluate(() => document.getElementById('tMap').click()); await page.waitForFunction(() => window.__kickline.g.view === 'globe', null, T); await arrange(); const over = await look(); assert.deepEqual(over.bad, [], `${name}, over the globe`); assert.equal(Object.keys(over.at).length, 8); assert.ok(over.at.stick[2] > 90, JSON.stringify(over.at)); assert.ok(await page.evaluate(() => { const r = document.getElementById('stick').getBoundingClientRect(); return document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2)[0].id === 'padRoom'; })); if (shot) await page.screenshot({ path: `${shot}/${name}-globe.png` }); await page.click('#pdDone'); assert.equal(await page.evaluate(() => document.getElementById('stick').offsetParent === null), true, 'gone again over the globe');
    assert.deepEqual(errors, [], name); await ctx.close(); console.log(name, 'ok');
  };
  await Promise.all([go('upright', 412, 915), go('small', 360, 640), go('sideways', 800, 360)]);
  console.log('pads ok');
} finally { await browser.close(); srv.close(); }
