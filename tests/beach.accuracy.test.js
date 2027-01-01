// Life on the beach (src/beach.js): who is there when, and where things stand: on the sand, out of the water, clear of streets, trees and each other, turned to the sea
import test from 'node:test'; import assert from 'node:assert/strict';
import { BEACH, seaside, crowd, seaward, planBeach, beachNow, roomOn } from '../src/beach.js';
import { BEACH_DRAW } from '../src/beachview.js'; import { dressTiles } from '../src/dressview.js'; import { KIT } from '../src/dressing.js'; import { sitters, SEAT } from '../src/hangout.js'; import { makeBlocker } from '../src/canopy.js'; import { beachesFromTiles } from '../src/surround.js';
const day = (m, d = 15) => new Date(Date.UTC(2027, m - 1, d)), SAND = [[{ x: -100, z: -200 }, { x: 0, z: -200 }, { x: 0, z: 200 }, { x: -100, z: 200 }]], depth = (x) => -x - 100, plan = planBeach(SAND, { depth });

test('warm where and when it is: the two halves of the world have their summers apart', () => {
  for (const [lat, hot, cold] of [[33.99, [7, 8, 9], [1, 2]], [-33.89, [1, 2], [7, 8]], [43.27, [7, 8], [1, 12]]]) { for (const m of hot) assert.ok(crowd({ lat, date: day(m) }) > 0.8, `${lat} in ${m}`); for (const m of cold) assert.ok(crowd({ lat, date: day(m) }) < 0.15, `${lat} in ${m}`); }
  assert.ok(Math.abs(seaside(-8.65, day(1)) - seaside(-8.65, day(7))) < 1, 'Bali knows no winter'); assert.equal(crowd({ lat: 59.9, date: day(1) }), 0);
  for (const [lat, m, t] of [[33.99, 8, 27], [33.99, 1, 18], [-33.89, 1, 27], [-33.89, 7, 17], [43.27, 7, 29], [43.27, 1, 11]]) assert.ok(Math.abs(seaside(lat, day(m)) - t) < 4.5, `${lat} in ${m}: ${seaside(lat, day(m))}, the books say ${t}`);
});
test('the weather of today goes before the month; nobody in the rain, the dark or the early morning', () => {
  const s = { lat: 34, date: day(7) }; assert.equal(crowd({ ...s, temp: 12 }), 0); assert.equal(crowd({ lat: 34, date: day(1), temp: 28 }), 1); assert.equal(crowd({ ...s, rain: 0.5 }), 0); assert.equal(crowd({ ...s, dark: true }), 0); assert.equal(crowd({ ...s, hour: 6 }), 0); assert.equal(crowd({ ...s, hour: 14 }), 1); assert.equal(crowd({ ...s, hour: 21 }), 0);
});
test('on the sand and out of the water, each camp with its room, the towers by the sea and far apart', () => {
  const P = plan.filter((q) => q.t === 'parasol'), T = plan.filter((q) => q.t === 'guardtower'); assert.ok(P.length > 60 && P.length <= BEACH.most, `${P.length}`); assert.ok(T.length >= 2 && T.length <= BEACH.tower.most, `${T.length}`);
  for (const q of plan) { assert.ok(KIT[q.t], q.t); assert.ok(q.x > -98 && q.x < 2 && Math.abs(q.z) < 202, `${q.t} ${q.x} ${q.z}`); assert.ok(q.k >= 0 && q.k < 1 && Number.isFinite(q.yaw)); }
  for (const q of T) { const d = -depth(q.x); assert.ok(d >= BEACH.tower.from && d <= BEACH.tower.to); for (const o of T) assert.ok(o === q || Math.hypot(o.x - q.x, o.z - q.z) >= BEACH.tower.gap); for (const o of P) assert.ok(Math.hypot(o.x - q.x, o.z - q.z) > 6); }
  P.forEach((a, i) => P.forEach((b, j) => { if (i < j) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 3.6, 'no two parasols in each other'); }));
  const near = P.filter((q) => -depth(q.x) < 45).length, back = P.length - near; assert.ok(near > back * 2, `by the water: ${near}, behind: ${back}`);
});
test('chairs and towers look at the sea, wherever it is', () => {
  for (const q of plan) if (q.t === 'beachchair' || q.t === 'guardtower') assert.ok(-Math.sin(q.yaw) > 0.8, `${q.t} ${q.yaw}`);
  for (const a of [0, 1, 2.5, 4]) { const y = seaward(5, 7, (x, z) => x * Math.sin(a) + z * Math.cos(a)); assert.ok(Math.cos(y - a) > 0.9999); } assert.equal(seaward(0, 0, () => -60), null);
});
test('more come as it fills, and who was there stays where they were', () => {
  const n = [0, 0.25, 0.5, 0.75, 1].map((f) => beachNow(plan, f)); assert.ok(n[0].length && n[0].every((q) => q.t === 'guardtower')); for (let i = 1; i < 5; i++) { assert.ok(n[i].length > n[i - 1].length); assert.ok(n[i - 1].every((q) => n[i].includes(q))); } assert.equal(n[4].length, plan.length); assert.deepEqual(planBeach(SAND, { depth }), plan);
});
test('nothing on a street, a path, the park, under a tree or where something stands; none without sand or sea', () => {
  const road = { pts: [{ x: -50, z: -200 }, { x: -50, z: 200 }], hw: 3 }, path = { pts: [{ x: -100, z: 20 }, { x: 0, z: 20 }], hw: 1.5 }, tree = { x: -85, z: 60 }, poly = [{ x: -90, z: -60 }, { x: -60, z: -60 }, { x: -60, z: -20 }, { x: -90, z: -20 }], L = planBeach(SAND, { depth, free: roomOn(makeBlocker, { roads: [road], paths: [path], trees: [tree], poly, furniture: { bins: [{ x: -80, z: 100 }], n: 3 }, onLane: (x, z) => z > 150 }) });
  assert.ok(L.length > 40); for (const q of L) { assert.ok(Math.abs(q.x + 50) > 3); assert.ok(Math.abs(q.z - 20) > 1.5); assert.ok(Math.hypot(q.x - tree.x, q.z - tree.z) > 1); assert.ok(!(q.x > -90 && q.x < -60 && q.z > -60 && q.z < -20)); } for (const q of L) if (q.t === 'parasol' || q.t === 'guardtower') { assert.ok(q.z < 149); assert.ok(Math.hypot(q.x + 80, q.z - 100) > 2); }
  assert.deepEqual(planBeach([], { depth }), []); assert.deepEqual(planBeach(SAND, {}), []); assert.deepEqual(planBeach(SAND, { depth: () => 3 }), []);
});
test('each thing is drawn, as big as it says, on the ground, in few triangles', () => {
  assert.deepEqual(new Set(plan.map((q) => q.t)), new Set(Object.keys(BEACH_DRAW))); for (const t of Object.keys(BEACH_DRAW)) for (const k of [0.05, 0.37, 0.71, 0.96]) {
    const T = dressTiles([{ t, x: 0, z: 0, yaw: 0, k }])[0].T, Y = T.pos.filter((_, i) => i % 3 === 1); assert.ok(T.pos.every(Number.isFinite) && T.nor.every(Number.isFinite)); assert.ok(Math.min(...Y) > -0.05 && Math.min(...Y) < 0.05, `${t} ${Math.min(...Y)}`); assert.ok(Math.max(...Y) < KIT[t].h + 0.6, `${t} ${Math.max(...Y)}`); assert.ok(T.idx.length / 3 < 450); assert.ok(T.col.every((v) => v >= 0 && v <= 1));
  }
});
test('people sit on most of the chairs, on the seat, facing the sea', () => {
  const C = plan.filter((q) => q.t === 'beachchair'), S = sitters(C, () => 2); assert.ok(S.length > C.length * 0.55 && S.length < C.length * 0.92, `${S.length} of ${C.length}`); for (const s of S) { assert.ok(Math.abs(s.y - 2 - SEAT.beachchair) < 1e-9); assert.ok(s.dx < -0.6); assert.ok(C.some((c) => Math.hypot(c.x - s.x, c.z - s.z) < 0.1)); }
});
test('the sand comes out of the map: beaches, not sandpits or bunkers, no holes', () => {
  const ring = [[0, 0], [400, 0], [400, 400], [0, 400]], hole = [[100, 100], [100, 200], [200, 200], [200, 100]], f = (subclass, rings = [ring]) => ({ type: 3, props: { class: 'sand', subclass }, rings }), frame = { toLocal: (lat, lon) => ({ x: lon * 1e5, z: -lat * 1e5 }) };
  const t = (features) => [{ x: 8192, y: 8192, z: 14, layers: { landcover: { extent: 4096, features } } }]; assert.equal(beachesFromTiles(t([f('beach', [ring, hole]), f('sand'), { ...f('beach'), type: 2 }]), frame, 1e6).length, 1); assert.equal(beachesFromTiles(null, frame, 100).length, 0); assert.equal(beachesFromTiles(t([]), frame, 100).length, 0);
});
