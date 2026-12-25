// A race down the streets (src/net/downhill.js): only where there is a real hill, always on the streets and always down, rings
// a rider goes through in order, and a route the other phones take.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DOWN, planDownhill, streetsDown } from '../src/net/downhill.js';
import { RACE, cleanRoute, isLoop, planRace, cleanScore, raceScore, slot, through } from '../src/net/race.js';
import { buildTown } from '../src/hilltown.js';
import { createCity } from '../src/citystreets.js';

const dice = (k = 1) => () => (k = (k * 16807) % 2147483647) / 2147483647, town = buildTown(), W = town.world;
const off = (p, roads) => { let d = Infinity; for (const r of roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p[0] - a.x) * dx + (p[1] - a.z) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a.x + dx * t - p[0], a.z + dz * t - p[1])); } return d; };

test('Fogline Heights: every way down is on the streets, falls all along and fits a race', () => {
  const seen = new Set();
  for (let k = 1; k <= 24; k++) {
    const r = planDownhill(W, town.roads, { rnd: dice(k * 97) }); assert.ok(r, `${k}`); seen.add(JSON.stringify(r)); assert.ok(!isLoop(r)); assert.deepEqual(cleanRoute(r), r, 'as the others get it'); assert.ok(r.length >= 5 && r.length <= DOWN.gates + 1, `${r.length} rings`);
    const y = r.map(([x, z]) => W.natural(x, z)); assert.ok(y[0] - y.at(-1) > 30, `${y[0] - y.at(-1)} m down`);
    for (let i = 1; i < r.length; i++) { const l = Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); assert.ok(l > RACE.r * 1.8 && l < 130, `${l} m apart`); assert.ok(y[i] < y[i - 1] + 1.2, `ring ${i} is ${y[i] - y[i - 1]} m up`); }
    for (const p of r) { assert.ok(off(p, town.roads) < 0.3, `${p} is off the street`); assert.ok(Math.hypot(...p) < W.size - 10); assert.ok(Math.abs(W.height(...p) - W.natural(...p)) < 0.3, `something stands at ${p}`); }
    // eight riders on the line, on the street, and nobody through a ring yet
    for (let i = 0; i < 8; i++) { const q = slot(r, i); assert.ok(off([q.x, q.z], town.roads) < 4.6 && Math.abs(W.height(q.x, q.z) - W.natural(q.x, q.z)) < 0.4, `rider ${i} of ${k} stands clear`); assert.ok(!through(r, 0, q, q)); }
    assert.equal(cleanScore(raceScore(r.length - 1, 31000), r), raceScore(r.length - 1, 31000));
  }
  assert.ok(seen.size >= 12, `${seen.size} different ways in 24`);
});

test('no hill, no race down one: the flat city, a gentle rise, a drop too short; and never up', () => {
  const C = createCity(); assert.equal(planDownhill(C.world, C.town.roads, { rnd: dice(5) }), null); assert.equal(planDownhill(W, []), null);
  const road = (L) => [{ hw: 4, pts: Array.from({ length: L / 20 + 1 }, (_, i) => ({ x: 0, z: i * 20 - L / 2 })) }], slope = (g) => ({ size: 400, natural: (x, z) => -g * z });
  assert.equal(planDownhill(slope(0.02), road(600), { rnd: dice(2) }), null, 'two in a hundred'); assert.equal(planDownhill(slope(0.1), road(100), { rnd: dice(2) }), null, 'ten meters down');
  const r = planDownhill(slope(0.08), road(600), { rnd: dice(2) }); assert.ok(r && r[0][1] < r.at(-1)[1], 'down it'); for (const n of streetsDown(road(200), slope(0.08).natural, 400).values()) for (const e of n.to) assert.ok(e.fall > 0);
  assert.ok(isLoop(planRace(C.world, C.world.spots[0].start, { rnd: dice(3) })));
  const small = planDownhill(slope(0.08), road(700), { rnd: dice(2), size: 260 }); assert.ok(small.every(([x, z]) => Math.hypot(x, z) < 260 - DOWN.edge), 'inside the smaller map of a phone');
  assert.equal(planDownhill(slope(0.08), road(600).map((q) => ({ ...q, hw: 1.2 })), { rnd: dice(2) }), null, 'a footpath is no street');
});
