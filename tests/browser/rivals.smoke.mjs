// A game of S.K.A.T.E. against a rival in the offline app on a phone (src/rivals.js, duel.js): from the card on the menu
// to a game won, with the next rival open after a restart. Your tricks are said, not skated; theirs are played for real.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), require = createRequire(import.meta.url), SHOTS = process.env.SHOTS;
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); } if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`, browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
async function phone(viewport) {
  const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: SHOTS ? 2 : 1 }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await page.addInitScript(() => { if (sessionStorage.getItem('set')) return; sessionStorage.setItem('set', '1'); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4 })); });
  await page.goto(`${origin}/?app=android`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); return { ctx, page, text: (s) => page.locator(s).innerText() };
}
const say = (page, kind, name = '') => page.evaluate(([k, n]) => window.__kickline.duel.skate(k, n), [kind, name]);
const until = (page, f, arg) => page.waitForFunction(f, arg, { timeout: 300000, polling: 50 });      // (two games at once on a slow machine: a film of a trick took more than a minute there)
const mine = (page, phase) => until(page, (p) => { const d = window.__kickline.duel; return d && d.mine && !d.filming && d.g.phase === p; }, phase);
const bar = (page, re) => until(page, (r) => new RegExp(r).test(document.getElementById('skBar').innerText), re);      // (drawn with the next picture)
const lucky = (page, v) => page.evaluate((v) => { window.__kickline.duel.rnd = () => v; }, v);      // 0: whatever they try, they land; 1: they never do
const cut = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), sel);
// (a slow machine draws two pictures a second, and the game's clock is no faster than that: here it is hurried along)
const hurry = (page) => page.evaluate(() => { setInterval(() => { const d = window.__kickline.duel; if (d) for (let i = 0; i < 5 && !(d.mine && !d.filming && d.g.phase === 'match'); i++) d.tick(0.05); }, 100); });      // (not in your turn to match: it would be over before the test has seen it)
// (what you are landing stands under the bar, not across it)
const under = (page) => until(page, () => { const r = (id) => document.getElementById(id).getBoundingClientRect(), a = r('hCenter'), b = r('combo'); return a.height > 30 && (b.top >= a.bottom || b.right <= a.left || b.left >= a.right) && b.top < innerHeight * 0.42; });
const shot = async (page, n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/rivals-${n}.png` }); };
try {
  await Promise.all([(async () => {
  const { page, ctx, text } = await phone({ width: 412, height: 915 });
  await page.locator('#homeTabs [data-tab=challenges]').tap(); assert.match(await text('#rivalCard'), /S\.K\.A\.T\.E\.[^]*Pip[^]*Rival 1 of 10 · Harbor Plaza/); await page.locator('#rivalCard').scrollIntoViewIfNeeded(); await shot(page, 'menu');
  await page.locator('#rivalCard [data-rivals]').tap(); assert.equal(await page.locator('#rivalList [data-rival]').count(), 10); assert.equal(await page.locator('#rivalList [data-rival]:disabled').count(), 9); assert.deepEqual(await cut(page, '#rivalList h3,#rivalList p'), [], 'words cut in the list'); await shot(page, 'list');
  await page.locator('#rivalList [data-rival="1"]').tap(); await until(page, () => window.__kickline.g.view === 'play' && window.__kickline.duel);
  assert.equal(await page.evaluate(() => location.hash), '#vs-pip'); assert.match(await text('#hMode'), /S\.K\.A\.T\.E\. · Pip/i); await until(page, () => /Your set/.test(document.getElementById('skBar').innerText)); await page.waitForTimeout(600); await shot(page, 'start'); await hurry(page);
  // you set something they can't do: they go for it on the spot, and take a letter
  await lucky(page, 1); assert.equal(await say(page, 'land', 'Double Tre Flip'), true); await until(page, () => window.__kickline.duel.g.phase === 'show'); await bar(page, 'Pip takes a letter');
  await mine(page, 'set'); assert.equal(await say(page, 'land', 'Double Tre Flip'), false, 'used up');
  // you miss your set, they land theirs: you watch it, a touch takes the view back, and it is yours to match
  await lucky(page, 0); assert.equal(await say(page, 'miss'), true); await until(page, () => window.__kickline.duelCam.on); await page.waitForTimeout(300); await shot(page, 'watch');
  const seen = await page.evaluate(() => { const K = window.__kickline, c = K.scene.camera.position, p = K.duel.pose().pos; return { far: Math.hypot(c.x - p.x, c.z - p.z), set: K.duel.go && K.duel.go.name }; }); assert.ok(seen.far < 14, `the camera is on them: ${JSON.stringify(seen)}`);
  await mine(page, 'match'); await bar(page, 'Match it[^]*Show me'); assert.equal(await page.evaluate(() => window.__kickline.duelCam.on), false, 'back to you'); assert.equal(await page.locator('#skBar .sk-w').count(), 1, 'how it is done'); assert.deepEqual(await cut(page, '#skBar div'), []); await shot(page, 'match');
  await under(page); const box = await page.locator('#hCenter').boundingBox(), b = await page.locator('#skAgain').boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= 412 && b.height >= 36, JSON.stringify([box, b]));
  await page.locator('#skAgain').tap(); await until(page, () => window.__kickline.duelCam.on); await mine(page, 'match');
  assert.equal(await say(page, 'land', await page.evaluate(() => window.__kickline.duel.g.trick)), true); await mine(page, 'match'); assert.equal(await say(page, 'miss'), false, 'too soon: that one was under way already'); await until(page, () => window.__kickline.duel.t - window.__kickline.duel.since > 1.7); assert.equal(await say(page, 'miss'), true, 'one go'); await until(page, () => window.__kickline.duel.g.players[0].l === 1); await until(page, () => window.__kickline.duel.g.phase !== 'show');
  // and you win it
  await page.evaluate(() => { window.__kickline.duel.g.players[1].l = 3; }); await lucky(page, 1); await until(page, () => { const K = window.__kickline, d = K.duel; if (!d) return true; if (d.over) return true; if (d.mine && !d.filming && d.g.phase === 'set') d.skate('land', ['Kickflip', 'Heelflip', 'Tre Flip', 'Hardflip', 'Impossible', 'Laser Flip'].find((t) => !d.g.used.includes(t.toLowerCase())) || 'Casper Flip'); return false; });
  await page.locator('#result').waitFor({ timeout: 300000 }); assert.equal(await text('#rTitle'), 'You beat Pip'); assert.match(await text('#rBody'), /★★☆[^]*Moss wants to play now/); await page.waitForTimeout(300); await shot(page, 'won');
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('kickline.progress')).rivals), { pip: 2 });
  await page.locator('#rNext').tap(); await until(page, () => window.__kickline.g.view === 'play' && window.__kickline.duel && window.__kickline.duel.rival.id === 'moss'); assert.equal(await page.evaluate(() => window.__kickline.level.spot.id), 'spillway');
  // out of it again: nothing of the game stays behind, and what you won is still there
  await page.evaluate(() => { location.hash = '#mini-ramp'; }); await until(page, () => window.__kickline.level.spot.id === 'mini-ramp'); assert.deepEqual(await page.evaluate(() => [window.__kickline.duel, document.getElementById('hCenter').classList.contains('skgame')]), [null, false]);
  await page.evaluate(() => { history.replaceState(null, '', location.pathname + location.search); }); await page.reload({ timeout: 180000 }); await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); await page.locator('#homeTabs [data-tab=challenges]').tap(); assert.match(await text('#rivalCard'), /Moss[^]*Rival 2 of 10[^]*2 of 30 ★/); await ctx.close();
  })(), (async () => {
  // sideways: the bar is clear of the score and the buttons
  const L = await phone({ width: 915, height: 412 }); await L.page.evaluate(() => { location.hash = '#vs-pip'; }); await until(L.page, () => window.__kickline.g.view === 'play' && window.__kickline.duel); await hurry(L.page); await lucky(L.page, 0); await until(L.page, () => window.__kickline.duel.mine && window.__kickline.duel.skate('miss')); await mine(L.page, 'match'); await under(L.page); await shot(L.page, 'side');
  const r = await L.page.locator('#hCenter').boundingBox(); assert.ok(r.y >= 0 && r.y + r.height < 200 && r.x + r.width <= 915, JSON.stringify(r)); await L.ctx.close();
  })()]);
  assert.deepEqual(errors, [], 'no page errors'); console.log('rivals smoke ok');
} finally { await browser.close(); srv.close(); }
