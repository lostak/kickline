// Smoothness (Bradley, Dec 18 2026: "Make sure the games are smooth, angles aren't jerky" and "The rider
// shouldn't snap sideways"). Real physics, the real skater model and the real play camera ride eleven
// lines (carves, spins, drops, ledges, wallrides, grinds, slams, fakie, kickers, quarterpipes, building
// corners) at 30, 60 and 144 fps, and the view's angular speed and angular acceleration, the camera's
// acceleration, and the rider's turn and tilt are measured frame by frame against hard limits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import * as physics from '../src/physics.js';
import { FixedClock, blendPose, PoseSmoother, POS_V, POS_CUT } from '../src/feel.js';
import { buildSkater, yawSmooth, followTilt, YAW_SMOOTH_A, YAW_SMOOTH_V, TILT_A } from '../src/render.js';
import { ChaseCam, followScalar, followVec, OFF_ACC, AIM_RATE } from '../src/camera.js';
import { ride, measure, SCENARIOS, wrap } from './smooth.harness.js';

const MODS = { ...physics, FixedClock, blendPose, PoseSmoother, buildSkater, ChaseCam, THREE };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);

// the limits, in what a viewer sees
const LIMIT = {
  camRate: AIM_RATE + 0.4,          // rad/s the view ever turns (a quick but readable pan)
  camAcc: 45,                       // rad/s² the view's turn ever changes by (old camera: up to 4,360)
  camAccel: OFF_ACC + 0.5,          // m/s² the camera's own movement round the rider changes by (old: up to 6,180)
  riderRate: 12,                    // rad/s the drawn rider ever turns (air spins are 6.6)
  riderAcc: 2 * YAW_SMOOTH_A + 10,  // rad/s² (heading + powerslide swing, each capped; old: up to 2,228)
  tiltAcc: TILT_A * 1.2,            // rad/s² the board tips onto a surface (old: up to 5,194)
};

for (const fps of [30, 60, 144]) {
  test(`at ${fps} fps every ride stays under the smoothness limits`, () => {
    const bad = [];
    for (const [name, make] of Object.entries(SCENARIOS)) {
      const m = measure(ride(MODS, make(), { fps }), fps);
      for (const [k, lim] of Object.entries(LIMIT)) if (m[k] > lim) bad.push(`${name}: ${k} ${m[k].toFixed(1)} > ${lim} at ${m.at[k].toFixed(2)} s`);
    }
    assert.deepEqual(bad, []);
  });
}

test('the rides really do the hard thing: spin, grind, wallride, land a drop, flip stance', () => {
  const r = (n) => ride(MODS, SCENARIOS[n](), { fps: 60 });
  assert.ok(r('grind').some((f) => f.s.grind), 'grinds');
  assert.ok(r('wallride').some((f) => f.s.wall), 'wallrides');
  const sp = r('spinLand'); assert.ok(Math.abs(wrap(sp[sp.length - 1].s.yaw - sp[0].s.yaw)) > 1, 'spun');
  assert.ok(r('bail').some((f) => f.s.bail > 0), 'slams');
  const sf = r('stanceFlip'); const d0 = sf[2].dir, d1 = sf[sf.length - 1].dir;
  assert.ok(d0.z * d1.z < 0, 'camera swung round to the fakie direction');
});

test('the drawn rider never jumps: frame to frame it moves what its speed says, give or take 6 cm', () => {
  for (const fps of [30, 60, 144]) for (const [name, make] of Object.entries(SCENARIOS)) {
    const rec = ride(MODS, make(), { fps });
    for (let i = 2; i < rec.length; i++) {
      const a = rec[i - 1].s.pos, b = rec[i].s.pos;
      const step = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      // nothing in these rides moves faster than 14 m/s; snaps add at most POS_V
      assert.ok(step <= (14 + POS_V) / fps + 0.06, `${name} @${fps}: ${step.toFixed(3)} m in one frame at ${rec[i].t.toFixed(2)} s`);
    }
  }
});

