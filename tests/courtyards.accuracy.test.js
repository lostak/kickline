// What stands behind the buildings of the app's city (courtyards.js): only on open ground, out of everybody's way, as solid as it looks,
// the same for everyone, and cheap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { courtyards, COURT, CHIPS, CLEAR } from '../src/courtyards.js';
import { kindAt } from '../src/lots.js';
import { KIT, corners, dressSolids, streetNear } from '../src/dressing.js';
import { dressMeshes, dressTiles } from '../src/dressview.js';
import { SIDEWALK_W } from '../src/streets.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { World } from '../src/world.js';
import * as THREE from '../vendor/three.module.min.js';

const { world: W, town: T, blocks } = createCity(), D = T.dressing.filter((q) => q.back), near = streetNear(T.roads), of = (t) => D.filter((q) => q.t === t), NEW = ['picnic', 'grow', 'dumpster', 'swings', 'slide', 'hoop', 'court', 'chips'];
const rect = (q) => { const C = corners(q), X = C.map((p) => p.x), Z = C.map((p) => p.z); return [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]; }, hit = (a, b, m = 0) => a[0] < b[1] + m && a[1] > b[0] - m && a[2] < b[3] + m && a[3] > b[2] - m;

test('some of everything, and not too much of it', () => {
  const least = { picnic: 50, grow: 30, dumpster: 12, swings: 6, slide: 6, hoop: 5, court: 5, chips: 6, bench: 20, shed: 6 }; for (const [t, n] of Object.entries(least)) assert.ok(of(t).length >= n, `${t}: ${of(t).length}`);
  assert.ok(D.length < 330, `${D.length}`); assert.equal(of('hoop').length, of('court').length); assert.equal(of('slide').length, of('chips').length); assert.equal(of('swings').length, of('chips').length);
});

test('nothing stands on a street, in a house, on a park, round a tree, in a car or in another thing', () => {
  const cars = T.cars.map((c) => ({ x: c.x, z: c.z, r: 1 }));
  for (const q of D) {
    const A = rect(q), e = near(q.x, q.z), lies = q.t === 'court' || q.t === 'chips';
    if (e) assert.ok(corners(q).every((p) => { const n = near(p.x, p.z); return !n || n.d > n.r.hw + SIDEWALK_W; }), `${q.t} on a sidewalk`);
    for (const b of blocks.near) assert.ok(!hit(A, [b.x - b.sx / 2, b.x + b.sx / 2, b.z - b.sz / 2, b.z + b.sz / 2], q.t === 'dumpster' ? 0.2 : 1.5), `${q.t} at house ${b.id}`);
    for (const s of [...W.spots, ...W.pockets]) assert.ok(!hit(A, s.bounds, 1), `${q.t} on ${s.id}`);
    for (const t of T.trees) assert.ok(!hit(A, [t.x, t.x, t.z, t.z], 0.6), `${q.t} round a tree`); for (const c of cars) assert.ok(!hit(A, [c.x, c.x, c.z, c.z], 0.9), `${q.t} in a car`);
    for (const o of T.dressing) if (o !== q && !(lies || o.t === 'court' || o.t === 'chips')) assert.ok(!hit(A, rect(o), 0.3), `${q.t} in ${o.t}`);
    assert.ok(!CLEAR.has(q.back), 'the story needs that square');
  }
});

test('each on its own ground: courts on brick, gardens and playgrounds on lawns; a court has its hoop inside the line, a playground its swings on the chips', () => {
  const plan = W.lots, P = new Map(plan.parcels.map((p) => [`${p.i}:${p.j}`, p]));
  for (const q of D) if (q.t !== 'dumpster') { const p = P.get(q.back); assert.equal(p.kind, q.t === 'court' || q.t === 'hoop' ? 'court' : ['picnic', 'grow', 'shed', 'chips', 'swings', 'slide'].includes(q.t) ? 'lawn' : p.kind, q.t); }
  for (const [t, on] of [['hoop', 'court'], ['swings', 'chips'], ['slide', 'chips']]) for (const q of of(t)) { const A = rect(q), B = rect(of(on).find((o) => o.back === q.back)); assert.ok(A[0] >= B[0] && A[1] <= B[1] && A[2] >= B[2] && A[3] <= B[3], t); }
  // no grass comes up through the chips and the beds, and there is some beside them
  for (const q of [...of('chips'), ...of('grow')]) assert.notEqual(kindAt(plan, q.x, q.z), 'lawn');
  for (const q of of('picnic')) assert.equal(kindAt(plan, q.x, q.z), 'lawn');
  for (const q of of('dumpster')) assert.notEqual(blocks.near.find((b) => `b${b.id}` === q.back).kind, 'shop', 'not in front of a shop window');
});

test('a real basketball court: the ring is 3.05 m up, over the arc and the key, and the lines are inside the paint', () => {
  const T1 = dressTiles([{ t: 'court', x: 0, z: 0, yaw: 0, k: 0.3 }])[0].T; for (let i = 0; i < T1.pos.length; i += 3) { assert.ok(Math.abs(T1.pos[i]) <= COURT.w / 2 + 1e-6 && Math.abs(T1.pos[i + 2]) <= COURT.d / 2 + 1e-6); assert.ok(T1.pos[i + 1] > 0.015 && T1.pos[i + 1] < 0.04); }
  const H = dressTiles([{ t: 'hoop', x: 0, z: 0, yaw: 0, k: 0.3 }])[0].T; let ring = 0; for (let i = 0; i < H.pos.length; i += 3) { const [x, y, z] = H.pos.slice(i, i + 3), r = Math.hypot(x, z - (COURT.ring - 0.35)); if (Math.abs(y - 3.05) < 0.03 && r < 0.26) { ring++; assert.ok(r > 0.2); } }
  assert.ok(ring >= 80, `${ring}`); assert.ok(CHIPS.w > KIT.swings.w + KIT.slide.w + 2);
});

