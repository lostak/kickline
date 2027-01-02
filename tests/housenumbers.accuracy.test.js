// House numbers (housenumbers.js): the map's own, on the right house, beside its door and clear of its windows
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { painted, styleOf, styles, counted, numberOn, NUMBER } from '../src/housenumbers.js';
import { places, SHEET } from '../src/numberview.js';
import { planWalls, buildingLook, FLAG, ROWS, STOOP_H, opening } from '../src/facade.js';
import '../src/tracings.js';
import { BUILT } from '../src/region.js'; import { unpackPlace } from '../src/baked.js'; import { ringOf } from '../src/geodata.js'; import { assembleLevel } from '../src/place.js';

test('what is painted of a number', () => {
  for (const [a, b] of [['15', '15'], ['221b', '221B'], ['12-14', '12'], ['12;14', '12'], ['7 a', '7A'], ['2891', '2891'], ['', null], [undefined, null], ['Unit', null], ['123456', null], ['8bis', '8bis'], ['8 Ter', '8ter'], ['8block', null]]) assert.equal(painted(a), b, `${a}`);
});
test('every country has its plate', () => {
  for (const c of Object.keys(BUILT)) for (const l of [0.1, 0.5, 0.9]) assert.ok(styles[styleOf(c, l, 0.5)], c);
  assert.equal(styleOf('luso'), 'blue'); assert.equal(styleOf('iberia'), 'tile'); assert.equal(styleOf('brick', 0.8), 'black'); assert.equal(styleOf('brick', 0.1, 0.9), 'pale');      // (bare figures stand out against their wall)
});
test("the app's city: odd and even sides, and the numbers go up along the street", () => {
  const front = (x, nz) => ({ a: { x: x - 4, z: 0 }, c: { x: x + 4, z: 0 }, nx: 0, nz }), N = (x, nz) => +counted(front(x, nz)); for (let x = -250; x < 250; x += 10) { assert.equal(N(x, 1) % 2, 0); assert.equal(N(x, -1) % 2, 1); assert.equal(N(x + 10, 1) - N(x, 1), 4); assert.ok(N(x, 1) > 0); }
});
test('Bristol: each plate has the number of the house in the map, on the wall by its door, clear of door and window', () => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL('../data/places/deanlane.json', import.meta.url)))), L = assembleLevel({ id: 'x', name: 'x', lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: 250 });
  const tag = new Map(d.around.filter((e) => e.tags && e.tags.building).map((e) => [e.id, e.tags['addr:housenumber']])); let n = 0, known = 0;
  for (const b of L.buildings) {
    if (b.no) known++; assert.equal(b.no, tag.get(b.id)); const look = buildingLook(b, L.climate), plan = planWalls(b, look), q = numberOn(b, look, plan, { climate: L.climate }); if (!q) continue; n++;
    assert.equal(q.text, painted(tag.get(b.id))); const w = plan.quads.find((p) => p.flags & FLAG.door && p.flags & FLAG.ground), l = Math.hypot(w.c.x - w.a.x, w.c.z - w.a.z), s = ((q.x - w.a.x) * (w.c.x - w.a.x) + (q.z - w.a.z) * (w.c.z - w.a.z)) / l, m = (w.door + 0.5 - w.u0) * w.bay, o = Math.abs(s - m);
    assert.ok(Math.abs((q.x - w.a.x) * w.nx + (q.z - w.a.z) * w.nz - NUMBER.out) < 1e-6, 'on the wall'); assert.ok(s - q.w / 2 > 0 && s + q.w / 2 < l); assert.ok(o - q.w / 2 > 0.6, `clear of the door: ${o}`); assert.ok(o + q.w / 2 < w.bay - opening(w.row, w.bay, w.floor).hw, 'clear of the window');
    const y = q.y - (w.y0 - w.v0 * w.floor) - (w.flags & FLAG.stoop ? STOOP_H : 0); assert.ok(Math.abs(y - NUMBER.up) < 1e-6);
  }
  assert.ok(known > 200 && n > known * 0.5, `${n} of ${known}`);
});
test('the sheet: one place for each number and style, and what is over is left out', () => {
  const P = places([{ text: '5', style: 'blue' }, { text: '5', style: 'white' }, { text: '5', style: 'blue' }]); assert.deepEqual(P.at, [0, 1, 0]); assert.equal(P.cells.length, 2);
  const many = places(Array.from({ length: 900 }, (_, i) => ({ text: String(i), style: 'blue' }))); assert.equal(many.cells.length, SHEET.cols * SHEET.rows); assert.equal(many.at[899], null);
});
