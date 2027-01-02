// Midnight (main.js newDay): a phone keeps the app for days, and the Daily on its first page used to stay that of the day it was opened, so the next day's run went
// on the day before and the streak broke. At the menu the new day's Daily comes by itself; a run begun before midnight counts for the day it began; "again" is the new one.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`, T = { timeout: 240000, polling: 100 };
const { everyDaily } = await import('../../src/everyday.js'), { featured } = await import('../../src/featured.js');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  // Jan 5 and 6 2027: two built-in maps, so nothing of a real park has to load
  const [A, B, C] = ['2027-01-04', '2027-01-05', '2027-01-06'].map(everyDaily); assert.ok(!B.real && !C.real);
  const ctx = await browser.newContext({ viewport: { width: 412, height: 800 }, hasTouch: true, isMobile: true, timezoneId: 'America/Denver' }), page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.route('**/*', (rt) => { const u = rt.request().url(); return u.startsWith(origin) || /^(blob|data):/.test(u) ? rt.continue() : rt.abort(); });
  await page.addInitScript(() => {
    const D = Date, t0 = D.now(); let base = +new D('2027-01-04T23:58:00-07:00'); const now = () => base + D.now() - t0;
    window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }; window.__at = (iso) => { base = +new D(iso) - (D.now() - t0); };
    localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, shadows: false, traffic: false, sound: false, coached: true }));
  });
  const card = () => page.evaluate(() => document.getElementById('dailyCard').textContent.replace(/\s+/g, ' ')), at = (iso) => page.evaluate((iso) => window.__at(iso), iso);
  const shows = async (q, what) => { await page.waitForFunction((n) => document.querySelector('#dailyCard h2') && document.querySelector('#dailyCard h2').textContent === `Daily #${n}`, q.number, T); const t = await card(); assert.ok(t.includes(q.real ? featured(q.spotId).name : q.spotName), `${what}: ${t}`); for (const gl of q.goals) assert.ok(t.includes(gl.label), `${what}: ${gl.label} in ${t}`); };
  const end = async () => { await page.evaluate(() => { const k = window.__kickline; k.g.daily.done.score = true; k.g.daily.t = 0.01; }); await page.waitForFunction(() => !document.getElementById('result').classList.contains('hide'), null, T); return page.evaluate(() => [document.getElementById('rTitle').textContent, JSON.parse(localStorage.getItem('kickline.stats')).daily]); };
  await page.goto(`${origin}/?app=android`, { timeout: 120000 }); await page.waitForFunction(() => window.__kickline, null, T); await shows(A, 'the evening before');
  const week = () => page.evaluate(() => [...document.querySelectorAll(document.getElementById('result').classList.contains('hide') ? '#dailyCard .wk>span' : '#rBody .wk>span')].map((e) => (e.classList.contains('now') ? '*' : '') + (e.classList.contains('to') ? '-' : e.classList.contains('got') ? e.querySelectorAll('.on').length : '.')).join(' '));
  assert.equal(await week(), '*. - - - - - -');
  await at('2027-01-05T00:00:20-07:00'); await shows(B, 'after midnight, by itself'); assert.equal(await week(), '. *. - - - - -');
  // begun on the 5th, over on the 6th: it is the 5th's
  await at('2027-01-05T23:59:30-07:00'); await page.evaluate(() => document.getElementById('playDaily').click()); const on = (q) => page.waitForFunction(([id, n]) => { const k = window.__kickline; return k.g.view === 'play' && k.g.daily && !k.g.daily.over && k.g.daily.ch.number === n && k.level.spot && k.g.daily.ch.spotId === id && document.getElementById('loading').classList.contains('hide'); }, [q.spotId, q.number], T); await on(B);
  await at('2027-01-06T00:01:00-07:00'); let [title, days] = await end(); assert.ok(title.startsWith(`Daily #${B.number} `), title); assert.deepEqual(Object.keys(days), ['2027-01-05']);
  // again: the new day's, at its own place, and the streak goes on
  await page.evaluate(() => document.getElementById('rAgain').click()); await on(C); assert.ok((await page.textContent('#hMode')).includes(`#${C.number}`)); [title, days] = await end(); assert.ok(title.startsWith(`Daily #${C.number} `), title); assert.deepEqual(Object.keys(days), ['2027-01-05', '2027-01-06']); assert.equal(await week(), '. 1 *1 - - - -');
  // the days are in your progress: the same phone without its own notes still has the streak and the week
  await page.evaluate(() => localStorage.removeItem('kickline.stats'));
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('kickline.progress')).days); assert.deepEqual(kept, { [B.number]: 9, [C.number]: 9 });
  assert.match(await page.evaluate(() => document.getElementById('rShare').textContent), /2-day streak|2 days|streak 2/i); 
  await page.addInitScript(() => window.__at('2027-01-07T09:00:00-07:00')); await page.goto(`${origin}/?app=android&again`, { timeout: 120000 }); await page.waitForFunction(() => window.__kickline && document.querySelector('#dailyCard h2'), null, T); assert.match(await card(), /2-day streak/); assert.equal(await week(), '. 1 1 *. - - -');
  assert.deepEqual(errors, []); console.log('newday smoke ok', A.number, title);
} finally { await browser.close(); srv.close(); }
