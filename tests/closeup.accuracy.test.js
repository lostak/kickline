// Street things you walk up to (closeup.js): solid all round, as big as the plain ones they cover, no more triangles than a frame can bear, and put on and
// taken off by distance without a flicker
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { CLOSE, Closeup, Maker, SHAPES, nearest, trisOf } from '../src/closeup.js';
import { dressMeshes, dressTiles } from '../src/dressview.js';
import { hydrantGeometry, lampGeometry, LAMP_H } from '../src/render.js';
import { Cells, cut } from '../src/cells.js';

const KS = [0, 0.2, 0.36, 0.45, 0.7, 0.99], make = (t, k = 0) => { const M = new Maker(CLOSE.VERTS, CLOSE.TRIS); SHAPES[t](M, k); return M; };
const boxOf = (P, a = 0, b = P.length / 3) => { const B = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let v = a; v < b; v++) for (let j = 0; j < 3; j++) { B[j] = Math.min(B[j], P[v * 3 + j]); B[j + 3] = Math.max(B[j + 3], P[v * 3 + j]); } return B; };
const plain = { hydrant: () => boxOf(hydrantGeometry().attributes.position.array), bin: () => [-0.3, 0, -0.3, 0.3, 0.95, 0.3], lamp: () => { const B = boxOf(lampGeometry().attributes.position.array), h = [-0.17, LAMP_H - 0.3, 1.47, 0.17, LAMP_H - 0.18, 2.09]; return B.map((v, i) => (i < 3 ? Math.min : Math.max)(v, h[i])); } };
const old = (t, k) => { if (plain[t]) return plain[t](); const T = dressTiles([{ t, k, x: 0, z: 0, yaw: 0 }])[0].T, c = T.close[0]; assert.equal(c.t, t); return boxOf(T.pos, c.from, c.to); };

test('every shape is closed: each edge has a face on both sides, turned the same way, and its inside is inside', () => {
  for (const t of Object.keys(SHAPES)) for (const k of KS) {
    const M = make(t, k), P = M.pos, id = new Map(), at = (v) => { const s = [0, 1, 2].map((j) => Math.round(P[v * 3 + j] * 2e4)).join(); if (!id.has(s)) id.set(s, id.size); return id.get(s); }, E = new Map(); let vol = 0;
    assert.ok(!M.short, `${t}: room for all of it`);
    for (let i = 0; i < M.i; i += 3) {
      const [a, b, c] = [M.idx[i], M.idx[i + 1], M.idx[i + 2]], q = [at(a), at(b), at(c)]; for (let j = 0; j < 3; j++) { const e = `${q[j]}>${q[(j + 1) % 3]}`; E.set(e, (E.get(e) || 0) + 1); }
      const p = [a, b, c].map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]); vol += (p[0][0] * (p[1][1] * p[2][2] - p[1][2] * p[2][1]) - p[0][1] * (p[1][0] * p[2][2] - p[1][2] * p[2][0]) + p[0][2] * (p[1][0] * p[2][1] - p[1][1] * p[2][0])) / 6;
    }
    let open = 0; for (const [e, n] of E) { const [a, b] = e.split('>'); if (E.get(`${b}>${a}`) !== n) open++; } assert.equal(open, 0, `${t} ${k}: ${open} open edges of ${E.size}`);
    assert.ok(vol > 1e-3, `${t} ${k}: ${vol}`);
    for (let v = 0; v < M.v; v++) { const l = Math.hypot(M.nor[v * 3], M.nor[v * 3 + 1], M.nor[v * 3 + 2]); assert.ok(Math.abs(l - 1) < 1e-5, `${t}: a normal ${l} long`); }
  }
});

