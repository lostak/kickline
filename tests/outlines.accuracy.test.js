// Houses that the map draws as relations (src/outlines.js): the pieces of a wall joined in any order, courtyards left open to the ground
// and the sky, several houses under one name each built, and none twice. And that the map is asked for their outlines at all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinRings, keyhole, plainHouses, COURT } from '../src/outlines.js';
import { aroundQuery, parkQuery, parkFeaturesQuery, ringOf } from '../src/geodata.js';
import { packElement, unpackElement, mended } from '../src/baked.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';

const LAT = 41.383, LON = 2.167, KX = 111320 * Math.cos(LAT * Math.PI / 180), at = (x, z) => ({ lat: LAT - z / 111320, lon: LON + x / KX });
const box = (x0, z0, x1, z1) => [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1), at(x0, z0)], rel = (id, outer, inner = [], tags = { building: 'apartments', 'building:levels': '5' }) => ({ type: 'relation', id, tags, members: [...outer.map((g) => ({ type: 'way', role: 'outer', geometry: g })), ...inner.map((g) => ({ type: 'way', role: 'inner', geometry: g }))] });
const m2 = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j].lon * r[i].lat - r[i].lon * r[j].lat); return Math.abs(a) / 2 * 111320 * KX; };
const holds = (r, p) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].lat > p.lat) !== (r[j].lat > p.lat) && p.lon < ((r[j].lon - r[i].lon) * (p.lat - r[i].lat)) / (r[j].lat - r[i].lat) + r[i].lon) c = !c; return c; };

test('pieces of a wall, in any order and drawn either way, make one ring; two rings stay two', () => {
  const b = box(0, 0, 40, 30), pieces = [[b[0], b[1]], [b[3], b[2]], [b[3], b[4]], [b[1], b[2]]];
  for (const order of [[0, 1, 2, 3], [3, 2, 1, 0], [1, 3, 0, 2]]) { const r = joinRings(order.map((i) => pieces[i])); assert.equal(r.length, 1); assert.equal(r[0].length, 4); assert.ok(Math.abs(m2(r[0]) - 1200) < 1); }
  assert.deepEqual(joinRings([box(0, 0, 10, 10), box(50, 0, 60, 10)]).map((r) => r.length), [4, 4]); assert.deepEqual(joinRings([]), []);
  assert.ok(Math.abs(m2(ringOf(rel(1, [box(0, 0, 5, 5), box(20, 0, 60, 30)]))) - 1200) < 1, 'a park in two parts: the bigger one, not a knot of both');
});

test('a courtyard stays open, whichever way round it is drawn; a light well is roofed over', () => {
  const outer = box(0, 0, 60, 40).slice(0, 4), a = box(8, 8, 24, 30).slice(0, 4), b = box(34, 10, 50, 26).slice(0, 4);
  for (const turn of [(r) => r, (r) => [...r].reverse()]) for (const o of [outer, [...outer].reverse()]) {
    const r = keyhole(o, [turn(a), b]); assert.ok(Math.abs(m2(r) - (2400 - 352 - 256)) < 2, `${m2(r)} m2`); assert.equal(r.length, 4 + 4 + 4 + 4);
    for (const [x, z, want] of [[4, 4, true], [30, 20, true], [16, 20, false], [42, 18, false], [55, 35, true], [-2, 5, false]]) assert.equal(holds(r, at(x, z)), want, `${x}, ${z}`);
  }
  const small = Math.sqrt(COURT.area) - 1, [house] = plainHouses([rel(7, [box(0, 0, 60, 40)], [box(10, 10, 10 + small, 10 + small)])]); assert.equal(house.geometry.length, 5, 'no cut for a light well');
});

test('every house of a relation is built once, and nothing else changes', () => {
  const way = { type: 'way', id: 5, tags: { building: 'yes' }, geometry: box(100, 0, 120, 20) }, road = { type: 'way', id: 6, tags: { highway: 'residential' }, geometry: [at(0, 60), at(90, 60)] }, park = rel(9, [box(0, 90, 20, 100)], [], { leisure: 'park' });
  const list = Object.assign([way, road, park, rel(8, [box(0, 0, 20, 20), box(30, 0, 50, 20), box(100, 0, 120, 20)])], { partial: true }), out = plainHouses(list);
  assert.deepEqual(out.slice(0, 3), [way, road, park]); assert.equal(out.length, 5, 'its third wall is a house on the map by itself'); assert.ok(out.partial);
  assert.ok(out.slice(3).every((e) => e.type === 'way' && e.tags.building === 'apartments' && Number.isSafeInteger(e.id))); assert.equal(new Set(out.map((e) => e.id)).size, 5);
  const none = [way, road]; assert.equal(plainHouses(none), none);
});

test('in a level: solid walls round an open yard, and a park inside one is still a park', () => {
  const ring = box(-20, -14, 20, 14), level = (around) => assembleLevel({ id: 'way/1', name: 'x', lat: LAT, lon: LON, ring, parkTags: {}, around, terrain: null, lidar: null, radius: 400 });
  const L = level([rel(3, [box(60, -30, 130, 30)], [box(75, -15, 115, 15)])]), at2 = (x, z) => { const p = L.frame.toLocal(at(x, z).lat, at(x, z).lon); return L.world.height(p.x, p.z); };
  assert.equal(L.buildings.length, 1); assert.ok(at2(66, 0) > 10 && at2(122, 0) > 10 && at2(95, -22) > 10, 'the house'); assert.ok(at2(95, 0) < 1 && at2(80, 10) < 1, 'the yard');
  assert.equal(level([rel(4, [box(-60, -50, 60, 50)], [box(-40, -30, 40, 30)])]).buildings.length, 1, 'round the park: built'); assert.equal(level([rel(4, [box(-60, -50, 60, 50)])]).buildings.length, 0, 'over the park: left out');
});

test('the map is asked for what lies in relations with its outline, and the files keep it', () => {
  for (const q of [aroundQuery({ lat: 1, lon: 2 }, 460), parkQuery(1, 2), parkFeaturesQuery({ lat: 1, lon: 2 })]) { assert.match(q, /->\.a;\(way\.a;node\.a;\);out geom tags[ \d]*;rel\.a;out body geom[ \d]*;$/); assert.equal((q.match(/\(/g) || []).length, (q.match(/\)/g) || []).length); }
  const e = rel(3, [box(60, -30, 130, 30)], [box(75, -15, 115, 15)]), back = unpackElement(JSON.parse(JSON.stringify(packElement(e)))); assert.deepEqual(back.members.map((m) => [m.role, m.geometry.length]), [['outer', 5], ['inner', 5]]);
  assert.deepEqual(unpackElement(['r', 3, { building: 'yes' }, []]).members, [], 'a file from before');
  const old = { key: 'x', park: null, around: [{ type: 'way', id: 1, tags: {}, geometry: [] }, { ...e, members: [] }, { ...rel(5, [box(0, 0, 9, 9)]), members: [] }] }, m = mended(old, [e, rel(6, [box(200, 0, 220, 9)])]);
  assert.deepEqual(m.around.map((q) => [q.type, q.id, (q.members || []).length]), [['way', 1, 0], ['relation', 3, 2], ['relation', 6, 1]]);
});
