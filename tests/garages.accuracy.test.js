// Garages at the ends of the driveways of the daily towns (townways.js garages), and the one wall a garage has its door in (facade.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { townPlan, buildNew } from '../src/newtown.js';
import { GARAGE, toWay } from '../src/townways.js';
import { SIDEWALK_W } from '../src/streets.js';
import { planWalls, buildingLook, streetSide, ROW, FLAG } from '../src/facade.js';

const TOWNS = [3, 22, 24, 28, 31, 40].map((n) => { const p = townPlan(n), boxOf = (b) => { const x = b.pts.map((q) => q.x), z = b.pts.map((q) => q.z); return [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)]; }; return { n, p, all: p.buildings.map((b) => ({ b, box: boxOf(b) })) }; });
const isG = (q) => q.b.tags.building === 'garage';

test('about a third to a half of the drives end at one, as wide as a car needs, and it is the color of the house beside it', () => {
  for (const { n, p, all } of TOWNS) {
    const G = all.filter(isG); assert.ok(G.length > 20 && G.length < p.homes.length * 0.7, `${n}: ${G.length} of ${p.homes.length}`); assert.ok(p.buildings.slice(-G.length).every((b) => b.tags.building === 'garage'), 'after the houses, which keep their numbers');
    for (const { b, box: [x0, x1, z0, z1] } of G) {
      const w = [x1 - x0, z1 - z0].sort((a, c) => a - c); assert.ok(w[0] > GARAGE.least - 1e-6 && w[0] < GARAGE.w + 1e-6 && Math.abs(w[1] - GARAGE.d) < 1e-6);
      const home = p.homes.filter(({ pts: [a] }) => a.x > x0 - 0.01 && a.x < x1 + 0.01 && a.z > z0 - 0.01 && a.z < z1 + 0.01); assert.equal(home.length, 1, `${n}: one drive ends at it`);
      const [a] = home[0].pts, by = all.filter((q) => !isG(q) && q.b.tags.building === 'house' && Math.hypot(Math.max(q.box[0] - a.x, 0, a.x - q.box[1]), Math.max(q.box[2] - a.z, 0, a.z - q.box[3])) < 4); assert.ok(by.some((q) => q.b.tags['building:colour'] === b.tags['building:colour']), `${n}: a color of its own`); assert.equal(b.h, b.tags['roof:shape'] === 'gabled' ? GARAGE.gable : GARAGE.h);
    }
  }
});

test('clear of every house, street, walk, drive, ditch and tree', () => {
  for (const { n, p, all } of TOWNS) for (const g of all.filter(isG)) {
    const [x0, x1, z0, z1] = g.box; for (const q of all) if (q !== g) assert.ok(q.box[0] > x1 + 0.25 || q.box[1] < x0 - 0.25 || q.box[2] > z1 + 0.25 || q.box[3] < z0 - 0.25, `${n}: into a ${q.b.tags.building}`);
    for (const x of [x0, x1]) for (const z of [z0, z1]) { assert.ok(p.toRoad(x, z) > SIDEWALK_W + 0.9, `${n}: ${p.toRoad(x, z)} m from a street`); assert.ok(p.toDitch(x, z) > 2.3); for (const w of p.drives) assert.ok(toWay(w, x, z) > w.hw + 0.5); }
    for (const t of p.trees) assert.ok(t.x < x0 - 1.5 || t.x > x1 + 1.5 || t.z < z0 - 1.5 || t.z > z1 + 1.5, `${n}: a tree through its roof`);
  }
});

test('one door, in the wall the drive comes to; the other three are plain', () => {
  let seen = 0; for (const { n, p, all } of TOWNS) {
    const street = streetSide(p.roads.map((r) => ({ hw: r.width / 2, pts: r.pts })));
    all.forEach((g, id) => { if (!isG(g)) return; const b = { id, pts: g.b.pts, h: g.b.h, kind: 'garage', face: p.sheltered.find((q) => q.box[0] === g.box[0] && q.box[2] === g.box[2]).face }, look = buildingLook(b, 'dry'); assert.equal(look.kind, 'garage'); const plan = planWalls(b, look, { street }), open = plan.quads.filter((q) => !(q.flags & FLAG.blank)); assert.equal(plan.quads.length, 4); assert.equal(open.length, 1, `${n}: ${open.length} doors`); assert.equal(open[0].row, ROW.garage);
      const { pts: [a, e] } = p.homes.find(({ pts: [q] }) => q.x > g.box[0] - 0.01 && q.x < g.box[1] + 0.01 && q.z > g.box[2] - 0.01 && q.z < g.box[3] + 0.01), l = Math.hypot(e.x - a.x, e.z - a.z); if ((open[0].nx * (e.x - a.x) + open[0].nz * (e.z - a.z)) / l > 0.99) seen++; else assert.fail(`${n}: its door looks away from its drive`); });
  }
  assert.ok(seen > 150, `${seen}`);
});

test('a garage on a real map: its door is in the narrow wall toward the nearest street, also one that stands well back, and off every street it is as it was', () => {
  const roads = [{ hw: 4, pts: [{ x: -50, z: 0 }, { x: 50, z: 0 }] }], street = streetSide(roads), G = (z, w = 3.6, d = 6) => ({ id: 5, h: 2.8, kind: 'garage', pts: [{ x: 0, z }, { x: w, z }, { x: w, z: z + d }, { x: 0, z: z + d }] }), open = (b) => planWalls(b, buildingLook(b, 'mixed'), { street }).quads.filter((q) => !(q.flags & FLAG.blank));
  for (const z of [8, 16, 24]) { const q = open(G(z)); assert.equal(q.length, 1); assert.ok(q[0].nz < -0.99, `${z} m back`); } const q = open(G(-20)); assert.ok(q.length === 1 && q[0].nz > 0.99); assert.equal(open(G(60)).length, 4);
});

test('the town that is built knows where each garage looks', () => {
  const L = buildNew(24)(), G = L.buildings.filter((b) => b.kind === 'garage'); assert.ok(G.length > 20); assert.ok(G.every((b) => b.face));
});
