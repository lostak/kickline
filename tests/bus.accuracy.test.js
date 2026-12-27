// City buses (src/bus.js, drive.js, dressing.js): the same ones for everybody, on streets wide enough and nowhere else,
// waiting at the stops the map knows, their front door at the pole, never through a car, and a shape that faces outward.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { busMaterials } from '../src/carview.js';
import { BUS, isBus, busShape, busLines, stopsFromTiles, madeUpStops, LIVERY } from '../src/bus.js';
import { roadNet, Traffic, carLook, at, hitCar, bumper } from '../src/drive.js';
import { dressStreets, streetNear, corners, KIT } from '../src/dressing.js';
import { LANE } from '../src/people.js';
import { StreetShare } from '../src/net/street.js';
import { createCity } from '../src/citystreets.js';
import { counts } from '../src/net/skate.js';
import { makeFrame } from '../src/geo.js';

const { town } = createCity(), POLES = town.dressing.filter((q) => q.t === 'busstop'), net = (left = false, roads = town.roads) => roadNet(roads, { R: 242, left, signals: town.traffic.signals, signs: town.traffic.signs });
const no = { 'parking:both': 'no' }, road = (id, pts, highway = 'secondary', hw = 5.5, tags = {}) => ({ id, hw, tags: { highway, ...no, ...tags }, walk: { left: true, right: true }, pts: pts.map(([x, z]) => ({ x, z })) });

test('which number is a bus is the same in every game, however it hears of it', () => {
  const ids = Array.from({ length: 40 }, (_, i) => i).filter(isBus); assert.deepEqual(ids, [5, 17, 29]);
  for (const seed of [1, 77, 4e9]) for (const i of ids) { const c = carLook(seed, i); assert.ok(c.bus && c.kind === 'bus' && c.len === BUS.len && c.wid === BUS.wid && c.h === BUS.h); assert.deepEqual(c, carLook(seed, i)); } assert.ok(!carLook(1, 4).bus);
  const cars = [4, 5].map((id) => ({ ...carLook(9, id), x: id * 20, z: 0, dx: 1, dz: 0, v: 3 })); let now = 5000; const A = new StreetShare({ id: 'a', clock: () => now }), B = new StreetShare({ id: 'b', clock: () => now });
  B.receive(JSON.parse(JSON.stringify(A.pack(cars, [], [9, 9], now, 0))), 'a'); B.lead(now, now); B.step(0.02, now); assert.deepEqual(B.cars.map((c) => [c.id, !!c.bus, c.len]), [[4, false, cars[0].len], [5, true, BUS.len]]);
});

test('ten minutes on the city\'s streets: on the big ones only, at every stop on the way, never through anybody', () => {
  let made = 0; for (const seed of [6, 11, 20]) {
    const T = new Traffic(net(), { count: 28, seed, stops: POLES }), near = streetNear(town.roads), B = T.cars.filter((c) => c.bus), open = new Map(); assert.equal(T.cars.length, 28); assert.equal(B.length, 2); let far = -9;
    for (let i = 0; i < 20 * 600; i++) {
      T.step(1 / 20, { t: i * 50 }); for (const b of B) {
        for (const q of b.segs) assert.ok(q.arc.bus, 'down a side street'); const e = near(b.x, b.z); far = Math.max(far, e.d - e.r.hw);
        if (b.dwell > 0 && !open.get(b)) { made++; const nose = [b.x + b.dx * b.len / 2, b.z + b.dz * b.len / 2], by = POLES.map((p) => { const x = p.x - nose[0], z = p.z - nose[1]; return [x * b.dx + z * b.dz, -x * b.dz + z * b.dx]; }).filter(([, r]) => r > 0 && r < 8).map(([l]) => l).sort((m, n) => Math.abs(m + 1) - Math.abs(n + 1)); assert.ok(by.length && by[0] > -2.6 && by[0] < 0.6, `its nose ${by[0]} m short of the pole on its right`); assert.ok(b.v < 0.3); open.set(b, i); }
        if (!(b.dwell > 0) && open.get(b)) { const s = (i - open.get(b)) / 20; assert.ok(s > 3.5 && s < 9, `${s} s with the doors open`); open.delete(b); }
        if (i % 10 === 0 && b.grow === 1) for (const o of T.cars) if (o !== b && o.grow === 1 && !(o.ghost > 0) && !(b.ghost > 0)) for (const k of [-0.5, 0, 0.5]) assert.ok(!hitCar([b], { x: o.x + o.dx * o.len * k, z: o.z + o.dz * o.len * k }, 0, () => 0, -0.15), `${o.kind} ${o.id} in bus ${b.id}`);
      }
    } assert.ok(far < -0.5, `its middle ${far.toFixed(2)} m from the curb`); assert.ok(T.cars.every((c) => !(c.stuck > 30)));
  } assert.ok(made > 60, `${made} stops`);
});

