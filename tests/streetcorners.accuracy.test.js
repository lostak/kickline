// Sidewalks round the corners of the crossings (src/streetcorners.js): from slab to slab without a gap, the curb line
// smooth, on no road and in no house, and the gutter goes on into the arc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { streetCorners, CORNER } from '../src/streetcorners.js';
import { inCurb, SIDEWALK_W } from '../src/streets.js';
import { createCity } from '../src/citystreets.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';

const load = (id) => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url))));
  return assembleLevel({ id: `way/${d.park ? d.park.id : 0}`, name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius || undefined });
};
const city = createCity(), PLACES = [['city', { ...city.town }], ['ballard', load('ballard')], ['macba', load('macba')], ['coleman', load('coleman')]];
const toRoad = (r, p) => { let d = Infinity; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, t = Math.min(l, Math.max(0, (p.x - a.x) * dx + (p.z - a.z) * dz)); d = Math.min(d, Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t)); } return d - r.hw; };
const inside = (P, p) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a.z > p.z !== b.z > p.z && p.x < (b.x - a.x) * (p.z - a.z) / (b.z - a.z) + a.x) c = !c; } return c; };

test('a made-up crossing: four corners, each a quarter circle from curb to curb', () => {
  const g = (a) => ({ left: a.map((q) => [...q]), right: a.map((q) => [...q]) }), spans = [[0, 42], [58, 100]], roads = [{ hw: 4, pts: [{ x: -50, z: 0 }, { x: 50, z: 0 }], gutter: g(spans) }, { hw: 5, pts: [{ x: 0, z: -50 }, { x: 0, z: 50 }], gutter: g([[0, 43], [57, 100]]) }];
  const arm = (ri, dir, dx, dz) => ({ ri, dir, s: 50, total: 100, dx, dz }), js = [{ x: 0, z: 0, hw: 5, arms: [arm(0, 1, 1, 0), arm(0, -1, -1, 0), arm(1, 1, 0, 1), arm(1, -1, 0, -1)] }], { corners, gutters } = streetCorners(roads, js);
  assert.equal(corners.length, 4); for (const c of corners) {
    assert.ok(Math.abs(Math.abs(c.point.x) - 5) < 1e-9 && Math.abs(Math.abs(c.point.z) - 4) < 1e-9); const sx = Math.sign(c.point.x), sz = Math.sign(c.point.z), r = 3, M = [sx * (5 + r), sz * (4 + r)];
    // slabs end 8 m from the middle along x, 7 along z: the arc has all the 3 m it may take
    const e = [c.front[0], c.front.at(-1)].sort((a, b) => Math.abs(b.x) - Math.abs(a.x)); assert.ok(Math.abs(Math.abs(e[0].x) - 8) < 1e-9 && Math.abs(Math.abs(e[0].z) - 4) < 1e-9 && Math.abs(Math.abs(e[1].z) - 7) < 1e-9 && Math.abs(Math.abs(e[1].x) - 5) < 1e-9);
    for (const p of c.front) { assert.ok(Math.abs(Math.hypot(p.x - M[0], p.z - M[1]) - r) < 1e-9); assert.ok(Math.abs(p.nx + (M[0] - p.x) / r) < 1e-9 && Math.abs(p.nz + (M[1] - p.z) / r) < 1e-9, 'looks out into the street'); }
    assert.ok(Math.abs(c.front.at(-1).v - r * Math.PI / 2) < 0.02, `${c.front.at(-1).v} m round`);
  }
  // the gutters of the two streets go on to where the arcs begin: 8 m and 7 m from the middle, here where the slabs begin
  assert.deepEqual(gutters.get(0).left.map((q) => q.map((v) => +v.toFixed(6))), spans); assert.deepEqual(roads[0].gutter.left, spans, 'the road itself is left as it was');
  roads[0].gutter = g([[0, 40], [60, 100]]); const far = streetCorners(roads, js); assert.deepEqual(far.gutters.get(0).right.map((q) => q.map((v) => +v.toFixed(6))), [[0, 42], [58, 100]], 'slabs 2 m further back: the gutter bridges that');
});

test('two streets that meet at a narrow angle: the tip between them is paved, its curb rounded, off both streets', () => {
  for (const deg of [28, 35, 45]) {
    const a = deg * Math.PI / 180, all = 60, roads = [0, a].map((w) => ({ hw: 4, pts: [{ x: 0, z: 0 }, { x: Math.cos(w) * all, z: Math.sin(w) * all }] })), tip = 4 / Math.tan(a / 2), from = tip + 5; for (const r of roads) r.gutter = { left: [[from, all]], right: [[from, all]] };
    const js = [{ x: 0, z: 0, hw: 4, arms: [0, a].map((w, ri) => ({ ri, dir: 1, s: 0, total: all, dx: Math.cos(w), dz: Math.sin(w) })) }], { corners } = streetCorners(roads, js), c = corners.find((q) => q.point); assert.ok(c, `${deg}`);
    assert.ok(Math.abs(Math.hypot(c.point.x, c.point.z) - 4 / Math.sin(a / 2)) < 1e-6, 'where the two curbs would meet'); for (const p of c.front) for (const r of roads) assert.ok(toRoad(r, p) > -1e-6, `${deg}: ${toRoad(r, p)}`);
    const L = c.front.map((p, i) => (i ? Math.hypot(p.x - c.front[i - 1].x, p.z - c.front[i - 1].z) : 0)); assert.ok(Math.max(...L.slice(2, -2)) < 0.8, 'round, not a corner'); for (const p of c.back) for (const r of roads) assert.ok(toRoad(r, p) > SIDEWALK_W - 1e-6);
  }
});

