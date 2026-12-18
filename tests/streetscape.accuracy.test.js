// Junctions, crosswalks, stop lines and street lamps (src/streetscape.js), the paint in render.js
// buildRoads, the lamp meshes, and lamps as solid poles in a real assembled level.
import test from 'node:test';
import assert from 'node:assert/strict';
import { junctions, crosswalks, crosswalkQuads, streetLamps, CROSSWALK_W, BAR_W } from '../src/streetscape.js';
import { SIDEWALK_W, sidewalkSides } from '../src/streets.js';
import { Scene3D, LAMP_H } from '../src/render.js';
import { assembleLevel } from '../src/place.js';
import { makeFrame, pointInPoly } from '../src/geo.js';

const road = (id, tags, hw, pts) => ({ id, tags, hw, walk: sidewalkSides(tags), pts: pts.map(([x, z]) => ({ x, z })) });
// a tertiary street (east-west) crossing a residential one (north-south), each mapped as two ways
// split at the junction, as OSM usually has them
const cross = (a = 'tertiary', b = 'residential') => [
  road(1, { highway: a }, 4.5, [[-120, 0], [0, 0]]), road(2, { highway: a }, 4.5, [[0, 0], [120, 0]]),
  road(3, { highway: b }, 3.5, [[0, -120], [0, 0]]), road(4, { highway: b }, 3.5, [[0, 0], [0, 120]]),
];

test('junctions: a crossing of split ways is one junction with four arms; a T has three', () => {
  const js = junctions(cross());
  assert.equal(js.length, 1);
  assert.ok(Math.hypot(js[0].x, js[0].z) < 0.01);
  assert.equal(js[0].arms.length, 4);
  assert.equal(js[0].hw, 4.5);
  assert.equal(js[0].major, true);
  const dirs = js[0].arms.map((a) => `${Math.round(a.dx)},${Math.round(a.dz)}`).sort();
  assert.deepEqual(dirs, ['-1,0', '0,-1', '0,1', '1,0']);
  // an unsplit road crossed by another: still four arms
  assert.equal(junctions([road(1, {}, 3.5, [[-80, 0], [80, 0]]), road(2, {}, 3.5, [[0, -80], [0, 80]])])[0].arms.length, 4);
  // a T: a side street ending on the main road (stopping 30 cm short, as mappers' ways sometimes do)
  const t = junctions([road(1, { highway: 'secondary' }, 5, [[-80, 0], [80, 0]]), road(2, { highway: 'residential' }, 3.5, [[20, 0.3], [20, 90]])]);
  assert.equal(t.length, 1);
  assert.ok(Math.abs(t[0].x - 20) < 0.5 && Math.abs(t[0].z) < 0.5);
  assert.equal(t[0].arms.length, 3);
});

test('junctions: one street continuing as another way, or a bend, is not a junction', () => {
  assert.equal(junctions([road(1, {}, 3.5, [[-80, 0], [0, 0]]), road(2, {}, 3.5, [[0, 0], [80, 0]])]).length, 0);
  assert.equal(junctions([road(1, {}, 3.5, [[-80, 0], [0, 0]]), road(2, {}, 3.5, [[0, 0], [0, 80]])]).length, 0);
  // far apart roads never meet
  assert.equal(junctions([road(1, {}, 3.5, [[-80, 0], [80, 0]]), road(2, {}, 3.5, [[-80, 40], [80, 40]])]).length, 0);
});

