// Snow (src/snow.js, rain.js): when it falls and how much lies, by the weather service's own numbers; what it covers and what has been swept; that it is
// gone without a trace where there is none, and that it changes nothing about how you ride.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { SNOW, SNOWY, snowOf, coverOfSnow, whiteAt, withSnow, keepsSnow, snowMesh } from '../src/snow.js';
import { RAIN, rainOf, greyOf, wanted, Weather, fetchWeather } from '../src/rain.js';
import { withLamps } from '../src/nightlight.js';

test('which codes are snow, and how hard: never with rain, always under a grey sky', () => {
  const all = Array.from({ length: 100 }, (_, c) => c), S = all.filter((c) => snowOf(c) > 0); assert.deepEqual(S, [71, 73, 75, 77, 85, 86]);
  for (const c of S) { assert.equal(rainOf(c), 0); assert.ok(greyOf(c, 0) >= 0.9); } assert.ok(snowOf(71) < snowOf(73) && snowOf(73) < snowOf(75) && snowOf(85) < snowOf(86));
});

test('how white the ground is by how deep it lies: a dusting shows, a hand\'s width covers everything', () => {
  assert.equal(coverOfSnow(0), 0); assert.equal(coverOfSnow(undefined), 0); assert.equal(coverOfSnow(-1), 0); assert.equal(coverOfSnow(0.003), 0); assert.equal(coverOfSnow(0.05), 1); assert.equal(coverOfSnow(2), 1);
  let was = 0; for (let d = 0; d < 0.05; d += 0.001) { const c = coverOfSnow(d); assert.ok(c >= was && c <= 1); was = c; } assert.ok(coverOfSnow(0.01) > 0.3 && coverOfSnow(0.01) < 0.6);
});

test('what the weather should be with snow in it; without any it is exactly what it was', () => {
  assert.deepEqual(wanted({ live: { code: 0, cloud: 0, depth: 0 } }), { rain: 0, grey: 0 }); assert.deepEqual(wanted({ how: 'clear', live: { code: 75, cloud: 100, depth: 1 } }), { rain: 0, grey: 0 });
  assert.deepEqual(wanted({ live: { code: 0, cloud: 0, depth: 0.2 } }), { rain: 0, grey: 0, snow: 0, lie: 1 }, 'sun on old snow'); const w = wanted({ live: { code: 73, cloud: 100, depth: 0, temp: -4.5 } }); assert.equal(w.snow, 0.7); assert.equal(w.lie, SNOW.first); assert.equal(w.rain, 0);
  const a = wanted({ how: 'snow' }); assert.ok(a.snow > 0.3 && a.lie === 1 && a.rain === 0 && a.grey > 0.5); assert.deepEqual(wanted({ how: 'snow', city: true }), a, 'the app has it too'); for (let t = 0; t < RAIN.first + RAIN.every; t += 7) assert.ok(!wanted({ city: true, at: t }).snow, 'the city\'s own showers are rain');
});

test('it comes, piles up while it falls, and melts slowly; a place that has some has it at once', () => {
  const W = new Weather(); W.now({ rain: 0, grey: 0.9, snow: 0.7, lie: SNOW.first }); assert.equal(W.lie, SNOW.first); let last = W.lie; const go = (s, w, f) => { for (let t = 0; t < s; t += 0.05) { W.step(0.05, w); assert.ok(W.lie >= 0 && W.lie <= 1 && W.snow >= 0 && W.snow <= 1 && Math.abs(W.lie - last) < 0.03); last = W.lie; if (f) f(t); } };
  go(30, { rain: 0, grey: 0.9, snow: 0.7, lie: SNOW.first }); assert.ok(W.lie > SNOW.first + 0.08 && W.lie < 0.8, `${W.lie}`); go(300, { rain: 0, grey: 0.9, snow: 0.7, lie: SNOW.first }); assert.equal(W.lie, 1);
  let none = null; go(SNOW.melt + 10, { rain: 0, grey: 0 }, (t) => { if (!W.lie && none === null) none = t; }); assert.equal(W.snow, 0); assert.ok(Math.abs(none - SNOW.melt) < 2, `${none}`);
  const V = new Weather(); V.now({ rain: 0, grey: 0 }); let full = 0; for (let t = 0; t < 5 && !full; t += 0.05) { V.step(0.05, { rain: 0, grey: 0, snow: 0, lie: 1 }); if (V.lie === 1) full = t; } assert.ok(full > 1 && full < 3, `${full}`); V.now({ rain: 0, grey: 0 }); assert.equal(V.lie, 0, 'not carried to the next place');
});

