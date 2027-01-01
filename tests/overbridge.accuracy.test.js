// Skating over a bridge as well as under it (bridges.js topsOf, world.js height): one place on the map, two heights, and
// which one is yours is settled by where you are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBridges, bridgeHalfWidth, bridgeRoads, carHeight, CLEAR_MIN, DECK_T, PARAPET, PARA_W, REACH } from '../src/bridges.js';
import { World } from '../src/world.js';
import { ChaseCam } from '../src/camera.js';
import { Flight } from '../src/over.js';
import { createSkater, emptyInput, placeSkater, step } from '../src/physics.js';
import { startWalk, walkStep } from '../src/walk.js';
import { bumper, hitCar, roadNet, Traffic } from '../src/drive.js';
import { StreetShare } from '../src/net/street.js';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`), DT = 1 / 120;
const way = (id, tags, pts) => ({ type: 'way', id, tags, pts }), local = (el) => el.pts.map(([x, z]) => ({ x, z })), street = (pts, hw = 4) => ({ pts: pts.map(([x, z]) => ({ x, z })), hw });
// a street along z = 0 that goes over another one at x = 0, up a slope and down again
function over(around, { base = () => 0, roads = [street([[0, -150], [0, 150]])] } = {}) {
  const B = buildBridges({ around, local, base, roads, radius: 300 }), poly = (q) => { const xs = q.pts.map((p) => p.x), zs = q.pts.map((p) => p.z); return { type: 'poly', pts: q.pts, h: q.h, kind: q.kind, bx0: Math.min(...xs), bx1: Math.max(...xs), bz0: Math.min(...zs), bz1: Math.max(...zs) }; };
  const w = new World([{ id: 'a', features: [], rails: [], bounds: [-1, 1, -1, 1], center: [0, 0] }], { base, size: 300, extra: B.solids.filter((q) => q.kind === 'pier').map(poly), round: true });
  w.tops = B.tops; w.ceiling = B.ceiling; return { B, w };
}
const TAGS = { highway: 'primary', bridge: 'yes', layer: '1' }, one = () => over([way(1, TAGS, [[-70, 0], [70, 0]])]);
// push along x from (x, z) until you are past `to`; what happened on the way
function ride(w, x, z, to, { y, push = true, speed = 6, cam = null } = {}) {
  const s = createSkater(w, { x, z, yaw: Math.PI / 2, speed }), inp = { ...emptyInput(), push }; placeSkater(w, s, { x, y, z, yaw: Math.PI / 2, speed }); const path = [], evs = [];
  for (let i = 0; i < 120 * 60 && s.pos.x < to; i++) { evs.push(...step(w, s, inp, DT)); if (cam) { cam.update(DT, s, w); path.push([s.pos.x, s.pos.y, cam.y.x]); } else path.push([s.pos.x, s.pos.y, s.grounded ? 1 : 0]); }
  return { s, path, evs };
}

test('two heights at one place: the deck for whoever is up there, the street for the rest', () => {
  const { w, B } = one(), d = B.decks.find((q) => !q.ramp), top = d.at(70).top; assert.ok(top > 6 && top < 8, `${top}`);
  near(w.height(0, 0), 0, 1e-9, 'nobody in particular: the street'); near(w.height(0, 0, false, 0.5), 0, 1e-9, 'from the street'); near(w.height(0, 0, false, top - DECK_T.road - 0.2), 0, 1e-9, 'jumping under it');
  near(w.height(0, 0, false, top), top, 1e-6, 'on it'); near(w.height(0, 0, false, top + 30), top, 1e-6, 'falling on to it'); near(w.height(0, 0, false, top - REACH + 0.05), top, 1e-6, 'just short of it');
  near(w.height(0, d.hw - PARA_W / 2, false, top), top + PARAPET.road, 1e-6, 'its parapet'); near(w.height(0, d.hw + 0.05, false, top), 0, 1e-9, 'and past that, nothing');
  near(w.height(0, 0, true, top), 0, 1e-9, 'the ground under it is drawn as the ground'); near(w.as(top, () => w.height(0, 0)), top, 1e-6, 'as'); assert.equal(w.eye, undefined);
  assert.equal(w.ceiling(0, 0, top), Infinity, 'what you stand on is no roof'); assert.ok(w.ceiling(0, 0, 0) < top - 1 && w.ceiling(0, 0) < top - 1);
});

test('you skate up the slope, over the top and down the other side, without a bump', () => {
  const { w, B } = one(), top = B.decks.find((q) => !q.ramp).at(70).top, { s, path, evs } = ride(w, -135, 1.5, 135);
  assert.ok(s.pos.x >= 135, `stopped at ${s.pos.x}`); assert.ok(!evs.some((e) => /bail/.test(e.type)), `no slam: ${JSON.stringify(evs.filter((e) => /bail/.test(e.type)))} ${s.pos.x}`); near(Math.max(...path.map((p) => p[1])), top, 0.1, 'the top of it'); near(s.pos.y, 0, 0.02, 'and down');
  for (let i = 1; i < path.length; i++) assert.ok(Math.abs(path[i][1] - path[i - 1][1]) < 0.03, `a step of ${path[i][1] - path[i - 1][1]} at ${path[i][0]}`); assert.ok(path.every((p) => p[2]), 'wheels down all the way');
  assert.ok(path.every((p) => w.eye === undefined), 'nothing left behind');
});

test('and under it, at the very same place, as before', () => {
  const { w } = one(), s = createSkater(w, { x: 2, z: -40, yaw: 0, speed: 8 }); for (let i = 0; i < 120 * 12 && s.pos.z < 40; i++) { step(w, s, { ...emptyInput(), push: true }, DT); assert.ok(s.pos.y < 0.05, `up at ${s.pos.y}`); } assert.ok(s.pos.z >= 40);
});

test('the parapet stops you; over it you fall to the street, and that counts as a drop', () => {
  const { w, B } = one(), d = B.decks.find((q) => !q.ramp), top = d.at(70).top, s = createSkater(w, { x: 12, z: 0, yaw: 0, speed: 0 }); placeSkater(w, s, { x: 12, y: top, z: 0, yaw: 0, speed: 4 }); near(s.pos.y, top, 1e-6, 'put on the deck');
  for (let i = 0; i < 240; i++) step(w, s, emptyInput(), DT); assert.ok(s.pos.z < d.hw && s.pos.y > top - 0.1, `through it: ${s.pos.z}, ${s.pos.y}`);
  const j = createSkater(w, { x: 12, z: 0, yaw: 0, speed: 0 }), f = new Flight(); placeSkater(w, j, { x: 12, y: top, z: d.hw - 1, yaw: 0, speed: 4 }); j.pos.y = top + 1.4; j.vel = { x: 0, y: 1, z: 4 }; j.grounded = false; j.air = { t: 0, startY: top, popped: true }; f.start({ ...j.pos });
  const car = { x: 12, z: d.hw + 0.8, dx: 1, dz: 0, len: 4.5, wid: 1.8, h: 1.5, v: 5 }; let n = 0; while (!j.grounded && n++ < 600) { step(w, j, emptyInput(), DT); f.move(j.pos, DT, [car], () => 0); if (j.pos.z > d.hw + 2) break; }
  while (!j.grounded && n++ < 900) { step(w, j, emptyInput(), DT); f.move(j.pos, DT); } near(j.pos.y, 0, 0.05, 'down on the street');
  const got = f.land(j.pos, w).map((q) => q.name); assert.ok(got.some((q) => /^\d+ m drop$/.test(q)), got.join()); assert.ok(!got.some((q) => /car/.test(q)), 'a car six meters below is not a car you jumped');
});

test('on foot too, and the camera is up there with you', () => {
  const { w, B } = one(), top = B.decks.find((q) => !q.ramp).at(70).top, s = createSkater(w, { x: 0, z: 0, yaw: Math.PI / 2, speed: 0 }); placeSkater(w, s, { x: -20, y: top, z: 1, yaw: Math.PI / 2, speed: 0 }); assert.ok(startWalk(w, s)); for (let i = 0; i < 360; i++) walkStep(w, s, { ...emptyInput(), push: true }, DT); assert.ok(s.pos.y > top - 1.5 && s.pos.x > -19, JSON.stringify(s.pos));
  const cam = new ChaseCam(), { path } = ride(w, -40, 1.5, 40, { y: top, cam }); for (const [x, y, c] of path.slice(60)) assert.ok(c > y + 0.5 && c < y + 6, `the camera ${c - y} m over you at ${x}`);
});

test('bridges that bend, meet and split are one road', () => {
  const { w, B } = over([way(1, TAGS, [[-90, -20], [-30, 0], [20, 0]]), way(2, TAGS, [[20, 0], [60, 14], [110, 50]])]), all = B.decks; let y = null, worst = 0;
  const line = all.filter((q) => !q.ramp).sort((a, b) => a.line[0].x - b.line[0].x); for (const d of line) for (const o of [0, d.hw * 0.6, -d.hw * 0.6]) { y = null; for (let s = 0.05; s < d.len; s += 0.1) { const a = d.at(s), h = w.height(a.x + a.nx * o, a.z + a.nz * o, false, y === null ? a.top : y); if (y !== null) worst = Math.max(worst, Math.abs(h - y)); y = h; } } assert.ok(worst < 0.2, `a step of ${worst}`);
});

test('a gully: over the crossing, and under it where there is room', () => {
  const deep = (x) => (Math.abs(x) < 14 ? -7 : 0), { w, B } = over([way(1, { highway: 'residential', bridge: 'yes' }, [[-18, 0], [18, 0]])], { base: deep, roads: [] }); assert.ok(B.decks.every((d) => !d.over));
  near(w.height(0, 0), -7, 1e-9, 'the gully'); assert.ok(w.height(0, 0, false, 0) > -0.2, `the deck ${w.height(0, 0, false, 0)}`); const { s, path } = ride(w, -40, 0.5, 40); assert.ok(s.pos.x >= 40 && path.every((p) => p[1] > -0.2), 'never down the hole');
  const low = over([way(1, { highway: 'residential', bridge: 'yes' }, [[-18, 0], [18, 0]])], { base: (x) => (Math.abs(x) < 14 ? -2 : 0), roads: [] }).w; assert.ok(low.height(0, 0) > -0.2, 'too low to go under: solid, from anywhere');
  assert.ok(CLEAR_MIN > 3 && bridgeHalfWidth(TAGS) > 4);
});

test('cars drive over it, others under it, and neither minds the other', () => {
  const T2 = { highway: 'primary' }, west = { pts: [{ x: -290, z: 0 }, { x: -70, z: 0 }], hw: 6, id: 10, tags: T2 }, east = { pts: [{ x: 70, z: 0 }, { x: 290, z: 0 }], hw: 6, id: 11, tags: T2 }, under = { pts: [{ x: 0, z: -290 }, { x: 0, z: 290 }], hw: 6, id: 12, tags: T2 };
  const roads = [west, east, under], { w, B } = over([way(1, TAGS, [[-70, 0], [70, 0]])], { roads }), up = bridgeRoads(B.decks, roads); assert.deepEqual(up.map((r) => [r.id, r.up]), [[1, true]]); assert.equal(bridgeRoads(B.decks, [{ id: 1 }]).length, 0, 'never twice');
  const before = roadNet(roads, { R: 280 }), net = roadNet(roads.concat(up), { R: 280 }); const inward = (n) => n.arcs.some((a) => a.way === west && !a.to.edge); assert.ok(!inward(before), 'it used to be a dead end'); assert.ok(inward(net) && net.arcs.some((a) => a.way.up));
  const city = new Traffic(net, { count: 14, seed: 5 }), y = (x, z, q) => carHeight(w, x, z, q), deck = B.decks.find((q) => !q.ramp), top = deck.at(70).top, seen = { over: 0, under: 0, both: 0 };
  for (let i = 0; i < 60 * 150; i++) {
    city.step(1 / 60, { t: i * 16 }); let o = 0, n = 0;
    for (const c of city.cars) { const was = c.y, now = y(c.x, c.z, c); if (Number.isFinite(was)) assert.ok(Math.abs(now - was) < 0.25, `a car jumped ${was} to ${now} at ${c.x},${c.z}`); c.y = now; if (Math.abs(c.x) < 30 && Math.abs(c.z) < 7) { if (Math.abs(c.dx) > 0.8) { near(now, deck.at(c.x + 70).top, 0.05, 'on the deck'); assert.ok(c.up); o++; } else { near(now, 0, 0.01, 'on the street'); n++; } } }
    if (o) seen.over++; if (n) seen.under++; if (o && n) seen.both++;
  }
  assert.ok(seen.over > 200 && seen.under > 200, JSON.stringify(seen));
  // a rider on the deck is nobody's business down here, and the other way round
  const C = [{ x: 0, z: 0, y: 0, dx: 0, dz: 1, len: 4.5, wid: 1.8, h: 1.5, v: 8 }], cy = (c) => c.y; assert.equal(hitCar(C, { x: 0, z: 0 }, top, cy), null); assert.ok(hitCar(C, { x: 0, z: 0 }, 0, cy)); C[0].y = top; assert.equal(hitCar(C, { x: 0, z: 0 }, 0, cy), null); assert.ok(hitCar(C, { x: 0, z: 0 }, top, cy));
  assert.equal(bumper(C, { x: 0, y: 0, z: -3 }, { x: 0, z: 1 }), null); assert.ok(bumper(C, { x: 0, y: top, z: -3 }, { x: 0, z: 1 }));
});

test('everybody in a session sees the same car up there', () => {
  let now = 0; const a = new StreetShare({ id: 'a', clock: () => now }), b = new StreetShare({ id: 'b', clock: () => now }), car = { id: 1, x: 0, z: 0, dx: 1, dz: 0, v: 10, up: true, brake: false };
  for (let i = 0; i < 12; i++) { now = i * 200; car.x = i * 2; b.receive(JSON.parse(JSON.stringify(a.pack([car], [], [1, 2], now, -5000))), 'a'); b.lead(now, now); b.step(0.2, now); } assert.equal(b.cars.length, 1); assert.equal(b.cars[0].up, true);
});

test('a crossing level with the street is not a kicker: your wheels stay down on to it and off again', () => {
  const { w, B } = over([way(1, { highway: 'residential', bridge: 'yes' }, [[-20, 0], [20, 0]])], { roads: [street([[-90, 0], [-20, 0]]), street([[20, 0], [90, 0]])] }), d = B.decks[0]; assert.ok(!d.over && Math.abs(d.at(20).top - 0.05) < 1e-6);
  for (const speed of [4, 9, 13]) { const { s, path } = ride(w, -45, 1, 45, { speed }); assert.ok(!(s.bail > 0) && s.pos.x >= 45); assert.ok(Math.max(...path.map((p) => p[1])) < 0.08, `${speed} m/s: ${Math.max(...path.map((p) => p[1]))} up`); }
  near(w.height(0, 1, false, 0.1), 0.05, 1e-6, 'the deck'); near(w.height(-19.99, 1, false, 0.1), 0, 1e-3, 'where it starts');
});
