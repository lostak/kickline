// A chimney is no house (src/structures.js): what the map's tags make of a thing, its size, and where it stops you
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { LANDMARK, drawStructure, footing, shapeOf, standsIn, structureOf, wheelOf } from '../src/structures.js';
import '../src/tracings.js';
import { newTrim } from '../src/trim.js'; import { unpackPlace } from '../src/baked.js'; import { assembleLevel } from '../src/place.js'; import { ringOf } from '../src/geodata.js';

const circle = (r, x = 0, z = 0, n = 24) => Array.from({ length: n }, (_, i) => ({ x: x + Math.cos((i / n) * 2 * Math.PI) * r, z: z + Math.sin((i / n) * 2 * Math.PI) * r })), box = (l, w, a = 0, x = 0, z = 0) => [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]].map(([p, q]) => ({ x: x + p * Math.cos(a) - q * Math.sin(a), z: z + p * Math.sin(a) + q * Math.cos(a) }));
const draw = (t, pts, o = {}) => { const form = structureOf(t, pts), T = newTrim(), r = drawStructure(T, { pts, h: form.h, form, id: 7 }, o), lim = (k) => { let a = Infinity, b = -Infinity; for (let i = k; i < T.pos.length; i += 3) { a = Math.min(a, T.pos[i]); b = Math.max(b, T.pos[i]); } return [a, b]; }; return { form, T, slabs: r.slabs, x: lim(0), y: lim(1), z: lim(2) }; };
const level = (id, radius) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))); return assembleLevel({ id: `way/${d.park ? d.park.id : 0}`, name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, radius }); };

