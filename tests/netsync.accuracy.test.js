// Multiplayer sync accuracy: how close, how smooth and how far behind other riders are drawn,
// over a simulated network (delay, jitter, loss, a different device clock), and how much the
// relay is used. These check real numbers against known trajectories, not just that it runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeState, decodeState, Interp, MAX_DELAY, STALE_MS } from '../src/net/state.js';
import { Session, relayHz, RELAY_BUDGET, SEND_HZ, DIRECT_HZ, IDLE_MS } from '../src/net/session.js';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput } from '../src/physics.js';

// seeded rng so every run sees the same network
function rng(seed = 7) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// a rider carving a 12 m circle at 8 m/s (truth known exactly at any time, in seconds)
const R = 12, V = 8, W = V / R;
function carve(ts) {
  const a = W * ts;
  return { pos: { x: R * Math.sin(a), y: 0, z: R * (1 - Math.cos(a)) }, vel: { x: V * Math.cos(a), y: 0, z: V * Math.sin(a) }, yaw: a, grounded: true };
}
// a rider launching off a kicker: 6 m/s forward, 5.5 m/s up, gravity 12.5
function air(ts) {
  const y = Math.max(0, 5.5 * ts - 0.5 * 12.5 * ts * ts);
  return { pos: { x: 6 * ts, y, z: 0 }, vel: { x: 6, y: y > 0 ? 5.5 - 12.5 * ts : 0, z: 0 }, yaw: 0, grounded: y <= 0 && ts > 0.1 };
}

