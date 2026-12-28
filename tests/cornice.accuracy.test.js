// Brackets and dentils under old cornices: evenly spaced on the walls that stand free, under the overhang, and only the
// ones near you drawn, at the same cost in any town.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { wallRing, buildingLook, planWalls, MAT } from '../src/facade.js';
import { parapetInside, newTrim, crownEdge, corniceOf, parapetOf, bracketKind, BRACKET } from '../src/trim.js';
import { NEAR, Brackets, bracketGroup, bracketsNear, bracketShape } from '../src/brackets.js';

const box = (X, Z) => [{ x: X, z: Z }, { x: X + 18, z: Z }, { x: X + 18, z: Z + 12 }, { x: X, z: Z + 12 }];
function built(id, { h = 12, blank = null, works = null, X = 0, Z = 0 } = {}) {
  const b = { id, h, pts: box(X, Z), kind: 'apartments', works }, look = { ...buildingLook(b, 'city'), mat: MAT.brick, pitched: false }, para = parapetOf(b, look), plan = planWalls(b, look, { roof: h, para, blank });
  return { C: corniceOf(look, b, h, para), K: crownEdge(newTrim(), plan, look, b, h, para) };
}
const ids = Array.from({ length: 160 }, (_, i) => 1000 + i * 37), of = (k) => ids.filter((id) => bracketKind({ id }) === k), some = [...of('single').slice(0, 6), ...of('pair').slice(0, 6), ...of('dentil').slice(0, 6)];

test('every kind turns up, and some cornices stay plain', () => { for (const k of ['single', 'pair', 'dentil', null]) assert.ok(of(k).length > 12, `${k}: ${of(k).length}`); assert.equal(built(of(null)[0]).K.list.length, 0); });

test('they stand on the wall, under the overhang and inside the frieze', () => {
  for (const id of some) {
    const { C, K } = built(id); assert.ok(K.list.length > 20, `${id}: ${K.list.length}`);
    for (const q of K.list) {
      const out = Math.max(-q.x, q.x - 18, -q.z, q.z - 12); assert.ok(Math.abs(out - 0.05) < 1e-6 && out + q.out < C.o * 0.7 + 0.05, `${id}: ${out} + ${q.out} of ${C.o}`);
      assert.ok(q.y >= C.y && Math.abs(q.y + q.h - (C.top - 0.345)) < 1e-6 && q.h > 0.1, `${id}: ${q.y} + ${q.h}`);
      assert.ok(Math.abs(q.nx * (q.x - 9) / 9.05 + q.nz * (q.z - 6) / 6.05 - 1) < 1e-6, 'it faces out');
    }
  }
});

test('evenly spaced, near the gap they ask for, and none past a corner or against a neighbor', () => {
  const id = of('single')[0], xs = built(id).K.list.filter((q) => q.nz < -0.9).map((q) => q.x).sort((a, b) => a - b), gaps = xs.slice(1).map((v, i) => v - xs[i]); assert.ok(xs.length > 10);
  for (const g of gaps) assert.ok(Math.abs(g - gaps[0]) < 1e-6 && Math.abs(g - BRACKET.single.gap) < 0.15, String(g)); assert.ok(xs[0] > 0.2 && xs.at(-1) < 17.8);
  const side = built(id, { blank: (m) => m.z < 1 }).K.list; assert.ok(side.length && side.every((q) => q.nz > -0.9)); assert.equal(built(id, { works: { nx: 0, nz: 1, a: [0, 0] } }).K.list.length, 0);
  assert.equal(corniceOf({ mat: MAT.brick }, { id: 1, h: 60 }, 60, 1.4), null); assert.equal(corniceOf({ mat: MAT.brick }, { id: 1, h: 12 }, 12, 0), null);
});

const town = ids.map((id, i) => bracketGroup(built(id, { X: (i % 16) * 26, Z: Math.floor(i / 16) * 24 }).K)).filter((g) => g.list.length);
test('only the ones round you: nearest first, sinking into the wall far off, never more than the device can draw', () => {
  assert.ok(town.reduce((n, g) => n + g.list.length, 0) > 9000); const x = 200, z = 100, L = bracketsNear(town, x, z, 1e6), at = new Set(L.map((o) => o.q)); assert.ok(L.length > 300, String(L.length));
  for (const { q, k } of L) { const d = Math.hypot(q.x - x, q.z - z); assert.ok(d < NEAR.reach.high && k > 0 && k <= 1); if (d < NEAR.reach.high - NEAR.fade) assert.equal(k, 1); }
  for (const g of town) for (const q of g.list) { const dx = x - q.x, dz = z - q.z; if (Math.hypot(dx, dz) < NEAR.reach.high && dx * q.nx + dz * q.nz > 0) assert.ok(at.has(q), 'one you can see is missing'); }
  const few = bracketsNear(town, x, z, 200); assert.equal(few.length, 200); assert.ok(Math.max(...few.map(({ q }) => Math.hypot(q.x - x, q.z - z))) < NEAR.reach.high);
  assert.equal(bracketsNear(town, 5000, 0, 200).length, 0);
});

