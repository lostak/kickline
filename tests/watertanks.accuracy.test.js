// Water tanks stand on the flat roofs of the towns that have them, on the roof and clear of its edge and of what else is up there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TANKS, waterTank, waterTankShape } from '../src/watertanks.js';
import { buildingLook, planWalls } from '../src/facade.js';
import { BUILT } from '../src/region.js';

const box = (w, d, a = 0.4) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => ({ x: x * Math.cos(a) - z * Math.sin(a) + 30, z: x * Math.sin(a) + z * Math.cos(a) - 12 }));
const town = (climate, n = 600) => Array.from({ length: n }, (_, i) => { const w = 6 + (i % 9), d = 6 + (i % 5), b = { id: 8e12 + i * 104729, h: 3 + (i % 11), pts: box(w, d), kind: 'yes' }, look = buildingLook(b, climate), plan = planWalls(b, look, { ground: 0, roof: b.h }); return { b, look, plan, w, d, tank: look.pitched ? null : waterTank(b, plan, b.h, climate) }; });
test('in Rio and Kampala a good half of the houses have flat roofs, most of those a tank; in London and Ohio none', () => {
  const rio = town('tropic'), flat = rio.filter((q) => !q.look.pitched), has = flat.filter((q) => q.tank); assert.ok(flat.length / rio.length > 0.45 && flat.length / rio.length < 0.8, `${flat.length}`); assert.ok(has.length / flat.length > 0.6 && has.length / flat.length < 0.85, `${has.length} of ${flat.length}`);
  for (const c of ['london', 'mixed', 'brick', 'euro', 'city', 'asia']) assert.ok(town(c, 200).every((q) => !q.tank), c); for (const c of ['mixed', 'brick', 'city', 'euro', 'oldbrick']) assert.ok(!BUILT[c].flat && town(c, 200).filter((q) => q.look.style === 'house').every((q) => q.look.pitched), `${c} keeps its pitched roofs`);
  assert.equal(buildingLook({ id: 5, h: 5, kind: 'house', roof: 'gabled' }, 'tropic').pitched, true, 'what the map says goes first');
  assert.ok(new Set(has.map((q) => q.tank.col.join())).size >= 4);
});
test('a tank stands on its roof, whole, clear of the parapet and of what is there', () => {
  let n = 0; for (const { b, plan, w, d, tank } of town('tropic')) {
    if (!tank) continue; n++; const x = tank.x - 30, z = tank.z + 12, u = Math.abs(x * Math.cos(0.4) + z * Math.sin(0.4)), v = Math.abs(-x * Math.sin(0.4) + z * Math.cos(0.4)); assert.ok(u + tank.r < w / 2 - 0.3 && v + tank.r < d / 2 - 0.3, `${u} ${v} of ${w} ${d}`); assert.equal(tank.y, b.h); assert.ok(tank.r >= TANKS.r[0] && tank.r <= TANKS.r[1] && tank.h < 1.4);
    assert.deepEqual(waterTank(b, plan, b.h, 'tropic'), tank, 'the same one every time'); const other = waterTank(b, plan, b.h, 'tropic', [{ x: tank.x, z: tank.z, r: 1 }]); if (other) assert.ok(Math.hypot(other.x - tank.x, other.z - tank.z) >= 1 + other.r + 0.3 - 1e-9);
  } assert.ok(n > 150);
  assert.equal(waterTank({ id: 1, h: 60, kind: 'yes' }, { ring: [] }, 60, 'tropic'), null, 'none on a tower'); const small = { id: 8e12, h: 3, pts: box(1.6, 1.6), kind: 'yes' }; assert.equal(waterTank(small, planWalls(small, buildingLook(small, 'tropic'), { ground: 0, roof: 3 }), 3, 'tropic'), null, 'nor where there is no room');
});
test('the tank is a meter across and high, sits in its roof, and is cheap', () => {
  const g = waterTankShape(); g.computeBoundingBox(); const { min, max } = g.boundingBox; assert.ok(Math.abs(max.y - 1) < 1e-6 && min.y < 0 && max.x > 0.5 && max.x < 0.56); assert.ok(g.index.count / 3 <= 150, `${g.index.count / 3}`); const N = g.attributes.normal, P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0.2 && P.getY(i) < 0.8) assert.ok(N.getX(i) * P.getX(i) + N.getZ(i) * P.getZ(i) > 0, 'its skin looks outward');
});
