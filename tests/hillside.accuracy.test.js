// Houses on a steep hill (hillside.js): none ends below the street behind it, none grows where the ground lets it stand, and what you bump into is as tall as what you see.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RISE, groundUp, outOfTheHill } from '../src/hillside.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';

const box = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];

test('how far the ground comes up: over the lowest corner, whichever way round the map drew the house, and a cliff at one corner does not count', () => {
  const hill = (x) => 0.3 * x, pts = box(0, 0, 10, 20), up = groundUp(pts, hill);
  assert.ok(Math.abs(up - groundUp([...pts].reverse(), hill)) < 1e-9, 'either way round'); assert.ok(up > 0.3 * 10 && up <= 0.3 * (10 + RISE.out) + 1e-9, `${up.toFixed(2)} m on the high side`);
  assert.equal(groundUp(pts, () => 7), 0, 'level ground'); assert.ok(groundUp(pts, (x, z) => (x > 9 && z > 19 ? 30 : 0)) < 0.01, 'a cliff at one corner');
});

test('a house the hill would swallow stands a storey out of it, any other keeps its height to the millimetre', () => {
  const hill = (x) => 0.4 * x, make = (h, more) => ({ id: 1, pts: box(0, 0, 12, 12), h, kind: 'house', ...more }), up = groundUp(make(1).pts, hill);
  const B = [make(4), make(4, { kind: 'shop' }), make(2.6, { kind: 'garage' }), make(4, { h0: 3 }), make(up + RISE.storey + 0.01), make(20)], was = B.map((b) => b.h);
  assert.equal(outOfTheHill(B, hill), 3); assert.deepEqual(B.slice(0, 3).map((b) => +(b.h - up).toFixed(6)), [RISE.storey, RISE.shop, RISE.garage]); assert.deepEqual(B.slice(3).map((b) => b.h), was.slice(3));
  const steep = [make(4)]; outOfTheHill(steep, (x) => 4 * x); assert.equal(steep[0].h, 4 + RISE.most, 'never by more than that');
  const flat = [make(3), make(9)]; assert.equal(outOfTheHill(flat, null), 0); assert.equal(outOfTheHill([make(3), make(9)], () => 5), 0);
});

test('a real quarter on a hill of one in four: every roof is over the ground behind it, and the walls you ride into are as tall as those you see', () => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL('../data/places/7hills.json', import.meta.url)))), make = (terrain) => assembleLevel({ id: `way/${d.park.id}`, name: 'hill', lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain, lidar: null, radius: d.radius });
  const flat = make(null), L = make({ sample: (x, z) => 0.25 * x + 0.05 * z }), base = L.world.base, was = new Map(flat.buildings.map((b) => [`${b.id}:${b.part || 0}`, b.h])); let grown = 0;
  assert.ok(L.buildings.length > 200);
  for (const b of L.buildings) {
    if (b.h0) continue; const up = groundUp(b.pts, base), h = was.get(`${b.id}:${b.part || 0}`);
    assert.ok(b.h >= h - 1e-9, 'none is lower for it'); if (b.h > h + 1e-9) grown++; else assert.ok(h >= up + RISE.garage - 1e-6, `${b.id} ends ${(up - h).toFixed(1)} m under the hill`);
    // (a house with a way through it is one house: its parts share the roof, and the cap)
    const kin = b.part || L.buildings.some((q) => q.id === b.id && q.part) ? L.buildings.filter((q) => q.id === b.id && !q.h0) : [b];
    assert.ok(b.h - up > 2 || kin.some((q) => q.h - was.get(`${q.id}:${q.part || 0}`) > RISE.most - 1e-6), `${b.id}: ${(b.h - up).toFixed(1)} m out of the ground`);
    assert.ok(L.world.features === undefined || L.world.features.some((f) => f.type === 'poly' && f.pts === b.pts && f.h === b.h), 'solid as tall as drawn');
  }
  assert.ok(grown > 30, `${grown} of ${L.buildings.length} would have been swallowed`);
});
