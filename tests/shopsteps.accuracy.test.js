// Shops on a steep street step down with it (facade.js stepsOf): every door is at the sidewalk before it, the wall has no hole and no part
// twice, and the floors over the shops keep one line of windows, none of them cut by a step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP, FLAG, ROW, SHOP_H, buildingLook, opening, planWalls, shopFloor } from '../src/facade.js';
import { newTrim, shopLedge, awnings } from '../src/trim.js';
import { bladesOf } from '../src/blades.js';

const toStreet = (m, e) => e.nz < -0.9 && m.z < 1;
const pts = (w, kink) => (kink ? [{ x: 0, z: 0 }, { x: w * 0.4, z: 0.02 }, { x: w, z: 0 }, { x: w, z: 14 }, { x: 0, z: 14 }] : [{ x: 0, z: 0 }, { x: w, z: 0 }, { x: w, z: 14 }, { x: 0, z: 14 }]);
const plan = (id, w, h, slope, kink = false) => {
  const b = { id, h, kind: 'shop', pts: pts(w, kink) }, look = buildingLook(b), land = (x) => Math.max(0, slope > 0 ? x * slope : (x - w) * slope);
  return { b, look, land, p: planWalls(b, look, { ground: 0, foot: 1, roof: h, street: toStreet, lift: (m) => land(m.x) }) };
};
const front = (p) => p.quads.filter((q) => q.nz < -0.9).map((q) => ({ ...q, s0: Math.min(q.a.x, q.c.x), s1: Math.max(q.a.x, q.c.x) }));

test('each shop stands at the sidewalk before it, or there is none where the hill leaves it no room', () => {
  let shops = 0, none = 0; for (let id = 1; id < 40; id++) for (const [w, h] of [[24, 13], [40, 9], [31, 5]]) for (const slope of [0.06, 0.12, -0.12, 0.2]) {
    const { p, land } = plan(id, w, h, slope, id % 3 === 0); assert.ok(p.units.length); assert.ok(p.units[0].ys, `${w} m at ${slope}`);
    for (const u of p.units) for (let i = 0; i < u.bays; i++) {
      const s = (i + 0.5) * u.bay - u.at; if (s < 0 || s > u.e.l) continue; const x = u.e.a.x + u.e.tx * s, y = shopFloor(u, i); if (y === null) { assert.ok(land(x) > h - SHOP_H - 0.4, 'no shop, though there is room'); none++; continue; }
      if (land(x) < h - SHOP_H - 0.35) assert.ok(Math.abs(y - land(x)) < STEP.in + 1e-6, `door ${y.toFixed(2)}, sidewalk ${land(x).toFixed(2)}`); shops++;
    }
  }
  assert.ok(shops > 1500 && none > 20, `${shops}, ${none}`);
});

test('a street that hardly climbs has one doorstep for the whole row', () => {
  for (let id = 1; id < 20; id++) { const { p } = plan(id, 30, 12, 0.02); assert.ok(p.units.every((u) => !u.ys)); }
});

test('the stepping wall is whole: every place on it is covered once, from under the ground to the roof', () => {
  for (let id = 1; id < 40; id++) for (const [w, h] of [[24, 13], [40, 9], [31, 5], [18, 21]]) for (const slope of [0.07, 0.15, -0.1]) {
    const F = front(plan(id, w, h, slope, id % 3 === 0).p); for (let s = 0.13; s < w; s += 0.61) {
      const C = F.filter((q) => q.s0 < s && q.s1 > s).sort((p, q) => p.y0 - q.y0); assert.ok(C[0].y0 <= -0.99, 'from under the ground'); let y = C[0].y1;
      for (const q of C.slice(1)) { assert.ok(Math.abs(q.y0 - y) < 1e-6, `${id}: at ${s.toFixed(2)} ${y.toFixed(2)} then ${q.y0.toFixed(2)}`); y = q.y1; } assert.ok(Math.abs(y - h) < 1e-6 || y > h);
    }
  }
});

test('the windows over the shops keep one line, whole and clear of the shops', () => {
  let seen = 0, tall = 0; for (let id = 1; id < 60; id++) for (const slope of [0.08, 0.16, -0.12]) {
    const { p, look } = plan(id, 36, 15, slope), F = front(p), W = F.filter((q) => q.row === look.row && !(q.flags & FLAG.blank) && q.y1 - q.y0 > 1), S = F.filter((q) => q.row === ROW.shop); assert.ok(W.length);
    const line = new Set(W.map((q) => (((q.y0 - q.v0 * q.floor) % q.floor) + q.floor).toFixed(4))); assert.equal(line.size, 1); tall += S.filter((q) => q.floor > SHOP_H + 0.7).length;
    for (const q of W) {
      const o = opening(q.row, q.bay, q.floor), zero = q.y0 - q.v0 * q.floor; for (let i = Math.floor(q.u0 + 1e-6); i < q.u1 - 1e-6; i++) {
        const mid = (i + 0.5 - q.u0) * q.bay, l = q.s1 - q.s0; if (i >= q.u0 - 1e-6 && i + 1 <= q.u1 + 1e-6) assert.ok(mid - o.hw > -1e-6 && mid + o.hw < l + 1e-6, 'a whole window'); else assert.fail(`half a bay: ${q.u0} to ${q.u1}`);
        const at = q.a.x + (q.c.x - q.a.x) * mid / l, foot = zero + (Math.ceil(q.v0 - 1e-6) + 0.5) * q.floor - o.hh, under = S.filter((r) => r.s0 < at + o.hw && r.s1 > at - o.hw); for (const r of under) assert.ok(foot > r.y0 + SHOP_H, 'over the sign'); seen++;
      }
    }
  }
  assert.ok(seen > 1500 && tall > 60, `${seen}, ${tall}`);
});

test('ledges, awnings and signs hang at the height of their own shop', () => {
  let blades = 0, cloth = 0; for (let id = 1; id < 60; id++) {
    const { b, p, look, land } = plan(id, 40, 14, 0.12); let T = newTrim(); shopLedge(T, p); const at = (T) => Array.from({ length: T.pos.length / 3 }, (_, i) => T.pos.slice(i * 3, i * 3 + 3));
    const L = at(T); assert.ok(L.length); for (const [x, y] of L) assert.ok(Math.abs(y - SHOP_H - land(x)) < STEP.in + 0.12 * p.units[0].bay * 0.5 + 0.35, `ledge ${y} at ${x}`);
    T = newTrim(); awnings(T, p, b); for (const [x, y] of at(T)) { cloth++; assert.ok(y - land(x) > 1.5 && y - land(x) < 3.9, `awning ${(y - land(x)).toFixed(2)} m up`); }
    for (const s of bladesOf(p, look, b, { climate: 'europe', roof: 14, lowest: (x) => land(x) })) { blades++; assert.ok(s.y0 - land(s.x) > 1.8 && s.y0 - land(s.x) < 6, `${s.kind} ${(s.y0 - land(s.x)).toFixed(2)} m up`); }
  }
  assert.ok(blades > 30 && cloth > 500, `${blades}, ${cloth}`);
});