test('no bus where the streets are too narrow, or where it could not get out again', () => {
  const small = roadNet([road(1, [[-300, 0], [0, 0], [300, 0]], 'residential', 5.5), road(2, [[0, -300], [0, 0], [0, 300]], 'residential', 5.5)], { R: 290 }), T = new Traffic(small, { count: 18, seed: 3 }); assert.ok(T.cars.length >= 8 && !T.cars.some((c) => c.bus)); assert.ok(small.arcs.every((a) => !a.bus));
  const dead = roadNet([road(1, [[-300, 0], [0, 0]]), road(2, [[0, 0], [0, 300]], 'residential', 3.5), road(3, [[0, 0], [0, -300]], 'residential', 3.5)], { R: 290 }); busLines(dead, [], at); assert.ok(dead.arcs.filter((a) => a.way.id === 1 && a.to.edge).every((a) => a.bus)); assert.ok(dead.arcs.filter((a) => a.way.id === 1 && !a.to.edge).every((a) => !a.bus), 'into side streets only');
});

test('a stop belongs to the lane on its own side of the street, on either side of the world', () => {
  const R = [road(1, [[-330, 0], [330, 0]])]; for (const left of [false, true]) for (const z of [6, -6]) { const N = roadNet(R, { R: 290, left }); assert.equal(busLines(N, [{ x: 20, z }], at), 1); const a = N.arcs.find((q) => q.stops.length), p = at(a.lane, a.stops[0]); assert.ok(Math.abs(p.x - 20) < 2.5, String(p.x)); assert.ok(p.z * z > 0, 'the near lane'); }
  const N = roadNet(R, { R: 290 }); assert.equal(busLines(N, [{ x: 20, z: 6 }, { x: 28, z: 6 }, { x: 90, z: 6 }, { x: 0, z: 40 }], at), 2, 'one for two poles in a row, none for one far away');
});

test('the poles and shelters: at the curb, the sidewalk free to walk, and none where there is no sidewalk', () => {
  const R = [road(1, [[-280, 0], [280, 0]])], D = (o = {}) => dressStreets({ roads: R, stops: [{ x: 10, z: 8 }, { x: -60, z: -7 }, { x: 12, z: 9 }], ...o }), L = D(); assert.equal(L.filter((q) => q.t === 'busstop').length, 2); assert.equal(L.filter((q) => q.t === 'shelter').length, 2);
  for (const q of L) { const c = corners(q).map((p) => Math.abs(p.z) - 5.5); assert.ok(c.every((v) => v > 0.1 && Math.abs(v - LANE) > 0.5), `${q.t} in the way: ${c}`); } const p = L.find((q) => q.t === 'busstop' && q.z > 0); assert.ok(Math.abs(p.x - 10) < 0.01);
  // under the roof you look at the street
  const s = L.find((q) => q.t === 'shelter' && q.z > 0); assert.ok(Math.cos(s.yaw) < -0.99); assert.equal(D({ roads: [{ ...R[0], walk: { left: false, right: false } }] }).length, 0); assert.ok(KIT.shelter.h > 2);
  assert.ok(POLES.length >= 20, `${POLES.length} in the city`); const near = streetNear(town.roads); assert.ok(POLES.every((q) => { const e = near(q.x, q.z); return e.r.tags.highway === 'secondary' && e.d > e.r.hw; })); assert.ok(madeUpStops(town.roads).length >= POLES.length);
});

