// The replay editor in the real game on a phone, upright and on its side: nothing cut off or under anything else, the cut it makes by itself,
// the strip under a finger, a cut, a camera and a speed for one shot, the picture really changing with them, and the video in another shape.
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
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  for (const [name, w, h] of [['upright', 412, 915], ['small', 360, 640], ['sideways', 800, 360]]) {
    const errors = [], page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }); page.on('pageerror', (e) => errors.push(e.stack || e.message)); await page.route('**/*', (rt) => (/^blob:|^data:/.test(rt.request().url()) || rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
    await page.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, coached: true, shadows: false, traffic: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); });
    await page.goto(`${origin}/index.html?app=android#harbor-plaza`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s.grounded, null, T);
    // ten seconds of skating on the tape, two airs in them, ending where the skater stands (a slow machine would take minutes to skate them)
    await page.evaluate(async () => {
      const K = window.__kickline, { snapRide } = await import('./src/replay.js'), s = K.s, at = { ...s.pos }, N = 600, T0 = K.g.time; K.replays.clear();
      for (let i = 0; i <= N; i++) { const u = i / 60, a = u > 2.5 && u < 3.3 ? (u - 2.5) / 0.8 : u > 6 && u < 7.2 ? (u - 6) / 1.2 : 0, f = snapRide(s, T0 + u); Object.assign(f, { pos: { x: at.x, y: at.y + 1.4 * Math.sin(Math.PI * a), z: at.z - 3 * (10 - u) }, vel: { x: 0, y: 0, z: 3 }, yaw: 0, grounded: !a }); K.replays.push(f); }
      K.g.time = T0 + 10; document.getElementById('tReplay').click();
    });
    await page.waitForFunction(() => window.__kickline.g.replay && document.getElementById('rEdit').offsetParent, null, T);
    const apart = await page.evaluate(() => { const b = (i) => document.getElementById(i).getBoundingClientRect(), a = b('rEdit'), c = b('rSave'); return { h: a.height, gap: Math.max(c.left - a.right, a.left - c.right, c.top - a.bottom, a.top - c.bottom), hint: document.getElementById('rTag').getBoundingClientRect().right - a.left, low: innerHeight - a.bottom }; }); assert.ok(apart.h >= 44 && apart.gap >= 4 && apart.low > 0, `${name}: ${JSON.stringify(apart)}`);
    await page.tap('#rEdit'); await page.waitForFunction(() => document.body.classList.contains('editing'), null, T);
    // every button whole, on the screen, 40 px and more, none on another, the words in them not cut
    const lay = await page.evaluate(() => { const box = document.getElementById('studio'), R = (e) => e.getBoundingClientRect(), all = [...box.querySelectorAll('button')], bad = []; for (const b of all) { const r = R(b); if (r.height < 40 || r.width < 32 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || b.scrollWidth > b.clientWidth) bad.push([b.id, r.width, r.height, b.scrollWidth, b.clientWidth]); for (const c of all) if (c !== b) { const q = R(c); if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1.5 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) bad.push([b.id, 'on', c.id]); } } return { bad, n: all.length, share: R(box).height / innerHeight, under: ['tools', 'rBars', 'rTag'].filter((i) => document.getElementById(i).offsetParent && document.getElementById(i).offsetWidth) }; });
    assert.deepEqual(lay.bad, [], name); assert.equal(lay.n, 18); assert.ok(lay.share < (h > w ? 0.46 : 0.5), `${name}: ${lay.share} of the screen`); assert.deepEqual(lay.under, []);
    const auto = await page.evaluate(() => { const E = window.__kickline.g.replay.edit; return { shots: E.shots, a: E.a, b: E.b, held: window.__kickline.g.replay.held, label: [...document.querySelectorAll('#stTape .sh')].map((e) => e.scrollWidth <= e.clientWidth) }; }); assert.ok(auto.shots.length >= 2 && auto.held && auto.b - auto.a > 4, JSON.stringify(auto)); assert.ok(auto.label.every(Boolean), 'labels fit their shots');
    // the finger on the strip: the moment under it, the camera of that shot
    const strip = await page.evaluate(() => { const r = document.getElementById('stTape').getBoundingClientRect(), E = window.__kickline.g.replay.edit; return { x: r.left, y: r.top + r.height / 2, w: r.width, from: E.from, to: E.to, a: E.a, b: E.b }; }), xOf = (t) => strip.x + ((t - strip.from) / (strip.to - strip.from)) * strip.w, mid = (strip.a + strip.b) / 2;
    await page.mouse.move(xOf(strip.a + 1), strip.y); await page.mouse.down(); await page.mouse.move(xOf(mid), strip.y, { steps: 3 }); await page.mouse.up(); const now = await page.evaluate(() => window.__kickline.g.replay.t); assert.ok(Math.abs(now - mid) < 0.06, `${now} for ${mid}`);
    // both ends move: later in, and further back than the clip began
    await page.mouse.move(xOf(strip.b) + 7, strip.y); await page.mouse.down(); await page.mouse.move(xOf(strip.b - 1), strip.y, { steps: 3 }); await page.mouse.up(); const cutEnd = await page.evaluate(() => window.__kickline.g.replay.edit.b); assert.ok(Math.abs(cutEnd - (strip.b - 1)) < 0.25, `${cutEnd} for ${strip.b - 1}`);
    // a cut here, one camera after the other: each a picture of its own
    const cams = await page.evaluate(async () => {
      const K = window.__kickline, r = K.g.replay, E = r.edit, tap = (id) => document.getElementById(id).click(), two = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))), out = {}; while (E.shots.length > 1) tap('stJoin'); r.seek((E.a + E.b) / 2); tap('stCut'); const at = E.shotAt(r.t); out.shots = E.shots.length; out.at = at; tap('stSp-0.25'); out.speed = [E.shots[0].speed, E.shots[1].speed]; out.cams = {};
      for (const id of ['filmer', 'fisheye', 'chase', 'tripod', 'drone', 'orbit', 'nose']) { tap(`stCam-${id}`); await two(); await two(); const c = K.scene.camera, d = K.g.replay.camera(K.world); out.cams[id] = { cam: E.shots[at].cam, off: Math.hypot(c.position.x - d.pos.x, c.position.y - d.pos.y, c.position.z - d.pos.z), fov: c.fov - d.fov, pos: [c.position.x, c.position.y, c.position.z], on: document.getElementById(`stCam-${id}`).getAttribute('aria-pressed') }; }
      out.first = E.shots[0].cam; return out;
    }); assert.equal(cams.shots, 2); assert.equal(cams.at, 1); assert.equal(cams.speed[1], 0.25); assert.notEqual(cams.speed[0], 0.25);
    for (const [id, c] of Object.entries(cams.cams)) { assert.equal(c.cam, id); assert.ok(c.off < 0.02 && Math.abs(c.fov) < 0.05 && c.on === 'true', `${id} ${JSON.stringify(c)}`); } const P = Object.values(cams.cams).map((c) => c.pos); for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(...P[i].map((v, k) => v - P[j][k])) > 0.2, `cameras ${i} and ${j} are two`);
    // the skater stands in the part of the picture the panel leaves free
    const seen = await page.evaluate(async () => { const K = window.__kickline, r = K.g.replay; document.getElementById('stCam-chase').click(); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); const c = K.scene.camera, f = K.replays.f.reduce((a, b) => (Math.abs(b.t - r.t) < Math.abs(a.t - r.t) ? b : a)), v = c.position.clone().set(f.pos.x, f.pos.y + 0.9, f.pos.z); c.updateMatrixWorld(); v.project(c); return { x: (v.x + 1) / 2, y: ((1 - v.y) / 2) * innerHeight, top: document.getElementById('studio').getBoundingClientRect().top }; }); assert.ok(seen.x > 0.15 && seen.x < 0.85 && seen.y > 20 && seen.y < seen.top - 20, `${name}: ${JSON.stringify(seen)}`);
    if (name === 'upright') {
      // a wide video from a phone held upright: played from the top, as long as the edit, the editor is back after it
      await page.evaluate(() => { const K = window.__kickline, E = K.g.replay.edit; E.trim(E.b - 1.6, E.b); for (const s of E.shots) s.speed = 1; while (!/16:9/.test(document.getElementById('stShape').textContent)) document.getElementById('stShape').click(); document.getElementById('stSave').click(); });
      await page.waitForFunction(() => document.body.classList.contains('filming'), null, T); assert.equal(await page.evaluate(() => document.getElementById('studio').offsetHeight), 0, 'no panel in the picture');
      await page.waitForFunction(() => document.querySelector('.modal:not(.hide) video') && document.querySelector('.modal:not(.hide) video').videoWidth, null, T); const v = await page.evaluate(() => { const q = document.querySelector('.modal:not(.hide) video'), K = window.__kickline; return { w: q.videoWidth, h: q.videoHeight, editing: document.body.classList.contains('editing'), held: K.g.replay.held, t: K.g.replay.t - K.g.replay.edit.a, filming: document.body.classList.contains('filming') }; });
      assert.ok(Math.abs(v.w / v.h - 16 / 9) < 0.03, JSON.stringify(v)); assert.ok(v.editing && v.held && !v.filming && Math.abs(v.t) < 0.05, JSON.stringify(v)); await page.evaluate(() => window.__kickline.closeAll());
    }
    await page.evaluate(() => document.getElementById('stPlay').click()); await page.waitForFunction(() => !window.__kickline.g.replay.held && window.__kickline.g.replay.progress > 0, null, T);
    await page.evaluate(() => document.getElementById('stDone').click()); await page.waitForFunction(() => !window.__kickline.g.replay && !document.body.classList.contains('editing') && window.__kickline.scene.camera.view?.enabled !== true, null, T); assert.deepEqual(errors, [], name); console.log('studio', name, JSON.stringify({ shots: auto.shots.map((s) => s.cam), share: +lay.share.toFixed(2) })); await page.close();
  }
} finally { await browser.close(); srv.close(); }
console.log('studio OK');
