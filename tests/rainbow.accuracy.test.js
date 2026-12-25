// The rainbow (src/rainbow.js): where one stands for a given sun, its colors in their order, and when there is none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOW, bowColor, bowDir, bowOf } from '../src/rainbow.js';

const RAD = Math.PI / 180, sunAt = (up, az = 0) => ({ x: Math.cos(up * RAD) * Math.sin(az), y: Math.sin(up * RAD), z: Math.cos(up * RAD) * Math.cos(az) });
const angle = (d, s) => Math.acos(Math.max(-1, Math.min(1, -(d[0] * s.x + d[1] * s.y + d[2] * s.z)))) / RAD;

test('it is a circle 42 degrees round the point across from the sun, whatever the sun is doing', () => {
  for (const up of [2, 9.7, 25, 40]) for (const az of [0, 1.1, 3, -2.4]) { const s = sunAt(up, az); for (const a of [0, 0.7, -1.4, 3]) for (const deg of [BOW.inner, BOW.outer, BOW.inner2]) { const d = bowDir(s, deg, a); assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-9); assert.ok(Math.abs(angle(d, s) - deg) < 1e-6); } }
  assert.ok(BOW.inner < 42 && BOW.outer > 42 && BOW.inner2 > 49 && BOW.outer2 < 54);
});

test('its top is straight across from the sun and as high as 42 degrees less the sun: 32 for a low sun, none for a high one', () => {
  for (const up of [2, 9.7, 25]) { const s = sunAt(up, 0.8), d = bowDir(s, 42, 0); assert.ok(Math.abs(Math.asin(d[1]) / RAD - (42 - up)) < 1e-6); assert.ok(Math.abs(d[0] * s.z - d[2] * s.x) < 1e-9 && d[0] * s.x + d[2] * s.z < 0); for (const a of [0.3, -0.3, 1]) assert.ok(bowDir(s, 42, a)[1] < d[1]); assert.ok(Math.abs(bowDir(s, 42, 0.6)[1] - bowDir(s, 42, -0.6)[1]) < 1e-9, 'the same both sides'); }
  assert.ok(bowDir(sunAt(50), 42, 0)[1] < 0);
});

test('red outside, violet inside, and every color between in its place', () => {
  const max = (c) => c.indexOf(Math.max(...c)); assert.deepEqual(bowColor(1), [1, 0, 0]); assert.equal(max(bowColor(0.55)), 1, 'green in the middle'); assert.equal(max(bowColor(0.15)), 2, 'blue'); const v = bowColor(0); assert.ok(v[2] > 0.9 && v[0] > 0.3 && v[1] < 0.05); const y = bowColor(0.78); assert.ok(y[0] > 0.8 && y[1] > 0.8 && y[2] < 0.05, 'yellow ' + y);
});

test('only with the sun out over wet ground: not in the dry, not under the cloud, not at night, not at noon', () => {
  const s = sunAt(9.7), k = (o) => bowOf({ sun: s, wet: 1, ...o }); assert.ok(k({}) > 0.95); assert.equal(k({ wet: 0 }), 0); assert.equal(k({ grey: 1 }), 0); assert.equal(k({ dark: 1 }), 0); assert.equal(bowOf({ sun: sunAt(52), wet: 1 }), 0); assert.equal(bowOf({ sun: sunAt(-3), wet: 1 }), 0); assert.equal(bowOf({ sun: null, wet: 1 }), 0);
  assert.ok(k({ rain: 0.5 }) < k({ rain: 0 })); let was = 2; for (let w = 1; w >= 0; w -= 0.05) { const q = k({ wet: w }); assert.ok(q <= was + 1e-9); was = q; }
});
