// Bets with the locals (src/bets.js) in the app, upright and sideways: you roll up to them and the bet is on, tries count down by what you land, a win brings the next one,
// all three bring the city's sticker, it stays after a restart, and goes on a deck of your own. Nothing said is cut, and nothing lies over the controls.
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
const origin = `http://127.0.0.1:${srv.address().port}`, T = { timeout: 300000, polling: 50 }, shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/bets-${name}.png`, timeout: 120000 }) : null);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  await Promise.all([['upright', 412, 915, 28, 24], ['sideways', 915, 412, 0, 0]].map(async ([view, width, height, sat, sab]) => {
    const errors = [], ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message));
    await page.route('**/*', (rt) => { const u = rt.request().url(); return u.startsWith(origin) || /^(blob|data):/.test(u) ? rt.continue() : rt.abort(); });
    // (the slip goes after 9 s; a slow machine has drawn three pictures by then, so here it stays for 40)
    await page.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 9000 ? 40000 : ms, ...a); if (localStorage.getItem('kickline.seen2')) return; localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, weather: 'clear', traffic: true })); });
    const start = async (hash) => { await page.goto(`${origin}/?app=android${hash}`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline, null, T); await page.evaluate(([t, b]) => { document.documentElement.style.setProperty('--sat', t + 'px'); document.documentElement.style.setProperty('--sab', b + 'px'); }, [sat, sab]); };
    const playing = (id) => page.waitForFunction((id) => { const k = window.__kickline; return k.g.view === 'play' && k.level && k.level.key === id && document.getElementById('loading').classList.contains('hide'); }, id, T);
    // (four frames, not a time: a slow machine draws one in a second, and the goals fold away with the next one)
    // the slip: all of it on the screen, no line of it cut, and not over the stick, the buttons or the goals
    const slip = async (what) => {
      await page.waitForFunction((t) => { const e = document.getElementById('stampPop'); return !e.classList.contains('hide') && new RegExp(t).test(e.textContent); }, what, T); await page.evaluate(() => new Promise((ok) => { let n = 4; const f = () => (--n ? requestAnimationFrame(f) : ok()); requestAnimationFrame(f); })); await shot(page, `${what.slice(0, 12).replace(/\W/g, '-')}-${view}`);
      const bad = await page.evaluate(() => { const e = document.getElementById('stampPop'), r = e.getBoundingClientRect(), out = []; if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) out.push('off the screen'); for (const q of e.querySelectorAll('p,.btn')) if (q.scrollWidth > q.clientWidth + 1 || q.scrollHeight > q.clientHeight + 1) out.push('cut: ' + q.textContent); for (const q of document.querySelectorAll('#touch button,#dgoals,#unlock.show,#hud>.glass')) { const b = q.getBoundingClientRect(); if (b.width && Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1) out.push('over ' + (q.id || q.textContent)); } return out; });
      assert.deepEqual(bad, [], `${view}: ${what}`);
    };
    const land = (...names) => page.evaluate((names) => { const k = window.__kickline; for (const n of names) k.addTrick({ name: n, points: 100 }); }, names), bet = () => page.evaluate(() => { const o = window.__kickline.bets.on; return o && { k: o.k, left: o.left }; });
    await start('#venice'); await playing('venice');
    // up to them (they turn up where you aren't looking, or after a while: the while is over)
    await page.waitForFunction(() => { const k = window.__kickline; if (!k.locals || !k.locals.n) return false; k.g.sessionT += 30; return true; }, null, T);
    await page.waitForFunction(() => { const k = window.__kickline; if (!k.bets || !k.locals || !k.locals.out) return false; const L = k.crew.also || [], q = L.find((o) => o.s && o.s.walk && !(o.s.walk.v > 0)); if (!q) return false; if (!k.bets.on) { k.s.pos.x = q.s.pos.x + 2; k.s.pos.z = q.s.pos.z + 1.5; k.s.vel.x = k.s.vel.z = 0; } return !!k.bets.on; }, null, T);
    await slip("bets you can't land a Kickflip. 3 tries"); assert.match(await page.textContent('#betGoal'), /^Bet: Kickflip, 3 tries$/); await shot(page, `on-${view}`);
    await land('Heelflip'); await page.waitForFunction(() => window.__kickline.bets.on.left === 2, null, T); assert.match(await page.textContent('#betGoal'), /2 tries$/);
    await land('Kickflip'); await slip('2 more for the Venice Beach sticker'); await page.waitForFunction(() => window.__kickline.bets.on && window.__kickline.bets.on.k === 1, null, T); await slip('Varial Kickflip and a Manual in one line'); await shot(page, `two-${view}`);
    for (let i = 2; i >= 0; i--) { await land('Heelflip'); await page.waitForFunction((n) => { const b = window.__kickline.bets.on; return n ? b && b.left === n : !b; }, i, T); } await slip('won this one'); await page.evaluate(() => document.querySelector('#stampPop [data-bet=again]').click()); await page.waitForFunction(() => window.__kickline.bets.on, null, T); assert.deepEqual(await bet(), { k: 1, left: 3 });
    await land('Varial Kickflip', 'Manual'); await page.waitForFunction(() => window.__kickline.bets.on && window.__kickline.bets.on.k === 2, null, T); await land('Kickflip', 'Manual', 'Heelflip', 'Manual', '50-50 Grind'); await slip('The Venice Beach sticker is yours'); assert.equal(await page.locator('#stampPop svg.stick').count(), 1); await shot(page, `sticker-${view}`); assert.equal(await page.locator('#betGoal').count(), 0);
    // after a restart: on its card, on the page, and on a deck
    await page.waitForTimeout(800); await start(''); await page.waitForFunction(() => document.querySelector('#betCard [data-bets]'), null, T); assert.match(await page.textContent('#betCard'), /3 of \d+ bets won, 1 of \d+ stickers\. Next: West LA/);
    await page.evaluate(() => document.querySelector('#betCard [data-bets]').click()); await page.waitForSelector('#betPage:not(.hide) .stk .got', T); const P = await page.evaluate(() => { const B = [...document.querySelectorAll('.stk button')], g = document.querySelector('#betPage .glass'); return { n: B.length, got: B.filter((b) => b.classList.contains('got')).map((b) => b.dataset.bet), cut: B.filter((b) => b.scrollWidth > b.clientWidth + 1 || [...b.children].some((c) => c.scrollWidth > c.clientWidth + 1 && c.tagName !== 'svg')).map((b) => b.textContent), wide: g.scrollWidth - g.clientWidth }; });
    assert.ok(P.n >= 45); assert.deepEqual([P.got, P.cut, P.wide], [['venice'], [], 0]); assert.match(await page.textContent('#betList [data-bet=venice] small'), /^Today: \w/); assert.equal(await page.evaluate(() => [...document.querySelectorAll('#betList small')].filter((e) => /^Today/.test(e.textContent)).length), 1); await shot(page, `page-${view}`);
    await page.evaluate(() => { window.__kickline.closeAll(); return window.__kickline.openDeckRoom(); }); await page.waitForSelector('#deckRoom:not(.hide)', T); await page.tap('#dkArt'); await page.waitForSelector('#dkCities [data-city=venice]', T); await page.tap('#dkCities [data-city=venice]'); await page.waitForTimeout(600); await shot(page, `deck-${view}`);
    const d = await page.evaluate(() => { const R = window.__kickline.deckRoom; return { q: { ...R.q }, color: !!document.querySelector('#dkTools [aria-label^="Color #"]'), px: (() => { const c = R._f.getContext('2d').getImageData(R._f.width / 2, R._f.height / 2 - 60, 1, 1).data; return [...c]; })() }; }); assert.equal(d.q.k, 'c'); assert.equal(d.q.a, 'venice'); assert.equal(d.color, false, 'its colors are its own'); assert.ok(d.px[0] + d.px[1] + d.px[2] > 60, `drawn: ${d.px}`);
    await page.tap('#dkDone'); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('kickline.owndeck')).items[0].a), 'venice');
    // from the page straight to a park: the bet is on when you stand there, and "Not now" ends it
    await page.evaluate(() => window.__kickline.closeAll()); await page.evaluate(() => document.querySelector('#betCard [data-bet]').click()); await playing('stoner'); await page.waitForFunction(() => window.__kickline.bets.on, null, T); assert.equal(await page.textContent('#betGoal'), 'Bet: Hardflip, 3 tries'); await page.evaluate(() => { const b = document.querySelector('#stampPop [data-bet=no]'); if (b) b.click(); else window.__kickline.bets.tap('no', 'stoner'); }); await page.waitForFunction(() => !window.__kickline.bets.on && document.getElementById('stampPop').classList.contains('hide'), null, T);
    assert.deepEqual(errors, [], view); console.log(view, 'ok'); await ctx.close();
  }));
  console.log('bets smoke ok');
} finally { await browser.close(); srv.close(); }
