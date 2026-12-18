// Slams, wheels and landing into a manual, measured on the real model and physics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater, stepSlam, WHEEL_R } from '../src/render.js';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput, MANUAL_CATCH } from '../src/physics.js';
import { scoreAir } from '../src/tricks.js';

const w = createWorld();
const DT = 1 / 120;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const wp = (o) => o.getWorldPosition(new THREE.Vector3());
const headOf = (sk) => sk.parts.torso.children.find((m) => m.geometry && m.geometry.type === 'SphereGeometry' && Math.abs(m.position.y - 0.7) < 1e-6);

// ride at `speed` along +z (or fakie along -z), then slam; draw at 60 fps with physics at 120 Hz
function slamAt(speed, fakie = false) {
  const sk = buildSkater();
  const s = createSkater(w, { x: 0, z: 40, yaw: 0, speed: 0 });
  s.vel = { x: 0, y: 0, z: fakie ? -speed : speed }; s.switchStance = fakie;
  for (let i = 0; i < 20; i++) { step(w, s, emptyInput(), DT); step(w, s, emptyInput(), DT); sk.update(s, 1 / 60, w); }
  s.bail = 1.5;
  const frame = () => { step(w, s, emptyInput(), DT); step(w, s, emptyInput(), DT); sk.update(s, 1 / 60, w); sk.root.updateMatrixWorld(true); };
  return { sk, s, frame };
}

test('slam at 7 m/s: the board flies on ahead, bounces and rolls out; the rider goes down forward', () => {
  const { sk, s, frame } = slamAt(7);
  let maxUp = 0, minY = Infinity;
  for (let i = 0; i < 36; i++) { frame(); const b = wp(sk.parts.board); maxUp = Math.max(maxUp, b.y - w.height(b.x, b.z)); minY = Math.min(minY, b.y - w.height(b.x, b.z)); }
  const b = wp(sk.parts.board), r = sk.root.position, head = wp(headOf(sk));
  assert.ok(b.z - r.z > 0.9, `board ${(b.z - r.z).toFixed(2)} m ahead of the rider after 0.6 s`);
  assert.ok(maxUp > 0.15 && maxUp < 1.2, `thrown up ${maxUp.toFixed(2)} m, not launched`);
  assert.ok(minY > -0.05, 'never through the ground');
  assert.ok(head.y - r.y < 0.9, `rider down: head ${(head.y - r.y).toFixed(2)} m up`);
  assert.ok(head.z - r.z > 0.4, `fell toward the way they were rolling: ${(head.z - r.z).toFixed(2)}`);
  // get up: the board comes back under the feet, the rider stands
  s.bail = 0;
  for (let i = 0; i < 40; i++) { sk.update(s, 1 / 60, w); }
  sk.root.updateMatrixWorld(true);
  assert.ok(sk.parts.board.position.length() < 1e-6, 'board back on its trucks');
  assert.equal(sk.slamState(), null);
  assert.ok(wp(headOf(sk)).y - sk.root.position.y > 1.3, 'standing again');
});

test('slam riding fakie: the rider goes down toward the tail (the way they were rolling)', () => {
  const { sk, frame } = slamAt(6, true);
  for (let i = 0; i < 30; i++) frame();
  const head = wp(headOf(sk));
  assert.ok(head.z - sk.root.position.z < -0.4, `fell toward -z: ${(head.z - sk.root.position.z).toFixed(2)}`);
});

test('slam board flight: bounces to 30% and rolls to a stop, wheels- or grip-down', () => {
  const flat = { height: () => 0 };
  const sl = { p: new THREE.Vector3(0, 0.03, 0), v: new THREE.Vector3(0, -6, 5), rx: 0.4, ry: 0, wx: 6, wy: 3 };
  stepSlam(sl, 1 / 120, flat);
  near(sl.v.y, 1.8 - 12.5 / 120, 0.2, 'bounced at 30%');
  for (let i = 0; i < 900; i++) stepSlam(sl, 1 / 60, flat);
  assert.ok(Math.hypot(sl.v.x, sl.v.z) < 0.3, 'rolled out');
  near(Math.abs(Math.sin(sl.rx)), 0, 0.02, 'settled flat');
});

