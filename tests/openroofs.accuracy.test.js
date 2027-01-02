// Roofs on posts (openroofs.js): gas stations, shelters, platforms. You ride under them, and only what is drawn is solid.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { OPEN, buried, raisedBy, openRoof, postsUnder, pumpsUnder, settleRoofs, roofCeiling, lampsUnder, drawOpenRoof, cornersOf, beamsUnder, BEAM } from '../src/openroofs.js';
import { newTrim } from '../src/trim.js';
import { featureHeight } from '../src/world.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';

const box = (w, d, x = 0, z = 0) => [{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }];
const place = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))); return assembleLevel({ id: 'way/1', name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: {}, around: d.around, terrain: null, lidar: null, radius: d.radius }); };
const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].z > z) !== (p[j].z > z) && x < ((p[j].x - p[i].x) * (z - p[i].z)) / (p[j].z - p[i].z) + p[i].x) c = !c; return c; };

test('what lies under the ground is left out, what the map only puts on a lower layer with a height is not', () => {
  assert.ok(buried({ building: 'station', location: 'underground' }) && buried({ building: 'yes', layer: '-1' }) && buried({ building: 'retail', level: '-1;-2' }));
  assert.ok(!buried({ building: 'yes' }) && !buried({ building: 'yes', layer: '1' }) && !buried({ building: 'yes', level: '-1;0' }) && !buried({ building: 'yes', layer: '-1', height: '12' }) && !buried({ building: 'yes', layer: '-1', 'building:min_level': '1' }));
});

test('a roof is open, a building is not', () => {
  const pump = openRoof({ building: 'roof', amenity: 'fuel' }, box(24, 13), 5); assert.equal(pump.kind, 'fuel'); assert.ok(pump.y >= 4.4 && pump.top - pump.y > 0.8, 'a truck fits under it');
  assert.equal(openRoof({ building: 'yes' }, box(24, 13), 5), null); assert.equal(openRoof({ building: 'yes', height: '20' }, box(24, 13), 5), null); assert.equal(openRoof({ building: 'roof' }, box(120, 80), 5), null, 'a hall');
  const thin = openRoof({ building: 'yes', height: '6.4', min_height: '6.2' }, box(24, 13), 5); assert.ok(thin && Math.abs(thin.top - 6.4) < 1e-9 && Math.abs(thin.y - 6.2) < 0.01);
  for (const h of ['0', '1.7', '2.1', '3.2', '9']) for (const s of [2, 5, 12, 30]) { const o = openRoof({ building: 'roof', height: h }, box(s, s), 9); assert.ok(o.y >= OPEN.low - 1e-9 && o.top > o.y, `${h} ${s}`); }
  assert.equal(raisedBy({ min_height: '6' }, 9), 6); assert.ok(Math.abs(raisedBy({ 'building:min_level': '1' }, 14) - 3.8) < 1e-9); assert.equal(raisedBy({ min_height: '1' }, 9), 0); assert.equal(raisedBy({}, 9), 0);
  assert.equal(cornersOf([{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 4 }, { x: 0, z: 4 }]).length, 4);
});

test('posts and pumps stand under the roof, clear of each other and of what is taken', () => {
  for (const [w, d, tags] of [[24, 13, { amenity: 'fuel' }], [12, 7, { amenity: 'fuel' }], [6, 4, {}], [30, 22, {}], [60, 40, {}]]) {
    const o = openRoof({ building: 'roof', ...tags }, box(w, d), 3), posts = postsUnder(o), pumps = pumpsUnder(o, posts); assert.ok(posts.length >= 2, `${w}`);
    for (const p of posts) assert.ok(inside(p.x, p.z, o.pts)); for (const p of pumps) assert.ok(inside(p.x, p.z, o.pts) && posts.every((q) => Math.hypot(p.x - q.x, p.z - q.z) > 1));
    for (const [i, p] of posts.entries()) for (const q of posts.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 1.2);
    if (tags.amenity) assert.ok(pumps.length >= 4); const half = postsUnder(o, (x) => x > 0); assert.ok(half.length && half.every((p) => p.x > 0));
  }
});

test('on a slope a roof is level and high enough at its upper end; you hit its posts and nothing else', () => {
  const base = (x) => x * 0.1, list = [openRoof({ building: 'roof' }, box(20, 10), 3)], solid = settleRoofs(list, { base }), [o] = list, under = roofCeiling(list);
  for (const p of o.pts) assert.ok(o.lift + o.y - base(p.x) >= OPEN.low - 1e-9); assert.equal(solid.length, o.posts.length);
  for (const [i, p] of o.posts.entries()) assert.ok(Math.abs(base(p.x) + featureHeight(solid[i], p.x, p.z) - (o.lift + o.y)) < 0.01, 'a post ends at the roof');
  assert.ok(Math.abs(under(0, 0, 0) - o.lift - o.y) < 1e-9); assert.equal(under(0, 0, 50), Infinity, 'from above there is no ceiling'); assert.equal(under(30, 0, 0), Infinity); assert.equal(roofCeiling([], null), null);
});

