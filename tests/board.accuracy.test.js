// The skateboard's shapes (src/board.js) and the rounder clothes (src/rider.js fuller): whole, the right size, joined up, and where the ride has them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK, TRUCK, boardGeo, halfAt, liftAt } from '../src/board.js';
import { SHOE, SKULL, TORSO, TONE, along, fuller, loft, riderGeo } from '../src/rider.js';
import { MATTER } from '../src/matter.js';

const at = (g, i) => [0, 1, 2].map((k) => g.attributes.position.array[i * 3 + k]), all = (g) => Array.from({ length: g.attributes.position.count }, (_, i) => at(g, i));
const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };
const volume = (g, from = 0, n = g.index.count) => { const I = g.index.array; let v = 0; for (let i = from; i < from + n; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(g, I[i + k])); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return v; };
// every edge is shared by two triangles, corners told by where they are
const closed = (g) => { const id = new Map(), key = (i) => { const k = at(g, i).map((v) => Math.round(v * 1e6)).join(); if (!id.has(k)) id.set(k, id.size); return id.get(k); }, E = new Map(), I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = [0, 1, 2].map((k) => key(I[i + k])); if (new Set(t).size < 3) continue; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], e = `${a},${b}`; E.set(e, (E.get(e) || 0) + 1); } } for (const [e, n] of E) { const [a, b] = e.split(','); if (E.get(`${b},${a}`) !== n) return e; } return true; };

test('the deck: as long and wide as the one the ride rests on, twelve millimetres of wood, closed all round and facing outwards', () => {
  const g = boardGeo.deck(), b = box(g); assert.equal(closed(g), true);
  assert.ok(Math.abs(b.max.z - 0.4) < 1e-6 && Math.abs(b.min.z + 0.4) < 1e-6 && Math.abs(b.max.x - 0.11) < 1e-6 && Math.abs(b.min.x + 0.11) < 1e-6);
  // about its plan times its thickness
  let plan = 0; for (let i = 0; i < 4000; i++) plan += 2 * halfAt(-0.4 + (i + 0.5) * 0.0002) * 0.0002; const want = plan * (DECK.TOP - DECK.UNDER); assert.ok(Math.abs(volume(g) / want - 1) < 0.03, `${volume(g)} ${want}`);
  // the feet stand on its top in the middle: 0.111 over the ground, as they always have
  const mid = all(g).filter((p) => Math.abs(p[2]) < 1e-9 && Math.abs(p[0]) < 1e-9).map((p) => p[1]); assert.ok(Math.abs(Math.max(...mid) + DECK.Y - 0.111) < 1e-9);
});

test('nose and tail: cut round, not square, and rising smoothly to where the old ones ended', () => {
  assert.equal(halfAt(0), DECK.W); assert.equal(halfAt(0.4), 0); assert.ok(halfAt(0.39) > 0.03 && halfAt(0.39) < 0.06);
  let slope = 0; for (let z = 0; z < 0.4; z += 0.001) { const s = (liftAt(z + 0.001) - liftAt(z)) / 0.001; assert.ok(s >= slope - 1e-9 && s - slope < 0.0131, `no crease at ${z}`); slope = s; assert.equal(liftAt(z), liftAt(-z)); assert.ok(halfAt(z + 0.001) <= halfAt(z)); }
  assert.ok(Math.abs(liftAt(0.4) - 0.0545) < 0.006); assert.equal(liftAt(TRUCK.Z), 0, 'flat where the trucks are bolted on');
});

test('what each part of it is painted with: the picture underneath, maple and a dyed ply round the edge, grip on top', () => {
  const g = boardGeo.deck(), I = g.index.array, uv = g.attributes.uv.array, tone = (i) => Math.floor(uv[i * 2] * 4); assert.deepEqual(g.groups.map((q) => q.materialIndex), [0, 1, 2]); assert.equal(g.groups.reduce((n, q) => n + q.count, 0), I.length);
  const under = g.groups[2]; for (let i = under.start; i < under.start + under.count; i++) { const p = at(g, I[i]); assert.ok(Math.abs(uv[I[i] * 2] - (p[0] / 0.11 + 1) / 2) < 1e-6 && Math.abs(uv[I[i] * 2 + 1] - (p[2] / 0.4 + 1) / 2) < 1e-6, 'the picture lies as it did'); }
  const n = g.attributes.normal.array; let grip = 0, maple = 0; for (let i = g.groups[1].start; i < under.start; i++) { const k = I[i], up = n[k * 3 + 1]; if (tone(k) === TONE.ink) { grip++; assert.ok(up > -0.3, 'grip only on top'); } else { assert.equal(tone(k), TONE.pale); maple++; assert.ok(Math.abs(up) < 0.6, 'maple only at the edge'); } } assert.ok(grip && maple);
  for (let i = under.start; i < under.start + under.count; i++) assert.ok(n[I[i] * 3 + 1] < -0.7, `${n[I[i] * 3 + 1]}`);
});

