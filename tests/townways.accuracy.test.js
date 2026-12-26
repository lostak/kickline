// The ways in from the street in a made town and its parking lots (src/townways.js): every walk and drive goes from its square to a real street without
// touching a house, a ditch or a tree, the curb is cut where a drive meets it, and the cars stand in their bays.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNew, townPlan } from '../src/newtown.js';
import { bays, lotCars, toWay, LOT } from '../src/townways.js';
import { SIDEWALK_W } from '../src/streets.js';
import { carFootprint } from '../src/streetscape.js';

const PLANS = []; for (let n = 20; n < 50; n++) PLANS.push(townPlan(n)); const made = [21, 24, 26].map((n) => ({ n, plan: townPlan(n), L: buildNew(n)({}) }));
const inside = (h, x, z, m = 0) => { const X = h.pts.map((p) => p.x), Z = h.pts.map((p) => p.z); return x > Math.min(...X) - m && x < Math.max(...X) + m && z > Math.min(...Z) - m && z < Math.max(...Z) + m; };
const along = function* (w, step = 0.5) { for (let i = 1; i < w.pts.length; i++) { const a = w.pts[i - 1], b = w.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z), ex = (b.x - a.x) / L, ez = (b.z - a.z) / L; for (let d = 0; d <= L; d += step) for (const s of [-w.hw, 0, w.hw]) yield [a.x + ex * d - ez * s, a.z + ez * d + ex * s]; } };
const walks = (p) => p.paths.filter((w) => w.square), sat = (P, Q) => { const axes = [P, Q].flatMap((R) => [0, 1].map((i) => ({ x: R[i + 1].x - R[i].x, z: R[i + 1].z - R[i].z }))); return axes.every((a) => { const s = [P, Q].map((R) => R.map((p) => p.x * a.x + p.z * a.z)); return Math.min(...s[0]) < Math.max(...s[1]) && Math.min(...s[1]) < Math.max(...s[0]); }); };

test('most squares have a way in, and each way ends at a street', () => {
  const have = {}, all = {}; for (const p of PLANS) for (const q of p.squares) { all[q.kind] = (all[q.kind] || 0) + 1; if ([...p.drives, ...p.paths].some((w) => w.square === q)) have[q.kind] = (have[q.kind] || 0) + 1; }
  for (const [k, least] of [['plaza', 0.75], ['tower', 0.75], ['green', 0.6], ['cars', 0.5]]) assert.ok(have[k] / all[k] >= least, `${k}: ${have[k]} of ${all[k]}`);
  for (const p of PLANS) { for (const w of walks(p)) { const e = w.pts.at(-1); assert.ok(p.toRoad(e.x, e.z) < SIDEWALK_W + 0.1 && p.toRoad(e.x, e.z) > 0, `town ${p.n}: a walk ends ${p.toRoad(e.x, e.z)} m from the street`); } for (const w of p.drives) { const e = w.pts.at(-1); assert.ok(Math.abs(p.toRoad(e.x, e.z)) < 0.6, `town ${p.n}: a drive ends ${p.toRoad(e.x, e.z)} m from the curb`); } }
});

test('no way goes through a house, a ditch, a tree or the park', () => {
  for (const p of PLANS) for (const w of [...walks(p), ...p.drives]) {
    for (const [x, z] of along(w)) { assert.ok(!p.buildings.some((h) => inside(h, x, z, 0.2)), `town ${p.n}: through a house at ${x.toFixed(1)}, ${z.toFixed(1)}`); assert.ok(p.toDitch(x, z) > 1, `town ${p.n}: into a ditch`); }
    for (const t of p.trees) assert.ok(toWay(w, t.x, t.z) > w.hw + 0.5, `town ${p.n}: a tree on a ${w.dir === undefined ? 'walk' : 'drive'}`);
  }
});

test('the curb is cut where a drive meets it, and no lamp or parked car stands on it', () => {
  let n = 0; for (const { L, plan } of made) for (const w of plan.drives) {
    const e = w.pts.at(-1), apron = L.streets.filter((s) => s.kind === 'driveway' && s.pts.some((p) => Math.hypot(p.x - e.x, p.z - e.z) < w.hw + 1.6)); assert.ok(apron.length, `town ${plan.n}: a full curb at the drive`); n++;
    for (const q of [...L.lamps, ...L.furniture.hydrants, ...L.furniture.bins]) assert.ok(toWay(w, q.x, q.z) > w.hw, `town ${plan.n}: something stands on the drive`);
    for (const c of L.cars) assert.ok(carFootprint(c).every((q) => toWay(w, q.x, q.z) > w.hw - 0.3), `town ${plan.n}: a car on the drive`);
    for (const q of L.dressing) assert.ok(toWay(w, q.x, q.z) > w.hw, `town ${plan.n}: a ${q.t} on the drive`);
  } assert.ok(n >= 2, `${n} drives`);
});

