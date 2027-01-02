// Large, deep, low buildings the map says nothing about are halls, not hundred-meter houses (place.js hallAlone)
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import '../src/tracings.js';
import { hallAlone, HALL, littleOne, isPier, cornerKey } from '../src/place.js'; import { unpackPlace } from '../src/baked.js'; import { ringOf } from '../src/geodata.js'; import { assembleLevel, climateOf } from '../src/place.js'; import { buildingLook, planWalls, FLAG, MAT, ROW, WORK } from '../src/facade.js'; import { openRoof } from '../src/openroofs.js'; import { areaOf as ringSize } from '../src/rooflife.js';
const gap = (q, r) => Math.min(...r.map((a, i) => { const b = r[(i + 1) % r.length], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a.x + dx * t - q.x, a.z + dz * t - q.z); }));
const box = (w, d) => [{ x: 0, z: 0 }, { x: w, z: 0 }, { x: w, z: d }, { x: 0, z: d }], yes = { building: 'yes' }, ask = (t, w, d, h = 6, c = 'cascadia') => hallAlone(t, box(w, d), w * d, h, c);
test('a hall by its size: large, deep and low', () => {
  assert.ok(ask(yes, 60, 30)); assert.ok(ask({}, 27, 27));
  assert.ok(!ask(yes, 80, 10), 'a row of houses drawn as one'); assert.ok(!ask(yes, 20, 20), 'too small'); assert.ok(!ask(yes, 60, 30, 14), 'too high');
  assert.ok(!ask(yes, 60, HALL.deep - 0.1)); assert.ok(ask(yes, 60, HALL.deep + 0.1));
  // (a block of flats round a courtyard has a long way round it)
  const C = [[0, 0], [50, 0], [50, 50], [0, 50], [0, 12], [12, 12], [12, 38], [38, 38], [38, 12], [0.1, 12]].map(([x, z]) => ({ x, z })); assert.ok(!hallAlone(yes, C, 50 * 50 - 26 * 26, 6, 'euro'));
});
test('what the map does say counts for more', () => {
  for (const t of [{ building: 'house' }, { building: 'apartments' }, { building: 'school' }, { building: 'yes', shop: 'car' }, { building: 'yes', amenity: 'place_of_worship' }, { building: 'yes', tourism: 'museum' }, { building: 'yes', historic: 'monument' }, { building: 'yes', office: 'company' }]) assert.ok(!ask(t, 60, 30), JSON.stringify(t));
  for (const c of ['paris', 'med', 'iberia', 'luso']) assert.ok(!ask(yes, 60, 30, 6, c), c);
});
test("Seattle's Marginal Way and Portland's Central Eastside are streets of halls", () => {
  for (const [id, least] of [['marginal', 9], ['burnside', 6]]) {
    const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), L = assembleLevel({ id: 'x', name: 'x', lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: 400 }), climate = climateOf(d.lat, d.lon), T = new Map(d.around.map((e) => [e.id, e.tags || {}]));
    const halls = L.buildings.filter((b) => b.kind === 'industrial' && T.get(b.id) && (T.get(b.id).building || 'yes') === 'yes' && !T.get(b.id).industrial); assert.ok(halls.length >= least, `${id}: ${halls.length}`); for (const b of halls) assert.equal(buildingLook(b, climate).style, 'industrial');
  }
});
test('a low shop, office or school of some size is not dressed as a house, and has no flower beds', () => {
  let n = 0, beds = 0; for (const id of ['ballard', 'seylynn', 'denver', 'coleman', 'vanshb', 'stoner']) {
    const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), L = assembleLevel({ id: 'x', name: 'x', lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: 400 }), climate = climateOf(d.lat, d.lon);
    const big = L.buildings.filter((b) => buildingLook(b, climate).big); n += big.length;
    for (const b of big) { const l = buildingLook(b, climate); assert.notEqual(l.mat, MAT.boards, `${id} ${b.id}`); assert.ok([ROW.pair, ROW.ribbon, ROW.tall].includes(l.row) || l.mat === MAT.stone || b.built); assert.ok(b.h <= 9 && ringSize(b.pts) >= WORK.least && /^(shop|office|civic)$/.test(b.kind)); }
    for (const b of L.buildings) if (b.h <= 9 && ringSize(b.pts) < WORK.least) assert.ok(!buildingLook(b, climate).big, 'a corner shop keeps its boards');
    const Y = L.dress([], []).filter((q) => q.t === 'bed'); beds += Y.length; for (const q of Y) for (const b of big) assert.ok(gap(q, b.pts) > 0.6, `${id}: a bed at ${b.id}`);
  }
  assert.ok(n >= 15 && beds > 60, `${n} ${beds}`);
});
test('kiosks, public toilets and transformer houses have one story, a pillar or a chimney has no windows, and a bus shelter is a roof on posts', () => {
  const sq = (w, d = w) => box(w, d), none = new Set();
  for (const t of [{ building: 'kiosk' }, { building: 'service' }, { building: 'yes', amenity: 'toilets' }, { building: 'yes', shop: 'kiosk' }, { building: 'yes', amenity: 'fast_food' }]) { assert.ok(littleOne(t, sq(4), 16, none), JSON.stringify(t)); assert.ok(!littleOne({ ...t, height: '8' }, sq(4), 16, none)); assert.ok(!littleOne(t, sq(8), 64, none)); assert.ok(!littleOne(t, sq(4), 16, new Set([cornerKey({ x: 0, z: 0 })])), 'part of the house beside it'); }
  assert.ok(!littleOne({ building: 'house' }, sq(4), 16, none) && !littleOne({ building: 'yes' }, sq(4), 16, none));
  assert.ok(isPier(yes, 4, 8) && isPier({ building: 'yes', man_made: 'chimney' }, 17, 38)); assert.ok(!isPier(yes, 4, 3) && !isPier(yes, 20, 8) && !isPier({ building: 'house' }, 8, 8));
  const pl = (b) => planWalls(b, buildingLook(b, 'paris')).quads, leg = { id: 5, pts: sq(2.2), h: 8, kind: 'yes' }; assert.ok(pl({ ...leg, pier: true }).length >= 4 && pl({ ...leg, pier: true }).every((q) => q.flags & FLAG.blank && !(q.flags & FLAG.door))); assert.ok(pl(leg).some((q) => !(q.flags & FLAG.blank)));
  for (const t of [{ building: 'yes', amenity: 'shelter', shelter_type: 'public_transport' }, { building: 'shelter' }]) { const r = openRoof(t, sq(4, 1.6), 3); assert.ok(r && r.top < 3.2 && r.kind === 'flat', JSON.stringify(r)); }
  assert.equal(openRoof({ building: 'yes', amenity: 'shelter', shelter_type: 'basic_hut' }, sq(4), 3), null); assert.equal(openRoof(yes, sq(4), 3), null); assert.equal(openRoof({ building: 'yes', amenity: 'shelter', height: '9' }, sq(4), 3), null);
});
test('in Chicago, New York and Paris no bus shelter is a house and no pillar has a window', () => {
  const load = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))); return { d, T: new Map(d.around.map((e) => [e.id, e.tags || {}])), L: assembleLevel({ id: 'x', name: 'x', lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: 400 }) }; };
  for (const [id, least] of [['grant', 5], ['coleman', 3]]) { const { T, L } = load(id); assert.equal(L.buildings.filter((b) => (T.get(b.id) || {}).shelter_type === 'public_transport').length, 0, id); assert.ok([...T.values()].filter((t) => t.shelter_type === 'public_transport' && t.building).length >= least); }
  const { L } = load('bercy'), legs = L.buildings.filter((b) => b.pier); assert.ok(legs.length >= 14, `${legs.length}`); assert.ok(legs.every((b) => b.h > 4));
});
