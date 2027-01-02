// Sidewalks along real roads (src/streets.js) and the trees read from the photo around them (place.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fitWidth, LANE_FIT, buildStreets, roadHalfWidth, sidewalkSides, SIDEWALK_W, CURB_H, RAMP_LIP, SLOPE, FLARE } from '../src/streets.js';
import { makeFrame } from '../src/geo.js';
import { World, featureHeight } from '../src/world.js';
import '../src/tracings.js';
import { canopyTrees, atCurb } from '../src/place.js';
import { CURB_OFF } from '../src/treeroom.js';

const frame = makeFrame(40, -105, 0);
const way = (id, tags, pts) => ({ type: 'way', id, tags, geometry: pts.map(([x, z]) => frame.toGeo(x, z)) });
const heightAt = (st, x, z) => { for (const f of st.features) { const h = featureHeight(f, x, z); if (h !== null) return h; } return 0; };

test('sidewalk tags: untagged and both get two, left/right one, no gets none', () => {
  assert.deepEqual(sidewalkSides({}), { left: true, right: true });
  assert.deepEqual(sidewalkSides({ sidewalk: 'both' }), { left: true, right: true });
  assert.deepEqual(sidewalkSides({ sidewalk: 'separate' }), { left: true, right: true });
  assert.deepEqual(sidewalkSides({ sidewalk: 'no' }), { left: false, right: false });
  assert.deepEqual(sidewalkSides({ sidewalk: 'left' }), { left: true, right: false });
  assert.deepEqual(sidewalkSides({ sidewalk: 'right' }), { left: false, right: true });
  assert.deepEqual(sidewalkSides({ 'sidewalk:both': 'no' }), { left: false, right: false });
  assert.deepEqual(sidewalkSides({ 'sidewalk:right': 'no' }), { left: true, right: false });
});

test('an untagged street gets curb-height sidewalks 2.2 m deep on both sides; the road stays clear', () => {
  const st = buildStreets({ around: [way(1, { highway: 'residential' }, [[-150, 0], [150, 0]])], frame, radius: 200 });
  const hw = roadHalfWidth({ highway: 'residential' });
  assert.ok(st.count.sidewalk >= 2);
  for (const side of [-1, 1]) {
    for (const d of [0.2, 1.1, SIDEWALK_W - 0.2]) assert.equal(heightAt(st, 20, side * (hw + d)), CURB_H, `side ${side} at ${d} m`);
    assert.equal(heightAt(st, 20, side * (hw + SIDEWALK_W + 0.3)), 0, 'behind the sidewalk is ground');
  }
  assert.equal(heightAt(st, 20, 0), 0, 'the road itself is flat');
  assert.equal(heightAt(st, 20, hw - 0.2), 0);
  // the grind edge sits on the curb face
  for (const r of st.rails) for (const p of r.pts) assert.ok(Math.abs(Math.abs(p[2]) - (hw + 0.05)) < 1e-6);
  assert.equal(st.roads.length, 1);
});

test('sidewalk=no leaves bare curbs; sidewalk=right puts it on the right of travel only', () => {
  const hw = roadHalfWidth({ highway: 'residential' });
  const bare = buildStreets({ around: [way(1, { highway: 'residential', sidewalk: 'no' }, [[-150, 0], [150, 0]])], frame, radius: 200 });
  assert.equal(bare.count.sidewalk, 0);
  assert.equal(heightAt(bare, 20, hw + 0.15), CURB_H);
  assert.equal(heightAt(bare, 20, hw + 1), 0);
  // travelling east (+x); with x east and z south, the right-hand side is +z (south)
  const one = buildStreets({ around: [way(1, { highway: 'residential', sidewalk: 'right' }, [[-150, 0], [150, 0]])], frame, radius: 200 });
  assert.equal(heightAt(one, 20, hw + 1), CURB_H, 'south (right) side');
  assert.equal(heightAt(one, 20, -(hw + 1)), 0, 'north (left) side');
});

