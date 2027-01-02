// Junctions, crosswalks, stop lines and street lamps (src/streetscape.js), the paint in render.js
// buildRoads, the lamp meshes, and lamps as solid poles in a real assembled level.
import test from 'node:test';
import assert from 'node:assert/strict';
import { junctions, crosswalks, crosswalkQuads, streetLamps, CROSSWALK_W, BAR_W, parkingSides, parkedCars, carStand, carFootprint, trafficControl, CAR, signalPhase, SIGNAL_CYCLE, SIGNAL_GREEN, SIGNAL_YELLOW, cornerFurniture, crossingAt, junctionClear, tidyEnds, HOOK } from '../src/streetscape.js';
import { SIDEWALK_W, sidewalkSides } from '../src/streets.js';
import { Scene3D, LAMP_H, carGeometry, hydrantGeometry } from '../src/render.js';
import '../src/tracings.js';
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
  ctx.buildPower = Scene3D.prototype.buildPower; Scene3D.prototype.buildLamps.call(ctx, { lamps });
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
  // parked cars: solid, on the road, never in the building; a stop sign where the side street meets the main road
  assert.ok(lvl.cars.length >= 20, `${lvl.cars.length} cars`);
  for (const c of lvl.cars) {
    assert.ok(Math.abs(lvl.world.height(c.x, c.z) - c.h) < 1e-6, 'a car is solid');
    assert.ok(!carFootprint(c).some((p) => pointInPoly(p.x, p.z, b)));
  }
  assert.equal(lvl.traffic.signals.length, 0);
  assert.equal(lvl.traffic.signs.length, 2);
  assert.equal(lvl.furniture.hydrants.length, 1);
  for (const q of lvl.furniture.hydrants) assert.ok(Math.abs(lvl.world.height(q.x, q.z) - 0.8) < 1e-6, 'hydrant is solid');
  for (const q of lvl.traffic.signs) assert.ok(Math.abs(lvl.world.height(q.x, q.z) - 2.5) < 1e-6, 'sign post is solid');
});

test('parking: untagged streets park both sides, tags and trunks turn it off, narrow streets one side, so cars can pass', () => {
  assert.deepEqual(parkingSides({ highway: 'residential' }, 4.5), { left: true, right: true });
  assert.deepEqual(parkingSides({ highway: 'residential' }, 3.5), { left: false, right: true });
  assert.deepEqual(parkingSides({ highway: 'residential', oneway: 'yes' }, 3.5), { left: true, right: true });
  assert.deepEqual(parkingSides({ highway: 'residential', 'parking:both': 'lane' }, 3.5), { left: true, right: true });
  assert.deepEqual(parkingSides({ highway: 'tertiary' }, 3.5), { left: false, right: false }, 'no room beside a centre line');
  assert.deepEqual(parkingSides({ highway: 'residential', 'parking:both': 'no' }, 3.5), { left: false, right: false });
  assert.deepEqual(parkingSides({ highway: 'residential', 'parking:lane:left': 'no_stopping' }, 3.5), { left: false, right: true });
  assert.deepEqual(parkingSides({ highway: 'trunk' }, 7), { left: false, right: false });
  assert.deepEqual(parkingSides({ highway: 'residential' }, 3), { left: false, right: true });
});

test('parked cars: in the parking lane, facing the traffic on their side, 6 m slots, some empty', () => {
  const R = [road(1, { highway: 'residential', 'parking:both': 'lane' }, 3.5, [[-150, 0], [150, 0]])];
  const cars = parkedCars(R, []);
  const slots = Math.floor((300 - 8) / 6) + 1;
  assert.ok(cars.length > slots * 2 * 0.4 && cars.length < slots * 2 * 0.8, `${cars.length} of ${slots * 2} slots`);
  for (const c of cars) {
    assert.ok(Math.abs(Math.abs(c.z) - (3.5 - CAR.wid / 2 - 0.25)) < 1e-6, 'kerbside, inside the road');
    assert.ok(carFootprint(c).every((p) => Math.abs(p.z) <= 3.5), 'never over the curb');
    // way runs east; right of travel is +z: cars there face east, cars on the left face west
    assert.equal(Math.sign(c.dx), Math.sign(c.z));
    assert.ok(c.len >= CAR.len[0] && c.len <= CAR.len[1] + 1e-9);
    assert.ok(Math.abs(((c.x + 150 - 4) / 6) - Math.round((c.x + 150 - 4) / 6)) < 1e-6, 'on a 6 m slot');
  }
  assert.deepEqual(parkedCars(R, []).map((c) => c.colour), cars.map((c) => c.colour), 'same street, same cars');
  const ow = parkedCars([road(1, { highway: 'residential', oneway: 'yes' }, 3.5, [[-150, 0], [150, 0]])], []);
  assert.ok(ow.every((c) => c.dx > 0), 'one-way: all face the flow');
  const X = cross(), js = junctions(X);
  for (const c of parkedCars(X, js)) assert.ok(Math.hypot(c.x, c.z) > 4.5 + SIDEWALK_W + CROSSWALK_W + 3 - 1e-9, 'clear of the junction');
  assert.ok(parkedCars(X, js, { ok: (x) => x > 0 }).every((c) => c.x > 0));
  assert.equal(parkedCars(X, js, { max: 5 }).length, 5);
});

