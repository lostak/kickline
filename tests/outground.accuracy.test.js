// The ground outside the town (render.js rimOf, farGround, spreadRings): it takes up where the town's own ground ends, also on a hillside,
// lies on the real land farther out, and is there without a photo as well.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { RIM_FADE, RIM_POINTS, Scene3D, spreadRings } from '../src/render.js';

const P = Scene3D.prototype, SIZE = 400;
// a steep town: a valley 18 m deep and 60 m wide across it, on a slope
const hill = (x, z) => 0.04 * x - 18 * Math.exp(-(((x * 0.6 + z * 0.8) / 45) ** 2)) + 3 * Math.sin(z / 40);
const scene = (land) => ({ world: { size: SIZE, base: hill }, rimYs: null, rimOf: P.rimOf, rimLevel: P.rimLevel, farGround: P.farGround, land, landOff: 0 });

test('at the edge the ground outside is where the town\'s ground is, all the way round', () => {
  const s = scene(null); let worst = 0;
  for (let i = 0; i < 1440; i++) { const a = (i / 1440) * 2 * Math.PI, x = Math.cos(a) * SIZE * 0.99, z = Math.sin(a) * SIZE * 0.99; worst = Math.max(worst, Math.abs(s.farGround(x, z) + 0.3 - hill(x, z))); }
  assert.ok(worst < 0.25, `off by ${worst.toFixed(2)} m`); assert.equal(s.rimOf().hs.length, RIM_POINTS);
});

test('past the fade it lies on the real land', () => {
  const s = scene({ at: hill });
  for (let i = 0; i < 200; i++) { const a = i * 2.4, r = SIZE + RIM_FADE + 1 + i * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; assert.ok(Math.abs(s.farGround(x, z) + 0.3 - hill(x, z)) < 1e-9); }
});

test('its rings are close together at the town and wider farther out; nothing moves round, and both edges stay', () => {
  const r0 = SIZE * 0.98, r1 = 1300, g = new THREE.RingGeometry(r0, r1, 256, 32).rotateX(-Math.PI / 2), p = g.attributes.position, was = p.array.slice(); spreadRings(p, r0, r1);
  const rows = [...Array(33)].map((_, j) => Math.hypot(p.getX(j * 257 + 5), p.getZ(j * 257 + 5)));
  assert.ok(Math.abs(rows[0] - r0) < 0.01 && Math.abs(rows[32] - r1) < 0.01); const steps = rows.slice(1).map((r, j) => r - rows[j]);
  assert.ok(steps[0] < 8 && steps.every((d, j) => d > 0 && (!j || d > steps[j - 1] - 0.01)) && steps[31] < 45, steps.map((d) => d.toFixed(1)).join(' '));
  for (let i = 0; i < p.count; i += 97) assert.ok(Math.abs(Math.sin(Math.atan2(p.getZ(i), p.getX(i)) - Math.atan2(was[i * 3 + 2], was[i * 3]))) < 1e-5);
});

test('the drawn ground: no more than a hand off where it meets the town, and on the land between its points', () => {
  const s = scene({ at: hill }), r0 = SIZE * 0.98, g = new THREE.RingGeometry(r0, 1300, 256, 32).rotateX(-Math.PI / 2), p = g.attributes.position; spreadRings(p, r0, 1300);
  const off = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 256; i++) { const k = j * 257 + i, x = (p.getX(k) + p.getX(k + 1)) / 2, z = (p.getZ(k) + p.getZ(k + 1)) / 2, y = (s.farGround(p.getX(k), p.getZ(k)) + s.farGround(p.getX(k + 1), p.getZ(k + 1))) / 2; off.push(Math.abs(y - s.farGround(x, z))); }
  assert.ok(Math.max(...off) < 0.25, Math.max(...off).toFixed(2));
});

test('a town whose photo did not come has it too', async () => {
  const { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  assert.match(src, /if \(S\.imagery \|\| this\.land\) \{\s*\/\/ finer where/); assert.match(src, /if \(\(S\.imagery \|\| this\.land\) && this\.farRing\)/);
});