test('crosswalks: North America paints ladder bars across the major road, lines + stop lines on the side street', () => {
  const R = cross(), js = junctions(R);
  const { walks, stops } = crosswalks(R, js, 'na');
  assert.equal(walks.length, 4);
  const bars = walks.filter((w) => w.style === 'bars'), lines = walks.filter((w) => w.style === 'lines');
  assert.equal(bars.length, 2); assert.equal(lines.length, 2);
  // bars cross the tertiary (east-west), set back past the side street and its sidewalk
  for (const w of bars) {
    assert.ok(Math.abs(w.z) < 1e-6);
    assert.ok(Math.abs(Math.abs(w.x) - (3.5 + SIDEWALK_W / 2 + CROSSWALK_W / 2)) < 1e-6, `bars at ${w.x}`);
  }
  for (const w of lines) assert.ok(Math.abs(Math.abs(w.z) - (4.5 + SIDEWALK_W / 2 + CROSSWALK_W / 2)) < 1e-6, `lines at ${w.z}`);
  assert.equal(stops.length, 2, 'stop lines on the side street only');
  for (const s of stops) assert.ok(Math.abs(s.z) > Math.abs(lines[0].z), 'stop line behind the crosswalk');
  // elsewhere: zebra bars on every arm, no stop lines; quiet residential junctions get no paint
  const eu = crosswalks(R, js, 'world');
  assert.equal(eu.walks.filter((w) => w.style === 'bars').length, 4);
  assert.equal(eu.stops.length, 0);
  const quiet = cross('residential', 'residential');
  assert.equal(crosswalks(quiet, junctions(quiet), 'na').walks.length, 0);
  // never inside the park
  assert.equal(crosswalks(R, js, 'na', (x) => x <= 0).walks.length, 3);
});

test('crosswalk paint: bars span the road with 60 cm gaps, every quad faces up, stop line on the right of approaching traffic', () => {
  const quads = crosswalkQuads({ walks: [{ x: 10, z: 0, dx: 1, dz: 0, hw: 4.5, style: 'bars' }], stops: [] });
  // 4.2 m each side of centre is painted: floor((8.4 + 0.6) / 1.1) = 8 bars
  assert.equal(quads.length, 8);
  const up = (q) => (q[1].x - q[0].x) * (q[2].z - q[0].z) - (q[1].z - q[0].z) * (q[2].x - q[0].x) < 0;
  for (const q of quads) {
    assert.ok(up(q), 'counter-clockwise from above');
    const xs = q.map((p) => p.x), zs = q.map((p) => p.z);
    assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - CROSSWALK_W) < 1e-9, 'bars run along the road');
    assert.ok(Math.abs(Math.max(...zs) - Math.min(...zs) - BAR_W) < 1e-9);
    assert.ok(Math.max(...zs.map(Math.abs)) <= 4.5, 'inside the road');
  }
  const two = crosswalkQuads({ walks: [{ x: 0, z: 10, dx: 0, dz: 1, hw: 3.5, style: 'lines' }], stops: [] });
  assert.equal(two.length, 2);
  for (const q of two) assert.ok(up(q));
  // arm leaves the junction heading south (+z): traffic on it drives north, so its right is east (+x)
  const [st] = crosswalkQuads({ walks: [], stops: [{ x: 0, z: 10, dx: 0, dz: 1, hw: 3.5 }] });
  assert.ok(up(st));
  assert.ok(st.every((p) => p.x >= -1e-9 && p.x <= 3.5), `stop line ${JSON.stringify(st)}`);
});

test('street lamps: one side of a side street every 34 m, both sides of a main road, at the back of the sidewalk', () => {
  const side = streetLamps([road(1, { highway: 'residential' }, 3.5, [[-150, 0], [150, 0]])], []);
  assert.ok(side.length >= 7 && side.length <= 9, `${side.length} lamps`);
  const zs = new Set(side.map((l) => Math.sign(l.z)));
  assert.equal(zs.size, 1, 'one side');
  for (const l of side) {
    assert.ok(Math.abs(Math.abs(l.z) - (3.5 + SIDEWALK_W - 0.35)) < 1e-6);
    assert.equal(Math.sign(l.az), -Math.sign(l.z), 'arm reaches over the road');
    assert.equal(l.h, 6.5);
  }
  const xs = side.map((l) => l.x).sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) assert.ok(Math.abs(xs[i] - xs[i - 1] - 34) < 1e-6);
  const main = streetLamps([road(1, { highway: 'primary' }, 6, [[-150, 0], [150, 0]])], []);
  assert.equal(new Set(main.map((l) => Math.sign(l.z))).size, 2, 'both sides');
  assert.ok(main.every((l) => l.h === 8));
  // no sidewalk: just off the curb
  const bare = streetLamps([road(1, { highway: 'residential', sidewalk: 'no' }, 3.5, [[-150, 0], [150, 0]])], []);
  for (const l of bare) assert.ok(Math.abs(Math.abs(l.z) - 4.2) < 1e-6);
  // never in a junction, never where ok() says no, never closer than 12 m, never past max
  const R = cross(), js = junctions(R);
  const all = streetLamps(R, js);
  for (const l of all) assert.ok(Math.hypot(l.x, l.z) >= 4.5 + 5 - 1e-9, `lamp at ${l.x},${l.z}`);
  for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) assert.ok(Math.hypot(all[i].x - all[k].x, all[i].z - all[k].z) >= 12);
  assert.ok(streetLamps(R, js, { ok: (x) => x > 0 }).every((l) => l.x > 0));
  assert.equal(streetLamps(R, js, { max: 3 }).length, 3);
});

