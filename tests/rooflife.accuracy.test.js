// What people put on their roofs (rooflife.js): whole on the roof, clear of the machines, solar panels to the south, the same for everyone, and cheap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { planWalls, buildingLook, neighbours, streetSide } from '../src/facade.js';
import { roofGear, newTrim, clearOf } from '../src/trim.js';
import { lifeOn, drawLife, areaOf, LIFE, PANEL, SKYLIGHT, DECK } from '../src/rooflife.js';

const { town, blocks } = createCity(), against = neighbours(blocks.near), street = streetSide(town.roads);
const ALL = blocks.near.filter((b) => !b.ridden && !b.far).map((b) => { const look = buildingLook(b, 'city'), plan = planWalls(b, look, { blank: against(b), street }), gear = roofGear(b, plan, b.h), taken = gear.map((q) => ({ x: q.x, z: q.z, r: Math.hypot(q.w, q.d) / 2 })); return { b, look, plan, gear, taken, q: look.pitched ? null : lifeOn(b, look, plan, taken, LIFE.city) }; }), ON = ALL.filter((a) => a.q);
const at = (q, s, o) => ({ x: q.x + q.tx * s - q.tz * o, z: q.z + q.tz * s + q.tx * o }), of = (k) => ON.filter((a) => a.q.kind === k);

test('some of each kind in the city, and most roofs without', () => {
  for (const k of ['solar', 'skylight', 'deck']) assert.ok(of(k).length >= 15, `${k}: ${of(k).length}`);
  assert.ok(ON.length / ALL.length > 0.25 && ON.length / ALL.length < 0.65, `${ON.length} of ${ALL.length}`);
});

test('whole on its roof, a meter in from the wall, and clear of every machine and stair house', () => {
  for (const { plan, gear, q } of ON) {
    for (const i of [-1, -0.5, 0, 0.5, 1]) for (const j of [-1, 0, 1]) { const p = at(q, i * q.w, j * q.d); assert.ok(clearOf(plan, p.x, p.z, LIFE.edge - 0.02), `${q.kind} over the edge`); }
    for (const g of gear) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
      const c = Math.cos(g.yaw), s = Math.sin(g.yaw), a = i * g.w / 2, e = j * g.d / 2, x = g.x + a * c + e * s - q.x, z = g.z - a * s + e * c - q.z, u = x * q.tx + z * q.tz, v = z * q.tx - x * q.tz;
      assert.ok(Math.abs(u) > q.w + 0.2 || Math.abs(v) > q.d + 0.2, `${q.kind} into a ${g.kind}`);
    }
  }
});

test('solar panels look south and up, are tilted as said, and no row stands in the shade of the one before it', () => {
  for (const { b, q } of of('solar')) {
    const T = newTrim(); drawLife(T, q, b.h); assert.ok(q.tx > 0.7, `front to the south: ${q.tx}`);
    let cells = 0; for (let i = 0; i < T.pos.length / 3; i++) if (T.col[i * 3 + 2] > T.col[i * 3] * 3) { cells++; assert.ok(T.nor[i * 3 + 2] > 0.2 && Math.abs(Math.acos(T.nor[i * 3 + 1]) - PANEL.tilt) < 1e-6); }
    assert.equal(cells, q.n * q.rows * 8);
    if (q.rows > 1) assert.ok(Math.atan2(Math.sin(PANEL.tilt) * PANEL.l, PANEL.aisle) < 0.65, 'the winter noon sun at 40 degrees north, 26 degrees up, reaches most of the next row');
  }
});

test('every face looks out, stands on the roof, and no taller than it should be', () => {
  const tall = { solar: PANEL.foot + PANEL.l, skylight: SKYLIGHT.curb + SKYLIGHT.rise + 0.1, deck: DECK.lift + 2.5 };
  for (const { b, q } of ON) {
    const T = newTrim(), n = drawLife(T, q, 7); assert.equal(n, T.idx.length / 3); assert.ok(n < 340, `${q.kind}: ${n}`);
    for (let i = 0; i < T.pos.length; i += 3) { const y = T.pos[i + 1] - 7, u = (T.pos[i] - q.x) * q.tx + (T.pos[i + 2] - q.z) * q.tz, v = (T.pos[i + 2] - q.z) * q.tx - (T.pos[i] - q.x) * q.tz; assert.ok(y >= -1e-6 && y <= tall[q.kind], `${q.kind} ${y}`); assert.ok(Math.abs(u) <= q.w + 0.15 && Math.abs(v) <= q.d + 0.15, `${q.kind} of ${b.id}: ${u.toFixed(2)}, ${v.toFixed(2)} of ${q.w}, ${q.d}`); }
    for (let i = 0; i < T.idx.length; i += 3) { const p = [0, 1, 2].map((c) => T.pos.slice(T.idx[i + c] * 3, T.idx[i + c] * 3 + 3)), e = p[1].map((x, c) => x - p[0][c]), f = p[2].map((x, c) => x - p[0][c]), m = T.nor.slice(T.idx[i] * 3, T.idx[i] * 3 + 3); assert.ok((e[1] * f[2] - e[2] * f[1]) * m[0] + (e[2] * f[0] - e[0] * f[2]) * m[1] + (e[0] * f[1] - e[1] * f[0]) * m[2] > -1e-9, `${q.kind}: face ${i / 3}`); }
  }
});

test('the same for everyone; none far out, on a small roof, a low shed or a tower; cheap in all', () => {
  for (const { b, look, plan, taken, q } of ON) assert.deepEqual(lifeOn(b, look, plan, taken, LIFE.city), q);
  const { b, look, plan, taken } = ON[0]; assert.equal(lifeOn({ ...b, far: true }, look, plan, taken, LIFE.city), null); assert.equal(lifeOn(b, look, plan, taken, 1), null); assert.equal(lifeOn({ ...b, h: 3 }, look, plan, taken, LIFE.city), null); assert.equal(lifeOn({ ...b, h: 90 }, look, plan, taken, LIFE.city), null);
  for (const { plan } of ON) assert.ok(areaOf(plan.ring) >= LIFE.least);
  const T = newTrim(); for (const { b, q } of ON) drawLife(T, q, b.h); assert.ok(T.idx.length / 3 < 18000, `${T.idx.length / 3} triangles`);
});
