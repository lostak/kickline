// The real parks of the offline app: a pack tells the heights and the map as they were, in any frame; and opened from packs alone, a park is the one of the web
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { PACK, packInts, unpackInts, packGrid, unpackGrid, packTiles, unpackTiles, openPack } from '../src/packs.js';
import { PARKS, packed } from '../src/packlist.js';
import { PLACES } from '../src/tracings.js';
import { FEATURED, pinnedNear } from '../src/featured.js';
import { HEIGHTS } from '../src/hills.js';
import { makeGrid, makeFrame } from '../src/geo.js';
import { roadsFromTiles, surroundFromTiles } from '../src/surround.js';
import { loadPlace, RADIUS } from '../src/place.js';

const url = (p) => new URL('../' + p, import.meta.url), packOf = (id) => openPack(JSON.parse(readFileSync(url(`data/packs/${id}.json`))));

test('whole numbers come back, big, small and below zero', () => {
  const L = [0, 1, -1, 15, -16, 16, 31, -32, 1000, -99999, 4096 * 32, 0]; assert.deepEqual(unpackInts(packInts(L)), L); assert.match(packInts(L), /^[A-Za-z0-9+/]+$/);
});
test('a grid of heights comes back to half a step, rows and all', () => {
  const n = 41, v = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[j * n + i] = 120 + 30 * Math.sin(i / 5) - 2 * j + (i * j % 7) * 0.3; const g = makeGrid(v, n, n, -80, -80, 160, 160), h = unpackGrid(packGrid(g, 0.05));
  for (const [x, z] of [[-80, -80], [80, 80], [0, 0], [13.3, -41.7], [-66, 71]]) assert.ok(Math.abs(g.sample(x, z) - h.sample(x, z)) < 0.03, `${x}, ${z}`);
  assert.throws(() => unpackGrid({ ...packGrid(g, 0.05), n: 42 }));
});
test('the map comes back: corners, kinds, and only what the game asks for', () => {
  const t = [{ z: 14, x: 3, y: 4, layers: { water: { extent: 4096, features: [{ type: 3, props: { class: 'river', id: 7 }, rings: [[[0, 0], [4100, -20], [5, 9]], [[1, 1], [2, 2], [1, 2]]] }] }, place: { extent: 4096, features: [] } } }];
  const [u] = unpackTiles(JSON.parse(JSON.stringify(packTiles(t)))); assert.deepEqual(u, { z: 14, x: 3, y: 4, layers: { water: { extent: 4096, features: [{ type: 3, props: { class: 'river' }, rings: t[0].layers.water.features[0].rings }] } } });
});
test('every park of the list is a real one with a traced layout, and has its files', () => {
  assert.equal(new Set(PARKS).size, PARKS.length); const traced = new Set((Array.isArray(PLACES) ? PLACES : Object.values(PLACES)).map((p) => p.id));
  let all = 0; for (const id of PARKS) { assert.ok(FEATURED.some((f) => f.id === id), id); assert.ok(traced.has(id), id + ' traced'); for (const d of ['packs', 'places']) assert.ok(existsSync(url(`data/${d}/${id}.json`)), d + ' ' + id); all += statSync(url(`data/packs/${id}.json`)).size; }
  for (const id of traced) assert.ok(packed(id), id + ' is traced, so it belongs in the app'); assert.ok(all < 0.6e6 * traced.size, 'the packs stay small');
});
test('each pack is of its park: heights near and far agree where they meet, streets and houses stand round it', () => {
  for (const id of PARKS) {
    const k = packOf(id), f = FEATURED.find((q) => q.id === id), F = makeFrame(k.lat, k.lon, 0), p = F.toLocal(f.lat, f.lon); assert.equal(pinnedNear(F), f, `${id}: its pin is ${Math.hypot(p.x, p.z)} m off`);
    const near = k.terrain(F), g = HEIGHTS.map((_, i) => k.land(i, F)), h = near.sample(0, 0); assert.ok(h > -10 && h < 2500, id + ' ' + h); assert.ok(Math.abs(g[0].sample(0, 0) - h) < 25, `${id}: ${h} and ${g[0].sample(0, 0)}`); assert.equal(g[2].w / 2, HEIGHTS[2].R);
    // in a frame that is moved and turned the same hill is at the same place on earth
    const T = makeFrame(k.lat + 0.0006, k.lon - 0.0009, 0.7), q = T.toLocal(F.toGeo(210, -130).lat, F.toGeo(210, -130).lon); assert.ok(Math.abs(k.terrain(T).sample(q.x, q.z) - near.sample(210, -130)) < 0.02, id);
    const tiles = k.tiles(); assert.ok(roadsFromTiles(tiles, F, RADIUS).length > 3, id + ' roads'); assert.ok(surroundFromTiles(tiles, F, { R: 1300, skip: () => false, max: 7000 }).length > 40, id + ' houses');
  }
});
test('opened from its pack a park asks the net for nothing, and is the park of the web', async () => {
  const was = globalThis.fetch, asked = [];
  globalThis.fetch = async (u) => { u = String(u); if (u.startsWith('file:')) return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(new URL(u))) }; asked.push(u); throw new Error('no signal'); };
  try {
    for (const id of ['venice', 'denver', 'bondi', 'suvilahti']) {
      const f = FEATURED.find((q) => q.id === id), lv = await loadPlace({ id: null, name: f.name, lat: f.lat, lon: f.lon }, { bake: id, pack: Promise.resolve(packOf(id)), radius: 260, surroundR: 800 }), S = lv.surround || await lv.surroundP;
      assert.deepEqual(asked, [], id); assert.ok(lv.spot.features.length > 2 && lv.buildings.length > 2, id); assert.ok(S.buildings.length > 20 && S.land.sample(0, 0) > -10, id);
      assert.equal(!!S.water, true, id + ' has water near'); const h = [[120, 0], [-120, 60], [0, 200]].map(([x, z]) => lv.world.height(x, z)); assert.ok(h.every(Number.isFinite));
    }
  } finally { globalThis.fetch = was; }
});
test('the tall buildings far off are found for every park of the list, its pin off or not', () => {
  for (const f of FEATURED) { const b = JSON.parse(readFileSync(url(`data/places/${f.id}.json`))); assert.equal(pinnedNear(makeFrame(b.lat, b.lon, 0)), f, f.id); } assert.equal(pinnedNear(makeFrame(0, 0, 0)), null);
});
