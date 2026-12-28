// Old fronts of stone and plaster (src/stonefronts.js, and CUT in src/facade.js): which buildings are one, that the grooved ground floor is the
// same wall in two pieces, that how the stone is cut reaches the shader without touching what else its flags say, and that moldings and
// window heads sit where a mason would put them: on the street, between the floors, over a window and clear of the next one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as F from '../src/facade.js';
import { newTrim, mansardRoof, hangings } from '../src/trim.js';
import { BUILT } from '../src/region.js';
import { FRONT, beltsOf, belts, gables, headsOf, trimOf } from '../src/stonefronts.js';

const rect = (x, z, w, d) => [{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }];
const street = (m, e) => e.nz < -0.5, ids = [...Array(400)].map((_, i) => (i + 1) * 104729);
const made = (id, climate, more = {}) => { const b = { id, h: 17, pts: rect(0, 0, 18, 11), kind: 'apartments', ...more }, look = F.buildingLook(b, climate); return { b, look, plan: F.planWalls(b, look, { street }) }; };

test('old fronts stand where towns are built of stone and plaster, on buildings of a few floors, and nowhere else', () => {
  for (const [climate, B] of Object.entries(BUILT)) {
    let old = 0, can = 0, lime = 0, brick = 0; for (const id of ids) {
      const { look } = made(id, climate), pale = look.mat === F.MAT.stone || look.mat === F.MAT.stucco; if (pale) can++; if (look.mat === F.MAT.brick && !look.white) brick++; if (!look.front) continue; assert.ok(!look.white);
      if (pale) old++; else { lime++; assert.equal(look.mat, F.MAT.brick, `${climate}: of stone, plaster or brick`); const { mat, cut, col } = look.front.base; assert.equal(mat, F.MAT.stone); assert.ok(cut === F.CUT.fine || cut === F.CUT.grooved); assert.ok(Math.min(col.r, col.g, col.b) > 0.35 && col.r >= col.b, 'pale limestone'); assert.equal(look.cut, 0, 'the brick over it is brick'); }
    }
    if (!B.fronts) assert.equal(old, 0, climate); else assert.ok(can > 20 && Math.abs(old / can - B.fronts) < 0.12, `${climate}: ${old} of ${can}, meant ${B.fronts}`);
    if (!B.prewar) assert.equal(lime, 0, climate); else assert.ok(brick > 20 && Math.abs(lime / brick - B.prewar) < 0.12, `${climate}: ${lime} of ${brick} brick ones, meant ${B.prewar}`);
    for (const id of ids.slice(0, 60)) for (const more of [{ h: 5 }, { h: 80 }, { kind: 'garage', h: 9 }, { kind: 'industrial', h: 12 }]) assert.equal(made(id, climate, more).look.front, null, `${climate} ${JSON.stringify(more)}`);
  }
  for (const c of ['paris', 'euro', 'med', 'luso', 'nordic', 'london']) assert.ok(BUILT[c].fronts > 0.3, c); for (const c of ['city', 'brick', 'mixed', 'dry', 'asia', 'africa', 'isles', 'tropic']) assert.ok(!BUILT[c].fronts, c); for (const c of ['brick', 'city']) assert.ok(BUILT[c].prewar > 0.3, c); for (const c of ['med', 'dry', 'asia', 'tropic', 'bayarea']) assert.ok(!BUILT[c].prewar, c);
});

test('the grooved ground floor is the same wall in two pieces, on the street only, with the door in it', () => {
  let n = 0; for (const id of ids) {
    const { b, look, plan } = made(id, 'paris'); if (!look.front || !look.front.base) continue; n++; assert.equal(look.front.base.cut, F.CUT.grooved);
    const whole = F.planWalls(b, { ...look, front: null }, { street }), low = plan.quads.filter((q) => q.white), one = whole.quads.find((q) => q.nz < -0.5 && q.y1 > 1), up = plan.quads.find((q) => !q.white && q.nz < -0.5 && q.y1 > 5);
    assert.equal(low.length, 1); assert.equal(low[0].y1, up.y0); assert.ok(Math.abs(low[0].y1 - plan.floor) < 1e-9); assert.equal(low[0].y0, one.y0); assert.equal(up.y1, one.y1); assert.equal(low[0].door, one.door); for (const k of ['row', 'bay', 'floor', 'floors', 'u0', 'u1', 'bays']) assert.equal(up[k], one[k], k);
    assert.deepEqual(plan.quads.filter((q) => q.nz > -0.5), whole.quads.filter((q) => q.nz > -0.5));
  }
  assert.ok(n > 60, `${n}`);
});

