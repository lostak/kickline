// The weather (src/rain.js): what the codes mean, when a shower comes, how it comes and goes, that dry costs and changes
// nothing, and that the sky it makes grey comes back exactly as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { RAIN, rainOf, greyOf, wanted, Weather, fetchWeather, rainMesh, WET } from '../src/rain.js';
import { withLamps } from '../src/nightlight.js';
import { Scene3D } from '../src/render.js';
import { BROLLY, brollyGeometry, PeopleView, ELBOW } from '../src/peopleview.js';
import { personLook } from '../src/people.js';
import { policyFor } from '../src/portal.js';

const bare = ({ rain, wet, grey }) => ({ rain, wet, grey });
test('the codes a weather service sends: rain is rain, snow and fog are only grey, a clear sky is left alone', () => {
  for (const c of [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]) { assert.ok(rainOf(c) > 0.3, `${c}`); assert.equal(greyOf(c, 10), 1); }
  for (const c of [0, 1, 2, 3, 45, 48, 71, 73, 75, 77, 85, 86]) assert.equal(rainOf(c), 0, `${c}`); assert.ok(rainOf(51) < rainOf(61) && rainOf(61) < rainOf(63) && rainOf(63) < rainOf(65));
  assert.equal(greyOf(0, 0), 0); assert.equal(greyOf(2, 50), 0); assert.ok(greyOf(3, 100) === 0.85 && greyOf(3, 80) > 0.4); assert.ok(greyOf(75, 0) > 0.8);
});

test('what it should be: the setting first, then the place, then a shower now and then in the city, and never over a story', () => {
  const dry = { rain: 0, grey: 0 }; assert.deepEqual(wanted({ how: 'clear', live: { code: 65, cloud: 100 } }), dry); assert.ok(wanted({ how: 'rain', live: { code: 0, cloud: 0 } }).rain > 0.5); assert.deepEqual(wanted({}), dry, 'not known: clear');
  assert.deepEqual(wanted({ live: { code: 63, cloud: 90 } }), { rain: 0.8, grey: 1 }); assert.deepEqual(wanted({ at: 400 }), dry, 'a real place never gets the city\'s showers');
  let rain = 0, start = null; for (let t = 0; t < RAIN.first + RAIN.every; t++) { const w = wanted({ city: true, at: t }); if (w.rain) { rain++; start = start ?? t; assert.equal(w.grey, 1, 'never out of a clear sky'); } }
  assert.ok(Math.abs(rain - RAIN.long) <= 1 && start > 240, `${rain} s from ${start}`); assert.ok(wanted({ city: true, at: start + RAIN.every }).rain > 0, 'and again'); assert.ok(rain / RAIN.every < 0.25, 'dry most of the time');
});

test('it comes and goes: grey first, then drops, then wet; the ground dries long after', () => {
  const W = new Weather(), dt = 0.05, see = {}; let last = { ...W }; const run = (s, w, f) => { for (let t = 0; t < s; t += dt) { W.step(dt, w); for (const k of ['rain', 'wet', 'grey']) { assert.ok(W[k] >= 0 && W[k] <= 1); assert.ok(Math.abs(W[k] - last[k]) < 0.02, `${k} jumps`); } last = { ...W }; f(t); } };
  run(60, { rain: 1, grey: 1 }, (t) => { if (W.grey > 0.1) see.grey ??= t; if (W.rain > 0.05) see.rain ??= t; if (W.wet > 0.5) see.wet ??= t; }); assert.ok(see.grey < see.rain && see.rain < see.wet, JSON.stringify(see)); assert.deepEqual(bare(W), { rain: 1, wet: 1, grey: 1 });
  const off = {}; run(130, { rain: 0, grey: 0 }, (t) => { if (!W.rain) off.rain ??= t; if (!W.wet) off.wet ??= t; }); assert.ok(off.rain < 20 && off.wet > 60, JSON.stringify(off)); assert.deepEqual(bare(W), { rain: 0, wet: 0, grey: 0 });
  W.now({ rain: 0.5, grey: 1 }); assert.deepEqual(bare(W), { rain: 0.5, wet: 1, grey: 1 });
});

