// Skating along a wall (Bradley's phone video, Dec 18 2026: "Let's fix this type of sideways skating
// issue"). Right at a wall's foot the world's normal takes a sample off the wall top and comes out
// horizontal: the rider was drawn lying on their side against the building, pushed up the wall and
// slammed again and again. Now the ground beside a wall is the ground, the rider keeps a little room
// from the face, and a hard head-on hit still slams.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { createSkater, step, emptyInput, rideNormal, WALL_CLEAR, WALL_SLAM } from '../src/physics.js';
import { buildSkater } from '../src/render.js';
import { createWorld } from '../src/world.js';

const DT = 1 / 120;
const H = (x) => (x > 5 ? 4 : 0);
const N = (x, z) => { const e = 0.03, hx = H(x + e) - H(x - e); const l = Math.hypot(hx, 2 * e); return { x: -hx / l, y: 2 * e / l, z: 0 * z }; };
const wallWorld = { size: 1000, round: false, rails: [], height: H, normal: N };

// ride toward/along the wall, pushing on and off; check every grounded frame like the screen would
function along(world, start, steer = 0, secs = 5, faceX = 5, dir = 1) {
  const s = createSkater(world, start), sk = buildSkater(), up = new THREE.Vector3(), q = new THREE.Quaternion();
  const out = { worstUp: 1, minGap: 9, maxY: 0, bails: [], frames: 0 };
  for (let i = 0; i < secs * 120; i++) {
    const ev = step(world, s, { ...emptyInput(), push: i % 60 < 30, steer }, DT);
    for (const e of ev) if (e.type === 'bail') out.bails.push(e.reason);
    if (i % 2) continue;                                   // a 60 fps screen
    sk.update(s, 1 / 60, world); sk.root.updateMatrixWorld(true);
    sk.parts.tilt.getWorldQuaternion(q); up.set(0, 1, 0).applyQuaternion(q);
    if (s.grounded && s.bail <= 0 && i > 120) {
      out.frames++;
      out.worstUp = Math.min(out.worstUp, up.y);
      out.minGap = Math.min(out.minGap, (faceX - s.pos.x) * dir);
    }
    out.maxY = Math.max(out.maxY, s.pos.y);
  }
  return out;
}

test('the ground at a wall foot is flat ground, not the wall', () => {
  const n = rideNormal(wallWorld, 4.99, 0);
  assert.ok(N(4.99, 0).y < 0.1, 'the world normal there is (nearly) horizontal');
  assert.ok(n.y > 0.999, `ride normal up ${n.y}`);
  // away from walls it is exactly the world's own normal (custom normals, ramps, ledge edges)
  const ramp = { height: (x) => x * 0.5, normal: () => ({ x: -0.447, y: 0.894, z: 0 }) };
  assert.deepEqual(rideNormal(ramp, 2, 0), { x: -0.447, y: 0.894, z: 0 });
  const ledge = { height: (x) => (x < 3 ? 1 : 0), normal: () => ({ x: 0, y: 1, z: 0 }) };
  assert.deepEqual(rideNormal(ledge, 2.99, 0), { x: 0, y: 1, z: 0 }, 'a drop beside you is left to the world');
  // a quarter pipe going vertical: the steep part is the ramp, not a wall
  const qp = { height: (x) => { const d = x - 6; return d <= 0 ? 0 : d >= 3 ? 9 : 3 - Math.sqrt(9 - d * d); }, normal: (x) => ({ x: -0.99, y: 0.14, z: 0 * x }) };
  assert.equal(rideNormal(qp, 8.97, 0).y, 0.14);
});

test('skating along a building: rider stays upright, keeps room from the face, never climbs the wall', () => {
  for (const yaw of [0.15, 0.35, 0.6]) for (const steer of [0, -0.3]) {
    const r = along(wallWorld, { x: 3, z: 0, yaw, speed: 6 }, steer);
    assert.ok(r.frames > 100, 'rode');
    assert.ok(r.worstUp > Math.cos(10 * Math.PI / 180), `yaw ${yaw} steer ${steer}: rider tipped to ${(Math.acos(r.worstUp) * 180 / Math.PI).toFixed(0)}°`);
    assert.ok(r.minGap >= WALL_CLEAR / 3, `yaw ${yaw} steer ${steer}: ${r.minGap.toFixed(3)} m from the face`);
    assert.equal(r.maxY, 0, 'never went up the wall');
    assert.deepEqual(r.bails, [], 'no slams from a glancing ride');
  }
});

test('a hard head-on hit still slams', () => {
  const r = along(wallWorld, { x: 0, z: 0, yaw: Math.PI / 2, speed: WALL_SLAM + 2 }, 0, 1);
  assert.deepEqual(r.bails, ['Slammed into a wall']);
});

test('real geometry: along the 16 m block in Kickline City, upright the whole way', () => {
  const w = createWorld();
  assert.equal(w.height(60.05, -40), 16); assert.equal(w.height(59.95, -40), 0);
  // the block's west face is x = 60 (z -46..-34); ride north along it, angled slightly in
  const r = along(w, { x: 59.2, z: -49, yaw: 0.2, speed: 5 }, 0, 2.2, 60, 1);
  assert.ok(r.frames > 50);
  assert.ok(r.worstUp > Math.cos(10 * Math.PI / 180), `tipped ${(Math.acos(r.worstUp) * 180 / Math.PI).toFixed(0)}°`);
  assert.ok(r.maxY < 0.3, 'never went up the block');
});