test('sidewalks stop short of a crossing road and of the park', () => {
  const around = [way(1, { highway: 'residential' }, [[-150, 0], [150, 0]]), way(2, { highway: 'residential' }, [[0, -150], [0, 150]])];
  const inPark = (x, z) => x > 60 && x < 100 && z > 0 && z < 40;
  const st = buildStreets({ around, frame, radius: 200, inPark });
  const hw = roadHalfWidth({ highway: 'residential' });
  for (let x = -hw + 0.3; x < hw; x += 0.5) assert.equal(heightAt(st, x, hw + 1), 0, `no sidewalk across the side road at x=${x}`);
  for (let x = 62; x < 98; x += 2) assert.ok(!st.solids.some((s) => s.kind === 'sidewalk' && s.pts.some((p) => inPark(p.x, p.z))), 'no sidewalk in the park');
});

test('trees from the photo stay off the road, the park and buildings; on a sidewalk they stand in a row behind the curb', () => {
  // the whole photo is canopy green: only the blocking decides where trees go
  const W = 512, H = 512, data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { const k = 1 + 0.35 * Math.sin((i % W) * 0.9) * Math.sin(Math.floor(i / W) * 0.7); data.set([50 * k, 76 * k, 42 * k, 255], i * 4); }      // (crowns are light and dark: canopy.js)
  const R = 120, uv = (x, z) => [(x + 128) / 256, 1 - (z + 128) / 256];
  const imagery = { canvas: { width: W, height: H }, uv, mpp: 0.5 };
  const st = buildStreets({ around: [way(1, { highway: 'residential' }, [[-150, 0], [150, 0]])], frame, radius: R });
  const poly = [{ x: -20, z: 20 }, { x: 20, z: 20 }, { x: 20, z: 50 }, { x: -20, z: 50 }];
  const bld = [{ pts: [{ x: 40, z: -40 }, { x: 70, z: -40 }, { x: 70, z: -20 }, { x: 40, z: -20 }], h: 10 }];
  const lvl = { roads: st.roads, trees: [{ x: -60, z: -60 }], poly, buildings: bld, world: new World([], { size: R, extra: st.features, round: true }), spot: { id: 't' } };
  const trees = canopyTrees(lvl, imagery, R, data);
  assert.ok(trees.length > 40, `trees ${trees.length}`);
  const hw = roadHalfWidth({ highway: 'residential' });
  const pip = (x, z, p) => { let ins = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) ins = !ins; } return ins; };
  for (const t of trees) {
    const off = Math.abs(t.z) - hw; assert.ok(off > 0.4, `tree on the road at ${t.x},${t.z}`); assert.ok(off > SIDEWALK_W || Math.abs(off - CURB_OFF) < 0.02, `in the way on the sidewalk, ${off} m from the curb`);
    assert.ok(!pip(t.x, t.z, poly), 'tree in the park');
    assert.ok(!pip(t.x, t.z, bld[0].pts), 'tree in a building');
    assert.ok(Math.hypot(t.x + 60, t.z + 60) > 3, 'tree on top of a mapped tree');
    assert.ok(Math.hypot(t.x, t.z) < R - 3, 'tree past the edge');
  }
  assert.ok(trees.every((t) => !!t.row === (Math.abs(t.z) < hw + SIDEWALK_W + 2))); const row = trees.filter((t) => t.z > 0 && t.z < hw + SIDEWALK_W).map((t) => t.x).sort((a, b) => a - b); assert.ok(row.length > 12, `${row.length} street trees on a side`); assert.ok(row.every((x, i) => !i || x - row[i - 1] > 4.4), 'with room between them');
});