test('traffic control: signals where two main roads cross, stop signs on side streets (North America only)', () => {
  const big = cross('secondary', 'tertiary');
  const t1 = trafficControl(big, junctions(big), 'na');
  assert.equal(t1.signals.length, 4); assert.equal(t1.signs.length, 0);
  for (const s of t1.signals) {
    // on the corner to the right of traffic approaching along this arm, with the arm reaching over the lanes
    const along = s.fx * s.x + s.fz * s.z, across = -s.fz * s.x + s.fx * s.z;
    assert.ok(along > 4.5, `behind the crossing street (${along})`);
    assert.ok(across < 0, 'right-hand side of approaching traffic');
    assert.ok(Math.abs(s.ax * s.fx + s.az * s.fz) < 1e-9, 'arm crosses the road');
    const tip = { x: s.x + s.ax * s.reach, z: s.z + s.az * s.reach };
    assert.ok(Math.abs(-s.fz * tip.x + s.fx * tip.z) < Math.abs(across), 'arm reaches toward the lanes');
  }
  const side = cross('tertiary', 'residential');
  const t2 = trafficControl(side, junctions(side), 'na');
  assert.equal(t2.signals.length, 0); assert.equal(t2.signs.length, 2);
  for (const s of t2.signs) assert.ok(Math.abs(s.fx) < 1e-9 && Math.abs(Math.abs(s.fz) - 1) < 1e-9, 'faces drivers on the side street');
  assert.equal(trafficControl(side, junctions(side), 'world').signs.length, 0);
  // a one-way side street leaving the junction has nobody to stop
  const ow = [road(1, { highway: 'tertiary' }, 4.5, [[-120, 0], [120, 0]]), road(2, { highway: 'residential', oneway: 'yes' }, 3.5, [[0, 0], [0, 120]]), road(3, { highway: 'residential', oneway: 'yes' }, 3.5, [[0, -120], [0, 0]])];
  assert.equal(trafficControl(ow, junctions(ow), 'na').signs.length, 1);
});

test('car and traffic meshes: round wheels at real size, one instance per car/post, few draw calls', () => {
  const g = carGeometry();
  const p = g.dark.attributes.position;
  let ymax = -Infinity, zmin = Infinity, zmax = -Infinity;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.45 && p.getX(i) > 0.3 && p.getZ(i) > 0) { ymax = Math.max(ymax, p.getY(i)); zmin = Math.min(zmin, p.getZ(i)); zmax = Math.max(zmax, p.getZ(i)); }
  const ry = (ymax - 0.21) * 1.5, rz = ((zmax - zmin) / 2) * 4.6;
  assert.ok(Math.abs(ry - rz) / rz < 0.12, `wheel ${ry} x ${rz}`);
  const R = cross('secondary', 'tertiary'), js = junctions(R);
  const cars = parkedCars(R, js), traffic = trafficControl(R, js, 'na');
  const ctx = { world: { size: 200, base: () => 0, height: () => 0 }, settings: { quality: 'high' }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  Scene3D.prototype.buildCars.call(ctx, { cars });
  assert.equal(ctx.L.kids.reduce((s, m) => s + m.count, 0), cars.length * 2);
  assert.ok(ctx.L.kids.length <= 8);
  ctx.L.kids = [];
  Scene3D.prototype.buildTraffic.call(ctx, { traffic });
  assert.equal(ctx.L.kids.length, 4, 'posts, arms, heads, lenses');
  assert.equal(ctx.L.kids[0].count, 4);
});

