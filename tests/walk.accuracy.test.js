// Off the board (src/walk.js): step off, walk/run at the right speeds, climb out of a pool, a wall too
// tall to climb stops you, hop height, get back on. Bradley, Dec 20 2026: "sometimes it's hard to
// leave pools".
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { createSkater, emptyInput } from '../src/physics.js';
import { canStepOff, startWalk, endWalk, walkStep, WALK_V, RUN_V, HOP_V, STEP_UP, WALK_ACC } from '../src/walk.js';
import { G } from '../src/physics.js';

const W = createWorld(), DT = 1 / 120;
const run = (s, inp, secs) => { let ev = []; for (let t = 0; t < secs; t += DT) ev = ev.concat(walkStep(W, s, { ...emptyInput(), ...inp }, DT)); return ev; };
const deepest = (sp) => { const [x0, x1, z0, z1] = sp.bounds; let best = null; for (let x = x0; x <= x1; x += 0.5) for (let z = z0; z <= z1; z += 0.5) { const h = W.height(x, z); if (!best || h < best.h) best = { x, z, h }; } return best; };

test('step off only when rolling on the ground; momentum carries into the stride; back on rolls at walking pace', () => {
  const s = createSkater(W, { x: -30, z: 0, yaw: 0, speed: 6 });
  assert.equal(canStepOff(s), true);
  for (const k of [{ grounded: false }, { grind: {} }, { bail: 1 }, { flip: {} }, { manual: {} }, { wallride: {} }]) assert.equal(canStepOff({ ...s, ...k }), false, JSON.stringify(k));
  assert.equal(startWalk(W, s), true);
  assert.equal(s.walk.v, RUN_V, 'rolling at 6 m/s you hit the ground running (capped at a run)');
  run(s, {}, 2);
  assert.ok(Math.abs(s.walk.v) < 1e-9, 'stops when nothing is held');
  assert.equal(startWalk(W, s), false, 'already walking');
  run(s, { push: true }, 1);
  assert.ok(Math.abs(s.walk.v - WALK_V) < 1e-9, `walks at ${WALK_V}`);
  assert.ok(endWalk(W, s));
  assert.equal(s.walk, null);
  assert.ok(Math.abs(Math.hypot(s.vel.x, s.vel.z) - WALK_V) < 1e-9 && s.grounded);
});

test('walking covers the right ground: 10 s walking ~19 m, running ~46 m, turning on the spot', () => {
  const s = createSkater(W, { x: -200, z: -150, yaw: 0, speed: 0 }); startWalk(W, s);
  const x0 = s.pos.x, z0 = s.pos.z;
  run(s, { push: true }, 10);
  const d = Math.hypot(s.pos.x - x0, s.pos.z - z0);
  const ramp = (v) => v * v / (2 * WALK_ACC);
  assert.ok(Math.abs(d - (WALK_V * 10 - ramp(WALK_V))) < 0.05, `walked ${d}`);
  const s2 = createSkater(W, { x: -200, z: -150, yaw: Math.PI / 2, speed: 0 }); startWalk(W, s2);
  run(s2, { push: true, slide: true }, 10);
  assert.ok(Math.abs(s2.pos.x + 200 - (RUN_V * 10 - ramp(RUN_V))) < 0.05, `ran ${s2.pos.x + 200}`);
  const y0 = s2.yaw; run(s2, { steer: 1 }, 1);
  assert.ok(Math.abs(s2.yaw - (y0 - 3)) < 0.05, 'turns 3 rad/s, right = negative yaw like riding');
});

test('a hop leaves the ground ~0.5 m and lands back', () => {
  const s = createSkater(W, { x: -200, z: -150, yaw: 0, speed: 0 }); startWalk(W, s);
  run(s, {}, 0.1);
  let top = 0; walkStep(W, s, { ...emptyInput(), ollie: true }, DT);
  for (let t = 0; t < 1.2; t += DT) { walkStep(W, s, { ...emptyInput(), ollie: true }, DT); top = Math.max(top, s.pos.y - W.height(s.pos.x, s.pos.z)); }
  const want = HOP_V * HOP_V / (2 * G);
  assert.ok(Math.abs(top - want) < 0.05, `hop ${top} vs ${want}`);
  assert.equal(s.walk.air, false); assert.ok(s.grounded);
});

test('climbing out of the pool: from the deep end, walk to the wall and up, out onto the deck', () => {
  const pool = W.spot('moon-bowl'), d = deepest(pool);
  assert.ok(d.h < -2.5, `deep end ${d.h}`);
  // aim at the nearest point that's back at deck level
  let out = null;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 32) for (let r = 1; r < 25; r += 0.25) {
    const x = d.x + Math.sin(a) * r, z = d.z + Math.cos(a) * r;
    if (W.height(x, z) > -0.01) { if (!out || r < out.r) out = { a, r }; break; }
  }
  const s = createSkater(W, { x: d.x, z: d.z, yaw: out.a, speed: 0 }); startWalk(W, s);
  let t = 0;
  for (; t < 20 && s.pos.y < -0.01; t += DT) walkStep(W, s, { ...emptyInput(), push: true }, DT);
  assert.ok(s.pos.y > -0.01, `still in the pool at y ${s.pos.y.toFixed(2)} after ${t.toFixed(1)} s`);
  assert.ok(t < out.r / WALK_V * 3 + 2, `took ${t.toFixed(1)} s for ${out.r} m`);
  run(s, { push: true }, 1.5);
  assert.ok(Math.abs(s.pos.y - W.height(s.pos.x, s.pos.z)) < 0.01, 'standing on the deck');
});

test('a wall taller than you can climb stops you', () => {
  // find a vertical face higher than STEP_UP somewhere in the city (mega ramp / rooftops side)
  let face = null;
  for (const sp of W.spots) {
    const [x0, x1, z0, z1] = sp.bounds;
    for (let x = x0; x <= x1 && !face; x += 0.25) for (let z = z0; z <= z1 && !face; z += 0.25) for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const dx = Math.sin(a), dz = Math.cos(a), h0 = W.height(x, z);
      if (W.height(x + dx * 0.3, z + dz * 0.3) - h0 > STEP_UP + 0.5 && Math.abs(W.height(x - dx * 1.5, z - dz * 1.5) - h0) < 0.01 && Math.abs(W.height(x - dx * 0.75, z - dz * 0.75) - h0) < 0.01) { face = { x, z, a, h0, id: sp.id }; break; }
    }
    if (face) break;
  }
  assert.ok(face, 'found a tall wall');
  const s = createSkater(W, { x: face.x - Math.sin(face.a) * 1.2, z: face.z - Math.cos(face.a) * 1.2, yaw: face.a, speed: 0 }); startWalk(W, s);
  const ev = run(s, { push: true }, 3);
  const past = (s.pos.x - face.x) * Math.sin(face.a) + (s.pos.z - face.z) * Math.cos(face.a);
  assert.ok(past < 0.05 && s.pos.y < face.h0 + 0.05, `went through/over at ${face.id}: ${past} y ${s.pos.y}`);
  assert.ok(ev.some((e) => e.type === 'walkBlocked'));
});