// Run a stream of snapshots through a simulated link and sample the rider each 60 fps frame.
// Returns per-frame { now, out, truth } where truth is where they really were at the drawn time.
function simulate(path, { hz = 12, ms = 3000, base = 70, jitter = 60, loss = 0.03, skew = 987654, seed = 3 } = {}) {
  const r = rng(seed), ip = new Interp(), q = [], frames = [];
  let nextSend = 0;
  for (let now = 0; now <= ms; now += 1000 / 60) {
    while (nextSend <= now) {                      // sender
      const st = path(nextSend / 1000);
      const snap = { t: nextSend + skew, ...st, pos: { ...st.pos }, vel: { ...st.vel } };
      if (r() >= loss) q.push({ at: nextSend + base + r() * jitter, snap });
      nextSend += 1000 / hz;
    }
    q.sort((a, b) => a.at - b.at);
    while (q.length && q[0].at <= now) { const m = q.shift(); ip.push(m.snap, m.at); }
    const out = ip.at(now);
    if (!out) continue;
    const drawnT = (ip.renderTime(now) - skew) / 1000;   // the sender time we chose to show
    frames.push({ now, out, drawnT, truth: path(Math.max(0, drawnT)), delay: ip.delay });
  }
  return { frames, ip };
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('a carving rider is drawn within 12 cm of where they really were, over a jittery lossy link', () => {
  const { frames } = simulate(carve);
  const settled = frames.filter((f) => f.now > 1000);
  const errs = settled.map((f) => dist(f.out.pos, f.truth.pos)).sort((a, b) => a - b);
  const p95 = errs[Math.floor(errs.length * 0.95)];
  assert.ok(p95 < 0.12, `95th percentile error ${p95.toFixed(3)} m`);
});

test('curves stay curves: the Hermite blend beats a straight blend on a carve by 3x or more', () => {
  // two snapshots 1/12 s apart on the circle, sampled half way
  const h = 1 / 12, a = { t: 0, ...carve(0) }, c = { t: 1000 * h, ...carve(h) };
  const ip = new Interp(); ip.push(a, 0); ip.push(c, 1000 * h);
  const mid = ip.raw(500 * h).pos, truth = carve(h / 2).pos;
  const straight = { x: (a.pos.x + c.pos.x) / 2, y: 0, z: (a.pos.z + c.pos.z) / 2 };
  assert.ok(dist(mid, truth) * 3 < dist(straight, truth), `hermite ${dist(mid, truth)} vs straight ${dist(straight, truth)}`);
});

test('no jumps: frame-to-frame movement stays within 25% of the real speed, with 5% loss and 80 ms jitter', () => {
  const { frames } = simulate(carve, { loss: 0.05, jitter: 80, seed: 11 });
  const settled = frames.filter((f) => f.now > 1000);
  let worst = 0;
  for (let i = 1; i < settled.length; i++) {
    const v = dist(settled[i].out.pos, settled[i - 1].out.pos) / ((settled[i].now - settled[i - 1].now) / 1000);
    worst = Math.max(worst, Math.abs(v - V) / V);
  }
  assert.ok(worst < 0.25, `worst speed deviation ${(worst * 100).toFixed(1)}%`);
});

test('the playout delay sizes itself to the link: small on a steady link, larger on a jittery one, never above the cap', () => {
  const calm = simulate(carve, { jitter: 4, loss: 0 }).ip;
  const rough = simulate(carve, { jitter: 120, loss: 0.05 }).ip;
  assert.ok(calm.target < 115, `steady link delay ${calm.target.toFixed(0)} ms`);
  assert.ok(calm.target >= 1000 / 12 - 1, 'still at least one send interval, so there is a snapshot ahead');
  assert.ok(rough.target > calm.target + 40, `jittery ${rough.target.toFixed(0)} vs steady ${calm.target.toFixed(0)}`);
  assert.ok(rough.target <= MAX_DELAY);
  // and on a jittery link it rarely has to guess past the newest update
  const { frames } = simulate(carve, { jitter: 120, loss: 0.02, ms: 6000 });
  const late = frames.filter((f) => f.now > 2000);
  const coasting = late.filter((f) => f.out.coasting).length / late.length;
  assert.ok(coasting < 0.08, `coasting ${(coasting * 100).toFixed(1)}% of frames`);
});

test('device clocks never need to agree: a sender 11 days ahead is drawn the same as one in sync', () => {
  const a = simulate(carve, { skew: 0, seed: 5 }).frames.at(-1);
  const b = simulate(carve, { skew: 11 * 86400e3, seed: 5 }).frames.at(-1);
  assert.ok(dist(a.out.pos, b.out.pos) < 1e-6);
});

test('an air follows its arc and lands on the ground, not under it', () => {
  const { frames } = simulate(air, { ms: 1400, jitter: 40, loss: 0 });
  const inAir = frames.filter((f) => f.drawnT > 0.15 && f.drawnT < 0.8);
  assert.ok(inAir.length > 20);
  for (const f of inAir) assert.ok(Math.abs(f.out.pos.y - f.truth.pos.y) < 0.08, `height off by ${(f.out.pos.y - f.truth.pos.y).toFixed(3)} at ${f.drawnT.toFixed(2)} s`);
  for (const f of frames) assert.ok(f.out.pos.y > -0.05, 'never below the ground');
});

test('a late update is eased in: no visible pop, and the rider is back on the true line within 0.4 s', () => {
  // updates stop for 250 ms while the rider turns hard, then resume
  const ip = new Interp();
  const path = (ts) => (ts < 1 ? { pos: { x: 8 * ts, y: 0, z: 0 }, vel: { x: 8, y: 0, z: 0 } } : { pos: { x: 8, y: 0, z: 8 * (ts - 1) }, vel: { x: 0, y: 0, z: 8 } });
  let last = null, worstStep = 0, backOn = null;
  for (let now = 0; now <= 2500; now += 1000 / 60) {
    const ts = now / 1000;
    if (Math.round(now) % 83 < 17 && !(ts > 0.95 && ts < 1.2)) { const st = path(ts); ip.push({ t: now, ...st, yaw: 0, grounded: true }, now + 50); }
    const out = ip.at(now + 50); if (!out) continue;
    if (last) worstStep = Math.max(worstStep, dist(out.pos, last));
    last = out.pos;
    const truth = path(ip.renderTime(now + 50) / 1000).pos;
    if (now > 1300 && backOn === null && dist(out.pos, truth) < 0.05) backOn = now;
  }
  if (process.env.NETDBG) console.log({ worstStep, backOn });
  assert.ok(worstStep < 8 / 60 * 1.9, `biggest single-frame step ${worstStep.toFixed(3)} m`);
  assert.ok(backOn !== null && backOn < 1200 + 400 + 300, `back on the line at ${backOn} ms`);
});

test('a respawn or skate-to snaps across the park instead of sliding through it', () => {
  const ip = new Interp();
  const snap = (t, x) => ({ t, pos: { x, y: 0, z: 0 }, vel: { x: 2, y: 0, z: 0 }, yaw: 0, grounded: true });
  ip.push(snap(0, 0), 0); ip.push(snap(83, 0.17), 83); ip.push(snap(166, 60), 166); ip.push(snap(250, 60.17), 250);
  for (let t = 0; t <= 250; t += 5) { const x = ip.raw(t).pos.x; assert.ok(x < 1 || x > 59, `slid through the park at x=${x.toFixed(1)}`); }
});

test('flips, grabs, lip tricks and gravity survive the wire; a flip turns smoothly between updates', () => {
  const w = createWorld(), s = createSkater(w, { x: 0, z: 40, yaw: 0, speed: 6 });
  s.grounded = false; s.grab = { name: 'Indy', pts: 100, t: 0 }; s.grav = 0.38;
  s.flip = { spec: { name: 'Kickflip', anim: { roll: 1 } }, t: 0.1, dur: 0.45 };
  const d = decodeState(JSON.parse(JSON.stringify(encodeState(s, 500))));
  assert.equal(d.grab.name, 'Indy'); assert.equal(d.lip, null); assert.equal(d.grav, 0.38);
  assert.ok(Math.abs(d.flip.t / d.flip.dur - 0.1 / 0.45) < 0.002); assert.equal(d.flip.dur, 0.45);
  s.grab = null; s.flip = null; s.lip = { name: 'Rock to Fakie', pts: 300 };
  const d2 = decodeState(encodeState(s, 600));
  assert.equal(d2.lip.name, 'Rock to Fakie'); assert.equal(d2.grab, null, 'a lip trick is not drawn as a grab');
  // an older build's 15-field update still decodes (the grab flag means "some grab")
  const old = encodeState({ ...s, lip: null, grab: { name: 'Melon' } }, 700).slice(0, 15);
  const d3 = decodeState(old);
  assert.deepEqual(d3.grab, {}); assert.equal(d3.grav, 1);
  // flip progress between two updates 1/12 s apart advances every frame, at the flip's own speed
  const ip = new Interp();
  const fsnap = (t, frac) => ({ t, pos: { x: t / 100, y: 1, z: 0 }, vel: { x: 10, y: 0, z: 0 }, yaw: 0, grounded: false, flip: { t: frac * 0.45, dur: 0.45, spec: { anim: { roll: 1 } } } });
  ip.push(fsnap(0, 0), 0); ip.push(fsnap(83, 83 / 450), 83); ip.push(fsnap(166, 166 / 450), 166);
  let prev = -1;
  for (let t = 0; t <= 166; t += 1000 / 60) {
    const f = ip.raw(t).flip, frac = f.t / f.dur;
    assert.ok(Math.abs(frac - t / 450) < 0.01, `flip at ${frac.toFixed(3)}, should be ${(t / 450).toFixed(3)}`);
    assert.ok(frac > prev); prev = frac;
  }
});

test('the push stroke wraps from one stroke to the next instead of rewinding', () => {
  const ip = new Interp();
  const ps = (t, p) => ({ t, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 3 }, yaw: 0, grounded: true, pushPhase: p });
  ip.push(ps(0, 0.9), 0); ip.push(ps(100, 0.06), 100);
  const mid = ip.raw(50).pushPhase;
  assert.ok(mid > 0.96 || mid < 0.02, `phase ${mid} should be at the turn of the stroke, not rewound to ~0.48`);
});

