// Walls on a hill (facade.js lowWindow, unsunk): a window the street comes up to is cut shorter from below, a basement that comes out of the
// ground has windows of its own, and nowhere along a sidewalk is there a whole storey of nothing but wall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planWalls, buildingLook, unsunk, lowWindow, opening, newWalls, pushPlan, FLAG, LOW, ROW } from '../src/facade.js';
import { readFileSync } from 'node:fs';

const house = (id, more = {}) => ({ id, pts: [{ x: 0, z: 8 }, { x: 26, z: 8 }, { x: 26, z: 20 }, { x: 0, z: 20 }], h: 13, kind: 'apartments', ...more });
const toStreet = (mid, e) => e.nz < -0.9;
const plan = (b, look, land, up) => planWalls(b, look, { ground: up, foot: 1 + up, roof: b.h, street: toStreet, level: (x, z) => land(x, z) - up });
// Every window as it is drawn: where, from what height to what height, and whether it is a short one
function windows(Q) {
  const out = [];
  for (const q of Q) {
    const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), o = opening(q.row, q.bay, q.floor), zero = q.y0 - q.v0 * q.floor, short = !!(q.flags & FLAG.low) && q.door < 250;
    if (q.flags & FLAG.blank && !short || [ROW.shop, ROW.lobby, ROW.industrial].includes(q.row)) continue;
    for (let i = Math.ceil(q.u0 - 0.5); i + 0.5 < q.u1; i++) for (let f = short ? q.floors - 1 : Math.max(0, Math.ceil(q.v0 - 0.5)); f < q.floors && zero + (f + 0.5) * q.floor < q.y1; f++) {
      const s = (i + 0.5 - q.u0) * q.bay, mid = zero + (f + 0.5) * q.floor, door = !short && !!(q.flags & (FLAG.door | FLAG.back)) && i === q.door && f === 0;
      out.push({ q, i, x: q.a.x + (q.c.x - q.a.x) * s / l, z: q.a.z + (q.c.z - q.a.z) * s / l, nx: q.nx, nz: q.nz, foot: short ? mid + o.hh - q.door / 10 : mid - o.hh, head: mid + o.hh, full: 2 * o.hh, half: q.nz ? o.hw : 0, short, door });
    }
  }
  return out;
}
const LOOKS = ['apartments', 'house'], HILLS = [0.03, 0.08, 0.15, -0.1];

test('a short window keeps clear of the ground, has the head of its neighbours and is no taller than they are', () => {
  let n = 0;
  for (const kind of LOOKS) for (const id of [31, 77, 1204, 5]) for (const rise of HILLS) for (const up of [0, 1.5, 2.6]) {
    const land = (x) => (rise > 0 ? rise * x : rise * (x - 26)), b = house(id, { kind }), look = buildingLook(b), p = plan(b, look, land, up);
    for (const w of windows(unsunk(p.quads, land))) {
      if (w.door) continue; const g = Math.max(land(Math.max(0, w.x - w.half)), land(Math.min(26, w.x + w.half)));
      assert.ok(w.foot - g > 0, `${(g - w.foot).toFixed(2)} m in the ground`); if (!w.short) continue; n++;
      assert.ok(w.foot - g >= LOW.clear - 0.5 * Math.abs(rise) - 1e-6, `the sill is ${(w.foot - g).toFixed(3)} clear, ${kind} ${id} ${rise} ${up} ${w.x} ${w.nx} ${w.q.v0} ${w.q.floors} ${w.q.door} ${w.q.floor}`); assert.ok(w.head - w.foot >= LOW.least - 1e-6 && w.head - w.foot <= w.full + 0.05, `${(w.head - w.foot).toFixed(2)} m tall`);
      assert.ok(Math.abs((w.head - w.q.y0 + w.q.v0 * w.q.floor - opening(w.q.row, w.q.bay, w.q.floor).hh) / w.q.floor % 1) - 0.5 < 1e-6, 'on the line of its floor');
      assert.ok(w.foot - g < LOW.clear + LOW.step + 0.5 * Math.abs(rise) + 1e-6 || w.head - w.foot > w.full - LOW.step, 'as tall as there is room for');
    }
  }
  assert.ok(n > 300, `${n} short windows`);
});

