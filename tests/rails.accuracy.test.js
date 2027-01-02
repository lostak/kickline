// Railways and tram tracks on real maps (src/rails.js + render.buildRails + place.js): which ways count,
// clipping to the park, the bed and rail sizes, level crossings flat on the road, the texture's
// sleepers, two draw calls, and the assembled level carrying them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { railKind, trackCount, railLines, railGeometry, crossingTest, trackOffsets, bedPixels, GAUGE, TRACK_GAP, BED_H, RAIL_H, RAIL_W, TRAM_LIFT, SLEEPER } from '../src/rails.js';
import { Scene3D } from '../src/render.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { makeFrame } from '../src/geo.js';

const way = (id, tags, pts) => ({ type: 'way', id, tags, pts: pts.map(([x, z]) => ({ x, z })) });
const local = (el) => el.pts;
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);
const flat = () => 0;
const tris = (pos) => { const out = []; for (let i = 0; i < pos.length; i += 9) out.push([[pos[i], pos[i + 1], pos[i + 2]], [pos[i + 3], pos[i + 4], pos[i + 5]], [pos[i + 6], pos[i + 7], pos[i + 8]]]); return out; };
const normalY = ([a, b, c]) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return u[2] * v[0] - u[0] * v[2]; };

test('which ways are tracks: rail, light rail, narrow gauge and tram; not tunnels, bridges or old lines', () => {
  assert.equal(railKind({ railway: 'rail' }), 'rail');
  assert.equal(railKind({ railway: 'light_rail' }), 'rail');
  assert.equal(railKind({ railway: 'narrow_gauge' }), 'rail');
  assert.equal(railKind({ railway: 'tram' }), 'tram');
  assert.equal(railKind({ railway: 'rail', tunnel: 'yes' }), null);
  assert.equal(railKind({ railway: 'rail', tunnel: 'no' }), 'rail');
  assert.equal(railKind({ railway: 'rail', bridge: 'yes' }), null, 'the bridge draws its deck');
  assert.equal(railKind({ railway: 'abandoned' }), null);
  assert.equal(railKind({ railway: 'subway' }), null);
  assert.equal(railKind({ highway: 'primary' }), null);
  assert.equal(trackCount({ tracks: '2' }), 2);
  assert.equal(trackCount({}), 1);
  assert.equal(trackCount({ tracks: 'many' }), 1);
  assert.equal(trackCount({ tracks: '12' }), 6, 'capped');
  assert.deepEqual(trackOffsets(1), [0]);
  assert.deepEqual(trackOffsets(2), [-TRACK_GAP / 2, TRACK_GAP / 2]);
});

test('a main line kilometres long keeps only its runs near the park, split where it leaves and comes back', () => {
  const pts = []; for (let x = -3000; x <= 3000; x += 100) pts.push([x, 0]);
  const [ln, ...rest] = railLines({ around: [way(1, { railway: 'rail', tracks: '2' }, pts)], local, radius: 300 });
  assert.equal(rest.length, 0);
  assert.equal(ln.tracks, 2);
  // every kept segment has an end within radius + 80; the run reaches just past it either side
  assert.ok(ln.pts.length >= 7 && ln.pts.length <= 11, `${ln.pts.length} points`);
  for (let i = 1; i < ln.pts.length; i++) assert.ok(Math.min(Math.abs(ln.pts[i - 1].x), Math.abs(ln.pts[i].x)) <= 380);
  // a loop out and back in: two runs
  const loop = [[-200, 0], [-200, 2000], [200, 2000], [200, 0]];
  assert.equal(railLines({ around: [way(2, { railway: 'tram' }, loop)], local, radius: 300 }).length, 2);
  // far away entirely / tunnels / a bridge: nothing
  assert.equal(railLines({ around: [way(3, { railway: 'rail' }, [[5000, 0], [6000, 0]]), way(4, { railway: 'rail', tunnel: 'yes' }, [[0, -50], [0, 50]]), way(5, { railway: 'rail', bridge: 'yes' }, [[0, -50], [0, 50]])], local, radius: 300 }).length, 0);
});

