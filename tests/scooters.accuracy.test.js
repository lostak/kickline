// Motor scooters (scooters.js, scooterview.js): where rows of them stand, how, and the shape of one
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROWS, ROW, SCOOTER, rowAt, scooterRow } from '../src/scooters.js';
import { AXLES, scooterShape, scooterAt } from '../src/scooterview.js';
import { parkedCars, carFootprint, CAR } from '../src/streetscape.js';
import { climateOf, BUILT } from '../src/region.js';
import { Matrix4 } from '../vendor/three.module.min.js';

const road = (id, hw, pts, tags = { highway: 'residential' }) => ({ id, hw, tags, pts: pts.map(([x, z]) => ({ x, z })) });
const R = Array.from({ length: 30 }, (_, i) => road(i, 5, [[-200, i * 40], [200, i * 40]]));

test('rows of scooters stand where people ride them, as many as the table says, and nowhere else', () => {
  for (const [where, lat, lon] of [['isles', -8.66, 115.13], ['med', 41.38, 2.17], ['med', 41.9, 12.5], ['tropic', -22.87, -43.34], ['paris', 48.84, 2.38], ['luso', 38.71, -9.14], ['asia', 35.66, 139.7], ['africa', 9.01, 38.76]]) { assert.equal(climateOf(lat, lon), where); assert.ok(ROWS[where] > 0); }
  for (const c of Object.keys(ROWS)) assert.ok(BUILT[c], `${c} is a region`);
  for (const [climate, share] of Object.entries(ROWS)) { const C = parkedCars(R, [], { climate, max: 9999 }), rows = C.filter((c) => c.row).length; assert.ok(C.length > 1500); assert.ok(Math.abs(rows / C.length - share) < 0.035, `${climate}: ${rows} of ${C.length}`); }
  for (const c of ['', 'mixed', 'london', 'nordic']) assert.ok(parkedCars(R, [], { climate: c }).every((q) => !q.row));
  // the cars left are the ones that stood there before
  const was = parkedCars(R, [], { max: 9999 }), now = parkedCars(R, [], { max: 9999, climate: 'med' }); assert.equal(was.length, now.length); now.forEach((c, i) => { if (!c.row) assert.deepEqual(c, was[i]); });
  assert.deepEqual(parkedCars(R, [], { climate: 'med' }), parkedCars(R, [], { climate: 'med' }), 'the same for everybody');
});

test('a row keeps to its parking place: off the sidewalk, no farther out than a car, one beside the other', () => {
  let n = 0, noses = 0, all = 0;
  for (const c of parkedCars(R, [], { climate: 'isles', max: 9999 })) {
    if (!c.row) continue; n++; const curb = Math.round(c.z / 40) * 40, F = carFootprint(c);
    for (const p of F) { const d = Math.abs(p.z - curb); assert.ok(d < 5 - 0.1 && d > 5 - CAR.wid - 0.4, `${d}`); }
    assert.ok(c.row.length >= ROW.least && c.row.length <= ROW.most); assert.ok(c.len <= 5.2);
    for (const q of c.row) {
      assert.ok(Math.abs(Math.hypot(q.dx, q.dz) - 1) < 1e-9); assert.ok(Math.abs(q.dz) > 0.9, 'square to the curb, more or less'); all++; if (Math.sign(q.dz) === Math.sign(q.z - curb)) noses++;
      // both wheels in the street, inside the solid
      for (const e of [AXLES.rear - AXLES.wheel, AXLES.front + AXLES.wheel]) { const x = q.x + q.dx * e, z = q.z + q.dz * e, d = Math.abs(z - curb); assert.ok(d < 5 - 0.05, `${d} of 5 m`); assert.ok(d > 5 - 2.25); assert.ok(Math.abs(x - c.x) < c.len / 2 + 0.35); }
    }
    for (let i = 1; i < c.row.length; i++) assert.ok(Math.hypot(c.row[i].x - c.row[i - 1].x, c.row[i].z - c.row[i - 1].z) > SCOOTER.wid, 'room for the bars');
  }
  assert.ok(n > 300); assert.ok(noses / all > 0.25 && noses / all < 0.75, 'some nose in, some tail in');
  let k = 0; for (let i = 0; i < 20000; i++) if (rowAt('med', i)) k++; assert.ok(Math.abs(k / 20000 - ROWS.med) < 0.02);
});

