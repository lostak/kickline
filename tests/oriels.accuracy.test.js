import test from 'node:test';
import assert from 'node:assert/strict';
import { orielsOf, orielWalls, orielTrim, outline, chosen, dressOf, ORIEL as O } from '../src/oriels.js';
import { buildingLook, planWalls, opening, pushPlan, newWalls, FLAG, MAT, ROW, pick } from '../src/facade.js';
import { newTrim, hangings, hasBands } from '../src/trim.js';
import { climateOf, BUILT } from '../src/region.js';

const rect = (w, d, x = 0, z = 0) => [{ x, z }, { x: x + w, z }, { x: x + w, z: z + d }, { x, z: z + d }];
const south = (m) => m.z < 0.01;      // (a street along one side)
const make = (id, climate = 'bayarea', over = {}, slope = null) => {
  const b = { id: id * 7919 + 3, kind: ['house', 'apartments', 'shop'][id % 3], h: 6.4 + (id % 5) * 2.1, pts: rect(8 + id % 13, 11), ...over }, look = buildingLook(b, climate), g = slope ? Math.min(...b.pts.map((p) => slope(p.x, p.z))) : 0;
  const plan = planWalls(b, look, { ground: g, roof: g + b.h, street: south }), list = orielsOf(plan, look, b, { climate, roof: g + b.h, ground: slope });
  return { b, look, plan, list, g };
};
const all = (n, ...a) => Array.from({ length: n }, (_, i) => make(i + 1, ...a));

test('San Francisco has them on most of its houses, Boston and Bristol on some, Barcelona and Tokyo on none', () => {
  assert.equal(climateOf(37.77, -122.42), 'bayarea'); assert.equal(climateOf(34.05, -118.24), 'dry'); assert.equal(climateOf(51.45, -2.6), 'oldbrick');
  const share = (c) => { const A = all(300, c).filter((q) => q.look.style !== 'tower'); return A.filter((q) => q.list.length).length / A.length; };
  const sf = share('bayarea'), bos = share('brick'); assert.ok(sf > 0.4 && sf <= 0.66, `${sf}`); assert.ok(bos > 0.15 && bos < 0.4, `${bos}`); for (const c of ['dry', 'med', 'luso', 'paris', 'asia', 'tropic']) { assert.equal(share(c), 0, c); assert.ok(!BUILT[c].oriels, c); }
});

test('each hides the window behind it, clear of its neighbor, the ends of the wall and the roof, and stands on the street side', () => {
  let n = 0;
  for (const c of ['bayarea', 'brick', 'oldbrick']) for (const { list, plan, b, look } of all(300, c)) for (const [i, w] of list.entries()) {
    n++; const { q } = w, l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), o = opening(q.row, q.bay, q.floor); assert.equal(q.nz, -1); assert.ok(!(q.flags & FLAG.blank));
    assert.ok(w.half >= o.hw + O.trim - 1e-9); assert.ok(w.m - w.half >= O.end - 1e-9 && w.m + w.half <= l - O.end + 1e-9); assert.ok(w.y1 + O.head + O.roof <= b.h - O.clear + 1e-6, `${w.y1} under ${b.h}`);
    const zero = q.y0 - q.v0 * q.floor; assert.ok(w.y1 >= zero + (w.top - 0.5) * q.floor + o.hh, 'the top window fits'); assert.ok(w.y0 >= 2.85, 'over your head'); if (!plan.base) assert.ok(w.low >= 1);
    if (look.style === 'house') assert.ok(!(q.flags & FLAG.door && w.k === q.door), 'not over the hood of the front door');
    for (const v of list.slice(i + 1)) if (v.q === q) assert.ok(Math.abs(v.m - w.m) >= v.half + w.half + O.room - 1e-9);
  }
  assert.ok(n > 300, `${n}`);
});

test('its walls: three pieces that meet, look outward, close onto the wall and carry whole windows', () => {
  let n = 0;
  for (const { list, look, b } of all(120)) {
    if (!list.length) continue; const W = orielWalls(list); assert.equal(W.length, list.length * 3);
    list.forEach((w, j) => {
      const F = W.slice(j * 3, j * 3 + 3), { q } = w; for (const p of [F[0].a, F[2].c]) assert.ok(Math.abs(p.z - q.a.z) < 1e-9, 'ends on the wall'); assert.deepEqual(F[0].c, F[1].a); assert.deepEqual(F[1].c, F[2].a); assert.ok(Math.abs(F[1].a.z + O.out) < 1e-9);
      for (const f of F) { assert.ok(f.nz < -0.4, 'outward'); assert.ok(Math.abs(Math.hypot(f.nx, f.nz) - 1) < 1e-9); assert.equal(f.v0, w.low); assert.equal(f.u1 - f.u0, 1); assert.ok(Math.abs(Math.hypot(f.c.x - f.a.x, f.c.z - f.a.z) - f.bay) < 1e-9, 'one window to a piece'); const o = opening(f.row, f.bay, f.floor); assert.ok(f.v1 - (w.top - 0.5) > o.hh / f.floor, 'the glass is whole'); assert.ok(f.row !== ROW.dressed && f.row !== ROW.shutters); assert.ok(o.hw < f.bay / 2 - 0.05); }
      assert.ok(F[0].nx < -0.5 && F[2].nx > 0.5 || F[0].nx > 0.5 && F[2].nx < -0.5); n++;
    });
    const G = newWalls(); pushPlan(G, W, look, b.id); assert.equal(G.idx.length, W.length * 6); for (let i = 0; i < G.idx.length; i += 3) { const p = [0, 1, 2].map((k) => G.pos.slice(G.idx[i + k] * 3, G.idx[i + k] * 3 + 3)), u = p[1].map((v, k) => v - p[0][k]), v = p[2].map((e, k) => e - p[0][k]), N = [u[1] * v[2] - u[2] * v[1], 0, u[0] * v[1] - u[1] * v[0]], m = G.nor.slice(G.idx[i] * 4, G.idx[i] * 4 + 3); assert.ok(N[0] * m[0] + N[2] * m[2] > 0, 'the front of the triangle is outside'); }
  }
  assert.ok(n > 60);
});