test('a straight single track on flat ground: bed width and height, rails at gauge, sleepers centred on the track', () => {
  const g = railGeometry({ kind: 'rail', tracks: 1, pts: [{ x: 0, z: -50 }, { x: 0, z: 50 }] }, flat);
  const xs = [], tops = [];
  for (let i = 0; i < g.bed.pos.length; i += 3) { xs.push(g.bed.pos[i]); if (g.bed.pos[i + 1] > 0.05) tops.push(g.bed.pos[i]); }
  const half = TRACK_GAP / 2 - 0.35;
  near(Math.max(...tops), half, 1e-9, 'bed top edge'); near(Math.min(...tops), -half, 1e-9, 'other edge');
  near(Math.max(...xs), half + 0.7, 1e-9, 'shoulder foot');
  const ys = new Set(); for (let i = 1; i < g.bed.pos.length; i += 3) ys.add(+g.bed.pos[i].toFixed(6));
  assert.deepEqual([...ys].sort(), [0.01, BED_H], 'shoulder foot and top only');
  // the texture's track centre (u = 0.5) sits on the track; v counts sleepers along
  for (let i = 0; i < g.bed.uv.length; i += 2) near(Math.abs(g.bed.uv[i] - 0.5), Math.abs(g.bed.pos[(i / 2) * 3]) / TRACK_GAP, 1e-9, 'u across');
  near(Math.max(...g.bed.uv.filter((_, i) => i % 2)), 100 / SLEEPER, 1e-6, 'v along');
  // steel: heads at the bed top + RAIL_H, centred on +-GAUGE/2, RAIL_W wide
  const heads = []; for (let i = 0; i < g.steel.pos.length; i += 3) if (g.steel.nrm[i + 1] === 1) heads.push([g.steel.pos[i], g.steel.pos[i + 1]]);
  for (const [, y] of heads) near(y, BED_H + RAIL_H, 1e-9, 'rail head');
  const hx = heads.map(([x]) => x);
  near(Math.max(...hx), GAUGE / 2 + RAIL_W / 2, 1e-9, 'outer edge of the right rail'); near(Math.min(...hx), -GAUGE / 2 - RAIL_W / 2, 1e-9, 'left rail');
  // every top-facing triangle winds counter-clockwise from above (lit and not culled)
  for (const t of tris(g.bed.pos)) if (Math.abs(normalY(t)) > 1e-9) assert.ok(normalY(t) > 0, 'bed faces up');
  const st = tris(g.steel.pos); st.forEach((t, i) => { if (g.steel.nrm[i * 9 + 1] === 1) assert.ok(normalY(t) > 0, 'rail head faces up'); });
  // and every rail side faces the way its normal says
  st.forEach((t, i) => {
    const n = [g.steel.nrm[i * 9], g.steel.nrm[i * 9 + 1], g.steel.nrm[i * 9 + 2]];
    if (n[1] !== 0) return;
    const [a, b, c] = t, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    assert.ok(f[0] * n[0] + f[2] * n[2] > 0, 'side winding');
  });
});

test('two tracks: texture track centres on both, four rails; a level crossing lies flat on the road', () => {
  const road = [{ pts: [{ x: -100, z: 0 }, { x: 100, z: 0 }], hw: 5 }];
  const on = crossingTest(road);
  assert.equal(on(0, 3), true); assert.equal(on(0, 5.4), true); assert.equal(on(0, 6), false);
  const g = railGeometry({ kind: 'rail', tracks: 2, pts: [{ x: 0, z: -40 }, { x: 0, z: 40 }] }, flat, on);
  // rails: 4 heads across
  const hx = new Set(); for (let i = 0; i < g.steel.pos.length; i += 3) if (g.steel.nrm[i + 1] === 1) hx.add(Math.round(g.steel.pos[i] * 10) / 10);
  assert.ok(hx.size >= 8, `four rails, two edges each (${[...hx]})`);
  // at the crossing (z within the road) the bed and rails sit flush at TRAM_LIFT; away from it, raised
  for (let i = 0; i < g.bed.pos.length; i += 3) {
    const z = g.bed.pos[i + 2], y = g.bed.pos[i + 1];
    if (Math.abs(z) < 4) assert.ok(y <= TRAM_LIFT + 1e-9, `flat on the road at z ${z}: ${y}`);
    if (Math.abs(z) > 10 && Math.abs(g.bed.pos[i]) < 1) near(y, BED_H, 1e-9, 'raised off the road');
  }
  for (let i = 0; i < g.steel.pos.length; i += 3) if (Math.abs(g.steel.pos[i + 2]) < 4 && g.steel.nrm[i + 1] === 1) near(g.steel.pos[i + 1], TRAM_LIFT + 0.004, 1e-9, 'rail head flush in the crossing');
  // track centres on whole + 0.5 in u: each track's sleepers line up under its rails
  const us = g.bed.uv.filter((_, i) => i % 2 === 0);
  const uAt = (x) => (x - trackOffsets(2)[0]) / TRACK_GAP + 0.5;
  near(uAt(-TRACK_GAP / 2), 0.5, 1e-9, 'first track'); near(uAt(TRACK_GAP / 2), 1.5, 1e-9, 'second track');
  assert.ok(Math.min(...us) < 0 && Math.max(...us) > 2, 'the bed spans both');
});

