// The front of a house is the side toward its street, also behind a front yard (Dec 28 2026): the door went in the longest wall, whichever way
// that looked, so two of three houses of a Los Angeles street had it at the side. And garden paths lie on the ground as it is drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planWalls, buildingLook, streetSide, neighbours, FLAG, SET_BACK } from '../src/facade.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { parkPlace } from '../src/geodata.js';
import { climateOf } from '../src/region.js';
import { drawnLand } from '../src/surface.js';
import { dressTiles } from '../src/dressview.js';

const road = (z, tags = { highway: 'residential' }) => ({ pts: [{ x: -200, z }, { x: 200, z }], hw: 4, tags });
const house = (x, z, w, d, id = 7) => ({ id, h: 6, pts: [{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }] });
const doorOf = (plan) => plan.quads.find((q) => q.door !== 255 && !(q.flags & FLAG.back));
const HOUSE = { style: 'house', kind: 'house', col: { r: 1, g: 1, b: 1 }, row: 0 };

test('a deep house has its door in the narrow side toward the street, however far back it stands', () => {
  const street = streetSide([road(0)]);
  for (const back of [6, 12, 20, 35, 50]) for (const side of [1, -1]) {
    const b = house(3, side * (4 + back + 9), 8, 18), q = doorOf(planWalls(b, HOUSE, { street }));
    assert.ok(q && q.nz * side < -0.99, `${back} m back on side ${side}: the door looks at the street`);
  }
  // nowhere near a street it is where it can be: in the longest wall, as before
  const q = doorOf(planWalls(house(0, SET_BACK + 40, 8, 18), HOUSE, { street })); assert.ok(q && Math.abs(q.nx) > 0.99);
});

test('of two streets the nearer one counts, and a wall a neighbor stands against is never the front', () => {
  const street = streetSide([road(0), road(80)]), b = house(0, 55, 8, 14); assert.ok(doorOf(planWalls(b, HOUSE, { street })).nz > 0.99, 'the street behind is nearer');
  const blank = (m, e) => e.nz > 0.9, q = doorOf(planWalls(b, HOUSE, { street, blank })); assert.ok(q && !(q.nz > 0.9));
  // a front too narrow for a door: another side has it, so there is no house without
  const thin = house(0, 25, 2.6, 12); assert.ok(doorOf(planWalls(thin, HOUSE, { street: streetSide([road(0)]) })));
});

test('the nearest street is found, and none farther off than a house looks', () => {
  const s = streetSide([road(0), { pts: [{ x: 70, z: -300 }, { x: 70, z: 300 }], hw: 5, tags: {} }]);
  assert.deepEqual(s.nearest({ x: 10, z: 30 }), { x: 10, z: 0, d: 26 }); const n = s.nearest({ x: 50, z: 40 }); assert.ok(n.x === 70 && n.d === 15); assert.equal(s.nearest({ x: -100, z: SET_BACK + 5 }), null);
  let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, roads = Array.from({ length: 60 }, () => ({ pts: [{ x: rnd() * 600 - 300, z: rnd() * 600 - 300 }, { x: rnd() * 600 - 300, z: rnd() * 600 - 300 }], hw: 3 + rnd() * 4, tags: {} })), t = streetSide(roads);
  for (let i = 0; i < 300; i++) { const x = rnd() * 600 - 300, z = rnd() * 600 - 300; let d = Infinity; for (const { pts: [a, b], hw } of roads) { const dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(a.x + dx * k - x, a.z + dz * k - z) - hw); } const q = t.nearest({ x, z }); if (d < SET_BACK) assert.ok(Math.abs(q.d - d) < 1e-9); else assert.equal(q, null); }
});

test('in real towns nine houses in ten that stand on their own turn their door to the street', () => {
  for (const [id, least] of [['stoner', 0.9], ['livi', 0.8], ['venice', 0.88], ['deanlane', 0.88]]) {
    const D = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), P = parkPlace(D.park, D.lat, D.lon), climate = climateOf(P.center.lat, P.center.lon);
    const lv = assembleLevel({ id: 'x', name: id, lat: P.center.lat, lon: P.center.lon, ring: P.ring, parkTags: {}, around: D.around, terrain: null, lidar: null, radius: 400 }), street = streetSide(lv.roads), against = neighbours(lv.buildings.filter((b) => !b.far)); let n = 0, right = 0;
    for (const b of lv.buildings) {
      if (b.far || b.h > 14) continue; const look = buildingLook(b, climate); if (look.shopfront || look.kind === 'garage' || look.style !== 'house') continue; const c = b.pts.reduce((s, p) => ({ x: s.x + p.x / b.pts.length, z: s.z + p.z / b.pts.length }), { x: 0, z: 0 }), to = street.nearest(c); if (!to || to.d > 40) continue;
      const q = doorOf(planWalls(b, look, { blank: against(b), street })); n++; if (q && q.nx * (to.x - c.x) + q.nz * (to.z - c.z) > 0.7 * Math.hypot(to.x - c.x, to.z - c.z)) right++;
    }
    assert.ok(n > 40 && right / n > least, `${id}: ${right} of ${n}`);
  }
});

test('the ground as it is drawn: exact at its points, straight between them, and a path lies on it from end to end', () => {
  const base = (x, z) => 0.004 * x * x + 0.8 * Math.sin(z / 9), T = 10, N = 20, land = drawnLand({ T, N, res: (i) => (i === 3 ? 0 : 5), base });
  for (const [x, z] of [[0, 0], [5, -15], [-45, 20], [195, 195]]) assert.ok(Math.abs(land(x, z) - base(x, z)) < 1e-9);
  assert.ok(Math.abs(land(2.5, 0) - (base(0, 0) + base(5, 0)) / 2) < 1e-9); assert.ok(Math.abs(land(4, 4) - (base(5, 5) * 0.6 + base(0, 5) * 0.2 + base(5, 0) * 0.2)) < 1e-9);
  assert.equal(land(33, 7), base(33, 7), 'a finely cut tile is the land itself'); assert.equal(land(500, 0), base(500, 0));
  const q = { t: 'path', x: 61, z: 44, yaw: 0.6, d: 9, k: 0.7 }, [{ T: P }] = dressTiles([q], base, 0, 1, land), [{ T: W }] = dressTiles([{ ...q, t: 'bench' }], base, 0, 1, land);
  let sunk = 0; for (let i = 0; i < P.pos.length; i += 3) { const [x, y, z] = P.pos.slice(i, i + 3); assert.ok(Math.abs(y - land(x, z) - 0.025) < 1e-6); if (base(x, z) + 0.025 < land(x, z)) sunk++; } assert.ok(sunk > 0, 'on the land itself part of it lay under the lawn');
  for (let i = 0; i < W.pos.length; i += 3) assert.ok(W.pos[i + 1] >= base(W.pos[i], W.pos[i + 2]) - 1e-6, 'what stands goes by the land');
});