test('curb ramps: every junction corner gets one where the crossing meets the sidewalk, street level at the curb', async () => {
  const { RAMP_LIP } = await import('../src/streets.js');
  const { junctions, crossingAt } = await import('../src/streetscape.js');
  const around = [
    way(1, { highway: 'tertiary' }, [[-150, 0], [0, 0]]), way(2, { highway: 'tertiary' }, [[0, 0], [150, 0]]),
    way(3, { highway: 'residential' }, [[0, -150], [0, 0]]), way(4, { highway: 'residential' }, [[0, 0], [0, 150]]),
  ];
  const st = buildStreets({ around, frame, radius: 200 });
  const ramps = st.solids.filter((s) => s.kind === 'ramp');
  assert.equal(st.count.ramp, 8, 'four arms, both sides');
  assert.equal(ramps.length, 8);
  assert.equal(st.solids.filter((s) => s.kind === 'tactile').length, 8, 'a warning pad on each');
  const js = junctions(st.roads);
  for (const r of ramps) {
    const cx = r.pts.reduce((s, p) => s + p.x, 0) / 4, cz = r.pts.reduce((s, p) => s + p.z, 0) / 4;
    // which arm: along x (tertiary, crossing the residential) or along z
    const alongX = Math.abs(cz) < Math.abs(cx);
    const hw = alongX ? roadHalfWidth({ highway: 'tertiary' }) : roadHalfWidth({ highway: 'residential' });
    const arm = js[0].arms.find((a) => (alongX ? Math.sign(a.dx) === Math.sign(cx) && Math.abs(a.dx) > 0.9 : Math.sign(a.dz) === Math.sign(cz) && Math.abs(a.dz) > 0.9));
    const d = crossingAt(st.roads, js[0], arm);
    const along = alongX ? Math.abs(cx) : Math.abs(cz), across = alongX ? cz : cx;
    assert.ok(Math.abs(along - d) <= 1.6, `ramp centre ${along} m out, crossing at ${d}`);
    assert.ok(Math.abs(Math.abs(across) - (hw + SIDEWALK_W / 2)) < 1e-6, 'fills the sidewalk');
    // slope: street level at the curb face, sidewalk height at the back, half way in the middle
    const at = (off) => { const s = Math.sign(across); return alongX ? heightAt(st, cx, s * off) : heightAt(st, s * off, cz); };
    assert.ok(Math.abs(at(hw + 0.01) - RAMP_LIP) < 0.005, `lip ${at(hw + 0.01)}`);
    assert.ok(Math.abs(at(hw + SIDEWALK_W - 0.01) - CURB_H) < 0.005);
    assert.ok(Math.abs(at(hw + SIDEWALK_W / 2) - (RAMP_LIP + CURB_H) / 2) < 0.005);
  }
  // a quiet street with no junction has no ramps
  assert.equal(buildStreets({ around: [way(1, { highway: 'residential' }, [[-150, 0], [150, 0]])], frame, radius: 200 }).count.ramp, 0);
});

test('driveways: a house beside a street gets a sloped apron in front of it, cars never park across it', async () => {
  const { RAMP_LIP, DRIVEWAY_W } = await import('../src/streets.js');
  const { parkedCars } = await import('../src/streetscape.js');
  const house = (id, x0, z0, x1, z1, tags = {}) => way(id, { building: 'house', ...tags }, [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]]);
  const around = [
    way(1, { highway: 'residential' }, [[-150, 0], [150, 0]]),
    house(10, -42, 10, -30, 22),                      // south side (right of travel east), front wall 10 m from the centre
    house(11, 20, -24, 34, -12),                      // north side
    house(12, 60, 40, 72, 52),                        // set far back: no driveway to this street
    house(13, 90, 9, 130, 40, { building: 'apartments' }),   // not a house
    house(14, -100, 9, -70, 30),                      // too big for a house (630 m2)
  ];
  const st = buildStreets({ around, frame, radius: 200 });
  const hw = roadHalfWidth({ highway: 'residential' });
  assert.equal(st.count.driveway, 2);
  const dws = st.solids.filter((s) => s.kind === 'driveway');
  const centre = (s) => ({ x: s.pts.reduce((a, p) => a + p.x, 0) / 4, z: s.pts.reduce((a, p) => a + p.z, 0) / 4 });
  const cs = dws.map(centre).sort((a, b) => a.x - b.x);
  assert.ok(Math.abs(cs[0].x - -36) < 3 && cs[0].z > 0, `south driveway at ${cs[0].x},${cs[0].z}`);
  assert.ok(Math.abs(cs[1].x - 27) < 3 && cs[1].z < 0, `north driveway at ${cs[1].x},${cs[1].z}`);
  for (const c of cs) {
    const s = Math.sign(c.z);
    assert.ok(Math.abs(heightAt(st, c.x, s * (hw + 0.01)) - RAMP_LIP) < 0.005, 'street level at the curb');
    assert.ok(Math.abs(heightAt(st, c.x, s * (hw + SIDEWALK_W - 0.01)) - CURB_H) < 0.005, 'sidewalk height at the back');
  }
  assert.equal(st.solids.filter((s) => s.kind === 'tactile').length, 0, 'driveways have no warning pads');
  // cuts are recorded per side, DRIVEWAY_W wide, and parked cars keep clear of them
  const cuts = st.cuts[0];
  assert.equal(cuts.length, 2);
  for (const q of cuts) assert.ok(Math.abs(q[1] - q[0] - DRIVEWAY_W) < 1e-9);
  const road = { ...st.roads[0] };
  const cars = parkedCars([road], [], { cuts: st.cuts });
  for (const c of cars) {
    const sAt = c.x + 150, side = Math.sign(c.z);
    for (const [c0, c1, sd] of cuts) if (sd === side) assert.ok(sAt - c.len / 2 >= c1 || sAt + c.len / 2 <= c0, `car at ${sAt} across driveway ${c0}-${c1}`);
  }
  assert.ok(cars.length < parkedCars([road], []).length || cars.length > 0);
  // as in a real level, where building footprints count as indoors (the house centre is inside its house)
  const boxes = [[-42, 10, -30, 22], [20, -24, 34, -12], [60, 40, 72, 52], [90, 9, 130, 40], [-100, 9, -70, 30]];
  const indoors = (x, z) => boxes.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
  assert.equal(buildStreets({ around, frame, radius: 200, indoors }).count.driveway, 2);
});