for (const [id, L] of PLACES) test(`${id}: from slab to slab, off every road, out of every house`, () => {
  const { corners, gutters } = streetCorners(L.roads, L.junctions), slabs = L.streets.filter((q) => q.curb), ends = slabs.flatMap((q) => q.pts); if (id === 'city') assert.ok(corners.length > 60, `${corners.length}`);
  let gaps = 0; for (const c of corners) {
    assert.equal(c.front.length, c.back.length); for (const p of [...c.front, ...c.back]) assert.ok([p.x, p.z].every(Number.isFinite));
    for (let i = 1; i < c.front.length; i++) assert.ok(c.front[i].v >= c.front[i - 1].v);
    for (const p of [c.front[0], c.front.at(-1)]) if (Math.min(...ends.map((q) => Math.hypot(q.x - p.x, q.z - p.z))) > 0.35) gaps++;
    // the curb line keeps out of the streets that meet here, and so does the back of the sidewalk
    for (const p of c.front) for (const r of L.roads) if (r.gutter) { const d = toRoad(r, p); assert.ok(d > -0.26, `${id}: a curb ${(-d).toFixed(2)} m into the street at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); }
    for (const p of c.back) for (const b of L.buildings) if (!b.far && Math.abs(b.pts[0].x - p.x) < 60 && Math.abs(b.pts[0].z - p.z) < 60) assert.ok(!inside(b.pts, p) || id !== 'city', `${id}: in a house`);
    for (const b of c.back) assert.ok(c.front.some((f) => Math.hypot(f.x - b.x, f.z - b.z) < SIDEWALK_W * 1.8));
  }
  assert.equal(gaps, 0, `${gaps} of ${corners.length * 2} ends off their slab`);
  for (const [ri, g] of gutters) for (const k of ['left', 'right']) g[k].forEach(([a, b], i) => { const [a0, b0] = L.roads[ri].gutter[k][i]; assert.ok(a <= a0 && b >= b0 && a0 - a < CORNER.far + 12 && b - b0 < CORNER.far + 12); assert.ok(inCurb(g[k], (a + b) / 2) > 0); });
});

test('a street that bends on its way to the first slab still gets its corners, on the line its curb really has', () => {
  const g = (a) => ({ left: a.map((q) => [...q]), right: a.map((q) => [...q]) }), t = 0.3, c = Math.cos(t), s = Math.sin(t);      // the side street leaves square, and turns by 17 degrees after 2 m
  const roads = [{ hw: 4, pts: [{ x: -50, z: 0 }, { x: 50, z: 0 }], gutter: g([[0, 40], [60, 100]]) }, { hw: 3, pts: [{ x: 0, z: 0 }, { x: 0, z: 2 }, { x: 48 * s, z: 2 + 48 * c }], gutter: g([[11, 50]]) }];
  const js = [{ x: 0, z: 0, hw: 4, arms: [{ ri: 0, dir: 1, s: 50, total: 100, dx: 1, dz: 0 }, { ri: 0, dir: -1, s: 50, total: 100, dx: -1, dz: 0 }, { ri: 1, dir: 1, s: 0, total: 50, dx: 0, dz: 1 }] }], { corners } = streetCorners(roads, js), round = corners.filter((q) => q.point);
  assert.equal(round.length, 2); for (const q of round) {
    for (const p of q.front) assert.ok(toRoad(roads[0], p) > -0.26 && toRoad(roads[1], p) > -0.26, 'in the street');
    // one end on the curb of each street, and the last bit before it runs along that street
    const [a, b] = Math.abs(q.front[0].z - 4) < 1e-6 ? [q.front[0], q.front.at(-1)] : [q.front.at(-1), q.front[0]]; assert.ok(Math.abs(a.z - 4) < 1e-6 && Math.abs(toRoad(roads[1], b)) < 1e-6); assert.ok(Math.abs(b.nx * s + b.nz * c) < 1e-6, 'its curb looks square off the street as it runs there');
  }
});
test('Venice: hardly a corner between two sidewalks is left open', () => { const L = load('venice'), { corners } = streetCorners(L.roads, L.junctions); const round = corners.filter((q) => q.point).length; assert.ok(round >= 72, `${round} rounded`);
  // four gaps opposite a side street that were patched here: the sidewalk itself runs through there now (streets.js, jointsOf)
  for (const [x, z] of [[145, 134], [179, 369], [67, 409], [9, 411]]) assert.ok(corners.some((q) => q.front.some((p) => Math.hypot(p.x - x, p.z - z) < 4)) || L.streets.some((q) => /sidewalk|ramp|slope|flare/.test(q.kind) && q.h > 0.1 && q.pts.some((p, i) => { const b = q.pts[(i + 1) % q.pts.length], l = Math.hypot(b.x - p.x, b.z - p.z) || 1, t = Math.max(0, Math.min(1, ((x - p.x) * (b.x - p.x) + (z - p.z) * (b.z - p.z)) / (l * l))); return Math.hypot(p.x + (b.x - p.x) * t - x, p.z + (b.z - p.z) * t - z) < 1.2; })), `open at ${x}, ${z}`);
});