test('locking onto a rail: the drawn rider slides onto it (no jump) and is on it within 0.2 s', () => {
  const rec = ride(MODS, SCENARIOS.grind(), { fps: 60 });
  const i = rec.findIndex((f) => f.s.grind);
  const s = physics.createSkater({ size: 1000, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) }, { x: 0, z: 0, yaw: 0, speed: 0 });
  assert.ok(i > 0 && s);
  // on the rail (x = 0, y = 0.5) 12 frames after locking on
  near(rec[i + 12].s.pos.x, 0, 0.01, 'on the rail sideways');
  near(rec[i + 12].s.pos.y, 0.5, 0.01, 'on the rail height');
  // and the heading lines up with the rail (yaw 0) within 0.25 s, turning there smoothly
  near(wrap(rec[i + 15].heading), 0, 0.02, 'heading along the rail');
});

test('heading smoothing: steady turning and spins pass through with no lag; a snap is caught up smoothly', () => {
  const st = { x: 0, v: 0, last: null, lastPos: null, snaps: 0 };
  const s = { yaw: 0, pos: { x: 0, z: 0 } };
  const dt = 1 / 60;
  let worst = 0;
  for (let i = 0; i < 120; i++) { s.yaw = wrap(s.yaw - 6.6 * dt); yawSmooth(st, s, dt); if (i > 30) worst = Math.max(worst, Math.abs(wrap(st.x - s.yaw))); }
  assert.ok(worst < 0.003, `spin lag ${worst}`);
  // a 90° snap: drawn heading takes no single step over YAW_SMOOTH_V·dt, never overshoots, is there in 0.3 s
  s.yaw = wrap(s.yaw + Math.PI / 2);
  let prev = st.x, over = 0, maxStep = 0, t = 0;
  const target = s.yaw;
  for (; t < 0.6; t += dt) {
    yawSmooth(st, s, dt);
    maxStep = Math.max(maxStep, Math.abs(wrap(st.x - prev))); prev = st.x;
    over = Math.max(over, -wrap(target - st.x) * Math.sign(Math.PI / 2));
    if (Math.abs(wrap(target - st.x)) < 0.02) break;
  }
  assert.ok(maxStep <= YAW_SMOOTH_V * dt + 1e-9, `step ${maxStep}`);
  assert.ok(over < 0.01, `overshoot ${over}`);
  assert.ok(t < 0.3, `caught up in ${t.toFixed(2)} s`);   // spin stopping at the same time included
  // a restart is a cut: drawn at once
  s.pos = { x: 50, z: 0 }; s.yaw = 1;
  near(yawSmooth(st, s, dt), 1, 1e-12, 'teleport cut');
});

test('pose smoother: steady motion exact, a 30 cm snap closes in 0.2 s without overshoot, a teleport cuts', () => {
  const ps = new PoseSmoother(), dt = 1 / 60, v = { x: 0, y: 0, z: 8 };
  let p = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 30; i++) { p = { ...p, z: p.z + 8 * dt }; const o = ps.apply(p, v, dt); near(o.z, p.z, 1e-12); near(o.x, p.x, 1e-12); }
  p = { ...p, x: 0.3 };                               // snapped 30 cm sideways onto a rail
  let o = ps.apply(p, v, dt), lastX = o.x, maxStep = 0, t = 0;
  near(o.x, 0, 0.09, 'first frame stays nearly put');
  for (; t < 0.5; t += dt) {
    p = { ...p, z: p.z + 8 * dt }; o = ps.apply(p, v, dt);
    maxStep = Math.max(maxStep, Math.abs(o.x - lastX)); lastX = o.x;
    assert.ok(o.x <= 0.3 + 1e-6, 'no overshoot');
    if (Math.abs(o.x - 0.3) < 0.005) break;
  }
  assert.ok(t < 0.2, `closed in ${t.toFixed(2)} s`);
  assert.ok(maxStep <= POS_V * dt + 1e-9, `largest step ${maxStep}`);
  o = ps.apply({ x: 80, y: 0, z: 0 }, v, dt);
  near(o.x, 80, 1e-12, `a ${POS_CUT}+ m teleport is a cut`);
});

