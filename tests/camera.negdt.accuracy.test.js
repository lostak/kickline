// A frame step of zero or below (rAF's timestamp can be a hair before the time taken at load) must
// leave the camera where it is. It used to turn the camera's x/z into NaN for good: the level vanished
// from view while the HUD carried on (caught by the shadow smoke test, Dec 20 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { followVec, followScalar, ChaseCam } from '../src/camera.js';
import { createWorld } from '../src/world.js';

test('followVec / followScalar: a zero or negative step changes nothing and never makes NaN', () => {
  for (const dt of [0, -0.004, -1]) {
    const st = { x: 1, y: 2, z: 3, vx: 0, vy: 0, vz: 0 };
    followVec(st, { x: 1, y: 2, z: 3 }, dt, 8, 40, 30);
    assert.deepEqual(st, { x: 1, y: 2, z: 3, vx: 0, vy: 0, vz: 0 });
    followVec(st, { x: 5, y: 2, z: 3 }, dt, 8, 40, 30, { x: 1, y: 0, z: 0 });
    assert.deepEqual(st, { x: 1, y: 2, z: 3, vx: 0, vy: 0, vz: 0 });
    const a = { x: 0.3, v: 0 };
    assert.equal(followScalar(a, 1, dt, 4.5, 9, 3.2, true), 0.3);
    assert.equal(a.v, 0);
  }
});

test('chase camera after a negative first step still follows the rider normally', () => {
  const w = createWorld(), c = new ChaseCam(); c.reset(Math.PI / 2);
  const s = { pos: { x: -27, y: 0, z: -0.76 }, vel: { x: 1.7, y: 0, z: 0 }, yaw: Math.PI / 2, grounded: true, bail: 0 };
  c.update(0.016, s, w, {});
  const r0 = c.update(-0.003, s, w, {});
  for (const k of ['x', 'y', 'z']) assert.ok(Number.isFinite(r0.pos[k]), `pos.${k} ${r0.pos[k]}`);
  let r; for (let i = 0; i < 60; i++) { s.pos.x += 1.7 / 60; r = c.update(1 / 60, s, w, {}); }
  for (const k of ['x', 'y', 'z']) assert.ok(Number.isFinite(r.pos[k]));
  assert.ok(r.pos.x < s.pos.x - 3 && r.pos.x > s.pos.x - 7, `behind the rider: cam ${r.pos.x} rider ${s.pos.x}`);
});