// Round 9: a parked car is shaped like one (arches, lamps where they belong, glass) and stays cheap
test('car shape: wheel arches cut into the body, red lamps at the back, white at the front, triangle budget', () => {
  const flat = (g) => ({ body: g.body.toNonIndexed(), dark: g.dark.toNonIndexed() }), hi = flat(carGeometry()), lo = flat(carGeometry(true));
  const tris = (g) => g.attributes.position.count / 3;
  assert.ok(tris(hi.body) + tris(hi.dark) <= 360, `high car ${tris(hi.body) + tris(hi.dark)} triangles`);
  assert.ok(tris(lo.body) + tris(lo.dark) <= 144, `low car ${tris(lo.body) + tris(lo.dark)} triangles`);
  // arches: no body triangle sits over the middle of a tyre (seen from the side)
  const b = hi.body.attributes.position;
  const covers = (g, z, y) => {                        // does any triangle, seen from the side, cover (z, y)?
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i += 3) {
      const P = [0, 1, 2].map((k) => [q.getZ(i + k), q.getY(i + k)]);
      const d = (a, b) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (z - a[0]);
      const s1 = d(P[0], P[1]), s2 = d(P[1], P[2]), s3 = d(P[2], P[0]);
      if ((s1 > 1e-9 && s2 > 1e-9 && s3 > 1e-9) || (s1 < -1e-9 && s2 < -1e-9 && s3 < -1e-9)) return true;
    }
    return false;
  };
  for (const zc of [0.31, -0.31]) {
    assert.ok(!covers(hi.body, zc, 0.33), `the arch is open above the wheel at z ${zc}`);
    assert.ok(covers(lo.body, zc, 0.33), 'the old box covered it (the check can tell)');
  }
  // the body is a car profile, not a box: the hood and boot are lower than the roof, the nose is rounded off
  let roof = 0, noseTop = 0;
  for (let i = 0; i < b.count; i++) { roof = Math.max(roof, b.getY(i)); if (b.getZ(i) > 0.495) noseTop = Math.max(noseTop, b.getY(i)); }
  assert.ok(roof > 0.95 && noseTop < 0.5, `roof ${roof}, nose ${noseTop}`);
  // lamps: per-vertex colour in the one dark mesh
  const p = hi.dark.attributes.position, c = hi.dark.attributes.color;
  let red = 0, white = 0;
  for (let i = 0; i < p.count; i++) {
    const r = c.getX(i), g = c.getY(i), bl = c.getZ(i);
    if (r > 0.3 && g < 0.05 && bl < 0.05) { red++; assert.ok(p.getZ(i) < -0.48, 'tail lamps at the back'); }
    if (r > 0.75 && g > 0.75 && bl > 0.7) { white++; assert.ok(p.getZ(i) > 0.48, 'head lamps at the front'); }
  }
  assert.ok(red > 0 && white > 0, `${red} red, ${white} white lamp vertices`);
});

test('curb ramp meshes slope with the ramp; warning pads are yellow and paint-thin', () => {
  const ctx = { world: { size: 200, base: () => 0 }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  const pts = [{ x: 0, z: 3.5 }, { x: 3, z: 3.5 }, { x: 3, z: 5.7 }, { x: 0, z: 5.7 }];
  Scene3D.prototype.buildStreetBits.call(ctx, { streets: [{ pts, h: 0.14, hs: [0.02, 0.02, 0.14, 0.14], kind: 'ramp' }, { pts: pts.map((p) => ({ x: p.x, z: Math.min(p.z, 4.1) })), h: 0.028, hs: [0.028, 0.028, 0.06, 0.06], kind: 'tactile' }] });
  const [m] = ctx.L.kids, p = m.geometry.attributes.position, c = m.geometry.attributes.color;
  let ramp = 0, pad = 0;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < -0.1) continue;                    // skirt bottoms
    const yel = c.getX(i) > 0.8 && c.getZ(i) < 0.3;
    if (yel) { pad++; continue; }
    if (c.getX(i) < 0.7) continue;                     // darker side faces
    ramp++;
    const want = p.getZ(i) < 4 ? 0.02 : 0.14;
    assert.ok(Math.abs(p.getY(i) - want) < 1e-6, `ramp top at z ${p.getZ(i)}: ${p.getY(i)}`);
  }
  assert.equal(pad, 6, 'pad: the top only, no sides'); assert.ok(ramp >= 6);
});

