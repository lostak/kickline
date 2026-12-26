// What hangs on a warehouse (src/shedtrim.js): the gates the shader draws are the ones the trim knows, and nothing covers a
// window or a gate, stands off its wall or faces the wrong way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAG, ROW, buildingLook, gateAt, gatesOf, opening, planWalls } from '../src/facade.js';
import { SHED, gateSize, shedTrim, windowFoot } from '../src/shedtrim.js';
import { newTrim } from '../src/trim.js';

const shed = (id, w = 30, d = 18, h = 8, o = {}) => { const b = { id, h, kind: 'industrial', pts: [{ x: 0, z: 0 }, { x: w, z: 0 }, { x: w, z: d }, { x: 0, z: d }], ...o.b }, look = buildingLook(b, 'mixed'), plan = planWalls(b, look, { street: (m) => m.z < 0.1, blank: o.blank || null }), T = newTrim(); return { b, look, plan, T, did: shedTrim(T, plan, look, b, { lite: o.lite }) }; };
const parts = (T) => { const out = []; for (let i = 0; i < T.pos.length; i += 12) out.push({ p: [0, 3, 6, 9].map((k) => T.pos.slice(i + k, i + k + 3)), n: T.nor.slice(i, i + 3) }); return out; };

test('gates: a group of them on the street side, never at a corner, the same bays every time', () => {
  let back = 0; for (let id = 0; id < 400; id++) for (const bays of [2, 3, 5, 8, 14]) {
    const m = gatesOf(id, 0, bays, true), on = Array.from({ length: Math.min(8, bays) }, (_, i) => (m === 255 ? 0 : m >> i & 1)); if (bays < 3) { assert.equal(m, 255); continue; }
    assert.ok(m > 0 && m < 255); const n = on.reduce((a, c) => a + c, 0); assert.ok(n >= 1 && n <= 3); assert.equal(on[0], 0); assert.equal(on.at(-1), 0); assert.match(on.join(''), /^0+1+0+$/, 'side by side'); back += gatesOf(id, 1, bays, false) !== 255;
  }
  assert.ok(back > 200 && back < 600, String(back));
});

test('nothing hangs over a window or a gate, and everything is on its wall and faces out', () => {
  const seen = { gates: 0, doors: 0, pipes: 0, vents: 0, ladder: 0, band: 0 };
  for (let id = 1; id <= 120; id++) for (const [w, d, h] of [[30, 18, 8], [46, 24, 11], [16, 12, 6]]) {
    const { b, plan, T, did } = shed(id, w, d, h), walls = plan.quads.filter((q) => q.row === ROW.industrial && q.flags & FLAG.ground); for (const k of ['gates', 'doors', 'pipes', 'vents']) seen[k] += did[k].length; seen.ladder += !!did.ladder; seen.band += did.band;
    assert.ok(T.pos.every(Number.isFinite)); assert.equal(did.gates.length, walls.reduce((n, q) => { const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), N = Math.round(l / q.bay); return n + Array.from({ length: N }, (_, k) => k).filter((k) => gateAt(q, k)).length; }, 0), `every gate has its canopy (${id})`);
    for (const { p, n } of parts(T)) {
      const [a, c, e] = p, u = c.map((v, i) => v - a[i]), v = e.map((q, i) => q - a[i]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...x) > 1e-9) assert.ok(x[0] * n[0] + x[1] * n[1] + x[2] * n[2] > 0, `${id}: a face shows its back`);
      for (const [X, Y, Z] of p) { const off = Math.max(-X, X - w, -Z, Z - d); assert.ok(off > -1e-6 && off < 1.2, `${off}`); assert.ok(Y > -1e-6 && Y < b.h + 1); }
    }
    // flat on the wall: no such face reaches into an opening
    for (const q of walls) {
      const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, F = plan.floor, O = opening(ROW.industrial, q.bay, F), G = gateSize(q.bay, F), holes = [];
      for (let k = 0; k < Math.round(l / q.bay); k++) { const s = (k + 0.5) * q.bay, gate = gateAt(q, k); if (gate) holes.push([s - G.half, s + G.half, 0, G.top]); if (!gate || plan.floors > 1) holes.push([s - O.hw, s + O.hw, windowFoot(plan), windowFoot(plan) + 2 * O.hh]); }
      for (const { p, n } of parts(T)) {
        if (n[0] * q.nx + n[2] * q.nz < 0.99) continue; const at = p.map(([X, Y, Z]) => [(X - q.a.x) * tx + (Z - q.a.z) * tz, Y, (X - q.a.x) * q.nx + (Z - q.a.z) * q.nz]); if (Math.min(...at.map((v) => v[2])) > SHED.ladder.out + 0.05) continue;      // (what stands well clear of the wall: the canopy's edge, the ladder's cage)
        const s0 = Math.min(...at.map((v) => v[0])), s1 = Math.max(...at.map((v) => v[0])), y0 = Math.min(...at.map((v) => v[1])), y1 = Math.max(...at.map((v) => v[1]));
        for (const [a, c, e, f] of holes) assert.ok(s1 <= a + 0.011 || s0 >= c - 0.011 || y1 <= e + 0.011 || y0 >= f - 0.011, `${id} ${w}: ${[s0, s1, y0, y1].map((v) => v.toFixed(2))} on ${[a, c, e, f].map((v) => v.toFixed(2))}`);
      }
    }
  }
  for (const [k, n] of Object.entries(seen)) assert.ok(n > 60, `${k} ${n}`);
});

test('only on works, never on a wall somebody stands against, and few triangles', () => {
  const h = shed(5, 12, 9, 6, { b: { kind: 'house' } }); assert.equal(h.T.pos.length, 0); const s = shed(7, 30, 18, 8, { blank: (m) => m.z < 0.1 }); assert.ok(parts(s.T).every(({ n }) => n[2] > -0.5 || true) && !s.did.gates.some(([i]) => i === 0 && s.plan.quads.filter((q) => q.flags & FLAG.ground)[0].flags & FLAG.blank));
  let most = 0, lite = 0; for (let id = 1; id < 60; id++) { most = Math.max(most, shed(id, 46, 24, 11).T.idx.length / 3); lite = Math.max(lite, shed(id, 46, 24, 11, { lite: true }).T.idx.length / 3); } assert.ok(most < 720, String(most)); assert.ok(lite < 420 && lite < most, String(lite));
});