test('how the stone is cut travels in the two top bits, everything else the flags say stays as it was, and only stone and plaster have it', () => {
  const all = Object.values(F.FLAG).reduce((a, v) => a | v, 0); assert.ok(all < F.CUT.bit && all + 3 * F.CUT.bit <= 255, 'they fit in one byte, side by side');
  const q = (flags) => ({ a: { x: 0, z: 0 }, c: { x: 9, z: 0 }, y0: 0, y1: 9, u0: 0, u1: 3, v0: 0, v1: 3, nx: 0, nz: -1, row: 3, bay: 3, floor: 3, bays: 3, floors: 3, flags, door: 255 }), col = { r: 0.5, g: 0.5, b: 0.5 };
  for (const cut of [0, 1, 2, 3]) for (const flags of [0, 1, F.FLAG.ground | F.FLAG.door, F.FLAG.blank | F.FLAG.low, all]) for (const mat of Object.values(F.MAT)) {
    const W = F.newWalls(); F.pushPlan(W, [q(flags)], { mat, col, cut }, 5); const got = W.a[2], can = mat === F.MAT.stone || mat === F.MAT.stucco; assert.equal(got & 63, flags); assert.equal(got >> 6, can ? cut : 0);
  }
  // (the triangle under a gable has no corners to dress)
  const W = F.newWalls(); F.pushGable(W, { a: { x: 0, z: 0 }, c: { x: 9, z: 0 }, y0: 9, apex: { x: 4.5, y: 12, z: 0 } }, { mat: F.MAT.stucco, col, cut: F.CUT.quoins, row: 3 }, 5); assert.equal(W.a[2] >> 6, 0);
  for (const climate of Object.keys(BUILT)) for (const id of ids.slice(0, 120)) { const { look } = made(id, climate); assert.ok(look.cut >= 0 && look.cut <= 3); if (look.cut === F.CUT.fine) assert.equal(look.mat, F.MAT.stone); if (look.cut === F.CUT.quoins) assert.ok(look.front && look.mat === F.MAT.stucco); assert.notEqual(look.cut, F.CUT.grooved, 'never the whole wall'); }
});

