// Who watches an Open (crowd.js): off the concrete, on free ground, facing you, hands up for something big; the judges at a table that fits
import test from 'node:test';
import assert from 'node:assert/strict';
import { CROWD, Crowd, DESK, deskAt, edgeOf, judgesAt, standers, wow } from '../src/crowd.js';
import { STOPS } from '../src/tour.js';
import { makeBlocker } from '../src/canopy.js';
import { pointInPoly } from '../src/geo.js';
import { parkOf } from './tourbot.js';

const square = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, z]) => ({ x, z })), yes = () => true, far = (P, x, z) => Math.min(...edgeOf(P).map((e) => Math.hypot(e.x - x, e.z - z)));
test('the edge as a walk: outward is outward, whichever way round the park is drawn', () => {
  for (const P of [square(10), square(10).reverse()]) { const E = edgeOf(P, 0.5); assert.ok(Math.abs(E.length - 160) <= 4); for (const e of E) { assert.ok(!pointInPoly(e.x + e.nx * 0.5, e.z + e.nz * 0.5, P) && pointInPoly(e.x - e.nx * 0.5 + 1e-3 * -Math.sign(e.x), e.z - e.nz * 0.5 + 1e-3 * -Math.sign(e.z), P) || Math.abs(Math.abs(e.x) - Math.abs(e.z)) < 0.6); assert.ok(Math.abs(Math.hypot(e.nx, e.nz) - 1) < 1e-9); } }
});
test('they stand 0.9 to 1.9 m off the park, an arm apart, the same ones every time, and not where something else is', () => {
  const P = square(20), A = standers('venice', P, yes); assert.ok(A.length > 20 && A.length <= CROWD.all, String(A.length)); assert.deepEqual(A, standers('venice', P, yes)); assert.notDeepEqual(A.map((w) => w.x), standers('livi', P, yes).map((w) => w.x));
  for (const [i, w] of A.entries()) { assert.ok(!pointInPoly(w.x, w.z, P)); const d = far(P, w.x, w.z); assert.ok(d > 0.6 && d < CROWD.off[1] + 0.05, String(d)); for (const o of A.slice(0, i)) assert.ok(Math.hypot(o.x - w.x, o.z - w.z) > 0.6); assert.ok(pointInPoly(w.x + w.dx * 3, w.z + w.dz * 3, square(21.5))); }
  assert.ok(standers('venice', P, (x) => x < 0).every((w) => w.x < 0)); assert.deepEqual(standers('venice', P, () => false), []);
});
test('the table: on the free stretch nearest the start but not at it, its front to the park, the five behind it', () => {
  const P = square(20), start = { x: 0, z: -18 }, D = deskAt(P, start, (x, z) => !pointInPoly(x, z, P)); assert.ok(D.d >= DESK.near && D.d < DESK.near + 2); assert.ok(pointInPoly(D.x + Math.sin(D.yaw) * 4, D.z + Math.cos(D.yaw) * 4, P), 'faces the park'); assert.equal(D.seats.length, 5);
  for (const [x, z] of D.seats) { assert.ok(!pointInPoly(x, z, P)); assert.ok((x - D.x) * Math.sin(D.yaw) + (z - D.z) * Math.cos(D.yaw) < -DESK.d / 2, 'behind it'); } assert.equal(deskAt(P, start, () => false), null);
  const J = judgesAt(D, () => 2); assert.ok(J.every((w) => w.sit && w.judge && Math.abs(w.y - 2 - DESK.seat) < 1e-9)); for (const w of standers('kona', P, yes, () => 0, D)) assert.ok(Math.hypot(w.x - D.x, w.z - D.z) > DESK.w / 2 + 1);
});
test('they turn with you no quicker than people do, and put their hands up for something big, the nearer the more', () => {
  const P = square(20), C = new Crowd({ id: 'denver', poly: P, start: { x: 0, z: 0 }, free: (x, z) => !pointInPoly(x, z, P), quality: 'high' }), you = { x: 5, z: 5 }; for (let i = 0; i < 240; i++) C.step(1 / 60, you); assert.ok(C.list.length <= CROWD.most.high && C.list.filter((w) => w.judge).length === 5);
  for (const w of C.list) if (!w.sit) { const l = Math.hypot(you.x - w.x, you.z - w.z); assert.ok((w.dx * (you.x - w.x) + w.dz * (you.z - w.z)) / l > 0.99); } const a = C.list.find((w) => !w.sit), was = Math.atan2(a.dx, a.dz); C.step(0.1, { x: -a.x * 9, z: a.z * 9 }); const turned = Math.abs(Math.atan2(Math.sin(Math.atan2(a.dx, a.dz) - was), Math.cos(Math.atan2(a.dx, a.dz) - was))); assert.ok(turned <= CROWD.turn * 0.1 + 1e-9);
  assert.equal(C.cheer(0, you), 0); assert.ok(C.list.every((w) => w.alarm === 0)); const few = C.cheer(0.3, you), many = C.cheer(1, you); assert.ok(many > few && many > C.list.length * 0.5, `${few} ${many}`); let top = 0, hop = 0; for (let i = 0; i < 60; i++) { C.step(1 / 60, you); top = Math.max(top, ...C.list.map((w) => w.alarm)); hop = Math.max(hop, ...C.list.map((w) => w.y - w.foot)); } assert.ok(top > 0.95 && hop > 0.05 && hop < DESK.seat + 0.01); for (let i = 0; i < 400; i++) C.step(1 / 60, you); assert.ok(C.list.every((w) => w.alarm === 0 && (w.sit || w.y === w.foot)), 'and down again');
  assert.equal(wow(300), 0); assert.ok(wow(700) > 0.05 && wow(1400) > wow(700)); assert.equal(wow(9000), 1); assert.equal(wow(1000, true), 0); assert.ok(wow(4000, true) > 0.3);
  const L = new Crowd({ id: 'denver', poly: P, start: { x: 0, z: 0 }, free: yes, quality: 'low' }); L.step(0.1, you); assert.ok(L.list.length <= CROWD.most.low && L.list.length > 5);
});
test('at every park of the tour there is room for a crowd, and at nearly all for the table', { timeout: 120000 }, () => {
  let desks = 0; for (const q of STOPS) {
    const L = parkOf(q.id).level, geo = L.geo || L, W = L.world, solid = makeBlocker({ polys: [geo.poly, ...(geo.buildings || []).map((b) => b.pts)], segs: (geo.roads || []).flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + 0.5 }))) });
    const C = new Crowd({ id: q.id, poly: geo.poly, start: L.spot.start, free: (x, z) => !solid(x, z) && Math.abs(W.height(x + 0.5, z) - W.height(x - 0.5, z)) < 0.3, ground: (x, z) => W.height(x, z) }); assert.ok(C.all.length >= 12, `${q.id}: ${C.all.length}`); for (const w of C.all) assert.ok(!pointInPoly(w.x, w.z, geo.poly), q.id); if (C.desk) desks++; else console.log('no table at', q.id);
  } assert.ok(desks >= STOPS.length - 3, String(desks));
});