test('nothing is drawn below the ground or sticks out of what you bump into, and every face looks out', () => {
  for (const t of [...NEW, 'bins', 'pallets']) for (const k of [0.02, 0.3, 0.52, 0.7, 0.99]) {
    const K = KIT[t], P = dressTiles([{ t, x: 0, z: 0, yaw: 0, k }])[0].T, n = P.idx.length / 3; assert.ok(n < 560, `${t}: ${n} triangles`);
    for (let i = 0; i < P.pos.length; i += 3) { const [x, y, z] = P.pos.slice(i, i + 3); assert.ok(y > -0.001, `${t} ${y} below the ground`); if (y < 1.6) assert.ok(Math.abs(x) <= K.w / 2 + 0.11 && Math.abs(z) <= K.d / 2 + (t === 'slide' ? 0.35 : 0.11), `${t} sticks out: ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`); assert.ok(y <= K.h + ({ hoop: 0.5, grow: 0.9 }[t] || 0.25), `${t}: ${y}`); }
    for (let i = 0; i < P.nor.length; i += 3) assert.ok(Math.abs(Math.hypot(...P.nor.slice(i, i + 3)) - 1) < 0.02, `${t}: a normal`);
    for (let i = 0; i < n; i++) { const v = [0, 1, 2].map((c) => P.pos.slice(P.idx[i * 3 + c] * 3, P.idx[i * 3 + c] * 3 + 3)), e = v[1].map((q, c) => q - v[0][c]), f = v[2].map((q, c) => q - v[0][c]), m = P.nor.slice(P.idx[i * 3] * 3, P.idx[i * 3] * 3 + 3), d = (e[1] * f[2] - e[2] * f[1]) * m[0] + (e[2] * f[0] - e[0] * f[2]) * m[1] + (e[0] * f[1] - e[1] * f[0]) * m[2]; assert.ok(d > -1e-9, `${t} (${k}): triangle ${i} faces in`); }
  }
});

test('solid where it is drawn and nowhere else, at every quarter turn: table and seats, the tower, the slide as steep as it looks, air under the swings', () => {
  for (const yaw of [0, 1, 2, 3].map((n) => n * Math.PI / 2)) {
    const at = (t) => { const S = dressSolids([{ t, x: 5, z: -3, yaw, k: 0.4 }]), w = new World([], { size: 40, extra: S.features }), c = Math.cos(yaw), s = Math.sin(yaw); return (a, b) => +w.height(5 + a * c + b * s, -3 - a * s + b * c).toFixed(3); };
    let h = at('picnic'); assert.deepEqual([h(0, 0), h(0.5, 0.63), h(0.5, -0.63), h(0, 0.44), h(0, 0.9)], [0.74, 0.44, 0.44, 0, 0]);
    h = at('swings'); assert.deepEqual([h(1.79, 0.4), h(-1.79, -0.4), h(0, 0), h(0.7, 0.5)], [2.2, 2.2, 0, 0]);
    h = at('slide'); assert.equal(h(0, -1.4), 2.3); assert.ok(Math.abs(h(0, 0.5) - (1.15 + 0.24) / 2) < 0.002, `${h(0, 0.5)}`); assert.ok(h(0, -0.7) > 1.08 && h(0, 1.7) < 0.3); assert.equal(h(0.5, 0.5), 0); assert.equal(h(0, 1.9), 0);
    assert.equal(at('court')(1, 1), 0); assert.equal(at('chips')(1, 1), 0); assert.equal(at('hoop')(0, 0), 3.6); assert.equal(at('hoop')(0, 0.6), 0);
  }
});

test('a table, a garden bed and a dumpster can be ground', () => {
  for (const [t, side, pop] of [['picnic', 0.38, 1], ['grow', KIT.grow.d / 2, 1]]) {
    const S = dressSolids([{ t, x: 0, z: 0, yaw: Math.PI / 2, k: 0.4 }]), w = new World([], { size: 60, extra: S.features, rails: S.rails }); assert.equal(S.rails.length, 2, t);
    if (t === 'picnic') { assert.ok(S.rails.every((r) => r.pts.every((p) => Math.abs(p[1] - 0.74) < 1e-9))); continue; }
    const s = createSkater(w, { x: side + 0.12, z: -7, yaw: 0, speed: 6.5 }); let on = null; for (let i = 0; i < 300 && !on; i++) { const inp = emptyInput(); if (s.pos.z > -5.8 && s.pos.z < -3.7) inp.ollie = true; step(w, s, inp, 1 / 120); on = s.grind && s.grind.rail; } assert.ok(on && S.rails.includes(on), `${t}: on its edge`);
  }
  assert.equal(dressSolids([{ t: 'dumpster', x: 0, z: 0, yaw: 0, k: 0.4 }]).rails.length, 2);
});

test('the same for everyone, whatever order the houses come in; cheap; and what lies flat throws no shadow on itself', () => {
  assert.deepEqual(createCity().town.dressing.filter((q) => q.back), D);
  const n = dressTiles(D).reduce((a, q) => a + q.T.idx.length / 3, 0); assert.ok(n < 56000, `${n} triangles`);
  const M = dressMeshes(D, () => 0, new THREE.MeshBasicMaterial()), flat = M.filter((m) => !m.castShadow); assert.ok(flat.length >= 5 && flat.length < 20, `${flat.length}`); for (const m of flat) { m.geometry.computeBoundingBox(); assert.ok(m.geometry.boundingBox.max.y < 0.1); }
  assert.deepEqual(courtyards(), []);
});