test('cars stand in the bays, clear of each other, the shop and the lane', () => {
  let seen = 0; for (const p of PLANS) for (const q of p.squares) if (q.kind === 'cars') {
    const B = bays(q, p.drives), cars = lotCars(q, p.drives, p.n); assert.ok(B.length >= 16 && cars.length > B.length * 0.25 && cars.length < B.length * 0.85, `${cars.length} of ${B.length}`); seen += cars.length;
    const feet = cars.map((c) => carFootprint({ ...c, len: 4.9, wid: 1.9 })); feet.forEach((f, i) => { for (const g of feet.slice(i + 1)) assert.ok(!sat(f, g), 'two cars in one bay'); for (const v of f) { assert.ok(Math.abs(v.x - q.x) < LOT.half && Math.abs(v.z - q.z) < LOT.half, 'off the lot'); assert.ok(!p.buildings.some((h) => inside(h, v.x, v.z, 0.5)), 'in the shop'); assert.ok(Math.abs(v.z - q.z - LOT.aisle) > 2.4, 'in the lane'); } });
  } assert.ok(seen > 100);
});

test('you bump into the cars of a lot, and they are the same for everyone', () => {
  const { L, plan, n } = made.find((m) => m.plan.squares.some((q) => q.kind === 'cars')), q = plan.squares.find((s) => s.kind === 'cars'), want = lotCars(q, plan.drives, n); assert.deepEqual(want, lotCars(q, plan.drives, n));
  for (const c of want) { const here = L.cars.find((o) => Math.hypot(o.x - c.x, o.z - c.z) < 0.01); assert.ok(here); assert.ok(L.world.height(c.x, c.z) > 1, 'solid'); }
});

test('most houses have their own drive beside them, from the curb, with the curb cut to its width', () => {
  for (const { n, plan, L } of made) {
    const houses = plan.buildings.filter((b) => b.tags.building === 'house'); assert.ok(plan.homes.length > houses.length * 0.45 && plan.homes.length < houses.length, `town ${n}: ${plan.homes.length} drives for ${houses.length} houses`);
    for (const w of plan.homes) {
      const [a, b] = w.pts; assert.ok(Math.abs(plan.toRoad(b.x, b.z)) < 0.05, 'starts at the curb'); assert.ok(plan.toRoad(a.x, a.z) > SIDEWALK_W + 6, 'goes back beside the house');
      for (const [x, z] of along(w)) { assert.ok(!plan.buildings.some((h) => h.tags.building !== 'garage' && inside(h, x, z, 0.1)), `town ${n}: a drive through a house`); assert.ok(plan.toDitch(x, z) > 0.9, 'in a ditch'); }
      for (const t of L.trees) assert.ok(toWay(w, t.x, t.z) > w.hw + 0.3, `town ${n}: a tree on a drive`);
      for (const q of L.dressing) if (Math.hypot(q.x - b.x, q.z - b.z) < 14) assert.ok(toWay(w, q.x, q.z) > w.hw, `town ${n}: a ${q.t} on a drive`);
      for (const q of [...L.lamps, ...L.furniture.hydrants, ...L.furniture.bins]) assert.ok(toWay(w, q.x, q.z) > w.hw, `town ${n}: something on a drive`);
    }
    const cut = plan.homes.filter((w) => L.streets.some((s) => s.kind === 'driveway' && Math.min(...s.pts.map((p) => Math.hypot(p.x - w.pts[1].x, p.z - w.pts[1].z))) < w.hw + 0.1)).length; assert.ok(cut > plan.homes.length * 0.9, `town ${n}: ${cut} of ${plan.homes.length} have their curb cut`);
  }
});

test('a car on a drive leaves the sidewalk free and touches no wall, and a town does not fill up with cars', () => {
  for (const { n, plan, L } of made) {
    const cars = plan.homes.filter((w) => w.car); assert.ok(cars.length > plan.homes.length * 0.15 && cars.length < plan.homes.length * 0.55, `${cars.length} of ${plan.homes.length}`);
    for (const { car } of cars) for (const v of carFootprint({ ...car, len: 4.9, wid: 1.9 })) { assert.ok(plan.toRoad(v.x, v.z) > SIDEWALK_W, 'over the sidewalk'); assert.ok(!plan.buildings.some((h) => inside(h, v.x, v.z)), 'in a wall'); }
    assert.ok(L.cars.length < 215, `town ${n}: ${L.cars.length} cars`);
  }
});

test('nearly every house near the middle has a path to its front door', () => {
  for (const { n, plan, L } of made) { const near = plan.buildings.filter((b) => b.tags.building === 'house' && Math.hypot(b.pts[0].x, b.pts[0].z) < 170), way = L.dressing.filter((q) => ['path', 'stoop', 'porch'].includes(q.t) && !q.rear), have = near.filter((b) => way.some((q) => inside(b, q.x, q.z, 3.4))); assert.ok(have.length >= near.length * 0.75, `town ${n}: ${have.length} of ${near.length}`); }
});
