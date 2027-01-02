// Shadow cache check on real WebGL (headless Chromium, software GL): with the level's shadows cached
// and only the rider redrawn each frame, every pixel matches three's own full shadow pass, the rider's
// shadow is really there, and the level is redrawn only when the shadow box moves a grid step.
// Run: npm run test:browser   (needs `playwright` + its Chromium; CI installs them, npm test does not)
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

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await page.addInitScript(() => {
    // medium: sun shadows on (1024 map), no post pass; fixed resolution so frames compare
    localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'medium', autoRes: false }));
    const T = Date.UTC(2026, 11, 18, 12), RealDate = Date;
    globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } };
  });
  await page.goto(`${origin}/#city`, { timeout: 180000 });
  await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play', null, { timeout: 300000 });
  // (the street goes up a piece a frame after you're in: compare two frames once it all stands)
  await page.waitForFunction(() => { const S = window.__kickline.scene; return S.shadowCache.stats.frames > 5 && !(S.townSteps && S.townSteps.length) && !S.leafSteps && !S.carsDue && !(S._ao && S._ao.u && (S._ao.work || S._ao.u.uKAOr.value.z < 1)) && !S.wearDue && !S.muralsDue && !S.laceDue; }, null, { timeout: 420000, polling: 500 }).catch(async (e) => { console.log('still waiting for', JSON.stringify(await page.evaluate(() => { const S = window.__kickline.scene; return { frames: S.shadowCache.stats.frames, steps: S.townSteps && S.townSteps.length, leaves: !!S.leafSteps, cars: S.carsDue, ao: S._ao && !!S._ao.work, wear: !!S.wearDue, murals: !!S.muralsDue }; }))); throw e; });
  // the web copies the kept shadows by blitting, the Android app by drawing: the same picture either way
  for (const byDraw of [false, true]) {
  const r = await page.evaluate((byDraw) => {
    const S = window.__kickline.scene, R = S.renderer, gl = R.getContext(), C = S.shadowCache;
    if (byDraw) { C.dispose(); C.byDraw = true; C.checks = 4; R.copyTextureToTexture = () => { throw new Error('a depth blit'); }; }
    // (cells.js cuts one mesh a frame, and leaves out far small things once it has: let it finish)
    let cuts = 0; while (S.cells.seen.size < S.L.children.length && cuts++ < 400) S.render();
    S.followShadow(S.skater.root.position); C.invalidate(); S.render();
    const W = R.domElement.width, H = R.domElement.height;
    const grab = () => { const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    const diff = (X, Y) => { let n = 0, mx = 0; for (let i = 0; i < X.length; i += 4) { const d = Math.max(Math.abs(X[i] - Y[i]), Math.abs(X[i + 1] - Y[i + 1]), Math.abs(X[i + 2] - Y[i + 2])); if (d > 2) n++; if (d > mx) mx = d; } return { px: n, max: mx }; };
    // the sky's clouds drift with performance.now(): hold the clock still so frames compare exactly
    const realNow = performance.now.bind(performance), t0 = realNow(); performance.now = () => t0;
    const out = { cuts, size: [W, H], shadows: R.shadowMap.enabled && S.sun.castShadow, enabled: C.enabled, steps: [] };
    const root = S.skater.root, p0 = root.position.clone();
    for (const dx of [0, 0.5, 1.1, 1.9]) {
      root.position.set(p0.x + dx, p0.y, p0.z - dx * 0.4); root.updateMatrixWorld(true);
      S.render(); const cached = grab();
      C.enabled = false; S.render(); const full = grab(); C.enabled = true;
      out.steps.push(diff(cached, full));
    }
    // the rider's shadow is really drawn by the overlay: turning it off changes the frame
    const caster = root.userData.rider.caster;
    S.render(); const withRider = grab();
    caster.visible = false; S.render(); const without = grab(); caster.visible = true;
    out.riderShadow = diff(withRider, without);
    // standing still: no level redraws; moving the box a full grid step: exactly one
    root.position.copy(p0); S.render();
    const r0 = C.stats.refreshes; for (let i = 0; i < 10; i++) S.render();
    out.stillRedraws = C.stats.refreshes - r0;
    const step = (S.sun.shadow.camera.right - S.sun.shadow.camera.left) / S.sun.shadow.mapSize.x * 192;
    // (the camera sees the park from high up, so the edge of the old and the new box are both in the picture)
    const cp = S.camera.position.clone(), cq = S.camera.quaternion.clone();
    S.camera.position.set(p0.x + 6, p0.y + 45, p0.z + 38); S.camera.lookAt(p0.x + 6, p0.y, p0.z); S.camera.updateMatrixWorld();
    // (from up there more is in the picture, and some of it is decided a picture later: until two in a row are the same)
    S.render(); let before = grab(); for (let i = 0, was; i < 30 && (!was || diff(was, before).px); i++) { was = before; S.render(); before = grab(); }
    // (across the light: a step along x alone may stay on the same square of its grid, by where you happen to stand)
    const o = S.sunOffset || S.sun.position.clone().sub(S.sun.target.position), far = step * 1.1 / Math.hypot(o.x, o.z);
    S.followShadow({ x: p0.x - o.z * far, y: p0.y, z: p0.z + o.x * far }); S.render();
    out.during = diff(before, grab());                          // still the old box, not half a new one
    out.slices = C.job ? C.job.slices.length : 0;
    let guard = 0; while ((C.job || C.due) && guard++ < 60) S.render();
    out.frames = guard; out.swaps = C.stats.swaps; const slid = grab();
    C.enabled = false; S.render(); out.slid = diff(slid, grab()); C.enabled = true; C.invalidate(); S.render();
    out.moveRedraws = C.stats.refreshes - r0 - 1;               // (the one asked for on the line above)
    // the sun creeping on is a slide too; a teleport redraws at once
    S.sunOffset = S.sunOffset.clone().applyAxisAngle({ x: 0, y: 1, z: 0 }, 0.004); S.followShadow(p0); S.render(); guard = 0;
    while ((C.job || C.due) && guard++ < 60) S.render();
    const sun = grab(); C.enabled = false; S.render(); out.sun = diff(sun, grab()); C.enabled = true; C.invalidate(); S.render();
    const r1 = C.stats.refreshes; S.followShadow({ x: p0.x + 60, y: p0.y, z: p0.z }); S.render(); out.teleport = C.stats.refreshes - r1;
    { // (and draws all of it: also what the picture leaves out, behind you and behind houses)
      const a = grab(), put = S.cells.town.filter((q) => !q.on).length; C.enabled = false; S.render(); out.jumped = { ...diff(a, grab()), put }; C.enabled = true; C.invalidate(); S.render();
    }
    S.camera.position.copy(cp); S.camera.quaternion.copy(cq);
    out.enabledAfter = C.enabled;
    performance.now = realNow;
    return out;
  }, byDraw);
  console.log(byDraw ? 'by drawing' : 'by blitting', JSON.stringify({ size: r.size, cuts: r.cuts, steps: r.steps, riderShadow: r.riderShadow, slices: r.slices, slid: r.slid, sun: r.sun, jumped: r.jumped }));
  assert.equal(r.shadows, true, 'medium quality has sun shadows');
  // the even part of the sky's light (skynine.js): nine numbers come back from the graphics chip, and the picture is the one it was
  await page.waitForFunction(() => window.__kickline.scene.probe.sh.coefficients[0].y > 0, null, { timeout: 300000 });
  const nine = await page.evaluate(() => {
    const sc = window.__kickline.scene, gl = sc.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, n = sc.probe.sh.toArray(), now = performance.now, at = now.call(performance); sc.renderer.setRenderTarget(null);
    performance.now = () => at; const shot = (set) => { sc.probe.sh.fromArray(set); sc.render(); sc.render(); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    const a = shot(new Array(27).fill(0)), b = shot(n), c = shot(n.map((v) => v * 2)); performance.now = now; sc.probe.sh.fromArray(n);
    const off = (p, q) => { let s = 0, far = 0; for (let i = 0; i < p.length; i++) { const d = Math.abs(p[i] - q[i]); s += d; if (d > 3) far++; } return { mean: s / p.length, far: far / p.length }; }; return { same: off(a, b), twice: off(b, c) };
  });
  assert.ok(nine.same.mean < 0.3 && nine.same.far < 0.002, `the nine numbers light the park as the picture of the sky does: ${JSON.stringify(nine)}`); assert.ok(nine.twice.mean > 1, `and they are what lights it: ${JSON.stringify(nine)}`);
  console.log('sky light', JSON.stringify(nine));
  assert.equal(r.enabled, true, 'shadow cache running');
  for (const s of r.steps) assert.ok(s.px === 0, `cached frame differs from the full shadow pass: ${JSON.stringify(r.steps)}`);
  assert.ok(r.jumped.px <= 8, `after a jump the shadows are all there: ${JSON.stringify(r.jumped)}`);
  assert.ok(r.riderShadow.px > 20, `rider shadow drawn (${r.riderShadow.px} px)`);
  assert.equal(r.stillRedraws, 0, 'no level redraws while the box stays put');
  assert.equal(r.moveRedraws, 0, 'the box moving on never redraws the whole level in one frame');
  assert.ok(r.slices >= 2 && r.swaps >= 1, `it is drawn in slices (${r.slices}) and swapped in (${r.swaps})`);
  assert.ok(r.during.px <= 8, `until then the old shadows stay exactly as they were ${JSON.stringify(r.during)}`);
  // (all but a few pixels of 130,000: the slices and three's own pass are two programs, which round the last bit differently.
  // Some 60 to 100 texels of the million, along edges, have always come out one way or the other; Dec 25 2026 two of them
  // were in this picture for the first time, on a post of a bus shelter)
  assert.ok(r.slid.px <= 8 && r.slid.max < 100, `the swapped-in shadows match a full shadow pass ${JSON.stringify(r.slid)}`);      // (of 129,600: a few on the edge of a shadow round the other way; a slice left out is hundreds, and dark)
  assert.ok(r.sun.px <= 8 && r.sun.max < 100, `also when the sun moved ${JSON.stringify(r.sun)}`);
  assert.equal(r.teleport, 1, 'a teleport redraws at once');
  assert.equal(r.enabledAfter, true);
  }
  // battery: with a menu open the paused scene is drawn at 15 fps, and full rate again once it closes
  const draws = await page.evaluate(async () => {
    // count draw requests without drawing, so software GL's frame rate doesn't hide the cap
    const S = window.__kickline.scene, r0 = S.render; let n = 0;
    S.render = function () { n++; };
    const count = async (ms) => { n = 0; const t = performance.now(); await new Promise((r) => setTimeout(r, ms)); return n * 1000 / (performance.now() - t); };
    const free = await count(1500);
    const m = document.querySelector('.modal.hide'); m.classList.remove('hide');
    const menu = await count(2000);
    m.classList.add('hide');
    const back = await count(1500);
    // the frame-rate cap setting, picked the way a player does
    const sel = document.getElementById('sFps'), pick = (v) => { sel.value = v; sel.dispatchEvent(new Event('input')); };
    const capDefault = sel.value;
    pick('30'); const capped = await count(2000);
    pick('0'); const uncapped = await count(1500);
    pick('auto'); const auto = await count(1500);
    // the battery saver: 30 a second too, and the game behind it keeps real time, with fewer pixels
    const K = window.__kickline, sv = document.getElementById('sSaver'), turn = (on) => { sv.checked = on; sv.dispatchEvent(new Event('input')); }, pr0 = S.rung && S.rung.pr;
    turn(true); const t0 = K.g.time, c0 = performance.now(), saver = await count(2000), pace = (K.g.time - t0) * 1000 / (performance.now() - c0), prS = S.rung && S.rung.pr;
    turn(false); const after = await count(1500), prBack = S.rung && S.rung.pr;
    S.render = r0;
    return { saver: +saver.toFixed(1), pace: +pace.toFixed(3), pr: [pr0, prS, prBack], after: +after.toFixed(1), free: +free.toFixed(1), menu: +menu.toFixed(1), back: +back.toFixed(1), capDefault, capped: +capped.toFixed(1), uncapped: +uncapped.toFixed(1), auto: +auto.toFixed(1) };
  });
  assert.ok(draws.menu <= 16.5, `menu draws ${draws.menu}/s`);
  assert.ok(draws.menu >= 5, `menu still redraws (${draws.menu}/s)`);
  assert.ok(draws.free > 25 && draws.back > 25, `full rate while playing ${JSON.stringify(draws)}`);
  assert.equal(draws.capDefault, 'auto', 'adaptive frame rate by default');
  assert.ok(draws.capped > 26 && draws.capped < 31.5, `30 fps cap draws ${draws.capped}/s`);
  assert.ok(draws.uncapped > 50, `cap off: back to every refresh (${draws.uncapped}/s)`);
  assert.ok(draws.auto > 50, `auto on a 60 Hz screen: every refresh (${draws.auto}/s)`);
  assert.ok(draws.saver > 26 && draws.saver < 31.5, `saving battery draws ${draws.saver}/s`);
  assert.ok(Math.abs(draws.pace - 1) < 0.06, `the game keeps real time while it saves (${draws.pace})`);
  assert.ok(!draws.pr[0] && draws.pr[1] === 0.75 && !draws.pr[2], `three quarters as many pixels each way, also with a fixed picture, and all of them after it ${draws.pr}`); assert.ok(draws.after > 50, `and full rate after it (${draws.after}/s)`);
  assert.deepEqual(errors, [], 'no page errors');
  console.log('idle draws', JSON.stringify(draws));
  console.log('shadow smoke ok');
} finally {
  await browser.close();
  srv.close();
}
