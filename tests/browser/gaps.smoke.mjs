// The gap hunt in the real page, as the offline app: the card, the book, tapping a gap starts you at its run-up with the way drawn in the air, and
// the jump itself puts it in the book. Run: node tests/browser/gaps.smoke.mjs  (KL_SHOTS=dir keeps pictures)
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
import { TAKES } from '../fixtures/gaptakes.js';
const ROOT = new URL('../../', import.meta.url).pathname, { chromium } = await import('playwright').catch(() => createRequire(import.meta.url)('playwright')), SHOTS = process.env.KL_SHOTS;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (p.endsWith('/')) p += 'index.html'; try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise((k) => srv.listen(0, '127.0.0.1', k)); const origin = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
try {
  const ctx = await b.newContext({ viewport: { width: 412, height: 823 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }); await ctx.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await ctx.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(`${origin}/?app=android`, { timeout: 180000 });
  await p.waitForFunction(() => window.__kickline && document.querySelector('#gapCard [data-gaps]'), null, { timeout: 300000 });
  assert.match(await p.textContent('#gapCard'), /\d+ named gaps to find/); await p.evaluate(() => document.querySelector('#gapCard [data-gaps]').click());
  const book = await p.evaluate(() => { const m = document.getElementById('gaps'), G = m.querySelector('.glass'), B = [...m.querySelectorAll('[data-gap]')], W = innerWidth; return { shown: !m.classList.contains('hide'), n: B.length, wide: B.every((q) => q.scrollWidth <= q.clientWidth + 1 && q.getBoundingClientRect().right <= W), glass: G.getBoundingClientRect().right <= W, small: Math.min(...B.map((q) => q.getBoundingClientRect().height)) }; });
  assert.ok(book.shown && book.wide && book.glass && book.small >= 44, JSON.stringify(book)); assert.ok(book.n >= 55); if (SHOTS) await p.screenshot({ path: `${SHOTS}/book.png` });
  await p.evaluate(() => document.querySelector('[data-gap="rooftops/alley-one"]').click());
  await p.waitForFunction(() => { const K = window.__kickline; return K.g.view === 'play' && K.g.hunt && K.scene.gapMarks; }, null, { timeout: 300000 });
  const k = TAKES.rooftops['alley-one'], at = await p.evaluate(() => { const K = window.__kickline; return { x: K.s.pos.x, z: K.s.pos.z, mode: document.getElementById('hMode').textContent, marks: K.scene.gapMarks.children.length }; }); assert.ok(Math.hypot(at.x - k[0], at.z - k[1]) < 6, JSON.stringify(at)); assert.match(at.mode, /^Gap hunt · 0 found here/); assert.equal(at.marks, 2);
  if (SHOTS) { await p.waitForTimeout(2500); await p.screenshot({ path: `${SHOTS}/hunt.png` }); }
  // the jump: the same events the physics sends, at the places the take had them
  const got = await p.evaluate(async () => { const K = window.__kickline, l = (await import('/src/gaplines.js')).LINES.rooftops['alley-one'], s = K.s, put = (i) => { s.pos.x = l[i]; s.pos.y = l[i + 1]; s.pos.z = l[i + 2]; }; window.__held = true; put(0); K.handle([{ type: 'launch' }]); put(3); K.handle([{ type: 'land', air: { popped: true, flips: [], grabs: [], spin: 0, t: 0.8 }, height: 1, impact: 2 }]); return { toast: document.getElementById('toast').textContent, book: K.prog.d.gaps, hunt: K.g.hunt, marks: K.scene.gapMarks, tricks: K.combo.tricks.map((t) => t.name) }; });
  assert.match(got.toast, /New gap: First Alley · 1 of \d+ here/); assert.deepEqual(got.book, { rooftops: ['alley-one'] }); assert.equal(got.hunt, null); assert.equal(got.marks, null); assert.ok(got.tricks.includes('First Alley'), JSON.stringify(got.tricks));
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('kickline.progress') || '{}').v?.gaps ?? JSON.parse(localStorage.getItem('kickline.progress') || '{}').gaps ?? window.__kickline.prog.d.gaps), { rooftops: ['alley-one'] });
  assert.deepEqual(errors, []); console.log('gaps smoke ok', JSON.stringify({ n: book.n, toast: got.toast }));
} finally { await b.close(); srv.close(); }