test('what is drawn faces the way it is lit, and the lamps are under the roof', () => {
  for (const tags of [{ amenity: 'fuel' }, { 'roof:shape': 'gabled' }, { 'roof:shape': 'flat' }]) {
    const list = [openRoof({ building: 'roof', ...tags }, box(16, 9), 3)]; settleRoofs(list); const T = newTrim(), did = { flat: 0, sloped: 0, soffit: 0 }; drawOpenRoof(T, list[0], { flat: () => did.flat++, sloped: () => did.sloped++, soffit: () => did.soffit++ });
    assert.ok(did.flat === did.soffit && did.flat + did.sloped === 1, JSON.stringify(did));
    for (let i = 0; i < T.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => T.pos.slice(T.idx[i + k] * 3, T.idx[i + k] * 3 + 3)), n = T.nor.slice(T.idx[i] * 3, T.idx[i] * 3 + 3), u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; assert.ok(m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > -1e-6, `triangle ${i / 3} of ${JSON.stringify(tags)}`); }
    const L = lampsUnder(list); assert.equal(L.length > 0, !!tags.amenity); for (const l of L) assert.ok(inside(l.x, l.z, list[0].pts) && l.h > 2);
  }
});

test('in real places: no roof is a wall any more, no post in a road, and Rotterdam\'s subway is under its street', () => {
  let n = 0, fuel = 0;
  for (const id of ['grant', 'soma', 'westblaak', 'komazawa', 'monster']) {
    const L = place(id), ids = new Set(L.open.map((o) => o.id)); n += L.open.length; fuel += L.open.filter((o) => o.kind === 'fuel').length; assert.ok(!L.buildings.some((b) => ids.has(b.id)));
    for (const o of L.open) {
      for (const p of o.posts) for (const r of L.roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l2)); assert.ok(Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z) > r.hw + 0.2, `${id} ${o.id}`); }
      for (const p of [...L.lamps, ...L.trees]) assert.ok(!inside(p.x, p.z, o.pts), `${id} ${o.id}: nothing grows through it`);
    }
    if (id === 'westblaak') assert.ok(![255337438, 255337439, 255337435].some((q) => L.buildings.some((b) => b.id === q)));
  }
  assert.ok(n >= 60 && fuel >= 2, `${n} ${fuel}`);
});

test('the app\'s own city has a gas station you can ride through', async () => {
  const { createCity, STATION } = await import('../src/citystreets.js'), { world, town } = createCity(), [o] = town.open, [x0, x1, z0, z1] = STATION.pad; assert.equal(o.kind, 'fuel'); assert.ok(o.pumps.length >= 4);
  for (const p of o.pts) assert.ok(p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && !town.buildings.some((b) => inside(p.x, p.z, b.pts)));
  for (const t of town.trees) assert.ok(!(t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1), 'no tree on the forecourt'); for (const l of town.lamps) assert.ok(!inside(l.x, l.z, o.pts));
  // from the street over the drive, past the pumps and out on the other side: nothing in the way, and a roof over your head
  let most = 0; for (const { pts: [a, b] } of STATION.drives) for (let k = 0; k <= 40; k++) most = Math.max(most, world.height(a.x + ((b.x - a.x) * k) / 40, a.z + ((b.z - a.z) * k) / 40)); assert.ok(most < 0.2, `${most}`);
  for (let x = x0 + 1; x < x1 - 1; x += 0.5) assert.equal(world.height(x, -57.6), 0); assert.ok(Math.abs(world.ceiling(-140, -57.6, 0) - o.y) < 0.01 && o.y > 4);
  assert.ok(town.streets.filter((q) => q.kind === 'driveway').length >= 2);
});

test('every baked place still builds', () => { assert.ok(readdirSync(new URL('../data/places/', import.meta.url)).length >= 50); });

test('a flat roof rests on beams: round it from post to post and joists across, all under it, none in an L\'s missing corner', () => {
  const L = [{ x: 0, z: 0 }, { x: 14, z: 0 }, { x: 14, z: 5 }, { x: 5, z: 5 }, { x: 5, z: 12 }, { x: 0, z: 12 }];
  for (const pts of [box(9, 6), box(40, 20), L]) {
    const o = openRoof({ building: 'roof', 'roof:shape': 'flat' }, pts, 3); settleRoofs([o]); const B = beamsUnder(o), joists = B.filter((q) => !q.main); assert.ok(B.filter((q) => q.main).length === pts.length && joists.length >= 5 && joists.length <= BEAM.most, `${joists.length}`);
    for (const q of B) for (const s of [-0.5, -0.2, 0.2, 0.5]) { const x = q.x + q.tx * q.l * s * 0.999, z = q.z + q.tz * q.l * s * 0.999; assert.ok(inside(x, z, o.pts), `${x} ${z}`); }
    for (const q of B) assert.ok(o.y - q.h > OPEN.low - 0.25, 'over your head');
  }
  assert.equal(beamsUnder(openRoof({ building: 'roof', amenity: 'fuel' }, box(16, 9), 3)).length, 0); assert.equal(beamsUnder(openRoof({ building: 'roof', 'roof:shape': 'flat' }, box(3, 2), 3)).length, 0, 'a small one is a sheet');
});
