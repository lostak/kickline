// Trains at real places (src/trainlines.js, gateview.js, railsound.js): which of the map's tracks they run on, how high, which
// way, the barriers where streets cross, who stops there, and what you hear of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GATE, LINES, across, crossingsOf, gateAt, gatesOf, joinWays, keepsLeft, runLine, runsOn, stopsOf, trainLines, trainsAt } from '../src/trainlines.js';
import { KINDS, along, carsAt, dueAt, nearTrain, nearCar, noseAt, railLine, solidCars, waysOf } from '../src/trains.js';
import { drawTrains, wagonShape } from '../src/trainview.js';
import { armShape, drawGates, postShape } from '../src/gateview.js';
import { HEAR, HORN, RailEar } from '../src/railsound.js';
import { heard } from '../src/soundscape.js';
import { Sound } from '../src/sound.js';
import { Traffic, hitCar, roadNet, drivesLeft } from '../src/drive.js';
import { unpackPlace } from '../src/baked.js';
import { makeFrame } from '../src/geo.js';
import { buildStreets } from '../src/streets.js';
import { buildBridges } from '../src/bridges.js';
import { BED_H, RAIL_H } from '../src/rails.js';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b}`), P = (...v) => v.map(([x, z]) => ({ x, z })), rail = { railway: 'rail' };
const one = (pts, o = {}) => runLine({ pts: pts.flatMap(([x, z], i) => (i ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => ({ x: pts[i - 1][0] + ((x - pts[i - 1][0]) * k) / 10, z: pts[i - 1][1] + ((z - pts[i - 1][1]) * k) / 10, y: 0.3 })) : [{ x, z, y: 0.3 }])), kind: 'train', wired: true, both: false, back: false, out: 1, ids: [5], ...o });

test('what runs on which track', () => {
  assert.equal(runsOn(rail, true), 'freight'); assert.equal(runsOn(rail, false), 'train'); assert.equal(runsOn({ ...rail, usage: 'industrial' }), 'freight'); assert.equal(runsOn({ ...rail, electrified: 'contact_line' }, true), 'train'); assert.equal(runsOn({ ...rail, operator: 'Amtrak' }, true), 'train');
  assert.equal(runsOn({ railway: 'subway' }), 'metro'); assert.equal(runsOn({ railway: 'light_rail' }), 'light'); assert.equal(runsOn({ railway: 'tram' }), 'tram');
  for (const t of [{ ...rail, tunnel: 'yes' }, { ...rail, service: 'yard' }, { ...rail, service: 'siding' }, { railway: 'tram', service: 'crossover' }, { railway: 'disused' }, { railway: 'abandoned' }, { railway: 'platform' }, { highway: 'primary' }, null]) assert.equal(runsOn(t), null, JSON.stringify(t));
});
test('pieces of track become one line, straight on at a switch, each piece in one line only', () => {
  const L = joinWays([{ id: 1, kind: 'train', pts: P([-400, 0], [0, 0]) }, { id: 2, kind: 'train', pts: P([400, 1], [0, 0]) }, { id: 3, kind: 'train', pts: P([0, 0], [200, 90], [300, 300]) }, { id: 4, kind: 'train', pts: P([-400, 40], [-500, 40]) }]);
  const main = L.find((l) => l.ids.includes(1)); assert.deepEqual([...main.ids].sort(), [1, 2]); near(main.len, 800, 0.1); assert.equal(L.flatMap((l) => l.ids).length, 4); assert.equal(L.length, 3);
});
test('only lines that go from edge to edge, cut off at the edge', () => {
  const a = across({ pts: P([-900, 50], [900, 50]) }, 400); near(Math.hypot(a[0].x, a[0].z), 400, 0.01); near(Math.hypot(a.at(-1).x, a.at(-1).z), 400, 0.01); assert.equal(across({ pts: P([-900, 50], [100, 50]) }, 400), null, 'one that ends here');
  assert.equal(trainLines([{ id: 1, kind: 'train', pts: P([-900, 360], [900, 360]) }]).length, 0, 'too far away to see'); assert.equal(trainLines([1, 2, 3, 4, 5].map((i) => ({ id: i, kind: 'train', pts: P([-900, i * 6], [900, i * 6]) }))).length, LINES.most);
});
test('two tracks side by side: one way each, on the side of the country; a single track both ways, by turns', () => {
  for (const left of [false, true]) for (const flip of [false, true]) {
    const b = P([-900, 54], [900, 54]), L = trainLines([{ id: 1, kind: 'train', pts: P([-900, 50], [900, 50]) }, { id: 2, kind: 'train', pts: flip ? b.reverse() : b }], { left: () => left }).map(runLine); assert.equal(L.length, 2);
    const way = L.map((l) => { assert.equal(l.both, false); assert.equal(l.ways.length, 1); const t = [...Array(4000).keys()].map((i) => i / 10).find((t) => carsAt(l, t, l.ways[0]).length === 4), c = carsAt(l, t, l.ways[0])[0]; return { x: Math.sin(c.yaw), z: c.z }; }).sort((a, b) => a.z - b.z);
    near(way[0].x * way[1].x, -1, 1e-6, 'one there, one back');      // (z up the page: going +x, the right is +z)
    const right = way[1].x > 0; assert.equal(right, !left, `keeps ${left ? 'left' : 'right'}`);
  }
  const s = runLine(trainLines([{ id: 7, kind: 'light', pts: P([-900, 20], [900, 20]) }])[0]); assert.deepEqual(waysOf(s), [0, 1]); let n = [0, 0]; for (let t = 0; t < 600; t += 0.25) { const on = [0, 1].filter((w) => noseAt(s, t, w) !== null); assert.ok(on.length < 2, 'never two at once on one track'); for (const w of on) n[w]++; } assert.ok(n[0] > 100 && n[1] > 100);
  assert.ok(keepsLeft('train', 48.85, 2.35, false) && !keepsLeft('metro', 48.85, 2.35, false) && keepsLeft('metro', 51.5, -0.1, true) && !keepsLeft('train', 52.5, 13.4, false) && !keepsLeft('freight', 39.7, -105, false));
});
test('a car that is only coming in is as long as what is in, and every car stays on the line', () => {
  const l = one([[-400, 0], [0, 30], [400, 0]]), at = [...Array(4000).keys()].map((i) => i / 10), T = KINDS.train; let part = 0;
  for (const t of at) for (const c of carsAt(l, t, 0)) { assert.ok(c.k > 0 && c.k <= 1); if (c.k < 1) part++; const h = (T.len * c.k) / 2; assert.ok(c.x - h * Math.sin(c.yaw) >= -400.6 && c.x + h * Math.sin(c.yaw) <= 400.6); const on = Math.min(...[[-400, 0, 0, 30], [0, 30, 400, 0]].map(([a, b, x, z]) => { const L = Math.hypot(x - a, z - b), u = ((c.x - a) * (x - a) + (c.z - b) * (z - b)) / L; return u < -1 || u > L + 1 ? 99 : Math.abs(((c.x - a) * (z - b) - (c.z - b) * (x - a)) / L); })); assert.ok(on < 0.8, `off the track by ${on}`); } assert.ok(part > 4);
});
test('a freight train: two engines, then wagons four alike, the same for everybody, others the next time', () => {
  const l = one([[-400, 0], [400, 0]], { kind: 'freight' }), full = [...Array(8000).keys()].map((i) => i / 10).filter((t) => carsAt(l, t, 0).filter((c) => c.k === 1).length === KINDS.freight.cars), look = (t) => carsAt(l, t, 0).map((c) => c.role + c.tint).join();
  const a = carsAt(l, full[0], 0); assert.deepEqual(a.slice(0, 3).map((c) => c.role === 'loco'), [true, true, false]); assert.equal(new Set(a.slice(2, 6).map((c) => c.role)).size, 1); assert.equal(look(full[0]), look(full[5])); const next = full.find((t) => t > full[0] + 100); assert.ok(next); assert.notEqual(look(full[0]), look(next));
});
test('when it is due: counts down to the nose, holds at 0 until the last car is past', () => {
  const l = one([[-400, 0], [400, 0]]), s = 400, T = KINDS.train; let was = null, zero = 0;
  for (let t = 0; t < 300; t += 0.1) { const d = dueAt(l, t, s), n = noseAt(l, t, 0), long = T.cars * (T.len + T.gap) - T.gap; if (n !== null && n < s) near(d.in, (s - n) / T.speed, 1e-6); if (n !== null && n > s && n < s + long) { assert.equal(d.in, 0); near(d.gone, (s + long - n) / T.speed, 1e-6); zero++; } if (was !== null && was > 0.2 && was < 30) near(was - d.in, 0.1, 0.11); was = d.in; } assert.ok(zero > 40);
});
const road = (pts, hw = 4, tags = {}) => ({ id: 1, pts: P(...pts), hw, tags });
test('a crossing: found where the street meets the track, clear of the train, shut in time and open again', () => {
  const l = one([[-400, 0], [400, 0]]), C = crossingsOf([l], [road([[20, -80], [20, 80]]), road([[-100, 40], [200, 40]])]); assert.equal(C.length, 1); const c = C[0]; near(c.x, 20, 1e-6); near(c.z, 0, 1e-6); near(c.tracks[0].s, 420, 1e-6); near(c.to, 3.6, 1e-6); near(c.from, -3.6, 1e-6); assert.ok(c.to - KINDS.freight.wide / 2 > 1.9);
  let down = 0, up = 0, flash = 0; for (let t = 0; t < 400; t += 0.1) { const g = gateAt(c, [l], t), on = carsAt(l, t, 0).some((q) => Math.abs(q.x - 20) < KINDS.train.len / 2); if (on) { assert.equal(g.down, 1, 'down while the train is there'); assert.ok(g.flash); down++; } const d = dueAt(l, t, 420); if (d.in > GATE.warn && d.in < 1e6) { if (!g.flash) up++; if (d.in < 60) assert.ok(!g.flash && g.down < 1); } if (g.flash && !g.down) flash++; } assert.ok(down > 30 && up > 300 && flash > 30, 'the lamps flash before the barrier falls');
  assert.equal(crossingsOf([l], [road([[20, -80], [20, 80]])], { raised: () => true }).length, 0, 'not under a viaduct');
  // two tracks: one crossing, as wide as both
  const two = crossingsOf([l, one([[-400, 4.4], [400, 4.4]])], [road([[20, -80], [20, 80]])]); assert.equal(two.length, 1); assert.equal(two[0].tracks.length, 2); near(two[0].to - two[0].from, 4.4 + 7.2, 1e-6);
  // aslant: farther off, so that no corner of the barrier is in the way of the train
  const q = crossingsOf([l], [road([[-60, -60], [60, 60]])])[0]; for (const g of gatesOf(q)) for (const k of [0, 1]) assert.ok(Math.abs(g.z + g.iz * g.len * k) > KINDS.freight.wide / 2 + 1, 'clear of the train');
});
test('the barriers: on the side they drive on, over their half; all of a one-way street and only in front', () => {
  const c = { x: 0, z: 0, dx: 0, dz: 1, hw: 4, one: 0, from: -3.6, to: 3.6, tracks: [] }, R = gatesOf(c), L = gatesOf(c, true); assert.equal(R.length, 2); const a = R[0]; assert.deepEqual([a.dx, a.dz], [0, 1]); near(a.z, -3.6, 1e-9); near(a.x, -4.9, 1e-9, 'going +z the right is -x'); near(a.x + a.ix * a.len, -0.2, 1e-9); near(L[0].x, 4.9, 1e-9); assert.ok(R[1].x > 0 && R[1].z > 0);
  const w = gatesOf({ ...c, one: -1 }); assert.equal(w.length, 1); assert.equal(w[0].dz, -1); near(w[0].len, 8.7, 1e-9); for (const s of stopsOf(a)) assert.ok(s.x < 0 && s.x > -4 && s.gate);
});
test('cars stop at it and drive on after; those already over are not held back', () => {
  const roads = [road([[0, -330], [0, 330]], 5, { highway: 'residential' })], net = roadNet(roads, { R: 290 }), l = one([[-400, 0], [400, 0]]), c = crossingsOf([l], roads)[0], G = gatesOf(c), T = new Traffic(net, { count: 8, bikes: 0, seed: 3, focus: { x: 0, z: 0 } }); let stood = 0, past = 0, hit = 0; const side = new Map(), W = KINDS.train.wide / 2;
  for (let i = 0; i < 20 * 260; i++) {
    const t = 1000 + i / 20, g = gateAt(c, [l], t), shut = g.flash && g.in <= GATE.stop; T.step(0.05, { t: t * 1000, riders: shut ? G.flatMap(stopsOf) : [], focus: { x: 0, z: 0 } });
    const on = carsAt(l, t, 0).some((q) => Math.abs(q.x) < KINDS.train.len / 2 + 2); for (const q of T.cars) { if (on && Math.abs(q.z) < q.len / 2 + W) hit++; if (shut && q.v < 0.1 && Math.abs(q.z) < 14) stood++; const s = Math.sign(q.z), had = side.get(q); if (had && s !== had && Math.abs(q.z) < 3) past++; side.set(q, s); }
  }
  assert.equal(hit, 0, 'none in front of a train'); assert.ok(stood > 20, `somebody waited (${stood})`); assert.ok(past > 5, `and they drive over it (${past})`);
});
test('in its way: it is as long, wide and high as it looks, and only where it is', () => {
  const l = one([[-400, 0], [400, 0]]), t = [...Array(4000).keys()].map((i) => i / 10).find((t) => { const n = noseAt(l, t, 0); return n > 440 && n < 445; }), C = solidCars([l], t, 0, 0), y = (c) => c.y - 0.3; assert.ok(C.length); const c = C[0]; assert.ok(hitCar(C, { x: c.x, z: 1.5 }, 0, y)); assert.equal(hitCar(C, { x: c.x, z: 2 }, 0, y), null); assert.equal(hitCar(C, { x: c.x, z: 0 }, 5, y), null, 'over the top'); assert.equal(solidCars([l], t, 0, 200).length, 0); near(nearTrain(l, t, 0, 12), 12, 0.01);
  const up = solidCars([one([[-400, 0], [400, 0]]), ].map((q) => ({ ...q, pts: q.pts.map((p) => ({ ...p, y: 6 })) })), t, 0, 0); assert.equal(hitCar(up, { x: 0, z: 0 }, 0, y), null, 'nor under its viaduct');
});
test('heard: louder near by, a knock a car, the bell only near a shut crossing, the horn once: long, long, short, long', () => {
  const l = one([[-400, 0], [400, 0]], { kind: 'freight' }), c = crossingsOf([l], [road([[20, -80], [20, 80]])]), run = (x, z, horns = true) => { const e = new RailEar(), sum = { roll: 0, knocks: 0, bell: 0, horn: 0 }; for (let t = 0; t < 190; t += 1 / 30) { const o = e.step({ lines: [l], crossings: c, at: c.map((q) => gateAt(q, [l], t)), t, x, z, horns }); sum.roll = Math.max(sum.roll, o.roll); sum.knocks += o.knocks.length; if (o.bell) sum.bell++; if (o.horn) sum.horn++; } return sum; };
  const a = run(0, 8), b = run(0, 120); assert.ok(a.roll > 0.6 && b.roll < a.roll / 8 && b.roll > 0, `${a.roll} ${b.roll}`); near(a.knocks, KINDS.freight.cars, 1); assert.equal(b.knocks, 0); assert.ok(a.bell > 60); assert.equal(b.bell, 0); assert.equal(a.horn, 1); assert.equal(run(0, 8, false).horn, 0); assert.ok(HORN[2][1] < 1 && HORN[0][1] > 1.5 && HORN[3][1] > 1.5 && HORN.at(-1)[0] + HORN.at(-1)[1] < HEAR.blow, 'over before it is there');
});
test('you hear which way it goes by: from the left to the right, or back, its horn higher while it comes and lower once it has gone', () => {
  const l = one([[-400, 0], [400, 0]], { kind: 'freight' }), ear = { x: 0, y: 1, z: 9, fx: 0, fz: -1, vx: 0, vz: 0 }, e = new RailEar(), seen = [];
  for (let t = 0; t < 400; t += 0.25) { const o = e.step({ lines: [l], t, x: 0, z: 9 }), q = o.where.roll; if (!q || !Number.isFinite(q.x)) continue; const next = nearCar(l, t + 0.01, 0, 9); if (Math.abs(next.x - q.x) < 1 && Math.abs(q.x) < 360) assert.ok(Math.abs((next.x - q.x) / 0.01 - q.vx) < 0.5 && Math.abs(q.vz) < 0.5, `as fast as it says: ${q.vx}`); const h = heard(ear, q, 8, 1000); seen.push({ x: q.x, vx: q.vx, d: q.d, pan: h.pan, pitch: h.pitch }); for (const v of o.knocks) { assert.ok(v > 0); assert.ok(Math.hypot(o.where.knock.x, o.where.knock.z) < 30, 'the joint beside you'); } }
  const come = seen.filter((q) => q.x * q.vx < 0 && Math.abs(q.x) > 60), gone = seen.filter((q) => q.x * q.vx > 0 && Math.abs(q.x) > 60); assert.ok(come.length > 20 && gone.length > 20); assert.ok(come.every((q) => q.pitch > 1.01) && gone.every((q) => q.pitch < 0.995)); for (const q of [...come, ...gone]) assert.equal(Math.sign(q.pan), Math.sign(q.x), 'on the side it is on');
});
test('what plays it puts each where it is: the rolling, the knocks, the bell and the horn, which is tuned by how fast it nears', () => {
  const S = Object.create(Sound.prototype), log = [], pan = []; Object.assign(S, { ctx: { currentTime: 0 }, trainP: { pan: { setTargetAtTime: (v) => pan.push(v) } }, set() {}, from: (h, fn) => { log.push(h && h.pan); fn(); }, tone: (q) => log.push(q), burst: () => {} });
  S.train({ roll: 0.5, knocks: [0.1], bell: 0.05, horn: 0.1, where: { roll: { x: 1, z: 0 }, knock: { x: 2, z: 0 }, bell: { x: 3, z: 0 }, horn: { x: 4, z: 0 } } }, [[0, 1]], (q) => ({ pan: q.x / 10, pitch: 1.1 })); assert.deepEqual(pan, [0.1]); assert.deepEqual(log.filter((v) => v < 1), [0.2, 0.3, 0.4]); assert.ok(log.some((v) => Math.abs(v - 311 * 1.1) < 1e-6));
  log.length = 0; S.train({ roll: 0, knocks: [], bell: 0.05, horn: 0.1 }, [[0, 1]]); assert.ok(log.includes(311) && log.includes(null), 'nobody knows from where: from everywhere, as it was');
});
test('drawn: every wagon within its size, few triangles; barriers that fall level and lamps that take turns', () => {
  const T = KINDS.freight, span = (Q, k) => { let a = Infinity, b = -Infinity; for (let i = k; i < Q.length; i += 3) { a = Math.min(a, Q[i]); b = Math.max(b, Q[i]); } return [a, b]; }; for (const r of ['loco', 'box', 'hopper', 'tank']) { const S = wagonShape(r).solid; assert.ok(S.tris < 480, `${r} ${S.tris}`); const z = span(S.P, 2), x = span(S.P, 0), y = span(S.P, 1); assert.ok(z[1] <= T.len / 2 + 0.05 && z[0] >= -T.len / 2 - 0.05 && x[1] <= T.wide / 2 + 0.1 && y[0] >= -0.01 && y[1] <= T.tall + 0.01, `${r} ${z} ${x} ${y}`); assert.ok(S.P.every(Number.isFinite) && S.N.every(Number.isFinite)); }
  const f = one([[-400, 0], [400, 0]], { kind: 'freight' }), d = drawTrains([f]), t = [...Array(4000).keys()].map((i) => i / 10).find((t) => carsAt(f, t, 0).length === 15); d.tick(t, 1); assert.equal(['loco', 'box', 'hopper', 'tank'].reduce((n, r) => n + d.root.getObjectByName(`trainCars-${r}`).count, 0), 15); assert.equal(d.root.getObjectByName('trainCars-loco').count, 2); assert.equal(d.root.getObjectByName('trainShade').count, 15);
  const g = drawGates([gatesOf({ x: 0, z: 0, dx: 0, dz: 1, hw: 4, one: 0, from: -3.6, to: 3.6 })], () => 2), arm = g.root.getObjectByName('gateArms'), tip = () => { const m = arm.instanceMatrix.array; return [m[0] + m[12], m[1] + m[13], m[2] + m[14]]; }, A = g.root.getObjectByName('gateLampsA'), B = g.root.getObjectByName('gateLampsB'); g.tick(0, [{ flash: false, down: 0 }]); assert.ok(tip()[1] > 2 + 5, 'up'); assert.ok(!A.visible && !B.visible);
  g.tick(0, [{ flash: true, down: 1 }]); near(tip()[1], 2 + 1.08, 0.01, 'level'); near(tip()[0], -0.2, 0.01, 'to the middle of the street'); const on = [A.visible, B.visible]; g.tick(0.6, [{ flash: true, down: 1 }]); assert.deepEqual([A.visible, B.visible], on.map((v) => !v)); assert.ok(postShape().tris < 160 && armShape().tris < 160);
});
test('the real parks: trains where the map has railways in sight, on their viaducts and on the ground', () => {
  const at = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), f = makeFrame(d.lat, d.lon, 0), local = (e) => (e.geometry || []).map((p) => f.toLocal(p.lat, p.lon)), st = buildStreets({ around: d.around, frame: f, base: () => 0, inPark: () => false, radius: 400 }), br = buildBridges({ around: d.around, local, roads: st.roads, radius: 400 }), left = drivesLeft(d.lat, d.lon), lines = trainsAt({ around: d.around, local, decks: br.decks, roads: st.roads, na: d.lon < -50 && d.lat > 14, left: (k) => keepsLeft(k, d.lat, d.lon, left) }); return { lines, x: crossingsOf(lines, st.roads, { raised: (x, z, y) => y > 1.2 }) }; };
  const bercy = at('bercy').lines; assert.equal(bercy.length, 2); for (const l of bercy) { assert.equal(l.kind, 'metro'); assert.ok(Math.min(...l.pts.map((p) => p.y)) > 5, 'on the viaduct'); assert.equal(l.ways.length, 1); }
  const v = at('vanshb'); assert.equal(v.lines.length, 1); assert.equal(v.lines[0].kind, 'freight'); near(v.lines[0].pts[20].y, BED_H + RAIL_H, 0.15); assert.equal(v.x.length, 3); assert.equal(at('miyashita').lines.length, 3); assert.equal(at('lisbon').lines.length, 0);
  for (const l of [...bercy, ...v.lines]) for (let s = 0; s < l.len; s += 8) { const a = along(l, s), b = along(l, s + 8); assert.ok(Math.abs(a.y - b.y) < 0.45, 'no steps on the way'); }
});