test('sidewalks do not shade themselves: every face is there once and looks out, whichever way round it was given', () => {
  const pts = [{ x: 0, z: 0 }, { x: 6, z: 0 }, { x: 6, z: 2 }, { x: 0, z: 2 }];
  for (const ring of [pts, [...pts].reverse()]) {
    const ctx = { world: { size: 200, base: () => 0 }, L: { kids: [], add(...o) { this.kids.push(...o); } } }; Scene3D.prototype.buildStreetBits.call(ctx, { streets: [{ pts: ring, h: 0.15, kind: 'sidewalk' }, { pts: ring, h: 0.5, kind: 'ledge' }] });
    const [m, ledge] = ctx.L.kids, p = m.geometry.attributes.position, n = m.geometry.attributes.normal; assert.equal(ctx.L.kids.length, 2); assert.equal(m.material.side, 0, 'drawn from outside only: its shadow is then cast by the far faces, not by the ones the sun falls on'); assert.ok(ledge.castShadow && ledge.receiveShadow && m.receiveShadow && !m.castShadow, 'a ledge throws a shadow, a sidewalk a hand high does not');
    let top = 0; for (let i = 0; i < p.count; i += 3) { const mid = (k) => (p[k](i) + p[k](i + 1) + p[k](i + 2)) / 3; if (n.getY(i) > 0.9) { top++; assert.ok(Math.abs(p.getY(i) - 0.15) < 1e-6); } else assert.ok(n.getX(i) * (mid('getX') - 3) + n.getZ(i) * (mid('getZ') - 1) > 0, 'a side looks away from the middle'); assert.ok(n.getY(i) > -0.1); }
    assert.equal(top, 2, 'the top once'); assert.equal(p.count / 3, 10);
  }
});