test('along a hill a bay on the street is bare only where no window fits, and it is still the same wall', () => {
  let left = 0, gone = 0;
  for (const kind of LOOKS) for (const id of [31, 77, 1204, 5]) for (const rise of HILLS) for (const up of [0, 1.5, 2.6]) {
    const land = (x) => (rise > 0 ? rise * x : rise * (x - 26)), b = house(id, { kind }), p = plan(b, buildingLook(b), land, up), Q = unsunk(p.quads, land), size = (V) => V.reduce((s, q) => s + Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z) * (q.y1 - q.y0), 0);
    assert.ok(Math.abs(size(Q) - size(p.quads)) < 1e-6, 'the same wall'); const low = new Map(), before = new Map();
    for (const [V, M] of [[Q, low], [Q.filter((q) => !(q.flags & FLAG.low)), before]]) for (const w of windows(V)) if (w.nz < -0.9) { const k = w.x.toFixed(2); M.set(k, Math.min(M.get(k) ?? 99, w.foot - land(w.x))); }
    const doors = new Set(windows(Q).filter((w) => w.door).map((w) => w.x.toFixed(2))); for (const [k, v] of low) if (!doors.has(k)) { const w = windows(Q).find((n) => n.x.toFixed(2) === k), room = w.q.floor - w.full + LOW.clear + LOW.least + Math.abs(rise) * (w.half + 0.5); assert.ok(v <= room + 0.02, `bare for ${v.toFixed(2)} m, where a window fits from ${room.toFixed(2)}`); left += v > 2.2; } gone += [...before.values()].filter((v) => v > 2.2).length;
  }
  assert.ok(gone > 200 && left < gone / 5, `2.2 m of nothing in ${left} bays, without short windows in ${gone}`);
});

test('no basement window under the front door, none against a neighbour, none where the land is flat', () => {
  const b = house(77), look = buildingLook(b), land = (x) => 0.02 * x, p = plan(b, look, land, 2.2), Q = unsunk(p.quads, land), door = windows(Q).filter((w) => w.door); assert.ok(door.length);
  for (const d of door) assert.ok(!windows(Q).some((w) => w.short && Math.abs(w.x - d.x) < 0.1 && Math.abs(w.z - d.z) < 0.1), 'under the door');
  const shut = planWalls(b, look, { ground: 2.2, foot: 3.2, roof: 13, street: toStreet, blank: (m, e) => e.nx > 0.9 }); assert.ok(!windows(unsunk(shut.quads, land)).some((w) => w.nx > 0.9), 'against a neighbour');
  const flat = plan(b, look, () => 0, 0); assert.deepEqual(unsunk(flat.quads, () => 0), flat.quads); assert.equal(windows(flat.quads).filter((w) => w.short).length, 0);
  assert.ok(lowWindow(p.quads.find((q) => q.flags & FLAG.low), 1, 0, () => 5) === 0, 'all in the ground');
});

test('what the graphics card is told: the height in tenths of a metre, the floor it is on, and the shader reads it that way', () => {
  const b = house(31), look = buildingLook(b), land = (x) => 0.08 * x, Q = unsunk(plan(b, look, land, 1.5).quads, land), W = newWalls(); pushPlan(W, Q, look, b.id); let n = 0;
  Q.forEach((q, i) => { const a = W.a.slice(i * 16, i * 16 + 4), f = W.b.slice(i * 16, i * 16 + 4); assert.ok(a.every((v) => v >= 0 && v <= 255)); if (q.flags & FLAG.low && q.door < 250) { n++; assert.equal(a[3], q.door); assert.equal(f[3], q.floors); assert.ok(a[2] >= FLAG.low); assert.ok(q.door >= LOW.least * 10 && q.door < 40); } else if (q.flags & FLAG.low) assert.equal(a[3], 255); });
  assert.ok(n > 3); const src = readFileSync(new URL('../src/facade.js', import.meta.url), 'utf8');
  assert.match(src, /kLow = mod\(floor\(kFlags \/ 32\.0\), 2\.0\) >= 1\.0/); assert.equal(FLAG.low, 32); assert.ok(Object.values(FLAG).reduce((s, v) => s + v, 0) < 256, 'the flags fit a byte');
  assert.match(src, /kO\.y = min\(vFa\.w \* 0\.05, vFw\.y\); kCy = vFw\.y - kO\.y;/);
});
