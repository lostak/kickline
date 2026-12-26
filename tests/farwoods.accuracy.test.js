// The trees past the edge of a made town (src/farwoods.js): none in the town, on a road or in a house, the same for everyone, and never too many.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNew, NEW, newFar } from '../src/newtown.js';
import { WOODS, GREEN_OF } from '../src/farwoods.js';

const TOWNS = [21, 24, 26, 40].map((n) => ({ n, S: buildNew(n)({}).surround }));
const toRoad = (x, z, [a, b]) => { const ex = b.x - a.x, ez = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - a.x - ex * t, z - a.z - ez * t); };

test('there are trees all round a town, and not more than were asked for', () => {
  for (const { n, S } of TOWNS) { assert.ok(S.trees.length > 250 && S.trees.length <= WOODS.most * 1.25, `town ${n}: ${S.trees.length}`); for (let q = 0; q < 8; q++) { const k = S.trees.filter((t) => Math.floor((Math.atan2(t.z, t.x) / (2 * Math.PI) + 1) % 1 * 8) === q).length; assert.ok(k >= 8, `town ${n}: ${k} trees one way`); } }
  assert.ok(Object.values(GREEN_OF).every((g) => g > 0.3 && g <= 1.25));
});
test('none stands in the town, past the land, on a road out or in a house', () => {
  for (const { n, S } of TOWNS) for (const t of S.trees) {
    const d = Math.hypot(t.x, t.z); assert.ok(d > NEW.radius + 7 && d < S.R - 20, `town ${n}: at ${d.toFixed(0)} m`); assert.ok(t.k > 0.8 && t.k < 2.7 && (d > NEW.radius + 70 || t.k <= 1.5), `size ${t.k}`); assert.ok(Number.isFinite(newFar(t.x, t.z)));
    assert.ok(S.roads.length >= 2 && S.roads.every((r) => toRoad(t.x, t.z, r) >= WOODS.off - 0.01), `town ${n}: on a road`);
    assert.ok(!S.buildings.some((b) => { const X = b.pts.map((p) => p.x), Z = b.pts.map((p) => p.z); return t.x > Math.min(...X) - 2 && t.x < Math.max(...X) + 2 && t.z > Math.min(...Z) - 2 && t.z < Math.max(...Z) + 2; }), `town ${n}: in a house`);
  }
});
test('the same trees for everyone', () => assert.deepEqual(buildNew(24)({}).surround.trees, TOWNS[1].S.trees));
