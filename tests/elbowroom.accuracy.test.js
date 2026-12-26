// Beside a wall the drawn rider keeps arms, head and board out of it (src/elbowroom.js); the ride itself is not touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { elbowRoom, easeRoom, ROOM } from '../src/elbowroom.js';
import { buildSkater } from '../src/render.js';
import { createSkater, WALL_CLEAR } from '../src/physics.js';

const flat = { size: 1000, round: false, rails: [], normal: () => ({ x: 0, y: 1, z: 0 }) };
const walls = (f) => ({ ...flat, height: (x, z) => (f(x, z) ? 6 : 0) }), one = walls((x) => x > 5);
const room = (world, s, up = 1) => { const o = elbowRoom(world, s, up, { x: 0, z: 0 }); return [o.x + 0, o.z + 0]; };
const at = (x, z, yaw, more = {}) => ({ pos: { x, y: 0, z }, yaw, grounded: true, bail: 0, ...more });

test('standing off: just far enough for the board, less when you roll along the wall, nothing in the open', () => {
  assert.deepEqual(room(one, at(3, 0, 1)), [0, 0]);
  const nose = room(one, at(5 - WALL_CLEAR, 0, Math.PI / 2)), along = room(one, at(5 - WALL_CLEAR, 0, 0));
  assert.ok(Math.abs(-nose[0] - (ROOM.BODY + ROOM.ENDS - WALL_CLEAR)) < 0.02, `${nose[0]}`); assert.ok(Math.abs(nose[1]) < 1e-6);
  assert.ok(-along[0] > 0.1 && -along[0] < 0.24, `${along[0]}`);
  // a corner: off both walls
  const c = room(walls((x, z) => x > 5 || z > 5), at(4.8, 4.8, Math.PI / 4)); assert.ok(c[0] < -0.1 && c[1] < -0.1, `${c}`);
});

test('not in the air, on a rail, a wall or a ramp, lying down, or beside what is low; never over an edge', () => {
  for (const more of [{ grounded: false }, { grind: {} }, { lip: {} }, { wallride: {} }, { bail: 1 }, { walk: { climb: 1 } }]) assert.deepEqual(room(one, at(4.8, 0, 1, more)), [0, 0], JSON.stringify(more));
  assert.deepEqual(room(one, at(4.8, 0, 1), 0.7), [0, 0]);
  assert.deepEqual(room({ ...flat, height: (x) => (x > 5 ? 0.6 : 0) }, at(4.8, 0, Math.PI / 2)), [0, 0], 'a ledge');
  assert.deepEqual(room({ ...flat, height: (x) => (x > 5 ? 3 * (x - 5) : 0) }, at(4.8, 0, Math.PI / 2)), [0, 0], 'a steep slope is no face');
  assert.deepEqual(room({ ...flat, height: (x) => (x > 5 ? 6 : x < 4.7 ? -1 : 0) }, at(4.8, 0, Math.PI / 2)), [0, 0], 'a narrow walk');
});

test('the drawn rider: whichever way the board points, next to nothing is left inside the wall', () => {
  for (const yaw of [0, 0.4, 0.8, 1.2, Math.PI / 2, -0.8, 2.4]) {
    const deep = (world) => {
      const sk = buildSkater(), s = createSkater(world, { x: 5 - WALL_CLEAR, z: 0, yaw, speed: 0 }); s.grounded = true;
      for (let i = 0; i < 60; i++) { s.time += 1 / 60; sk.update(s, 1 / 60, world); } sk.root.updateMatrixWorld(true);
      assert.equal(s.pos.x, 5 - WALL_CLEAR, 'the ride is not moved');
      return new THREE.Box3().setFromObject(sk.root, true).max.x - 5;
    };
    const was = deep({ ...flat, height: () => 0 }), is = deep(one);
    assert.ok(is < 0.1, `yaw ${yaw}: ${is.toFixed(2)} m inside (was ${was.toFixed(2)})`); assert.ok(is < was - 0.08);
  }
});

test('it comes and goes smoothly, at any frame rate', () => {
  const run = (dt) => { const p = { x: 0, z: 0 }; for (let t = 0; t < 0.2 - 1e-9; t += dt) easeRoom(p, { x: -0.3, z: 0 }, dt); return p.x; };
  assert.ok(Math.abs(run(1 / 120) - run(1 / 30)) < 0.004); assert.ok(run(1 / 60) < -0.25 && run(1 / 60) > -0.3);
  const p = easeRoom({ x: 0, z: 0 }, { x: -0.4, z: 0 }, 1 / 60); assert.ok(p.x > -0.08, 'no jump in one frame');
});