test('curb ramps and driveways are solid to ride but invisible to the ground mesh (it neither follows nor refines under them)', () => {
  const around = [
    way(1, { highway: 'tertiary' }, [[-150, 0], [0, 0]]), way(2, { highway: 'tertiary' }, [[0, 0], [150, 0]]),
    way(3, { highway: 'residential' }, [[0, -150], [0, 0]]), way(4, { highway: 'residential' }, [[0, 0], [0, 150]]),
  ];
  const st = buildStreets({ around, frame, radius: 200 });
  const ramps = st.features.filter((f) => f.type === 'turned');
  assert.equal(ramps.length, 8 + st.solids.filter((q) => q.kind === 'slope').length);      // (and where a sidewalk ends at the rim of the world it slopes down)
  assert.ok(ramps.every((f) => f.street));
  const w = new World([], { extra: st.features, size: 200, round: true });
  const r = st.solids.find((s) => s.kind === 'ramp');
  const c = { x: r.pts.reduce((a, p) => a + p.x, 0) / 4, z: r.pts.reduce((a, p) => a + p.z, 0) / 4 };
  assert.ok(w.height(c.x, c.z) > 0.05, 'you ride on the ramp');
  assert.equal(w.height(c.x, c.z, true), 0, 'the ground mesh stays on the ground');
});

test('a curb ramp has flared sides where the sidewalk goes on: drawn and rolled over alike, no step', () => {
  const around = [
    way(1, { highway: 'tertiary' }, [[-150, 0], [0, 0]]), way(2, { highway: 'tertiary' }, [[0, 0], [150, 0]]),
    way(3, { highway: 'residential' }, [[0, -150], [0, 0]]), way(4, { highway: 'residential' }, [[0, 0], [0, 150]]),
  ];
  const st = buildStreets({ around, frame, radius: 200 }), w = new World([], { extra: st.features, size: 200, round: true });
  const flares = st.solids.filter((s) => s.kind === 'flare'), ramps = st.solids.filter((s) => s.kind === 'ramp' || s.kind === 'driveway');
  assert.ok(flares.length >= 4 && flares.length <= ramps.length * 2, `${flares.length} flares, ${ramps.length} ramps`);
  for (const { pts: [back, front, foot], hs } of flares) {
    assert.deepEqual(hs, [CURB_H, CURB_H, RAMP_LIP]); assert.ok(Math.abs(Math.hypot(foot.x - front.x, foot.z - front.z) - FLARE) < 1e-6);
    // the board stands on what is drawn, all over it
    for (const [a, b, c] of [[0.3, 0.3, 0.4], [0.1, 0.6, 0.3], [0.05, 0.15, 0.8], [0.6, 0.2, 0.2]]) {
      const x = back.x * a + front.x * b + foot.x * c, z = back.z * a + front.z * b + foot.z * c;
      assert.ok(Math.abs(w.height(x, z) - (CURB_H * (a + b) + RAMP_LIP * c)) < 1e-3, `${w.height(x, z)}`);
    }
    // and rolls onto it from the sidewalk without a drop
    const ux = (foot.x - front.x) / FLARE, uz = (foot.z - front.z) / FLARE, mx = (front.x * 3 + back.x) / 4, mz = (front.z * 3 + back.z) / 4;
    const y0 = w.height(mx - ux * 0.02, mz - uz * 0.02), y1 = w.height(mx + ux * 0.02, mz + uz * 0.02); assert.ok(Math.abs(y0 - y1) < 0.01, `${y0} ${y1}`);
  }
});

