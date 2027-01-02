// Nothing you have to read is cut: how to do each trick, the controls, the settings, the daily goals and what each map is.
// Bradley, Dec 27 2026, with a picture of the app's trick list full of "…": "Can't actually read the tricks
// instructions in Kickline offline, I imagine it's the same online". (It was, on a desktop too.)
// The real page is opened as the app and as the website, on a Pixel 10 upright and sideways, on a small phone and on a
// desktop, and every piece of text is measured: whole, inside its box, inside the sheet, and the sheet opens at its top.
// Run: npm run test:browser
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { moveBook } from '../../src/tricks.js';
import { TOUCH_ROWS, KEY_ROWS, touchInput } from '../../src/controls.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;
const UA = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const phone = (width, height) => ({ viewport: { width, height }, isMobile: true, hasTouch: true, userAgent: UA });
const VIEWS = [
  ['app, Pixel 10', '?app=android', phone(412, 923), [48, 24, 0, 0]], ['app, sideways', '?app=android', phone(923, 412), [0, 24, 48, 48]], ['app, small phone', '?app=android', phone(320, 640), [24, 24, 0, 0]],
  ['web, Pixel 10', '', phone(412, 923), [48, 24, 0, 0]], ['web, desktop', '', { viewport: { width: 1280, height: 800 } }, [0, 0, 0, 0]],
];

// every element with words of its own under `root` that hides some of them, or whose words leave `root`
function cutText(root) {
  const g = document.querySelector(root), out = [], box = g.getBoundingClientRect();
  if (g.scrollWidth > g.clientWidth + 1) out.push(`${root} runs off its side by ${g.scrollWidth - g.clientWidth} px`);
  for (const e of g.querySelectorAll('*')) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || e.closest('select,.hide') || !e.getClientRects().length) continue;
    const say = e.textContent.trim().slice(0, 60), range = document.createRange(); range.selectNodeContents(e); const w = range.getBoundingClientRect();
    if (w.left < box.left - 1 || w.right > box.right + 1) out.push(`leaves ${root}: ${say}`);
    for (let p = e; p && p !== g; p = p.parentElement) {
      const s = getComputedStyle(p), r = p.getBoundingClientRect();
      if (s.overflowX !== 'visible' && (p.scrollWidth > p.clientWidth + 1 || w.right > r.right + 1)) { out.push(`cut at the side: ${say}`); break; }
      if (/hidden|clip/.test(s.overflowY) && (p.scrollHeight > p.clientHeight + 1 || w.bottom > r.bottom + 1)) { out.push(`cut below: ${say}`); break; }
    }
  }
  return out;
}