test('paint stops at a junction, crosswalks are drawn, lamps are one pole + one head mesh per quadrant', () => {
  const R = cross('secondary', 'residential');
  const ctx = { world: { size: 200, base: () => 0, height: () => 0 }, settings: { quality: 'high' }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  Scene3D.prototype.buildRoads.call(ctx, { roads: R, region: 'na' });
  const [, yellow, white] = ctx.L.kids;
  assert.equal(yellow.material.color.getHexString(), 'd9a520');
  const yp = yellow.geometry.attributes.position;
  for (let i = 0; i < yp.count; i++) assert.ok(Math.hypot(yp.getX(i), yp.getZ(i)) > 4.5, 'no centre line inside the junction');
  const wp = white.geometry.attributes.position;
  let near = 0;
  for (let i = 0; i < wp.count; i++) if (Math.hypot(wp.getX(i), wp.getZ(i)) < 12) near++;
  assert.ok(near >= 6 * (8 * 2 + 2 + 2), `crosswalk paint vertices ${near}`);
  const lamps = streetLamps(R, junctions(R));
  ctx.L.kids = [];
  Scene3D.prototype.buildLamps.call(ctx, { lamps });
  const total = ctx.L.kids.reduce((s, m) => s + m.count, 0);
  assert.equal(total, lamps.length * 2);
  assert.ok(ctx.L.kids.length <= 8);
  // head sits at the top of the pole, over the road
  const pole = ctx.L.kids[0];
  const M = pole.instanceMatrix.array.slice(0, 16);
  const sy = Math.hypot(M[4], M[5], M[6]);
  assert.ok(Math.abs(sy * LAMP_H - lamps.find((l) => Math.abs(l.x - M[12]) < 1e-3 && Math.abs(l.z - M[14]) < 1e-3).h) < 1e-3);
});

test('lamps in a real level: solid poles beside the streets, never in a building or the park', () => {
  const LAT = 39.75, LON = -105.0, f = makeFrame(LAT, LON, 0);
  const way = (id, tags, pts) => ({ type: 'way', id, tags, geometry: pts.map(([x, z]) => f.toGeo(x, z)) });
  const ring = [[-25, -15], [25, -15], [25, 15], [-25, 15]].map(([x, z]) => f.toGeo(x, z));
  const around = [
    way(10, { highway: 'secondary' }, [[-200, 40], [200, 40]]),
    way(11, { highway: 'residential' }, [[60, -200], [60, 200]]),
    way(12, { building: 'yes', height: '9' }, [[80, 46], [120, 46], [120, 70], [80, 70], [80, 46]]),
  ];
  const lvl = assembleLevel({ id: 'way/1', name: 'Test park', lat: LAT, lon: LON, ring, parkTags: {}, around, terrain: null, lidar: null, radius: 260 });
  assert.ok(lvl.lamps.length >= 10, `${lvl.lamps.length} lamps`);
  assert.equal(lvl.junctions.length, 1);
  const b = lvl.buildings[0].pts;
  for (const l of lvl.lamps) {
    assert.ok(!pointInPoly(l.x, l.z, b), 'not in the building');
    assert.ok(!pointInPoly(l.x, l.z, lvl.poly), 'not in the park');
    assert.ok(Math.abs(lvl.world.height(l.x, l.z) - l.h) < 1e-6, 'the pole is solid');
    assert.ok(Math.abs(lvl.world.height(l.x + 0.4, l.z + 0.4)) < 0.2, 'only the pole');
  }
});