test('tram tracks: no bed, two flush rail heads in the street', () => {
  const g = railGeometry({ kind: 'tram', tracks: 1, pts: [{ x: -30, z: 0 }, { x: 30, z: 0 }] }, flat);
  assert.equal(g.bed.pos.length, 0);
  const segs = Math.ceil(60 / 2.5);
  assert.equal(g.steel.pos.length, segs * 2 * 6 * 3, 'two rails, a head per segment');
  for (let i = 1; i < g.steel.pos.length; i += 3) near(g.steel.pos[i], TRAM_LIFT + 0.004, 1e-9, 'flush');
});

test('the bed texture: gravel with a sleeper across the middle; wood in North America, concrete elsewhere', () => {
  const at = (P, u, v) => { const x = Math.floor(u * P.W), y = Math.floor(v * P.H), i = (y * P.W + x) * 4; return [P.px[i], P.px[i + 1], P.px[i + 2]]; };
  const na = bedPixels('na'), eu = bedPixels('world');
  const wood = at(na, 0.5, 0.5), conc = at(eu, 0.5, 0.5), gravelEdge = at(na, 0.03, 0.5), between = at(na, 0.5, 0.05);
  assert.ok(wood[0] > wood[2] + 20 && wood[0] < 110, `brown wood ${wood}`);
  assert.ok(Math.abs(conc[0] - conc[2]) < 25 && conc[0] >= 150, `light grey concrete ${conc}`);
  // past the sleeper's 2.6 m (u < 0.175) and between sleepers: ballast
  for (const c of [gravelEdge, between]) assert.ok(c[0] > 80 && c[0] < 150 && c[0] - c[2] < 20, `gravel ${c}`);
  // sleeper coverage: 2.6 m of 4.0 across, 0.24 of 0.6 along
  let sl = 0; for (let i = 0; i < eu.px.length; i += 4) if (eu.px[i] >= 150) sl++;      // concrete is lighter than any gravel
  near(sl / (eu.W * eu.H), (2.6 / 4) * (0.24 / 0.6), 0.02, 'sleeper share');
  let wd = 0; for (let i = 0; i < na.px.length; i += 4) if (na.px[i] - na.px[i + 2] > 25) wd++;
  near(wd / (na.W * na.H), (2.6 / 4) * (0.24 / 0.6), 0.02, 'wood sleeper share');
});

