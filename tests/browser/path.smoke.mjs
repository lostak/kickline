// The way through the trick list, in the real game on a phone, a small phone on its side and a desktop: the next trick stands on top of the list with its keys,
// "Learn it" puts it under the park's name, landing it brings the next one, a whole part is said, and it is kept after a reload. Nothing is cut anywhere.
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
const shot = process.env.PATH_SHOT;
try {
  const go = async (name, w, h, touch) => {
    const errors = [], ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.setDefaultTimeout(300000);
    await page.addInitScript(() => { if (localStorage.getItem('kickline.settings')) return; localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, coached: true, shadows: false, traffic: false, sound: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); });
    const ready = () => page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s.grounded, null, T), list = () => page.evaluate(() => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); document.getElementById('tMoves').click(); });
    const cut = (box) => page.evaluate((box) => { const B = document.querySelector(box).getBoundingClientRect(), bad = []; for (const e of document.querySelectorAll(box + ' *')) { const r = e.getBoundingClientRect(); if (!r.width) continue; if (r.left < B.left - 0.6 || r.right > B.right + 0.6) bad.push(e.textContent); if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') bad.push('cut: ' + e.textContent); if (e.matches('.btn') && r.height < 44) bad.push('low: ' + e.textContent); } return bad; }, box);
    const nx = () => page.evaluate(() => [document.querySelector('#pathCard .nx>small').textContent, document.querySelector('#pathCard .nx>b').textContent]), chip = () => page.evaluate(() => { const b = document.getElementById('hLearn'); return b.offsetParent ? b.querySelector('b').textContent : ''; });
    await page.goto(`${origin}/index.html?app=android#harbor-plaza`, { timeout: 180000 }); await ready(); assert.equal(await chip(), ''); await list(); assert.deepEqual(await nx(), ['Next for you', 'Pop Shove-it']); assert.deepEqual(await cut('#pathCard'), [], name); assert.equal(await page.locator('#pathCard .pp span').count(), 6);
    await page.click('[data-past]'); assert.deepEqual(await nx(), ['Next for you', 'Kickflip']); if (shot) await page.screenshot({ path: `${shot}/${name}-list.png` });
    // (four frames, not a time: a slow machine draws one in a second, and the clock moves down with the next one)
    // learn it: back in the game, under the park's name, clear of everything else there
    await page.click('[data-learn]'); assert.equal(await chip(), 'Kickflip'); assert.equal(await page.evaluate(() => document.getElementById('moves').classList.contains('hide')), true); await page.evaluate(() => new Promise((ok) => { let n = 4; const f = () => (--n ? requestAnimationFrame(f) : ok()); requestAnimationFrame(f); })); if (shot) await page.screenshot({ path: `${shot}/${name}-game.png` });
    const on = await page.evaluate(() => { const a = document.querySelector('#hud .tl').getBoundingClientRect(), out = []; for (const e of document.querySelectorAll('#hud .tc, #hud .tr, #tools > button, #stick, #tbtns button, #clipChip, #riverChip')) { const r = e.getBoundingClientRect(); if (r.width && Math.min(a.right, r.right) - Math.max(a.left, r.left) > 0.5 && Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 0.5) out.push(e.id || e.className); } return [out, a.top >= 0 && a.left >= 0]; }); assert.deepEqual(on, [[], true], name); assert.deepEqual(await cut('#hLearn'), []);
    // another trick changes nothing; the right one brings the next that can be done here
    const land = (...t) => page.evaluate((t) => { for (const n of t) window.__kickline.addTrick({ name: n, points: 100 }); return document.getElementById('toast').textContent; }, t); await land('Heelflip'); assert.equal(await chip(), 'Kickflip'); await land('FS 180 Kickflip'); const says = (re) => page.waitForFunction((re) => new RegExp(re).test(document.getElementById('toast').textContent), re, T); await says("That's it: FS 180 Kickflip.*2 of 83 · Next: Manual"); assert.equal(await chip(), 'Manual'); if (shot) await page.screenshot({ path: `${shot}/${name}-next.png` });
    await page.reload(); await ready(); assert.equal(await chip(), 'Manual', 'kept'); await page.click('#hLearn'); assert.deepEqual(await nx(), ['You are learning', 'Manual']); assert.match(await page.textContent('#pathCard .pp .at'), /First days2 of 12/);
    // the whole first part
    await land('Pop Shove-it', '50-50 Grind', 'Boardslide', 'Indy', 'Frontside Shove-it', 'Powerslide', 'Revert', 'Nollie', 'Boneless'); await page.waitForTimeout(6000); await land('Manual'); await says('First days: every trick landed.*Next: 5-0 Grind'); await list(); assert.deepEqual(await nx(), ['You are learning', '5-0 Grind']); assert.match(await page.textContent('#pathCard .pp .got'), /12 of 12/); assert.deepEqual(await cut('#pathCard'), [], name);
    await page.click('[data-learn]'); assert.equal((await nx())[0], 'Next for you'); await page.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide'))); assert.equal(await chip(), '', 'stopped'); assert.deepEqual(errors, [], name); await ctx.close(); console.log(name, 'ok');
  };
  await Promise.all([go('small', 360, 640, true), go('sideways', 740, 340, true), go('desktop', 1280, 760, false)]);
  console.log('path ok');
} finally { await browser.close(); srv.close(); }