test('asking for the weather: the place to about a kilometer and nothing else; no answer is no weather', async () => {
  let url = ''; const ok = (current) => async (u) => { url = u; return { ok: true, json: async () => ({ current }) }; };
  assert.deepEqual(await fetchWeather(39.75931, -104.98765, { get: ok({ weather_code: 61, cloud_cover: 88 }) }), { code: 61, cloud: 88, depth: 0, temp: null }); assert.equal(url, 'https://api.open-meteo.com/v1/forecast?latitude=39.76&longitude=-104.99&current=weather_code,cloud_cover,snow_depth,temperature_2m,wind_speed_10m');
  assert.equal(await fetchWeather(1, 2, { get: ok({}) }), null); assert.equal(await fetchWeather(1, 2, { get: async () => ({ ok: false }) }), null); assert.equal(await fetchWeather(1, 2, { get: async () => { throw new Error('offline'); } }), null);
  assert.equal(await fetchWeather(1, 2, { ms: 20, get: (u, { signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('late')))) }), null);
  assert.equal(policyFor(null).weather, true); assert.equal(policyFor('crazygames').weather, false); const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'); assert.match(main, /open-meteo\.com\/" target="_blank" rel="noopener">Open-Meteo/, 'credited');
});

test('dry, no material does any of it: the wet part is behind one test, and leaves have none', () => {
  const sh = () => ({ uniforms: {}, fragmentShader: 'void main(){\n#include <lights_fragment_end>\n}' }), a = sh(), b = sh(), leaf = new THREE.MeshLambertMaterial(); leaf.userData.foliage = {};
  withLamps(new THREE.MeshStandardMaterial()).onBeforeCompile(a); withLamps(leaf).onBeforeCompile(b); assert.equal(a.uniforms.uWet, WET.k); assert.ok(!b.uniforms.uWet && !/uWet/.test(b.fragmentShader));
  const f = a.fragmentShader, body = f.slice(f.indexOf('if (uLampK > 0.0 || kShady > 0.0 || uWet.x > 0.0) {')), wet = body.indexOf('if (uWet.x > 0.0) {'); assert.ok(wet > 0); assert.ok(!/kDamp|kPu|kFilm/.test(body.slice(0, wet))); let d = 0, end = -1; for (let i = wet; i < body.length; i++) { if (body[i] === '{') d++; else if (body[i] === '}' && --d === 0) { end = i; break; } } assert.ok(!/reflectedLight/.test(body.slice(end)), 'nothing after it');
  assert.equal(f.split('{').length, f.split('}').length); assert.equal(f.split('(').length, f.split(')').length);
  for (const q of ['low', 'medium', 'high']) { const m = rainMesh(q); assert.equal(m.geometry.instanceCount, RAIN.drops[q]); assert.equal(m.visible, false); assert.ok([...m.geometry.attributes.aSeed.array].every((v) => v >= 0 && v < 1)); }
});