const browser = await chromium.launch();
try {
  for (const [view, query, ctxOpts, ins] of VIEWS) {
    const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), errors = [], touch = !!ctxOpts.hasTouch;
    page.on('pageerror', (e) => errors.push(e.stack || e.message));
    await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
    await page.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })); globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 200); });
    await page.goto(`${origin}/${query}`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); await page.evaluate(() => window.__kickline.lockerReady().then(() => true)); await page.evaluate(() => document.fonts.ready);
    await page.evaluate((v) => ['--sat', '--sab', '--sal', '--sar'].forEach((k, i) => document.documentElement.style.setProperty(k, v[i] + 'px')), ins);
    for (const [btn, id] of [['mMoves', 'moves'], ['mHelp', 'help'], ['mSet', 'settings']]) {
      await page.evaluate((b) => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); document.getElementById(b).click(); }, btn);
      assert.deepEqual(await page.evaluate(cutText, `#${id} .glass`), [], `${view}: ${id}`);
      const at = await page.evaluate((id) => { const g = document.querySelector(`#${id} .glass`), c = g.querySelector('[data-close]').getBoundingClientRect(), b = g.getBoundingClientRect(); return { top: g.scrollTop, close: c.top >= b.top && c.bottom <= b.bottom, focus: document.activeElement && g.contains(document.activeElement) }; }, id);
      assert.equal(at.top, 0, `${view}: ${id} opens at its top`); assert.ok(at.focus, `${view}: ${id} has the focus`);
      if (id !== 'settings') assert.ok(at.close, `${view}: ${id}'s close button is in sight without scrolling`);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${view.replace(/\W+/g, '-')}-${id}.png` });
    }
    // a setting's words have the whole row, its switch stands beside its name (at Android's biggest display size they had a 40% column: 20 short lines); a row of choices goes under the name where it has no room beside it
    const sets = await page.evaluate(() => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); document.getElementById('settings').classList.remove('hide');
      const q = document.getElementById('sQuality'); q.value = 'custom'; q.dispatchEvent(new Event('input'));
      return [...document.querySelectorAll('#settings .set>label')].filter((l) => !l.hidden).map((l) => { const c = l.nextElementSibling, set = l.parentElement.getBoundingClientRect(), sm = l.querySelector('small'), r = document.createRange(); r.selectNode(l.firstChild);
        const n = r.getBoundingClientRect(), b = c.getBoundingClientRect(), t = sm && sm.getBoundingClientRect(); return !r.getClientRects().length ? null : { say: l.firstChild.textContent, wide: t ? t.width / set.width : 1, beside: (n.right <= b.left + 1 && n.top < b.bottom && n.bottom > b.top) || (!!c.closest('#gfx') && n.bottom <= b.top + 1), whole: [...c.querySelectorAll('button')].every((k) => k.scrollWidth <= k.clientWidth), under: !t || (t.top >= n.bottom - 1 && t.top >= b.bottom - 1) }; }).filter(Boolean); });
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#settings [hidden]')].filter((e) => e.getClientRects().length).map((e) => e.id || e.textContent)), [], `${view}: what a phone app has no use for is gone, its switch too (one left alone put every row below it beside the wrong label)`);
    assert.ok(sets.length >= 25, `${view}: ${sets.length} settings`); assert.deepEqual(sets.filter((s) => s.wide < 0.95 || !s.whole || !s.beside || !s.under), [], `${view}: settings`);
    assert.deepEqual(await page.evaluate(cutText, '#settings .glass'), [], `${view}: settings, custom graphics`);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${view.replace(/\W+/g, '-')}-custom.png` }), await page.evaluate(() => document.querySelector('[data-gfx=shadows]').scrollIntoView()), await page.screenshot({ path: `${process.env.SHOTS}/${view.replace(/\W+/g, '-')}-custom2.png` });
    // a skater's name is never broken in the middle, also with letters twice as big
    for (const big of [1, 2]) {
      const nm = await page.evaluate(async (big) => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); document.querySelector('#profBody').replaceChildren(); document.getElementById('mProf').click(); while (!document.querySelector('#profBody h2')) await new Promise((r) => setTimeout(r, 20));      // (its page is fetched when it is first asked for)
        const { wholeName } = await import('./src/profilepage.js'), st = document.createElement('style'), h = document.querySelector('#profBody h2'); h.textContent = 'LedgeWolf66';
        if (big > 1) st.textContent = '.pf-hero h2{font-size:48px}'; document.body.append(st); wholeName(h);
        const r = document.createRange(); r.selectNodeContents(h); const nm = { lines: new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size, px: parseFloat(getComputedStyle(h).fontSize), long: h.classList.contains('long') }; st.remove(); return nm; }, big);
      assert.ok(nm.lines === 1 && !nm.long && nm.px >= 15, `${view}: name ${JSON.stringify(nm)}`);
    }
    // what is on the page is what the book says, letter for letter, and big enough to read; rows of a group are even
    const seen = await page.evaluate(() => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); document.getElementById('moves').classList.remove('hide');
      return { how: [...document.querySelectorAll('#moveList .how')].map((e) => e.textContent), px: Math.min(...[...document.querySelectorAll('#moveList .how, #moveList kbd, #moveList small')].map((e) => parseFloat(getComputedStyle(e).fontSize))),
        uneven: [...document.querySelectorAll('.mvs')].filter((u) => { const h = [...u.children].map((l) => l.getBoundingClientRect().height); return Math.max(...h) - Math.min(...h) > 0.6; }).length, keys: document.querySelectorAll('#keyList>div').length }; });
    assert.deepEqual(seen.how, moveBook().map((r) => (touch ? touchInput(r.input) : r.input)), view); assert.ok(seen.px >= 13, `${view}: ${seen.px} px`); assert.equal(seen.uneven, 0, `${view}: even rows`);
    assert.equal(seen.keys, (touch ? TOUCH_ROWS : KEY_ROWS).length);
    // the menu: what each map is, and the daily's goals (the website has a daily)
    const menu = await page.evaluate(() => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); const room = (id) => document.querySelector(`#homeTabs [data-tab=${id}]`)?.click();      // (the app's first page has rooms: home.js)
      const cutOf = (L) => L.filter((e) => { const b = (e.closest('.spot') || e.closest('li')).getBoundingClientRect(), r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || r.bottom > b.bottom + 1 || getComputedStyle(e).whiteSpace === 'nowrap'; }).map((e) => e.textContent);
      room('play'); const cut = cutOf([...document.querySelectorAll('#dailyCard .goals li>span')]); room('parks'); const blurbs = [...document.querySelectorAll('#specialList [data-city] p')]; cut.push(...cutOf(blurbs));
      // cards of one row are as tall as each other
      return { n: blurbs.length, cut, uneven: [...document.querySelectorAll('.cts')].filter((u) => { const rows = {}; for (const l of u.children) { const r = l.getBoundingClientRect(); (rows[Math.round(r.top)] ||= []).push(r.height); } return Object.values(rows).some((h) => Math.max(...h) - Math.min(...h) > 0.6); }).length }; });
    const names = await page.evaluate(() => { const all = [...document.querySelectorAll('#specialList .spot h3')].filter((h) => h.offsetWidth); return { n: all.length, cut: all.filter((h) => h.scrollWidth > h.clientWidth + 1).map((h) => h.textContent), over: all.filter((h) => { const q = h.parentElement.querySelector('.q'); if (!q) return false; const a = h.getBoundingClientRect(), b = q.getBoundingClientRect(); return a.right > b.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1; }).map((h) => h.textContent) }; });
    assert.deepEqual([names.cut, names.over], [[], []], `${view}: every name in the list is whole`); if (query) assert.ok(names.n >= 45, `${names.n}`);
    // the Locker: the name of every deck, shoe and trophy on its card
    const gear = await page.evaluate(async (cut) => { const look = new Function('return ' + cut)(), L = await window.__kickline.lockerReady(); L.open('skater'); const out = [], b = (s) => [...document.querySelectorAll('#gStations button')].find((q) => q.dataset.st === s); let n = 0;
      for (const s of [...document.querySelectorAll('#gStations button')].map((q) => q.dataset.st)) { b(s).click(); await new Promise((r) => setTimeout(r, 30)); n += document.querySelectorAll('#gPanel .gitems button').length; out.push(...look('#gPanel').map((x) => `${s}: ${x}`)); }
      const top = [...document.querySelectorAll('#gTop>*')].filter((e) => e.offsetWidth).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return [Math.min(r.getBoundingClientRect().left, e.getBoundingClientRect().left), Math.max(r.getBoundingClientRect().right, e.getBoundingClientRect().right)]; }); for (let i = 1; i < top.length; i++) if (top[i][0] < top[i - 1][1] - 1) out.push(`the head of the Locker: ${i}`);
      document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); return { n, out }; }, cutText.toString());
    assert.ok(gear.n > 140, `${gear.n} cards`); assert.deepEqual(gear.out, [], `${view}: the Locker`);
    assert.ok(menu.n >= 8, `${view}: ${menu.n} maps`); assert.deepEqual(menu.cut, [], `${view}: menu`); assert.equal(menu.uneven, 0, `${view}: even map rows`);
    assert.deepEqual(errors, [], view); console.log(`readable ok: ${view}, ${seen.how.length} tricks, ${seen.keys} controls, ${menu.n} maps`); await ctx.close();
  }
  // Words that lie straight on the picture (what you are landing, how you fell) are read over pale concrete and a white sky: what lies right
  // round their letters is 3 times as dark as they are (WCAG for big print; it was 1.1 over sky)
  {
    const ctx = await browser.newContext({ ...phone(412, 923), deviceScaleFactor: 2 }), page = await ctx.newPage(); await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
    await page.goto(`${origin}/?app=android`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); await page.evaluate(() => document.fonts.ready);
    const WORDS = [['#cLbl', '+2 · BS Smith Grind + FS 180', ''], ['#cVal', '1,160 × 5', ''], ['#toast', 'Slammed into a wall at 17 mph', 'bad slam'], ['#toast', 'New record, 12,400', 'good'], ['#raceHud', 'Go', '']]; let least = 99;
    for (const bg of ['#ffffff', '#e4e8ee', '#cdb8a2', '#9fb6cc']) for (const [sel, words, cls] of WORDS) {
      const at = await page.evaluate(([bg, sel, words, cls]) => { const e = document.querySelector(sel); let top = e; while (!['combo', 'toast', 'raceHud'].includes(top.id)) top = top.parentElement; document.getElementById('edgeTry')?.remove();
        const D = document.createElement('div'); D.id = 'edgeTry'; D.style.cssText = `position:fixed;inset:0;z-index:9999;background:${bg}`; const q = top.cloneNode(true); q.style.cssText = 'opacity:1;transition:none'; q.classList.remove('hide'); if (cls) q.className = cls; D.append(q); document.body.append(D); document.body.classList.add('touch');
        const w = q.matches(sel) ? q : q.querySelector(sel); if (sel === '#raceHud') w.innerHTML = `<b>${words}</b>`; else w.textContent = words; const g = sel === '#raceHud' ? w.firstChild : w, r = document.createRange(); r.selectNodeContents(g); const b = r.getBoundingClientRect(); return { clip: { x: b.left - 4, y: b.top - 4, width: b.width + 8, height: b.height + 8 }, ink: getComputedStyle(g).color }; }, [bg, sel, words, cls]);
      const pic = (await page.screenshot({ clip: at.clip })).toString('base64');
      const c = await page.evaluate(async ([pic, ink]) => { const I = new Image(); I.src = `data:image/png;base64,${pic}`; await I.decode(); const C = new OffscreenCanvas(I.width, I.height).getContext('2d'); C.drawImage(I, 0, 0); const d = C.getImageData(0, 0, I.width, I.height).data, W = I.width, H = I.height, [r, g, b] = ink.match(/[\d.]+/g).map(Number);
        const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b), is = (i) => Math.abs(d[i] - r) + Math.abs(d[i + 1] - g) + Math.abs(d[i + 2] - b) < 30, L = [];
        // (two to three of the picture's own pixels outside a letter: one pixel of the phone's)
        for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { let near = 9; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if (Math.hypot(u, v) < near && is(((y + v) * W + x + u) * 4)) near = Math.hypot(u, v); if (near >= 2 && near <= 3) { const i = (y * W + x) * 4; L.push(lum(d[i], d[i + 1], d[i + 2])); } }
        L.sort((a, b) => a - b); const a = lum(r, g, b), m = L[L.length >> 1]; return { n: L.length, c: (Math.max(a, m) + 0.05) / (Math.min(a, m) + 0.05) }; }, [pic, at.ink]);
      assert.ok(c.n > 200, `${words}: ${c.n} pixels round it`); if (process.env.SAY) console.log(bg, words, c.c.toFixed(2)); else assert.ok(c.c >= 3, `"${words}" on ${bg}: ${c.c.toFixed(2)}`); least = Math.min(least, c.c);
    }
    console.log(`readable ok: words on the picture, ${least.toFixed(1)} at least`); await ctx.close();
  }
} finally { await browser.close(); srv.close(); }
