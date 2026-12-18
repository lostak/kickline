// Entries and saves that follow what you actually did: grind balance on lock-on comes from the
// approach (lined up = centred, coming in across the rail = tipping that way), and a crooked
// landing's slide save skids straight from the angle you landed at, on that side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput, grindEntryBal, ENTRY_LAT_K, ENTRY_YAW_K, ENTRY_BAL_MAX, wrapAngle } from '../src/physics.js';

const DT = 1 / 120;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const Z = { x: 0, y: 0, z: 1 };                       // rail running along +z

test('grindEntryBal: lined up = 0, across the rail tips toward that side by sin(angle)', () => {
  near(grindEntryBal({ x: 0, y: 0, z: 6 }, 0, Z, 1, 'straight'), 0, 1e-12, 'straight on');
  const a = 0.35;                                    // 20°
  // yaw 0 faces +z; the rider's right is -x
  const toRight = grindEntryBal({ x: -6 * Math.sin(a), y: 0, z: 6 * Math.cos(a) }, -a, Z, 1, 'straight');
  // board pointing along its travel: the crooked term cancels part of the slide across
  near(toRight, ENTRY_LAT_K * Math.sin(a) - ENTRY_YAW_K * Math.sin(-a), 1e-9);
  assert.ok(toRight > 0, 'drifting right = needle right');
  const toLeft = grindEntryBal({ x: 6 * Math.sin(a), y: 0, z: 6 * Math.cos(a) }, a, Z, 1, 'straight');
  near(toLeft, -toRight, 1e-12, 'mirror image');
  // the same approach travelling the other way down the rail (sgn -1) flips which side is right
  near(grindEntryBal({ x: -1, y: 0, z: -6 }, Math.PI, Z, -1, 'straight'), -ENTRY_LAT_K * 1 / Math.hypot(1, 6), 1e-9);
  // fakie (board backwards) lined up is just as centred
  near(grindEntryBal({ x: 0, y: 0, z: 6 }, Math.PI, Z, 1, 'straight'), 0, 1e-9, 'fakie lined up');
});

test('grindEntryBal: slides are judged against square to the rail, and it is capped', () => {
  near(grindEntryBal({ x: 0, y: 0, z: 5 }, Math.PI / 2, Z, 1, 'slide'), 0, 1e-9, 'square boardslide');
  near(grindEntryBal({ x: 0, y: 0, z: 5 }, -Math.PI / 2, Z, 1, 'slide'), 0, 1e-9, 'square, other way round');
  const crooked = grindEntryBal({ x: 0, y: 0, z: 5 }, Math.PI / 2 + 0.3, Z, 1, 'slide');
  near(Math.abs(crooked), ENTRY_YAW_K * Math.sin(0.3), 1e-9, 'crooked slide');
  near(grindEntryBal({ x: -6, y: 0, z: 1 }, 0, Z, 1, 'straight'), ENTRY_BAL_MAX, 1e-12, 'capped');
  assert.ok(ENTRY_BAL_MAX < 1, 'never starts off the rail');
});

// a rail at knee height along +z; the rider drops onto it from the side with a given approach
function railWorld() {
  const rail = { id: 7, kind: 'rail', pts: [[0, 0.6, 0], [0, 0.6, 60]] };
  return { size: 1000, round: false, rails: [rail], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };
}
function dropOn(angle, steer = () => 0, secs = 4) {
  const w = railWorld();
  const s = createSkater(w, { x: 0, z: 2, yaw: 0, speed: 0 });
  const sp = 6;
  s.grounded = false;
  s.pos = { x: -0.25 * Math.sign(angle), y: 0.7, z: 4 };
  // heading across the rail: + angle comes from the left (+x side), moving toward -x (rider's right)
  s.vel = { x: -sp * Math.sin(angle), y: -1, z: sp * Math.cos(angle) };
  s.yaw = Math.atan2(s.vel.x, s.vel.z);
  s.air = { startY: 0.7, maxY: 0.7, popped: true, flips: [], grabs: [], spin: 0, t: 0, vert: false };
  let start = null, end = null, t = 0;
  for (let i = 0; i < secs * 120; i++) {
    const out = step(w, s, { ...emptyInput(), steer: s.grind ? steer(s.grind.bal) : 0 }, DT) || [];
    for (const e of out) {
      if (e.type === 'grindStart' && !start) start = { bal: s.grind && s.grind.bal, t };
      if ((e.type === 'grindEnd' || e.type === 'bail') && start && !end) end = { t, type: e.type };
    }
    if (!start && s.grind) start = { bal: s.grind.bal, t };
    t += DT;
  }
  return { s, start, end };
}

test('on the rail: lined up starts centred, a 25° approach starts tipped the way you were going', () => {
  const straight = dropOn(0.0001);
  assert.ok(straight.start, 'locked on');
  assert.ok(Math.abs(straight.start.bal) < 0.01, `lined up ${straight.start.bal}`);
  const right = dropOn(0.44);
  const left = dropOn(-0.44);
  assert.ok(right.start && left.start, 'both locked on');
  assert.ok(right.start.bal > 0.15, `from the left, drifting right: ${right.start.bal}`);
  near(left.start.bal, -right.start.bal, 1e-6, 'mirror');
  // the same approach always starts the same way (no dice roll)
  near(dropOn(0.44).start.bal, right.start.bal, 0, 'deterministic');
});

test('a lined-up entry holds without input longer than a crooked one; catching the needle saves it', () => {
  const clean = dropOn(0.0001, () => 0, 6), sloppy = dropOn(0.44, () => 0, 6);
  const held = (r) => (r.end ? r.end.t : 6) - r.start.t;
  assert.ok(held(clean) > held(sloppy) + 0.3, `clean ${held(clean)} vs sloppy ${held(sloppy)}`);
  // chase the needle (steer toward where it points) and the crooked entry rides the rail out
  const saved = dropOn(0.44, (b) => Math.max(-1, Math.min(1, b * 3)), 6);
  assert.ok(!saved.end || saved.end.type !== 'bail', 'caught it');
});

test('slide save: the board skids straight from the angle it landed at, never whipping across', () => {
  const w = createWorld();
  for (const crook of [0.8, -0.8, 0.6, -1.1]) {
    const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 6 });
    for (let i = 0; i < 0.25 * 120; i++) step(w, s, { ...emptyInput(), ollie: true }, DT);
    for (let i = 0; i < 0.05 * 120; i++) step(w, s, emptyInput(), DT);
    s.yaw += crook;
    let drawnAtLanding = null, yawBefore = null, maxStep = 0, prev = null;
    for (let i = 0; i < 1.5 * 120; i++) {
      const before = s.yaw;
      step(w, s, emptyInput(), DT);
      const ps = s.powerslide;
      const drawn = s.yaw + (ps ? ps.side * (ps.save ? (ps.off ?? 0.6) * Math.max(0, 1 - ps.time / ps.auto) : 1.2) : 0);
      if (ps && ps.save && drawnAtLanding === null) { drawnAtLanding = drawn; yawBefore = before; }
      if (prev !== null) maxStep = Math.max(maxStep, Math.abs(wrapAngle(drawn - prev)));
      prev = drawn;
    }
    assert.ok(drawnAtLanding !== null, `save happened for ${crook}`);
    near(wrapAngle(drawnAtLanding - yawBefore), 0, 0.02, `drawn board stays where it landed (${crook})`);
    assert.ok(maxStep < 0.05, `no whip: biggest per-step change ${maxStep} rad (${crook})`);
  }
});
