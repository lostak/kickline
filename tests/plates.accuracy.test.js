// License plates by country (src/plates.js), drawn on every car (src/carview.js FACE).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PLATES as P, PLATE_SIZE, platesOf } from '../src/plates.js';
import { FACE, paneOn, platesHere } from '../src/carview.js';

test('each country has its own, and every place in the game is one of them', () => {
  for (const [name, lat, lon, k] of [['Denver', 39.7, -105, P.america], ['Vancouver', 49.3, -123, P.america], ['Bristol', 51.44, -2.6, P.britain], ['Livingston', 55.89, -3.51, P.britain], ['London', 51.51, -0.12, P.britain], ['Belfast', 54.6, -5.9, P.britain], ['Paris', 48.84, 2.38, P.europe], ['Rotterdam', 51.92, 4.47, P.holland], ['Amsterdam', 52.4, 4.89, P.holland], ['Berlin', 52.5, 13.4, P.europe], ['Brussels', 50.85, 4.35, P.europe],
    ['Oslo', 59.9, 10.7, P.europe], ['Lisbon', 38.7, -9.1, P.europe], ['Barcelona', 41.4, 2.2, P.europe], ['Copenhagen', 55.7, 12.6, P.europe], ['Tokyo', 35.66, 139.7, P.japan], ['Rio', -22.87, -43.3, P.mercosur], ['Sydney', -33.9, 151.3, P.america]]) assert.equal(platesOf(lat, lon), k, name);
  const dir = new URL('../data/places/', import.meta.url), seen = new Set(); for (const f of readdirSync(dir)) { const d = JSON.parse(readFileSync(new URL(f, dir))); seen.add(platesOf(d.lat, d.lon)); } assert.deepEqual([...seen].sort(), Object.values(P).sort());
});

test('the letters fit on each, between its blue end and its edge, and it fits on the car', () => {
  assert.equal(PLATE_SIZE.length, Object.keys(P).length); PLATE_SIZE.forEach(([half, pitch, off], k) => {
    assert.ok(half <= 0.26 && half > 0.15); const from = off - 3.5 * pitch, to = off + 3.5 * pitch - pitch / 4; assert.ok(from > -half + (k === P.europe || k === P.holland ? 0.042 : 0.005), `${k}: ${from}`); assert.ok(to < half - 0.005, `${k}: ${to}`); assert.ok(to - from > half, 'and fill most of it'); });
  assert.ok(PLATE_SIZE[P.america][0] * 2 > 0.29 && PLATE_SIZE[P.america][0] * 2 < 0.32, 'twelve inches');
  // the shader has the same sizes, and yellow only where it belongs
  const nums = FACE.match(/PLATE_SIZE\[6\] = vec3\[6\]\((.*)\);/)[1].match(/-?\d+\.\d+/g).map(Number); assert.deepEqual(nums, PLATE_SIZE.flat()); assert.match(FACE, /kind == 3 \|\| \(kind == 2 && vFront < 0\.0\) \? vec3\(0\.78, 0\.50/);
  const sh = { uniforms: {}, vertexShader: '', fragmentShader: '' }; paneOn(sh); assert.equal(sh.uniforms.uPlates, platesHere, 'one setting for all cars');
});
