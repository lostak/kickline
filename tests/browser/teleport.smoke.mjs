// The map you tap to go somewhere, and menus that hold you still without taking your speed (Bradley, Dec 24 2026),
// on a desktop and on a Pixel 10 both ways up:
// 1. Map opens (button, X), nothing of it lies under a system bar, a tap puts you at that point, a drag or a pinch doesn't;
// 2. it takes a running timed line off the clock;
// 3. rolling, in the air and on foot: every menu, card and map holds you exactly where you are, and closing it carries on
//    at the same speed;
// 4. story mode (app): only where you've been, and still there after a reload.
// The game draws only the frames looked at. Run: node tests/browser/teleport.smoke.mjs (TP_SHOTS=dir keeps pictures)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), SHOTS = process.env.TP_SHOTS || '';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => {
  const p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  try { const f = p.endsWith('/') ? p + 'index.html' : p, b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, ok));
const BASE = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const VIEWS = {
  desktop: { w: 1280, h: 800, in: { sat: 0, sab: 0, sal: 0, sar: 0 }, url: '#harbor-plaza' },
  portrait: { w: 412, h: 923, touch: true, in: { sat: 48, sab: 24, sal: 0, sar: 0 }, url: '?app=android&q=low' },
  landscape: { w: 923, h: 412, touch: true, in: { sat: 0, sab: 24, sal: 48, sar: 48 }, url: '?app=android&q=low' },
};
const only = process.argv[2];
for (const [name, view] of Object.entries(VIEWS)) {
  if (only && only !== name) continue;
  const errs = [], c = await browser.newContext({ viewport: { width: view.w, height: view.h }, isMobile: !!view.touch, hasTouch: !!view.touch, deviceScaleFactor: SHOTS ? 2 : 1 });
  const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', (e) => errs.push(String(e.stack || e)));
  await c.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await p.addInitScript((ins) => {
    if (!localStorage.getItem('kickline.seen2')) { localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', sound: false, traffic: false, fpsCap: 'auto', fpsCapV: 2, units: 'kmh', steer: 1, fov: 72, beacons: true })); }
    addEventListener('DOMContentLoaded', () => { for (const [k, v] of Object.entries(ins)) document.documentElement.style.setProperty('--' + k, v + 'px'); });
  }, view.in);
  const start = async () => {
    await p.waitForFunction(() => !!window.__kickline);
    await p.evaluate(() => { const S = __kickline.scene, r = S.render.bind(S); window.__draw = 0; S.render = () => { if (window.__draw > 0) { r(); window.__draw--; } }; });
  };
  const press = (sel) => (view.touch ? p.tap(sel) : p.click(sel));
  const shot = async (n) => { if (!SHOTS) return; await p.evaluate(() => { window.__draw = 2; }); await p.waitForTimeout(900); await p.screenshot({ path: `${SHOTS}/${name}-${n}.png` }); };
  const placed = async (sel) => {
    const bad = await p.evaluate(([q, ins]) => { const e = document.querySelector(q), b = e.getBoundingClientRect(), t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return b.width > 0 && b.left >= ins.sal - 0.5 && b.top >= ins.sat - 0.5 && b.right <= innerWidth - ins.sar + 0.5 && b.bottom <= innerHeight - ins.sab + 0.5 && (e.contains(t) || t.contains(e)) ? '' : JSON.stringify([b, t && t.id]); }, [sel, view.in]);
    assert.equal(bad, '', `${name}: ${sel} in reach`);
  };
  const me = () => p.evaluate(() => { const s = __kickline.s; return { x: s.pos.x, y: s.pos.y, z: s.pos.z, v: Math.hypot(s.vel.x, s.vel.y, s.vel.z), walk: !!s.walk, bail: s.bail }; });
  const spot = (x, z) => p.evaluate(([a, b]) => { const [u, v] = __kickline.area.v.toScreen(a, b), r = document.getElementById('areaC').getBoundingClientRect(); return [r.left + u, r.top + v]; }, [x, z]);
  const hit = async ([x, y]) => (view.touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
  const shut = () => p.evaluate(() => document.getElementById('area').classList.contains('hide'));
  await p.goto(BASE + view.url, { timeout: 180000 }); await start();
  if (view.touch) await p.evaluate(() => __kickline.openCity('harbor-plaza'));
  await p.waitForFunction(() => __kickline.g.view === 'play');

  // ---- the map ----
  await placed('#tArea'); await press('#tArea'); await placed('#area [data-close]'); await placed('#areaTitle');
  assert.ok(await p.evaluate(() => { const a = document.getElementById('areaTitle').parentElement.getBoundingClientRect(), b = document.querySelector('#area [data-close]').getBoundingClientRect(); return a.right <= b.left; }));
  const was = await me(); await shot('map');
  // a drag moves the map, not you
  await p.evaluate(() => { const v = __kickline.area.v; v.k *= 2; v.keep(); __kickline.area.draw(); });
  const mid = [view.w / 2, view.h * 0.6], seen = await p.evaluate(() => [__kickline.area.v.x, __kickline.area.v.z]);
  if (!view.touch) { await p.mouse.move(...mid); await p.mouse.down(); await p.mouse.move(mid[0] - 60, mid[1] - 30, { steps: 4 }); await p.mouse.up(); await p.mouse.wheel(0, -200); }
  else {
    const cdp = await c.newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await T('touchStart', [mid]); for (let i = 1; i <= 4; i++) await T('touchMove', [[mid[0] - 15 * i, mid[1] - 8 * i]]); await T('touchEnd', []);
    // two fingers, the second one hardly moving, lifted one after the other: still not a tap
    await T('touchStart', [mid]); await T('touchStart', [mid, [mid[0] + 60, mid[1]]]); await T('touchMove', [mid, [mid[0] + 90, mid[1]]]); await T('touchEnd', [mid]); await T('touchEnd', []);
  }
  assert.ok(!await shut(), 'still open after dragging and zooming'); const now = await p.evaluate(() => [__kickline.area.v.x, __kickline.area.v.z]); assert.ok(Math.hypot(now[0] - seen[0], now[1] - seen[1]) > 5, 'the map moved');
  assert.deepEqual([(await me()).x, (await me()).z], [was.x, was.z], 'you did not');
  // a tap: there
  await p.evaluate(() => { __kickline.g.line.next = 2; __kickline.g.line.running = true; const w = __kickline.world; __kickline.area.v.fit(innerWidth, innerHeight, w.size); __kickline.area.draw(); });
  await hit(await spot(60, 60)); await p.waitForFunction(() => document.getElementById('area').classList.contains('hide'));
  const there = await me(); assert.ok(Math.hypot(there.x - 60, there.z - 60) < 14, `landed at ${there.x.toFixed(1)}, ${there.z.toFixed(1)}`); assert.ok(there.bail <= 0);
  assert.deepEqual(await p.evaluate(() => [__kickline.g.line.off, __kickline.g.line.next]), [true, 2], 'the timed line is off the clock');
  await p.waitForTimeout(400); assert.equal(await p.evaluate(() => __kickline.g.line.next), 2); await shot('there');
  if (!view.touch) { await p.keyboard.press('KeyX'); assert.ok(!await shut()); await p.keyboard.press('KeyX'); assert.ok(await shut(), 'X opens and closes it'); await p.keyboard.press('KeyX'); await p.keyboard.press('Escape'); assert.ok(await shut()); }

  // ---- a menu holds you where you are ----
  const speedKept = async (what, openIt, closeIt, set) => {
    await p.evaluate(set); await p.waitForTimeout(60); await openIt();
    await p.waitForFunction(() => __kickline.paused()); await p.waitForTimeout(80);
    const a = await me(); await p.waitForTimeout(700); const b = await me();
    assert.ok(a.v > 2, `${what}: was moving ${a.v}`); assert.deepEqual(b, a, `${what}: not a millimetre while it is open`);
    // the first step after it closes starts from that speed
    await p.evaluate(() => { const s = __kickline.s; window.__first = null; const v = Math.hypot(s.vel.x, s.vel.y, s.vel.z), x = s.pos.x, z = s.pos.z, y = s.pos.y, t = () => { if (Math.hypot(s.pos.x - x, s.pos.y - y, s.pos.z - z) > 0) window.__first = { before: v, after: Math.hypot(s.vel.x, s.vel.y, s.vel.z) }; else requestAnimationFrame(t); }; requestAnimationFrame(t); });
    await closeIt(); await p.waitForFunction(() => !!window.__first); const f = await p.evaluate(() => window.__first);
    assert.ok(Math.abs(f.after - f.before) < 0.8, `${what}: ${f.before.toFixed(2)} m/s before, ${f.after.toFixed(2)} after`);
  };
  const roll = () => { const K = __kickline, s = K.s; K.openCity('harbor-plaza'); s.pos = { x: -60, y: K.world.height(-60, 60), z: 60 }; s.yaw = 0; s.vel = { x: 0, y: 0, z: 6 }; s.walk = null; };
  const fly = () => { const K = __kickline, s = K.s; K.openCity('harbor-plaza'); s.pos = { x: -60, y: 6, z: 60 }; s.yaw = 0; s.vel = { x: 0, y: 5, z: 6 }; s.grounded = false; s.air = { t: 0, spin: 0, startY: 0, maxY: 6, popped: true, flips: [], grabs: [], vert: false, fakie: false }; };
  const close = () => p.evaluate(() => { document.querySelector('.modal:not(.hide) [data-close]').click(); });
  await speedKept('map', () => p.evaluate(() => document.getElementById('tArea').click()), close, roll);
  await speedKept('map in the air', () => p.evaluate(() => document.getElementById('tArea').click()), close, fly);
  for (const id of ['tMoves', 'tHelp', 'tPhoto']) await speedKept(id, () => p.evaluate((q) => document.getElementById(q).click(), id), () => p.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide'))), roll);
  if (view.touch) await speedKept('More', () => p.evaluate(() => document.getElementById('tMore').click()), () => p.evaluate(() => document.getElementById('tMore').click()), roll);
  // a trick key pressed over a menu does nothing later
  if (!view.touch) { await p.evaluate(roll); await p.keyboard.press('KeyX'); await p.keyboard.press('KeyJ'); await p.keyboard.press('KeyX'); await p.waitForTimeout(200); assert.ok(!await p.evaluate(() => __kickline.s.flip || __kickline.s.flipBuf), 'no flip waiting'); }

  // ---- story mode ----
  if (view.touch) {
    const settled = () => p.waitForFunction(() => { const S = __kickline.story; return S.on && !S.frozen; });
    const storyMap = async () => { await settled(); await p.tap('#tCity'); await placed('#stNote'); };
    const at = (x, z) => p.evaluate(([a, b]) => { const r = document.getElementById('stMapC').getBoundingClientRect(), m = Math.min(r.width, r.height); return [r.left + (r.width - m) / 2 + (a + 250) / 500 * m, r.top + (r.height - m) / 2 + (b + 250) / 500 * m]; }, [x, z]);
    await p.evaluate(() => __kickline.openStory()); await p.waitForFunction(() => !!__kickline.story.cine); await p.waitForFunction(() => !__kickline.story.fading); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled();
    assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('tArea')).display), 'none', 'one map button, not two');
    await storyMap(); await shot('story-map'); const a = await me();
    await p.touchscreen.tap(...await at(180, -160)); assert.match(await p.textContent('#stNote'), /haven't been there yet/); await placed('#stNote'); await shot('story-no');
    assert.deepEqual([(await me()).x, (await me()).z], [a.x, a.z], 'you stay where you are');
    assert.ok(await p.evaluate(() => !document.getElementById('stMap').classList.contains('hide')));
    // people live where you haven't been: no shortcut to them either
    assert.deepEqual(await p.evaluate(() => { const S = __kickline.story; return [...document.querySelectorAll('#stSide [data-who], #stSide [data-job]')].filter((b) => { const id = b.dataset.who || S.log.find(b.dataset.job).giver, q = S.view.at(id); return !S.been.has(q.x, q.z); }).length; }), 0);
    // skate somewhere, come back, and it's open
    await p.evaluate(() => { __kickline.story.d.toast(''); document.getElementById('stMap').classList.add('hide'); const s = __kickline.s; for (const [x, z] of [[-61, 90], [-61, 70]]) { s.pos = { x, y: __kickline.world.height(x, z), z }; s.vel = { x: 0, y: 0, z: 0 }; } }); await p.waitForFunction(() => __kickline.story.been.has(-61, 70));
    await p.evaluate(() => { const S = __kickline.story; S.armed = false; S.put({ x: -30, z: 0, yaw: 0, speed: 0 }); }); await storyMap(); await p.touchscreen.tap(...await at(-61, 70));
    await p.waitForFunction(() => { const s = __kickline.s; return Math.hypot(s.pos.x + 61, s.pos.z - 70) < 12; }); await settled(); await shot('story-there');
    // not through a race
    await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('job-block')); }); await p.waitForFunction(() => __kickline.story.run && __kickline.story.run.live); await storyMap(); await p.touchscreen.tap(...await at(-61, 70)); assert.match(await p.textContent('#stNote'), /middle of this one/);
    await p.evaluate(() => { document.getElementById('stMap').classList.add('hide'); __kickline.story.quit(); __kickline.story.save(); });
    await p.reload({ timeout: 180000 }); await start(); await p.evaluate(() => __kickline.openStory()); await p.waitForFunction(() => !!__kickline.story.been); assert.deepEqual(await p.evaluate(() => [__kickline.story.been.has(-61, 70), __kickline.story.been.has(180, -160)]), [true, false], 'the save remembers');
  }
  assert.deepEqual(errs, [], 'no page errors'); console.log(name + ': ok'); await c.close();
}
await browser.close(); srv.close();
