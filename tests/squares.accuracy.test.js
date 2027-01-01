// The squares of the map (squares.js): which areas of the tiles they are, where their edges lie in the mask, and what is no tree on them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SQUARE, isSquare, onSquare, squareEdges, squareMask, squaresFromTiles } from '../src/squares.js';
import { findTrees, shady, classify } from '../src/canopy.js';
import { makeFrame, lonToPx, latToPx } from '../src/geo.js';

const box = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
test('areas to walk on are squares; a bridge, a deck up on another level, a pier and a line are not', () => {
  for (const s of ['pedestrian', 'footway', 'platform']) assert.ok(isSquare({ class: 'path', subclass: s }), s);
  for (const p of [{ class: 'path', subclass: 'pedestrian', layer: 1 }, { class: 'path', subclass: 'pedestrian', brunnel: 'bridge' }, { class: 'pier' }, { class: 'bridge', brunnel: 'bridge' }, { class: 'path', subclass: 'steps' }, {}]) assert.ok(!isSquare(p), JSON.stringify(p));
});
test('out of a tile: in meters, with the lawn in it cut out', () => {
  const lat = 41.383, lon = 2.167, z = 14, x = Math.floor(lonToPx(lon, z) / 256), y = Math.floor(latToPx(lat, z) / 256), F = makeFrame(lat, lon, 0), E = 4096;
  const at = (dx, dz) => { const g = F.toGeo(dx, dz); return [(lonToPx(g.lon, z) / 256 - x) * E, (latToPx(g.lat, z) / 256 - y) * E]; }, ring = (x0, z0, x1, z1) => [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1), at(x0, z0)];
  const f = (rings, props, type = 3) => ({ type, rings, props }), ped = { class: 'path', subclass: 'pedestrian' };
  const T = [{ x, y, z, layers: { transportation: { extent: E, features: [f([ring(-20, -10, 20, 10), ring(-5, -5, 5, 5).reverse()], ped), f([ring(0, 0, 4, 4)], ped), f([ring(500, 0, 540, 40)], ped), f([ring(-20, -10, 20, 10)], ped, 2)] } } }], S = squaresFromTiles(T, F, 100);
  assert.equal(S.length, 1, 'too small, too far and a line stay out'); assert.equal(S[0].holes.length, 1); assert.ok(Math.abs(Math.max(...S[0].pts.map((p) => p.x)) - 20) < 0.05 && Math.abs(Math.min(...S[0].pts.map((p) => p.z)) + 10) < 0.05);
  const on = onSquare(S); assert.ok(on(15, 0) && on(-15, 8)); assert.ok(!on(0, 0) && !on(21, 0)); assert.equal(onSquare([]), null);
});
test('the mask has its edge where the square has it, to a tenth of a meter, and round the lawn too', () => {
  const R = 64, n = 256, px = squareMask([{ pts: box(-20.3, -10.1, 20.2, 10.4), holes: [box(-5.2, -4.9, 5.1, 5.3)] }], R, n), v = (x, z) => { const u = ((x + R) * n) / (2 * R) - 0.5, w = ((z + R) * n) / (2 * R) - 0.5, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j; return (px[j * n + i] * (1 - a) + px[j * n + i + 1] * a) * (1 - b) + (px[(j + 1) * n + i] * (1 - a) + px[(j + 1) * n + i + 1] * a) * b; };
  const edge = (f, a, b) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if ((v(...f(m)) > 128) === (v(...f(a)) > 128)) a = m; else b = m; } return a; };
  for (const [f, a, b, want] of [[(x) => [x, 8], 15, 25, 20.2], [(x) => [x, 8], -25, -15, -20.3], [(z) => [12, z], 8, 14, 10.4], [(x) => [x, 0], 0, 10, 5.1], [(z) => [0, z], -8, 0, -4.9]]) assert.ok(Math.abs(edge(f, a, b) - want) < 0.1, `${edge(f, a, b)} for ${want}`);
  assert.equal(v(12, 0), 255); assert.equal(v(0, 0), 0); assert.equal(v(40, 40), 0);
  const both = squareMask([{ pts: box(0, 0, 10, 10), holes: [] }], R, n, px.slice()); for (let k = 0; k < px.length; k++) assert.ok(both[k] >= px[k], 'it only adds');
});
test('the strip up to a wall is paved as far as the square, not across a street and not where the square is too far off', () => {
  const on = onSquare([{ pts: box(-20, 4, 20, 30), holes: [] }]), wall = box(-10, -10, 10, 0), Q = squareEdges([wall], on); assert.ok(Q.length >= 9);
  for (let x = -9.5; x <= 9.5; x++) for (let z = 0.2; z < 4; z += 0.5) assert.ok(Q.some((q) => { const X = q.map((p) => p.x), Z = q.map((p) => p.z); return x >= Math.min(...X) && x <= Math.max(...X) && z >= Math.min(...Z) && z <= Math.max(...Z); }), `${x},${z}`);
  assert.ok(Q.every((q) => q.every((p) => p.z > -0.6 && Math.abs(p.x) < 10.4)), 'on that side only'); assert.equal(squareEdges([[...wall].reverse()], on).length, Q.length, 'whichever way round the wall is drawn');
  assert.equal(squareEdges([wall], on, (x, z) => z > 1 && z < 3).length, 0, 'a street between'); assert.equal(squareEdges([box(-10, -20, 10, 4 - SQUARE.gap - 1)], on).length, 0, 'too far'); assert.deepEqual(squareEdges([wall], null), []);
});
test('the shade of a house on a square is no wood; a real crown on it still is a tree, and off it nothing changes', () => {
  const shade = [34, 50, 43], crown = [48, 66, 32]; assert.equal(classify(...shade), 2); assert.equal(classify(...crown), 2); assert.ok(shady(...shade) && !shady(...crown));
  const look = (c) => (x, z) => { const k = Math.hypot(x, z) < 12 ? c : [150, 148, 142], r = ((Math.round(x / 1.5) * 7 + Math.round(z / 1.5) * 13) % 5 - 2) * 4; return k.map((v) => v + r); };
  const find = (c, paved) => findTrees({ pixel: look(c), R: 30, paved }).length; assert.ok(find(shade, null) > 0, 'as it was'); assert.equal(find(shade, () => true), 0); assert.equal(find(shade, (x) => x > 100), find(shade, null)); assert.ok(find(crown, () => true) > 0); assert.equal(find(crown, () => true), find(crown, null));
});
