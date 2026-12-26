// The motel sign in Dry Fork (src/motel.js): where it stands, that you can't ride through it, its bulbs and its bad tube.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOTEL, ARROW, bulbs, chase, flicker } from '../src/motel.js';
import { DRY, buildDry, toBank } from '../src/drytown.js';
import { SIDEWALK_W } from '../src/streets.js';

test('it stands behind the sidewalk of Main Street, clear of every house, and its board hangs over your head', () => {
  const L = buildDry(), main = DRY.avenues.find((a) => a.main), { x, z } = MOTEL, street = main.x + main.w / 2; assert.ok(x - MOTEL.foot > street + SIDEWALK_W); assert.ok(DRY.streets.every((s) => Math.abs(s.z - z) > DRY.streetW / 2 + SIDEWALK_W)); assert.ok(toBank(x, z) > 4);
  assert.ok(x + 0.75 - MOTEL.w > street - 1.2, 'not out over the cars'); assert.ok(MOTEL.low > 3);
  for (const b of L.buildings) { let on = false; const p = b.pts; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { if ((p[i].z > z) !== (p[j].z > z) && x < ((p[j].x - p[i].x) * (z - p[i].z)) / (p[j].z - p[i].z) + p[i].x) on = !on; assert.ok(Math.hypot(p[i].x - x, p[i].z - z) > 4); } assert.ok(!on); }
  for (const t of [...L.trees, ...L.dressing.filter((q) => q.x != null)]) assert.ok(Math.hypot(t.x - x, t.z - z) > 1.5, JSON.stringify(t).slice(0, 80));
  assert.ok(L.world.height(x, z) > 8, 'you can hit it'); assert.ok(L.world.height(x + 1, z) < 0.3 && L.world.height(x - 1.5, z) < 0.3);
});
test('the bulbs run evenly down the arrow, on the board, and the light runs with them', () => {
  const b = bulbs(); assert.ok(b.length > 18 && b.length < 40, `${b.length}`); assert.deepEqual([b[0].x, b[0].y], [ARROW[0][0] * MOTEL.w, ARROW[0][1] * MOTEL.h]);
  for (let i = 1; i < b.length; i++) { const d = Math.hypot(b[i].x - b[i - 1].x, b[i].y - b[i - 1].y); assert.ok(d > 0.34 && d <= MOTEL.step + 1e-9, `${d}`); assert.ok(b[i].x > 0 && b[i].x < MOTEL.w && b[i].y > 0 && b[i].y < MOTEL.h); }
  for (let t = 0; t < 3; t += 0.05) { let lit = 0; for (let i = 0; i < 30; i++) { const k = chase(i, t); assert.ok(k >= 0.12 && k <= 1); if (k === 1) lit++; assert.equal(chase(i + 1, t + 1 / 7).toFixed(6), k.toFixed(6), 'one on, a seventh of a second later'); } assert.equal(lit, 10); }
});
test('the bad tube: steady nearly always, a stutter now and then, never off for long', () => {
  let bad = 0, run = 0, worst = 0; const n = 113 * 60; for (let i = 0; i < n; i++) { const f = flicker(i / 60); assert.ok(f === 1 || f === 0.15); if (f < 1) { bad++; worst = Math.max(worst, ++run); } else run = 0; } assert.ok(bad > 20 && bad / n < 0.08, `${bad}`); assert.ok(worst < 24);
});
