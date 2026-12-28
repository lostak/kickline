// The light in the air (src/airlight.js): how much sunny air there is along a look, and that the picture it goes by holds the real heights
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { AIR, GROW, toward, sunny, AIR_GLSL, airTexture, NOTHING } from '../src/airlight.js';
import '../src/skyfog.js';
import { RAY_FRAG } from '../src/rays.js';
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b} (to ${e})`), low = () => -1e4;

test('the steps add up to the way it looks, and each is longer than the last', () => {
  let s = AIR.FIRST, all = 0; for (let i = 0; i < AIR.STEPS; i++) { all += s; s *= GROW; } near(all, AIR.FAR, 0.01); assert.ok(GROW > 1);
  near(sunny(low, low, [0, 2, 0], [0, 0, 1]), AIR.FAR, 0.01, 'open air');
});
test('air sends on all the light it catches, more of it ahead: over all ways it averages one', () => {
  let sum = 0; const N = 20000; for (let i = 0; i < N; i++) sum += toward(-1 + 2 * (i + 0.5) / N) / N; near(sum, 1, 1e-3);
  assert.ok(toward(1) > 4 && toward(0) < 1 && toward(-1) < toward(0));
});
test('a band of shade across a street: the sunny part of the way is found to within a step', () => {
  const tops = (x, z) => (z > 20 && z < 60 ? 12 : -1e4); let sum = 0; const N = 64;
  for (let i = 0; i < N; i++) sum += sunny(tops, low, [0, 2, 0], [0, 0, 1], (i + 0.5) / N) / N;     // (the pixels each start elsewhere in their step, and are blurred together)
  near(sum, AIR.FAR - 40, 3); assert.equal(sunny(() => 12, low, [0, 2, 0], [0, 0, 1]), 0);
  assert.ok(sunny(() => 12, low, [0, 2, 0], [0, 0.6, 0.8]) > 60, 'over the edge of the shade there is sun again');
});
test('it ends at a wall, at the ground, and at whatever stands in the picture', () => {
  const wall = (x, z) => (z > 30 ? 20 : -1e4); let sum = 0; for (let i = 0; i < 64; i++) sum += sunny(low, wall, [0, 2, 0], [0, 0, 1], (i + 0.5) / 64) / 64; near(sum, 30, 5);
  for (const far of [0.4, 3, 17, 80]) near(sunny(low, low, [0, 2, 0], [0, 0, 1], 0.5, far), far, 1e-6, 'a thing at');
  assert.ok(sunny(low, () => 0, [0, 2, 0], [0, -0.5, 0.866]) < 8);
});
test('the shader walks the same way as the sum tested here', () => {
  const has = (t) => assert.ok(AIR_GLSL.includes(t), t); has(`i < ${AIR.STEPS};`); has(`s = ${AIR.FIRST.toFixed(5)}`); has(`s *= ${GROW.toFixed(5)}`); has(`float g = ${AIR.AHEAD.toFixed(5)}`); has(`far * ${AIR.FAR.toFixed(5)}`);
  assert.ok(RAY_FRAG.includes('vec4 kAir(')); assert.equal((RAY_FRAG.match(/{/g) || []).length, (RAY_FRAG.match(/}/g) || []).length);
});
test('things tell how far off they are, in the measure the light goes by; what one can see through does not', () => {
  const c = THREE.ShaderChunk.dithering_fragment, m = c.match(/#if defined\( OPAQUE \)[^\n]*\n\s*gl_FragColor\.a = min\(1\.0, vFogDepth \* ([\d.]+)\);/); assert.ok(m); near(+m[1] * AIR.FAR, 1, 1e-3);
  assert.match(c, /#if defined\( OPAQUE \)[^\n]*!defined\( TONE_MAPPING \)/, 'only into the picture the light is laid on: on the way straight to the screen it would let the page behind shine through');
  assert.ok(!/gl_FragColor\.a\s*=/.test(fs.readFileSync(new URL('../src/post.js', import.meta.url), 'utf8')));
});
test('the picture of the heights: right to a hundredth or so, used again when it fits, and made anew when not', () => {
  const n = 8, tops = Float32Array.from({ length: 64 }, (_, k) => k * 1.7 - 20), solid = Float32Array.from({ length: 64 }, (_, k) => (k === 5 ? -1e9 : k * 0.3)), t = airTexture({ tops, solid, n });
  for (let k = 0; k < 64; k++) { near(THREE.DataUtils.fromHalfFloat(t.image.data[k * 2]), tops[k], 0.07); if (k !== 5) near(THREE.DataUtils.fromHalfFloat(t.image.data[k * 2 + 1]), solid[k], 0.02); }
  assert.ok(THREE.DataUtils.fromHalfFloat(t.image.data[11]) < -8000); assert.equal(airTexture({ tops, solid, n }, t), t);
  let gone = 0; t.addEventListener('dispose', () => gone++); const b = airTexture({ tops: new Float32Array(16), solid: new Float32Array(16), n: 4 }, t); assert.notEqual(b, t); assert.equal(gone, 1); assert.notEqual(airTexture({ tops, solid, n }, NOTHING), NOTHING);
});
