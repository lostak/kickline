// Power poles and wires: only where houses are, on the lamps' own spots, wires that touch both ends, hang free of the
// houses and high enough over the street.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EVERY, powerLines, POLE, WIRES, sagOf, hang, perchRows, PERCH } from '../src/powerlines.js';
import { wiresOf, wireGeometry, poleShape, ROOM } from '../src/powerview.js';
import { streetLamps, junctions } from '../src/streetscape.js';
import { newTrim } from '../src/trim.js';
import { Perched } from '../src/birdview.js';

const rect = (x, z, w, d) => [{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }];
// a small town: streets every 70 m both ways, a house every 18 m along each
function town({ h = 6.5, major = false } = {}) {
  const roads = [], buildings = [], C = [-140, -70, 0, 70, 140]; let id = 100;
  for (const c of C) for (const across of [0, 1]) roads.push({ id: id++, hw: 3.6, tags: { highway: major ? 'primary' : 'residential' }, walk: { left: true, right: true }, pts: [-190, 190].map((t) => (across ? { x: t, z: c } : { x: c, z: t })) });
  for (const c of C) for (let t = -180; t <= 180; t += 18) for (const s of [-1, 1]) { const x = c + s * 14; if (C.some((q) => Math.abs(t - q) < 15)) continue; buildings.push({ id: id++, h, pts: rect(x, t, 9, 11) }); }
  return { roads, buildings, lamps: streetLamps(roads, junctions(roads)), climate: 'mixed', region: 'na' };
}
const T = town(), W = powerLines(T), at = (k) => W.poles[k], len = ([a, b]) => Math.hypot(at(a).x - at(b).x, at(a).z - at(b).z), inside = (b, x, z) => x > b.pts[0].x && x < b.pts[1].x && z > b.pts[0].z && z < b.pts[2].z;

test('every pole is a lamp that stands there anyway, on a side street with houses', () => {
  assert.ok(W.poles.length > 25 && W.poles.length <= T.lamps.length, `${W.poles.length} of ${T.lamps.length}`); assert.equal(new Set(W.poles.map((p) => p.i)).size, W.poles.length);
  for (const p of W.poles) { const l = T.lamps[p.i]; assert.deepEqual([p.x, p.z, p.ax, p.az], [l.x, l.z, l.ax, l.az]); }
  const cans = W.poles.filter((p) => p.can).length; assert.ok(cans > 1 && cans < W.poles.length / 2, String(cans)); assert.deepEqual(powerLines(town()), W, 'the same for everybody');
  for (const o of [{ ...T, region: 'world' }, { ...T, climate: 'euro' }, town({ major: true }), town({ h: 24 }), { ...T, buildings: [] }, { ...T, lamps: [] }]) assert.equal(powerLines(o).poles.length, 0);
});

test('Rio, Addis and Bali have them over their side streets as well, a transformer on as many poles as the table says', () => {
  for (const climate of ['tropic', 'africa', 'isles']) {
    const Q = powerLines({ ...town({ h: 12 }), climate, region: 'world' }); assert.ok(Q.poles.length > T.lamps.length * 0.8 && Q.spans.length > Q.poles.length * 0.7 && Q.poles.every((p) => p.stone), climate);
    const cans = Q.poles.filter((p) => p.can).length / Q.poles.length; assert.ok(Math.abs(cans - EVERY[climate]) < 0.12, `${climate}: ${cans}`); assert.equal(powerLines({ ...town({ major: true }), climate, region: 'world' }).poles.length, 0);
  }
  for (const climate of ['med', 'luso', 'paris', 'nordic', 'london']) assert.equal(powerLines({ ...town(), climate, region: 'world' }).poles.length, 0, climate);
});

test('Japan and Korea hang them along any side street, between blocks of flats too, on concrete poles; not on the main road', () => {
  const jp = (o) => powerLines({ ...town(o), climate: 'asia', region: 'world' }), A = jp(), B = jp({ h: 20 }); assert.ok(A.poles.length > T.lamps.length * 0.8 && A.poles.every((p) => p.stone)); assert.equal(B.poles.length, A.poles.length); assert.ok(A.spans.length > 20);
  assert.equal(jp({ major: true }).poles.length, 0); assert.equal(jp({ h: 40 }).poles.length, 0); assert.ok(W.poles.every((p) => !p.stone));
});

test('wires go from pole to pole along a street, over crossings to the next one, never through a house', () => {
  assert.ok(W.spans.length > W.poles.length * 0.6, `${W.spans.length} spans, ${W.poles.length} poles`); assert.ok(W.spans.some(([a, b]) => at(a).line !== at(b).line), 'streets are tied together');
  assert.equal(new Set(W.spans.map(([a, b]) => `${Math.min(a, b)} ${Math.max(a, b)}`)).size, W.spans.length, 'none twice');
  for (const s of W.spans) { assert.ok(len(s) > 3 && len(s) < 74, String(len(s))); for (let t = 0.04; t < 0.96; t += 0.013) { const x = at(s[0]).x + (at(s[1]).x - at(s[0]).x) * t, z = at(s[0]).z + (at(s[1]).z - at(s[0]).z) * t; assert.ok(!T.buildings.some((b) => inside(b, x, z)), `over a house at ${x} ${z}`); } }
});

