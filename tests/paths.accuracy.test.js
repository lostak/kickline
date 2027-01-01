// Footpaths from the map tiles (src/paths.js): which ones, where, how they're drawn, and people using them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { footpaths, TREAD, onceWalked, TWICE, REACH, pathKind, pathMesh, pathPieces, besidePaths, PATH_LIFT } from '../src/paths.js';
import { footNet, People } from '../src/people.js';
import { SIDEWALK_W } from '../src/streets.js';
import { makeFrame } from '../src/geo.js';

const near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} vs ${b}`);
// a real z14 tile around a spot, with lines given in metres from it
const LAT = 47.61, LON = -122.35, Z = 14, frame = makeFrame(LAT, LON);
const px = (lon) => ((lon + 180) / 360) * 2 ** Z, py = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** Z; };
const X = Math.floor(px(LON)), Y = Math.floor(py(LAT));
const line = (pts, props) => ({ type: 2, props: { class: 'path', ...props }, rings: [pts.map(([x, z]) => { const g = frame.toGeo(x, z); return [(px(g.lon) - X) * 4096, (py(g.lat) - Y) * 4096]; })] });
const tiles = (...features) => [{ x: X, y: Y, z: Z, layers: { transportation: { extent: 4096, features } } }];

test('what counts as a path, and what it is made of', () => {
  assert.equal(pathKind({ class: 'minor' }), null); assert.equal(pathKind({ class: 'path', subclass: 'steps' }).stair, true); assert.equal(pathKind({ class: 'path', subclass: 'steps', brunnel: 'bridge' }), null); assert.equal(pathKind({ class: 'path', subclass: 'platform' }), null);
  assert.equal(pathKind({ class: 'path', subclass: 'footway', brunnel: 'bridge' }), null, 'bridges are bridges.js'); assert.equal(pathKind({ class: 'path', subclass: 'footway', brunnel: 'tunnel' }), null);
  assert.deepEqual(pathKind({ class: 'path', subclass: 'footway' }), { hw: 1.1, soft: false, bike: false }); assert.equal(pathKind({ class: 'path', subclass: 'path' }).soft, true); assert.equal(pathKind({ class: 'path', subclass: 'path', surface: 'paved' }).soft, false);
  assert.equal(pathKind({ class: 'path', subclass: 'footway', surface: 'unpaved' }).soft, true); assert.ok(pathKind({ class: 'path', subclass: 'cycleway' }).bike && pathKind({ class: 'path', subclass: 'pedestrian' }).hw === 2);
});

test('on the ground where the map has them; not in the park, buildings, water or where a street already is', () => {
  const [w] = footpaths(tiles(line([[-60, 20], [60, 20]], { subclass: 'footway' })), frame, { R: 190 });
  for (const p of w.pts) near(p.z, 20, 0.05); near(w.pts[0].x, -60, 0.05); near(w.pts.at(-1).x, 60, 0.05); for (let i = 1; i < w.pts.length; i++) assert.ok(w.pts[i].x > w.pts[i - 1].x && w.pts[i].x - w.pts[i - 1].x <= 2.01);
  const box = (x, z, r) => [{ x: x - r, z: z - r }, { x: x + r, z: z - r }, { x: x + r, z: z + r }, { x: x - r, z: z + r }], road = { hw: 4, pts: [{ x: 40, z: -100 }, { x: 40, z: 100 }] };
  const T = tiles(line([[-90, 0], [90, 0]], { subclass: 'footway' }), line([[46, -80], [46, -30]], { subclass: 'footway' }), line([[-90, 60], [90, 60]], { subclass: 'cycleway' }));
  const all = footpaths(T, frame, { R: 100, poly: box(0, 0, 15), buildings: [{ pts: box(-60, 0, 8) }], roads: [road], depth: (x, z) => (z > 50 && x < 0 ? 1 : -5) });
  for (const p of all.flatMap((q) => q.pts)) { assert.ok(!(Math.abs(p.x) < 15 && Math.abs(p.z) < 15)); assert.ok(!(Math.abs(p.x + 60) < 8 && Math.abs(p.z) < 8)); assert.ok(Math.abs(p.x - 40) >= 4 + SIDEWALK_W - REACH.under - 1e-6, `on the street at ${p.x}`); assert.ok(!(p.z > 50 && p.x < 0)); assert.ok(Math.hypot(p.x, p.z) <= 100); }
  assert.equal(all.length, 6, 'cut in pieces round each'); assert.equal(all.filter((q) => q.bike).length, 2);
  // the same line twice is drawn once; the wrong kinds not at all
  assert.equal(footpaths(tiles(line([[-60, 20], [60, 20]], { subclass: 'footway' }), line([[60, 20], [-60, 20]], { subclass: 'cycleway' }), line([[-60, 30], [60, 30]], { subclass: 'platform' })), frame, { R: 190 }).length, 1);
});

test('drawn flat on the ground at their real width, facing up', () => {
  const y = (x, z) => 0.1 * x + 0.05 * z, m = pathMesh([{ pts: [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 20, z: 10 }], hw: 1.5, soft: false, bike: false }], y);
  for (let i = 0; i < m.pos.length; i += 3) near(m.pos[i + 1] - y(m.pos[i], m.pos[i + 2]), PATH_LIFT, 0.01);
  near(Math.abs(m.pos[2] - m.pos[8]), 3, 1e-9, 'width'); assert.equal(m.idx.length, 2 * 2 * 2 * 3); assert.equal(m.col.length, m.pos.length);
  for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = m.idx.slice(i, i + 3).map((k) => m.pos.slice(k * 3, k * 3 + 3)); assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0, 'seen from above'); }
});

test('people walk them, turn off where they meet, and keep to the paving', () => {
  const T = footpaths(tiles(line([[-80, 30], [0, 30], [80, 30]], { subclass: 'pedestrian' }), line([[0, 30], [0, 110]], { subclass: 'footway' })), frame, { R: 150 });
  const pieces = pathPieces(T); assert.equal(pieces.length, 3, 'three arms meet'); const net = footNet([], { R: 150, trails: T }); assert.equal(net.paths.length, 3); near(net.length, 240, 1);
  const P = new People(net, { count: 8, seed: 4 }), on = new Map(); assert.ok(P.folk.length >= 6);
  for (let i = 0; i < 60 * 120; i++) { P.step(1 / 60, {}); for (const w of P.folk) { const d = Math.min(Math.abs(w.x) <= 81 ? Math.abs(w.z - 30) : 99, w.z >= 29 && w.z <= 111 ? Math.abs(w.x) : 99); assert.ok(d < 2, `${d.toFixed(1)} m off the path`); if (!on.has(w.id)) on.set(w.id, new Set()); on.get(w.id).add(net.paths.indexOf(w.path)); } }
  assert.ok([...on.values()].filter((s) => s.size > 1).length >= 3, 'some turned off');
});

test('a tree on the paving steps to the edge on its own side; the others stay', () => {
  const w = { pts: [{ x: 0, z: 0 }, { x: 30, z: 0 }], hw: 1.1 }, f = besidePaths([w]);
  assert.equal(f(10, 3), null); assert.equal(f(10, -1.6), null); const a = f(10, 0.4), b = f(10, -0.4); near(a.z, 1.55, 1e-9); near(b.z, -1.55, 1e-9); near(a.x, 10, 1e-9); near(Math.abs(f(20, 0).z), 1.55, 1e-9, 'dead centre');
  const X = besidePaths([w, { pts: [{ x: 15, z: -20 }, { x: 15, z: 20 }], hw: 2 }]), p = X(15.5, 0.5); assert.ok(Math.abs(p.z) >= 1.549 && Math.abs(p.x - 15) >= 2.449, JSON.stringify(p)); assert.equal(besidePaths([])(1, 1), null);
});

test('a mapped sidewalk beside our own goes, one way of walking to a side; in town, further off, across, or of dirt it stays', () => {
  const road = { pts: [{ x: -100, z: 0 }, { x: 100, z: 0 }], hw: 4, walk: { left: true, right: true } }, edge = road.hw + SIDEWALK_W, run = (z0, z1 = z0) => [...Array(61)].map((_, i) => ({ x: i * 2 - 60, z: z0 + (z1 - z0) * i / 60 })), W = (pts, o = {}) => ({ pts, hw: 1.1, soft: false, bike: false, ...o });
  for (const s of [-1, 1]) for (const off of [1.2, 2.5, 5.5]) assert.deepEqual(onceWalked([W(run(s * (edge + off)))], [road]), [], `${off} m behind it`);
  const keep = [W(run(edge + 1.1 + TWICE.far + 0.3)), W(run(edge + 2), { soft: true }), W(run(edge + 2), { bike: true }), W([...Array(20)].map((_, i) => ({ x: 5, z: edge + 0.5 + i * 2 })))];
  assert.deepEqual(onceWalked(keep, [road]), keep);
  assert.equal(onceWalked([W(run(edge + 2)), W(run(-edge - 2))], [{ ...road, walk: { left: false, right: true } }]).length, 1, 'where we lay none, the mapped one stays');
  assert.equal(onceWalked([W(run(edge + 2)), W(run(-edge - 2))], [road], [{ pts: [{ x: -90, z: 12 }, { x: 90, z: 12 }, { x: 90, z: 30 }, { x: -90, z: 30 }] }]).length, 1, 'before a row of houses it is all one paving');
  // it turns off into a park: only the part along the street goes
  const bend = W([...run(edge + 2).slice(0, 31), ...[...Array(20)].map((_, i) => ({ x: 0.5, z: edge + 4 + i * 2 }))]), [left] = onceWalked([bend], [road]); assert.ok(left.pts.length >= 16 && left.pts.every((p) => p.x >= -2.1));
});

test("a bike path has its country's color: red in Holland and Berlin, asphalt elsewhere; a footpath keeps its own", () => {
  const P = (bike) => [{ pts: [{ x: 0, z: 0 }, { x: 10, z: 0 }], hw: 1.4, soft: false, bike }], first = (m) => m.col.slice(0, 3), y = () => 0;
  for (const k of ['tegels', 'berlin']) { const [r, g, b] = first(pathMesh(P(true), y, k)); assert.ok(r > 1.6 * g && g >= b, k); assert.deepEqual(first(pathMesh(P(false), y, k)), first(pathMesh(P(false), y))); }
  for (const k of [null, 'panot', 'copen']) { const [r, g, b] = first(pathMesh(P(true), y, k)); assert.ok(Math.abs(r - g) < 0.02 && Math.abs(g - b) < 0.02, `${k}`); }
});

// Riverslide, Jan 1 2027: every path stopped in the grass two or three metres before the sidewalk, and where a mapped sidewalk was left out the paths that came to it ended at nothing
test('a path goes on to the sidewalk, to the curb where there is none, and never along or across the street', () => {
  const road = (walk) => ({ hw: 4, walk, pts: [{ x: 40, z: -100 }, { x: 40, z: 100 }] }), T = tiles(line([[-20, 0], [90, 0]], { subclass: 'footway' }), line([[20, 31], [90, 71]], { subclass: 'footway' })), edge = 4 + SIDEWALK_W;
  for (const [walk, l, r] of [[undefined, edge, edge], [{ left: true, right: true }, edge, edge], [{ left: false, right: true }, edge, 4], [{ left: true, right: false }, 4, edge]]) {
    const all = footpaths(T, frame, { R: 150, roads: [road(walk)] }); assert.equal(all.length, 4);
    for (const w of all) { const e = w.pts.reduce((m, p) => (Math.abs(p.x - 40) < Math.abs(m.x - 40) ? p : m)), side = e.x < 40 ? l : r; near(Math.abs(e.x - 40), side - REACH.under, 0.11, `${JSON.stringify(walk)} ${e.x}`); assert.ok(e === w.pts[0] || e === w.pts.at(-1)); }
  }
  // beside the curb and nearly along it: no end is pulled over to the street
  const beside = footpaths(tiles(line([[47.5, -80], [45.5, 80]], { subclass: 'footway' })), frame, { R: 150, roads: [road({ left: false, right: false })] }); assert.ok(beside.flatMap((w) => w.pts).every((p) => p.x > 45.4));
  // a wall at the sidewalk: it stops before it
  const wall = footpaths(tiles(line([[-20, 0], [90, 0]], { subclass: 'footway' })), frame, { R: 150, roads: [road()], buildings: [{ pts: [{ x: 31.5, z: -5 }, { x: 33.2, z: -5 }, { x: 33.2, z: 5 }, { x: 31.5, z: 5 }] }] }); assert.ok(wall.flatMap((w) => w.pts).every((p) => p.x < 31.6 || p.x > 40));
});
test('where a mapped sidewalk was left out for ours, what met it meets ours instead', () => {
  const road = { pts: [{ x: -100, z: 0 }, { x: 100, z: 0 }], hw: 4, walk: { left: true, right: true } }, edge = road.hw + SIDEWALK_W, z = edge + 3, W = (pts) => ({ pts, hw: 1.1, soft: false, bike: false }), N = (n, f) => [...Array(n)].map((_, i) => f(i));
  const along = W(N(61, (i) => ({ x: i * 2 - 60, z }))), up = W(N(20, (i) => ({ x: 10, z: z + i * 2 }))), other = W(N(20, (i) => ({ x: 10 + i, z: z + i * 2 }))), out = onceWalked([along, up, other], [road]);
  assert.equal(out.length, 2); const ends = out.map((w) => w.pts[0]).filter((p) => p.z < edge); assert.equal(ends.length, 1, 'two paths from one spot: one way over'); near(ends[0].z, edge - REACH.under, 1e-9); near(ends[0].x, 10, 1e-9);
  // the one that turns off into the park comes from the sidewalk too, and one far from any street is as it was
  const turn = W([...N(31, (i) => ({ x: i * 2 - 60, z })), ...N(20, (i) => ({ x: 0, z: z + 2 + i * 2 }))]), [left] = onceWalked([turn], [road]); near(left.pts[0].z, edge - REACH.under, 1e-9); assert.ok(left.pts.every((p) => p.x >= -2.1));
  const far = W(N(20, (i) => ({ x: i, z: 60 }))); assert.deepEqual(onceWalked([far, along], [road]), [W(N(20, (i) => ({ x: i, z: 60 })))]);
});
test('a park path that only brushes the street stays whole; a sidewalk the map has in short pieces still goes', () => {
  const road = { pts: [{ x: -100, z: 0 }, { x: 100, z: 0 }], hw: 4, walk: { left: true, right: true } }, edge = road.hw + SIDEWALK_W, W = (pts) => ({ pts, hw: 1.1, soft: false, bike: false }), N = (n, f) => [...Array(n)].map((_, i) => f(i));
  const arc = W(N(41, (i) => ({ x: i * 2 - 40, z: edge + 2.5 + ((i - 20) / 4) ** 2 * 1.2 }))); assert.deepEqual(onceWalked([arc], [road]), [arc]);
  const bits = N(8, (b) => W(N(6, (i) => ({ x: b * 10 - 40 + i * 2, z: edge + 2 })))); assert.deepEqual(onceWalked(bits, [road]), []); assert.equal(onceWalked(bits.slice(0, 2), [road]).length, 2, 'twenty metres of it, and no more: a path');
});

test('a flight of steps joins the paths at its ends, with a line for each tread; not where the stairs are built already, and a path runs on under a house that stands over it', () => {
  const T = tiles(line([[-60, 20], [0, 20]], { subclass: 'footway' }), line([[0, 20], [4, 20]], { subclass: 'steps' }), line([[4, 20], [60, 20]], { subclass: 'footway' })), all = footpaths(T, frame, { R: 190 }), s = all.find((w) => w.stair);
  assert.equal(all.length, 3, 'a short flight counts too'); const xs = s.pts.map((p) => p.x); near(Math.min(...xs), 0, 0.3); near(Math.max(...xs), 4, 0.3);
  const plain = pathMesh(all.map((w) => ({ ...w, stair: false })), () => 1), m = pathMesh(all, () => 1), len = Math.max(...xs) - Math.min(...xs); assert.equal((m.pos.length - plain.pos.length) / 12, Math.ceil(len / TREAD.deep - 1e-6) - 1, 'treads');
  for (let i = plain.idx.length; i < m.idx.length; i += 3) { const [a, b, c] = m.idx.slice(i, i + 3).map((k) => m.pos.slice(k * 3, k * 3 + 3)); assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0, 'facing up'); near(a[1], 1 + PATH_LIFT + 0.014, 1e-9); }
  assert.equal(footpaths(T, frame, { R: 190, stairs: [[{ x: 0, z: 20 }, { x: 4, z: 20 }]] }).filter((w) => w.stair).length, 0);
  const box = [{ x: -40, z: 10 }, { x: -30, z: 10 }, { x: -30, z: 30 }, { x: -40, z: 30 }]; assert.equal(footpaths(T, frame, { R: 190, buildings: [{ pts: box, h0: 3.5 }] }).length, 3); assert.equal(footpaths(T, frame, { R: 190, buildings: [{ pts: box }] }).length, 4);
});
