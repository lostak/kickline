import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lightOn, skyAt, skyProbe, withPlain } from '../src/skyprobe.js';
import { airAt } from '../src/scatter.js';
import '../src/litelight.js';
import { LightProbe, ShaderChunk, Vector3, SphericalHarmonics3 } from '../vendor/three.module.min.js';

const near = (a, b, e, m) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= e, `${m || ''} ${a} / ${b}`));
const lit = (sh, n) => lightOn(sh, n), even = { hor: [0.5, 0.6, 0.8], mid: [0.5, 0.6, 0.8], top: [0.5, 0.6, 0.8], haze: [0.5, 0.6, 0.8], glow: [0, 0, 0], air: null, airK: 0 };
const evening = (elev = 6) => { const c = [...airAt(elev, 1).c]; const m = Math.max(...c); return { hor: [0.8, 0.5, 0.3], mid: [0.5, 0.5, 0.6], top: [0.2, 0.3, 0.6], haze: [0.6, 0.45, 0.35], glow: [0, 0, 0], air: c.map((v) => v / m), airK: 1 }; };
const up = [0.7, 0.8, 1.1], down = [0.35, 0.28, 0.2], sun = [Math.cos(0.1), Math.sin(0.1), 0], full = (S, s = sun, cloud = 0) => withPlain(skyProbe(S, s, up, down, cloud), up, down);

test('the nine numbers mean what three means by them', () => {
  const sh = Array.from({ length: 27 }, (_, i) => Math.sin(i * 1.7)), three = new SphericalHarmonics3().fromArray(sh);
  for (const n of [[1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0.6, 0, -0.8], [0.48, 0.6, 0.64]]) { const v = three.getIrradianceAt(new Vector3(...n), new Vector3()); near(lit(sh, n), [v.x, v.y, v.z], 1e-5); }
  assert.equal(new LightProbe().sh.coefficients.length, 9);
});

test('plain light from above and below comes out the same', () => {
  const sh = withPlain(new Float32Array(27), up, down);
  for (const [n, w] of [[[0, 1, 0], 1], [[0, -1, 0], 0], [[1, 0, 0], 0.5], [[0.8, 0.6, 0], 0.8]]) near(lit(sh, n), up.map((u, k) => down[k] + (u - down[k]) * w), 1e-4);
});

test('flat ground keeps exactly the light it had, whatever the sky', () => {
  for (const S of [even, evening(2), evening(30)]) for (const cloud of [0, 1]) near(lit(full(S, sun, cloud), [0, 1, 0]), up, 1e-4);
});

test('an even sky lights every side alike', () => {
  const sh = full(even), a = lit(sh, [1, 0, 0]); for (const n of [[-1, 0, 0], [0, 0, 1], [0.6, 0, -0.8]]) near(lit(sh, n), a, 0.01);
});

test('in the evening the wall toward the sun is brighter and warmer than the one behind', () => {
  const sh = full(evening()), to = lit(sh, [1, 0, 0]), from = lit(sh, [-1, 0, 0]);
  assert.ok(to[0] > from[0] * 1.15, `${to} / ${from}`); assert.ok(to[0] / to[2] > (from[0] / from[2]) * 1.1, 'warmer');
  const turned = full(evening(), [-sun[0], sun[1], 0]); near(lit(turned, [-1, 0, 0]), to, 0.02, 'it goes with the sun');
});

test('clouds even it out', () => {
  const d = (c) => { const sh = full(evening(), sun, c); return lit(sh, [1, 0, 0])[0] - lit(sh, [-1, 0, 0])[0]; }; assert.ok(d(1) < d(0) * 0.65); assert.ok(d(1) > 0);
});

test('no side is ever black, nor lit more than twice as much', () => {
  for (const S of [evening(-3), evening(1), evening(60), { ...evening(1), glow: [3, 2, 1] }]) { const sh = full(S); for (let i = 0; i < 100; i++) { const y = 1 - 2 * (i + 0.5) / 100, r = Math.sqrt(1 - y * y), n = [Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r]; lit(sh, n).forEach((v, k) => { const plain = down[k] + (up[k] - down[k]) * (1 + y) / 2; assert.ok(v > 0 && v < plain * 2.05, `${v} of ${plain}`); }); } }
});

