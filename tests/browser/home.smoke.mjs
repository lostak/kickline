// The app's first page (src/home.js): three rooms with their tabs in reach and clear of the system's bars, a picture on every card, nothing cut,
// the chips, the place you go on at, and every card that had a place in the long list still on it.
import { PARKS } from '../../src/packlist.js';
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const SIZES = { phone: [412, 915, 28, 24, 0], small: [320, 640, 24, 48, 0], side: [915, 412, 0, 0, 34], tablet: [1280, 800, 24, 24, 0] };
try {
  await Promise.all(Object.entries(SIZES).map(async ([view, [width, height, sat, sab, sal]]) => {
    const errors = [], ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.setDefaultTimeout(300000);
    await page.route('**/*', (rt) => (/^(blob|data):/.test(rt.request().url()) || rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
    await page.addInitScript(() => { window.KicklineApp = { goes: (t) => { window.__goes = JSON.parse(t); } }; if (localStorage.getItem('kickline.seen2')) return; localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, weather: 'clear' })); });
    const start = async () => { await page.waitForFunction(() => window.__kickline && document.querySelector('.hero img') && document.getElementById('stStart'), null, T); await page.evaluate(([t, b, l]) => { const s = document.documentElement.style; s.setProperty('--sat', t + 'px'); s.setProperty('--sab', b + 'px'); s.setProperty('--sal', l + 'px'); }, [sat, sab, sal]); };
    await page.goto(`${origin}/index.html?app=android`, { timeout: 180000 }); await start(); const tab = (id) => page.tap(`#homeTabs [data-tab=${id}]`), hero = () => page.textContent('.hero');
    assert.match(await hero(), /Start here.*Harbor Plaza/, view);
    // the tabs: big enough for a thumb, above the system's bar, and the room's last line is above them
    for (const b of await page.evaluate(() => [...document.querySelectorAll('#homeTabs button')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, r.width, r.height]; }))) assert.ok(b[0] >= sal && b[1] >= sat && b[2] <= width && b[3] <= height - sab && b[4] >= 48 && b[5] >= 48, `${view}: tab ${b}`);
    for (const id of ['play', 'parks', 'challenges']) {
      if (id !== 'play') await tab(id);
      const seen = await page.evaluate(async (id) => {
        const P = document.getElementById('panel'), box = P.getBoundingClientRect(), bar = document.getElementById('homeTabs').getBoundingClientRect(), shown = (e) => e.getClientRects().length > 0, first = [...P.children].filter(shown).map((e) => (e.id === 'homeChips' ? e.firstElementChild : e).getBoundingClientRect().top);
        for (const i of P.querySelectorAll('img')) { i.loading = 'eager'; await i.decode().catch(() => {}); }
        const words = [...P.querySelectorAll('h2,h3,b,p,small,span,.btn,.meta,li')].filter((e) => shown(e) && !e.closest('#homeChips') && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
        const cut = words.filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(), own = e.closest('.spot,.hero,.daily,.st-start,.btn,.sk'), c = (own || P).getBoundingClientRect(); return q.left < c.left - 1 || q.right > c.right + 1 || (own && (q.top < c.top - 1 || q.bottom > c.bottom + 1)); }).map((e) => e.textContent);
        const over = []; for (const c of P.querySelectorAll('.hero')) { const a = c.querySelector('.tx').getBoundingClientRect(), b = c.querySelector('.btn').getBoundingClientRect(); if (a.right > b.left && a.bottom > b.top && b.bottom > a.top) over.push(c.textContent); }
        const top = Math.min(...first); P.scrollTop = 1e6; await new Promise((ok) => setTimeout(ok, 60)); const last = Math.max(...[...P.children].filter(shown).map((e) => e.getBoundingClientRect().bottom)), wide = P.scrollWidth > P.clientWidth + 1; P.scrollTop = 0;
        return { on: [...document.querySelectorAll('#homeTabs [aria-selected=true]')].map((e) => e.dataset.tab), imgs: P.querySelectorAll('img').length, dead: [...P.querySelectorAll('img')].filter((i) => i.naturalWidth !== 480 || (i.getClientRects().length && (i.getBoundingClientRect().height < 60 || i.getBoundingClientRect().width < 60))).map((i) => i.src), cut, over, top, last, end: Math.min(box.bottom, bar.left < 50 && bar.height > 200 ? innerHeight : bar.top), wide, shown: [...P.children].filter(shown).map((e) => e.id) };
      }, id);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/home-${view}-${id}.png` });
      assert.deepEqual(seen.on, [id]); assert.deepEqual([seen.dead, seen.cut, seen.over, seen.wide], [[], [], [], false], `${view} ${id}`); assert.ok(seen.imgs >= 53 + 3 + 7, `${seen.imgs} pictures`);
      assert.ok(seen.top >= sat, `${view} ${id}: starts at ${seen.top}`); assert.ok(seen.last <= seen.end + 0.5 && seen.last <= height - (view === 'side' ? sab : 0), `${view} ${id}: ends at ${seen.last} of ${seen.end}`);
      const need = { play: ['homeTop', 'hero', 'stMenu', 'dailyCard', 'skaterCard', 'homeTools', 'homeFoot'], parks: ['homeChips', 'specialList'], challenges: ['circuitCard', 'tourCard', 'rivalCard', 'openCard', 'overCard', 'gapCard'] }[id]; for (const n of need) assert.ok(seen.shown.includes(n), `${view} ${id}: ${n}`);
    }
    if (view === 'phone') {
      // a gamepad: the right stick rolls the room, whatever is in focus; the bumpers go to the room beside it, and stop at the last
      await tab('parks'); const pad = await page.evaluate(async () => {
        const { PadMenu } = await import('/src/gamepad.js'), P = document.getElementById('panel'), m = new PadMenu(document, () => document.getElementById('map')), at = [], look = (f) => { m.on = null; P.scrollTop = 0; if (f) f.focus({ preventScroll: true }); else document.activeElement.blur(); m.scroll(300); at.push(P.scrollTop); };
        look(null); look(document.querySelector('#specialList .spot')); look(document.querySelector('#homeTabs button')); P.scrollTop = 0; document.activeElement.blur(); return at;
      }); assert.deepEqual(pad, [300, 300, 300]);
      await page.evaluate(() => { const b = (i, on) => { window.__gp.buttons[i] = { pressed: on, value: +on }; }; window.__gp = { id: 'Xbox Wireless Controller', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 1 }; window.__b = b; navigator.getGamepads = () => [window.__gp]; dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: window.__gp })); }); await page.waitForTimeout(2000);      // (it has been looked at once: a button that was down before then is no press)
      for (const [i, to] of [[5, 'challenges'], [5, 'challenges'], [4, 'parks'], [4, 'play'], [4, 'play']]) { await page.evaluate((i) => window.__b(i, true), i); await page.waitForFunction((to) => document.getElementById('panel').dataset.tab === to, to, T); await page.waitForTimeout(400); await page.evaluate((i) => window.__b(i, false), i); await page.waitForTimeout(400); assert.equal(await page.evaluate(() => document.getElementById('panel').dataset.tab), to); }
      await page.evaluate(() => { navigator.getGamepads = () => []; });
      // the chips; a room is where you left it
      await tab('parks'); const many = () => page.evaluate(() => [...document.querySelectorAll('#specialList .spot')].filter((e) => e.getClientRects().length).length); assert.equal(await many(), PARKS.length + 15); await page.tap('#homeChips [data-only=real]'); assert.equal(await many(), PARKS.length); assert.equal(await page.isVisible('#specialList .cred'), true);
      await page.evaluate(() => { document.getElementById('panel').scrollTop = 900; }); await tab('play'); await tab('parks'); assert.equal(await page.evaluate(() => document.getElementById('panel').scrollTop), 900); await page.tap('#homeChips [data-only=fun]'); assert.equal(await page.evaluate(() => document.getElementById('panel').scrollTop), 0);
      // into a map from its card, and out again: the first page goes on there, and it is not new any more
      await page.tap('#specialList [data-city="mega-ramp"]'); await page.waitForFunction(() => window.__kickline.g.view === 'play' && window.__kickline.level.spot.id === 'mega-ramp', null, T); await page.evaluate(() => document.getElementById('tMap').click()); await page.waitForFunction(() => window.__kickline.g.view === 'globe', null, T);
      assert.equal(await page.evaluate(() => document.getElementById('panel').dataset.tab), 'parks'); await page.tap('#homeChips [data-only=new]'); assert.equal(await many(), PARKS.length + 14); await page.evaluate(() => history.replaceState(null, '', location.pathname + location.search)); await page.reload(); await start(); assert.match(await hero(), /Skate on.*Mega/); await page.tap('.hero'); await page.waitForFunction(() => window.__kickline.g.view === 'play' && window.__kickline.level.spot.id === 'mega-ramp', null, T);
      // from the app's icon: where you were, and into the daily while you skate there; once more is not a new start
      assert.deepEqual(await page.evaluate(() => window.__goes.map((q) => q.go)), ['mega-ramp', 'daily', 'story']); assert.equal(await page.evaluate(() => window.__kickline.goTo('mega-ramp')), false, 'you are there already'); assert.equal(await page.evaluate(() => window.__kickline.goTo('daily')), true);
      await page.waitForFunction(() => window.__kickline.g.view === 'play' && window.__kickline.g.daily && location.hash === '#daily', null, T); assert.equal(await page.evaluate(() => window.__kickline.goTo('daily')), false);
    }
    assert.deepEqual(errors, []); await ctx.close(); console.log(view, 'ok');
  }));
  // the website's list of made maps has the pictures too; the line of help there stands clear of the list and of the credits; a place on its way is shown in a picture, one without a picture isn't
  const web = await browser.newPage(); await web.route('**/*', (rt) => (/^(blob|data):/.test(rt.request().url()) || rt.request().url().startsWith(origin) ? rt.continue() : rt.abort())); await web.addInitScript(() => { localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low' })); });
  await web.setViewportSize({ width: 1280, height: 800 }); await web.goto(`${origin}/index.html`, { timeout: 180000 }); await web.waitForFunction(() => window.__kickline && document.querySelectorAll('#specialList .thumb').length, null, T);
  for (const [width, height] of [[1280, 800], [900, 700], [1920, 1080]]) { await web.setViewportSize({ width, height }); const q = await web.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), hit = (a, b) => a.right > b.left && b.right > a.left && a.bottom > b.top && b.bottom > a.top, h = r('#hint'); return [h.width > 200, hit(h, r('#panel')), hit(h, r('#attrib')), hit(r('#attrib'), r('#panel')), h.left >= 0]; }); assert.deepEqual(q, [true, false, false, false, true], `website ${width}`); }
  const cards = await web.evaluate(async () => { const out = []; for (const c of document.querySelectorAll('#specialList .thumb')) { const i = c.querySelector('img'), h = c.querySelector('h3'); i.loading = 'eager'; await i.decode().catch(() => {}); const a = i.getBoundingClientRect(), b = c.getBoundingClientRect(); if (!i.naturalWidth || h.scrollWidth > h.clientWidth + 1 || getComputedStyle(h).whiteSpace === 'nowrap' || Math.abs(a.height - b.height) > 3) out.push(h.textContent); } return [document.querySelectorAll('#specialList .thumb').length, out]; }); assert.deepEqual(cards, [15, []]);
  const way = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true }), w = await way.newPage(); await w.addInitScript(() => { localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false })); });
  await w.goto(`${origin}/index.html?app=android`, { timeout: 180000 }); await w.waitForFunction(() => window.__kickline && document.querySelector('#specialList [data-city=fogline]'), null, T); await w.evaluate(() => { window.__on = []; new MutationObserver(() => { const L = document.getElementById('loading'); if (!L.classList.contains('hide')) window.__on.push([L.classList.contains('pic'), L.querySelector('.glass img').src.split('/').pop(), document.getElementById('lTitle').textContent]); }).observe(document.getElementById('loading'), { attributes: true }); document.querySelector('#specialList [data-city=fogline]').click(); });
  await w.waitForFunction(() => window.__kickline.g.view === 'play', null, T); const on = await w.evaluate(() => window.__on); assert.ok(on.length && on.every((q) => q[0] && q[1] === 'fogline.webp'), JSON.stringify(on));
  console.log('home smoke: ok');
} finally { await browser.close(); srv.close(); }