test('render: rail lines in two draw calls (bed + steel), none without tracks', () => {
  const lines = [{ kind: 'rail', tracks: 2, pts: [{ x: -200, z: 30 }, { x: 200, z: 30 }] }, { kind: 'tram', tracks: 1, pts: [{ x: 0, z: -100 }, { x: 0, z: 100 }] }];
  const ctx = { world: { size: 300, base: () => 0 }, settings: { quality: 'high' }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  Scene3D.prototype.buildRailways.call(ctx, { rails: lines, roads: [], region: 'world' });
  assert.equal(ctx.L.kids.length, 2);
  const bed = ctx.L.kids.find((m) => m.name === 'railBed'), steel = ctx.L.kids.find((m) => m.name === 'railSteel');
  assert.ok(bed && bed.material.map && bed.material.map.isDataTexture, 'textured bed');
  assert.ok(steel && steel.material.metalness > 0.5);
  for (const m of ctx.L.kids) assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
  ctx.L.kids = [];
  Scene3D.prototype.buildRailways.call(ctx, { rails: [{ kind: 'rail', tracks: 1, pts: [{ x: 2000, z: 0 }, { x: 3000, z: 0 }] }], roads: [] });
  assert.equal(ctx.L.kids.length, 0, 'out of reach: nothing');
  Scene3D.prototype.buildRailways.call(ctx, {});
  assert.equal(ctx.L.kids.length, 0);
});

test('assembled level: a railway beside the park and a tram up the street come through in local metres', () => {
  const lat = 52.37, lon = 4.9, f = makeFrame(lat, lon, 0);
  const g = (pts) => pts.map(([x, z]) => f.toGeo(x, z));
  const ring = g([[-15, -15], [15, -15], [15, 15], [-15, 15], [-15, -15]]);
  const around = [
    { type: 'way', id: 1, tags: { leisure: 'skatepark' }, geometry: ring },
    { type: 'way', id: 2, tags: { highway: 'tertiary' }, geometry: g([[60, -200], [60, 200]]) },
    { type: 'way', id: 3, tags: { railway: 'rail', tracks: '2' }, geometry: g([[-250, 80], [250, 80]]) },
    { type: 'way', id: 4, tags: { railway: 'tram' }, geometry: g([[60, -200], [60, 200]]) },
    { type: 'way', id: 5, tags: { railway: 'rail', tunnel: 'yes' }, geometry: g([[-250, -80], [250, -80]]) },
  ];
  const lv = assembleLevel({ id: 'way/1', name: 'T', lat, lon, ring, parkTags: {}, around, terrain: null, lidar: null, radius: 200 });
  assert.equal(lv.rails.length, 2);
  const P = (x, z) => { const q = f.toGeo(x, z); return lv.frame.toLocal(q.lat, q.lon); };
  const main = lv.rails.find((r) => r.kind === 'rail'), tram = lv.rails.find((r) => r.kind === 'tram');
  assert.equal(main.tracks, 2);
  // the railway's points are where the map puts them (within a few cm after the frame's turn)
  const a = P(-250, 80);
  assert.ok(Math.hypot(main.pts[0].x - a.x, main.pts[0].z - a.z) < 0.05);
  // nothing solid came with them: the world's ground at the railway is still the ground
  const m = P(-100, 80);
  assert.ok(lv.world.height(m.x, m.z) < 0.2, `rolling across: ${lv.world.height(m.x, m.z)}`);
  assert.ok(tram);
});

test('a railway bridge carries its ballast and rails on the deck, at the deck top, never flattened as a crossing', async () => {
  const { buildBridges } = await import('../src/bridges.js');
  const B = buildBridges({ around: [way(1, { railway: 'rail', bridge: 'yes', layer: '1', tracks: '2' }, [[-100, 0], [100, 0]])], local, roads: [{ pts: [{ x: 0, z: -150 }, { x: 0, z: 150 }], hw: 4.5, tags: { highway: 'tertiary' } }], radius: 300 });
  const { deckRails } = await import('../src/rails.js');
  const lines = deckRails(B.decks);
  assert.ok(lines.length >= 1);
  const main = lines[B.decks.filter((q) => q.kind === 'rail').findIndex((q) => !q.ramp)];
  assert.equal(main.tracks, 2);
  const d = B.decks.find((q) => q.kind === 'rail' && !q.ramp);
  // over the street (x = 0, a road there!) the rails are on the deck, not dropped to the road
  const g = railGeometry(main, flat, crossingTest([{ pts: [{ x: 0, z: -150 }, { x: 0, z: 150 }], hw: 4.5 }]));
  const top0 = d.at(100).top;                       // the deck's middle is over x = 0
  let seen = 0;
  for (let i = 0; i < g.steel.pos.length; i += 3) if (Math.abs(g.steel.pos[i]) < 1 && g.steel.nrm[i + 1] === 1) { near(g.steel.pos[i + 1], top0 + BED_H + RAIL_H, 0.05, 'rail head on the deck'); seen++; }
  assert.ok(seen > 0);
  // the bed stays inside the deck (between the parapets)
  for (let i = 2; i < g.bed.pos.length; i += 3) assert.ok(Math.abs(g.bed.pos[i]) <= d.hw + 1e-6, `bed ${g.bed.pos[i]} within ${d.hw}`);
  // and render: the bridge's rails are drawn with the others
  const ctx = { world: { size: 300, base: () => 0 }, settings: { quality: 'low' }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  Scene3D.prototype.buildRailways.call(ctx, { rails: [], roads: [], bridges: B });
  assert.equal(ctx.L.kids.length, 2);
});
