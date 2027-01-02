// The years and walls the map knows (built.js), and that a building looks its age (facade.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AGE, KNOWN, ageOf, builtOf, rowFor, wallOf, yearOf } from '../src/built.js';
import { MAT, ROW, ROWS, buildingLook } from '../src/facade.js';
import { unpackPlace } from '../src/baked.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { ringOf } from '../src/geodata.js';

test('the year, however somebody wrote it down', () => {
  for (const [v, y] of [['1927', 1927], ['1994-02-24', 1994], ['2024-08', 2024], ['2012..2013', 2012], ['aprox. 1912', 1912], ['~1850', 1850], ['1974 summer', 1974], ['1880s', 1885], ['C19', 1850], ['early C20', 1915], ['late 19th century', 1885], ['18th century', 1750], ['before 1900', 1900]]) assert.equal(yearOf(v), y, v);
  for (const v of ['1450 BC', '', null, undefined, 'unknown', '99', '12345', '0012']) assert.equal(yearOf(v), null, String(v));
  assert.equal(ageOf(1945), 'old'); assert.equal(ageOf(1946), 'mid'); assert.equal(ageOf(1975), 'new'); assert.equal(ageOf(null), null);
});
test('the walls: the facade before the frame, glass before concrete, nothing we have no wall for', () => {
  for (const [v, m] of [['brick', 'brick'], ['plaster', 'stucco'], ['concrete/glass', 'glass'], ['mirror', 'glass'], ['metal_plates', 'metal'], ['sandstone', 'stone'], ['cement_block', 'concrete'], ['timber_framing', 'boards'], ['bamboo', null]]) assert.equal(wallOf({ 'building:material': v }), m, v);
  assert.equal(wallOf({ 'building:material': 'concrete', 'building:facade:material': 'brick' }), 'brick'); assert.equal(wallOf({}), null);
});
const box = (h, l = 16) => [{ x: 0, z: 0 }, { x: l, z: 0 }, { x: l, z: 14 }, { x: 0, z: 14 }], look = (o, climate = 'mixed') => buildingLook({ h: 14, kind: 'apartments', pts: box(), ...o }, climate), many = (f) => Array.from({ length: 400 }, (_, i) => f(1e6 + i * 37)), share = (L, f) => L.filter(f).length / L.length;
test('a block of 2015 has no moldings, mansard or sash windows; one of 1912 no long bands of glass and no bare concrete', () => {
  for (const climate of ['mixed', 'euro', 'paris', 'city', 'brick', 'med']) {
    const fresh = many((id) => look({ id, built: 2015 }, climate)), old = many((id) => look({ id, built: 1912 }, climate)), none = many((id) => look({ id }, climate));
    for (const L of fresh) { assert.ok(!L.front && !L.mansard && !L.pitched && L.lip !== 'tiles', climate); assert.ok(!['house-sash', 'dressed', 'factory'].includes(ROWS[L.row].name)); }
    for (const L of old) { assert.ok(!['ribbon', 'bands', 'curtain'].includes(ROWS[L.row].name) , `${climate}: ${ROWS[L.row].name}`); assert.notEqual(L.mat, MAT.concrete); }
    assert.ok(share(none, (L) => !!L.front) <= share(old, (L) => !!L.front) + 1e-9, climate);
  }
  const houses = many((id) => look({ id, h: 6, kind: 'house', built: 2016 })), before = many((id) => look({ id, h: 6, kind: 'house', built: 1926 })); assert.ok(Math.abs(share(houses, (L) => !L.pitched) - 0.55) < 0.08, 'flat-roofed boxes'); assert.ok(before.every((L) => L.pitched && /^(house-sash|dressed)$/.test(ROWS[L.row].name)));
  assert.ok(many((id) => look({ id, h: 6, kind: 'house', built: 2016, roof: 'gabled' })).every((L) => L.pitched), 'the map has the last word on the roof');
  const towers = many((id) => look({ id, h: 90, kind: 'office', built: 1930 }, 'city')); assert.ok(towers.every((L) => !['curtain', 'bands', 'fins'].includes(ROWS[L.row].name)), 'no glass tower in 1930');
});
test('what the map says a wall is made of it is, and a wall of glass is glass from corner to corner', () => {
  for (const m of ['brick', 'stucco', 'stone', 'concrete', 'boards']) assert.ok(many((id) => look({ id, wall: m })).every((L) => L.mat === MAT[m] && !L.white), m); assert.ok(many((id) => look({ id, wall: 'glass', kind: 'office' })).every((L) => L.row === ROW.curtain && !L.front));
  const red = many((id) => look({ id, wall: 'brick' })).every((L) => L.col.r > L.col.b); assert.ok(red, 'brick is red or brown'); const own = look({ id: 5, wall: 'brick', colour: '#eeeeee' }); assert.ok(own.col.r > 0.8 && own.col.b > 0.8, 'painted, if the map has a color');
});
test('nothing known, nothing changed', () => { for (const climate of ['mixed', 'euro', 'city']) for (const kind of ['house', 'apartments', 'office']) for (const h of [6, 14, 60]) for (let id = 1; id < 40; id++) { const a = look({ id, h, kind }, climate), b = look({ id, h, kind, built: undefined, wall: undefined }, climate); assert.equal(a.row, b.row); assert.equal(a.mat, b.mat); } assert.equal(rowFor(null, 'mid', false, 0.5, 'tall'), null); assert.deepEqual(builtOf({ type: 'way', id: 1, tags: { building: 'yes' } }), {}); });
test('MACBA is white with a wall of glass, and the years of the map reach the houses', () => {
  const load = (f) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${f}.json`, import.meta.url)))); return { d, lv: assembleLevel({ id: null, name: f, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: {}, around: d.around, terrain: null, lidar: null, radius: 260 }) }; };
  const m = load('macba'), b = m.lv.buildings.find((q) => q.id === 36930946); assert.ok(b && b.built === KNOWN['way/36930946'].built && b.colour === '#f4f4f1'); assert.equal(buildingLook(b, 'med').row, ROW.curtain); assert.ok(buildingLook(b, 'med').col.r > 0.85);
  const { d, lv } = load('venice'), year = new Map(d.around.filter((e) => e.tags.building && e.tags.start_date).map((e) => [e.id, yearOf(e.tags.start_date)])); let n = 0; for (const q of lv.buildings) if (year.has(q.id)) { assert.equal(q.built, year.get(q.id)); n++; } assert.ok(n > 100, `${n}`);
  assert.ok(AGE.war < AGE.late && AGE.late < AGE.box);
});
