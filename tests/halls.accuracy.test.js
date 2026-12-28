// Large, deep, low buildings the map says nothing about are halls, not hundred-meter houses (place.js hallAlone)
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { hallAlone, HALL } from '../src/place.js'; import { unpackPlace } from '../src/baked.js'; import { ringOf } from '../src/geodata.js'; import { assembleLevel } from '../src/place.js'; import { buildingLook } from '../src/facade.js';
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
    const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), L = assembleLevel({ id: 'x', name: 'x', lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: 400 }), T = new Map(d.around.map((e) => [e.id, e.tags || {}]));
    const halls = L.buildings.filter((b) => b.kind === 'industrial' && T.get(b.id) && (T.get(b.id).building || 'yes') === 'yes' && !T.get(b.id).industrial); assert.ok(halls.length >= least, `${id}: ${halls.length}`); for (const b of halls) assert.equal(buildingLook(b, L.climate).style, 'industrial');
  }
});