test('the sky it looks at is the one that is drawn', () => {
  const src = readFileSync(new URL('../src/skyfog.js', import.meta.url), 'utf8'), at = src.match(/vec3 kSkyAt[^`]*/)[0];
  assert.match(at, /smoothstep\(0\.0, 0\.18, h\).*smoothstep\(0\.18, 0\.7, h\).*exp\(-h \* 7\.0\).*smoothstep\(0\.0, 0\.11, h\)/);
  const S = evening(); near(skyAt(S, 0, 0), S.haze, 1e-9); near(skyAt({ ...S, airK: 0 }, 1, 0), S.top, 1e-9);
});

test('Low uses it in place of the picture, and only then', () => {
  const r = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  assert.match(r, /if \(!bare && this\.bareLight\) this\.probe\.sh\.zero\(\); this\.bareLight = bare; this\.hemi\.visible = this\.side\.visible = !bare; if \(bare\) \{ this\.scene\.environment = null; this\.skyLight\(\); return; \}/);
});

test('the soft light from the side is in the same sum: as much on flat ground, more toward it, less away from it', () => {
  const way = [60, 50, 80].map((v) => v / Math.hypot(60, 50, 80)), side = [0.2, 0.22, 0.4], plain = withPlain(new Float32Array(27), up, down), sh = withPlain(new Float32Array(27), up, down, side, way), more = (n) => lit(sh, n)[1] - lit(plain, n)[1];
  assert.ok(Math.abs(more([0, 1, 0]) - side[1] * way[1]) < 1e-4); assert.ok(more(way) > side[1] * 0.7 && more(way) < side[1]); assert.ok(more(way.map((v) => -v)) < 0);
  const low = withPlain(new Float32Array(27), [0.45, 0.55, 0.95], [0.03, 0.028, 0.03], [0.17, 0.18, 0.42].map((v) => v * 0.6), way); for (let i = 0; i < 100; i++) { const y = 1 - 2 * (i + 0.5) / 100, r = Math.sqrt(1 - y * y); if (y > -0.5) assert.ok(lit(low, [Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r]).every((v) => v > 0)); }
});

test('only the first four numbers are used, and without a picture of the sky the shader sums no more than those', () => {
  const sh = full(evening()); assert.ok(sh.slice(12).every((v) => v === 0)); assert.ok(!ShaderChunk.lights_pars_begin.replace(/#ifdef USE_ENVMAP\n[\s\S]*?#endif/g, '').includes('shCoefficients[ 4 ]')); assert.ok(ShaderChunk.lights_pars_begin.includes('shCoefficients[ 3 ]'));
});

test('a painted shadow on Low keeps the sky\'s part of the light: blue in the evening, gray at noon, next to nothing under clouds', async () => {
  const { paintedShade, DEEP, LEFT, DARK } = await import('../src/skyprobe.js'), lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  // the evening as render.js has it (hemi 0xc9cfdc x 1.6, sun 0xffb878 x 3.4 a quarter up). High's own shadow there, measured on the plaza: 0.41, 0.58, 0.75 of the sunny ground
  const eve = paintedShade([0.934, 0.998, 1.146], [0.863, 0.413, 0.162]); [0.41, 0.58, 0.75].forEach((v, k) => assert.ok(Math.abs(eve[k] - v) < 0.05, `${eve}`)); assert.ok(Math.abs(lum(eve) - DEEP) < 1e-3);
  const noon = paintedShade([0.9, 0.95, 1], [2.6, 2.5, 2.3]); assert.ok(noon[2] / noon[0] < 1.3 && Math.abs(lum(noon) - DARK) < 1e-6, `${noon}`);
  // measured at midday beside High, on a pale plaza: a third of the sunny ground's light is left. And it never goes black
  const day = paintedShade([0.936, 1.118, 1.5], [2.086, 1.835, 1.493]); assert.ok(Math.abs(lum(day) - LEFT * 0.373) < 0.003, `${day}`); assert.ok(Math.abs(lum(paintedShade([0.01, 0.01, 0.01], [3, 3, 3])) - DARK) < 1e-6);
  const gray = paintedShade([1, 1, 1], [0.05, 0.05, 0.05]); assert.ok(gray.every((v) => v > 0.9 && v <= 1), `${gray}`); let was = 0; for (let s = 2; s >= 0; s -= 0.1) { const v = paintedShade([1, 1, 1], [s, s, s])[1]; assert.ok(v >= was - 1e-9 && v <= 1); was = v; }
  assert.deepEqual(paintedShade([1, 1, 1], [0, 0, 0]), [1, 1, 1]); assert.deepEqual(paintedShade([0, 0, 0], [0, 0, 0]), [1, 1, 1]);
});
