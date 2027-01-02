// The paintings on bare walls (src/murals.js, src/muralart.js): which walls, what is left of the building's own front,
// how a painting is made to fit, and that everybody who plans that building's walls agrees about it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseMurals, muralQuad, fitOf, MURAL, SHEET_W, SHEET_H } from '../src/murals.js';
import { ART, MW, MH, COLS } from '../src/murallist.js';
import { PAINTS } from '../src/muralart.js';
import { planWalls, buildingLook, wallRing, neighbours, streetSide, FLAG } from '../src/facade.js';
import { createCity } from '../src/citystreets.js';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} is not ${b}`);
const box = (id, x, z, sx, sz, h, kind = 'office') => ({ id, h, kind, roof: 'flat', pts: [{ x: x - sx / 2, z: z - sz / 2 }, { x: x - sx / 2, z: z + sz / 2 }, { x: x + sx / 2, z: z + sz / 2 }, { x: x + sx / 2, z: z - sz / 2 }] });
const road = (x0, z0, x1, z1, hw = 4) => ({ hw, pts: [{ x: x0, z: z0 }, { x: x1, z: z1 }], tags: { highway: 'residential' } });
const wallOf = (b) => { const r = wallRing(b.pts), a = r[b.mural.i], c = r[(b.mural.i + 1) % r.length], l = Math.hypot(c.x - a.x, c.z - a.z); return { a, c, l, nx: -(c.z - a.z) / l, nz: (c.x - a.x) / l, x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 }; };

const city = createCity(), blocks = city.blocks || city.town.blocks, town = city.town || city, painted = blocks.near.filter((b) => b.mural);

test('Kickline City: enough of them to meet, all twelve, none near its twin, and well apart', () => {
  assert.ok(painted.length >= 12 && painted.length <= 16, `${painted.length}`); assert.equal(new Set(painted.map((b) => b.mural.art)).size, ART.length, 'every painting is somewhere');
  const W = painted.map((b) => ({ b, ...wallOf(b) })); for (const p of W) for (const q of W) if (p.b.id < q.b.id) { const d = Math.hypot(p.x - q.x, p.z - q.z); assert.ok(d >= MURAL.gap, `${p.b.id} and ${q.b.id}: ${d}`); if (p.b.mural.art === q.b.mural.art) assert.ok(d >= MURAL.apart, `two of ${ART[p.b.mural.art].id}, ${d} m apart`); }
  const again = createCity(), B = (again.blocks || again.town.blocks).near.filter((b) => b.mural); assert.deepEqual(B.map((b) => [b.id, b.mural]), painted.map((b) => [b.id, b.mural]), 'the same every time');
});

test('nothing stands before one, and you see it from a street', () => {
  for (const b of painted) {
    const w = wallOf(b); for (const s of [-0.45, -0.2, 0, 0.2, 0.45]) for (const d of [0.4, 1.5, 3, 4.8]) { const x = w.x + (w.c.x - w.a.x) * s + w.nx * d, z = w.z + (w.c.z - w.a.z) * s + w.nz * d; assert.ok(!blocks.near.some((o) => o !== b && x > o.x - o.sx / 2 && x < o.x + o.sx / 2 && z > o.z - o.sz / 2 && z < o.z + o.sz / 2), `${b.id}: something in front`); }
    const roads = town.roads || city.roads; let see = false; for (const r of roads) for (let i = 1; i < r.pts.length; i++) for (let t = 0; t <= 1; t += 0.01) { const x = r.pts[i - 1].x + (r.pts[i].x - r.pts[i - 1].x) * t - w.x, z = r.pts[i - 1].z + (r.pts[i].z - r.pts[i - 1].z) * t - w.z; if (x * w.nx + z * w.nz > 1 && Math.hypot(x, z) < 60) see = true; } assert.ok(see, `${b.id} is seen from a street`);
  }
});

test('the building keeps its front: a painted wall has no windows and no door, the others have what they had', () => {
  const roads = town.roads || city.roads, street = streetSide(roads), against = neighbours(blocks.near);
  for (const b of painted) {
    const look = buildingLook(b, 'city'), P = planWalls(b, look, { blank: against(b), street }), bare = planWalls({ ...b, mural: undefined }, look, { blank: against(b), street });
    const on = P.quads.filter((q) => q.paint); assert.ok(on.length); for (const q of on) assert.ok(q.flags & FLAG.blank, `${b.id}: no windows under the paint`); near(on.reduce((n, q) => n + Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z) * (q.y1 - q.y0), 0), P.edges[b.mural.i].l * (b.h + 1), 0.01, 'the whole wall');
    assert.ok(P.units.length || P.quads.some((q) => q.flags & FLAG.door), `${b.id}: a door or a shop is left`); assert.ok(P.quads.some((q) => !(q.flags & FLAG.blank)), 'and windows');
    const face = bare.edges.filter((e) => e.street && !e.blank).reduce((p, e) => (!p || e.l > p.l ? e : p), null), i = bare.edges.indexOf(face); assert.notEqual(i, b.mural.i, `${b.id}: not on its best front`);
    // the street dressing and the renderer ask in different words, and get the same wall
    const other = planWalls(b, look, { ground: 3, roof: 3 + b.h, para: 0.9, street: () => false }); assert.equal(other.edges.findIndex((e) => e.paint), b.mural.i);
  }
});

test('where not: a terrace, a shop the map names, a house with a roof, too small, too far, a wall two buildings share', () => {
  const R = [road(-60, 0, 60, 0), road(14, -60, 14, 60)], one = (B, o = {}) => chooseMurals(B, { roads: R, climate: 'brick', ...o }).map((b) => b.id);
  const lone = () => box(1, 0, 12, 12, 11, 9); assert.deepEqual(one([lone()]), [1]); const w = lone(); one([w]); assert.ok(wallOf(w).nx > 0.9, 'the side that looks on the other street');
  assert.deepEqual(one([lone(), box(2, 11.4, 12, 10, 11, 9), box(3, -11.4, 12, 10, 11, 9), box(4, 0, 22, 34, 8, 9)]).filter((id) => id === 1), [], 'neighbors all round');
  assert.deepEqual(one([{ ...lone(), shops: [{ x: 0, z: 6, name: 'X' }] }]), []); assert.deepEqual(one([{ ...lone(), h: 4 }]), []); assert.deepEqual(one([{ ...lone(), h: 40 }]), []); assert.deepEqual(one([lone()], { reach: 5 }), []); assert.deepEqual(one([{ ...lone(), far: true }]), []); assert.deepEqual(one([lone()], { max: 0 }), []);
  const O = [lone(), box(9, 2, 12, 8.2, 9, 16)]; one(O); assert.ok(!O[0].mural || wallOf(O[0]).nx < 0.5, 'not where a second building stands in the same wall'); assert.deepEqual(chooseMurals([lone()], { roads: [] }), [], 'nobody would see it');
  // chosen again with other company: the old choice is gone
  const b = lone(); one([b]); assert.ok(b.mural); one([b], { reach: 1 }); assert.equal(b.mural, undefined);
});

test('any painting on any shape of wall: never bent more than a hand would, never cut more than it can stand unless there is no other way', () => {
  for (let i = 0; i < ART.length; i++) for (let k = MURAL.shape[0] / 1.55; k < 2.6; k += 0.05) {
    const f = fitOf(i, k), used = (1 - 2 * f.cu) / (1 - 2 * f.cv), shown = k * (1 - 2 * f.side), bend = shown / used, { lose, run } = ART[i];
    assert.ok(bend < MURAL.give + 1e-6 && bend > 1 / MURAL.give - 1e-6, `${ART[i].id} at ${k}: bent ${bend}`); assert.ok(f.cu >= 0 && f.cu < 0.5 && f.cv >= 0 && f.cv < 0.5 && f.side >= 0 && f.side < 0.5);
    if (!f.cut) { assert.ok(2 * f.cu <= lose[0] + 1e-6 && 2 * f.cv <= lose[1] + 1e-6, `${ART[i].id} at ${k}: cut`); } if (f.side) assert.ok(run, `${ART[i].id} has no ends to go on`);
  }
  // and the city's walls all got one that suits them
  for (const b of painted) { const l = wallOf(b).l, h = b.h + 0.4 - MURAL.head - MURAL.foot; assert.ok(fitOf(b.mural.art, l / h / (MW / MH)).cut < 0.12, `${b.id}: ${ART[b.mural.art].id}`); }
});

test('the paint: on the wall, a finger off it, from end to end, the right way up and round', () => {
  for (const b of painted) {
    const look = buildingLook(b, 'city'), P = planWalls(b, look, { ground: 2, roof: 2 + b.h, para: 0.9 }), M = muralQuad(b, P, { ground: 2, roof: 2 + b.h, para: 0.9 }), w = wallOf(b); let wide = 0;
    for (const q of M.quads) {
      const [p0, p1, p2, p3] = q.pts, [u0, v0, u1, v1] = q.uv, l = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]); wide += l; near(p0[1], 2 + MURAL.foot, 1e-6, 'foot'); near(p2[1], 2 + b.h + 0.9 - MURAL.head, 1e-6, 'top'); assert.equal(p3[1], p2[1]);
      for (const p of q.pts) near((p[0] - w.a.x) * w.nx + (p[2] - w.a.z) * w.nz, MURAL.out, 1e-6, 'off the wall');
      const nx = (p1[1] - p0[1]) * (p3[2] - p0[2]) - (p1[2] - p0[2]) * (p3[1] - p0[1]), nz = (p1[0] - p0[0]) * (p3[1] - p0[1]) - (p1[1] - p0[1]) * (p3[0] - p0[0]); assert.ok(nx * w.nx + nz * w.nz > 0, 'faces out');
      const c = b.mural.art % COLS, r = Math.floor(b.mural.art / COLS); assert.ok(u0 * SHEET_W >= c * MW && u1 * SHEET_W <= (c + 1) * MW && u0 <= u1); assert.ok((1 - v1) * SHEET_H >= r * MH && (1 - v0) * SHEET_H <= (r + 1) * MH && v1 > v0, 'only its own part of the sheet, not upside down');
    }
    near(wide, w.l, 1e-6, 'all of it'); assert.ok(M.h > 3);
  }
  assert.equal(new Set(ART.map((a) => a.id)).size, 12); assert.deepEqual(PAINTS.map((a) => a.id), ART.map((a) => a.id), 'each painting has its line in the list'); assert.equal(muralQuad({ ...painted[0], mural: undefined }, planWalls(painted[0], buildingLook(painted[0], 'city')), {}), null);
});
