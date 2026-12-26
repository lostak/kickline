// The shade corners and trees give a real place's ground (src/shelter.js): dark where walls meet the ground and in their corners,
// open ground untouched, slopes not darkened by themselves; and Low's painted sun shadows lie where the sun puts them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHELTER, shelter, shine, underTree } from '../src/shelter.js';

const run = (g) => { let q, n = 0; do { q = g.next(); n++; } while (!q.done); return { out: q.value, n }; };
const at = (o, x, z, c = 0) => o.data[(Math.floor((z + o.half) / (o.half * 2) * o.n) * o.n + Math.floor((x + o.half) / (o.half * 2) * o.n)) * 2 + c] / 255;
const house = (x, z) => (x > 0 && x < 20 && z > 0 && z < 20) || (x > 20 && x < 40 && z > 0 && z < 40) ? 10 : 0;

test('along a wall it is darker, in a corner darker still, out in the open and on the roof not at all', () => {
  const { out } = run(shelter({ built: house, bare: () => 0, half: 50, n: 200 })), wall = at(out, 10, -0.6), corner = at(out, 19.3, 20.7), open = at(out, -30, -30);
  assert.equal(open, 1); assert.equal(at(out, 10, 10), 1, 'the middle of the roof'); assert.ok(wall < 0.75 && wall > 0.4, `wall ${wall}`); assert.ok(corner < wall - 0.08, `corner ${corner}, wall ${wall}`);
  let was = 0; for (const d of [0.6, 2, 4, 7]) { const v = at(out, 10, -d); assert.ok(v >= was, `${d} m from the wall: ${v}`); was = v; } assert.equal(was, 1); assert.equal(out.data[1], 255, 'no sun asked for: no shadow');
});
test('a hillside is as light as flat land, and a house on it as dark as on the flat', () => {
  const hill = (x, z) => x * 0.3 + Math.sin(z / 9), a = run(shelter({ built: hill, bare: hill, half: 50, n: 200 })).out; for (let k = 0; k < a.data.length; k += 2) assert.equal(a.data[k], 255);
  const b = run(shelter({ built: (x, z) => hill(x, z) + house(x, z), bare: hill, half: 50, n: 200 })).out, flat = run(shelter({ built: house, bare: () => 0, half: 50, n: 200 })).out; for (const [x, z] of [[10, -0.6], [19.3, 20.7], [-5, 5]]) assert.ok(Math.abs(at(b, x, z) - at(flat, x, z)) < 0.01);
});
test('under a tree: darkest by the trunk, nothing past its crown', () => {
  assert.ok(Math.abs(underTree(0, 3) - (1 - SHELTER.LEAFY)) < 1e-9); assert.equal(underTree(4, 3), 1); let was = 0; for (let d = 0; d < 4; d += 0.1) { const v = underTree(d, 3); assert.ok(v >= was); was = v; }
  const { out } = run(shelter({ built: () => 0, bare: () => 0, half: 30, n: 120, trees: [{ x: 8, z: -5, r: 3, low: 3, top: 9 }] })); assert.ok(Math.abs(at(out, 8, -5) - underTree(0, 3)) < 0.03); assert.equal(at(out, 13, -5), 1);
});
test('Low\'s sun shadows: a house\'s as long as the sun makes it, a treetop\'s away from its trunk', () => {
  const sun = { x: -1, y: 1, z: 0 }, tree = { x: -30, z: -30, r: 3, low: 6, top: 12 }, { out } = run(shelter({ built: (x, z) => (x > 0 && x < 6 && z > -10 && z < 10 ? 10 : 0), bare: () => 0, half: 50, n: 256, trees: [tree], sun }));
  assert.ok(at(out, 10, 0, 1) < 0.1, 'behind the house'); assert.ok(at(out, 14, 0, 1) < 0.1, '8 m behind it, 10 m tall, sun at 45 degrees'); assert.ok(at(out, 19, 0, 1) > 0.9, 'past its shadow'); assert.ok(at(out, -4, 0, 1) > 0.9, 'the sunny side');
  assert.ok(at(out, -21, -30, 1) < 0.15, 'the treetop\'s shadow is 9 m on'); assert.ok(at(out, -30, -30, 1) > 0.9, 'and the sun gets in under it');
  run(shine(out, { x: 1, y: 1, z: 0 })); assert.ok(at(out, -4, 0, 1) < 0.1 && at(out, 10, 0, 1) > 0.9, 'later in the day it lies on the other side');
});
test('it is done in small bits', () => { const { n } = run(shelter({ built: house, bare: () => 0, half: 50, n: 200, sun: { x: 1, y: 1, z: 0 } })); assert.ok(n > 200, `${n} bits`); });
