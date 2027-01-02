// Traffic smoke test: a real park's streets on a phone, offline from its baked map. Cars start after the
// park is up, move, and are on the screen; one stops for a rider standing in its lane; one that can't
// knocks them down; people walk the sidewalks and jump back from a skater; holding GRAB behind a bumper gives a tow that scores; the setting takes them away.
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 823 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await ctx.addInitScript(() => {
    localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false }));
    localStorage.setItem('kickline.seen2', JSON.stringify({ v: true })); localStorage.setItem('kickline.tutorial', JSON.stringify({ v: true }));
  });
  const page = await ctx.newPage(), k = (f, a) => page.evaluate(f, a);
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.goto(`${origin}/#coleman`, { waitUntil: 'commit', timeout: 180000 });
  await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.cars, null, { timeout: 300000 });
  // they drive, in a handful of draw calls
  const a = await k(() => window.__kickline.cars.cars.filter((c) => !c.bike).map((c) => [c.x, c.z]));
  assert.ok(a.length >= 8 && a.length <= 12, `${a.length} cars on Low`);
  await page.waitForFunction((was) => window.__kickline.cars.cars.slice(0, was.length).filter((c, i) => Math.hypot(c.x - was[i][0], c.z - was[i][1]) > 5).length >= 4, a, { timeout: 300000 });
  const draw = await k(() => { const t = window.__kickline.scene.traffic; return { meshes: t.root.children.filter((m) => m !== t.bus.body && m !== t.bus.glass && !/^bike/.test(m.name) && !(t.close && (m === t.close.body || m === t.close.dark))).length, close: t.close ? [t.close.body, t.close.dark].filter((m) => m.visible !== m.count > 0 || m.count > 3).length : 0, n: t.body.count, cars: window.__kickline.cars.cars.filter((c) => !c.bike).length, buses: window.__kickline.cars.cars.filter((c) => c.bus).length, drawn: [t.bus.body.count, t.bus.glass.count] }; });
  assert.ok(draw.meshes <= 5 && draw.n === draw.cars, JSON.stringify(draw)); assert.equal(draw.close, 0, 'the good ones: only those beside you, else not drawn at all');
  assert.ok(draw.buses >= 1 && draw.drawn.every((n) => n === draw.buses), `a bus on Market Street: ${JSON.stringify(draw)}`);

  // and people walk the sidewalks, everybody in two draw calls
  await page.waitForFunction(() => window.__kickline.folk && window.__kickline.folk.folk.length >= 6, null, { timeout: 300000 });
  const ps = await k(() => window.__kickline.folk.folk.map((w) => [w.x, w.z, w.phase]));
  await page.waitForFunction((was) => window.__kickline.folk.folk.filter((w, i) => Math.hypot(w.x - was[i][0], w.z - was[i][1]) > 1 && w.phase !== was[i][2]).length >= 4, ps, { timeout: 300000 });
  const crowd = await k(() => { const S = window.__kickline.scene, v = S.people; v.lay(); const n = v.mesh.count; v.cull(S.camera); return { meshes: v.root.children.length, n, seen: v.mesh.count, folk: window.__kickline.folk.folk.length, ride: S.riding.length }; });
  assert.ok(crowd.meshes === 2 && crowd.n === crowd.folk + crowd.ride && crowd.seen <= crowd.n && crowd.folk <= 12, JSON.stringify(crowd));
  // roll right into one: they shout and jump back, you lose your speed but stay on the board
  // (aimed at one of them at a time: the one picked may step off the curb or round a corner just then)
  let hit = false;
  for (let n = 0; n < 12 && !hit; n++) {
    await k((n2) => {
      const K = window.__kickline, all = K.folk.folk.filter((q) => !q.hop && Number.isFinite(q.x)), w = all[n2 % all.length], s = K.s; if (!w) return;
      const x = w.x - w.dx * 0.3, z = w.z - w.dz * 0.3; document.getElementById('toast').textContent = '';
      Object.assign(s, { pos: { x, y: K.level.world.height(x, z), z }, yaw: Math.atan2(w.dx, w.dz), vel: { x: w.dx * 5, y: 0, z: w.dz * 5 }, bail: 0, grounded: true, air: null, grind: null, manual: null }); window.__who = w;
    }, n);
    hit = await page.waitForFunction(() => /Watch it|Hey|Sorry/.test(document.getElementById('toast').textContent), null, { timeout: 6000 }).then(() => true, () => false);
  }
  assert.ok(hit, 'rolling into somebody gets a shout');
  const met = await k(() => ({ alarm: window.__who.alarm, bail: window.__kickline.s.bail, v: Math.hypot(window.__kickline.s.vel.x, window.__kickline.s.vel.z) }));
  assert.ok(met.alarm > 0.2 && met.bail <= 0 && met.v < 3.5, JSON.stringify(met));

  // (from here on it is about the street, not the picture: every eighth frame is drawn, or a slow machine lives a second a minute)
  await k(() => { const S = window.__kickline.scene, r = S.render.bind(S); let n = 0; S.render = () => { if (n++ % 8 === 0) r(); }; });

  // the map has bike lanes here: people ride in them, each on a bike, at the height of the street
  await page.waitForFunction(() => window.__kickline.scene.bikes && window.__kickline.scene.bikes.ready && window.__kickline.scene.riding.length, null, { timeout: 300000 });
  const ride = await k(() => { const K = window.__kickline, S = K.scene, B = K.cars.cars.filter((c) => c.bike), w = S.riding; return { bikes: B.length, on: w.length, drawn: S.bikes.sets.reduce((n, o) => n + o.mesh.count, 0), up: Math.max(...w.map((q) => Math.min(Math.abs(q.y - K.level.world.height(q.x, q.z, false, q.y)), Math.abs(q.y - (K.level.world.base ? K.level.world.base(q.x, q.z) : 0))))) /* (Cherry Street runs through a building: there the height is its roof's) */, way: Math.max(...w.map((q, i) => Math.hypot(q.x - B[i].x, q.z - B[i].z))), seen: S.people.folk.filter((q) => q.rides).length }; });
  assert.ok(ride.bikes >= 1 && ride.on === ride.bikes && ride.drawn === ride.bikes && ride.seen === ride.bikes && ride.up < 0.35 && ride.way < 1.5, `riders: ${JSON.stringify(ride)}`);
  // stand in a lane well ahead of a moving car: it stops short and waits (one down here: those up on the bridge drive on over your head)
  const pick = (gap) => k((g2) => {
    const K = window.__kickline, T = K.cars, w = K.level.world;
    const c = T.cars.filter((q) => !q.bike && !q.up && !q.segs[0].turn && q.v > 5 && q.segs[0].tr.len - q.s > g2 + 12 && !T.cars.some((o) => o !== q && Math.hypot(o.x - q.x, o.z - q.z) < 30)).sort((x, y) => Math.hypot(x.x, x.z) - Math.hypot(y.x, y.z))[0];
    if (!c) return null;
    const p = T.along(c, c.s + (g2 || c.len / 2 + 0.8)), s = K.s;
    s.pos = { x: p.x, y: w.height(p.x, p.z), z: p.z }; s.vel = { x: 0, y: 0, z: 0 }; s.yaw = Math.atan2(p.dx, p.dz); s.bail = 0; s.grounded = true; s.air = null; s.grind = null; s.manual = null;
    window.__car = c; window.__hits = []; window.__me = { ...s.pos };
    return c.id;
  }, gap);
  const got = async (gap) => { for (let i = 0; i < 60; i++) { const id = await pick(gap); if (id != null) return id; await page.waitForTimeout(500); } throw new Error('no car with a clear street in 30 s'); };
  // (somebody may cross in front of that car first, and hold it up behind them: then take another)
  let stopped = false;
  for (let i = 0; i < 4 && !stopped; i++) { await got(34); stopped = await page.waitForFunction(() => { const s = window.__kickline.s; s.pos = { ...window.__me }; s.vel = { x: 0, y: 0, z: 0 }; /* (streets slope: no rolling off) */ return window.__car.blocked === 'rider' && window.__car.v < 0.2; }, null, { timeout: 300000 }).then(() => true, () => false); if (!stopped) console.log('car did not reach you:', JSON.stringify(await k(() => { const c = window.__car, s = window.__kickline.s; return { v: c.v, blocked: c.blocked, far: Math.hypot(c.x - s.pos.x, c.z - s.pos.z), moved: Math.hypot(s.pos.x - window.__me.x, s.pos.z - window.__me.z) }; }))); }
  assert.ok(stopped, 'a car stops for you');
  const stop = await k(() => { const s = window.__kickline.s, c = window.__car; return { gap: Math.hypot(c.x - s.pos.x, c.z - s.pos.z) - c.len / 2, bail: s.bail, moved: Math.hypot(s.pos.x - window.__me.x, s.pos.z - window.__me.z) }; });
  assert.ok(stop.gap > 0.8 && stop.gap < 7 && stop.bail <= 0 && stop.moved < 1, `it waits for you: ${JSON.stringify(stop)}`);

  // step out under its nose: down you go
  // (0.8 m in front of the bumper: from 5 m/s a car needs 1.6 m even braking its hardest. At 2 m, the slowest
  // cars this can pick did stop in time, and the test waited for a crash that rightly never came)
  // (on a slow machine a frame is long enough for that car to turn off or be held up by somebody first: then the next one)
  let down = false;
  for (let i = 0; i < 4 && !down; i++) { await got(0); down = await page.waitForFunction(() => window.__kickline.s.bail > 0, null, { timeout: 20000 }).then(() => true, () => false); }
  assert.ok(down, 'a car you step out in front of knocks you down');
  assert.match(await k(() => document.getElementById('toast').textContent), /car|bus/i);
  await page.waitForFunction(() => window.__kickline.s.bail <= 0, null, { timeout: 300000 });

  // (how far the car that pulls you was, frame by frame: what its replay is held against)
  await k(() => { const K = window.__kickline, D = K.scene.drawTraffic, S = K.scene.updateSkater; window.__gaps = []; K.scene.updateSkater = function (v, dt) { if (K.tow && !K.g.replay) window.__gaps.push([K.g.time, Math.hypot(K.tow.car.x - v.pos.x, K.tow.car.z - v.pos.z) - K.tow.car.len / 2, K.tow.car]); return S.call(this, v, dt); };
    K.scene.drawTraffic = function (C) { window.__drawn = C; return D.call(this, C); }; });
  // behind a bumper with GRAB held: a tow at the car's speed, then a Skitch in the combo
  let towed = false;
  for (let tries = 0; tries < 8 && !towed; tries++) {
    await got(20);
    await k(() => { const K = window.__kickline, c = window.__car, s = K.s, d = c.len / 2 + 1; s.pos = { x: c.x - c.dx * d, y: K.level.world.height(c.x - c.dx * d, c.z - c.dz * d), z: c.z - c.dz * d }; s.yaw = Math.atan2(c.dx, c.dz); s.vel = { x: c.dx * c.v, y: 0, z: c.dz * c.v }; document.querySelector('#tbtns [data-k=grab]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch' })); });
    towed = await page.waitForFunction(() => window.__kickline.tow && window.__kickline.tow.t > 1, null, { timeout: 20000 }).then(() => true, () => false);
    if (!towed) await k(() => document.querySelector('#tbtns [data-k=grab]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'touch' })));
  }
  assert.ok(towed, 'caught a bumper');
  const tow = await k(() => { const K = window.__kickline, c = K.tow.car, s = K.s; return { d: Math.hypot(c.x - s.pos.x, c.z - s.pos.z) - c.len / 2, dv: Math.abs(Math.hypot(s.vel.x, s.vel.z) - c.v), live: K.g.live, bail: s.bail }; });
  assert.ok(tow.d > 0.2 && tow.d < 1.6 && tow.dv < 0.6 && tow.live === 'Skitch' && tow.bail <= 0, JSON.stringify(tow));
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await k(() => document.querySelector('#tbtns [data-k=grab]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'touch' })));
  await page.waitForFunction(() => !window.__kickline.tow, null, { timeout: 300000 });
  assert.ok(await k(() => window.__kickline.combo.tricks.some((t) => (t.name || t) === 'Skitch') || window.__kickline.combo.score > 0), 'it scores');
  // (Dec 28 2026: letting go always ended in "Ran into a car", 0.3 s later; a second of the ride is enough to see it)
  const after = await k(() => new Promise((ok) => { const K = window.__kickline, t0 = K.g.time, look = () => { const s = K.s; if (s.bail > 0 || K.g.time - t0 > 1) return ok({ bail: s.bail > 0, say: document.getElementById('toast').textContent }); requestAnimationFrame(look); }; look(); }));
  assert.ok(!(after.bail && /(into|by) a (car|bus)/i.test(after.say)), `let go and hit it: ${after.say}`);

  // the replay of it: the car that pulls you is there, as near as it was, and drives (streettape.js); then the street goes on as it is now
  const again = await k(() => new Promise((ok, no) => {
    const K = window.__kickline, T = K.scene.traffic, G = window.__gaps, late = setTimeout(() => no(new Error('no replay')), 60000), out = { n: 0, off: 0, gap: 0, drove: 0, bare: 0, close: 0 }, draw = K.scene.render, pick = T.near, live = K.cars.cars.map((c) => [c.x, c.z]); let was = null, drawn = false;
    T.near = function (e) { drawn = true; return pick.call(this, e); }; K.scene.render = () => { drawn = false; draw(); look(); };       // (bodies: only in what is really drawn, one in eight here)
    document.getElementById('tReplay').click();
    const look = () => {
      const r = K.g.replay; if (!r) { if (out.n) { K.scene.render = draw; T.near = pick; clearTimeout(late); ok(out); } return; }
      const i = G.findIndex((g) => g[0] > r.t); out.still = K.cars.cars.every((c, i) => !live[i] || (c.x === live[i][0] && c.z === live[i][1])); if (i < 1 || G[i][0] - G[i - 1][0] > 0.2 || G[i][2] !== G[i - 1][2]) return;      // (not in a tow)
      const [a, b] = [G[i - 1], G[i]], c = window.__drawn.find((q) => Object.getPrototypeOf(q) === a[2]), p = K.scene.skater.root.position, d = Math.hypot(c.x - p.x, c.z - p.z) - c.len / 2, then = a[1] + (b[1] - a[1]) * (r.t - a[0]) / (b[0] - a[0]);
      out.n++; out.off = Math.max(out.off, Math.abs(d - then)); out.gap = Math.max(out.gap, then); if (was) out.drove += Math.hypot(c.x - was[0], c.z - was[1]); was = [c.x, c.z];
      if (T.close && drawn && !c.bus && Math.hypot(c.x - K.scene.camera.position.x, c.z - K.scene.camera.position.z) < T.close.reach) { out.close++; const C = T.close.body, B = C.instanceMatrix.array; let has = false; for (let i = 0; i < C.count; i++) if (Math.hypot(B[i * 16 + 12] - c.x, B[i * 16 + 14] - c.z) < 0.01) has = true; if (!has) out.bare++; }
    };
  }));
  assert.ok(again.n > 3 && again.off < 0.4 && again.drove > 2 && !again.bare && again.still, `the replay of the tow: ${JSON.stringify(again)}`);

  // the switch in Settings
  await k(() => { const e = document.getElementById('sCars'); e.checked = false; e.dispatchEvent(new Event('input')); });
  await page.waitForFunction(() => !window.__kickline.cars && !window.__kickline.scene.traffic && !window.__kickline.folk && !window.__kickline.scene.people, null, { timeout: 300000 });
  assert.deepEqual(errors, []);
  console.log('traffic smoke ok', JSON.stringify({ cars: a.length, riders: ride.on, people: crowd.folk, stop: +stop.gap.toFixed(1), tow: +tow.d.toFixed(1), replay: again }));
} finally { await browser.close(); srv.close(); }