test('a wire down to a house ends on its wall, under its eaves, at most three from a pole and one to a house', () => {
  assert.ok(W.drops.length > 30, String(W.drops.length)); assert.equal(new Set(W.drops.map((d) => d.b.id)).size, W.drops.length); const load = {};
  for (const d of W.drops) { load[d.p] = (load[d.p] || 0) + 1; const [a, , c] = d.b.pts, on = Math.min(Math.abs(d.x - a.x), Math.abs(d.x - c.x), Math.abs(d.z - a.z), Math.abs(d.z - c.z)); assert.ok(on < 1e-6 && d.x >= a.x - 1e-6 && d.x <= c.x + 1e-6 && d.z >= a.z - 1e-6 && d.z <= c.z + 1e-6); assert.ok(d.h < d.b.h && d.h > d.b.h - 0.6); assert.ok(Math.hypot(d.x - at(d.p).x, d.z - at(d.p).z) < 24); }
  assert.ok(Math.max(...Object.values(load)) <= 3);
});

test('they hang: both ends where they are tied, lowest in the middle, clear of a truck, and gone over a hilltop', () => {
  const a = { x: 0, y: 10, z: 0 }, b = { x: 34, y: 12, z: 0 }, P = hang(a, b, sagOf(34), 10); assert.deepEqual([P[0], P[10]], [a, b]); assert.ok(Math.abs(P[5].y - (11 - 0.55)) < 1e-9);
  const wires = wiresOf(W, () => 0, () => 0, () => 0); assert.equal(wires.length, W.spans.length * WIRES.length + W.drops.length); let low = 99; for (const w of wires.slice(0, W.spans.length * WIRES.length)) for (const p of hang(w.a, w.b, w.sag, 12)) low = Math.min(low, p.y); assert.ok(low >= ROOM && low < POLE.cable, String(low));
  // side by side, not crossing: the two outer wires keep to their side of the cable
  for (let i = 0; i < W.spans.length; i++) { const [p, , q] = wires.slice(i * 5, i * 5 + 3), d = (u, v) => Math.hypot(u.x - v.x, u.z - v.z); assert.ok(d(p.a, q.a) + d(p.b, q.b) <= d(p.a, q.b) + d(p.b, q.a) + 1e-6); }
  assert.equal(wiresOf(W, () => 0, () => 0, () => 5).length, W.drops.length, 'none where the land comes up to it');
});

test('a town of them is a light thing to draw', () => {
  const wires = wiresOf(W, () => 0, () => 0), g = wireGeometry(wires); assert.equal(g.index.count / 3, wires.length * 12); assert.ok(Math.max(...g.index.array) < g.attributes.position.count);
  for (let i = 0; i < g.attributes.aDir.count; i += 7) assert.ok(Math.abs(Math.hypot(g.attributes.aDir.getX(i), g.attributes.aDir.getY(i), g.attributes.aDir.getZ(i)) - 1) < 1e-5);
  const S = newTrim(); poleShape(S, { x: 5, z: 9, ax: 1, az: 0, can: true }, 2, { h: 6.3, out: 1.6 }); assert.ok(S.idx.length / 3 <= 160, String(S.idx.length / 3)); const y = S.pos.filter((_, i) => i % 3 === 1); assert.ok(Math.abs(Math.max(...y) - (2 + POLE.h)) < 0.05 && Math.min(...y) < 2); assert.ok(S.pos.every(Number.isFinite));
  const L = newTrim(); poleShape(L, { x: 5, z: 9, ax: 1, az: 0, can: true }, 2, { h: 6.3, out: 1.6 }, true); assert.ok(L.idx.length / 3 < 80, String(L.idx.length / 3));
});

test('birds sit in rows on the thin wires, feet on them, looking across, the same ones for everybody', () => {
  const wires = wiresOf(W, () => 0, () => 0), R = perchRows(wires); assert.ok(R.length >= 3 && R.length < wires.length * 0.15, `${R.length} rows on ${wires.length} wires`); assert.deepEqual(perchRows(wires), R);
  for (const r of R) {
    assert.ok(r.birds.length >= 3 && r.birds.length <= PERCH.each[1]); const w = wires.find((q) => r.birds.every((b) => { const l = Math.hypot(q.b.x - q.a.x, q.b.z - q.a.z), t = Math.hypot(b.x - q.a.x, b.z - q.a.z) / l, p = hang(q.a, q.b, q.sag, 1000)[Math.round(t * 1000)]; return p && Math.hypot(p.x - b.x, p.z - b.z) < 0.05 && Math.abs(p.y + q.r - b.y) < 0.01; })); assert.ok(w && w.r < 0.02, 'all on one wire');
    const l = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z); r.birds.forEach((b, i) => { const along = Math.abs(Math.sin(b.yaw) * (w.b.x - w.a.x) + Math.cos(b.yaw) * (w.b.z - w.a.z)) / l; assert.ok(along < 0.3, `looks across: ${along}`); if (i) { const d = Math.hypot(b.x - r.birds[i - 1].x, b.z - r.birds[i - 1].z); assert.ok(d > 0.16 && d < 0.6, String(d)); } });
  }
  const v = new Perched(R); v.update(R[0].x, R[0].z); assert.ok(v.mesh.count >= R[0].birds.length && v.mesh.count <= PERCH.show * PERCH.each[1]); v.update(5000, 0); assert.equal(v.mesh.count, 0);
});