test('a sidewalk that ends without a crossing slopes down to the street, both to ride and to see; none where it goes on', () => {
  // a side street without sidewalks of its own meets a street that has them, and a house of the park's stands on one
  const around = [way(1, { highway: 'residential' }, [[-150, 0], [0, 0], [150, 0]]), way(2, { highway: 'service' }, [[0, 0], [0, 150]])];
  const st = buildStreets({ around, frame, radius: 200 }), w = new World([], { extra: st.features, size: 200, round: true }), slopes = st.solids.filter((s) => s.kind === 'slope'), slabs = st.solids.filter((s) => s.kind === 'sidewalk'); assert.ok(slopes.length >= 2, `${slopes.length}`);
  for (const { pts, hs } of slopes) {
    assert.ok(hs[0] === hs[3] && hs[1] === hs[2] && Math.min(...hs) === RAMP_LIP && Math.max(...hs) === CURB_H, JSON.stringify(hs)); const long = Math.hypot(pts[1].x - pts[0].x, pts[1].z - pts[0].z); assert.ok(long <= SLOPE + 1e-6 && long >= 0.6 - 1e-6);
    for (const u of [0.05, 0.3, 0.7, 0.95]) for (const v of [0.1, 0.5, 0.9]) { const at = (k) => (pts[0][k] * (1 - u) + pts[1][k] * u) * (1 - v) + (pts[3][k] * (1 - u) + pts[2][k] * u) * v, y = hs[0] * (1 - u) + hs[1] * u; assert.ok(Math.abs(w.height(at('x'), at('z')) - y) < 1e-3, `${w.height(at('x'), at('z'))} where ${y} is drawn`); }
    // its high end is a slab's end
    const [p, q] = hs[0] > hs[1] ? [pts[0], pts[3]] : [pts[1], pts[2]], m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }; assert.ok(slabs.some((s) => s.pts.some((_, i) => { const a = s.pts[i], b = s.pts[(i + 1) % 4]; return Math.hypot((a.x + b.x) / 2 - m.x, (a.z + b.z) / 2 - m.z) < 1e-6; })), 'a slope that leads nowhere');
  }
});

test('an old lane is as wide as its houses leave it, with room for a curb; a main street, an open one and an arch keep their width', () => {
  const pts = [{ x: -60, z: 0 }, { x: 60, z: 0 }], fit = (f, main) => fitWidth(pts, 3.5, f, main);
  assert.equal(fit(() => false), 3.5); assert.equal(fit((x, z) => Math.abs(z) > 4), 3.5);
  assert.ok(Math.abs(fit((x, z) => Math.abs(z) > 2.6) - (2.6 - LANE_FIT.CURB)) < 0.15); assert.ok(Math.abs(fit((x, z) => z > 2.6 || z < -9) - (2.6 - LANE_FIT.CURB)) < 0.15, 'one side is enough');
  assert.equal(fit((x, z) => Math.abs(z) > 1), LANE_FIT.LEAST); assert.ok(Math.abs(fit((x, z) => Math.abs(z) > 1, true) - 3.5 * LANE_FIT.MAIN) < 1e-9);
  assert.equal(fit((x, z) => x > 50 && x < 54 && z > 2), 3.5, 'one corner that sticks out'); assert.equal(fit((x) => x > 0 && x < 30), 3.5, 'a house over the street');
  // and it is built so: a curb along each side, clear of the houses
  const st = buildStreets({ around: [way(1, { highway: 'residential' }, [[-60, 0], [60, 0]])], frame, radius: 100, indoors: (x, z) => Math.abs(z) > 2.6 });
  assert.ok(st.roads[0].hw < 2.4 && st.count.curb >= 2); assert.equal(heightAt(st, 10, st.roads[0].hw + 0.15), CURB_H); assert.equal(heightAt(st, 10, 2.7), 0);
});