test('followers: reach the target, never overshoot, speed and acceleration capped', () => {
  const st = { x: 0, v: 0 }, dt = 1 / 60;
  let prevV = 0, t = 0;
  for (; t < 3; t += dt) {
    followScalar(st, 2, dt, 5, 20, 3);
    assert.ok(st.x <= 2 + 1e-9, 'no overshoot');
    assert.ok(Math.abs(st.v) <= 3 + 1e-9);
    assert.ok(Math.abs(st.v - prevV) <= 20 * dt + 1e-9, 'acceleration capped');
    prevV = st.v;
  }
  near(st.x, 2, 1e-3);
  // a moving target with its velocity fed forward is followed with no lag
  const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 10 };
  for (let i = 0; i < 120; i++) followVec(p, { x: 0, y: 0, z: (i + 1) * 10 * dt }, dt, 10, 40, 20, { x: 0, y: 0, z: 10 });
  near(p.z, 120 * 10 * dt, 1e-6, 'no lag');
  // tilt: a ledge-edge kink in the ground for one frame tips the board under 4°
  const ts = { n: null, v: null };
  followTilt(ts, { x: 0, y: 1, z: 0 }, dt, true);
  followTilt(ts, { x: 0, y: 0.2, z: 0.98 }, dt, true);
  for (let i = 0; i < 20; i++) followTilt(ts, { x: 0, y: 1, z: 0 }, dt, true);
  const peak = { v: 0 };
  const t2 = { n: null, v: null };
  followTilt(t2, { x: 0, y: 1, z: 0 }, dt, true);
  for (let i = 0; i < 20; i++) { followTilt(t2, i === 0 ? { x: 0, y: 0.2, z: 0.98 } : { x: 0, y: 1, z: 0 }, dt, true); peak.v = Math.max(peak.v, Math.acos(Math.min(1, t2.n.y))); }
  assert.ok(peak.v < 4 * Math.PI / 180, `ledge kink tipped ${(peak.v * 180 / Math.PI).toFixed(1)}°`);
  near(ts.n.y, 1, 1e-3, 'settles back flat');
});

test('chase camera: framing at steady speed has no lag, and it never sits inside a wall', () => {
  const flat = { size: 1000, height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };
  const cam = new ChaseCam(0), dt = 1 / 60;
  let c;
  for (let i = 0; i < 180; i++) c = cam.update(dt, { pos: { x: 0, y: 0, z: i * 10 * dt }, vel: { x: 0, y: 0, z: 10 }, yaw: 0, grounded: true }, flat);
  near(c.look.z, 179 * 10 * dt + 1.5, 0.01, 'looks just ahead of the rider');
  // a 4 m wall right beside the line: the camera steps off it to open ground, never inside it
  const wall = { size: 1000, height: (x) => (x > 0.6 ? 4 : 0), normal: () => ({ x: 0, y: 1, z: 0 }) };
  const cw = new ChaseCam(0);
  for (let i = 0; i < 240; i++) {
    const r = cw.update(dt, { pos: { x: 0.3, y: 0, z: i * 6 * dt }, vel: { x: 0, y: 0, z: 6 }, yaw: 0, grounded: true }, wall);
    assert.ok(r.pos.y >= wall.height(r.pos.x) + 0.2 - 1e-9, `inside the wall at frame ${i}`);
    if (i > 60) assert.ok(r.pos.x < 0.6 && r.pos.y < 3.5, `kept beside the wall at eye height (frame ${i}: x ${r.pos.x.toFixed(2)} y ${r.pos.y.toFixed(2)})`);
  }
});

test('wallride start eases the rider out from the face: no sideways jump', () => {
  const H = (x) => (x > 5 ? 4 : 0);
  const world = { size: 1000, round: false, rails: [], height: H, normal: (x) => { const e = 0.03, hx = H(x + e) - H(x - e), l = Math.hypot(hx, 2 * e); return { x: -hx / l, y: 2 * e / l, z: 0 }; } };
  const s = physics.createSkater(world, { x: 3.6, z: 0, yaw: Math.atan2(2, 6), speed: 0 });
  s.vel = { x: 2, y: 0, z: 6 };
  const DT = 1 / 120;
  let started = false, maxSide = 0;
  for (let i = 0; i < 200; i++) {
    const x0 = s.pos.x, vx = s.vel.x;
    const ev = physics.step(world, s, { ...physics.emptyInput(), ollie: i < 30 }, DT);
    if (ev.some((e) => e.type === 'wallStart')) started = true;
    if (started && s.wallride) maxSide = Math.max(maxSide, Math.abs(s.pos.x - x0 - vx * DT));
  }
  assert.ok(started, 'wallrode');
  assert.ok(maxSide <= physics.WALL_EASE_V * DT + 0.02, `largest sideways step ${maxSide.toFixed(3)} m`);
});