test('the shape: as long, wide and high as it says, on its wheels, every face looking out, light far off', () => {
  for (const fine of [true, false]) for (const box of [true, false]) {
    const G = scooterShape(fine, box), ax = (k) => { const v = G.pos.filter((_, i) => i % 3 === k); return [Math.min(...v), Math.max(...v)]; }, [x, y, z] = [0, 1, 2].map(ax);
    assert.ok(y[0] > -0.001 && y[0] < 0.02, `stands on the street: ${y[0]}`); assert.ok(x[1] - x[0] <= SCOOTER.wid + 0.03); assert.ok(Math.abs(x[0] + x[1]) < 0.02); assert.ok(z[1] - z[0] > 1.7 && z[1] - z[0] < (box ? 2 : 1.8)); assert.ok(y[1] > SCOOTER.h - 0.06 && y[1] < 1.25);
    assert.ok(G.idx.length / 3 < (fine ? 2200 : 450), `${G.idx.length / 3} triangles`); assert.equal(G.pos.length, G.own.length * 3); assert.ok(G.idx.every((i) => i < G.own.length)); assert.ok(G.pos.concat(G.nor).every(Number.isFinite));
    // a corner's normal goes with the faces it is in, and the outermost ones look outward
    let bad = 0; for (let i = 0; i < G.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => G.pos.slice(G.idx[i + k] * 3, G.idx[i + k] * 3 + 3)), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], m = G.nor.slice(G.idx[i] * 3, G.idx[i] * 3 + 3); if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < -1e-9) bad++; } assert.ok(bad < G.idx.length / 3 * 0.01, `${bad} faces against their corners`);
    // each closed piece of it holds a volume: none is inside out
    const of = G.own.map((_, i) => i), root = (i) => { while (of[i] !== i) i = of[i] = of[of[i]]; return i; }; for (let i = 0; i < G.idx.length; i += 3) { of[root(G.idx[i])] = root(G.idx[i + 1]); of[root(G.idx[i + 2])] = root(G.idx[i + 1]); }
    const P = new Map(); for (let i = 0; i < G.idx.length; i += 3) { const r = root(G.idx[i]); if (!P.has(r)) P.set(r, { v: 0, edges: new Map() }); const q = P.get(r), T = [0, 1, 2].map((k) => G.idx[i + k]), [a, b, c] = T.map((j) => G.pos.slice(j * 3, j * 3 + 3)); q.v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; for (let k = 0; k < 3; k++) { const e = [T[k], T[(k + 1) % 3]].sort((u, w) => u - w).join(); q.edges.set(e, (q.edges.get(e) || 0) + 1); } }
    const shut = [...P.values()].filter((q) => [...q.edges.values()].every((v) => v === 2)); assert.ok(shut.length > (fine ? 20 : 9)); for (const q of shut) assert.ok(q.v > 0, `${q.v} m3`);
    assert.ok(G.own.some((v) => v === 1) && G.own.some((v) => v === 0));
  }
});

test('how it stands: looking its way, wheels on the street on a hill too, leaning to its left on the stand', () => {
  const m = scooterAt(new Matrix4(), { x: 3, z: -2, dx: 0.6, dz: 0.8, lean: 0 }, 5), at = (M, x, y, z) => { const e = M.elements; return [0, 1, 2].map((k) => e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]); }, near = (a, b) => a.forEach((v, k) => assert.ok(Math.abs(v - b[k]) < 1e-6, `${a} not ${b}`));
  near(at(m, 0, 0, 1), [3.6, 5, -1.2]); near(at(m, 0, 1, 0), [3, 6, -2]); near(at(m, 1, 0, 0), [3.8, 5, -2.6]); assert.ok(Math.abs(m.determinant() - 1) < 1e-9);
  const l = scooterAt(new Matrix4(), { x: 0, z: 0, dx: 0, dz: 1, lean: ROW.stand }, 0), top = at(l, 0, 1, 0); assert.ok(top[0] > 0.1 && top[1] > 0.98, 'the top goes to its left, x while it looks along z'); assert.ok(Math.abs(l.determinant() - 1) < 1e-9);
  const g = 0.2, up = [0, 1 / Math.hypot(1, g), -g / Math.hypot(1, g)], h = scooterAt(new Matrix4(), { x: 0, z: 0, dx: 0, dz: 1, lean: 0 }, 0, up), f = at(h, 0, 0, AXLES.front), b = at(h, 0, 0, AXLES.rear); assert.ok(Math.abs(f[1] - f[2] * g) < 1e-9 && Math.abs(b[1] - b[2] * g) < 1e-9 && f[1] > b[1]);
});
