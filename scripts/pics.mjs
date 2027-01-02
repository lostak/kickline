// The pictures of the places on the app's first page: each one taken by the game itself, in the app's own look (painted ground, so nobody's photo is in them).
//   node scripts/pics.mjs [ids…]      writes data/pics/<id>.webp; with none: those that have no picture yet
// Needs Playwright's Chromium. One place takes about half a minute without a graphics card: start a few at once, each with its own ids.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync, mkdirSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { PARKS } from '../src/packlist.js';
import { featured } from '../src/featured.js';
import { MADE } from '../src/made.js';
import { buildSpots } from '../src/world.js';
import { picOf } from '../src/pics.js';

export const PIC = { w: 480, h: 300, q: 0.74 };
/** Where the camera stands: how many degrees off the sun (0: it is right behind you), how far off for the size of the place, how high. What looks better from elsewhere says so */
export const VIEW = { turn: 38, far: 0.84, up: 0.46 };
export const VIEWS = {
  lincoln: { turn: 200, far: 0.8 }, seylynn: { turn: 250, up: 0.5 }, mellow: { turn: 290 }, garvanza: { turn: 120, up: 0.5 }, etnies: { turn: 300, far: 0.9, up: 0.5 }, lanternward: { turn: 150, far: 0.8, up: 0.3 }, 'mega-ramp': { turn: 230, far: 1, up: 0.6 }, 'mini-ramp': { turn: 150, far: 0.8 }, 'titan-mega': { turn: 200, far: 1, up: 0.5 }, town: { turn: 150, up: 0.5 },
};
export const PLACES = [...PARKS, ...MADE.map((q) => q.id), ...buildSpots().map((q) => q.id)];

const ROOT = fileURLToPath(new URL('../', import.meta.url)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
export async function take(ids) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const srv = createServer(async (q, r) => { let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); } if (p.endsWith('/')) p += 'index.html'; try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const origin = `http://127.0.0.1:${srv.address().port}`; mkdirSync(join(ROOT, 'data/pics'), { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const id of ids) {
    const f = featured(id), lon = f ? f.lon : 0, south = f && f.lat < 0, when = Date.UTC(2027, south ? 0 : 5, 20, 16) - Math.round(lon / 15) * 3600e3;      // (four in the afternoon there, in summer)
    const ctx = await browser.newContext({ viewport: { width: PIC.w, height: PIC.h }, deviceScaleFactor: 2 }), page = await ctx.newPage(); await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
    await page.addInitScript((off) => { const R = Date, now = R.now.bind(R); R.now = () => now() + off; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(now() + off); } }; localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'high', appQ: 4, autoRes: false, sound: false, weather: 'clear', realSun: true, traffic: true, beacons: false, cityMood: 'golden' })); }, when - Date.now());
    try {
      await page.goto(`${origin}/?app=android#${id}`, { timeout: 120000 });
      await page.waitForFunction(() => { const K = window.__kickline, L = K && K.level; return K && K.g.view === 'play' && L && (!L.geo || L.geo.settled || L.made) && (window.__seen = (window.__seen || 0) + 1) > 12; }, null, { timeout: 150000, polling: 300 }); await page.waitForTimeout(5000);
      const pic = await page.evaluate(async ({ v, P }) => {
        const K = window.__kickline, S = K.scene, c = S.camera, W = K.level.world, sp = K.level.spot, poly = K.level.geo && !K.level.made && K.level.geo.poly, b = poly ? [Math.min(...poly.map((p) => p.x)), Math.max(...poly.map((p) => p.x)), Math.min(...poly.map((p) => p.z)), Math.max(...poly.map((p) => p.z))] : (sp && sp.bounds) || [-40, 40, -40, 40];
        const cx = v.at ? v.at[0] : (b[0] + b[1]) / 2, cz = v.at ? v.at[1] : (b[2] + b[3]) / 2, r = v.size || Math.min(34, Math.max(14, Math.hypot(b[1] - b[0], b[3] - b[2]) / 2)), sun = S.sun.position.clone().sub(S.sun.target.position), a = Math.atan2(sun.x, sun.z) + (v.turn * Math.PI) / 180;
        const x = cx + Math.sin(a) * r * v.far * 1.5, z = cz + Math.cos(a) * r * v.far * 1.5, y = Math.max(W.height(x, z) + 1.5, W.height(cx, cz) + r * v.up); window.requestAnimationFrame = () => 0; await new Promise((ok) => setTimeout(ok, 1500));
        c.fov = 50; c.aspect = P.w / P.h; c.updateProjectionMatrix(); c.position.set(x, y, z); c.lookAt(cx, W.height(cx, cz) - r * 0.05, cz); c.updateMatrixWorld(); S.render();
        const q = document.createElement('canvas'); q.width = P.w; q.height = P.h; const g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(S.renderer.domElement, 0, 0, P.w, P.h); return q.toDataURL('image/webp', P.q);
      }, { v: { ...VIEW, ...(VIEWS[picOf(id)] || {}) }, P: PIC });
      const bytes = Buffer.from(pic.split(',')[1], 'base64'); await writeFile(join(ROOT, `data/pics/${picOf(id)}.webp`), bytes); console.log(id, bytes.length);
    } catch (e) { console.log(id, 'no picture:', e.message.slice(0, 160)); }
    await ctx.close();
  }
  await browser.close(); srv.close();
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const ids = process.argv.slice(2); await take(ids.length ? ids : PLACES.filter((id) => !existsSync(join(ROOT, `data/pics/${picOf(id)}.webp`)))); }
