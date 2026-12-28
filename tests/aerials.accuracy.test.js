// Aerials and satellite dishes (aerials.js): which way and how steeply a dish looks, checked against real angles; that they stand on the roof they belong to and hang
// beside a window, never over one; how many there are in each country.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AERIAL, DISH, aerialShape, aerialsOn, dishShape, hangsOn, howMany, toSatellites } from '../src/aerials.js';
import { near, Aerials, SEEN } from '../src/aerialview.js';
import * as THREE from '../vendor/three.module.min.js';
import { ROW, buildingLook, opening, planWalls } from '../src/facade.js';
import { clearOf } from '../src/trim.js';
import { skyVector } from '../src/sun.js';
import { BUILT } from '../src/region.js';

const box = (w, d, x = 0, z = 0) => [{ x, z }, { x: x + w, z }, { x: x + w, z: z + d }, { x, z: z + d }];
const town = (climate, n, { h = 9, kind = 'apartments', w = 18, d = 14 } = {}) => [...Array(n)].map((_, i) => {
  const b = { id: 1000 + i * 37, h, pts: box(w, d, i * 40, 0), kind, tags: { building: kind } }, look = buildingLook(b, climate), plan = planWalls(b, look, { ground: 0, roof: h, para: 0.8, foot: 0, street: () => true }); return { b, look, plan, h };
});
const deg = (r) => r * 180 / Math.PI;

test('a dish looks as high as the satellites stand: London 31 degrees, Madrid 43, Sydney 50 and to the north, straight up at the equator', () => {
  for (const [lat, want] of [[51.5, 30.9], [40.4, 43.1], [-33.9, 50.3], [59.9, 22.0], [0, 90]]) { const s = toSatellites(lat); assert.ok(Math.abs(deg(s.up) - want) < 0.6, `${lat}: ${deg(s.up).toFixed(1)}`); assert.equal(Math.sign(s.z), lat < 0 ? -1 : 1); }
});

test('south is the south of the game\'s own sky, however a place is turned', () => {
  for (const rot of [0, 0.7, -2]) { const s = skyVector(0, 180, rot), q = toSatellites(50, { x: s.x, z: s.z }), noon = skyVector(40, 180, rot), l = Math.hypot(noon.x, noon.z); assert.ok(Math.abs(q.x * noon.x / l + q.z * noon.z / l - 1) < 1e-9); }
});

test('every region has its shares, and England has far more aerials than France\'s neighbors across the ocean', () => {
  for (const k of Object.keys(BUILT)) { const q = howMany(k); for (const v of Object.values(q)) assert.ok(v >= 0 && v <= 1, k); }
  assert.ok(howMany('london').aerial > 4 * howMany('brick').aerial); assert.equal(howMany('paris').wall, 0, 'not allowed on the fronts of Paris');
  for (const climate of ['london', 'brick', 'iberia']) { const T = town(climate, 1500), n = T.filter(({ b, look, plan, h }) => aerialsOn(b, look, plan, { climate, roof: h }).aerials.length).length / T.filter(({ look }) => ['apartments', 'yes', 'shop', 'house'].includes(look.kind) && look.style !== 'tower' && look.style !== 'industrial').length; assert.ok(Math.abs(n - howMany(climate).aerial) < 0.06, `${climate}: ${n.toFixed(2)}`); }
});

test('on a flat roof they stand on it, clear of its edge, of the machines and of one another', () => {
  let seen = 0; for (const climate of ['africa', 'med']) for (const { b, look, plan, h } of town(climate, 400)) {
    const machine = { x: b.pts[0].x + 9, z: 7, r: 1.4 }, taken = [machine], q = aerialsOn(b, look, plan, { climate, roof: h, taken }), up = [...q.aerials, ...q.dishes.filter((d) => !d.arm)];
    for (const o of up) { seen++; assert.ok(clearOf(plan, o.x, o.z, 0.7)); assert.ok(Math.hypot(o.x - machine.x, o.z - machine.z) > machine.r + 0.5); assert.equal(o.post ? o.y - o.post : o.y, h); for (const p of up) if (p !== o) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > 0.9); }
    assert.equal(taken.length, 1 + up.length, 'and what comes after knows of them');
  } assert.ok(seen > 400, String(seen));
});

