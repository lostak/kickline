// Baked featured parks (perf, Dec 18 2026): data/places/<id>.json replaces the two Overpass queries for
// featured parks. Checks the compact format round-trips exactly what the level builder reads, and that a
// baked park loads with no Overpass request at all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packPlace, unpackPlace, packElement, unpackElement, within, loadBaked, BAKE_VERSION } from '../src/baked.js';
import { ringOf, parkQuery, aroundQuery, pickPark } from '../src/geodata.js';
import { loadPlace, assembleLevel } from '../src/place.js';
import { makeFrame } from '../src/geo.js';

const LAT = 51.5, LON = -0.12, f0 = makeFrame(LAT, LON, 0);
const g = (x, z) => { const p = f0.toGeo(x, z); return { lat: p.lat, lon: p.lon }; };
const box = (x0, z0, x1, z1) => [g(x0, z0), g(x1, z0), g(x1, z1), g(x0, z1), g(x0, z0)];
const park = { type: 'way', id: 900, tags: { leisure: 'skatepark', name: 'Baked Bowl' }, geometry: box(-25, -15, 25, 15) };
const around = [
  { type: 'way', id: 1, tags: { building: 'yes', height: '12' }, geometry: box(60, -10, 80, 10) },
  { type: 'relation', id: 2, tags: { building: 'yes' }, members: [{ type: 'way', role: 'outer', geometry: box(-90, 40, -70, 60) }, { type: 'way', role: 'inner', geometry: box(-85, 45, -80, 50) }] },
  { type: 'node', id: 3, lat: g(-60, -60).lat, lon: g(-60, -60).lon, tags: { natural: 'tree' } },
  { type: 'way', id: 4, tags: { highway: 'residential' }, geometry: [g(-300, 100), g(300, 100)] },
  { type: 'way', id: 5, tags: { building: 'yes' }, geometry: box(420, 0, 440, 20) },          // outside a 300 m phone radius
];
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('compact elements keep what the level builder reads, to 6 decimals', () => {
  for (const el of [park, ...around]) {
    const back = unpackElement(JSON.parse(JSON.stringify(packElement(el))));
    assert.equal(back.type, el.type); assert.equal(back.id, el.id); assert.deepEqual(back.tags, el.tags);
    const a = ringOf(el), b = ringOf(back);
    assert.equal(b.length, a.length);
    a.forEach((p, i) => { near(b[i].lat, p.lat, 5e-7); near(b[i].lon, p.lon, 5e-7); });
  }
  // relations keep their outer ring only (all the game uses)
  assert.equal(unpackElement(packElement(around[1])).members.length, 1);
  assert.deepEqual(unpackElement(['n', 7, 0, [1, 2]]).tags, {});
});

test('a baked place builds the same level as the live answers', () => {
  const d = unpackPlace(JSON.parse(JSON.stringify(packPlace({ key: 'test', lat: LAT, lon: LON, radius: 460, park, around, date: '2026-12-18' }))));
  assert.equal(d.baked, '2026-12-18');
  const args = (p, a) => ({ id: 'way/900', name: 'x', lat: LAT, lon: LON, ring: ringOf(p), parkTags: p.tags, around: a, terrain: null, lidar: null, radius: 400 });
  const live = assembleLevel(args(park, around)), baked = assembleLevel(args(d.park, d.around));
  assert.equal(baked.buildings.length, live.buildings.length);
  assert.deepEqual(baked.buildings.map((b) => b.h), live.buildings.map((b) => b.h));
  near(baked.frame.rot, live.frame.rot, 1e-6);
  assert.equal(baked.trees.length, live.trees.length);
  assert.equal(unpackPlace({ v: BAKE_VERSION + 1, around: [] }), null, 'other format versions are ignored');
});

test('phones keep only what reaches their smaller neighbourhood', () => {
  const c = { lat: LAT, lon: LON };
  assert.deepEqual(within(around, c, 300).map((e) => e.id), [1, 2, 3, 4]);   // the street crosses, the far block doesn't
  assert.deepEqual(within(around, c, 460).map((e) => e.id), [1, 2, 3, 4, 5]);
});

