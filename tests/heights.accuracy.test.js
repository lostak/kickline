// The height tiles where two sheets of the survey of Europe meet (src/heights.js seams, closeSeams; the same rules and tests as Dirtline's): a dead straight slot, a fifth to a third of
// the land's height deep, through any park on 50, 55 or 60 N or on 5 W. The holes are in geodata.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seams, closeSeams, wholeTile } from '../src/heights.js';

// a mountainside, as metres
const truth = Float32Array.from({ length: 65536 }, (_, i) => { const x = (i & 255) + 0.5, y = (i >> 8) + 0.5; return 1500 + 0.9 * x - 0.6 * y + 40 * Math.sin(x / 31) * Math.cos(y / 27); });

// two sheets of the survey meet at pixel `at`: some of nothing (0 m) in each of these (as at 5 W over Fort William, and at 50 N)
const SLOT = [0.02, 0.12, 0.29, 0.34, 0.2, 0.05], slot = (h, at, across = false) => h.map((v, i) => { const k = (across ? i >> 8 : i & 255) - at; return v * (1 - (SLOT[k] || 0)); });
test('a slot where two sheets of the survey meet is found, closed to within a metre, and nothing else is touched', () => {
  for (const at of [6, 113, 228, 244]) for (const across of [false, true]) {
    const h = slot(truth, at, across); assert.ok(Math.max(...truth.map((v, i) => v - h[i])) > 400, 'a deep one'); const found = seams(h, across); assert.equal(found.length, 1); assert.ok(found[0].a <= at && found[0].b >= at + 5 && found[0].from === 0 && found[0].to === 255, JSON.stringify(found)); assert.equal(seams(h, !across).length, 0);
    assert.equal(closeSeams(h), 1); let worst = 0, moved = 0; for (let i = 0; i < 65536; i++) { const d = Math.abs(h[i] - truth[i]), k = (across ? i >> 8 : i & 255) - at; worst = Math.max(worst, d); if (d > 0.001 && (k < -4 || k > 9)) moved++; } assert.ok(worst < 1, `${at} ${across}: ${worst}`); assert.equal(moved, 0);
  }
});
test('a slot that begins inside the tile (Cornwall) is closed from there on', () => {
  for (const up of [false, true]) { const whole = slot(truth, 90), h = truth.map((v, i) => ((i >> 8) >= 120 !== up ? whole[i] : v)), [s] = seams(h); assert.ok(up ? s.from === 0 && Math.abs(s.to - 120) < 5 : s.to === 255 && Math.abs(s.from - 120) < 5, JSON.stringify(s)); assert.equal(closeSeams(h), 1); assert.ok(h.every((v, i) => Math.abs(v - truth[i]) < 1)); }
});
test('no slot where there is none: the land, a cliff, a canal, a steep gully, a sea', () => {
  const X = (i) => i & 255, Y = (i) => i >> 8, whole = (h, n) => { const was = h.slice(); assert.equal(closeSeams(h), 0, n); assert.deepEqual(h, was, n); };
  whole(truth.slice(), 'land'); whole(truth.map((v, i) => (X(i) > 120 ? v - 300 : v)), 'a cliff'); whole(truth.map((v, i) => (Math.abs(X(i) - 90) < 3 ? 1500 + 0.9 * 90 - 0.6 * 128 - 40 : v)), 'a railway cutting, level');
  whole(new Float32Array(65536).map((_, i) => (Math.abs(X(i) - 90) < 2 ? 42 : 45)), 'a canal'); whole(new Float32Array(65536), 'the sea');
  whole(truth.map((v, i) => (Math.abs(X(i) - 90) < 3 && Y(i) > 60 && Y(i) < 190 ? v * 0.75 : v)), 'a quarry, in from every edge');
  whole(truth.map((v, i) => v - 300 * Math.max(0, 1 - Math.abs(X(i) - 90 - Y(i) / 12) / 4)), 'a gully that is not quite straight');
});
test('a tile comes out of the loader with its slot closed', async () => {
  const got = await wholeTile('https://dem.test/terrarium/15/9/9.png', async () => slot(truth, 113)); assert.ok(got.h.every((v, i) => Math.abs(v - truth[i]) < 1));
});