test('a rider who goes quiet is marked as lagging', () => {
  const ip = new Interp();
  ip.push({ t: 0, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, grounded: true }, 1000);
  assert.equal(ip.stale(1000 + STALE_MS - 1), false);
  assert.equal(ip.stale(1000 + STALE_MS + 1), true);
});

// ---- what goes over the relay ----
function hub() {
  const members = new Map();
  return { make(opts = {}) {
    const t = { handlers: [], peerHandlers: [], sent: 0, ...opts };
    t.join = async (room, me) => { t.me = me; members.set(me.id, t); for (const m of members.values()) m.emitPeers(); };
    t.emitPeers = () => { const list = [...members.values()].filter((m) => m !== t).map((m) => m.me); for (const h of t.peerHandlers) h(list); };
    t.send = (msg) => { t.sent++; for (const m of members.values()) if (m !== t) for (const h of m.handlers) h(msg, t.me.id); };
    t.onMessage = (fn) => t.handlers.push(fn); t.onPeers = (fn) => t.peerHandlers.push(fn);
    t.leave = () => { members.delete(t.me.id); for (const m of members.values()) m.emitPeers(); };
    return t;
  } };
}

test('the relay budget holds for every room size up to 8 (free plan: 100 messages a second)', () => {
  for (let n = 2; n <= 8; n++) {
    const perSecond = n * n * relayHz(n);          // each send counts once, plus once per receiver
    assert.ok(perSecond <= 100, `${n} riders: ${perSecond}/s`);
    if (n <= 7) assert.ok(perSecond <= RELAY_BUDGET + 1e-9, `${n} riders: ${perSecond}/s`);
  }
  assert.equal(relayHz(2), SEND_HZ);
});

