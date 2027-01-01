// Trams in the streets of real places: one way where there is one track, on their stops to the meter, never through each
// other, cars and people off the track when one comes, and a tram that looks like one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { KINDS, carsAt, dueAt, noseAt, paceAt, railLine, runAt, solidCars, timeAt } from '../src/trains.js';
import { TRAM, haltsOn, runLine, stopsOf, trainLines, trainsAt } from '../src/trainlines.js';
import { tramPaint, tramShape } from '../src/tramshape.js';
import { RailEar } from '../src/railsound.js';
import { Traffic, at, roadNet } from '../src/drive.js';

const T = KINDS.tram, LONG = T.cars * (T.len + T.gap) - T.gap, near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b}`);
const straight = (o = {}) => runLine({ pts: Array.from({ length: 81 }, (_, i) => ({ x: -400 + i * 10, z: 0, y: 0.07 })), kind: 'tram', wired: true, both: false, back: false, out: 1, ids: [5], ...o });

test('it stands at its stop with its middle there, brakes and pulls away gently, and the clock gives one answer both ways', () => {
  const l = straight(); l.halts = [300, 320, 600]; const t0 = performance.now(); let u = 0, was = runAt(l, 0, 0), stood = [], top = 0;
  for (u = 0.1; was.s < l.len + LONG; u += 0.1) { const q = runAt(l, 0, u); assert.ok(q.s >= was.s - 1e-9 && q.s - was.s <= T.speed * 0.1 + 1e-6, `at ${u}`); assert.ok(Math.abs(q.v - was.v) <= T.pull * 0.1 + 1e-6); near(q.s - was.s, (q.v + was.v) * 0.05, 0.02); if (q.v === 0 && was.v > 0) stood.push([u, q.s]); if (q.v > 0 && was.v === 0) stood.at(-1).push(u); top = Math.max(top, q.v); if (q.v > 0) near(timeAt(l, 0, q.s), u, 1e-6); was = q; }
  assert.equal(stood.length, 2, 'not twice at stops side by side'); near(top, T.speed, 1e-9); for (const [i, s] of [[0, 300], [1, 600]]) { near(stood[i][1] - LONG / 2, s, 0.01); near(stood[i][2] - stood[i][0], T.dwell, 0.21); } assert.ok(performance.now() - t0 < 500);
  // the other way too, and how long until it is where you stand
  const b = straight({ back: true }); b.halts = [300]; for (let t = 0; t < 200; t += 0.5) { const n = noseAt(b, t, 1), d = dueAt(b, t, 200); if (d.in > 0 && d.in < 150) { const m = noseAt(b, t + d.in, 1); near(b.len - m, 200, 0.05, `${t}`); } if (n !== null && paceAt(b, t, 1) === 0) { const c = carsAt(b, t, 1); near(c.reduce((s, q) => s + q.x, 0) / c.length, -100, 0.1); assert.equal(solidCars([b], t, -100, 0)[0].v, 0, 'you can lean on it while it stands'); } }
});
test('a lone track is one way, as the map draws it; a pair keeps to the side of its cars; a stop between two tracks is for both', () => {
  const way = (id, a, b) => ({ type: 'way', id, tags: { railway: 'tram' }, geometry: [a, b] }), stop = { type: 'node', id: 9, lat: 1.6, lon: 50, tags: { railway: 'tram_stop' } }, local = (el) => el.geometry.map((p) => ({ x: p.lon, z: p.lat }));
  const one = trainsAt({ around: [way(1, { lat: 0, lon: 420 }, { lat: 0, lon: -420 }), stop], local }); assert.equal(one.length, 1); assert.deepEqual(one[0].ways, [0]); assert.ok(one[0].pts[0].x > 0); near(one[0].halts[0], 350, 1); near(one[0].pts[9].y, 0.072, 0.001, 'flush in the street');
  for (const left of [false, true]) { const two = trainsAt({ around: [way(1, { lat: 0, lon: -420 }, { lat: 0, lon: 420 }), way(2, { lat: 3.2, lon: -420 }, { lat: 3.2, lon: 420 }), stop], local, left: () => left }); assert.equal(two.length, 2); for (const l of two) { assert.equal(l.halts.length, 1); let t = 0; while (!carsAt(l, t, l.ways[0]).length) t++; const c = carsAt(l, t, l.ways[0])[0]; assert.equal(Math.sin(c.yaw) > 0, (l.pts[0].z > 1) !== left, `track at ${l.pts[0].z}, left ${left}`); } }
  assert.equal(haltsOn([straight()], [{ x: 0, z: 30 }])[0].halts, undefined, 'a stop in another street is not its');
});
test('a lane on the track is for the trams alone; where a street crosses, cars wait, and none is ever hit', () => {
  const road = (pts, tags) => ({ pts: pts.map(([x, z]) => ({ x, z })), hw: 5, tags: { highway: 'secondary', ...tags } }), l = straight({ id: 1 }), cross = [-200, 0, 200].map((x) => road([[x, -400], [x, 0], [x, 400]], { name: `c${x}` })), along = road([[-400, 1.5], [400, 1.5]], { oneway: 'yes', name: 'rails' });
  const net = roadNet([along, ...cross], { trams: [l] }); assert.ok(net.arcs.length && net.arcs.every((a) => a.way !== along)); assert.ok(roadNet([along, ...cross]).arcs.some((a) => a.way === along));
  const gates = cross.flatMap((r, i) => [1, -1].map((w) => ({ x: [-200, 0, 200][i] - 5.9 * w, z: -4.5 * w, ix: w, iz: 0, len: 5.7, dx: 0, dz: w }))), cars = new Traffic(net, { count: 16, seed: 3, focus: { x: 0, z: 0 } }); const since = new Map(); let met = 0, over = 0, waits = 0;      // (not those that came to life a moment ago, far from you)
  for (let t = 0; t < 900; t += 1 / 15) { const stops = []; [-200, 0, 200].forEach((x, i) => { const d = dueAt(l, t, x + 400); if (d.gone > 0 && d.in < TRAM.stop) stops.push(...gates.slice(i * 2, i * 2 + 2).flatMap(stopsOf)); }); cars.step(1 / 15, { t: t * 1000, riders: stops, focus: { x: 0, z: 0 } }); const C = carsAt(l, t, 0); for (const c of cars.cars) { const w = since.get(c); if (!w || Math.hypot(w.x - c.x, w.z - c.z) > 3) since.set(c, { t, x: c.x, z: c.z }); else { w.x = c.x; w.z = c.z; } if (t - since.get(c).t < 6) continue; if (Math.abs(c.z) < 3) over++; if (c.v < 0.2 && Math.abs(c.z) < 12) waits++; for (const q of C) if (Math.abs(c.x - q.x) < q.k * T.len / 2 + 0.9 && Math.abs(c.z) < T.wide / 2 + c.len / 2 - 0.1) met++; } }
  assert.ok(over > 100 && waits > 50, `${over} over, ${waits} waits`); assert.equal(met, 0, 'a car under a tram');
});
test('what it looks like: whole, low, as long as it is, glass most of its side, the ends turned outwards', () => {
  for (const role of ['end', 'mid']) { const q = tramShape(role), P = q.solid.P; let y0 = 9, y1 = 0, z0 = 9, z1 = -9, x1 = 0; for (let i = 0; i < P.length; i += 3) { x1 = Math.max(x1, Math.abs(P[i])); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); } assert.ok(P.every(Number.isFinite) && q.lit.P.every(Number.isFinite)); near(y0, 0, 0.01); near(y1, T.tall, 0.1); near(x1, T.wide / 2, 0.03); near(z0, -T.len / 2, 0.2); near(z1, T.len / 2, 0.2); assert.ok(q.solid.tris < 700, `${q.solid.tris} triangles`);
    // every face of the skin looks out
    const { N, I } = q.solid; let bad = 0; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, x = (P[a] + P[I[i + 1] * 3] + P[I[i + 2] * 3]) / 3, y = P[a + 1]; if (Math.abs(x) > T.wide / 2 - 0.1 && y > 0.4 && y < 2.4 && N[a] * x < -0.2) bad++; } assert.equal(bad, 0, role);
    let glass = 0; const g = q.lit; for (let i = 0; i < g.I.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => g.P.slice(g.I[i + k] * 3, g.I[i + k] * 3 + 3)); if (a[0] > 1 && b[0] > 1 && c[0] > 1) glass += Math.abs((b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1])) / 2; } assert.ok(glass > 3.2, `${role}: ${glass} m2 of glass on a side`); }
  assert.notDeepEqual(tramPaint(52.5, 13.4), tramPaint(59.9, 10.75)); assert.deepEqual(tramPaint(45.52, -122.66), tramPaint(45.5, -122.7));
});
test('it rings for whoever stands on its track ahead of it, and for nobody beside it', () => {
  const l = straight(), ring = (x, z) => { const e = new RailEar(); let n = 0; for (let t = 0; t < 90; t += 0.05) if (e.step({ lines: [l], t, x, z }).gong) n++; return n; }; assert.ok(ring(0, 0.5) >= 3 && ring(0, 0.5) <= 5, `${ring(0, 0.5)}`); assert.equal(ring(0, 3), 0);
});
test('the featured parks that have trams near', () => {
  const dir = new URL('../data/places/', import.meta.url); const have = {}; for (const f of readdirSync(dir)) { if (!f.endsWith('.json')) continue; const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8')); if (!d.around) continue; const k = Math.cos((d.lat * Math.PI) / 180) * 111320, W = d.around.filter((e) => e[0] === 'w' && e[2].railway === 'tram' && e[2].tunnel !== 'yes' && e[2].usage !== 'tourism' && !e[2].service); if (!W.length) continue; const L = trainLines(W.map((e) => { const a = e[3].flat(3), pts = []; for (let i = 0; i < a.length; i += 2) pts.push({ x: (a[i + 1] - d.lon) * k, z: -(a[i] - d.lat) * 110574 }); return { id: e[1], kind: 'tram', pts }; }), {}); if (L.length) have[f.slice(0, -5)] = L.length; }
  for (const id of ['bordeaux', 'burnside', 'mellow', 'oslo', 'stvanice', 'suvilahti', 'westblaak']) assert.ok(have[id] >= 1 && have[id] <= 4, `${id}: ${have[id]}`);
});
