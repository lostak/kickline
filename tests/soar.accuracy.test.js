// Gulls and vultures (src/soar.js): smooth, facing where they go, leaning into the turn, clear of every roof, the same for everybody.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SOAR, soarAt, soarReach } from '../src/soar.js';
import { TOWN, buildTown } from '../src/hilltown.js';
import { buildDry } from '../src/drytown.js';

test('they fly: steady speed, facing the way they go, leaning in, never out of reach', () => {
  for (const S of Object.values(SOAR)) for (let i = 0; i < S.n; i++) for (let t = 0; t < 600; t += 7.3) {
    const a = soarAt(S, i, t), b = soarAt(S, i, t + 1 / 60), v = Math.hypot(b.x - a.x, b.z - a.z) * 60, go = Math.atan2(b.x - a.x, b.z - a.z); assert.ok(v > S.v[0] - 6 && v < S.v[1] + 6, `${v}`); const off = Math.abs(Math.atan2(Math.sin(go - a.yaw), Math.cos(go - a.yaw))); assert.ok(off < 0.65, `${off}`);
    const c = soarAt(S, i, t + 0.5), turn = Math.atan2(Math.sin(c.yaw - a.yaw), Math.cos(c.yaw - a.yaw)); assert.ok(turn * a.bank > 0, 'leans the way it turns'); assert.ok(Math.abs(a.bank) > 0.1 && Math.abs(a.bank) <= 0.55); assert.ok(Math.hypot(a.x - S.x, a.z - S.z) < soarReach(S)); assert.ok(Math.abs(b.y - a.y) * 60 < 0.4); assert.ok(a.beat >= 0.1 && a.beat <= 0.7);
    assert.deepEqual(soarAt(S, i, t), a);
  }
});
test('gulls over Fogline and vultures over Dry Fork: above everything under them', () => {
  for (const [S, L, base, roof] of [[SOAR.gulls, buildTown(), TOWN.water, 4], [SOAR.vultures, buildDry(), 0, 15]]) {
    const top = (x, z) => { let y = L.world.height(x, z); for (const b of L.buildings) { let on = false; const p = b.pts; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].z > z) !== (p[j].z > z) && x < ((p[j].x - p[i].x) * (z - p[i].z)) / (p[j].z - p[i].z) + p[i].x) on = !on; if (on) y = Math.max(y, L.world.height(x, z) + (b.h || b.height || 12)); } return y; };
    let least = Infinity; for (let i = 0; i < S.n; i++) for (let t = 0; t < 400; t += 3.7) { const b = soarAt(S, i, t); least = Math.min(least, base + b.y - top(b.x, b.z)); } assert.ok(least > roof, `${least} m over the roofs`);
  }
});
