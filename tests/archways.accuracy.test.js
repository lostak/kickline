// Where streets go through buildings (archways.js): the way is free, the walls beside it are solid, the storeys over it are still there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARCH, goesThrough, wayThrough, cutThrough, cutArchways, raisedCeiling, restRaised, lampsOfArches } from '../src/archways.js';
import { buildingLook, planWalls, cutBelow, FLAG, neighbours } from '../src/facade.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';

const box = (x0, x1, z0, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const b = p[(i + 1) % p.length]; a += p[i].x * b.z - b.x * p[i].z; } return Math.abs(a) / 2; };
const place = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))); return { d, L: assembleLevel({ id: 'way/1', name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: {}, around: d.around, terrain: null, lidar: null, radius: d.radius }) }; };

test('which ways go through', () => {
  assert.ok(goesThrough({ highway: 'residential', tunnel: 'building_passage' }) && goesThrough({ highway: 'footway', covered: 'yes' }));
  assert.ok(!goesThrough({ highway: 'residential' }) && !goesThrough({ highway: 'steps', covered: 'yes' }) && !goesThrough({ highway: 'footway', tunnel: 'building_passage', layer: '-1' }) && !goesThrough({ highway: 'corridor', covered: 'yes' }));
  const ring = box(-10, 10, 0, 12); assert.equal(wayThrough(ring, [{ x: 0, z: 0 }, { x: 0, z: 12 }]).length, 1, 'the map ends it right at the wall'); assert.equal(wayThrough(ring, [{ x: 15, z: 0 }, { x: 15, z: 12 }]).length, 0);
  assert.equal(wayThrough(ring, [{ x: -8, z: -1 }, { x: 0, z: 9 }, { x: 8, z: -1 }]).length, 0, 'too bent to build round');
});

test('a building is cut in three, and nothing of it is lost', () => {
  const ring = box(-10, 10, 0, 12), B = [{ pts: ring, h: 15, id: 7, kind: 'apartments' }]; assert.equal(cutArchways(B, [{ pts: [{ x: 1, z: 0 }, { x: 1, z: 12 }], half: 4 }]), 1); assert.equal(B.length, 3);
  assert.ok(Math.abs(B.reduce((s, b) => s + area(b.pts), 0) - area(ring)) < 1e-6); const over = B.filter((b) => b.h0); assert.equal(over.length, 1); assert.ok(Math.abs(area(over[0].pts) - 8 * 12) < 1e-6); assert.equal(over[0].h0, ARCH.high); assert.ok(B.every((b) => b.h === 15 && b.id === 7 && b.kind === 'apartments'));
  // a sliver at the side is no wall; a low building has no room for a way through it; a yard's other wing is left alone
  const S = [{ pts: ring, h: 15, id: 7 }]; cutArchways(S, [{ pts: [{ x: 6, z: 0 }, { x: 6, z: 12 }], half: 3.8 }]); assert.equal(S.length, 2);
  assert.equal(cutArchways([{ pts: ring, h: 5, id: 7 }], [{ pts: [{ x: 1, z: 0 }, { x: 1, z: 12 }], half: 4 }]), 0);
  const U = [{ x: 0, z: 0 }, { x: 30, z: 0 }, { x: 30, z: 30 }, { x: 0, z: 30 }, { x: 0, z: 20 }, { x: 20, z: 20 }, { x: 20, z: 10 }, { x: 0, z: 10 }]; assert.equal(cutThrough(U, { a: { x: 5, z: 0 }, b: { x: 5, z: 10 } }, 2), null);
});