test('moldings run along the street between the floors, face outward, stand out a hand, and keep clear of windows, bays and rising ground', () => {
  let n = 0; for (const id of ids) {
    const { b, look, plan } = made(id, 'paris'); if (!look.front) continue; n++;
    const L = beltsOf(plan, look, b, 2), o = F.opening(look.row, plan.quads[0].bay, plan.floor); assert.equal(L.length, plan.floors >= FRONT.tall ? 2 : 1); assert.ok(Math.abs(L[0].y - 2 - plan.floor) < 1e-9); if (L[1]) assert.ok(Math.abs(L[1].y - 2 - (plan.floors - 1) * plan.floor) < 1e-9);
    assert.ok(plan.floor / 2 - o.hh > FRONT.under - 0.02, 'over the window below it'); assert.ok(plan.floor / 2 - o.hh > FRONT.over, 'and under the next');
    const T = newTrim(), lengths = belts(T, plan, look, b, { ground: 2 }); assert.equal(lengths, L.length, 'one wall on the street'); assert.ok(T.idx.length / 3 <= L.length * 14);
    for (let i = 0; i < T.pos.length; i += 3) { assert.ok(T.pos[i + 2] <= -5.5 + 1e-9 && T.pos[i + 2] >= -5.5 - FRONT.out - 1e-9, 'on the street wall'); assert.ok(L.some(({ y }) => Math.abs(T.pos[i + 1] - y) <= 0.17)); }
    for (let i = 0; i < T.idx.length; i += 3) { const [p, q, r] = [0, 1, 2].map((k) => T.pos.slice(T.idx[i + k] * 3, T.idx[i + k] * 3 + 3)), N = T.nor.slice(T.idx[i] * 3, T.idx[i] * 3 + 3), u = q.map((v, k) => v - p[k]), v = r.map((w, k) => w - p[k]); assert.ok((u[1] * v[2] - u[2] * v[1]) * N[0] + (u[2] * v[0] - u[0] * v[2]) * N[1] + (u[0] * v[1] - u[1] * v[0]) * N[2] > 0, 'faces outward'); }
    assert.equal(beltsOf(plan, look, { ...b, oriels: [{}] }, 0).length, 0); assert.equal(beltsOf(plan, look, { ...b, sections: [{}] }, 0).length, 0); assert.equal(belts(newTrim(), plan, look, b, { skip: true }), 0);
    assert.equal(belts(newTrim(), plan, look, b, { ground: 0, lowest: () => plan.floor }), L.length - 1, 'the hill is up to the first one'); for (const c of trimOf(look, id)) assert.ok(c > 0 && c <= 0.75);
  }
  assert.ok(n > 100); const shop = ids.map((id) => made(id, 'paris', { kind: 'shop' })).find(({ look, plan }) => look.front && plan.base && plan.floors >= FRONT.tall); assert.ok(shop); assert.equal(beltsOf(shop.plan, shop.look, shop.b).length, 1, 'over a shop there is a ledge already');
});

test('a head sits over the middle of its window, wider than it, under the next floor, on the best floor and never on the top one', () => {
  let n = 0, two = 0, none = 0; for (const climate of ['paris', 'med', 'euro']) for (const id of ids) {
    const { b, look, plan } = made(id, climate); const H = headsOf(plan, look, b, 1.5); if (!look.front || !look.front.heads) { assert.equal(H.length, 0); none++; continue; } if (!H.length) continue; n++;
    const wall = plan.quads.find((q) => q.nz < -0.5 && !q.white && q.y1 > 5), o = F.opening(look.row, wall.bay, plan.floor), floors = new Set(); if (look.front.both) two++;
    for (const h of H) {
      assert.ok(Math.abs(h.z + 5.5) < 1e-9 && h.nz < -0.99, 'on the street'); const s = Math.hypot(h.x - wall.a.x, h.z - wall.a.z) / wall.bay - 0.5; assert.ok(Math.abs(s - Math.round(s)) < 1e-6, 'in line with a window'); assert.ok(h.w > o.hw + 0.1 && h.w < wall.bay / 2, 'wider than the window, and not into the next');
      const f = Math.floor((h.y - 1.5) / plan.floor), top = 1.5 + f * plan.floor + plan.floor / 2 + o.hh; floors.add(f); assert.ok(h.y > top && h.y < top + 0.15); assert.ok(h.y + h.h < 1.5 + (f + 1) * plan.floor - FRONT.top.under + 0.02, 'under the molding'); assert.ok(f >= 1 && f < plan.floors - 1);
    }
    assert.ok(floors.size <= (look.front.both ? 2 : 1) && floors.has(1));
  }
  assert.ok(n > 200 && two > 40 && none > 100, `${n} ${two} ${none}`);
});

