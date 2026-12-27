// Footpaths from the map tiles (src/paths.js): which ones, where, how they're drawn, and people using them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { footpaths, onceWalked, TWICE, pathKind, pathMesh, pathPieces, besidePaths, PATH_LIFT } from '../src/paths.js';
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
  assert.equal(pathKind({ class: 'minor' }), null); assert.equal(pathKind({ class: 'path', subclass: 'steps' }), null); assert.equal(pathKind({ class: 'path', subclass: 'platform' }), null);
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
  for (const p of all.flatMap((q) => q.pts)) { assert.ok(!(Math.abs(p.x) < 15 && Math.abs(p.z) < 15)); assert.ok(!(Math.abs(p.x + 60) < 8 && Math.abs(p.z) < 8)); assert.ok(Math.abs(p.x - 40) >= 4 + SIDEWALK_W + 0.4, `on the street at ${p.x}`); assert.ok(!(p.z > 50 && p.x < 0)); assert.ok(Math.hypot(p.x, p.z) <= 100); }
  assert.equal(all.length, 6, 'cut in pieces round each'); assert.equal(all.filter((q) => q.bike).length, 2);
  // the same line twice is drawn once; the wrong kinds not at all
  assert.equal(footpaths(tiles(line([[-60, 20], [60, 20]], { subclass: 'footway' }), line([[60, 20], [-60, 20]], { subclass: 'cycleway' }), line([[-60, 30], [60, 30]], { subclass: 'steps' })), frame, { R: 190 }).length, 1);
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