test('a tree the map puts on a sidewalk or right behind it counts as a street tree and stays where it is; one in a yard does not', () => {
  const roads = [{ pts: [{ x: -50, z: 0 }, { x: 50, z: 0 }], hw: 5 }], T = [{ x: 0, z: 6 }, { x: 9, z: -7.1, sp: 'pine' }, { x: 0, z: 9.4 }, { x: 20, z: 40 }], out = atCurb(T, roads);
  assert.deepEqual(out.map((t) => !!t.row), [true, true, false, false]); assert.deepEqual(out.map((t) => [t.x, t.z, t.sp]), T.map((t) => [t.x, t.z, t.sp])); assert.deepEqual(atCurb(T, undefined), T);
});

test('at the corner between two streets a ramp comes down to the pavement in its whole width: no step up out of the crossing, and rolled over as drawn', () => {
  const around = [
    way(1, { highway: 'tertiary' }, [[-150, 0], [0, 0]]), way(2, { highway: 'tertiary' }, [[0, 0], [150, 0]]),
    way(3, { highway: 'residential' }, [[0, -150], [0, 0]]), way(4, { highway: 'residential' }, [[0, 0], [0, 150]]),
  ];
  const st = buildStreets({ around, frame, radius: 200 }), w = new World([], { extra: st.features, size: 200, round: true }), drops = st.solids.filter((s) => s.kind === 'drop'), ramps = st.solids.filter((s) => s.kind === 'ramp');
  assert.ok(ramps.length >= 4 && drops.length >= 4, `${drops.length} of ${ramps.length}`);
  for (const { pts: [front, back, inner], hs } of drops) {
    assert.deepEqual(hs, [RAMP_LIP, RAMP_LIP, CURB_H]); const long = Math.hypot(inner.x - back.x, inner.z - back.z), ux = (inner.x - back.x) / long, uz = (inner.z - back.z) / long; assert.ok(long > 0.3 && long <= FLARE + 1e-6);
    for (const [a, b, c] of [[0.3, 0.3, 0.4], [0.1, 0.6, 0.3], [0.05, 0.15, 0.8], [0.6, 0.2, 0.2]]) { const x = front.x * a + back.x * b + inner.x * c, z = front.z * a + back.z * b + inner.z * c; assert.ok(Math.abs(w.height(x, z) - (RAMP_LIP * (a + b) + CURB_H * c)) < 1e-3, `${w.height(x, z)}`); }
    // from the corner onto it, at the front, in the middle and at the back
    for (const t of [0.05, 0.5, 0.95]) { const x = front.x * (1 - t) + back.x * t, z = front.z * (1 - t) + back.z * t; assert.ok(w.height(x + ux * 0.02, z + uz * 0.02) - w.height(x - ux * 0.02, z - uz * 0.02) < RAMP_LIP + 0.01, 'a step at the corner'); }
    // the ramp beside it is drawn up to its edge and no further, and goes on at the same height there
    const r = ramps.find((s) => s.pts.some((p) => Math.hypot(p.x - inner.x, p.z - inner.z) < 1e-9)); assert.ok(r, 'the ramp it belongs to'); assert.equal(r.hs[r.pts.findIndex((p) => Math.hypot(p.x - inner.x, p.z - inner.z) < 1e-9)], CURB_H); assert.ok(r.pts.some((p) => Math.hypot(p.x - front.x, p.z - front.z) < 1e-9));
  }
});
