// Grinds are easier to catch and to hold (Bradley, Dec 23 2026: "grinding for both Kickline versions is just a
// bit too hard"), without playing themselves. Same physics in the web version and the app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSkater, step, emptyInput, grindEntryBal, GRIND } from '../src/physics.js';

const DT = 1 / 120;
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const world = (h, kind = 'rail', L = 14) => ({ size: 1000, round: false, rails: [{ id: 1, kind, pts: [[0, h, 0], [0, h, L]] }], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) });

// roll at a rail `x` m off its line and `ang` out of line, pop `lead` s before it
function ollieAt(h, x, ang, { lead = 0.25, v = 6.5, kind = 'rail' } = {}) {
  const w = world(h, kind), s = createSkater(w, { x: x - Math.tan(ang) * 6, z: -6, yaw: ang, speed: v }); let pop = false, jump = 0;
  for (let i = 0; i < 400; i++) {
    const inp = { ...emptyInput() }, d = -lead * v - s.pos.z, was = { ...s.pos };
    if (!pop) { if (d < v * 0.35) inp.ollie = true; if (d <= 0) { inp.ollie = false; pop = true; } }
    step(w, s, inp, DT);
    if (!s.grind) jump = Math.max(jump, Math.abs(s.pos.x - was.x) / DT - Math.abs(s.vel.x));
    if (s.grind) return { caught: true, at: Math.hypot(was.x, was.y - h), jump, s };
    if (pop && s.grounded && s.pos.z > 1) break;
  }
  return { caught: false, jump, s };
}
function onRail(bal, time = 0) {
  const w = world(1, 'rail', 400), s = createSkater(w, { x: 0, z: 1, yaw: 0, speed: 0 });
  s.grounded = false; s.pos = { x: 0, y: 1, z: 1 }; s.time = time;
  s.grind = { rail: w.rails[0], seg: 0, t: 1 / 400, sgn: 1, speed: 7, bal, time: 0, kind: 'straight', name: '50-50 Grind', pts: 250 };
  return [w, s];
}

test('aiming roughly at a rail is enough; missing it by a metre, or crossing it, still is a miss', () => {
  const r = dice(7); let ok = 0; const N = 1500;
  for (let i = 0; i < N; i++) if (ollieAt(0.6, (r() - 0.5) * 1.8, (r() - 0.5) * 0.6, { lead: 0.05 + r() * 0.4, v: 5 + r() * 3 }).caught) ok++;
  assert.ok(ok / N > 0.68 && ok / N < 0.92, `${(100 * ok / N).toFixed()}% of rough tries caught (it was 47%)`);
  for (const h of [0.45, 0.6, 0.9]) for (const x of [-0.7, 0, 0.7]) assert.ok(ollieAt(h, x, 0).caught, `${x} m off a ${h} m rail`);
  for (const x of [-1.3, 1.3]) assert.equal(ollieAt(0.6, x, 0).caught, false, `${x} m off is past it`);
});

test('the drift onto the rail is gentle, and leaves other jumps alone', () => {
  const near = ollieAt(0.6, 0.8, 0); assert.ok(near.jump <= GRIND.pull + 1e-6 && near.jump > 0.5, `drifts at ${near.jump.toFixed(2)} m/s`);
  const past = ollieAt(0.6, 1.6, 0); assert.ok(past.jump < 1e-6 && Math.abs(past.s.pos.x - 1.6) < 1e-6, 'nothing pulls you in from out there');
  // coming down on a ramp's coping keeps its old reach: airs there are not grinds
  assert.equal(GRIND.reach.coping, 0.5); assert.equal(ollieAt(0.6, 0.6, 0, { kind: 'coping' }).caught, false); assert.ok(ollieAt(0.6, 0.4, 0, { kind: 'coping' }).caught);
});

test('hands off you have a good second to react, but you do fall', () => {
  const falls = (b) => { const [w, s] = onRail(b); for (let i = 0; i < 2400; i++) { step(w, s, emptyInput(), DT); if (!s.grind) return i / 120; } return Infinity; };
  assert.ok(falls(0) > 2 && falls(0) < 5, `lined up: ${falls(0)} s (it was 1.2)`); assert.ok(falls(0.3) > 0.8 && falls(0.3) < 2, `a crooked start: ${falls(0.3)} s`);
});

test('a late, clumsy thumb holds a 3 s grind most of the time, and steering always saves you up to the edge', () => {
  const r = dice(11), N = 600; let ok = 0;
  for (let k = 0; k < N; k++) {
    const [w, s] = onRail(grindEntryBal({ x: (r() - 0.5) * 2.6, y: 0, z: 6.5 }, (r() - 0.5) * 0.6, { x: 0, y: 0, z: 1 }, 1, 'straight'), r() * 20), log = []; let st = 0, next = 0, i = 0;
    for (; i < 360 && s.grind; i++) {                       // (sees the needle 0.28 s late, and not exactly)
      log.push(s.grind.bal); const seen = log[Math.max(0, i - 34)] + (r() - 0.5) * 0.12;
      if (i >= next) { st = Math.abs(seen) > 0.22 ? Math.sign(seen) * (0.6 + 0.4 * r()) : 0; next = i + 10 + r() * 14; }
      step(w, s, { ...emptyInput(), steer: st }, DT);
    }
    if (s.grind) ok++;
  }
  assert.ok(ok / N > 0.6 && ok / N < 0.95, `${(100 * ok / N).toFixed()}% held (it was 5%)`);
  for (const t of [0, 4, 30]) { const [w, s] = onRail(0.9); s.grind.time = t; for (let i = 0; i < 60; i++) step(w, s, { ...emptyInput(), steer: 1 }, DT); assert.ok(s.grind && s.grind.bal < 0.6, `back from the edge after ${t} s`); }
});