test('wheels turn with the ground: 4 m/s for 1 s = 4/r radians; keep spinning a little in the air', () => {
  const sk = buildSkater();
  const s = createSkater(w, { x: 0, z: 40, yaw: 0, speed: 0 });
  s.vel = { x: 0, y: 0, z: 4 };
  const wh = sk.parts.wheels[0];
  let total = 0, prev = 0;
  for (let i = 0; i < 60; i++) { sk.update(s, 1 / 60, w); let d = wh.rotation.x - prev; if (d < -Math.PI) d += 2 * Math.PI; total += d; prev = wh.rotation.x; }
  near(total, 4 / WHEEL_R, 0.5, 'rolled angle');
  assert.equal(sk.parts.wheels.length, 4);
  for (const x of sk.parts.wheels) assert.equal(x.rotation.x, wh.rotation.x);
  s.grounded = false; s.air = { t: 0 };
  sk.update(s, 1 / 60, w); const a = wh.rotation.x; sk.update(s, 1 / 60, w);
  let d = wh.rotation.x - a; if (d < -Math.PI) d += 2 * Math.PI;
  assert.ok(d > 0.5 * (4 / WHEEL_R) / 60, 'still spinning off the ground');
});

// ollie at 5 m/s; press K (grab) `early` seconds before touchdown and keep holding it
function landWithK(early, dir = 'n') {
  const s = createSkater(w, { x: 0, z: 30, yaw: 0, speed: 5 });
  const evs = [];
  // full-charge ollie: 121 steps of air (see physics.accuracy)
  for (let i = 0; i < 60; i++) evs.push(...step(w, s, { ...emptyInput(), ollie: true }, DT));
  evs.push(...step(w, s, emptyInput(), DT));
  const airSteps = 121, pressAt = airSteps - Math.round(early * 120);
  for (let i = 1; i < airSteps + 60; i++) {
    const held = i >= pressAt;
    evs.push(...step(w, s, { ...emptyInput(), dir, grab: held, press: i === pressAt ? 'grab' : null }, DT));
  }
  return { s, evs };
}

test('K pressed just before touchdown and held: lands straight into a manual, no scrap of grab scored', () => {
  const { s, evs } = landWithK(0.1);
  const types = evs.map((e) => e.type);
  const li = types.indexOf('land');
  assert.ok(li >= 0, 'landed');
  assert.equal(types[li + 1], 'manualStart');
  assert.deepEqual(evs[li].air.grabs, [], 'the 0.1 s grab is not scored');
  assert.ok(s.manual && s.manual.name === 'Manual' && s.manual.t > 0.4, 'still in the manual half a second later');
  const nose = landWithK(0.1, 'u').s;
  assert.equal(nose.manual && nose.manual.name, 'Nose Manual');
});

test('a real grab held into the landing scores, lands sloppy, and is not turned into a manual', () => {
  const { s, evs } = landWithK(MANUAL_CATCH + 0.15);
  const land = evs.find((e) => e.type === 'land');
  assert.equal(land.air.grabs.length, 1, 'held through touchdown: the grab still counts');
  assert.ok(land.air.grabs[0].t >= MANUAL_CATCH + 0.1, `its whole hold counts: ${land.air.grabs[0].t}`);
  assert.ok(land.sloppy && !land.perfect, 'let go late = sloppy landing');
  const sloppy = scoreAir(land.air, land.height, 'sloppy'), clean = scoreAir(land.air, land.height, '');
  assert.ok(/Grab|Air/.test(sloppy.name) && sloppy.points > 0, `scored as a grab: ${sloppy.name}`);
  assert.ok(sloppy.points < clean.points, 'worth less than letting go in time');
  assert.ok(!evs.some((e) => e.type === 'manualStart'), 'no manual');
  assert.equal(s.manual, null);
});
