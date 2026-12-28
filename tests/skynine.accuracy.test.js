import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, MATT, TOWN, LUM, way, nineOf, inTown, SkyNine } from '../src/skynine.js';
import '../src/litelight.js';
import { softHue, SOFT, sideLight } from '../src/render.js';
import { withPlain } from '../src/skyprobe.js';
import { Color, LightProbe, ShaderChunk, Vector3, DataUtils } from '../vendor/three.module.min.js';

const readings = (f) => Array.from({ length: LOOKS }, (_, i) => [...f(way(i)), 1]).flat();
const probe = (n) => { const p = new LightProbe(); p.sh.fromArray(n); return (d) => p.sh.getIrradianceAt(new Vector3(...d), new Vector3()).toArray(); };
const ALL = Array.from({ length: 300 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 300, r = Math.sqrt(1 - y * y), a = i * 1.7; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
// the light on a surface facing n from a sky (or ground) of one color a direction, added up the long way
const BALL = Array.from({ length: 4000 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 4000, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
const lightFrom = (sky) => { const L = BALL.map(sky); return (n) => { const o = [0, 0, 0]; BALL.forEach((d, i) => { const c = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (c > 0) for (let k = 0; k < 3; k++) o[k] += L[i][k] * c * 4 * Math.PI / 4000; }); return o; }; };
const evening = ([x, y, z]) => (y < 0 ? [0.03, 0.027, 0.02] : [0.2 + 0.9 * Math.exp(-6 * y) * (0.5 + 0.5 * x), 0.3 + 0.4 * Math.exp(-6 * y), 0.6 - 0.2 * Math.exp(-6 * y) * z]);

test('the directions are spread evenly over the ball', () => {
  const s = [0, 0, 0]; for (let i = 0; i < LOOKS; i++) { const d = way(i); assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-9); d.forEach((v, k) => { s[k] += v / LOOKS; }); } s.forEach((v) => assert.ok(Math.abs(v) < 0.01));
});

test('light the nine can hold comes back exactly', () => {
  const want = Float32Array.from({ length: 27 }, (_, i) => Math.sin(i * 1.7) + (i < 3 ? 3 : 0)), got = nineOf(readings(probe(want)));
  want.forEach((v, i) => assert.ok(Math.abs(v - got[i]) < 1e-4, `${i}: ${v} / ${got[i]}`));
});

test('an evening sky over dark ground: every side of a house gets its light to within two hundredths', () => {
  const real = lightFrom(evening), nine = probe(nineOf(readings(real))), top = Math.max(...real([0, 1, 0])); let worst = 0;
  for (const d of ALL) { const a = real(d), b = nine(d); for (let k = 0; k < 3; k++) worst = Math.max(worst, Math.abs(a[k] - b[k]) / top); }
  assert.ok(worst < 0.02, `off by ${worst}`); assert.ok(real([1, 0, 0])[0] > real([-1, 0, 0])[0] * 1.2, 'the side toward the sunset is the warmer one');
});

test('the numbers come back later, and only the last ones asked for count', async () => {
  const sky = readings(() => [0.5, 0.6, 0.7]), asked = [], R = { getRenderTarget: () => null, setRenderTarget() {}, render() {}, readRenderTargetPixelsAsync: (t, x, y, w, h, out) => new Promise((ok) => asked.push(() => { sky.forEach((v, i) => { out[i] = DataUtils.toHalfFloat(v); }); ok(out); })) };
  const s = new SkyNine(R), got = [], env = { mipmaps: [1, 2, 3, 4] }, a = s.ask(env, () => got.push('old')), b = s.ask(env, (n) => got.push(n)); assert.equal(got.length, 0); assert.equal(s.mat.uniforms.last.value, 3);
  asked.forEach((f) => f()); await a; await b; assert.equal(got.length, 1); const flat = inTown(new Float32Array([0.5, 0.6, 0.7])); probe(got[0])([0, 1, 0]).forEach((v, k) => assert.ok(Math.abs(v - flat[k]) < 1e-3));
  R.readRenderTargetPixelsAsync = () => Promise.reject(new Error('no')); await s.ask(env, () => got.push('never')); assert.equal(got.length, 1, 'a chip that can\'t say changes nothing');
  R.readRenderTargetPixelsAsync = async () => {}; await s.ask(env, () => got.push('never')); assert.equal(got.length, 1, 'nor does one that sends nothing');
});

test('in the shaders: the picture until the numbers are there, never both, and never on top of each other', () => {
  const m = ShaderChunk.lights_fragment_maps, b = ShaderChunk.lights_fragment_begin, p = ShaderChunk.lights_pars_begin;
  assert.match(m, /#ifdef USE_LIGHT_PROBES\s+if \( lightProbe\[ 0 \]\.g > 0\.0 \) iblIrradiance \+= [^;]+; else\s+#endif\s+\{ iblIrradiance \+= getIBLIrradiance\( geometryNormal \); iblIrradiance = mix\( iblIrradiance, dot\( iblIrradiance, vec3\( 0\.2126,0\.7152,0\.0722 \) \) \* vec3\( 1\.07,1\.001,0\.784 \), 0\.550 \); \}/);
  assert.match(b, /#ifndef ENVMAP_TYPE_PMREM\s+irradiance \+= getLightProbeIrradiance\( lightProbe, geometryNormal \);\s+#endif/);
  assert.match(p, /#ifdef USE_ENVMAP\s+result \+= shCoefficients\[ 4 \][\s\S]+shCoefficients\[ 8 \][^;]+;\s+#endif\s+return result;/, 'Low leaves the last five out');
  assert.ok(m.includes(`material.roughness > ${MATT} ) iblRadiance = iblIrradiance * RECIPROCAL_PI; else iblRadiance = getIBLRadiance(`));
});

test('in town the shade is as bright as before and less blue, whichever way a wall faces', () => {
  const real = nineOf(readings(([x, y]) => [0.35 + 0.2 * x, 0.6 + 0.1 * y, 1.3])), town = inTown(Float32Array.from(real)), a = probe(real), b = probe(town), lum = (c) => c[0] * LUM[0] + c[1] * LUM[1] + c[2] * LUM[2];
  for (const d of ALL) {
    const p = a(d), q = b(d); assert.ok(Math.abs(lum(q) / lum(p) - 1) < 1e-4, 'as bright'); assert.ok(q[2] / q[0] < 0.62 * p[2] / p[0], `${p} / ${q}`); assert.ok(q[2] > q[0], 'still blue');
    // (the same sum the shader does with the picture of the sky)
    p.forEach((v, k) => assert.ok(Math.abs(v + (lum(p) * TOWN.warm[k] - v) * TOWN.k - q[k]) < 1e-5));
  }
  const gray = inTown(new Float32Array([1.07, 1.001, 0.784])); [1.07, 1.001, 0.784].forEach((v, k) => assert.ok(Math.abs(v - gray[k]) < 1e-5, 'sunlight stays as it is'));
});

test('one sun: only the first light has a mirror image where the picture of the sky is there to mirror', () => {
  const b = ShaderChunk.lights_fragment_begin, dir = b.slice(b.indexOf('#if ( NUM_DIR_LIGHTS > 0 )')), sum = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  const [, first, rest] = dir.match(/#if \( UNROLLED_LOOP_INDEX == 0 \) \|\| ! defined\( USE_LIGHT_PROBES \) \|\| ! defined\( ENVMAP_TYPE_PMREM \)\s+([\s\S]+?)\s+#else\s+([\s\S]+?)\s+#endif/);
  assert.equal(first, sum); assert.equal(rest, `{ vec3 kShine = reflectedLight.directSpecular; ${sum} reflectedLight.directSpecular = kShine; }`); assert.ok(b.split(sum).length <= 5 + 1 && dir.indexOf('pragma unroll_loop_end') > dir.indexOf('kShine'));
});

test('the soft light from the side is as bright at every hour, and no purple by day', () => {
  for (const sky of [0x7fb0ec, 0x4a3a7a, 0x0b1638, 0xe8b27a]) { const c = softHue(new Color(sky), new Color()), l = c.r * LUM[0] + c.g * LUM[1] + c.b * LUM[2]; assert.ok(Math.abs(l - SOFT) < 1e-6, `${sky.toString(16)}: ${l}`); }
  const day = softHue(new Color(0x7fb0ec), new Color()), old = new Color(0x7f8cff); assert.ok(day.g > day.r * 1.2, 'the blue of a day sky is no purple'); assert.ok(day.b / day.g < 0.5 * old.b / old.g);
});

test('the soft light from the side: on flat ground what a light from there gives, most toward it, the same as Low has', () => {
  const rim = { color: new Color(0.3, 0.4, 0.9), intensity: 0.5 }, l = { color: new Color(), groundColor: new Color(), intensity: 9 }; sideLight(rim, l); const way = new Vector3(60, 50, 80).normalize(), low = withPlain(new Float32Array(27), [0, 0, 0], [0, 0, 0], [0.15, 0.2, 0.45], way.toArray()), at = probe(low);
  for (const d of ALL) { const k = 0.5 * way.dot(new Vector3(...d)) + 0.5, e = ['r', 'g', 'b'].map((c) => l.intensity * (l.groundColor[c] + (l.color[c] - l.groundColor[c]) * k)); at(d).forEach((v, q) => assert.ok(Math.abs(v - e[q]) < 1e-3, `${d}: ${v} ${e[q]}`)); }
  assert.ok(Math.abs(at([0, 1, 0])[2] - 0.45 * way.y) < 1e-3);
});