test('send rate: nothing alone, full rate moving, a keep-alive standing still, tricks at once, more peer to peer', async () => {
  const w = createWorld();
  let clock = 0;
  const run = async (n, { moving = true, direct = false, ms = 3000 } = {}) => {
    const h = hub(); const ss = [];
    for (let i = 0; i < n; i++) { const se = new Session(h.make(direct ? { direct: () => true } : {}), { id: 'r' + i, name: 'R' + i }, { parkKey: 'p', clock: () => clock }); await se.join(); ss.push(se); }
    const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: moving ? 6 : 0 });
    if (!moving) { s.vel.x = s.vel.y = s.vel.z = 0; }
    const t0 = ss[0].t.sent; const start = clock;
    while (clock - start < ms) { clock += 1000 / 120; if (moving) { s.vel.z = 6; s.pos.z += 6 / 120; } ss[0].tick(s); }
    return (ss[0].t.sent - t0) / (ms / 1000);
  };
  assert.equal(await run(1), 0, 'alone in the room: nothing is sent');
  const two = await run(2);
  assert.ok(Math.abs(two - SEND_HZ) < 1, `2 riders moving: ${two}/s`);
  const four = await run(4);
  assert.ok(Math.abs(four - relayHz(4)) < 0.7, `4 riders moving: ${four}/s`);
  const idle = await run(2, { moving: false, ms: 5000 });
  assert.ok(idle <= 1000 / IDLE_MS + 0.3, `standing still: ${idle}/s`);
  const p2p = await run(4, { direct: true });
  assert.ok(Math.abs(p2p - DIRECT_HZ) < 1.5, `peer to peer: ${p2p}/s`);
  // a trick starting goes out within one frame, not at the next scheduled send
  const h = hub();
  const a = new Session(h.make(), { id: 'a', name: 'A' }, { parkKey: 'p', clock: () => clock });
  const b = new Session(h.make(), { id: 'b', name: 'B' }, { parkKey: 'p', clock: () => clock });
  await a.join(); await b.join();
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 6 }); s.vel.z = 6;
  a.tick(s); clock += 40;
  assert.equal(a.tick(s), false, 'not due yet at 40 ms');
  s.flip = { spec: { name: 'Kickflip', anim: { roll: 1 } }, t: 0, dur: 0.45 }; s.grounded = false;
  assert.equal(a.tick(s), true, 'the flip goes out straight away');
  const g = b.peers.get('a').interp.buf.at(-1);
  assert.ok(g.flip && !g.grounded);
});

test('two riders through a Session: the ghost is close and carries the trick', async () => {
  const h = hub(); let clock = 5000;
  const a = new Session(h.make(), { id: 'a', name: 'Ann' }, { parkKey: 'p', clock: () => clock });
  const b = new Session(h.make(), { id: 'b', name: 'Ben' }, { parkKey: 'p', clock: () => clock });
  await a.join(); await b.join();
  const w = createWorld(), s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  for (let i = 0; i < 240; i++) { clock += 1000 / 120; step(w, s, { ...emptyInput(), push: true }, 1 / 120); a.tick(s); }
  const gh = b.ghosts(clock)[0];
  assert.ok(gh && !gh.lagging);
  const sp = Math.hypot(s.vel.x, s.vel.z);
  // drawn a little in the past: within speed × (delay + one frame)
  assert.ok(Math.hypot(gh.s.pos.x - s.pos.x, gh.s.pos.z - s.pos.z) < sp * 0.2 + 0.1);
});
