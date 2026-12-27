// Back streets without sidewalks (backstreets.js): where, how wide, and what stands and walks along them
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACK, LANES, backHere, backWidth, maybeBack } from '../src/backstreets.js';
import { buildStreets, SIDEWALK_W } from '../src/streets.js';
import { streetLamps } from '../src/streetscape.js';
import { footNet, LANE } from '../src/people.js';
import { pointInPoly } from '../src/geo.js';
import { Scene3D } from '../src/render.js';

const frame = { toLocal: (lat, lon) => ({ x: lon, z: lat }) }, way = (id, tags, pts) => ({ type: 'way', id, tags, geometry: pts.map(([x, z]) => ({ lat: z, lon: x })) });
// a street along x with walls `free` m from its middle on both sides
const wall = (free) => (x, z) => Math.abs(z) > free && Math.abs(z) < free + 12;
const lay = (free, tags = { highway: 'residential' }, back = LANES.japan) => buildStreets({ around: [way(1, tags, [[-150, 0], [150, 0]])], frame, radius: 200, indoors: wall(free), region: 'world', back });

test('Japan, Korea, Indonesia and Africa have them; Europe, America, Australia and China do not', () => {
  for (const [lat, lon] of [[35.63, 139.66], [43.06, 141.35], [37.55, 126.99]]) assert.equal(backHere(lat, lon), LANES.japan); for (const [lat, lon] of [[-8.65, 115.13], [9.01, 38.76], [-26.2, 28.05]]) assert.equal(backHere(lat, lon), LANES.south);
  for (const [lat, lon] of [[41.38, 2.17], [39.74, -104.99], [-22.87, -43.34], [-33.89, 151.27], [31.23, 121.47], [51.5, -0.1], [30.54, -9.7], [25.03, 121.56]]) assert.equal(backHere(lat, lon), null, `${lat} ${lon}`);
  assert.ok(maybeBack({ highway: 'residential' }) && maybeBack({ highway: 'unclassified', sidewalk: 'no' }) && maybeBack({ highway: 'residential', 'sidewalk:both': 'no', lanes: '1' }));
  for (const t of [{ highway: 'tertiary' }, { highway: 'residential', sidewalk: 'both' }, { highway: 'residential', 'sidewalk:left': 'yes' }, { highway: 'residential', lanes: '2' }, {}]) assert.ok(!maybeBack(t), JSON.stringify(t));
});

test('as wide as the walls leave room for, asphalt up to them, no curb and no sidewalk', () => {
  for (const free of [2.6, 2.9, 3.3, 4.2]) {
    const S = lay(free), r = S.roads[0]; assert.equal(r.back, LANES.japan); assert.deepEqual(r.walk, { left: false, right: false }); assert.equal(S.solids.length, 0, 'flat from wall to wall');
    assert.ok(r.hw >= BACK.least && r.hw <= LANES.japan.most); if (r.hw > BACK.least) assert.ok(r.hw + BACK.strip <= free + 1e-6, `${r.hw} of ${free}`); if (free < 3.2) assert.ok(r.hw + BACK.strip > free - 0.35, 'no gap to the walls');
  }
  const wide = lay(6).roads[0]; assert.ok(!wide.back && wide.walk.left && wide.walk.right, 'room enough: a street with sidewalks'); assert.ok(lay(6).solids.length > 0);
  const south = lay(6, undefined, LANES.south).roads[0]; assert.equal(south.back, LANES.south); assert.ok(south.hw <= 3 && south.hw > 2.7);
  for (const S of [lay(3, { highway: 'tertiary' }), lay(3, { highway: 'residential', sidewalk: 'both' }), lay(3, undefined, null)]) assert.ok(!S.roads[0].back);
  assert.equal(backWidth({ highway: 'residential', width: '4' }, 2, 4, LANES.japan), 2); assert.equal(backWidth({ highway: 'residential' }, 3.5, null, LANES.japan), 0); assert.equal(backWidth({ highway: 'residential' }, 3.5, 3, null), 0);
});

test('people walk outside the line, clear of the walls, and the poles stand at the edge', () => {
  const S = lay(3.1), r = S.roads[0], P = footNet(S.roads, { R: 150, blocked: wall(3.1) }); assert.ok(P.paths ? P.paths.length === 2 : true); const paths = P.paths || P;
  assert.equal(paths.length, 2); for (const q of paths) for (const p of q.tr.pts) { assert.ok(Math.abs(Math.abs(p.z) - (r.hw + BACK.foot)) < 1e-6); assert.ok(3.1 - Math.abs(p.z) > 0.25, 'shoulders clear of the wall'); }
  assert.ok(BACK.foot < LANE); const L = streetLamps(S.roads, []); assert.ok(L.length > 5); for (const l of L) assert.ok(Math.abs(Math.abs(l.z) - (r.hw + BACK.pole)) < 1e-6 && Math.abs(l.z) < 3.1);
});

test('drawn: asphalt past the line, a white line along each side in Japan, none in Bali', () => {
  const build = (S) => { const L = { kids: [], add(...o) { this.kids.push(...o); } }; Scene3D.prototype.buildRoads.call({ world: { size: 200, base: () => 0 }, L }, { roads: S.roads, region: 'world' }); return L.kids; };
  const far = (m) => { const p = m.geometry.getAttribute('position'); let z = 0; for (let i = 0; i < p.count; i++) z = Math.max(z, Math.abs(p.getZ(i))); return z; }, white = (K) => K.filter((m) => m.material && m.material.color && m.geometry.getAttribute('position').count && far(m) < 4 && m !== K[0]);
  const J = lay(3.1), K = build(J), hw = J.roads[0].hw; assert.ok(Math.abs(far(K[0]) - (hw + BACK.strip)) < 1e-6, `${far(K[0])}`); const W = white(K); assert.ok(W.length >= 1); assert.ok(Math.abs(far(W[0]) - (hw - BACK.line[0] + BACK.line[1] / 2)) < 0.07, `${far(W[0])}`);
  assert.equal(white(build(lay(3.1, undefined, LANES.south))).length, 0);
});