test('traffic lights cycle green 13 s, yellow 3 s, red; crossing roads are never green together; the lit lens moves', () => {
  const a = { jx: 40, jz: -12, axis: 0 }, b = { jx: 40, jz: -12, axis: 1 };
  const counts = { green: 0, yellow: 0, red: 0 };
  let prev = signalPhase(0, a), changes = [];
  for (let t = 0; t < SIGNAL_CYCLE * 1000; t += 100) {
    const pa = signalPhase(t, a), pb = signalPhase(t, b);
    counts[pa]++;
    assert.ok(!(pa !== 'red' && pb !== 'red'), `both roads moving at ${t} ms (${pa}/${pb})`);
    if (pa !== prev) changes.push(`${prev}>${pa}`);
    prev = pa;
  }
  assert.equal(counts.green, SIGNAL_GREEN * 10);
  assert.equal(counts.yellow, SIGNAL_YELLOW * 10);
  assert.equal(counts.red, (SIGNAL_CYCLE - SIGNAL_GREEN - SIGNAL_YELLOW) * 10);
  for (const c of changes) assert.ok(['green>yellow', 'yellow>red', 'red>green'].includes(c), c);
  // same clock, same lights for everyone; other junctions run on their own offsets
  assert.equal(signalPhase(1234567, a), signalPhase(1234567, { ...a }));
  const offs = new Set();
  for (let k = 0; k < 20; k++) { const s = { jx: k * 97, jz: k * 31, axis: 0 }; let t = 0; while (signalPhase(t, s) !== 'green' || signalPhase(t - 100, s) === 'green') t += 100; offs.add(t); }
  assert.ok(offs.size > 5, 'junctions not all in lockstep');

  // the mesh: lens position and colour follow the phase, rewritten only when it changes
  const R = cross('secondary', 'tertiary'), traffic = trafficControl(R, junctions(R), 'na');
  const ctx = { world: { size: 200, base: () => 0, height: () => 0 }, settings: { quality: 'high' }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  Scene3D.prototype.buildTraffic.call(ctx, { traffic });
  const lens = ctx.signalLens, s0 = traffic.signals[0];
  let tg = 0; while (signalPhase(tg, s0) !== 'green') tg += 100;
  let tr = 0; while (signalPhase(tr, s0) !== 'red') tr += 100;
  const yAt = (t) => { ctx.signalTick(t); return [lens.instanceMatrix.array[13], lens.instanceColor.array.slice(0, 3)]; };
  const [yg, cg] = yAt(tg), [yr, cr] = yAt(tr);
  assert.ok(Math.abs(yr - yg - 0.64) < 1e-5, 'red lens 64 cm above green');
  assert.ok(cg[1] > cg[0] && cr[0] > cr[1], 'green then red');
  assert.equal(ctx.signalTick(tr), false, 'no change, no rewrite');
});

test('corner furniture: a hydrant at the curb past a crossing (North America), trash cans at main-road corners', () => {
  const R = cross('tertiary', 'residential'), js = junctions(R);
  const f = cornerFurniture(R, js, { region: 'na' });
  assert.equal(f.hydrants.length, 1); assert.equal(f.bins.length, 1);
  const [h] = f.hydrants, [b] = f.bins;
  // the hydrant stands 45 cm in from the curb face, just past the crossing on its arm
  const onX = Math.abs(h.z) < Math.abs(h.x);
  const hw = onX ? 4.5 : 3.5, along = onX ? Math.abs(h.x) : Math.abs(h.z), across = onX ? Math.abs(h.z) : Math.abs(h.x);
  assert.ok(Math.abs(across - (hw + 0.45)) < 1e-6, `hydrant ${across} m from the centreline`);
  const arm = js[0].arms.find((a) => (onX ? Math.abs(a.dx) > 0.9 && Math.sign(a.dx) === Math.sign(h.x) : Math.abs(a.dz) > 0.9 && Math.sign(a.dz) === Math.sign(h.z)));
  assert.ok(Math.abs(along - (crossingAt(R, js[0], arm) + CROSSWALK_W / 2 + 2)) < 1e-6);
  const bOnX = Math.abs(b.z) < Math.abs(b.x), bhw = bOnX ? 4.5 : 3.5;
  assert.ok(Math.abs((bOnX ? Math.abs(b.z) : Math.abs(b.x)) - (bhw + SIDEWALK_W - 0.45)) < 1e-6, 'bin at the back of the sidewalk');
  assert.equal(cornerFurniture(R, js, { region: 'world' }).hydrants.length, 0, 'hydrant look is North American');
  const quiet = cross('residential', 'residential');
  const q = cornerFurniture(quiet, junctions(quiet), { region: 'na' });
  assert.equal(q.hydrants.length, 1); assert.equal(q.bins.length, 0);
  assert.equal(cornerFurniture(R, js, { ok: () => false }).hydrants.length, 0);
  // never on a driveway
  const cuts = R.map(() => [[-1e9, 1e9, 1], [-1e9, 1e9, -1]]);
  assert.equal(cornerFurniture(R, js, { cuts }).hydrants.length, 0);
  // meshes: one instance each, hydrant 0.8 m tall
  const ctx = { world: { size: 200, base: () => 0, height: () => 0 }, settings: { quality: 'high' }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  Scene3D.prototype.buildFurniture.call(ctx, { furniture: f });
  assert.deepEqual(ctx.L.kids.map((m) => m.count), [1, 1]);
  const g = hydrantGeometry(); g.computeBoundingBox();
  assert.ok(Math.abs(g.boundingBox.max.y - 0.82) < 0.01 && g.boundingBox.min.y >= 0.13);
});

test('a parked car stands on the street it is parked on: all four wheels down on a hill, across a slope, on the level', () => {
  const plane = (gx, gz) => (x, z) => 3 + gx * x + gz * z;
  for (const [gx, gz] of [[0, 0], [0.29, 0], [0, -0.2], [0.12, 0.08]]) for (const a of [0, 0.7, 2.1, -1.4]) {
    const c = { x: 12, z: -7, dx: Math.sin(a), dz: Math.cos(a), len: 4.6, wid: 1.82, h: 1.45 }, h = plane(gx, gz), S = carStand(c, h), [ax, ay, az] = S.ahead, [ux, uy, uz] = S.up;
    assert.ok(Math.abs(ax * ux + ay * uy + az * uz) < 1e-9 && Math.abs(Math.hypot(ax, ay, az) - 1) < 1e-9 && Math.abs(Math.hypot(ux, uy, uz) - 1) < 1e-9 && uy > 0.9); assert.ok(Math.abs(Math.atan2(ax, az) - a) < 1e-9, 'it points where it did');
    const rx = uy * az - uz * ay, ry = uz * ax - ux * az, rz = ux * ay - uy * ax; for (const s of [-1.3, 1.3]) for (const t of [-0.8, 0.8]) { const x = c.x + ax * s + rx * t, y = S.y + ay * s + ry * t, z = c.z + az * s + rz * t; assert.ok(Math.abs(y - h(x, z)) < 1e-6, `a wheel ${y - h(x, z)} off the ground`); }
  }
  // and that is how the game draws it
  const c = { x: 4, z: 5, dx: 1, dz: 0, wid: 1.8, h: 1.5, len: 4.6, colour: '#fff' }, ctx = { world: { size: 200, height: (x) => 0.25 * x }, settings: { quality: 'low' }, carKit: Scene3D.prototype.carKit, L: { kids: [], add(...o) { this.kids.push(...o); } } }; Scene3D.prototype.buildCars.call(ctx, { cars: [c] });
  const M = ctx.L.kids[0].instanceMatrix.array; assert.ok(Math.abs(M[13] - 1.06) < 1e-6, "on the street as it is drawn, 6 cm over the land"); assert.ok(Math.abs(M[9] / M[8] - 0.25) < 1e-6, 'nose up the hill'); assert.ok(Math.abs(Math.hypot(M[8], M[9], M[10]) - 4.6) < 1e-5 && Math.abs(Math.hypot(M[0], M[1], M[2]) - 1.8) < 1e-5);
});

test('where streets of two halves cross, the crosswalks go round the crossing and none lies in its middle; nobody parks along the strip', () => {
  // halves 8 m wide, 3 m of strip between them, both ways
  const T = { highway: 'secondary', oneway: 'yes' }, o = 5.5, hw = 4, L = 90;
  const R = [road(1, T, hw, [[-L, -o], [L, -o]]), road(2, T, hw, [[L, o], [-L, o]]), road(3, T, hw, [[-o, L], [-o, -L]]), road(4, T, hw, [[o, -L], [o, L]])];
  const js = junctions(R); assert.equal(js.length, 4);
  const { walks } = crosswalks(R, js, 'world'); assert.equal(walks.length, 8, 'two halves on each of four sides');
  for (const w of walks) assert.ok(Math.max(Math.abs(w.x), Math.abs(w.z)) > o + hw, `in the middle: ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`);
  const cars = parkedCars(R, js, { hash: () => 0 }); assert.ok(cars.length > 20);
  for (const c of cars) assert.ok(Math.min(Math.abs(c.x), Math.abs(c.z)) > o, `parked at the strip: ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`);
  // a one-way street alone has cars on both sides
  const one = parkedCars([R[0]], [], { hash: () => 0 }); assert.ok(one.some((c) => c.z > -o) && one.some((c) => c.z < -o));
});

test('where a street jogs into a crossing its paint stops before the jog; a real bend and a street that runs straight keep theirs', () => {
  const P = (l) => l.map(([x, z]) => ({ x, z })), clear = (x) => x < 6, jog = P([[0, 1.6], [6, 1.6], [7.5, 0.6], [8.5, 0], [11, 0], [13.5, 0], [16, 0]]), t = tidyEnds(jog, clear);
  assert.equal(t(3, 1.6), true, 'in the crossing'); for (const [x, z] of [[6.75, 1.1], [8, 0.3]]) assert.equal(t(x, z), true, `the hook at ${x}`); for (const x of [8.6, 9.7, 12, 15]) assert.equal(t(x, 0), false, `the street at ${x}`);
  // from the other end, the same
  const back = tidyEnds([...jog].reverse(), clear); for (const [x, z] of [[6.75, 1.1], [8, 0.3], [9.7, 0], [15, 0]]) assert.equal(back(x, z), t(x, z));
  assert.equal(tidyEnds(P([[0, 0], [5, 0], [7.5, 0], [10, 0]]), clear), clear, 'straight'); assert.equal(tidyEnds(P([[0, 0], [6, 0], [8.5, 0], [11, 0], [12, 2.3], [13, 4.6]]), clear), clear, 'a bend further on'); assert.equal(tidyEnds(P([[0, 0], [6, 0], [8, 0.2], [10, 0.6]]), clear), clear, 'hardly a bend');
});

test('crosswalks never lie on each other: between two junctions close together there is one', async () => {
  const { onEachOther, sameWalk } = await import('../src/streetscape.js');
  // two side streets 13 m apart: the two crosswalks over the main street between them would lie on each other
  const st = (x0, z0, x1, z1, hw, highway) => ({ pts: [0, 0.5, 1].map((t) => ({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t })), hw, tags: { highway } });
  const R = [{ pts: [-60, 0, 13, 70].map((x) => ({ x, z: 0 })), hw: 5, tags: { highway: 'primary' } }, st(0, 0, 0, 60, 3.5, 'residential'), st(13, 0, 13, 60, 3.5, 'residential')];
  const { walks, stops } = crosswalks(R, junctions(R), 'na');
  assert.equal(walks.filter((w) => w.hw === 5).length, 3, 'over the main street: before, after, and one between'); assert.equal(walks.filter((w) => w.hw === 3.5).length, 2, 'the side streets keep theirs');
  for (const [i, a] of walks.entries()) for (const b of walks.slice(i + 1)) assert.ok(!onEachOther(a, b), `${JSON.stringify(a)} on ${JSON.stringify(b)}`);
  for (const s of stops) for (const w of walks) assert.ok(!onEachOther(w, { ...s }, 0.3), 'no stop line across a crosswalk');
  for (const [i, a] of walks.entries()) for (const b of walks.slice(i + 1)) assert.ok(!sameWalk(a, b), 'one behind the other');
  const v = (x, z, dx = 1, dz = 0) => ({ x, z, dx, dz, hw: 4 }); assert.ok(sameWalk(v(0, 0), v(6, 1, -0.95, 0.31))); assert.ok(!sameWalk(v(0, 0), v(12, 0))); assert.ok(!sameWalk(v(0, 0), v(0, 9)), 'the two halves of a wide street each have one');
  // the measure itself: side by side is not on each other, crossed is
  const w = (x, z, dx, dz) => ({ x, z, dx, dz, hw: 4 }); assert.ok(!onEachOther(w(0, 0, 1, 0), w(3.1, 0, 1, 0))); assert.ok(onEachOther(w(0, 0, 1, 0), w(2.5, 0, 1, 0))); assert.ok(onEachOther(w(0, 0, 1, 0), w(1, 3, 0, 1)));
});

test('parked cars never stand in each other, nor in a house: in fourteen of the parks', async () => {
  const { carsMeet, standing } = await import('../src/streetscape.js'), { readFileSync } = await import('node:fs'), { assembleLevel } = await import('../src/place.js'), { unpackPlace } = await import('../src/baked.js'), { parkPlace } = await import('../src/geodata.js'), { pointInPoly } = await import('../src/geo.js');
  const car = (x, z, a = 0) => ({ x, z, dx: Math.cos(a), dz: Math.sin(a), len: 4.6, wid: 1.8 }); assert.ok(carsMeet(car(0, 0), car(4.5, 0))); assert.ok(!carsMeet(car(0, 0), car(4.7, 0))); assert.ok(!carsMeet(car(0, 0), car(0, 1.9))); assert.ok(carsMeet(car(0, 0), car(0, 1.9, 0.5))); const T = standing([car(11.9, 0)]); assert.ok(T(car(14, 0.5)) && !T(car(20, 0)));
  let n = 0; for (const id of ['malmo', 'blackpearl', 'lincoln', 'denver', 'fdr', 'stvanice', 'venice', 'roosevelt', 'riverslide', 'canggu', 'addis', 'madureira', '7hills', 'miyashita']) {
    const D = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), P = parkPlace(D.park, D.lat, D.lon), L = assembleLevel({ id: 'x', name: id, lat: P.center.lat, lon: P.center.lon, ring: P.ring, parkTags: {}, around: D.around, terrain: null, lidar: null, radius: 400 }), C = L.cars; n += C.length;
    for (let i = 0; i < C.length; i++) { for (let j = 0; j < i; j++) assert.ok(!carsMeet(C[i], C[j]), `${id}: two cars in one place at ${C[i].x.toFixed(0)}, ${C[i].z.toFixed(0)}`); for (const b of L.buildings) if (Math.hypot(b.pts[0].x - C[i].x, b.pts[0].z - C[i].z) < 90) for (const p of carFootprint(C[i])) assert.ok(!pointInPoly(p.x, p.z, b.pts), `${id}: a car in a house`); }
  } assert.ok(n > 3500, `${n} cars, still as many as before`);
});