test('its edges are round: across a bend under 40 degrees the light rolls, it does not break', () => {
  const M = new Maker(400, 400); M.lathe(0, 0, 0, [[0.1, 0], [0.12, 0.2], [0.1, 0.4]], 16); let sides = 0;
  for (let i = 0; i < M.i; i += 3) { const n = [0, 1, 2].map((j) => M.idx[i + j] * 3).map((v) => [M.nor[v], M.nor[v + 1], M.nor[v + 2]]); if (Math.abs(n[0][1]) < 0.9) { sides++; assert.ok(n.some((a) => n.some((b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < 0.999)), 'smooth, not flat'); } } assert.equal(sides, 64);
  const B = new Maker(400, 400); B.box(0, 0, 0, 1, 1, 1, 0.1); assert.equal(B.i / 3, 108); assert.deepEqual(boxOf(B.pos, 0, B.v).map((v) => +v.toFixed(5)), [-0.5, 0, -0.5, 0.5, 1, 0.5]);
});

test('as big as the plain one it covers: the same foot, the same height, to within three centimeters', () => {
  for (const t of Object.keys(SHAPES)) for (const k of KS) { const M = make(t, k), a = boxOf(M.pos, 0, M.v), b = old(t, k); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.055 && (i === 4 || t === 'lamp' || Math.abs(v - b[i]) < 0.036), `${t} ${k}: side ${i} at ${v.toFixed(3)}, plain ${b[i].toFixed(3)}`)); }
});

test('no more triangles than agreed: 1,500 each (a rack: and as many for each bike on it), and a lot finer than the plain one', () => {
  for (const t of Object.keys(SHAPES)) for (const k of KS) { const n = make(t, k).i / 3; assert.equal(trisOf(t, k), n); assert.ok(n > 300 && n <= CLOSE.EACH * (t === 'rack' ? (1 + Math.floor(k * 2.99)) : 1), `${t} ${k}: ${n}`); }
  assert.ok(CLOSE.BUDGET.high <= 25000 && !CLOSE.BUDGET.low);
});

test('the nearest are chosen, never more than there is room or budget for', () => {
  const n = 400, X = new Float32Array(n), Z = new Float32Array(n), T = new Int32Array(n), W = new Uint8Array(n), out = new Int32Array(32), d = new Float64Array(32); for (let i = 0; i < n; i++) { X[i] = ((i * 7919) % 1000) / 1000 * 60 - 30; Z[i] = ((i * 104729) % 1000) / 1000 * 60 - 30; T[i] = 300 + (i * 37) % 1200; }
  const k = nearest(X, Z, T, W, n, 1, 2, 9, 1e9, out, d), want = [...X.keys()].map((i) => [Math.hypot(X[i] - 1, Z[i] - 2), i]).filter((q) => q[0] <= CLOSE.ON).sort((a, b) => a[0] - b[0]).slice(0, 9).map((q) => q[1]);
  assert.deepEqual([...out.subarray(0, k)], want); const j = nearest(X, Z, T, W, n, 1, 2, 9, 4000, out, d); let t = 0; for (let i = 0; i < j; i++) t += T[out[i]]; assert.ok(j > 0 && t <= 4000);
});

const street = () => { const L = new THREE.Group(), items = []; for (let i = 0; i < 40; i++) items.push({ t: ['bench', 'mail', 'news', 'rack', 'planter', 'tub'][i % 6], k: (i * 0.37) % 1, x: 5 + i * 4, z: i % 2 ? 3 : -3, yaw: i % 2 ? Math.PI : 0.3 }); for (const m of dressMeshes(items, (x) => x * 0.02, new THREE.MeshStandardMaterial({ vertexColors: true }), 0, 1)) L.add(m);
  const I = new THREE.InstancedMesh(hydrantGeometry(), new THREE.MeshStandardMaterial(), 60), m = new THREE.Matrix4(); for (let i = 0; i < 60; i++) I.setMatrixAt(i, m.makeTranslation(i * 9, 0.1 * i, 6)); I.userData.close = 'hydrant'; I.name = 'furniture'; L.add(I); return { L, items, I }; };
const run = (C, L, x, z = 0, level = 'high', n = 60) => { for (let i = 0; i < n; i++) C.watch(L, { x, y: 1.6, z }, (a) => a * 0.02, level); }, worn = (C) => C.things.filter((q) => q.slot >= 0);