test('a street door is wide and tall, has wall beside it and under the next floor, and the planters stand clear of it', () => {
  let n = 0, wide = 0; for (const climate of ['paris', 'med', 'london', 'nordic']) for (const id of ids.slice(0, 200)) {
    const { look, plan } = made(id, climate), q = plan.quads.find((w) => w.white && w.flags & F.FLAG.door); if (!q) continue; if ((look.white || look.front.base).cut !== F.CUT.grooved) continue; n++;
    for (const step of [0, F.STOOP_H]) { const { hw, hh } = F.gateSize(q.bay, q.floor, step); assert.ok(hw >= 0.7 && hw <= F.GATE.half, `half ${hw} m wide`); assert.ok(2 * hh >= 2 - 1e-9 && 2 * hh <= 2.9, `${2 * hh} m high`); assert.ok(hw + F.GATE.band < q.bay / 2, 'its band stays in its bay'); assert.ok(step + 2 * hh + (step ? 0 : 0.34) < q.floor - FRONT.under + 0.05, 'and its key under the molding (over a stoop the arch alone)'); assert.ok(2 * hh - F.GATE.fan > 1.2 && F.GATE.rise < F.GATE.fan, 'the arch is over the leaves'); if (hw > 1) wide++; }
  }
  assert.ok(n > 80 && wide > n, `${n} ${wide}`);
  // the lamp beside it, the band and the planters are placed from the same numbers as the door
  const src = readFileSync(new URL('../src/facade.js', import.meta.url), 'utf8'), dress = readFileSync(new URL('../src/dressing.js', import.meta.url), 'utf8'); assert.equal(src.split('min(${f2(GATE.half)}').length, 2); assert.match(dress, /gateSize\(w\.bay, w\.floor\)\.hw \+ GATE\.band/);
});

test('a wall in two pieces still counts once: every window in a Paris roof is there one time, balconies and air conditioners hang as on a whole wall', () => {
  let n = 0, hung = 0; for (const climate of ['paris', 'med', 'city']) for (const id of ids.slice(0, 200)) {
    const { b, look, plan } = made(id, climate); if (!look.front || !look.front.base) continue; const whole = F.planWalls(b, { ...look, front: null }, { street });
    if (look.mansard) { const A = mansardRoof(newTrim(), plan, look, 15).dormers, W = mansardRoof(newTrim(), whole, look, 15).dormers; assert.deepEqual(A.map((d) => [d.x, d.z]), W.map((d) => [d.x, d.z])); if (A.length) n++; }
    const h = hangings(plan, look, b, { climate }), w = hangings(whole, look, b, { climate }); for (const k of ['ac', 'balconies', 'escapes']) { const at = (L) => L.map((v) => [v.x, v.y, v.z].map((c) => +c.toFixed(4)).join()).sort(); assert.deepEqual(at(h[k]), at(w[k]), k); hung += h[k].length; }
  }
  assert.ok(n > 20 && hung > 500, `${n} ${hung}`);
});

test('some grand houses have small gables on the heads of their best floor: on the head, clear of the window over it, facing out', () => {
  let n = 0, round = 0, houses = 0, grand = 0; for (const climate of ['paris', 'euro', 'london', 'nordic']) for (let id = 1; id < 260; id++) {
    const { b, look, plan } = made(id, climate); if (!look.front || !look.front.heads) continue; grand++; const heads = headsOf(plan, look, b, 1.5), T = newTrim(), got = gables(T, look, heads, [0.6, 0.6, 0.55]); if (!look.front.gables) { assert.equal(got, 0); continue; } if (!got) continue; houses++; n += got;
    const at = (i) => [T.pos[i * 3], T.pos[i * 3 + 1], T.pos[i * 3 + 2]], best = heads.filter((q) => q.first); let top = -Infinity;
    for (let i = 0; i < T.idx.length; i += 3) {
      const [p, q, r] = [0, 1, 2].map((k) => at(T.idx[i + k])), u = q.map((v, k) => v - p[k]), v = r.map((w, k) => w - p[k]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = T.idx[i] * 3; if (Math.hypot(...c) < 1e-7) continue;
      assert.ok(c[0] * T.nor[m] + c[1] * T.nor[m + 1] + c[2] * T.nor[m + 2] > 0, 'it faces the way it says'); top = Math.max(top, p[1], q[1], r[1]);
    }
    const h = best[0], foot = h.y + h.h; assert.ok(Math.min(...T.pos.filter((_, i) => i % 3 === 1)) >= foot - 1e-6); assert.ok(top - foot >= FRONT.gable.least - 1e-6 && top <= h.y - FRONT.head.up + h.room - FRONT.gable.clear + 1e-6, `${(top - foot).toFixed(2)} m high`); if (look.front.gables === 'turns') round++;
  }
  assert.ok(houses > grand * 0.15 && houses < grand * 0.5, `${houses} of ${grand}`); assert.ok(round > 10 && n > 200);
});
