// Where a plaza goes when the map has only a pin (openspot.js), and that no featured park has houses standing on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { openSpot, SPOT } from '../src/openspot.js';
import '../src/tracings.js';
import { assembleLevel, layOf } from '../src/place.js';
import { plainHouses } from '../src/outlines.js';
import { unpackPlace } from '../src/baked.js';
import { makeFrame, pointInPoly } from '../src/geo.js';
import { ringOf } from '../src/geodata.js';

const box = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);
const inside = (q, p) => { const a = q.w / 2, b = q.d / 2; let n = 0, c = 0; for (let x = q.x - a + 0.5; x < q.x + a; x++) for (let z = q.z - b + 0.5; z < q.z + b; z++) { n++; if (pointInPoly(x, z, p)) c++; } return c / n; };

test('open ground at the pin: it stays there', () => {
  assert.deepEqual(openSpot(40, 28, []), { x: 0, z: 0, w: 40, d: 28, share: 0 });
  const q = openSpot(40, 28, [box(25, -20, 60, 20), box(-80, -60, 80, -18)], [{ pts: [{ x: -90, z: 24 }, { x: 90, z: 24 }], hw: 5 }]); assert.deepEqual([q.x, q.z, q.w, q.d], [0, 0, 40, 28]);
});
test('a house over half of it: it moves just clear, the short way', () => {
  const house = box(4, -60, 60, 60), q = openSpot(40, 28, [house]); assert.equal(inside(q, house), 0); assert.ok(q.x + q.w / 2 <= 4 && q.x + q.w / 2 > -2, JSON.stringify(q)); assert.ok(q.w * q.d === 1120, 'whole'); near(q.z, 0, 2); assert.ok(q.share < 0.001);
});
test('out of the street as well, and never farther than it may go', () => {
  const road = { pts: [{ x: -200, z: 3 }, { x: 200, z: 3 }], hw: 6 }, q = openSpot(40, 28, [], [road]); assert.ok(Math.abs(q.z - 3) >= q.d / 2 + 6 - 1, JSON.stringify(q)); assert.ok(Math.hypot(q.x, q.z) <= SPOT.far);
  const all = openSpot(40, 28, [box(-300, -300, 300, 300)]); assert.ok(Math.hypot(all.x, all.z) < 3 && all.share === 1, 'nowhere to go: near the pin ' + JSON.stringify(all));
  const gap = openSpot(40, 28, [box(-300, -300, 300, -12), box(-300, 22, 300, 300), box(-300, -12, -30, 22)]); assert.equal(Math.max(...[box(-300, -300, 300, -12), box(-300, 22, 300, 300)].map((p) => inside(gap, p))), 0, 'into a gap it just fits ' + JSON.stringify(gap));
});
test('between two streets with no room for a whole one: a smaller one, clear of both', () => {
  const at = (z) => ({ pts: [{ x: -200, z }, { x: 200, z }], hw: 5 }), rows = [-64, -34, 0, 30, 64].map(at), q = openSpot(40, 28, [], rows); assert.ok(q.w * q.d < 1120 && q.w * q.d > 400, JSON.stringify(q)); assert.ok(rows.every((r) => Math.abs(q.z - r.pts[0].z) >= q.d / 2 + 5 - 1), JSON.stringify(q));
});

const F = makeFrame(51.5, -0.1), geo = (p) => p.map((q) => { const g = F.toGeo(q.x, q.z); return { lat: g.lat, lon: g.lon }; }), closed = (p) => [...p, p[0]];
const place = (around, more = {}) => assembleLevel({ id: 'node/5', name: 'x', lat: 51.5, lon: -0.1, ring: [], parkTags: {}, around, terrain: null, lidar: null, radius: 260, ...more });
test('a place made up at a pin beside a house is beside it, flat and whole; one that is inside a hall stays (the hall is the park)', () => {
  const house = box(5, -40, 50, 40), lv = place([{ type: 'way', id: 1, tags: { building: 'yes' }, geometry: geo(closed(house)) }]); assert.ok(lv.poly.every((p) => p.x <= 5)); assert.equal(lv.buildings.length, 1); assert.equal(lv.world.height((lv.poly[0].x + lv.poly[2].x) / 2, (lv.poly[0].z + lv.poly[2].z) / 2) < 3, true);
  const hall = place([{ type: 'way', id: 1, tags: { building: 'yes' }, geometry: geo(closed(box(-30, -30, 30, 30))) }]); assert.deepEqual(hall.poly, layOf({ lat: 51.5, lon: -0.1, ring: [] }).poly); assert.equal(hall.buildings.length, 0);
});
test('a skatepark that is mapped as a building too (Kona) is no warehouse', () => {
  const ring = geo(closed(box(-50, -30, 50, 30).concat())), L = [{ x: -50, z: -30 }, { x: 50, z: -30 }, { x: 50, z: -20 }, { x: -40, z: -20 }, { x: -40, z: 60 }, { x: -50, z: 60 }];      // (an L: its middle is outside it)
  const rel = { type: 'relation', id: 77, tags: { building: 'yes', leisure: 'pitch', sport: 'skateboard' }, members: [{ type: 'way', role: 'outer', geometry: geo(closed(L)) }] }, other = { ...rel, id: 78 };
  assert.equal(plainHouses([rel], 'relation/77').length, 0); assert.equal(plainHouses([rel, other], 'relation/77').length, 1); assert.equal(plainHouses([rel]).length, 1); assert.equal(plainHouses([{ ...rel, tags: { building: 'roof' } }], 'relation/77').length, 1, 'a roof over it is one');
  assert.equal(place([rel], { id: 'relation/77', ring: ringOf(rel) }).buildings.length, 0); const way = { type: 'way', id: 9, tags: rel.tags, geometry: geo(closed(L)) }; assert.equal(place([way], { id: 'way/9', ring: ringOf(way) }).buildings.length, 0); assert.ok(ring.length);
});

test('no featured park has houses standing on it', () => {
  const dir = new URL('../data/places/', import.meta.url), bad = []; let n = 0;
  for (const f of readdirSync(dir).filter((q) => q.endsWith('.json'))) {
    const d = unpackPlace(JSON.parse(readFileSync(new URL(f, dir)))), lv = assembleLevel({ id: d.park ? `${d.park.type}/${d.park.id}` : null, name: f, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: 260 });
    const xs = lv.poly.map((p) => p.x), zs = lv.poly.map((p) => p.z), on = lv.buildings.filter((b) => !(b.h0 > 0)); let all = 0, under = 0; n++;
    for (let x = Math.min(...xs) + 1; x < Math.max(...xs); x += 2) for (let z = Math.min(...zs) + 1; z < Math.max(...zs); z += 2) if (pointInPoly(x, z, lv.poly)) { all++; if (on.some((b) => pointInPoly(x, z, b.pts))) under++; } if (under / all > 0.1) bad.push(`${f} ${(100 * under / all).toFixed(0)}%`);
  }
  assert.ok(n >= 50); assert.deepEqual(bad, []);
});
