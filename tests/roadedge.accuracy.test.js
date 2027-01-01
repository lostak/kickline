// The broken edge of a street without a curb (src/roadedge.js), and which streets get one
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EDGE_OF, BARE, NONE, EDGE_GLSL, brokenAt, curbAt, filmAt, isBare, onOthers } from '../src/roadedge.js';
import { inCurb } from '../src/streets.js';

test('the asphalt is gone unevenly, never farther in than BROKEN, and in places not at all', () => {
  assert.equal(brokenAt(0), 0); assert.equal(brokenAt(0.3), 0); assert.ok(Math.abs(brokenAt(1) - EDGE_OF.BROKEN) < 1e-12);
  for (let n = 0.3; n < 0.99; n += 0.05) assert.ok(brokenAt(n + 0.05) > brokenAt(n)); assert.ok(EDGE_OF.BROKEN < 0.8, 'the wheels still run on asphalt');
});
test('the film of earth is thickest at the edge and has gone where the wheels run', () => {
  let was = Infinity; for (let d = 0; d <= EDGE_OF.FILM; d += 0.1) { const k = filmAt(d, 0.5); assert.ok(k <= was && k >= 0 && k < 1, `${d}: ${k}`); was = k; } assert.equal(filmAt(EDGE_OF.FILM, 1), 0); assert.equal(filmAt(3, 1), 0); assert.ok(filmAt(0, 1) < 1);
});
test('earth is lighter and warmer than asphalt, and still no brighter than sand', () => { const [r, g, b] = EDGE_OF.EARTH; assert.ok(r > g && g > b); assert.ok(r > 0.2 && r < 0.4); });
test('a bare edge, a curb and none at all can be told apart in one number, also half way between two of them', () => {
  assert.ok(isBare(BARE)); assert.ok(!isBare(NONE)); assert.ok(!isBare((BARE + NONE) / 2), 'it ends where streets meet, not in the middle of them');
});
test('a gap in a curb (a driveway, a crossing) is not a bare edge, however long', () => {
  const spans = [[6, 18], [21, 27], [60, 70], [500, 520]]; let was = curbAt(inCurb(spans, 0));
  for (let s = 0; s < 1500; s += 2.5) { const v = curbAt(inCurb(spans, s)); assert.ok(!isBare(v), `${s} m: ${v}`); for (const t of [0.25, 0.5, 0.75]) assert.ok(!isBare(was + (v - was) * t)); was = v; }
  assert.ok(!isBare(curbAt(inCurb([], 5))), 'one side of a wide street has no curb at all');
  assert.match(EDGE_GLSL, /#define kIsBare\(v\) \(\(v\) < -800\.0000\)/); assert.match(readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'), /else if \(kIsBare\(side\)\) c = kBareEdge\(/);
});
test('only streets with no curb on either side have it, and nothing of it is worked out farther in', () => {
  const r = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'); assert.match(r, /curbed = kind \|\| \(rd\.back && rd\.back\.lined\) \|\| \(gutter && \(gutter\.left\.length \|\| gutter\.right\.length\)\)/); assert.match(r, /meets = curbed \|\| inJunction\(p\.x, p\.z\)/); assert.match(r, /bare\(-1\), gr/);
  assert.match(EDGE_GLSL, /if \(d > [\d.]+\) return c;/); assert.ok(EDGE_GLSL.indexOf('return c;') < EDGE_GLSL.indexOf('kN('), 'before the first look at the noise');
});
test('where one street lies on another there is no edge in the middle of the asphalt', () => {
  const on = onOthers([{ pts: [{ x: 0, z: 0 }, { x: 100, z: 0 }], hw: 3 }, { pts: [{ x: 0, z: 4 }, { x: 60, z: 4 }], hw: 3 }]);
  assert.ok(on(0, 30, 3), 'the edge toward the other one'); assert.ok(!on(0, 30, -3), 'the edge away from it'); assert.ok(!on(0, 80, 3), 'past its end'); assert.ok(on(1, 30, 1)); assert.ok(!on(1, 30, 7)); assert.ok(!onOthers([{ pts: [{ x: 0, z: 0 }, { x: 100, z: 0 }], hw: 3 }])(0, 50, 3), 'never on itself');
});

test('the squares it looks in give the same answer as looking at every road', () => {
  let s = 7; const r = () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  const roads = Array.from({ length: 60 }, () => { let x = r() * 600 - 300, z = r() * 600 - 300; return { hw: 1.5 + r() * 5, pts: Array.from({ length: 2 + Math.floor(r() * 5) }, () => ({ x: (x += r() * 90 - 45), z: (z += r() * 90 - 45) })) }; });
  const on = onOthers(roads), slow = (ri, x, z) => roads.some((q, i) => i !== ri && q.pts.slice(1).some((b, k) => { const a = q.pts[k], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < q.hw - 0.2; }));
  let yes = 0; for (let i = 0; i < 20000; i++) { const ri = Math.floor(r() * 60), x = r() * 800 - 400, z = r() * 800 - 400, v = on(ri, x, z); assert.equal(v, slow(ri, x, z), `${ri} ${x} ${z}`); if (v) yes++; } assert.ok(yes > 1000, `${yes}`);
});
