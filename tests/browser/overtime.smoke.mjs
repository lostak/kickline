// Overtime in the real page, as the offline app on a phone: the card, the list of maps, the clock that a trick winds back up, the last
// chance at zero, the card after the run, and a start from More. Run: node tests/browser/overtime.smoke.mjs  (KL_SHOTS=dir keeps pictures)
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const ROOT = new URL('../../', import.meta.url).pathname, { chromium } = await import('playwright').catch(() => createRequire(import.meta.url)('playwright')), SHOTS = process.env.KL_SHOTS;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (p.endsWith('/')) p += 'index.html'; try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise((k) => srv.listen(0, '127.0.0.1', k)); const origin = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
try {
  const ctx = await b.newContext({ viewport: { width: 412, height: 823 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }); await ctx.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await ctx.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(`${origin}/?app=android`, { timeout: 180000 });
  const seen = (sel) => p.evaluate((q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(); return { w: r.width, h: r.height, in: r.left >= 0 && r.right <= innerWidth + 1, wide: e.scrollWidth <= e.clientWidth + 1 }; }, sel);
  await p.waitForFunction(() => window.__kickline && document.querySelector('#overCard [data-overs]'), null, { timeout: 300000 });
  assert.match(await p.textContent('#overCard'), /Thirty seconds.*Play Harbor Plaza/s); await p.evaluate(() => document.querySelector('#overCard [data-overs]').click());
  const list = await seen('#overs .glass'), n = await p.evaluate(() => document.querySelectorAll('#overList [data-over]').length); assert.ok(list.in && list.wide, JSON.stringify(list)); assert.equal(n, 14); if (SHOTS) await p.screenshot({ path: `${SHOTS}/over-list.png` });
  await p.evaluate(() => document.querySelector('#overList [data-over="harbor-plaza"]').click());
  await p.waitForFunction(() => { const K = window.__kickline; return K.g.view === 'play' && K.g.over && K.g.over.run.t > 0.3; }, null, { timeout: 300000 });
  // a landed trick: the game's own event, the way the physics sends it
  const land = (name, flips) => p.evaluate(async (f) => { const K = window.__kickline, R = K.g.over.run, was = R.left; K.combo.hold = true; K.handle([{ type: 'land', height: 0.8, impact: 2, perfect: false, sloppy: false, air: { t: 0.7, spin: 0, flips: f, grabs: [], popped: true, startY: 0, endY: 0 } }]); return { was, left: R.left, tricks: R.tricks, pop: document.getElementById('otPop').textContent, label: K.combo.label }; }, flips);
  const spec = await p.evaluate(async () => (await import('/src/tricks.js')).flipFor('flip', 'n', null).name), one = await land('a', [spec]), two = await land('a', [spec]);
  assert.ok(one.left > one.was + 1 && one.tricks === 1, JSON.stringify(one)); assert.match(one.pop, /^\+\d\.\d s$/); const g1 = one.left - one.was, g2 = two.left - two.was; assert.ok(g2 < g1 * 0.55 && g2 > 0.3, `${g1} ${g2}`);
  await p.waitForTimeout(400); const hud = await p.evaluate(() => ({ mode: document.getElementById('hMode').textContent, timer: document.getElementById('timer').textContent, mini: document.getElementById('hMini').textContent, goals: document.getElementById('dgoals').textContent, hash: location.hash }));
  assert.match(hud.timer, /^\d\d\.\d$/); assert.equal(hud.mode, 'Overtime'); assert.match(hud.mini, /0:0\d ☆☆☆/); assert.match(hud.goals, /Lasted 0:0\d.*Next star at 1:00.*×1/); assert.equal(hud.hash, '#overtime-harbor-plaza'); if (SHOTS) { await p.waitForTimeout(4000); await land('c', [spec]); await p.waitForTimeout(250); await p.screenshot({ path: `${SHOTS}/over-play.png` }); }
  // at zero with the line still open you keep going; then it is banked, which winds the clock up once more; then it runs out
  await p.evaluate(() => { const R = window.__kickline.g.over.run; R.t = 95; R.left = 0.05; }); await p.waitForFunction(() => window.__kickline.g.over.run.buzzer, null, { timeout: 20000 });
  await p.waitForFunction(() => document.getElementById('timer').textContent === 'Land it!', null, { timeout: 5000 }); if (SHOTS) await p.screenshot({ path: `${SHOTS}/over-zero.png` });
  const saved = await land('b', [await p.evaluate(async () => (await import('/src/tricks.js')).flipFor('flip', 'u', null).name)]); assert.ok(saved.left > 1, JSON.stringify(saved));
  await p.evaluate(() => { const K = window.__kickline; K.combo.hold = false; K.combo.bail(); K.g.over.run.left = 0.02; });
  await p.waitForFunction(() => !document.getElementById('result').classList.contains('hide'), null, { timeout: 20000 });
  const end = await p.evaluate(() => ({ title: document.getElementById('rTitle').textContent, score: document.getElementById('rScore').textContent, body: document.getElementById('rBody').textContent, next: document.getElementById('rNext').dataset.over, text: document.getElementById('rNext').textContent, kept: window.__kickline.prog.d.overtime, stat: window.__kickline.prog.stat('overtime') }));
  assert.equal(end.title, 'Overtime · Harbor Plaza'); assert.match(end.score, /^1:3\d$/); assert.match(end.body, /★★☆.*2 different tricks, \d done again.*Last 2:00/s); assert.equal(end.next, 'mini-ramp'); assert.equal(end.text, 'Play Backyard Mini'); assert.ok(end.kept['harbor-plaza'] >= 95); assert.equal(end.stat, 2);
  const card = await seen('#result .glass'); assert.ok(card.in && card.wide); if (SHOTS) await p.screenshot({ path: `${SHOTS}/over-end.png` });
  // again from the card, then out, and a start from More on a map you are free on
  await p.evaluate(() => document.getElementById('rAgain').click()); await p.waitForFunction(() => window.__kickline.g.over && !window.__kickline.g.over.run.over && window.__kickline.g.over.had >= 95, null, { timeout: 20000 });
  await p.evaluate(() => document.querySelector('[data-city="spillway"]').click()); await p.waitForFunction(() => { const K = window.__kickline; return K.g.mode === 'free' && K.level.spot.id === 'spillway' && !K.g.over; }, null, { timeout: 300000 });
  await p.evaluate(() => document.getElementById('tOver').click()); await p.waitForFunction(() => window.__kickline.g.over && window.__kickline.g.over.run.t > 0.2, null, { timeout: 20000 }); assert.equal(await p.evaluate(() => location.hash), '#overtime-spillway');
  assert.deepEqual(errors, []); console.log('overtime smoke ok', JSON.stringify({ g1, g2, end: end.score }));
} finally { await b.close(); srv.close(); }