test('the foot, the molding and the roof close it, face outward and cost little', () => {
  for (const { list, look } of all(60)) {
    if (!list.length) continue; const T = newTrim(); assert.equal(orielTrim(T, list, look), list.length); assert.ok(T.idx.length / 3 <= list.length * 20, `${T.idx.length / 3 / list.length} triangles each`); assert.ok(T.pos.every(Number.isFinite) && T.nor.every(Number.isFinite));
    for (let i = 0; i < T.nor.length; i += 3) assert.ok(Math.abs(Math.hypot(T.nor[i], T.nor[i + 1], T.nor[i + 2]) - 1) < 0.02);
    for (let i = 0; i < T.idx.length; i += 3) { const p = [0, 1, 2].map((k) => T.pos.slice(T.idx[i + k] * 3, T.idx[i + k] * 3 + 3)), u = p[1].map((v, k) => v - p[0][k]), v = p[2].map((e, k) => e - p[0][k]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = T.nor.slice(T.idx[i] * 3, T.idx[i] * 3 + 3), a = Math.hypot(...N); if (a > 1e-6) assert.ok((N[0] * m[0] + N[1] * m[1] + N[2] * m[2]) / a > 0.999, `triangle ${i / 3 % 20} looks the way its light says`); }
    const x = Math.min(...T.pos.filter((_, i) => i % 3 === 2)); assert.ok(x >= -(O.out + O.eave) - 1e-6);
  }
});

test('on a hill none hangs in anybody\'s way, or in the ground', () => {
  const land = (x) => x * 0.22; let n = 0;
  for (const { list } of all(200, 'bayarea', {}, land)) for (const w of list) { n++; for (const p of outline(w)) assert.ok(w.y0 - land(p.x) > O.high - ((w.half + 0.01) * 0.22) - 0.01, `${w.y0 - land(p.x)}`); } assert.ok(n > 80, `${n}`);
});

test('nothing else hangs where one stands: no fire escape, balcony or air conditioner', () => {
  let n = 0;
  for (const c of ['brick', 'bayarea', 'city']) for (const { b, look, plan, list } of all(400, c)) {
    if (!list.length) continue; assert.ok(!hasBands(plan, look, b, c)); b.oriels = list; const H = hangings(plan, look, b, { ground: 0, climate: c }); assert.equal(H.escapes.length + H.balconies.length, 0);
    for (const a of H.ac) for (const w of list) if (Math.abs(a.z) < 0.5) { n++; assert.ok(Math.abs(a.x - outline(w)[0].x - (outline(w)[3].x - outline(w)[0].x) / 2) > w.half + 0.3); }
  }
  assert.ok(n > 5, `${n}`);
});

test('never on a painted wall, a wall being worked on, a garage, an office or a tower', () => {
  const at = (over) => all(200, 'bayarea', over).reduce((s, q) => s + q.list.length, 0); assert.ok(at({}) > 100);
  assert.equal(at({ mural: { i: 0 } }), 0); assert.equal(at({ works: { nx: 0, nz: -1, a: [0, 0] } }), 0); assert.equal(at({ kind: 'garage', h: 2.8 }), 0); assert.equal(at({ kind: 'office' }), 0); assert.equal(at({ h: 60 }), 0); assert.equal(at({ far: true }), 0);
  assert.deepEqual(chosen(5), [0, 2, 4]); assert.deepEqual(chosen(4), [0, 3]); assert.deepEqual(chosen(2), [0]); assert.deepEqual(chosen(2, true), [0, 1]); assert.deepEqual(chosen(0), []);
  const L = Array.from({ length: 400 }, (_, i) => dressOf({ mat: MAT.brick }, i)); assert.ok(Math.abs(L.filter(Boolean).length / 400 - O.boards) < 0.08); assert.equal(dressOf({ mat: MAT.stucco }, 4), null); assert.ok(pick(1, 120) >= 0);
});
