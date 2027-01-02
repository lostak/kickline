// A skatepark under a building (undercroft.js): the building is there, over your head, and nowhere in your way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CROFT, cutRound, hullOf, undercroft } from '../src/undercroft.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { pointInPoly } from '../src/geo.js';
import { ringOf } from '../src/geodata.js';

const box = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], area = (p) => Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q.x * r.z - r.x * q.z; }, 0)) / 2, near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);

test('cut round a park at its edge: the pieces are the whole building again, and none of them stands on the park', () => {
  const ring = box(-40, -12, 40, 50), park = box(-20, -16, 20, 14);
  for (const P of [park, [...park].reverse()]) for (const R of [ring, [...ring].reverse()]) {
    const c = cutRound(R, P); near(area(c.over) + c.beside.reduce((s, q) => s + area(q), 0), area(ring), 1e-6, 'm2'); near(area(c.over), (40 + 2 * CROFT.edge) * (26 + CROFT.edge), 1e-6, 'over it');
    for (let x = -19.5; x < 20; x++) for (let z = -11.5; z < 14; z++) { assert.ok(pointInPoly(x, z, c.over)); assert.ok(!c.beside.some((q) => pointInPoly(x, z, q)), `${x},${z}`); }
  }
});
test('a hall that is all park, a low roof, or one that hardly reaches it: no undercroft', () => {
  assert.equal(cutRound(box(-21, -17, 21, 17), box(-20, -16, 20, 16)), null, 'an indoor park'); assert.equal(cutRound(box(-3, 0, 60, 60), box(-20, -16, 20, 16)), null, 'most of it is outside');
  assert.equal(cutRound(box(-60, -50, 60, 50), box(-20, -16, 20, 16)), null, 'a room inside it, walls all round'); assert.ok(cutRound(box(-60, -50, 60, 14), box(-20, -16, 20, 16)), 'open on one side');
  assert.equal(undercroft({ pts: box(-40, -12, 40, 50), h: CROFT.high + 1 }, box(-20, -16, 20, 14)), null);
  const Q = undercroft({ pts: box(-40, -12, 40, 50), h: 14, id: 3, kind: 'theatre' }, box(-20, -16, 20, 14), (x) => (x < -30 ? -2 : 0)), over = Q.find((q) => q.croft); assert.equal(Q.filter((q) => !q.h0).length, Q.length - 1); assert.ok(Q.every((q) => q.id === 3 && q.kind === 'theatre'));
  for (const q of Q) near(Math.min(...q.pts.map((p) => (p.x < -30 ? -2 : 0))) + q.h, 12, 1e-9, 'one roof, over uneven ground'); near(over.h0, CROFT.high, 1e-9); assert.ok(over.lamps.length >= 8 && over.lamps.every((l) => pointInPoly(l.x, l.z, over.pts)));
});
test('the hull goes round every point, the same way each time', () => { const P = [[0, 0], [10, 0], [5, 2], [10, 8], [4, 5], [0, 8]].map(([x, z]) => ({ x, z })), H = hullOf(P); assert.equal(H.length, 4); near(area(H), 80, 1e-9); assert.deepEqual(hullOf([...P].reverse()), H); });

const load = (f) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${f}.json`, import.meta.url)))); return assembleLevel({ id: `${d.park.type}/${d.park.id}`, name: f, lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: 260 }); };
test('the Southbank Undercroft: the hall is over you, on columns you can get round; nothing stands in the park, on a rail or where you start', () => {
  const lv = load('southbank'), w = lv.world, over = lv.buildings.find((b) => b.croft), ground = lv.buildings.filter((b) => !(b.h0 > 0)); assert.ok(over && over.h > CROFT.high + CROFT.over); assert.equal(w.ceiling(0, 0, 1), CROFT.high); assert.equal(w.ceiling(0, 0, 9), Infinity, 'not for who is up on it');
  let roofed = 0, all = 0; const xs = lv.poly.map((p) => p.x), zs = lv.poly.map((p) => p.z); for (let x = Math.min(...xs); x < Math.max(...xs); x++) for (let z = Math.min(...zs); z < Math.max(...zs); z++) if (pointInPoly(x, z, lv.poly)) { all++; if (w.ceiling(x, z, 1) < 5) roofed++; assert.ok(!ground.some((b) => pointInPoly(x, z, b.pts)), `a wall at ${x},${z}`); } assert.ok(roofed / all > 0.75, `${roofed / all} of it has a roof`);
  assert.ok(over.posts.length >= 8 && over.posts.length < 60, `${over.posts.length} columns`);
  for (const p of over.posts) { near(p.top, CROFT.high, 1e-9); for (const r of w.rails) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], dx = b[0] - a[0], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[2]) * dz) / (dx * dx + dz * dz || 1))); if (!r.hidden) assert.ok(Math.hypot(a[0] + dx * t - p.x, a[2] + dz * t - p.z) > 1, `a column on a rail at ${p.x},${p.z}`); } assert.ok(w.height(p.x, p.z) > 4, 'you run into it'); }
  for (const f of ['taz', 'ndsm']) if (f === 'taz') assert.ok(!load(f).buildings.some((b) => b.croft), 'a hall that is all park stays open');
});