test('the bake uses the game\'s own queries and park pick', () => {
  assert.ok(parkQuery(1, 2).includes('around:400,1,2'));
  assert.ok(aroundQuery({ lat: 1, lon: 2 }, 460).includes('around:460,1,2') && aroundQuery({ lat: 1, lon: 2 }, 460).includes('out geom tags 9000'));
  assert.equal(pickPark([{ type: 'node', id: 1, lat: LAT, lon: LON }, park], LAT, LON, null).id, 900, 'an outline beats a pin');
});

async function withFetch(handler, fn) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => { calls.push(String(url)); return handler(String(url), opts); };
  try { return await fn(calls); } finally { globalThis.fetch = real; }
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

test('loadBaked: fetches data/places/<id>.json; bad ids, 404s and junk give null', async () => {
  const file = packPlace({ key: 'coleman', lat: LAT, lon: LON, radius: 460, park, around, date: '2026-12-18' });
  await withFetch((url) => (url.endsWith('/data/places/coleman.json') ? json(file) : url.endsWith('junk.json') ? new Response('{nope') : json({}, 404)), async (calls) => {
    const d = await loadBaked('coleman');
    assert.equal(d.park.id, 900); assert.equal(d.around.length, 5);
    assert.equal(await loadBaked('missing'), null);
    assert.equal(await loadBaked('junk'), null);
    assert.equal(await loadBaked('../secrets'), null);
    assert.equal(await loadBaked(null), null);
    assert.equal(calls.length, 3, 'invalid ids never hit the network');
  });
});

test('a baked featured park loads with no Overpass request at all', async () => {
  const file = packPlace({ key: 'bakedpark', lat: LAT, lon: LON, radius: 460, park, around, date: '2026-12-18' });
  await withFetch((url) => {
    if (url.endsWith('/data/places/bakedpark.json')) return json(file);
    return new Response('', { status: 404 });
  }, async (calls) => {
    const lv = await loadPlace({ id: null, name: 'Featured', lat: LAT, lon: LON }, { radius: 260, bake: 'bakedpark' });
    assert.equal(calls.filter((u) => u.includes('/api/interpreter')).length, 0);
    assert.equal(lv.osmId, 'way/900');
    assert.equal(lv.name, 'Baked Bowl');
    assert.equal(lv.baked, '2026-12-18');
    assert.deepEqual(lv.buildings.map((b) => b.id).sort(), [1, 2], 'phone radius drops the far block');
  });
});

test('no bake file: falls back to Overpass as before', async () => {
  await withFetch((url, opts) => {
    if (url.includes('/api/interpreter')) {
      const q = decodeURIComponent(String(opts.body).slice(5));
      return json({ elements: q.includes('out geom tags;') ? [park] : [] });
    }
    return new Response('', { status: 404 });
  }, async (calls) => {
    const lv = await loadPlace({ id: null, name: 'Featured', lat: LAT + 0.01, lon: LON }, { radius: 200, bake: 'notbakedyet' });
    assert.ok(calls.some((u) => u.includes('/api/interpreter')));
    assert.equal(lv.baked, null);
  });
});

test('bake queue: named ids always; else unbaked parks first, then the stalest, fresh ones skipped (a cut-short run resumes)', async () => {
  const { bakeQueue } = await import('../src/baked.js');
  const ids = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(bakeQueue(ids, ['d', 'b'], { b: 1, d: 1 }), ['b', 'd'], 'named ids keep list order and are baked even if fresh');
  assert.deepEqual(bakeQueue(ids, [], {}), ids, 'nothing baked yet: all, in list order');
  // a run baked a and b today, then hit its budget
  assert.deepEqual(bakeQueue(ids, [], { a: 0.1, b: 0.1 }), ['c', 'd', 'e'], 'the next run does only the rest');
  assert.deepEqual(bakeQueue(ids, [], { a: 31, b: 25, c: 2, d: 40, e: 19.9 }), ['d', 'a', 'b'], 'monthly refresh: stalest first, under 20 days skipped');
  assert.deepEqual(bakeQueue(ids, [], { a: 0, b: 0, c: 0, d: 0, e: 0 }), [], 'all fresh: nothing to do');
});
