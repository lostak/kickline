// Light that goes in and comes out elsewhere (src/sss.js): leaves against the sun, and skin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SSS, outOf, through, skinLight, afterSun, lightThrough, skin } from '../src/sss.js';
import * as THREE from '../vendor/three.module.min.js';

test('through leaves: a rim lets more out than the middle, most of it toward you when the sun is behind', () => {
  assert.equal(through(2, 0.6), 0, 'the lit side: straight in and out'); assert.equal(through(2, 0), 0, 'the rim'); assert.equal(through(2, -1), 4, 'right behind it: across the whole crown');
  let was = 9; for (let n = 0; n >= -1; n -= 0.1) { const v = outOf(through(2, n), 0.8, 1); assert.ok(v < was); was = v; }
  assert.equal(outOf(0, 1, 1), 1); assert.ok(Math.abs(outOf(0, 1, 0) - SSS.AROUND) < 1e-12); assert.equal(outOf(0, 1, -1), outOf(0, 1, 0), 'from the sun\'s own side nothing extra'); assert.ok(outOf(3, 1, 1) < 0.06, 'three metres of leaves swallow it');
});
test('skin: full in the sun, soft and red at the edge of the shade, dark on the far side', () => {
  for (const v of skinLight(1)) assert.ok(Math.abs(v - 1) < 1e-12);
  const [r, g, b] = skinLight(-0.05); assert.ok(r > g && g > b, `${r} ${g} ${b}`); assert.ok(r > 0.005 && r < 0.2); for (const v of skinLight(-0.5)) assert.equal(v, 0, 'no light on the back of a head');
  for (let n = -1; n < 1; n += 0.05) { const a = skinLight(n), c = skinLight(n + 0.05); a.forEach((v, i) => { assert.ok(c[i] >= v - 1e-12, 'never darker toward the sun'); assert.ok(v >= Math.max(0, n) - 0.06 && v <= Math.max(0, n) + 0.2, `${n}: ${v}`); }); }
});
test('it goes into three\'s own lights once, for the sun only', () => {
  for (const more of [skin('1.0'), lightThrough({ thin: '1.0', tint: 'vec3(1.0)' })]) { const s = afterSun(more); assert.equal(s.split(more).length, 2); assert.ok(s.indexOf(more) > s.indexOf('NUM_DIR_LIGHTS > 0')); assert.ok(s.indexOf(more) < s.indexOf('NUM_RECT_AREA_LIGHTS > 0')); assert.equal(s.replace(/\n#if \( UNROLLED_LOOP_INDEX == 0 \)[\s\S]*?#endif\n(?=\s*\t?\}?)/, '').length < s.length, true); }
  assert.throws(() => afterSun('x', 'something else')); assert.ok(THREE.ShaderChunk.lights_fragment_begin.includes('RE_Direct'));
});
