// The way out at the back of a building (facade.js BACK, trim.js hoods): where it is, how many have one, and that nothing stands in front of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { planWalls, buildingLook, neighbours, FLAG, ROW, BACK, backDoorAt, streetSide } from '../src/facade.js';
import { newTrim, hoods, HOOD } from '../src/trim.js';
import { KIT } from '../src/dressing.js';

const { town, blocks } = createCity(), against = neighbours(blocks.near), box = (w, d) => [{ x: 0, z: 0 }, { x: w, z: 0 }, { x: w, z: d }, { x: 0, z: d }];
const plan = (b, o = {}) => { const look = buildingLook(b, 'city'); return planWalls(b, look, { street: (m) => m.z < 0.1, ...o }); };
const doorOf = (q) => { const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), m = (q.door + 0.5 - q.u0) * q.bay; return { m, l, x: q.a.x + (q.c.x - q.a.x) / l * m, z: q.a.z + (q.c.z - q.a.z) / l * m }; };

test('one way out, on the longest wall off the street, whole within that wall and never on the front', () => {
  let some = 0, none = 0;
  for (let id = 1; id < 200; id++) for (const kind of ['apartments', 'shop', 'office']) {
    const b = { id, h: 13, kind, pts: box(18, 11) }, P = plan(b), back = P.quads.filter((q) => q.flags & FLAG.back), low = back.filter((q) => q.flags & FLAG.ground);
    if (!back.length) { none++; continue; } some++;
    assert.equal(low.length, 1); const d = doorOf(low[0]); assert.ok(Math.abs(d.z - 11) < 1e-9, 'the back wall'); assert.ok(d.m - BACK.half > 0.6 && d.m + BACK.half < d.l - 0.6);
    assert.ok(Math.abs(d.m - backDoorAt(id, 18)) < 1e-9, 'where the dumpsters think it is');
    for (const q of back) assert.ok(!(q.flags & (FLAG.door | FLAG.blank)) && q.door === low[0].door && Math.abs(q.bay - low[0].bay) < 1e-9);
    assert.ok(P.quads.filter((q) => q.flags & FLAG.door).every((q) => q.a.z < 0.1 && q.c.z < 0.1), 'the front door stays in front');
  }
  assert.ok(Math.abs(some / (some + none) - BACK.share) < 0.05, `${some} of ${some + none}`);
});

test('none where it makes no sense: no street known, a neighbor at the back, a short wall, a slope, a tower, a works', () => {
  const has = (b, o) => plan(b, o).quads.some((q) => q.flags & FLAG.back), ids = Array.from({ length: 60 }, (_, i) => i + 1), b = (id, o = {}) => ({ id, h: 13, kind: 'apartments', pts: box(18, 11), ...o });
  assert.ok(ids.some((id) => has(b(id))));
  for (const id of ids) {
    assert.ok(!has(b(id), { street: null }));
    assert.ok(!has(b(id), { blank: (m) => m.z > 0.1 })); assert.ok(!has(b(id, { pts: box(5, 5) }))); assert.ok(!has(b(id), { level: () => 0.5 })); assert.ok(!has(b(id), { level: () => -0.6 }));
    assert.ok(!has(b(id, { h: 70, kind: 'office' }))); assert.ok(!has(b(id, { kind: 'industrial', h: 8 }))); assert.ok(!has(b(id, { far: true })));
  }
});

test('on a slope it goes to the bay where the ground meets the floor, on the longest wall that has one', () => {
  let n = 0;
  for (let id = 1; id < 120; id++) {
    const b = { id, h: 13, kind: 'apartments', pts: box(24, 11) }, level = (x) => (x - 9) * 0.06, q = plan(b, { level }).quads.find((w) => w.flags & FLAG.back && w.flags & FLAG.ground); if (!q) continue; n++;
    const d = doorOf(q); assert.ok(level(d.x) <= BACK.up + 1e-9 && level(d.x) >= -BACK.down - 1e-9, `${d.x}: ${level(d.x)}`);
    // steeper: no bay of the back wall will do, so a side wall it is
    const side = plan(b, { level: (x, z) => (z > 11 ? 1 : 0) }).quads.find((w) => w.flags & FLAG.back && w.flags & FLAG.ground); assert.ok(side && Math.abs(side.nx) > 0.99);
  }
  assert.ok(n > 80, `${n}`);
});

test('the hood hangs over the door, clear of a tall head, its faces out', () => {
  let n = 0;
  for (let id = 1; id < 40; id++) {
    const b = { id, h: 13, kind: 'apartments', pts: box(18, 11) }, P = plan(b, { ground: 3, roof: 16 }), T = newTrim(), k = hoods(T, P, b); if (!k) continue; n++;
    const d = doorOf(P.quads.find((q) => q.flags & FLAG.back && q.flags & FLAG.ground)); assert.equal(k, 1); assert.equal(T.idx.length / 3, 10);
    for (let i = 0; i < T.pos.length; i += 3) { const [x, y, z] = T.pos.slice(i, i + 3); assert.ok(Math.abs(x - d.x) <= HOOD.half + 1e-6 && z >= 11 - 1e-6 && z <= 11 + HOOD.out + 1e-6 && y - 3 > 2.18 && y - 3 < 2.6, `${x} ${y} ${z}`); }
    for (let i = 0; i < T.idx.length; i += 3) { const v = [0, 1, 2].map((c) => T.pos.slice(T.idx[i + c] * 3, T.idx[i + c] * 3 + 3)), e = v[1].map((q, c) => q - v[0][c]), f = v[2].map((q, c) => q - v[0][c]), m = T.nor.slice(T.idx[i] * 3, T.idx[i] * 3 + 3); assert.ok((e[1] * f[2] - e[2] * f[1]) * m[0] + (e[2] * f[0] - e[0] * f[2]) * m[1] + (e[0] * f[1] - e[1] * f[0]) * m[2] > 0, `face ${i / 3}`); }
  }
  assert.ok(n > 25);
});

test('in the city: most buildings have one, and it can be walked out of', () => {
  const street = streetSide(town.roads), B = blocks.near.filter((b) => !b.far); let n = 0, could = 0;
  for (const b of B) {
    const look = buildingLook(b, 'city'), P = planWalls(b, look, { blank: against(b), street }), q = P.quads.find((w) => w.flags & FLAG.back && w.flags & FLAG.ground); if (P.quads.some((w) => w.row === ROW.lobby)) continue; could++; if (!q) continue; n++;
    const d = doorOf(q), x = d.x + q.nx * 0.9, z = d.z + q.nz * 0.9;
    for (const t of town.dressing) { const K = KIT[t.t]; if (K.flat || K.h < 0.1) continue; const c = Math.cos(t.yaw), s = Math.sin(t.yaw), u = (x - t.x) * c - (z - t.z) * s, v = (x - t.x) * s + (z - t.z) * c, w = (t.w || K.w) / 2 + 0.3, e = (t.d || K.d) / 2 + 0.3; assert.ok(Math.abs(u) > w || Math.abs(v) > e, `${t.t} in front of the back door of ${b.id}`); }
  }
  console.log(`${n} back doors, ${could} buildings`); assert.ok(n > 30 && n / could > 0.35, `${n} of ${could}`);
});
