// The shade corners and trees give a real place's ground (src/shelter.js): dark where walls meet the ground and in their corners,
// open ground untouched, slopes not darkened by themselves; and Low's painted sun shadows lie where the sun puts them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { treeShade, lightRows } from '../src/ao.js';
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
test('a treetop\'s shadow is as wide as the treetop, falls where the sun puts it on low and high ground, and lets a palm\'s light through', () => {
  const half = 50, n = 200, cell = 0.5, step = (x) => (x > 20 ? 4 : 0), h = new Float32Array(n * n); for (let k = 0; k < n * n; k++) h[k] = step(-half + (k % n + 0.5) * cell);
  const lay = (trees, sun) => run(treeShade(new Float32Array(n * n).fill(1), { h, n, cell, half, trees }, sun)).out, see = (sh, x, z) => sh[Math.floor((z + half) / cell) * n + Math.floor((x + half) / cell)], sun = { x: -1, y: 1, z: 0 };
  const T = { x: -20, z: 0, r: 3, low: 7, top: 13 }, a = lay([T], sun); let dark = 0; for (let z = -8; z < 8; z += cell) dark += (1 - see(a, -9.9, z + 0.1)) * cell; assert.ok(Math.abs(dark - 6) < 0.5, `${dark} m wide, 10 m on`);
  assert.equal(see(a, -20, 0), 1, 'the sun gets in under it'); assert.equal(see(a, -30, 0), 1, 'nothing on the sunny side'); assert.equal(a.filter((v) => v < 0.5).length > 0 && see(a, -10, 6), 1);
  const up = lay([{ ...T, x: 18 }], sun), flat = lay([{ ...T, x: 0 }], sun), mid = (sh) => { let s = 0, w = 0; sh.forEach((v, k) => { s += (1 - v) * (-half + (k % n + 0.5) * cell); w += 1 - v; }); return s / w; }; assert.ok(Math.abs(mid(flat) - 10) < 0.6, `${mid(flat)}`); assert.ok(Math.abs(mid(up) - 24) < 0.6, `on the terrace 4 m up it lies 4 m nearer: ${mid(up)}`);
  assert.ok(Math.abs(see(lay([{ ...T, thin: 0.3 }], sun), -10, 0) - 0.3) < 1e-6, 'a palm'); assert.equal(see(lay([T, { ...T, thin: 0.3 }], sun), -10, 0), 0, 'two over each other: the darker one'); lay([{ ...T, x: 49 }, { ...T, x: -80 }], { x: -5, y: 0.01, z: 1 });
});
test('every ground gets it: a real place\'s skate plaza (it had none), and the trees of Kickline City', async () => {
  const { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'), line = (s) => src.split('\n').find((l) => l.includes(s));
  for (const f of ['  buildPlaza() {', '  buildPockets(geo) {']) assert.match(line(f), /withAO\(spotMaterial\(\), this\.ao\)/); assert.match(line('work: lightRows('), /trees: this\.crowned/);
  const w = { size: 20, height: () => 0 }, sun = { x: -1, y: 1, z: 0 }, trees = [], it = lightRows(w, sun, { trees }); it.next(); trees.push({ x: -8, z: 0, r: 3, low: 7, top: 13 }); const b = run(it).out, g = (x) => b.data[(Math.floor(20 / b.cell) * b.n + Math.floor((x + 20) / b.cell)) * 2 + 1]; assert.equal(g(2), 0, 'also when they are planted while it is worked out'); assert.equal(g(-8), 255);
});
test('it is done in small bits', () => { const { n } = run(shelter({ built: house, bare: () => 0, half: 50, n: 200, sun: { x: 1, y: 1, z: 0 } })); assert.ok(n > 200, `${n} bits`); });
