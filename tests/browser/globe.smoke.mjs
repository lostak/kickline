// The globe's own corner (Dec 25 2026, found by the app testers): the map's credit box sat under the park list, and on a
// phone a white strip of it stuck out below the list, under the gesture bar. The credits are now a small button under the
// zoom buttons: folded at the start, never covered, clear of the system bars, and in full after one tap.
// Run: npm run test:browser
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
  const u = decodeURIComponent(q.url.split('?')[0]), p = normalize(join(ROOT, u === '/' ? 'index.html' : u));
  if (!p.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${srv.address().port}/`;
const VIEWS = {
  desktop: { ctx: { viewport: { width: 1280, height: 800 } }, bars: { sat: 0, sab: 0, sal: 0, sar: 0 } },
  portrait: { ctx: { viewport: { width: 412, height: 923 }, isMobile: true, hasTouch: true }, bars: { sat: 48, sab: 24, sal: 0, sar: 0 } },
  landscape: { ctx: { viewport: { width: 923, height: 412 }, isMobile: true, hasTouch: true }, bars: { sat: 0, sab: 24, sal: 48, sar: 48 } },
};
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  await Promise.all(Object.entries(VIEWS).map(async ([name, { ctx, bars }]) => {
    const page = await (await browser.newContext({ ...ctx, serviceWorkers: 'block' })).newPage();
    await page.route((u) => !u.href.startsWith(base) && u.protocol.startsWith('http'), (r) => r.abort());
    await page.goto(base, { timeout: 180000 });
    await page.addStyleTag({ content: `:root{${Object.entries(bars).map(([k, v]) => `--${k}:${v}px`).join(';')}}` });
    await page.waitForSelector('.maplibregl-ctrl-attrib a', { state: 'attached', timeout: 300000 });
    const skip = page.locator('#welcome button:has-text("Skip")').first(); if (await skip.isVisible().catch(() => false)) await skip.click();
    await page.waitForTimeout(400);
    const look = () => page.evaluate(() => {
      const free = (e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { box: [r.left, r.top, r.right, r.bottom], free: !!t && (t === e || e.contains(t)) }; };
      const box = document.querySelector('.maplibregl-ctrl-attrib');
      return { credit: free(box), text: box.innerText, zoom: [...document.querySelectorAll('.maplibregl-ctrl-top-left .maplibregl-ctrl-group button')].map(free), corner: document.querySelectorAll('.maplibregl-ctrl-bottom-right .maplibregl-ctrl').length };
    });
    const clear = (w, b, what) => assert.ok(b.free && b.box[0] >= bars.sal && b.box[1] >= bars.sat && b.box[2] <= ctx.viewport.width - bars.sar && b.box[3] <= ctx.viewport.height - bars.sab, `${name}: ${what} ${JSON.stringify(b)}`);
    const a = await look();
    assert.equal(a.corner, 0, `${name}: nothing under the park list`);
    assert.equal(a.text.trim(), '', `${name}: folded at the start`);
    assert.equal(a.zoom.length, 3); a.zoom.forEach((z, i) => clear(name, z, 'zoom button ' + i)); clear(name, a.credit, 'credit button');
    // the compass always does something: across the land, back to flat, and north again after a turn
    const C = '.maplibregl-ctrl-compass', at = (p, w) => page.waitForFunction(([p]) => { const m = window.__kickline.globe.map; return !m.isMoving() && Math.abs(m.getPitch() - p) < 0.5 && Math.abs(m.getBearing()) < 0.5; }, [p], { timeout: 15000 }).catch(() => { throw new Error(`${name}: ${w}`); });
    const says = (re) => page.waitForFunction((re) => { const b = document.querySelector('.maplibregl-ctrl-compass'); return new RegExp(re).test(b.title) && b.title === b.getAttribute('aria-label'); }, re, { timeout: 5000 });
    await says('look across it$'); await page.click(C); await at(50, 'tilts'); await says('face north$');
    await page.click(C); await at(0, 'flat again');
    await page.evaluate(() => { window.__kickline.globe.map.jumpTo({ bearing: 70 }); }); await says('face north$'); await page.click(C); await at(0, 'north again'); await says('look across it$');
    await page.click('.maplibregl-ctrl-attrib-button');
    const b = await look(); clear(name, b.credit, 'open credits');
    assert.match(b.text, /Esri, Maxar, Earthstar Geographics.*© OpenStreetMap contributors/s, `${name}: the credits in full`);
  }));
  console.log('globe smoke: credits folded, uncovered and complete on desktop, portrait and landscape');
} finally { await browser.close(); srv.close(); }