test('on a slope the roofs of the pieces stay level and there is room to pass at the upper end', () => {
  const g = (x, z) => z * 0.08, B = [{ pts: box(-10, 10, 0, 12), h: 15, id: 7 }]; cutArchways(B, [{ pts: [{ x: 1, z: 0 }, { x: 1, z: 12 }], half: 4 }], g);
  const low = (b) => Math.min(...b.pts.map((p) => g(p.x, p.z))); for (const b of B) assert.ok(Math.abs(low(b) + b.h - 15) < 1e-6); const o = B.find((b) => b.h0); assert.ok(Math.abs(low(o) + o.h0 - g(0, 12) - ARCH.high) < 0.05);
  const c = raisedCeiling(B, g); assert.ok(Math.abs(c(1, 6, 0) - low(o) - o.h0) < 1e-9); assert.equal(c(-8, 6, 0), Infinity); assert.equal(c(1, 6, 12), Infinity); assert.equal(raisedCeiling([], g, null), null);
  const L = lampsOfArches(B); assert.ok(L.length >= 1 && L.every((l) => Math.abs(l.x - 1) < 0.1 && l.z > 0 && l.z < 12));
});

test('its walls begin at the ceiling, no window is cut in half and no door hangs in the air', () => {
  const B = [{ pts: box(-10, 10, 0, 12), h: 15, id: 7, kind: 'apartments' }]; cutArchways(B, [{ pts: [{ x: 1, z: 0 }, { x: 1, z: 12 }], half: 4 }]); const b = B.find((q) => q.h0), look = buildingLook(b, 'mixed'), all = planWalls(b, look, { ground: 0, roof: 15, para: 0.7, blank: neighbours(B)(b), street: () => false }), quads = cutBelow(all.quads.map((q) => ({ ...q })), b.h0);
  assert.ok(quads.length); for (const q of quads) { assert.ok(q.y0 >= b.h0 - 1e-6 && q.y1 > q.y0); assert.ok(!(q.flags & (FLAG.door | FLAG.ground | FLAG.back))); if (!(q.flags & FLAG.blank)) assert.ok(Math.abs(q.v0 - Math.round(q.v0)) < 0.03, `${q.v0}`); }
  const side = quads.filter((q) => Math.abs(q.nx) > 0.9); assert.ok(side.every((q) => q.flags & FLAG.blank), 'no windows between the pieces');
});

test('what begins in the air rests on something', () => {
  const at = (h0, x) => ({ pts: box(x, x + 20, 0, 4), h: h0 + 4, h0, id: 1 }), tower = (x) => ({ pts: box(x, x + 6, -4, 8), h: 30, id: 2 });
  const bridge = [at(20, 0), tower(-6), tower(20)]; restRaised(bridge); assert.equal(bridge[0].h0, 20, 'between two buildings'); const lone = [at(20, 0), tower(60)]; restRaised(lone); assert.ok(!lone[0].h0, 'on nothing: it stands on the ground');
  const over = [at(4, 0)]; restRaised(over, [{ pts: [{ x: 10, z: -10 }, { x: 10, z: 20 }] }]); assert.equal(over[0].h0, 4, 'a street goes under it');
});

test('in real places nobody drives through a wall where the map has an archway', () => {
  let n = 0; for (const id of ['lisbon', 'coleman', 'westblaak', 'bordeaux', 'malmo']) {
    const { d, L } = place(id), arches = L.buildings.filter((b) => b.arch); n += arches.length; const E = d.around.elements || d.around;
    for (const el of E.filter((q) => q.type === 'way' && q.tags && /^(residential|living_street)$/.test(q.tags.highway) && goesThrough(q.tags))) {
      const pts = ringOf(el).map((p) => L.frame.toLocal(p.lat, p.lon)); for (let i = 1; i < pts.length; i++) for (let k = 0; k <= 10; k++) { const x = pts[i - 1].x + ((pts[i].x - pts[i - 1].x) * k) / 10, z = pts[i - 1].z + ((pts[i].z - pts[i - 1].z) * k) / 10; if (Math.hypot(x, z) > 380) continue; const h = Math.min(...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([u, v]) => L.world.height(x + u, z + v))); if (el.id !== 255344100) assert.ok(h < 0.4, `${id} ${el.id}: ${h.toFixed(1)} at ${x.toFixed(0)},${z.toFixed(0)}`); }      // (that one: a building 4 m high. The way may run along a wall: free on one side)
    }
  }
  assert.ok(n >= 9, `${n}`);
});
