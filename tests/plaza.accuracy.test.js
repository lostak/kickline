// Famous places skate like themselves (plaza.js): a street plaza where there is one, big pools where the bowls are,
// everything on its own ground, every step of the line rideable, and every other park exactly as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plaza, bowlPlan, styleAt, PLAZA_MIN } from '../src/plaza.js';
import { poolShape, World } from '../src/world.js';
import { buildPark } from '../src/parkgen.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { goodStart } from '../src/startspot.js';

const place = (id) => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url))));
  return assembleLevel({ id: `way/${d.park ? d.park.id : 0}`, name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius });
};
const SIZES = [[34, 6.2], [40, 8], [43, 6.3], [40, 12], [55, 32], [87, 13], [60, 20], [120, 45]];
const box = (f) => (f.pts ? [Math.min(...f.pts.map((p) => p.x)), Math.max(...f.pts.map((p) => p.x)), Math.min(...f.pts.map((p) => p.z)), Math.max(...f.pts.map((p) => p.z))] : [f.x0, f.x1, f.z0, f.z1]);

test('the places known for something are known by where they are, and only those', () => {
  assert.equal(styleAt(41.3831, 2.1667), 'plaza'); assert.equal(styleAt(45.5231, -122.6644), 'bowls');
  assert.equal(styleAt(41.3931, 2.1667), null); assert.equal(styleAt(0, 0), null);
});

test('a plaza stays on its ground, and its pieces stay out of each other', () => {
  for (const [w, d] of SIZES) for (let seed = 1; seed < 9; seed++) {
    const rect = { cx: 3, cz: -7, w, d }, p = plaza(rect, seed); assert.ok(p, `${w}x${d}`);
    const B = p.features.map(box);
    for (const b of B) assert.ok(b[0] >= 3 - w / 2 - 1e-6 && b[1] <= 3 + w / 2 + 1e-6 && b[2] >= -7 - d / 2 - 1e-6 && b[3] <= -7 + d / 2 + 1e-6, `${w}x${d} seed ${seed}: ${b}`);
    for (const r of p.rails) for (const q of r.pts) assert.ok(Math.abs(q[0] - 3) <= w / 2 + 1e-6 && Math.abs(q[2] + 7) <= d / 2 + 1e-6);
    // only what stands on or against another piece may share ground with it (the ledge on top of the banks)
    let shared = 0; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) if (B[i][0] < B[j][1] - 0.01 && B[i][1] > B[j][0] + 0.01 && B[i][2] < B[j][3] - 0.01 && B[i][3] > B[j][2] + 0.01) shared++;
    assert.ok(shared <= 3, `${w}x${d} seed ${seed}: ${shared} overlaps`);
    assert.deepEqual(plaza(rect, seed).look, p.look);
  }
  assert.equal(plaza({ cx: 0, cz: 0, w: PLAZA_MIN.w - 1, d: 20 }), null); assert.equal(plaza({ cx: 0, cz: 0, w: 60, d: PLAZA_MIN.d - 1 }), null);
});

test('the terrace: up a bank, a run-up along the top, down the stairs, room to roll away', () => {
  for (const [w, d] of SIZES) {
    const rect = { cx: 0, cz: 0, w, d }, p = plaza(rect, 5), W = new World([{ id: 'p', bounds: [-w / 2, w / 2, -d / 2, d / 2], center: [0, 0], features: p.features, rails: p.rails }], { size: 200 });
    const z = p.gates[0][1]; let up = null, top = 0, down = null, last = W.height(-w / 2 + 0.5, z), roll = 0;
    // (beside the handrail)
    for (let x = -w / 2 + 0.5; x < w / 2 - 0.3; x += 0.05) {
      const h = W.height(x, z + 0.4); if (down === null) assert.ok(h - last < 0.03, `a wall of ${(h - last).toFixed(2)} m at ${x.toFixed(1)} on ${w}x${d}`);
      if (up === null && h > 0.05) up = x; top = Math.max(top, down === null ? h : 0); if (up !== null && down === null && top > 0.7 && h < 0.02) down = x; if (down !== null && h < 0.02) roll += 0.05; last = h;
    }
    assert.ok(up !== null && up + w / 2 > 6, `${w}x${d}: a run-up of ${up + w / 2}`); assert.ok(top > 0.8 && top < 1.25, `${top}`);
    assert.ok(down !== null, `${w}x${d}: never comes down`); assert.ok(roll > 6, `${w}x${d}: ${roll.toFixed(1)} m to roll away`);
  }
});

