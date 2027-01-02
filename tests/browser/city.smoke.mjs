// Kickline City as the offline phone app shows it: no network, a phone's screen. The streets come alive (cars and
// people), the lamps light the ground at night, Titan Mega starts in the open, and a frame draws only what's in view.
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
const origin = `http://127.0.0.1:${srv.address().port}`, errors = [];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 320 }, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await page.addInitScript(() => localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 3, autoRes: false, coached: true, cityMood: 'golden' })));
  const play = async (id) => { await page.goto(`${origin}/index.html?app=android#${id}`, { timeout: 180000 }); await page.waitForFunction((q) => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.level.spot.id === q, id, { timeout: 300000 }); };

  await play('harbor-plaza');
  await page.waitForFunction(() => { const k = window.__kickline; return k.cars && k.cars.cars.length >= 8 && k.folk && k.folk.folk.length >= 8 && k.cars.cars.some((c) => c.v > 1); }, null, { timeout: 300000 });
  // the streets are filled in one kind of thing a frame after the first picture; all of them are there soon after
  await page.waitForFunction(() => window.__kickline.scene.townSteps.length === 0, null, { timeout: 300000 });
  const S = await page.evaluate(() => {
    const k = window.__kickline, sc = k.scene, cam = sc.camera, gl = sc.renderer.getContext();
    // the ground under a lamp, and 14 m from any lamp, straight from above
    const L = k.level.town.lamps, off = (x, z) => Math.min(...L.map((l) => Math.hypot(l.x + l.ax * 1.8 - x, l.z + l.az * 1.8 - z)));
    const shot = (x, z) => {
      cam.position.set(x, 5, z + 0.01); cam.lookAt(x, 0, z); cam.updateMatrixWorld(true); sc.render();
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(40 * 40 * 4); gl.readPixels((w >> 1) - 20, (h >> 1) - 20, 40, 40, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px.reduce((a, v, i) => a + (i % 4 < 3 ? v : 0), 0) / 4800;
    };
    const lit = L.find((l) => Math.abs(l.x + 83) < 9 && Math.abs(l.z) < 200), at = { x: lit.x + lit.ax * 1.8, z: lit.z + lit.az * 1.8 };
    let dark = null; for (let z = -180; z < 180 && !dark; z += 2) if (off(-81, z) > 13) dark = { x: -81, z };
    const under = (m) => { sc.setMood(m); return { lamp: shot(at.x, at.z), dark: shot(dark.x, dark.z) }; };
    const night = under('night'), day = under('day');
    return { night, day, cars: k.cars.cars.length, people: k.folk.folk.length };
  });
  // (measured against the same two places by day, so shade and paving cancel out)
  const gain = (S.night.lamp / S.night.dark) / (S.day.lamp / S.day.dark);
  assert.ok(gain > 1.5, `lamps light the street at night and are off by day: ${gain.toFixed(2)}x ${JSON.stringify(S)}`);

  // a street spot: riding onto it says so, it is on the city map from then on, and its trick makes it yours
  await play('harbor-plaza');
  const F = await page.evaluate(async () => {
    const k = window.__kickline, P = k.level.world.pockets, p = P.find((q) => q.id === 'red-curb'), frame = () => new Promise((ok) => requestAnimationFrame(ok)), said = () => document.getElementById('toast').textContent;
    const before = { ...k.prog.d.pockets }; k.s.pos.x = p.center[0]; k.s.pos.z = p.center[1]; k.s.vel.x = k.s.vel.z = 0; await frame(); await frame(); await frame();
    return { before, found: { ...k.prog.d.pockets }, said: said(), hud: document.getElementById('hSpot').textContent, drawn: !!k.scene.L.getObjectByName('pocket') || k.scene.townSteps.length > 0 };
  });
  assert.deepEqual(F.before, {}); assert.deepEqual(F.found, { 'red-curb': 1 }); assert.match(F.said, /Found Red Curb Lot · 1 of 9/); assert.equal(F.hud, 'Red Curb Lot'); assert.ok(F.drawn, 'drawn');

  await play('titan-mega');
  const T = await page.evaluate(() => {
    const k = window.__kickline, sc = k.scene, sp = k.level.spot.start, all = [...k.level.blocks.near, ...k.level.blocks.ring];
    sc.render(); const tris = sc.renderer.info.render.triangles;
    return { tris, within: all.filter((b) => Math.abs(b.x - sp.x) < b.sx / 2 + 6 && Math.abs(b.z - sp.z) < b.sz / 2 + 6).length };
  });
  assert.equal(T.within, 0, 'nothing built on or against the start of Titan Mega');
  assert.ok(T.tris < 1000000, `only what is in view is drawn: ${T.tris} triangles (it was 1.65 million)`);
  // rain: held on it is wet, drops fall and the first drop never stalls the game; held clear it is dry again. The app asks nobody for the weather.
  const asked = []; page.on('request', (r) => { if (/open-meteo/.test(r.url())) asked.push(r.url()); });
  await page.addInitScript(() => localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'high', appQ: 3, autoRes: false, coached: true, cityMood: 'golden', weather: 'live' })));
  await page.goto(`${origin}/package.json`, { timeout: 180000 }); await play('harbor-plaza'); await page.waitForFunction(() => window.__kickline.scene.townSteps.length === 0, null, { timeout: 300000 });
  const W = await page.evaluate(() => {
    const sc = window.__kickline.scene, gl = sc.renderer.getContext(), px = new Uint8Array(4); window.requestAnimationFrame = () => 0;
    const draw = () => { sc.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return { rain: !!(sc.rainFall && sc.rainFall.visible), programs: sc.renderer.info.programs.length }; };
    const top = () => { const h = sc.renderer.domElement; sc.render(); const q = new Uint8Array(4); gl.readPixels(h.width >> 1, h.height - 4, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, q); return [...q]; };
    const go = (w, s) => { let worst = 0; for (let i = 0; i < s * 10; i++) { const t = performance.now(); sc.stepWeather(0.1, w); worst = Math.max(worst, performance.now() - t); } return worst; };
    const dry = draw(), blue = top(), still = { ...sc.weather }, stall = go({ rain: 0.85, grey: 1 }, 60), wet = draw(), grey = top(), at = { ...sc.weather }; go({ rain: 0, grey: 0 }, 140); const after = draw();
    return { dry, blue, still, stall, wet, grey, at, after, last: { ...sc.weather }, back: top() };
  });
  assert.equal(W.still.rain, 0, 'dry when you get there'); assert.equal(W.at.wet, 1); assert.ok(W.at.rain > 0.8, JSON.stringify(W.at));
  assert.ok(W.wet.rain && !W.dry.rain, 'drops fall'); assert.ok(W.wet.programs <= W.dry.programs + 2, `the wet look is no new shader for every material: ${JSON.stringify(W)}`);
  assert.equal(W.after.rain, false, 'and none once it is over'); assert.deepEqual([W.last.rain, W.last.wet, W.last.grey], [0, 0, 0]); assert.ok(W.back.every((v, i) => Math.abs(v - W.blue[i]) < 9), `the sky is as it was, but for the drifting clouds: ${W.back} was ${W.blue}`);
  assert.ok(W.blue[2] - W.blue[0] > W.grey[2] - W.grey[0] + 8, `the sky goes grey: ${W.blue} then ${W.grey}`); assert.ok(W.stall < 250, `coming on to rain takes no pause: ${W.stall.toFixed(0)} ms`); assert.deepEqual(asked, [], 'the app asks nobody');
  // Medium: the cars near you
  await page.addInitScript(() => localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'medium', appQ: 3, autoRes: false, coached: true, cityMood: 'day' })));
  await page.goto(`${origin}/package.json`, { timeout: 180000 }); await play('harbor-plaza'); await page.waitForFunction(() => { const s = window.__kickline.scene; return s.townSteps.length === 0 && s.nearCars; }, null, { timeout: 300000 });
  const C = await page.evaluate(() => {
    const sc = window.__kickline.scene, cam = sc.camera, gl = sc.renderer.getContext(); window.requestAnimationFrame = () => 0;
    // (time stands still between two pictures: leaves sway and traffic lights change, 40 pixels of it on Dec 25 2026)
    const t = performance.now(), d = Date.now(); performance.now = () => t; Date.now = () => d;
    // a parked car close by is the proper one and not the plain one as well; from up over the street further on it is the plain one
    const count = (o) => { const was = o.map((m) => m.visible), all = shotOf(); o.forEach((m) => { m.visible = false; }); const less = shotOf(); o.forEach((m, i) => { m.visible = was[i]; }); let d = 0; for (let i = 0; i < all.length; i += 4) if (Math.abs(all[i] - less[i]) + Math.abs(all[i + 1] - less[i + 1]) + Math.abs(all[i + 2] - less[i + 2]) > 30) d++; return d / (all.length / 4); };
    const shotOf = () => { sc.render(); const px = new Uint8Array(120 * 120 * 4); gl.readPixels((gl.drawingBufferWidth >> 1) - 60, (gl.drawingBufferHeight >> 1) - 60, 120, 120, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
    const N = sc.nearCars, q = sc.carList.find((c) => Math.hypot(c.x, c.z) < 120), near = [N.body, N.dark]; sc.people.root.visible = sc.traffic.root.visible = false;
    const plain = []; sc.L.traverse((o) => { if (o.isInstancedMesh && !near.includes(o) && o.geometry.attributes.aPos) plain.push(o); });
    const from = (d, up) => { const e = q.m.elements; cam.position.set(q.x + e[8] / 4.6 * d, up, q.z + e[10] / 4.6 * d); cam.lookAt(q.x, 0.7, q.z); cam.updateMatrixWorld(true); sc.render(); return { near: count(near), plain: count(plain) }; };
    return { close: from(6, 1.6), away: from(45, 40) };
  });
  assert.ok(C.close.near > 0.3 && C.close.plain < 0.02, `a car close by is the detailed one: ${JSON.stringify(C)}`); assert.ok(C.away.near < 0.002 && C.away.plain > 0.002, `and the plain one from far away: ${JSON.stringify(C)}`);
  assert.deepEqual(errors, [], 'no page errors');
  console.log('city smoke ok', JSON.stringify({ lamps: +gain.toFixed(2), rainStall: Math.round(W.stall), cars: S.cars, people: S.people, ...T, near: +C.close.near.toFixed(2) }));
} finally {
  await browser.close();
  srv.close();
}
