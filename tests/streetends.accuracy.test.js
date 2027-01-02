// Where a sidewalk stops: it slopes down, or runs on round the bend, and is hardly ever a bare step of 14 cm (streets.js). Over real maps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import { pointInPoly } from '../src/geo.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { CURB_H, RAMP_LIP } from '../src/streets.js';

const place = (id) => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url))));
  return assembleLevel({ id: `way/${d.park ? d.park.id : 0}`, name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius });
};
const CELL = 6, key = (i, j) => i * 65536 + j;
function squares(list) {
  const G = new Map();
  for (const q of list) {
    const xs = q.pts.map((p) => p.x), zs = q.pts.map((p) => p.z);
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) { const k = key(i, j); if (!G.has(k)) G.set(k, []); G.get(k).push(q); }
  }
  return (x, z, not) => (G.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []).find((q) => q !== not && pointInPoly(x, z, q.pts));
}
// the ends of every stretch of sidewalk, and of those the ones with nothing to go on to
function ends(L) {
  const at = squares(L.streets.filter((q) => q.kind !== 'tactile' && q.h > 0.1)), out = { all: 0, steps: 0 };
  for (const q of L.streets) {
    if (q.kind !== 'sidewalk' || q.pts.length !== 4 || !q.curb) continue;
    const c = q.curb, along = q.pts.map((p) => (p.x - c.x) * c.dx + (p.z - c.z) * c.dz), lo = Math.min(...along), hi = Math.max(...along); if (hi - lo < 0.8) continue;
    for (const s of [lo - 0.12, hi + 0.12]) { out.all++; if ([0.6, 1.1, 1.6].filter((o) => at(c.x + c.dx * s + c.nx * o, c.z + c.dz * s + c.nz * o, q)).length < 2) out.steps++; }
  }
  return out;
}

test('sidewalks do not end in a step', () => {
  let all = 0, steps = 0; for (const id of ['venice', 'malmo', 'coleman', 'westblaak', 'denver']) { const e = ends(place(id)); all += e.all; steps += e.steps; assert.ok(e.steps <= e.all * 0.02, `${id}: ${e.steps} of ${e.all}`); }
  assert.ok(all > 5000, `${all}`); assert.ok(steps < all * 0.006, `${steps} of ${all} (one in ten before)`);
});

test('what slopes is what you roll on: up from the street to the slabs, and the curb goes on beside it where the slabs stop', () => {
  const L = place('venice'), slopes = L.streets.filter((q) => q.kind === 'slope'), H = (p) => L.world.height(p.x, p.z); assert.ok(slopes.length > 100, `${slopes.length}`);
  const mid = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }); let seen = 0, beside = 0;
  const at = squares(L.streets.filter((q) => q.kind === 'curb'));
  for (const q of slopes) {
    const e = [[0, 3], [1, 2]].map(([i, j]) => ({ p: mid(q.pts[i], q.pts[j], 0.5), h: q.hs[i] })).sort((a, b) => a.h - b.h); assert.equal(e[0].h, RAMP_LIP); assert.equal(e[1].h, CURB_H);
    const a = H(mid(e[0].p, e[1].p, 0.05)), m = H(mid(e[0].p, e[1].p, 0.5)), b = H(mid(e[0].p, e[1].p, 0.95)); if (b - a > 0.09 && b - a < 0.13 && Math.abs(m - (a + b) / 2) < 0.012) seen++;
    const w = Math.hypot(q.pts[0].x - q.pts[3].x, q.pts[0].z - q.pts[3].z), c = q.curb; if (w > 2) continue;      // (the narrow ones, behind a curb that goes on)
    const s = (e[0].p.x + e[1].p.x) / 2 - c.x, t = (e[0].p.z + e[1].p.z) / 2 - c.z, l = s * c.dx + t * c.dz; assert.ok(at(c.x + c.dx * l + c.nx * 0.15, c.z + c.dz * l + c.nz * 0.15), 'a curb beside it'); beside++;
  }
  assert.ok(seen > slopes.length * 0.97, `${seen} of ${slopes.length} rise evenly under the wheels`); assert.ok(beside > 20, `${beside}`);
});
