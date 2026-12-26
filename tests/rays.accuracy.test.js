// God rays (src/rays.js): they come from between things in front of the sun, stop where something is in the way, fade away from the sun and
// are gone when it is behind you, by night and under a gray sky.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RAYS, RAY_FRAG, rayLight, rayStrength, walk } from '../src/rays.js';

test('a gap between two buildings lets a beam through, the buildings throw a shadow through the air', () => {
  // the sun behind a street at (0.5, 0.6): open sky in a gap, walls to both sides, all of it seen from pixels lower down
  const gap = (x, y) => (Math.abs(x - 0.5) < 0.05 && y > 0.45 ? 1 : 0), beam = walk(gap, 0.5, 0.2, 0.5, 0.6), wall = walk(gap, 0.8, 0.2, 0.5, 0.6), open = walk(() => 1, 0.5, 0.2, 0.5, 0.6);
  assert.ok(beam > 0.15, `beam ${beam}`); assert.ok(beam > 1.8 * wall, `${beam} beside ${wall}`); assert.ok(open > beam, 'less than with nothing in the way'); assert.equal(walk(() => 0, 0.5, 0.2, 0.5, 0.6), 0, 'sun hidden: nothing');
  assert.ok(walk(() => 1, 0.5, 0.5, 0.5, 0.6) > 1.5 * walk(() => 1, 0.5, 0, 0.5, 0.6), 'weaker farther from the sun'); assert.ok(walk(() => 1, 0.5, 0.6, 0.5, 0.6) <= 1.0001);
});
test('only with the sun ahead, and it comes in and goes out without a jump', () => {
  assert.equal(rayStrength(0.5, 0.5, 1, 1), 1); assert.equal(rayStrength(0.5, 0.5, -0.2, 1), 0); assert.equal(rayStrength(-RAYS.EDGE, 0.5, 0.5, 1), 0); assert.equal(rayStrength(0.5, 0.5, 1, 0), 0);
  let last = 1; for (let x = 1; x < 1.5; x += 0.01) { const k = rayStrength(x, 0.5, 0.8, 1); assert.ok(k <= last + 1e-9 && last - k < 0.06, `${x}`); last = k; } assert.equal(last, 0);
});
test('by the hour: a low sun gives most, noon a little, rain and night none', () => {
  assert.equal(rayLight(-5), 0); assert.ok(rayLight(6) > 0.95); assert.ok(rayLight(60) > 0.3 && rayLight(60) < 0.45); assert.equal(rayLight(6, 1), 0);
});
test('the shader walks the same way, and cheaply', () => {
  assert.ok(RAYS.STEPS / 16 < 1.5, 'under a look and a half for a pixel of the full picture'); const all = Array.from({ length: RAYS.STEPS }, (_, i) => RAYS.DECAY ** i).reduce((a, b) => a + b);
  assert.ok(Math.abs(+RAY_FRAG.match(/acc \* ([\d.]+)/)[1] * all - 1) < 1e-3); assert.ok(Math.abs(+RAY_FRAG.match(/sun - vUv\) \* ([\d.]+)/)[1] * RAYS.STEPS - RAYS.REACH) < 1e-3); assert.ok(RAY_FRAG.includes(`i < ${RAYS.STEPS}`));
});
