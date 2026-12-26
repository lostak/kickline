// What people put on their roofs (rooflife.js): whole on the roof, clear of the machines, solar panels to the south, the same for everyone, and cheap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { planWalls, buildingLook, neighbours, streetSide } from '../src/facade.js';
import { roofGear, newTrim, clearOf } from '../src/trim.js';
import { lifeOn, drawLife, drawFar, drawGlow, strings, areaOf, LIFE, PANEL, SKYLIGHT, DECK, STRING, LIT } from '../src/rooflife.js';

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
  for (const { b, q } of ON) for (const [draw, most] of [[drawLife, 360], [drawFar, 60]]) {
    const T = newTrim(), n = draw(T, q, 7); assert.equal(n, T.idx.length / 3); assert.ok(n > 0 && n < most, `${q.kind}: ${n}`);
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

test('after dark: about two in three skylights and decks shine, solar panels never; the light lies on the glass, on the boards and close round the curb', () => {
  for (const [k, on] of [['skylight', LIT.on], ['deck', STRING.on]]) { const f = of(k).filter((a) => a.q.lit).length / of(k).length; assert.ok(Math.abs(f - on) < 0.25, `${k}: ${f}`); }
  let all = 0; for (const { q } of ON) {
    const T = newTrim(), n = drawGlow(T, q, 7); all += n; assert.equal(n, T.idx.length / 3); assert.equal(n > 0, q.lit && q.kind !== 'solar', `${q.kind} ${q.lit}`); if (!n) continue;
    assert.ok(T.pos.length === T.col.length && T.col.every((v) => v >= 0 && v <= 1.5) && T.pos.every(Number.isFinite));
    for (let i = 0; i < T.pos.length; i += 3) {
      const y = T.pos[i + 1] - 7, u = Math.abs((T.pos[i] - q.x) * q.tx + (T.pos[i + 2] - q.z) * q.tz), v = Math.abs((T.pos[i + 2] - q.z) * q.tx - (T.pos[i] - q.x) * q.tz), c = Math.max(...T.col.slice(i, i + 3));
      if (q.kind === 'deck') { assert.ok(u <= q.w && v <= q.d, 'light past the deck'); assert.ok(y < 0.2 ? c <= 0.2 && y > DECK.lift : y > DECK.lift + 1.85 && c > 0.9, `${y} ${c}`); continue; }
      if (y < 0.05) { const past = Math.max(u - q.w, v - q.d); if (past > LIT.spill - 0.05) assert.ok(c < 1e-9, 'it ends in the dark, not in an edge'); assert.ok(c < 0.2); } else { const glass = SKYLIGHT.curb + SKYLIGHT.rise * (1 - v / (SKYLIGHT.d / 2)); assert.ok(y <= glass + 0.02 && y > SKYLIGHT.curb && u <= q.w + 0.01 && c > 0.3, `on the glass: ${y} of ${glass}`); }
    }
  }
  assert.ok(all > 1000 && all < 9000, `${all} triangles`);
});

test('the strings run from the parasol to the top of the corner posts, hang between them and never at head height', () => {
  for (const { q } of of('deck')) for (const line of strings(q)) {
    const a = line[0], b = line.at(-1); assert.ok(Math.abs(b[2] - DECK.lift - STRING.end) < 1e-9 && Math.abs(Math.abs(b[0]) - q.w + 0.05) < 1e-9 && Math.abs(Math.abs(b[1]) - q.d + 0.05) < 1e-9);
    line.forEach((p, i) => { const t = i / (line.length - 1); assert.ok(p[2] <= a[2] + (b[2] - a[2]) * t + 1e-9 && p[2] > DECK.lift + 2.05, `${p[2]}`); });
  }
});

test('from far off it is the same thing with a fraction of the faces: as wide, as deep, as high', () => {
  const size = (T) => [0, 1, 2].flatMap((c) => { let a = Infinity, b = -Infinity; for (let i = c; i < T.pos.length; i += 3) { a = Math.min(a, T.pos[i]); b = Math.max(b, T.pos[i]); } return [a, b]; }); let near = 0, far = 0;
  for (const { q } of ON) { const A = newTrim(), B = newTrim(); near += drawLife(A, q, 7); far += drawFar(B, q, 7); size(A).forEach((v, i) => assert.ok(Math.abs(v - size(B)[i]) < (i === 2 ? 0.25 : 0.36), `${q.kind}: ${i} ${v} ${size(B)[i]}`)); }
  assert.ok(far < near / 4, `${far} of ${near}`);
});