test('the weather service is asked for the depth, and once more without it if it will not have that', async () => {
  const asked = []; const q = await fetchWeather(59.91, 10.75, { get: async (u) => { asked.push(u); return { ok: true, json: async () => ({ current: { weather_code: 73, cloud_cover: 100, snow_depth: 0.12, temperature_2m: -4.5 } }) }; } }); assert.deepEqual(q, { code: 73, cloud: 100, depth: 0.12, temp: -4.5 }); assert.equal(asked.length, 1);
  const old = await fetchWeather(1, 2, { get: async (u) => (/snow_depth/.test(u) ? { ok: false } : { ok: true, json: async () => ({ current: { weather_code: 3, cloud_cover: 80 } }) }) }); assert.deepEqual(old, { code: 3, cloud: 80, depth: 0, temp: null });
});

test('it lies on what faces the sky and on nothing else; the park is swept, a lawn is not', () => {
  const share = (keeps, up, lie = 1) => { let s = 0; for (let i = 0; i <= 100; i++) s += whiteAt(lie, keeps, up, i / 100); return s / 101; }, mid = (keeps) => { let s = 0; for (let i = 30; i <= 70; i++) s += whiteAt(1, keeps, 1, i / 100); return s / 41; };
  assert.ok(share(1, 1) > 0.99, 'a lawn, a roof'); assert.equal(share(1, 0), 0, 'a wall'); assert.equal(share(1, -1), 0, 'a ceiling'); assert.equal(share(1, 1, 0), 0, 'none lies'); assert.equal(share(SNOW.on.none, 1), 0, 'you');
  assert.ok(mid(SNOW.on.swept) < 0.02, `swept ${mid(SNOW.on.swept)}`); assert.ok(mid(SNOW.on.walk) > 0.05 && mid(SNOW.on.walk) < 0.6, `sidewalk ${mid(SNOW.on.walk)}`); let was = 0; for (let l = 0; l <= 1; l += 0.05) { const s = share(1, 1, l); assert.ok(s >= was - 1e-9); was = s; }
});

test('every lit material has it, as one program each: who keeps none differs by a number, not by a shader', () => {
  const sh = (m) => { const s = { uniforms: {}, vertexShader: THREE.ShaderLib[m.isMeshLambertMaterial ? 'lambert' : 'physical'].vertexShader, fragmentShader: THREE.ShaderLib[m.isMeshLambertMaterial ? 'lambert' : 'physical'].fragmentShader }; m.onBeforeCompile(s); return s; };
  const wall = withLamps(new THREE.MeshStandardMaterial()), me = withLamps(keepsSnow(new THREE.MeshStandardMaterial(), SNOW.on.none)), A = sh(wall), B = sh(me); assert.equal(A.fragmentShader, B.fragmentShader); assert.equal(wall.customProgramCacheKey(), me.customProgramCacheKey());
  assert.equal(A.uniforms.uSnowOn.value, 1); assert.equal(B.uniforms.uSnowOn.value, 0); assert.equal(A.uniforms.uSnow, SNOWY); assert.equal(B.uniforms.uSnow, SNOWY);
  assert.ok(A.fragmentShader.indexOf('uSnow.x > 0.0 && uSnowOn > 0.0') < A.fragmentShader.indexOf('#include <lights_physical_fragment>'), 'before the light falls on it'); assert.equal(SNOWY.value.x, 0, 'none to begin with');
  const leaf = new THREE.MeshLambertMaterial(); leaf.userData.foliage = {}; const C = sh(withLamps(leaf)); assert.match(C.fragmentShader, /uSnow\.x > 0\.0/); assert.doesNotMatch(C.fragmentShader, /roughnessFactor = mix\(roughnessFactor, 0\.92/);
  keepsSnow(me, 1); assert.equal(me.userData.snow, 0, 'said once'); const none = { uniforms: {}, fragmentShader: 'void main() {}' }; withSnow(none); assert.deepEqual(none, { uniforms: {}, fragmentShader: 'void main() {}' });
  // streets have their bank along the curb, water has none on it
  const src = readFileSync(new URL('../src/snow.js', import.meta.url), 'utf8'); assert.match(src, /#ifdef K_WATER\s+kKeep \*= 1\.0 - kW;/); const render = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'); assert.match(render, /pv = kPaved = smoothstep/); assert.match(render, /'float kPaved = 0\.0;/);
});

test('the flakes: as many as the setting says, one draw, hidden until it snows; and riding knows nothing of any of it', () => {
  for (const q of ['low', 'medium', 'high']) { const m = snowMesh(q); assert.equal(m.geometry.instanceCount, SNOW.flakes[q]); assert.equal(m.visible, false); for (const v of m.geometry.attributes.aSeed.array) assert.ok(v >= 0 && v <= 1); } assert.ok(SNOW.flakes.low < SNOW.flakes.medium && SNOW.flakes.medium < SNOW.flakes.high);
  for (const f of ['physics.js', 'world.js']) assert.doesNotMatch(readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), /snow\.js|SNOWY/); assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /<option value="snow">Always snow<\/option>/);
});
