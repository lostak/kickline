import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { levelStreets, profile, GRADE } from '../src/streetgrade.js';
import { makeGrid } from '../src/geo.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';

const HILL = 0.22, hill = (x) => HILL * x;                       // as steep as Shibuya beside Miyashita Park
const line = (...p) => p.map(([x, z]) => ({ x, z }));

test('a street along a hillside lies level from sidewalk to sidewalk, at the height of its middle', () => {
  const road = { hw: 4, pts: line([50, -150], [50, 150]) }, up = levelStreets([road], hill, 200), y = (x, z) => hill(x) + up(x, z);
  for (const z of [-100, 0, 33]) for (let o = -(4 + GRADE.walk) + 1.5; o <= 4 + GRADE.walk - 1.5; o += 0.5) assert.ok(Math.abs(y(50 + o, z) - 11) < 0.06, `${o} m from its middle: ${y(50 + o, z)}`);
  // the hill is as it was past the bank, and nowhere on the way does the ground jump
  const far = 4 + GRADE.walk + GRADE.bank + 3 * GRADE.cell + 1; for (const x of [50 + far, 50 - far]) assert.ok(up(x, 0) === 0);
  for (let x = 20; x < 80; x += 0.5) assert.ok(Math.abs(y(x + 0.5, 0) - y(x, 0)) < 0.5 * HILL * 3.2, `a step at ${x}: ${y(x + 0.5, 0) - y(x, 0)}`);
});

test('a street straight up the hill climbs as the hill does', () => {
  const up = levelStreets([{ hw: 4, pts: line([-150, 10], [150, 10]) }], hill, 200);
  if (up) for (let x = -120; x <= 120; x += 3) for (const o of [-5, 0, 5]) assert.ok(Math.abs(up(x, 10 + o)) < 0.02, `${x}, ${o}: ${up(x, 10 + o)}`);
});

test('flat land is left alone', () => {
  assert.equal(levelStreets([{ hw: 4, pts: line([-150, 10], [150, 10]) }], () => 3, 200), null);
  assert.equal(levelStreets([], hill, 200), null);
});

test('where two streets cross, and where one goes on as the next, a wheel feels nothing', () => {
  const roads = [{ hw: 4, pts: line([0, -150], [0, 20]) }, { hw: 4, pts: line([0, 20], [15, 150]) }, { hw: 3.5, pts: line([-150, -40], [150, -40]) }];
  const up = levelStreets(roads, hill, 200), y = (x, z) => hill(x) + up(x, z);
  assert.ok(Math.abs(up(0, -40)) < 0.02, 'the middle of the crossing stays where it is');
  let bend = 0; for (let z = -140; z < 18; z += 0.5) for (const x of [-2.4, 2.4]) bend = Math.max(bend, Math.abs(y(x, z + 1) + y(x, z - 1) - 2 * y(x, z)));
  for (let x = -140; x < 140; x += 0.5) for (const o of [-2, 2]) bend = Math.max(bend, Math.abs(y(x + 1, o - 40) + y(x - 1, o - 40) - 2 * y(x, o - 40)));
  assert.ok(bend < 0.1, `it bends by ${bend} m within a meter`);
});

test('a street is evened along its length but starts and ends at the height of the land', () => {
  const bumpy = (x) => Math.sin(x) * 0.3, p = profile(line([0, 0], [100, 0]), bumpy);
assert.equal(p.y[0], bumpy(0)); assert.equal(p.y[p.y.length - 1], bumpy(100)); assert.ok(p.step <= GRADE.step && Math.abs(p.step * (p.y.length - 1) - 100) < 1e-9);
  assert.ok(p.y.slice(3, -3).every((y) => Math.abs(y) < 0.2), 'evened');
});

test('real streets on a made hillside: the tilt goes, the park stays flat, a bridge does not pull the ground up', () => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL('../data/places/miyashita.json', import.meta.url)))), n = 201, v = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[j * n + i] = 40 + HILL * (i * 5 - 500) + 3 * Math.sin((j * 5) / 60);
  const terrain = makeGrid(v, n, n, -500, -500, 1000, 1000), L = assembleLevel({ id: 'way/1', name: 'm', lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain, lidar: null }), b = L.world.base, was = [], now = [];
  const park = (x, z) => Math.hypot(x, z) < 90;      // (it is laid flat already, and the ground runs down to it)
  for (const r of L.roads) for (let i = 1; i < r.pts.length; i++) {
    const p = r.pts[i - 1], q = r.pts[i], l = Math.hypot(q.x - p.x, q.z - p.z); if (l < 6) continue; const x = (p.x + q.x) / 2, z = (p.z + q.z) / 2, nx = ((q.z - p.z) / l) * r.hw, nz = (-(q.x - p.x) / l) * r.hw; if (park(x, z) || Math.hypot(x, z) > 300) continue;
    const tilt = (f) => Math.abs(f(x + nx, z + nz) - f(x - nx, z - nz)) / 2 / r.hw; was.push(tilt((a, c) => terrain.sample(a, c))); now.push(tilt(b));
  }
  const at = (a, q) => a.sort((x, y) => x - y)[Math.floor(a.length * q)]; assert.ok(was.length > 100);
  assert.ok(at(was, 0.5) > 0.1 && at(now, 0.5) < 0.02, `half of the streets tilt by ${at(was, 0.5).toFixed(3)}, now ${at(now, 0.5).toFixed(3)}`); assert.ok(at(now, 0.9) < at(was, 0.9) * 0.6, `the worst: ${at(was, 0.9).toFixed(3)}, now ${at(now, 0.9).toFixed(3)}`);
  for (const [x, z] of [[0, 0], [10, 2], [-10, -2]]) if (L.poly.length) assert.ok(Math.abs(b(x, z)) < 1e-9, 'the park is flat');
});

test('tracks beside each other share one level bed, and a train climbs no bump', () => {
  const bump = (x, z) => hill(x) + 2 * Math.exp(-(z * z) / 200), tracks = [0, 4, 8, 12].map((x) => ({ hw: GRADE.track, ease: GRADE.train, bed: GRADE.bed, pts: line([x, -180], [x, 180]) }));
  const up = levelStreets(tracks, bump, 200), y = (x, z) => bump(x, z) + up(x, z), climb = (f, x) => { let m = 0; for (let z = -80; z < 80; z++) m = Math.max(m, Math.abs(f(x, z + 1) - f(x, z))); return m; };
  for (const x of [0, 4, 8, 12]) { for (const z of [-60, 0, 60]) assert.ok(Math.abs(y(x + 0.75, z) - y(x - 0.75, z)) / 1.5 < 0.15, `the track at ${x} leans by ${(y(x + 0.75, z) - y(x - 0.75, z)) / 1.5}`); assert.ok(climb(y, x) < climb(bump, x) * 0.6, `${climb(y, x)} of ${climb(bump, x)}`); }
});
