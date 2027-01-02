// What stands round a real park (parkside.js): off the concrete, out of the way in and of everything there, benches that look at the park; and the
// board's picture (parkboard.js): the name as large as it fits, and a plan that is the park from above with north up
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { SIDE, inItem, parkside, waysIn } from '../src/parkside.js';
import { BOARD, nameLines, planFit } from '../src/parkboard.js';
import { KIT, corners } from '../src/dressing.js';
import { dressTiles } from '../src/dressview.js';
import { sitters } from '../src/hangout.js';
import { deskAt, edgeOf } from '../src/crowd.js';
import { makeFrame, pointInPoly } from '../src/geo.js';
import { toWay } from '../src/townways.js';
import { parkOf } from './tourbot.js';

const square = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, z]) => ({ x, z })), off = (P) => (x, z) => !pointInPoly(x, z, P), toPark = (P, x, z) => Math.min(...edgeOf(P).map((e) => Math.hypot(e.x - x, e.z - z)));
const walk = { hw: 1, pts: [{ x: 60, z: 5 }, { x: 15, z: 5 }] }, P = square(20), plain = (o = {}) => parkside({ poly: P, paths: [walk], start: { x: 0, z: 0 }, ok: off(P), ...o });
test('people walk in where a path meets the park, the nearest to the start first; without one, from the nearest street', () => {
  const G = waysIn(P, { paths: [walk], start: { x: 0, z: 0 } }); assert.equal(G.length, 1); assert.ok(Math.hypot(G[0].x - 20, G[0].z - 5) < 1.2, JSON.stringify(G[0]));
  const two = waysIn(P, { paths: [walk, { hw: 1, pts: [{ x: -3, z: -80 }, { x: -3, z: -18 }] }], start: { x: -3, z: -12 } }); assert.equal(two.length, 2); assert.ok(Math.abs(two[0].z + 20) < 0.01 && two[0].far < two[1].far);
  const road = waysIn(P, { roads: [{ hw: 3, pts: [{ x: -60, z: 32 }, { x: 60, z: 32 }] }], start: { x: 0, z: 0 } }); assert.equal(road.length, 1); assert.ok(Math.abs(road[0].z - 20) < 0.01);
});
test('round a plain square: a board and a rack by the way in, benches evenly along the edge that look at the concrete, a bin beside some', () => {
  const S = plain(), of = (t) => S.items.filter((q) => q.t === t), g = S.gates[0], B = of('parkbench'); assert.equal(of('parkboard').length, 1); assert.equal(S.board, of('parkboard')[0]); assert.equal(of('rack').length, 1); assert.ok(B.length >= 7 && B.length <= SIDE.benches, String(B.length)); assert.ok(S.bins.length >= 2);
  for (const q of [S.board, of('rack')[0]]) { const d = Math.hypot(q.x - g.x, q.z - g.z); assert.ok(d > SIDE.way + KIT[q.t].w / 2 && d < 13, `${q.t} ${d}`); }
  for (const q of S.items) { for (const c of corners(q)) { assert.ok(!pointInPoly(c.x, c.z, P), `${q.t} on the concrete`); assert.ok(toWay(walk, c.x, c.z) > walk.hw + SIDE.clear - 0.01, `${q.t} in the way`); } const d = toPark(P, q.x, q.z); assert.ok(d > 1 && d < 2.2, `${q.t} ${d}`); }
  for (const q of B) assert.ok(pointInPoly(q.x + Math.sin(q.yaw) * 4, q.z + Math.cos(q.yaw) * 4, square(20.5)), 'it looks at the park'); assert.ok(!pointInPoly(S.board.x + Math.sin(S.board.yaw) * 3, S.board.z + Math.cos(S.board.yaw) * 3, P), 'the board looks at who comes');
  for (const [i, a] of S.items.entries()) for (const b of S.items.slice(i + 1)) assert.ok(corners(a).every((c) => !inItem(b, c.x, c.z, 0.3)), `${a.t} at ${b.t}`); for (const b of S.bins) assert.ok(S.items.every((q) => !inItem(q, b.x, b.z, 0.4)));
  assert.deepEqual(plain(), S, 'the same every time');
});
test('it keeps off what stands there, steep ground and the place of the judges\' table', () => {
  const keep = Array.from({ length: 12 }, (_, i) => ({ x: -20 + i * 4, z: 21.5, r: 1 })), S = plain({ keep }); for (const q of S.items) for (const k of keep) assert.ok(corners(q).every((c) => Math.hypot(c.x - k.x, c.z - k.z) > k.r + 0.2));
  const hill = plain({ height: (x) => (x < -20 ? (-20 - x) * 0.6 : 0) }); assert.ok(hill.items.every((q) => q.x > -20.1)); assert.ok(hill.items.length > 4); assert.deepEqual(plain({ ok: () => false }), { ...S, items: [], bins: [], board: null, gates: S.gates });
  const D = deskAt(P, { x: 0, z: 0 }, off(P)), N = plain(); assert.ok(N.items.every((q) => Math.hypot(q.x - D.x, q.z - D.z) > 3.5)); assert.ok(N.items.every((q) => Math.hypot(q.x, q.z) > SIDE.start));
});
test('who sits on them looks at the park, on the seat; and each is drawn no higher than it is solid', () => {
  const S = plain(), F = sitters(S.items, () => 0, 0); assert.ok(F.length >= 2); for (const w of F) { assert.equal(w.y, 0.46); assert.ok(pointInPoly(w.x + w.dx * 5, w.z + w.dz * 5, P)); }
  for (const t of ['parkbench', 'parkboard']) { const [{ T }] = dressTiles([{ t, x: 0, z: 0, yaw: 0, k: 0.3 }]), X = T.pos.filter((_, i) => i % 3 === 0), Y = T.pos.filter((_, i) => i % 3 === 1); const K = KIT[t], top = K.parts ? Math.max(...K.parts.map((p) => p[4])) : K.h; assert.ok(Math.abs(Math.max(...Y) - top) < 0.05, `${t} ${Math.max(...Y)}`); assert.ok(Math.max(...X) <= K.w / 2 + 0.26); assert.ok(T.idx.length / 3 < 260, `${t}: ${T.idx.length / 3}`); }
  assert.ok(BOARD.y + BOARD.h < 2 && BOARD.w < KIT.parkboard.w);
});
const IDS = readdirSync(new URL('../data/places/', import.meta.url)).map((f) => f.replace('.json', '')).filter((id) => JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url))) && !/^(millstreet|ndsm|roosevelt)$/.test(id));
test('at every real park: nothing on the concrete, in a building, on a street or round the start; nearly all have their board and places to sit', { timeout: 200000 }, () => {
  let boards = 0, seats = 0, n = 0; for (const id of IDS.filter((_, i) => i % 2 === 0)) {
    const L = parkOf(id).level, W = L.world, D = L.dress([], [], [], null, true), own = D.filter((q) => q.t === 'parkbench' || q.t === 'parkboard'), st = L.spot.start; n++; boards += own.some((q) => q.t === 'parkboard'); seats += own.filter((q) => q.t === 'parkbench').length >= 3;
    for (const q of own) { assert.ok(Math.hypot(q.x - st.x, q.z - st.z) > SIDE.start, id); for (const c of corners(q)) { assert.ok(!pointInPoly(c.x, c.z, L.poly), `${id}: ${q.t} on the concrete`); assert.ok(!L.buildings.some((b) => !(b.h0 > 2.5) && pointInPoly(c.x, c.z, b.pts)), `${id}: ${q.t} in a house`); assert.ok(!L.roads.some((r) => toWay(r, c.x, c.z) < r.hw), `${id}: ${q.t} on the street`); } assert.ok(W.height(q.x, q.z) - (W.base ? W.base(q.x, q.z) : 0) > 0.4, `${id}: you meet the ${q.t}`); }
  } assert.ok(boards >= n - 2, `${boards} of ${n}`); assert.ok(seats >= n - 2, `${seats} of ${n}`);
});
test('the name on the board: as large as it goes, whole words, at most three lines', () => {
  const m = (t) => t.length * 60; assert.deepEqual(nameLines('Kona', 480, 300, m).lines, ['Kona']); const N = nameLines('Lee & Joe Jamail Skatepark', 480, 300, m); assert.equal(N.lines.join(' '), 'Lee & Joe Jamail Skatepark'); assert.ok(N.lines.length <= 3); for (const t of N.lines) assert.ok((m(t) * N.px) / 100 <= 480.01); assert.ok(N.lines.length * N.px * 1.08 <= 300.01);
  const one = nameLines('Lee & Joe Jamail Skatepark', 480, 50, m); assert.ok(N.px > one.px); assert.equal(nameLines('', 480, 300, m).lines.length, 1);
});
test('the plan: the park from above, all of it in its box, north up, and back again', () => {
  for (const rot of [0, 0.7, -2.2]) { const F = makeFrame(40, -105, rot), poly = [[-30, -12], [30, -12], [34, 9], [-28, 14]].map(([x, z]) => ({ x, z })), V = planFit(poly, rot, 480, 499);
    for (const p of poly) { const [u, v] = V.to(p.x, p.z), [x, z] = V.from(u, v); assert.ok(u > 20 && u < 460 && v > 20 && v < 479, `${u} ${v}`); assert.ok(Math.hypot(x - p.x, z - p.z) < 1e-6); }
    const a = F.toLocal(40, -105), b = F.toLocal(40.0002, -105), e = F.toLocal(40, -104.9998), A = V.to(a.x, a.z), B = V.to(b.x, b.z), E = V.to(e.x, e.z); assert.ok(B[1] < A[1] - 5 && Math.abs(B[0] - A[0]) < 0.1, 'north is up'); assert.ok(E[0] > A[0] + 5 && Math.abs(E[1] - A[1]) < 0.1, 'east is right');
  }
});
