// Grinds: drag by surface and by grind vs slide, sparks off metal (pooled, trailing behind you, gone
// in a third of a second), and the trucks steering with the lean.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SparkPool, sparkRate, SPARK_MAX, SPARK_LIFE } from '../src/sparks.js';
import { createSkater, step, emptyInput, grindDrag, GRIND_DRAG, SLIDE_DRAG } from '../src/physics.js';
import { buildSkater, TRUCK_MAX } from '../src/render.js';
import { createWorld } from '../src/world.js';

const DT = 1 / 120;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const flatN = () => ({ x: 0, y: 1, z: 0 });

test('grind drag: rail < coping < ledge, slides drag 1.6× a grind', () => {
  assert.ok(GRIND_DRAG.rail < GRIND_DRAG.coping && GRIND_DRAG.coping < GRIND_DRAG.ledge);
  near(grindDrag('ledge', 'slide'), GRIND_DRAG.ledge * SLIDE_DRAG, 1e-12);
  near(grindDrag('rail', 'straight'), GRIND_DRAG.rail, 1e-12);
  near(grindDrag('mystery', 'straight'), GRIND_DRAG.rail, 1e-12, 'unknown kinds grind like a rail');
});

function grindFor(kind, gk, secs) {
  const rail = { id: 1, kind, pts: [[0, 1, 0], [0, 1, 40]] };
  const w = { size: 1000, round: false, rails: [rail], height: () => 0, normal: flatN };
  const s = createSkater(w, { x: 0, z: 1, yaw: 0, speed: 0 });
  s.grounded = false; s.pos = { x: 0, y: 1, z: 1 };
  s.grind = { rail, seg: 0, t: 1 / 40, sgn: 1, speed: 6, bal: 0, time: 0, kind: gk, name: gk === 'slide' ? 'Boardslide' : '50-50 Grind', pts: 250 };
  for (let i = 0; i < secs * 120; i++) step(w, s, emptyInput(), DT);
  return s;
}
test('on a level 40 m rail, 1 s of grinding loses exactly the surface drag', () => {
  for (const [kind, gk] of [['rail', 'straight'], ['ledge', 'straight'], ['rail', 'slide'], ['coping', 'slide']]) {
    const s = grindFor(kind, gk, 1);
    assert.ok(s.grind, `${kind} ${gk} still on`);
    near(s.grind.speed, 6 - grindDrag(kind, gk) * 1, 1e-6, `${kind} ${gk}`);
  }
});

test('sparks: metal only, more the faster you go, capped', () => {
  assert.equal(sparkRate('ledge', 10), 0);
  assert.equal(sparkRate('rail', 1), 0);
  assert.ok(sparkRate('rail', 4) < sparkRate('rail', 7));
  near(sparkRate('coping', 5), 77, 1e-9);
  assert.equal(sparkRate('rail', 50), 140);
});

test('spark pool: emits the rate, trails behind the rider, all gone a third of a second after the grind', () => {
  const p = new SparkPool();
  let n = 0;
  for (let i = 0; i < 60; i++) { n += p.emit({ x: 0, y: 1, z: i * 6 / 120 }, 0, 1, 6, 'rail', DT); p.update(DT); }
  near(n, sparkRate('rail', 6) * 0.5, 1, 'half a second of sparks');
  // every live spark moves along the rail slower than the rider (6 m/s), so it falls behind
  let live = 0;
  for (let i = 0; i < SPARK_MAX; i++) if (p.life[i] > 0) { live++; assert.ok(p.vel[i * 3 + 2] < 6 * 0.45, 'slower than you'); }
  assert.ok(live > 10 && live <= SPARK_MAX);
  for (let i = 0; i < Math.ceil(SPARK_LIFE * 120) + 1; i++) p.update(DT);
  assert.equal(p.update(DT), 0, 'all out');
  assert.equal(p.pos.length, SPARK_MAX * 3, 'fixed pool, never grows');
});

test('trucks steer with the carve: front truck into the turn, back truck out, capped', () => {
  const w = createWorld();
  const sk = buildSkater();
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 0 });
  s.vel = { x: 0, y: 0, z: 7 };
  for (let i = 0; i < 40; i++) { step(w, s, { ...emptyInput(), steer: -1 }, DT); step(w, s, { ...emptyInput(), steer: -1 }, DT); sk.update(s, 1 / 60, w); }
  // steer −1 = turning left = yaw increasing = toward +x at yaw 0; front truck is trucks[1] (nose, +z)
  const [back, front] = sk.parts.trucks;
  assert.ok(front.rotation.y > 0.05, `front truck points into the turn: ${front.rotation.y.toFixed(3)}`);
  near(back.rotation.y, -front.rotation.y, 1e-12, 'back truck mirrors it');
  assert.ok(front.rotation.y <= TRUCK_MAX);
  // straighten out: trucks come back to centre
  for (let i = 0; i < 60; i++) { step(w, s, emptyInput(), DT); step(w, s, emptyInput(), DT); sk.update(s, 1 / 60, w); }
  near(front.rotation.y, 0, 0.01);
});
