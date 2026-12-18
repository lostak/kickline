// Roads drawn as asphalt with lane paint (render.js buildRoads), checked on the real mesh builder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene3D } from '../src/render.js';

function build(roads, region = 'na', base = () => 0) {
  const ctx = { world: { size: 200, base }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  Scene3D.prototype.buildRoads.call(ctx, { roads, region });
  return ctx.L.kids;
}
const road = (tags, hw, pts) => ({ tags, hw, pts: pts.map(([x, z]) => ({ x, z })) });
const colorOf = (m) => m.material.color.getHexString();

test('asphalt faces up, sits just above the ground and is as wide as the road', () => {
  const base = (x, z) => 0.02 * x + 0.01 * z;            // a gentle slope
  const [asphalt] = build([road({ highway: 'residential' }, 3.5, [[-50, 0], [50, 0]])], 'na', base);
  const p = asphalt.geometry.attributes.position, n = asphalt.geometry.attributes.normal;
  let zmin = Infinity, zmax = -Infinity;
  for (let i = 0; i < p.count; i++) {
    assert.ok(n.getY(i) > 0.99, `normal ${n.getY(i)}`);
    assert.ok(Math.abs(p.getY(i) - (base(p.getX(i), p.getZ(i)) + 0.06)) < 1e-6);
    zmin = Math.min(zmin, p.getZ(i)); zmax = Math.max(zmax, p.getZ(i));
  }
  assert.ok(Math.abs(zmax - zmin - 7) < 1e-6, 'width = 2 x half width');
  // every vertex is no more than 2.5 m along and ~1.75 m across from the next, so it hugs the slope
  assert.ok(p.count >= 41 * 5);
});

test('lane paint: yellow centre in North America, white dashes elsewhere, none on side streets', () => {
  const two = road({ highway: 'tertiary' }, 4.5, [[-60, 0], [60, 0]]);
  const na = build([two], 'na');
  assert.equal(na.length, 2);
  assert.equal(colorOf(na[1]), 'd9a520');
  const eu = build([two], 'world');
  assert.equal(colorOf(eu[1]), 'e8e6df');
  // painted area / line width = painted length: solid = the whole 120 m, dashes (3 m on, 3 m off) = half
  const painted = (m, wd) => { const p = m.geometry.attributes.position; let a = 0; for (let i = 0; i < p.count; i += 3) { const ux = p.getX(i + 1) - p.getX(i), uz = p.getZ(i + 1) - p.getZ(i), vx = p.getX(i + 2) - p.getX(i), vz = p.getZ(i + 2) - p.getZ(i); a += Math.abs(ux * vz - uz * vx) / 2; } return a / wd; };
  assert.ok(Math.abs(painted(na[1], 0.12) - 120) < 0.5, `solid ${painted(na[1], 0.12)}`);
  assert.ok(Math.abs(painted(eu[1], 0.12) - 60) < 3.5, `dashed ${painted(eu[1], 0.12)}`);
  // painted triangles face up
  const n = eu[1].geometry.attributes.normal;
  for (let i = 0; i < n.count; i++) assert.ok(n.getY(i) > 0.99);
  assert.equal(build([road({ highway: 'residential' }, 3.5, [[-60, 0], [60, 0]])]).length, 1, 'no paint on a residential street');
});

test('wide two-way roads in North America get a double yellow line; one-way roads get lane dashes', () => {
  const wide = build([road({ highway: 'primary', lanes: '4' }, 7, [[-60, 0], [60, 0]])], 'na');
  const zs = new Set(); const p = wide[1].geometry.attributes.position;
  for (let i = 0; i < p.count; i++) zs.add(Math.round(p.getZ(i) * 1000) / 1000);
  assert.deepEqual([...zs].map((v) => Math.abs(v)).sort().filter((v, i, a) => a.indexOf(v) === i), [0.125, 0.235], 'two 11 cm lines, 36 cm apart centre to centre');
  const one = build([road({ highway: 'secondary', oneway: 'yes', lanes: '3' }, 5, [[-60, 0], [60, 0]])], 'na');
  assert.equal(colorOf(one[1]), 'e8e6df');
  const zz = new Set(); const q = one[1].geometry.attributes.position;
  for (let i = 0; i < q.count; i++) zz.add(Math.round(q.getZ(i) * 1000) / 1000);
  assert.equal(zz.size, 4, 'two dashed lane lines between three lanes');
});