test('drawn where the list says, facing out, at most a few thousand triangles', () => {
  const g = bracketShape(), v = new Brackets(town, new THREE.MeshBasicMaterial(), 'high'), m = new THREE.Matrix4(), p = new THREE.Vector3(); assert.ok(NEAR.most.high * g.index.count / 3 <= 16000 && v.most <= NEAR.most.high);
  assert.ok(v.update(200, 100)); assert.ok(!v.update(202, 100), 'not again after two steps'); assert.ok(v.update(207, 100)); const L = bracketsNear(town, 207, 100, v.most); assert.equal(v.mesh.count, L.length);
  for (const i of [0, 7, L.length - 1]) { const { q, k } = L[i]; v.mesh.getMatrixAt(i, m); assert.ok(m.determinant() > 0, 'not turned inside out'); p.set(0, 1, 1).applyMatrix4(m); assert.ok(p.distanceTo(new THREE.Vector3(q.x + q.nx * q.out * k, q.y + q.h, q.z + q.nz * q.out * k)) < 1e-4); p.set(1, 0, 0).applyMatrix4(m); assert.ok(Math.abs(Math.hypot(p.x - q.x, p.z - q.z) - q.w) < 1e-4); }
});

test('cornices are painted sheet metal in North America, now and then nearly black; in Paris, Lisbon or Tokyo they are stone', async () => {
  const { buildingLook } = await import('../src/facade.js'), dark = (climate) => [...Array(200)].filter((_, i) => { const b = { id: (i + 1) * 7919, h: 15, pts: [{ x: 0, z: 0 }, { x: 16, z: 0 }, { x: 16, z: 12 }, { x: 0, z: 12 }], roof: 'flat' }, look = buildingLook(b, climate), K = crownEdge(newTrim(), planWalls(b, look, { roof: 15, para: 0.9 }), look, b, 15, 0.9); return K && Math.max(...K.col) < 0.2; }).length;
  assert.ok(dark('brick') > 10, `${dark('brick')}`); for (const k of ['paris', 'luso', 'med', 'euro', 'oldbrick', 'asia', 'tropic']) assert.equal(dark(k), 0, k);
});

test('the inside of a roof edge is roofing or masonry, never near black, whatever the wall', () => {
  const kinds = new Set(); for (let id = 1; id < 400; id++) for (const c of [{ r: 0.12, g: 0.05, b: 0.03 }, { r: 0.6, g: 0.55, b: 0.45 }]) { const v = parapetInside({ id }, c); assert.equal(v.length, 3); assert.ok(v.every((q) => q >= 0.14 && q < 0.6), v.join()); if (c.r < 0.2) kinds.add(v.join()); }
  assert.equal(kinds.size, 3);
});

test('a house in a row has its cornice on the street, closed at both ends, and a coping round the rest; one that stands free has it all round', async () => {
  const { buildingLook, planWalls } = await import('../src/facade.js'), { crownEdge, corniceOf, newTrim, dressed } = await import('../src/trim.js'); let n = 0;
  for (let id = 1; id < 80; id++) {
    const b = { id: id * 7919, h: 11, kind: 'apartments', pts: [{ x: 0, z: 0 }, { x: 8, z: 0 }, { x: 8, z: 12 }, { x: 0, z: 12 }] }, look = buildingLook(b, 'brick'), C = corniceOf(look, b, 11, 0.8); if (!C) continue; n++;
    const street = (m) => m.z < 0.01, make = (blank) => { const T = newTrim(), plan = planWalls(b, look, { roof: 11, para: 0.8, street, blank }); return { T, plan, K: crownEdge(T, plan, look, b, 11, 0.8) }; }, row = make((m) => m.x < 0.01 || m.x > 7.99), free = make(null);
    const reach = (T, k, s) => Math.max(...T.pos.filter((_, i) => i % 3 === k).map((v) => v * s)), near = (a, v) => assert.ok(Math.abs(a - v) < 1e-6, `${a}, not ${v}`);
    near(reach(row.T, 2, -1), C.o); near(reach(row.T, 2, 1), 12.05); near(reach(row.T, 0, 1), 8.05); near(reach(row.T, 0, -1), 0.05); for (const [k, s, v] of [[0, 1, 8], [0, -1, 0], [2, 1, 12], [2, -1, 0]]) near(reach(free.T, k, s), v + C.o);
    assert.deepEqual([0, 1, 2, 3].map(dressed(row.plan)), row.plan.edges.map((e) => e.nz === -1)); assert.ok(row.T.idx.length < free.T.idx.length); assert.ok(row.K.list.every((q) => q.nz === -1)); if (free.K.list.length) assert.ok(new Set(free.K.list.map((q) => `${Math.round(q.nx)},${Math.round(q.nz)}`)).size === 4);
    // the two cuts lie in the planes of the side walls and close the whole shape
    for (const [x, s] of [[0, -1], [8, 1]]) { let area = 0; const T = row.T; for (let i = 0; i < T.idx.length; i += 3) { const p = [0, 1, 2].map((k) => T.pos.slice(T.idx[i + k] * 3, T.idx[i + k] * 3 + 3)); if (!p.every((q) => Math.abs(q[0] - x) < 1e-9) || T.nor[T.idx[i] * 3] !== s) continue; const u = p[1].map((v, k) => v - p[0][k]), v = p[2].map((e, k) => e - p[0][k]), a = u[1] * v[2] - u[2] * v[1]; area += (a * s) / 2; } assert.ok(area > C.o * 0.3 && area < C.o * 1.3, `${area}`); }
  }
  assert.ok(n > 30);
});