test('pools fit the ground they get, the first the biggest it takes', () => {
  for (const [w, d] of [[28, 20], [29, 30], [35, 25], [58, 44], [125, 55], [231, 36]]) for (let seed = 1; seed < 9; seed++) {
    const P = bowlPlan({ cx: 0, cz: 0, w, d }, seed), F = P.map((q) => poolShape(q.kind, q.x, q.z, q.size, q.rot)); assert.ok(P.length >= 1, `${w}x${d}`); assert.ok(P[0].size >= 6, `${w}x${d} seed ${seed}: ${P[0].size}`);
    for (const f of F) assert.ok(f.bx0 > -w / 2 && f.bx1 < w / 2 && f.bz0 > -d / 2 && f.bz1 < d / 2);
    for (let i = 1; i < F.length; i++) assert.ok(F[i].bx0 - F[i - 1].bx1 > 3.9, 'a deck to stand on between two');
  }
  assert.deepEqual(bowlPlan({ cx: 0, cz: 0, w: 21, d: 8 }, 1), []);
});

test('real parks: MACBA, Roosevelt and Westblaak are plazas; Burnside and FDR have big pools', () => {
  for (const id of ['macba', 'roosevelt', 'westblaak']) {
    const L = place(id); assert.ok(L.world.plaza, id); assert.ok(goodStart(L.world, L.spot.start), `${id}: the way ahead`); assert.ok(L.spot.gates.length >= 3);
    assert.ok(!L.spot.features.some((f) => f.type === 'pool' || f.type === 'bowl'), `${id} has no bowl`); assert.ok(L.spot.rails.filter((r) => r.kind === 'ledge').length >= 6, id);
    // the trees of its planters stand in them
    for (const t of L.world.plaza[0].trees) { assert.ok(L.trees.some((q) => q.fixed && q.x === t.x && q.z === t.z)); assert.ok(L.world.height(t.x, t.z) > 0.4); }
  }
  // (Stoner Plaza is traced from above, traced.js, and has no bowl either)
  { const L = place('stoner'); assert.ok(!L.world.plaza && goodStart(L.world, L.spot.start)); assert.ok(!L.spot.features.some((f) => f.type === 'pool')); assert.ok(L.spot.rails.filter((r) => r.kind === 'ledge').length >= 6); }
  for (const [id, n] of [['burnside', 1], ['fdr', 5], ['malmo', 4], ['bondi', 1]]) { const L = place(id); assert.ok(!L.world.plaza); const pools = L.spot.features.filter((f) => f.shape && f.bx1 - f.bx0 > 9); assert.ok(pools.length >= n, `${id}: ${pools.length} pools`); }
});

test('a park the map knows in detail, and a park known for nothing, are as they were', () => {
  const rect = { cx: 0, cz: 0, w: 50, d: 30 }, look = (o) => JSON.stringify(buildPark({ seed: 7, rect, mapped: [], equipment: [], ...o }).features);
  assert.equal(look({ style: null }), look({})); assert.notEqual(look({ style: 'plaza' }), look({})); assert.notEqual(look({ style: 'bowls' }), look({}));
  assert.equal(look({ style: 'plaza', lidarRelief: true }), look({ lidarRelief: true })); assert.equal(look({ style: 'bowls', lidarRelief: true }), look({ lidarRelief: true }));
  assert.ok(!place('southbank').world.plaza);       // (mapped)
});