test('the map\'s own stops: buses only, each once, where they are', () => {
  const F = makeFrame ? makeFrame(40.7107, -73.9917) : null, f = F && F.toLocal ? F : { toLocal: (la, lo) => ({ x: (lo + 73.9917) * 84390, z: -(la - 40.7107) * 110540 }) }, x = Math.floor((-73.9917 + 180) / 360 * 2 ** 14), y = Math.floor((1 - Math.asinh(Math.tan(40.7107 * Math.PI / 180)) / Math.PI) / 2 * 2 ** 14);
  const dot = (px, py, props) => ({ type: 1, rings: [[[px, py]]], props }), layer = { extent: 4096, features: [dot(2000, 2000, { class: 'bus', subclass: 'bus_stop', name: 'Madison Street' }), dot(2100, 2000, { class: 'bus', subclass: 'bus_station', name: 'Terminal' }), dot(2000, 2100, { class: 'cafe', subclass: 'cafe', name: 'Bus Stop Café' }), dot(-4, 2000, { class: 'bus', subclass: 'bus_stop' }), dot(2400, 2300, { class: 'bus', subclass: 'bus_stop' })] };
  const S = stopsFromTiles([{ z: 14, x, y, layers: { poi: layer } }, { z: 14, x, y, layers: { poi: layer } }, { z: 14, x, y, layers: {} }], f, 1e5); assert.deepEqual(S.map((q) => q.name), ['Madison Street', '']); assert.ok(Math.hypot(S[1].x - S[0].x, S[1].z - S[0].z) > 100); assert.deepEqual(stopsFromTiles(null, f), []);
});

test('hold on to its bumper, and run into its side: it is as big as it looks', () => {
  const b = { ...carLook(1, 5), x: 0, z: 0, dx: 0, dz: 1, v: 5 }; assert.ok(bumper([b], { x: 0, z: -BUS.len / 2 - 0.8 }, { x: 0, z: 1 })); assert.ok(hitCar([b], { x: 1.2, z: 5 }, 0, () => 0)); assert.ok(!hitCar([b], { x: 1.7, z: 0 }, 0, () => 0)); assert.ok(hitCar([b], { x: 0, z: 0 }, 2.5, () => 0)); assert.equal(typeof counts, 'function');
});

test('the shape: inside its own size, every face outward, the number the right way round, doors at the curb', () => {
  for (const left of [false, true]) { const S = busShape({ line: 24, paint: LIVERY[1], left }); let tris = 0; for (const [name, T] of Object.entries(S)) {
    const n = T.pos.length / 3; tris += T.idx.length / 3; assert.ok(T.pos.every(Number.isFinite) && T.col.length === n * 3 && T.nor.length === n * 3); for (let i = 0; i < n; i++) { const [x, y, z] = T.pos.slice(i * 3, i * 3 + 3); assert.ok(Math.abs(x) < BUS.wid / 2 + 0.3 && y >= -1e-9 && y < BUS.h + 0.25 && Math.abs(z) < BUS.len / 2 + 0.2, `${name}: ${x}, ${y}, ${z}`); }
    for (let k = 0; k < T.idx.length; k += 3) { const P = [0, 1, 2].map((q) => T.pos.slice(T.idx[k + q] * 3, T.idx[k + q] * 3 + 3)), u = P[1].map((v, i) => v - P[0][i]), v = P[2].map((w, i) => w - P[0][i]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], N = T.nor.slice(T.idx[k] * 3, T.idx[k] * 3 + 3); assert.ok(c.reduce((s, w, i) => s + w * N[i], 0) > -1e-9, `${name} ${left}: triangle ${k / 3} faces in`); }
  } assert.ok(tris < 1100, `${tris} triangles`); }
  // read from in front of it (looking along -z, so to the right is -x... which is +x seen from the front): a 1 then a 7: the 1 is all left of the 7
  const G = busShape({ line: 17 }).glass, lit = []; for (let i = 0; i < G.pos.length / 3; i++) if (G.col[i * 3] > 2) lit.push(G.pos.slice(i * 3, i * 3 + 2)); const top = lit.filter((p) => p[1] > 2.72).map((p) => p[0]), L = top.filter((x) => x < 0), R = top.filter((x) => x > 0); assert.ok(R.length > L.length * 2, 'the 7 has the wide top, and it comes second');
  assert.equal(readFileSync(new URL('../src/trafficview.js', import.meta.url), 'utf8').includes('BUS.most'), true);
});