test('the shape of a footprint: its middle, sides, way and roundness', () => {
  const s = shapeOf(box(30, 8, 0.6, 50, -20)); assert.ok(Math.abs(s.long - 30) < 0.01 && Math.abs(s.wide - 8) < 0.01 && Math.abs(s.area - 240) < 0.01); assert.ok(Math.hypot(s.x - 50, s.z + 20) < 0.01 && Math.hypot(s.mx - 50, s.mz + 20) < 0.01); assert.ok(Math.abs(Math.abs(s.ux * Math.cos(0.6) + s.uz * Math.sin(0.6)) - 1) < 1e-6);
  assert.ok(shapeOf(circle(9)).round > 0.97 && shapeOf(box(9, 9)).round < 0.8);
});
test('what it is, by its tags; a house stays a house', () => {
  const at = (t, p = circle(4)) => { const f = structureOf(t, p); return f && [f.form, Math.round(f.h * 10) / 10]; };
  for (const t of [{ building: 'yes' }, { building: 'house', height: '40' }, { building: 'church', man_made: 'works' }, { building: 'yes', man_made: 'tower', height: '20' }, { building: 'apartments', man_made: 'tower', height: '60' }]) assert.equal(at(t), null, JSON.stringify(t));
  assert.deepEqual(at({ building: 'yes', man_made: 'chimney', height: '80' }), ['chimney', 80]); assert.deepEqual(at({ building: 'chimney' }, circle(1.5)), ['chimney', 20.8]); assert.equal(at({ building: 'yes', man_made: 'chimney' }, box(40, 20)), null, 'a power house is no chimney');
  assert.deepEqual(at({ building: 'storage_tank', height: '5' }), ['tank', 5]); assert.equal(at({ building: 'silo' })[0], 'silo'); assert.equal(at({ man_made: 'gasometer', building: 'yes' }, circle(20))[0], 'gasholder'); assert.equal(at({ man_made: 'water_tower', building: 'yes' })[0], 'watertower');
  assert.equal(at({ building: 'houseboat' }, box(20, 5))[0], 'houseboat'); assert.equal(at({ building: 'yes', floating: 'yes' }, box(20, 5))[0], 'boat'); assert.equal(at({ building: 'ship', height: '400' }, box(20, 5))[1], 4.2, 'nobody moors a boat of 400 m');
  assert.equal(at({ building: 'yes', man_made: 'tower', height: '162' })[0], 'spire'); assert.deepEqual(at({ building: 'yes', attraction: 'big_wheel', height: '136.5' }, box(134, 8)), ['wheel', 136.5]);
});
test('each is as high and as wide as the map says, and every number is one', () => {
  for (const [t, pts, over] of [[{ man_made: 'chimney', height: '80' }, circle(4), 0.3], [{ building: 'chimney', height: '20' }, circle(1.5), 0.4], [{ building: 'storage_tank', height: '8' }, circle(6), 0.3], [{ building: 'storage_tank', height: '8' }, box(9, 6), 0.1], [{ man_made: 'gasometer', height: '25' }, circle(20), 0.6], [{ building: 'silo', height: '18' }, circle(3), 0.3], [{ man_made: 'water_tower', height: '30' }, circle(6), 0.1], [{ man_made: 'lighthouse', height: '16' }, circle(3), 0.3], [{ man_made: 'obelisk', height: '21' }, box(3, 3), 0.1], [{ man_made: 'tower', height: '162' }, circle(5), 0.1], [{ building: 'yes', man_made: 'stack', height: '12' }, box(5, 4), 0.1]]) for (const lite of [false, true]) {
    const d = draw(t, pts, { y0: 3, lite }), s = shapeOf(pts), name = JSON.stringify(t); assert.ok(d.T.pos.length > 30 && d.T.pos.every(Number.isFinite) && d.T.nor.every(Number.isFinite) && d.T.pos.length === d.T.col.length && d.T.idx.every((i) => i < d.T.pos.length / 3), name);
    const top = Math.max(d.y[1], ...d.slabs.map((q) => q.y)); assert.ok(Math.abs(top - 3 - d.form.h) < 0.7, `${name}: top ${top - 3} of ${d.form.h}`); assert.ok(d.y[0] <= 3 && d.y[0] > 1, `${name}: stands on the ground`); assert.ok(d.x[1] - d.x[0] < s.long * 1.07 + 2 * over + 0.5, `${name}: ${d.x[1] - d.x[0]} wide of ${s.long}`);
    for (let i = 0; i < d.T.nor.length; i += 3) assert.ok(Math.abs(Math.hypot(d.T.nor[i], d.T.nor[i + 1], d.T.nor[i + 2]) - 1) < 0.01, `${name}: normal`);
  }
});
test('a big wheel: round, its rim clear of the ground, 32 cabins; only its feet stop you', () => {
  const pts = box(134, 8, 0.4, 100, 50), d = draw({ building: 'yes', attraction: 'big_wheel', height: '136.5' }, pts), W = wheelOf(d.form, pts); assert.equal(W.cabins, 32); assert.ok(W.hub - W.R > 1 && Math.abs(W.hub + W.R - 135) < 0.1); assert.ok(d.y[1] > 133 && d.y[1] < 139 && d.y[0] > -1);
  const feet = footing(d.form, pts); assert.equal(feet.length, 4); for (const f of feet) { assert.equal(shapeOf(f).long.toFixed(1), '1.8'); assert.ok(Math.hypot(f[0].x - 100, f[0].z - 50) > 10, 'free to ride under the hub'); } assert.equal(footing({ form: 'tank' }, pts).length, 1);
});
test('a boat: a hull that goes under the water, a cabin within the outline', () => {
  for (const [b, l, w] of [['ship', 40, 7], ['houseboat', 18, 5], ['boat', 9, 3]]) for (const a of [0, 1.1]) { const pts = box(l, w, a), d = draw({ building: b }, pts, { y0: 2 }), s = shapeOf(pts); assert.ok(d.y[0] < 1.2, 'hull under water'); assert.equal(d.slabs.length, 1); assert.ok(d.slabs[0].y > 2.4 && d.slabs[0].y < 3.5, 'deck'); assert.ok(d.y[1] > d.slabs[0].y + 2.2, `${b}: a cabin`);
    for (let i = 0; i < d.T.pos.length; i += 3) { const u = d.T.pos[i] * s.ux + d.T.pos[i + 2] * s.uz, v = -d.T.pos[i] * s.uz + d.T.pos[i + 2] * s.ux; assert.ok(Math.abs(u) <= l / 2 + 0.3 && Math.abs(v) <= w / 2 + 0.3, 'nothing hangs over the side'); } }
});
test('in the real places: the London Eye is there, no house and no tower block, also from a phone', () => {
  for (const radius of [400, 260]) { const L = level('southbank', radius), w = L.sites.find((b) => b.form && b.form.form === 'wheel'); assert.ok(w, `seen at ${radius} m`); assert.ok(w.form.h >= LANDMARK && !L.buildings.some((b) => b.id === w.id)); const s = shapeOf(w.pts); assert.ok(standsIn(w, s.mx, s.mz) && standsIn(w, s.mx + s.ux * 60, s.mz + s.uz * 60) && !standsIn(w, s.mx - s.uz * 40, s.mz + s.ux * 40)); }
  const n = (id) => level(id, 400).sites.filter((b) => b.form).map((b) => b.form.form); assert.ok(n('bercy').filter((f) => f === 'boat').length >= 4); assert.ok(n('ndsm').includes('houseboat')); assert.deepEqual(n('deanlane'), ['chimney']);
});
