// Clouds with a body (src/cloudmarch.js): every bit of sky you can see is in the map, where the sky looks for it; no more is marched in a frame than
// was allowed; a new one is marched when it has to be, and never over the one you look at.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { CloudMarch, DECK, FAR, MAP, MARCH, VOLUME_GLSL, fromMap, fromOf, tilesOf, toMap, upAt } from '../src/cloudmarch.js';
import { DRIFT, HALF } from '../src/clouds.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const flat = (y, turn) => { const r = Math.sqrt(1 - y * y) / (y + 0.12) * 0.9; return [Math.cos(turn) * r, Math.sin(turn) * r]; };      // as render.js lays the sky out
test('the way to the map and back is the same, and knows how high the sky is there', () => {
  for (const y of [0.02, 0.1, 0.3, 0.7, 1]) for (const turn of [0, 1, 2.5, 5]) { const q = flat(y, turn), m = toMap(...q), b = fromMap(...m); near(b[0], q[0]); near(b[1], q[1]); near(upAt(...q), y); }
});
test('all the sky that shows is inside what is marched, for as long as it may drift; and over the whole sky a dot of the map is about as wide', () => {
  for (const turn of [0, 0.8, 2, 4]) for (const y of [0.04, 0.2, 1]) { const q = flat(y, turn), m = toMap(q[0] + MARCH.LAST, q[1] + MARCH.LAST); assert.ok(Math.hypot(...m) < FAR, `at ${y} ${Math.hypot(...m)}`); }
  const wide = (e) => { const a = toMap(...flat(Math.sin(e), 0)), b = toMap(...flat(Math.sin(e + 0.01), 0)); return Math.abs(a[0] - b[0]) / 0.01; }; const w = [0.12, 0.4, 0.8, 1.2].map(wide); assert.ok(Math.max(...w) / Math.min(...w) < 2.2, w.join());
});
test('the clouds a ray goes through at the top of the deck are still in the flat picture they are taken from', () => {
  const q = flat(0.05, 0), r = q[0] * (1 + DECK.THICK / DECK.BASE); assert.ok(r < HALF, String(r));
});
test('every tile with sky in it is marched once', () => {
  for (const size of Object.values(MAP)) { const t = tilesOf(size), seen = new Set(t.map((q) => q[0] + ',' + q[1])); assert.equal(seen.size, t.length); for (let i = 0; i < 400; i++) { const a = i * 2.4, r = FAR * 0.999 * Math.sqrt(i / 400), x = (Math.cos(a) * r * 0.5 + 0.5) * size, y = (Math.sin(a) * r * 0.5 + 0.5) * size, k = [x, y].map((v) => Math.floor(v / MARCH.TILE) * MARCH.TILE).join(); assert.ok(seen.has(k), k); } }
});
const sky = () => ({ time: { value: 100 }, cloud: { value: 0.9 }, sunDir: { value: new THREE.Vector3(0.3, 0.7, 0.2).normalize() }, uClouds: { value: 'flat' }, uCloudsAt: { value: new THREE.Vector3(0.4, 0.2, 1) }, uVolA: { value: null }, uVolB: { value: null }, uVolAtA: { value: new THREE.Vector2() }, uVolAtB: { value: new THREE.Vector2() }, uVolK: { value: new THREE.Vector2() } });
function player() { const did = []; let now = 'screen'; return { did, autoClear: true, getRenderTarget: () => now, setRenderTarget(t) { now = t; }, render() { assert.equal(this.autoClear, false, 'the other tiles stay'); did.push(now); } }; }
test('a few tiles a frame, then they fade in; and it rests until they have moved on', () => {
  const m = new CloudMarch('high'), u = sky(), R = player(); m.ready = true; let n = 0, most = 0;
  while (m.shown < 0) { const was = R.did.length; m.tend(R, u, 0.016); most = Math.max(most, R.did.length - was); n++; }
  assert.equal(R.did.length, m.tiles.length); assert.equal(most, MARCH.PER.high * MARCH.FIRST); assert.equal(R.getRenderTarget(), 'screen'); assert.equal(R.autoClear, true); assert.equal(u.uVolK.value.x, 0, 'they start unseen');
  const before = u.uVolK.value.x; m.tend(R, u, 0.1); assert.ok(u.uVolK.value.x > before && u.uVolK.value.x < 0.1); for (let i = 0; i < 100; i++) m.tend(R, u, 0.1); assert.equal(u.uVolK.value.x, 1); assert.equal(R.did.length, m.tiles.length, 'nothing more to do');
  near(u.uVolAtA.value.x, 100 * DRIFT[0]); u.time.value += MARCH.LAST / DRIFT[0] + 1; const seen = m.maps[m.shown]; let left = 0;
  while (m.next >= 0 || left++ === 0) { m.tend(R, u, 0.016); assert.notEqual(R.did.at(-1), seen, 'never over the one you look at'); }
  assert.equal(m.shown, 1); assert.equal(u.uVolK.value.y, 0); for (let i = 0; i < 60; i++) m.tend(R, u, 0.1); assert.equal(u.uVolK.value.y, 1); near(u.uVolAtB.value.x, u.time.value * DRIFT[0]);
});
test('another sun or more clouds: another map; the same ones: none', () => {
  const m = new CloudMarch('low'), u = sky(); assert.ok(m.due(u)); m.of = { x: 100 * DRIFT[0], y: 100 * DRIFT[1], sun: u.sunDir.value.clone(), from: fromOf(0.9) }; assert.ok(!m.due(u));
  u.cloud.value = 0.6; assert.ok(m.due(u)); u.cloud.value = 0.9; u.sunDir.value.set(0.3, 0.6, 0.2).normalize(); assert.ok(m.due(u)); m.of = null; assert.ok(m.due(u));
});
test('the sky looks where the map was marched', () => { assert.ok(VOLUME_GLSL.includes('0.90000 * (1.0 + sqrt(1.0 + r * r))')); near(toMap(0.9, 0)[0], 1 / (1 + Math.SQRT2)); });