test('a bus shines like the cars, its roof is round, and its windows show the street by day only over their glass', () => {
  const { paint, pane } = busMaterials(), a = { uniforms: {}, fragmentShader: THREE.ShaderLib.standard.fragmentShader }, b = { vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader }; paint.onBeforeCompile(a); pane.onBeforeCompile(b);
  assert.ok(a.fragmentShader.includes('radiance *= kShine')); assert.ok(b.vertexShader.includes('vBusR = reflect(') && b.fragmentShader.includes('normalize(vBusR)') && /step\(vColor\.r, 1\.5\)/.test(b.fragmentShader), 'not over the lit number');
  const { body } = busShape(), at = new Map(); for (let i = 0; i < body.pos.length; i += 3) { const [x, y, z] = body.pos.slice(i, i + 3), n = body.nor.slice(i, i + 3); assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6); if (y > BUS.h - 0.45 && y < BUS.h && Math.abs(Math.abs(z) - BUS.len / 2) < 1e-6 && Math.abs(n[2]) < 0.5) { const k = [x.toFixed(3), y.toFixed(3), z.toFixed(1)].join(); (at.get(k) || at.set(k, []).get(k)).push(n); } }
  assert.ok(at.size >= 12, `${at.size} corners`); for (const [k, N] of at) for (const n of N) assert.ok(Math.hypot(...n.map((v, i) => v - N[0][i])) < 1e-6, `one way at ${k}`);
});

test('a bus has lamps like a bus: four white lenses and amber in front, red over amber over white behind, a plate at both ends, all on its hull and the same on both sides', () => {
  for (const left of [false, true]) {
    const { body: T } = busShape({ left }), n = T.pos.length / 3, L = BUS.len / 2, at = (test, end) => { const out = []; for (let i = 0; i < n; i++) { const [x, y, z] = T.pos.slice(i * 3, i * 3 + 3), c = T.col.slice(i * 3, i * 3 + 3); if (test(...c) && T.nor[i * 3 + 2] * end > 0.9 && y < 1.25) out.push([x, y, z]); } return out; };
    const white = (r, g, b) => r > 0.79 && b > 0.85, red = (r, g, b) => r > 0.35 && g < 0.05 && b < 0.05, amber = (r, g, b) => r > 0.45 && g > 0.15 && g < 0.25 && b < 0.05, plate = (r, g, b) => Math.abs(r - 0.68) < 0.01 && Math.abs(b - 0.7) < 0.01;
    assert.equal(at(white, 1).length, 4 * 8, 'four lenses, eight corners each'); assert.equal(at(white, -1).length, 0); assert.equal(at(red, 1).length, 0, 'no red in front'); assert.equal(at(red, -1).length, 8); assert.equal(at(amber, 1).length, 8); assert.equal(at(amber, -1).length, 8);
    for (const e of [1, -1]) assert.equal(at(plate, e).length, 4, 'a plate');
    const mid = (P) => P.reduce((s, p) => s + p[1], 0) / P.length; assert.ok(mid(at(red, -1)) > mid(at(amber, -1)));
    for (const [t, e] of [[white, 1], [red, -1], [amber, 1], [amber, -1]]) { const P = at(t, e); assert.ok(Math.abs(P.reduce((s, p) => s + p[0], 0)) < 1e-9, 'both sides'); for (const [x, y, z] of P) { assert.ok(Math.abs(x) < BUS.wid / 2 && y > 0.6 && Math.abs(z) > L && Math.abs(z) < L + 0.03, 'on the hull'); } }
  }
});