test('the trucks: bolted to the wood, their wheels on the ground, nothing through the deck or sideways out from under it', () => {
  for (const k of [1, -1]) {
    const base = boardGeo.base(k), hang = boardGeo.hanger(k), rub = boardGeo.rubber(k); for (const g of [base, hang, rub]) assert.ok(volume(g) > 0);
    const wood = DECK.Y + DECK.UNDER, low = all(base).filter((p) => p[1] < 0.105); assert.ok(Math.abs(Math.max(...low.map((p) => p[1])) - wood) < 1e-6, 'the plate meets the wood'); assert.ok(Math.max(...all(hang).map((p) => p[1])) < wood); assert.ok(Math.max(...all(rub).map((p) => p[1])) < wood);
    const heads = all(base).filter((p) => p[1] > 0.105); assert.ok(heads.length && Math.max(...heads.map((p) => p[1])) - (DECK.Y + DECK.TOP) < 0.002, 'the bolts hardly stand out of the grip'); assert.ok(Math.abs(box(hang).max.x) < 0.118);
    // the other truck is this one turned about
    const A = all(boardGeo.hanger(1)).map((p) => p[2]), B = all(boardGeo.hanger(-1)).map((p) => p[2]); assert.ok(Math.abs(Math.max(...A) + Math.min(...B)) < 1e-6 && Math.abs(Math.min(...A) + Math.max(...B)) < 1e-6);
    // the kingpin's lean stays over the ground
    assert.ok(Math.min(...all(base).map((p) => p[1])) > 0.015);
  }
  const w = boardGeo.wheel(), R = all(w).map((p) => Math.hypot(p[1], p[2])); assert.ok(volume(w) > 0); assert.ok(Math.abs(Math.max(...R) - TRUCK.R) < 1e-6, 'as big as it rolls (WHEEL_R)'); assert.ok(TRUCK.AXLE - TRUCK.R < 0 && TRUCK.AXLE - TRUCK.R > -0.003);
  assert.ok(Math.min(...R) > 0.0111, 'a hole for the bearing'); assert.ok(TRUCK.WHEEL + box(w).max.x < 0.1165, 'the axle comes out of it'); assert.ok(MATTER.urethane && MATTER.aluminum);
});

test('rows between rows go through every one given and never swing past the two they lie between', () => {
  for (const T of [TORSO, SKULL, SHOE]) for (const n of [2, 3]) {
    const F = fuller(T, n); assert.equal(F.length, (T.length - 1) * n + 1); T.forEach((r, i) => r.forEach((v, c) => assert.ok(Math.abs(F[i * n][c] - v) < 1e-12)));
    F.forEach((r, i) => { const a = T[Math.floor(i / n)], b = T[Math.min(T.length - 1, Math.floor(i / n) + 1)]; r.forEach((v, c) => { const p = a[c] ?? 0, q = b[c] ?? 0; assert.ok(v >= Math.min(p, q) - 1e-9 && v <= Math.max(p, q) + 1e-9); }); if (i) assert.ok(r[0] > F[i - 1][0]); });
  }
});

test('the clothes are the same size with creases of a few millimetres; they still close, and still cover what they covered', () => {
  const plain = (rows, seg, o) => loft(rows, seg, o), size = (g) => { const b = box(g); return [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z]; };
  const was = { thigh: [0.182, 0.505, 0.174], shin: [0.16, 0.434, 0.16], upperArm: [0.136, 0.378, 0.128], foreArm: [0.112, 0.326, 0.111] };
  for (const [k, w] of Object.entries(was)) { const g = riderGeo[k](); size(g).forEach((v, i) => assert.ok(Math.abs(v - w[i]) < 0.009, `${k} ${i}: ${v} for ${w[i]}`)); assert.equal(closed(g), true, k); assert.ok(volume(g) > 0); }
  assert.equal(closed(riderGeo.seat()), true); assert.equal(closed(plain(fuller(TORSO), 28)), true);
  // the pocket and the strings still lie outside the hoodie they are on: the table they go by is the one it is cut from
  assert.ok(Math.abs(along(fuller(TORSO), 0.15) - along(TORSO, 0.15)) < 0.003);
});

test('the whole rider and board stay cheap to pose: under ten thousand points, drawn in the same few goes', () => {
  const two = ['upperArm', 'foreArm', 'thigh', 'shin', 'shoe', 'sole'], one = ['skull', 'nose', 'whites', 'dark', 'brows', 'hair', 'neck', 'hoodie', 'strings', 'seat']; let n = 0;
  for (const k of two) n += 2 * riderGeo[k]().attributes.position.count; for (const k of one) n += riderGeo[k]().attributes.position.count; for (const s of [-1, 1]) n += riderGeo.hand(s).attributes.position.count + boardGeo.base(s).attributes.position.count + boardGeo.rubber(s).attributes.position.count + boardGeo.hanger(s).attributes.position.count; n += boardGeo.deck().attributes.position.count + 4 * boardGeo.wheel().attributes.position.count;
  assert.ok(n < 11500, `${n} points`);
});