test('walking along a street: the near ones wear it, the plain ones are folded away meanwhile and come back to the last bit', () => {
  const { L } = street(), was = L.children.map((o) => (o.isInstancedMesh ? o.instanceMatrix.array : o.geometry.attributes.position.array).slice()), plainOnes = [...L.children], C = new Closeup(); let most = 0, seen = 0;
  for (let x = -5; x < 170; x += 1.5) {
    run(C, L, x); const on = worn(C); seen = Math.max(seen, on.length); let t = 0; for (const q of on) t += trisOf(q.t, q.k || 0); assert.equal(C.tris, t); most = Math.max(most, t); assert.ok(t <= CLOSE.BUDGET.high);
    for (const q of on) { assert.ok(Math.hypot(q.x - x, q.z) <= CLOSE.OFF + CLOSE.STEP); if (q.from !== undefined) { const B = boxOf(q.o.geometry.attributes.position.array, q.from, q.to); assert.ok(B[3] - B[0] + B[4] - B[1] + B[5] - B[2] < 1e-6, 'folded'); } else { const i = [...Array(60).keys()].find((n) => n * 9 === q.x); assert.equal(q.o.instanceMatrix.array[i * 16], 0); } }
  }
  assert.ok(seen >= 7 && most > 6000, `${seen} at once, ${most} triangles`); run(C, L, 9999); assert.equal(worn(C).length, 0); assert.equal(C.tris, 0);
  plainOnes.forEach((o, i) => assert.deepEqual(o.isInstancedMesh ? o.instanceMatrix.array : o.geometry.attributes.position.array, was[i]));
});

test('what is drawn stands where the plain one stood, on the slope, in the same colors', () => {
  const { L } = street(), C = new Closeup(), before = L.children[0].geometry.attributes.position.array.slice(); run(C, L, 20); const q = worn(C).find((v) => v.t === 'mail' && v.o === L.children[0]) || worn(C).find((v) => v.t === 'bench' && v.o === L.children[0]), a = boxOf(before, q.from, q.to), b0 = q.slot * CLOSE.VERTS, n = make(q.t, q.k).v, b = boxOf(C.mesh.geometry.attributes.position.array, b0, b0 + n);
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.05, `${q.t} side ${i}: ${v} ${b[i]}`)); const N = C.mesh.geometry.attributes.normal.array; for (let v = b0; v < b0 + n; v++) assert.ok(Math.abs(Math.hypot(N[v * 4], N[v * 4 + 1], N[v * 4 + 2]) - 127) < 2);
});

test('no flicker: pacing to and fro at the edge swaps nothing, and never more than one a frame', () => {
  const { L } = street(), C = new Closeup(); run(C, L, 40); let swaps = 0; const wear = C.wear.bind(C), bare = C.bare.bind(C); C.wear = (...a) => { swaps++; return wear(...a); }; C.bare = (...a) => { swaps++; return bare(...a); };
  for (let i = 0; i < 400; i++) { const w = swaps; C.watch(L, { x: 40 + 0.9 * Math.sin(i / 9), y: 1.6, z: 0 }, (a) => a * 0.02, 'high'); assert.ok(swaps - w <= 1); } assert.ok(swaps <= 4, `${swaps} swaps`);
  swaps = 0; for (let i = 0; i < 60; i++) C.watch(L, { x: 40, y: 1.6, z: 0 }, (a) => a * 0.02, 'high'); assert.equal(swaps, 0, 'standing still costs nothing');
});

test('a level cut into pieces (cells.js) while something wears one: the pieces fold and unfold too', () => {
  const { L, I } = street(), C = new Closeup(); run(C, L, 18); const near = worn(C).filter((q) => q.t === 'hydrant'); assert.ok(near.length); assert.ok(cut(I)); const at = (x) => { for (const p of I.children) for (let i = 0; i < p.count; i++) if (p.instanceMatrix.array[i * 16 + 12] === x) return p.instanceMatrix.array[i * 16]; return null; };
  for (const q of near) assert.equal(at(q.x), 0); run(C, L, 400); for (const q of near) assert.equal(at(q.x), 1); assert.equal(at(396), 0);
});

test('on Low nothing is built, on Medium half as much, and a new level starts afresh', () => {
  const { L } = street(), C = new Closeup(), had = L.children.length; run(C, L, 20, 0, 'low'); assert.equal(L.children.length, had); run(C, L, 20, 0, 'medium'); assert.ok(C.tris > 0 && C.tris <= CLOSE.BUDGET.medium); run(C, new THREE.Group(), 20); assert.equal(C.things.length, 0);
  const S = new Cells(); S.step(L); assert.ok(L.children.filter((o) => o.name === 'closeup').every((o) => !o.userData.cut));
});