test('the sky goes grey and comes back exactly as it was, whatever light it was', () => {
  const U = () => ({ top: { value: new THREE.Color(0x2f6fd6) }, mid: { value: new THREE.Color(0x7fb0ec) }, hor: { value: new THREE.Color(0xffb27a) }, haze: { value: new THREE.Color(0xe6b48e) }, cloudLit: { value: new THREE.Color(1, 0.8, 0.6) }, cloud: { value: 0.55 }, stars: { value: 0.4 }, moonPh: { value: new THREE.Vector3(1, 1, 1) } }), lamps = [];
  const P = Scene3D.prototype, r = { sky: { material: { uniforms: U() } }, scene: { fog: new THREE.Fog(0xe6b48e, 140, 760), environment: null, add() {} }, hemi: { color: new THREE.Color(0xa8c6ff), intensity: 1.6 }, hemiBase: 1.6, sun: { intensity: 3.4 }, weather: new Weather(), lampBase: 0, settings: { quality: 'low' }, setLamps(k) { lamps.push(k); }, bakes: 0, bakeEnvironment() { this.bakes++; }, keepSky: P.keepSky, greyOver: P.greyOver, stepWeather: P.stepWeather };
  const look = () => JSON.stringify([Object.values(r.sky.material.uniforms).map((u) => (u.value.toArray ? u.value.toArray() : u.value)), r.scene.fog.color.toArray(), r.scene.fog.near, r.scene.fog.far, r.hemi.color.toArray(), r.hemi.intensity, r.sun.intensity]), was = look(); r.keepSky(); assert.equal(look(), was, 'dry: untouched'); assert.equal(r.bakes, 0);
  for (let t = 0; t < 40; t += 0.1) r.stepWeather(0.1, { rain: 1, grey: 1 }); const u = r.sky.material.uniforms, c = u.top.value, spread = Math.max(c.r, c.g, c.b) / Math.min(c.r, c.g, c.b); assert.ok(spread < 1.6, `grey: ${spread}`); assert.ok(r.sun.intensity < 1 && u.stars.value === 0 && u.cloud.value === 2 && r.scene.fog.far < 460); assert.ok(lamps.at(-1) === 0.5, 'the lamps come on'); assert.equal(WET.k.value.x, 1); assert.ok(r.rainFall.visible); assert.ok(r.bakes >= 1 && r.bakes <= 3, `${r.bakes} times`);
  for (let t = 0; t < 130; t += 0.1) r.stepWeather(0.1, { rain: 0, grey: 0 }); assert.equal(look(), was); assert.equal(lamps.at(-1), 0); assert.equal(WET.k.value.x, 0); assert.ok(!r.rainFall.visible); const n = r.bakes; for (let i = 0; i < 50; i++) r.stepWeather(0.1, { rain: 0, grey: 0 }); assert.equal(r.bakes, n, 'and then it rests');
});

test('umbrellas: up in the rain for those who have one, over their head, in their hand; the same people in every game', () => {
  const g = brollyGeometry(), p = g.attributes.position; assert.ok(p.count / 3 < 80); let top = 0, low = 9; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i) - BROLLY.x, p.getZ(i) - BROLLY.z); assert.ok(r <= BROLLY.r + 1e-6); top = Math.max(top, p.getY(i)); low = Math.min(low, p.getY(i)); if (r > 0.1) assert.ok(p.getY(i) > 1.87, 'clear of the head'); } assert.ok(top < 2.3 && low > 1);
  assert.ok(Math.hypot(BROLLY.x, BROLLY.z) < BROLLY.r, 'it covers them'); // the hand, as the shader bends the arm: 0.2 at the shoulder, 1.9 at the elbow
  const e = [ELBOW - 0.3 * Math.cos(1.9), 0.3 * Math.sin(1.9)], y = 1.42 + (e[0] - 1.42) * Math.cos(0.2) + e[1] * Math.sin(0.2), z = e[1] * Math.cos(0.2) - (e[0] - 1.42) * Math.sin(0.2); assert.ok(Math.abs(y - BROLLY.hand) < 0.13 && Math.abs(z - BROLLY.z) < 0.06, `hand at ${y.toFixed(2)}, ${z.toFixed(2)}`);
  const folk = Array.from({ length: 40 }, (_, i) => ({ ...personLook(7, i), x: i, z: 0, dx: 0, dz: 1, amp: 1, phase: 0, alarm: 0 })), own = folk.filter((w) => w.look.brolly < BROLLY.share).length; assert.ok(own > 20 && own < 38); assert.deepEqual(personLook(7, 3), personLook(7, 3));
  const V = new PeopleView({ max: 40 }); V.update(folk, () => 0); assert.ok(!V.brolly, 'nothing made while it is dry'); V.update(folk, () => 0, null, 0.8); assert.equal(V.brolly.count, own); assert.equal([...V.walk.array].filter((v, i) => i % 4 === 3 && v >= 64).length, own); V.update(folk, () => 0, null, 0); assert.ok(!V.brolly.visible); assert.ok([...V.walk.array].every((v, i) => i % 4 !== 3 || v < 64));
});