test('on a wall: between two windows, over the ground floor, on a side the satellites can be seen from', () => {
  let seen = 0; const sky = toSatellites(52); for (const climate of ['oldbrick', 'africa']) for (const { b, look, plan, h } of town(climate, 900)) {
    const { dishes } = aerialsOn(b, look, plan, { climate, roof: h, sky }); for (const d of dishes.filter((d) => d.arm)) {
      seen++; assert.ok(d.arm.nx * sky.x + d.arm.nz * sky.z >= DISH.sees); assert.ok(d.y - d.r > plan.base + plan.floor * (look.style === 'house' && plan.floors < 2 ? 0 : 1) - 0.01 && d.y + d.r < h + 0.8);
      assert.ok(Math.abs(Math.hypot(d.x - d.arm.x, d.z - d.arm.z) - d.arm.l) < 1e-9 && d.arm.l > DISH.out);
      const q = plan.quads.find((q) => q.nx === d.arm.nx && q.nz === d.arm.nz && q.row === look.row), s = Math.hypot(d.arm.x - q.a.x, d.arm.z - q.a.z), u = q.u0 + s / q.bay, o = opening(q.row, q.bay, plan.floor);
      assert.ok(Math.abs(u - Math.round(u)) < 1e-6, 'in the middle of the wall between two windows'); assert.ok(q.bay / 2 - o.hw >= DISH.pier / 2 - 1e-9);
    }
  } assert.ok(seen > 60, String(seen));
  for (const { b, look, plan, h } of town('oldbrick', 300)) assert.ok(!aerialsOn(b, look, plan, { climate: 'oldbrick', roof: h, busy: true }).dishes.some((d) => d.arm), 'not where balconies or signs hang');
  // (only the wall something hangs on is taken)
  const wall = (a, c, nx, nz) => ({ a, c, nx, nz }), W = wall({ x: 0, z: 0 }, { x: 10, z: 0 }, 0, -1), back = wall({ x: 10, z: 8 }, { x: 0, z: 8 }, 0, 1), on = hangsOn([{ x: 4, z: -0.6 }]); assert.ok(on(W)); assert.ok(!on(back)); assert.ok(!hangsOn([{ x: 14, z: -0.6 }])(W));
});

test('on a pitched roof: at the chimney if it has one, else on the ridge; none on towers, offices, building sites', () => {
  const stack = { x: 3, y: 10, z: 7 }, ridge = [{ x: 0, y: 9, z: 7 }, { x: 18, y: 9, z: 7 }]; let a = 0, r = 0;
  for (const { b, look, plan } of town('london', 200)) {
    for (const o of aerialsOn(b, look, plan, { climate: 'london', ridge, stacks: [stack] }).aerials) { a++; assert.ok(Math.hypot(o.x - stack.x, o.z - stack.z) < 0.6 && o.y < stack.y && o.y + o.h > stack.y + 1); }
    for (const o of aerialsOn(b, look, plan, { climate: 'london', ridge }).aerials) { r++; assert.equal(o.z, 7); assert.ok(o.x > 0.5 && o.x < 17.5 && Math.abs(o.y - 8.9) < 1e-9); }
    assert.deepEqual(aerialsOn({ ...b, works: {} }, look, plan, { climate: 'london', ridge }), { aerials: [], dishes: [] });
  } assert.ok(a > 100 && r === a);
  for (const { b, look, plan, h } of town('london', 60, { kind: 'office' })) assert.equal(aerialsOn(b, look, plan, { climate: 'london', roof: h }).aerials.length, 0);
});

test('their shapes: closed enough to see from any side, and few triangles', () => {
  const A = aerialShape(), D = dishShape(); assert.ok(A.idx.length / 3 < 100, String(A.idx.length / 3)); assert.ok(D.idx.length / 3 < 110, String(D.idx.length / 3));
  for (const T of [A, D]) for (let i = 0; i < T.idx.length; i += 3) { const P = [0, 1, 2].map((k) => new THREE.Vector3(...T.pos.slice(T.idx[i + k] * 3, T.idx[i + k] * 3 + 3))), n = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])), m = new THREE.Vector3(...T.nor.slice(T.idx[i] * 3, T.idx[i] * 3 + 3)); assert.ok(n.dot(m) > 0, `triangle ${i / 3} looks the other way than its light`); }
});

test('only the near ones are drawn, the nearest first, and none pops up: they grow over the last fifth of the way', () => {
  const list = [...Array(300)].map((_, i) => ({ x: i, y: 5, z: 0, yaw: 0, h: 2 })), L = near(list, 0, 0, 75, 40); assert.equal(L.length, 40); assert.ok(L.every((o, i) => !i || o.d >= L[i - 1].d));
  const all = near(list, 0, 0, 75, 999); assert.equal(all.length, 75); assert.ok(all.at(-1).k < 0.08 && all[50].k === 1);
  const up = toSatellites(52).up, dish = { x: 2, y: 8, z: 0, yaw: 0, r: 0.4, col: [0.5, 0.5, 0.5], arm: { x: 2, y: 8, z: -0.5, nx: 0, nz: 1, l: 0.5 } }, g = (T) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(T.pos, 3)); return b; };
  const v = new Aerials({ aerials: list, dishes: [dish] }, up, new THREE.MeshBasicMaterial(), g, 'low'); assert.ok(v.update(0, 0)); assert.ok(!v.update(3, 0), 'not looked at again before you have gone a few meters'); assert.equal(v.heads.count, 45); assert.equal(v.bowls.count, 1); assert.equal(v.rods.count, 46); assert.ok(v.heads.count <= SEEN.most.low);
  const m = new THREE.Matrix4(), f = new THREE.Vector3(0, 0, 1); v.bowls.getMatrixAt(0, m); f.transformDirection(m); assert.ok(f.z > 0.9 && f.y > 0.05 && f.y < Math.sin(up), 'up at the sky, a little steeper than it looks');
  v.heads.getMatrixAt(0, m); assert.ok(Math.abs(new THREE.Vector3().setFromMatrixPosition(m).y - (5 + 2 - 0.06)) < 1e-5, 'at the top of its mast'); assert.ok(AERIAL.flat > AERIAL.mast);
});
