// The ground painted from the map where there is no photo: what lies where, the soft patches, and the trees that are likely
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coversOf, lookOf, clouds, likelyTrees } from '../src/landpaint.js';
import { openPack } from '../src/packs.js';
import { treesFromTiles, sandsFromTiles } from '../src/surround.js';
import { makeFrame } from '../src/geo.js';

const pack = openPack(JSON.parse(readFileSync(new URL('../data/packs/venice.json', import.meta.url)))), F = makeFrame(pack.lat, pack.lon, 0), tiles = pack.tiles();
const inRings = (x, z, rings) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].z > z) !== (r[j].z > z) && x < ((r[j].x - r[i].x) * (z - r[i].z)) / (r[j].z - r[i].z) + r[i].x) c = !c; return c; };

test('Venice: sand toward the sea, lawn behind the park, homes inland', () => {
  const C = coversOf(tiles, F, 400), at = (kind, x, z) => C.some((q) => q.kind === kind && inRings(x, z, q.rings)); assert.ok(at('sand', -60, 30)); assert.ok(C.some((q) => q.kind === 'lawn')); assert.ok(C.some((q) => q.kind === 'homes'));
  const order = ['homes', 'paved', 'farm', 'rock', 'lawn', 'sand', 'wood'], k = C.map((q) => order.indexOf(q.kind)); assert.ok(k.every((v, i) => v >= 0 && (!i || v >= k[i - 1])), 'what lies on top is painted last');
});
test('the patches are even: a share of the clouds is that share of the ground, and the square fits on to itself', () => {
  const v = clouds(), n = Math.sqrt(v.length); for (const s of [0.1, 0.3, 0.66]) assert.ok(Math.abs(v.filter((q) => q > 1 - s).length / v.length - s) < 0.01);
  let edge = 0, mid = 0; for (let y = 0; y < n; y++) { edge += Math.abs(v[y * n] - v[y * n + n - 1]); mid += Math.abs(v[y * n + 100] - v[y * n + 101]); } assert.ok(edge < mid * 1.8, `${edge} ${mid}`);
});
test('the coast of California is not a desert, and the desert has no wild grass', () => { assert.ok(lookOf('dry', -118.4).wild > 0); assert.equal(lookOf('dry', -112).wild, 0); assert.ok(lookOf('mixed').wild > 0.5); for (const c of ['brick', 'japan', 'nordic', 'med', 'aus', 'what']) assert.match(lookOf(c).bare, /^#/); });
test('no tree on the beach, trees along the streets, none nearer to a street than its curb', () => {
  const sand = sandsFromTiles(tiles, F, 1000); assert.ok(sand.length); for (const t of treesFromTiles(tiles, F, { R: 1000, max: 9999 })) assert.ok(!sand.some((q) => inRings(t.x, t.z, [q.pts])));
  const road = { hw: 4, tags: { highway: 'residential' }, pts: [{ x: -100, z: 0 }, { x: 100, z: 0 }] }, T = likelyTrees([], F, [road, { ...road, tags: { highway: 'motorway' }, pts: [{ x: -100, z: 50 }, { x: 100, z: 50 }] }], 150); assert.ok(T.length > 8 && T.length < 40, T.length + ''); assert.ok(T.every((t) => Math.abs(t.z) > 4.5 && Math.abs(t.z) < 6 && t.r > 1)); assert.deepEqual(T, likelyTrees([], F, [road], 150));
  assert.ok(likelyTrees([], F, [road], 150, 'africa').length < T.length);
});
