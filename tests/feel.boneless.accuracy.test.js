// Boneless: K pressed while loading the ollie plants the front foot; keep holding K and let go of
// Space to jump off it, BONELESS_POP higher than the same ollie. Scored and named like skaters say it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { createSkater, step, emptyInput, G, BONELESS_POP } from '../src/physics.js';
import { scoreAir, BONELESS, moveBook } from '../src/tricks.js';
import { buildSkater } from '../src/render.js';

const DT = 1 / 120;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const flat = { size: 1000, round: false, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };

// roll at 5 m/s, load for `load` steps (K pressed at step `kAt`, held until `kOff`), release, fly
function hop({ kAt = -1, kOff = 1e9, load = 40 } = {}) {
  const s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 5 });
  const evs = [];
  let vy = null, maxY = 0, manual = false, boneSeen = false;
  for (let i = 0; i < 260; i++) {
    const inp = { ...emptyInput(), ollie: i < load, grab: i >= kAt && i < kOff && kAt >= 0, press: i === kAt ? 'grab' : null };
    evs.push(...step(flat, s, inp, DT));
    if (s.bone) boneSeen = true;
    if (s.manual) manual = true;
    if (!s.grounded && vy === null) vy = s.vel.y + G * DT;   // the pop speed, before this step's gravity
    maxY = Math.max(maxY, s.pos.y);
  }
  return { s, evs, vy, maxY, manual, boneSeen, land: evs.find((e) => e.type === 'land') };
}

test('boneless pops BONELESS_POP m/s higher than the same ollie, and flies that much higher', () => {
  const ol = hop(), bo = hop({ kAt: 10 });
  near(bo.vy - ol.vy, BONELESS_POP, 1e-9, 'pop speed');
  // h = v²/2g
  near(bo.maxY - ol.maxY, (bo.vy ** 2 - ol.vy ** 2) / (2 * G), 0.02, 'height');
  assert.ok(bo.land.air.boneless && !ol.land.air.boneless);
  assert.ok(bo.boneSeen, 'front foot planted while loading');
});

test('K while loading never starts a manual; let go of K before the pop and it is a plain ollie', () => {
  assert.equal(hop({ kAt: 10 }).manual, false);
  const r = hop({ kAt: 10, kOff: 25 });
  assert.equal(r.land.air.boneless, false);
  near(r.vy, hop().vy, 1e-9, 'same pop as an ollie');
});

test('scoring and names: Boneless, Boneless Indy, Fakie Boneless, Boneless FS 180', () => {
  const air = (x) => ({ t: 0.5, spin: 0, popped: true, flips: [], grabs: [], vert: false, boneless: true, ...x });
  const b = scoreAir(air(), 0.8);
  assert.equal(b.name, 'Boneless'); assert.equal(b.points, BONELESS.pts);
  const g = scoreAir(air({ grabs: [{ name: 'Indy', pts: 150, t: 0.3 }] }), 0.8);
  assert.equal(g.name, 'Boneless Indy'); assert.equal(g.points, BONELESS.pts + 150 + 150);
  assert.equal(scoreAir(air({ fakie: true }), 0.8).name, 'Fakie Boneless');
  near(scoreAir(air({ fakie: true }), 0.8).points, BONELESS.pts * 1.1, 1e-9, 'fakie +10%');
  assert.equal(scoreAir(air({ spin: -Math.PI }), 0.8).name, 'Boneless BS 180');
  // dropping in off a vert wall is never a boneless (the flag only counts on a street pop)
  assert.equal(scoreAir(air({ vert: true, popped: false }), 0.8).name, 'Air');
  assert.ok(moveBook().some((r) => /Boneless/.test(r.name)));
});

test('the planted foot is on the ground off the heel side while loading, and back on the board in the air', () => {
  const sk = buildSkater(), s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 0 });
  s.vel = { x: 0, y: 0, z: 0 };
  const front = sk.parts.legs[1].foot, p = new THREE.Vector3();
  s.bone = true; s.crouch = 0.8; s.charge = 0.8;
  for (let i = 0; i < 30; i++) { s.time += 1 / 60; sk.update(s, 1 / 60, flat); }
  sk.root.updateMatrixWorld(true);
  front.getWorldPosition(p);
  assert.ok(p.y < 0.03, `planted foot at ${p.y.toFixed(3)} m`);
  assert.ok(p.x < -0.2, `off the heel side (x ${p.x.toFixed(2)})`);
  s.bone = false; s.grounded = false; s.pos.y = 0.6; s.air = { t: 0.3, spin: 0, popped: true, flips: [], grabs: [], boneless: true };
  for (let i = 0; i < 30; i++) { s.time += 1 / 60; s.air.t += 1 / 60; sk.update(s, 1 / 60, flat); }
  sk.root.updateMatrixWorld(true);
  front.getWorldPosition(p);
  assert.ok(p.y > 0.6 && Math.abs(p.x) < 0.1, `back on the board (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
});
