// The strip of grass along American and Australian curbs (treelawn.js): where streets have it, on which sides, and nobody walks in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LAWN, dryAt, lawnGLSL, lawnsAt, layLawns, slabAt } from '../src/treelawn.js';
import { SIDEWALK_W, buildStreets } from '../src/streets.js';
import { treePits } from '../src/treepits.js';
import { LANE, footNet } from '../src/people.js';
import { createCity } from '../src/citystreets.js';
import { streetNear } from '../src/dressing.js';

const street = (tags = {}) => buildStreets({ around: [{ type: 'way', id: 1, tags: { highway: 'residential', ...tags }, geometry: [{ lat: 0, lon: -90 }, { lat: 0, lon: 90 }] }], frame: { toLocal: (lat, lon) => ({ x: lon, z: lat }) }, radius: 120 });
const row = (z, n = 14, deep = 10) => Array.from({ length: n }, (_, i) => { const x = -88 + i * 12.6; return { id: i, h: 7, pts: [{ x, z }, { x: x + 12, z }, { x: x + 12, z: z + Math.sign(z) * deep }, { x, z: z + Math.sign(z) * deep }] }; });
const laid = (S) => S.solids.filter((q) => q.curb && q.curb.lawn), side = (q) => Math.sign(q.pts.reduce((s, p) => s + p.z, 0));

test('it is where streets have it', () => {
  for (const [name, lat, lon, on] of [['Denver', 39.76, -105, true], ['Des Moines', 41.59, -93.63, true], ['Seattle', 47.67, -122.38, true], ['Toronto', 43.6, -79.4, true], ['Sydney', -33.9, 151.2, true], ['San Francisco', 37.77, -122.42, false], ['Paris', 48.85, 2.35, false], ['Tokyo', 35.6, 139.7, false], ['Mexico City', 19.4, -99.1, false], ['Rio', -22.9, -43.2, false]]) assert.equal(lawnsAt(lat, lon), on, name);
  assert.ok(dryAt(33.4, -112) > 0.6, 'straw in Phoenix'); assert.equal(dryAt(42, -93), 0); assert.ok(dryAt(39.7, -105) < 0.05); assert.ok(dryAt(30, -84) === 0, 'green in Florida');
});

test('a side has it where the houses stand back, not a row of houses at the sidewalk, not a street of shops, not a highway or an alley', () => {
  let S = street(), n = layLawns(S.solids, S.roads); assert.ok(n >= 2); assert.deepEqual(S.roads[0].lawn, { left: true, right: true }); assert.equal(laid(S).length, n);
  const hw = S.roads[0].hw; S = street(); layLawns(S.solids, S.roads, row(hw + SIDEWALK_W + 0.6)); assert.ok(laid(S).length && laid(S).every((q) => side(q) < 0), 'the other side only'); assert.equal(Object.values(S.roads[0].lawn).filter(Boolean).length, 1);
  S = street(); layLawns(S.solids, S.roads, row(hw + 9)); assert.ok(laid(S).some((q) => side(q) > 0), 'front yards');
  S = street(); layLawns(S.solids, S.roads, [], Array.from({ length: 9 }, (_, i) => ({ t: 'cafe', x: -70 + i * 16, z: hw + 1.5 }))); assert.ok(laid(S).length && laid(S).every((q) => side(q) < 0), 'cafés');
  for (const highway of ['primary', 'service', 'living_street']) { S = street({ highway }); assert.equal(layLawns(S.solids, S.roads), 0, highway); } S = street({ sidewalk: 'no' }); assert.equal(layLawns(S.solids, S.roads), 0);
  assert.equal(layLawns([], []), 0);
});

test('only flat pieces of sidewalk are grass: ramps, drives and corners stay slabs; trees in it need no pit; the slabs beside it are wide enough to walk on', () => {
  const S = street(); layLawns(S.solids, S.roads); for (const q of S.solids) if (q.curb && q.curb.lawn) assert.equal(q.kind, 'sidewalk');
  const hw = S.roads[0].hw, trees = Array.from({ length: 60 }, (_, i) => ({ x: -59 + i * 2, z: hw + 0.75, h: 6 })), q = laid(S).find((s) => side(s) > 0).curb, in_ = trees.filter((t) => !slabAt(q.s + (t.x - q.x) * q.dx + (t.z - q.z) * q.dz, 0.2));
  assert.equal(treePits(trees, street().solids).length, 60); assert.ok(in_.length > 40 && in_.length < 60, `${in_.length}`); assert.equal(treePits(trees, S.solids).length, 60 - in_.length, 'one that stands where slabs cross keeps its pit');
  assert.ok(LAWN.from >= 0.16 && SIDEWALK_W - LAWN.to > 1.1 && LANE + LAWN.walk > LAWN.to + 0.3 && LANE + LAWN.walk < SIDEWALK_W - 0.3);
  const net = footNet(S.roads, { R: 110 }), P = net.paths || net; const all = (Array.isArray(P) ? P : []).filter((p) => p.tr && p.hw && p.tr.len > 40); assert.ok(all.length >= 2); for (const p of all) for (const q of p.tr.pts) if (Math.abs(q.x) < 60) assert.ok(Math.abs(q.z) - hw > LAWN.to + 0.2, `walks at ${Math.abs(q.z) - hw}`);
});

test('the app\'s city: its quiet streets have it, its avenues are paved, and no table or signboard stands on the grass', () => {
  const { town } = createCity(), near = streetNear(town.roads, 3); assert.equal(town.verge, 0); let on = 0; for (const r of town.roads) if (r.lawn && (r.lawn.left || r.lawn.right)) { on++; assert.equal(r.tags.highway, 'residential'); } assert.ok(on >= 6, `${on}`);
  let bad = 0; for (const q of town.dressing) if (/^(cafe|board|stand|shelter)$/.test(q.t)) { const e = near(q.x, q.z); if (!e || !e.r.lawn || !(e.side > 0 ? e.r.lawn.right : e.r.lawn.left)) continue; const o = e.d - e.r.hw; if (o > 0.1 && o < LAWN.to) bad++; } assert.equal(bad, 0);
});

test('its shader is whole', () => { for (const d of [0, 0.4, 1]) { const s = lawnGLSL(d); assert.equal(s.split('{').length, s.split('}').length); assert.equal(s.split('(').length, s.split(')').length); assert.ok(!/NaN|undefined/.test(s)); } });