test('round the Mediterranean the tops have tiles over the street, or a slab: the share it says, nowhere else, on the wall and not over a neighbor', async () => {
  const { buildingLook, planWalls } = await import('../src/facade.js'), { LIP, TILES, crownEdge, newTrim } = await import('../src/trim.js'), { builtIn } = await import('../src/region.js');
  const pts = [{ x: 0, z: 0 }, { x: 16, z: 0 }, { x: 16, z: 12 }, { x: 0, z: 12 }], of = (climate, h) => Array.from({ length: 1500 }, (_, i) => { const b = { id: (i + 1) * 7919, h, pts, tags: { building: 'apartments' } }; return { b, look: buildingLook(b, climate) }; });
  for (const c of ['mixed', 'paris', 'london', 'nordic', 'asia', 'dutch']) assert.ok(of(c, 15).every((q) => !q.look.lip), c);
  for (const c of ['med', 'luso']) { const flat = of(c, 18).filter((q) => !q.look.pitched && !q.look.mansard && !q.look.front), n = (k) => flat.filter((q) => q.look.lip === k).length / flat.length; assert.ok(flat.length > 300); assert.ok(Math.abs(n('tiles') - builtIn(c).lips) < 0.06, `${c} ${n('tiles')}`); assert.ok(n('slab') > 0.1 && n('slab') < 0.4); assert.ok(of(c, 18).every((q) => !q.look.lip || !(q.look.front || q.look.pitched || q.look.mansard))); assert.ok(of(c, 30).every((q) => q.look.lip !== 'tiles') && of(c, 60).every((q) => !q.look.lip)); }
  for (const kind of ['tiles', 'slab']) for (const row of [false, true]) {
    const { b, look } = of('med', 18).find((q) => q.look.lip === kind), roof = 18, para = 0.8, top = 18.8, T = newTrim(), plan = planWalls(b, look, { roof, para, street: (m) => m.z < 0.01, blank: (m) => row && (m.x < 0.01 || m.x > 15.99) }), K = crownEdge(T, plan, look, b, roof, para), S = LIP[kind];
    let out = 0, side = 0, high = 0, low = 99; for (let i = 0; i < T.pos.length; i += 3) { const [x, y, z] = T.pos.slice(i, i + 3); assert.ok([x, y, z].every(Number.isFinite)); if (y > top - 0.45) { out = Math.max(out, -z); side = Math.max(side, x - 16, -x); } high = Math.max(high, y); low = Math.min(low, y); }
    assert.ok(Math.abs(out - S.out) < 0.01, `${kind}: ${out} m over the street`); if (row) assert.ok(side < 0.06, `${side} m into the house next door`); else assert.ok(side > S.out - 0.01, 'all round one that stands free'); assert.ok(high <= top + 0.1 && low >= roof - 0.01);
    if (kind === 'slab') { assert.equal(K, null); continue; } assert.ok(TILES.some((t) => t.every((v, i) => Math.abs(v * 0.9 - K.col[i]) < 1e-9)));
    const on = K.list.filter((q) => q.nz < -0.9); assert.ok(Math.abs(on.length - 16 / LIP.ends.gap) < 4, `${on.length} ends on 16 m`); for (const q of K.list) { assert.ok(q.y + q.h < top - S.thick && q.y > top - S.drop); assert.ok(q.out + S.steps[1] < S.out, 'under the tiles, not past them'); if (row) assert.ok(Math.abs(q.nx) < 0.1); }
  }
});
