// Bridges and overpasses (src/bridges.js), drawn by render.js buildBridges, solid in the world through
// place.js assembleLevel, and the chase camera keeping under a deck. Numbers checked against the rules
// in bridges.js: underside clearance by layer, the rise from the free ends, approach embankments,
// piers only on clear ground, ceilings where a deck is high enough to ride under.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { buildBridges, bridgeKind, bridgeHalfWidth, bridgeDeckGeometry, girderOffsets, GIRDER_D, CLEAR, CLEAR_MIN, GRADE, ABUT, EMB_GRADE, DECK_T, PARAPET, SPAN, FLIGHT, TRACK_HW, TRAIN_ROOM, CURB, PARA_W, treeInDeck, TRUNK } from '../src/bridges.js';
import { KINDS } from '../src/trains.js';
import { BED_H, RAIL_H } from '../src/rails.js';
import { SIDEWALK_W } from '../src/streets.js';
import { Scene3D } from '../src/render.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { ChaseCam, CEIL_GAP } from '../src/camera.js';
import { makeFrame, pointInPoly } from '../src/geo.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';

// ways are given straight in local metres: local() just reads them
const way = (id, tags, pts) => ({ type: 'way', id, tags, pts: pts.map(([x, z]) => ({ x, z })) });
const local = (el) => el.pts;
const street = (pts, hw = 4.5) => ({ pts: pts.map(([x, z]) => ({ x, z })), hw, tags: { highway: 'tertiary' } });
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);
const segDist = (p, a, b) => {
  const abx = b.x - a.x, abz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz)));
  return Math.hypot(p.x - a.x - abx * t, p.z - a.z - abz * t);
};

test('which ways are bridges, and how wide their decks are', () => {
  assert.equal(bridgeKind({ highway: 'primary', bridge: 'yes' }), 'road');
  assert.equal(bridgeKind({ highway: 'primary', bridge: 'movable' }), 'road');
  assert.equal(bridgeKind({ highway: 'footway', bridge: 'yes' }), 'foot');
  assert.equal(bridgeKind({ railway: 'rail', bridge: 'viaduct' }), 'rail');
  assert.equal(bridgeKind({ highway: 'primary' }), null);
  assert.equal(bridgeKind({ highway: 'primary', bridge: 'no' }), null);
  assert.equal(bridgeKind({ railway: 'abandoned', bridge: 'yes' }), null);
  assert.equal(bridgeKind({ highway: 'proposed', bridge: 'yes' }), null);
  near(bridgeHalfWidth({ highway: 'primary', bridge: 'yes', width: '18' }), 9, 1e-9, 'mapped width');
  near(bridgeHalfWidth({ highway: 'motorway', bridge: 'yes', lanes: '3' }), (3 * 3.6 + 3.5) / 2, 1e-9, 'motorway by lanes');
  near(bridgeHalfWidth({ railway: 'rail', bridge: 'yes', tracks: '2' }), 4.8, 1e-9, 'two tracks');
  // a road bridge carries its sidewalks over; sidewalk=no doesn't
  assert.ok(bridgeHalfWidth({ highway: 'tertiary', bridge: 'yes' }) > bridgeHalfWidth({ highway: 'tertiary', bridge: 'yes', sidewalk: 'no' }));
  near(CLEAR(1), 5.2, 1e-9, 'layer 1'); near(CLEAR(2), 7.6, 1e-9, 'layer 2'); near(CLEAR(9), 14, 1e-9, 'capped');
});

// a 200 m overpass (x -100..100) over a street running north-south through x = 0, flat ground
const overpass = (layer = 1, extra = {}) => buildBridges({
  around: [way(1, { highway: 'primary', bridge: 'yes', layer: String(layer) }, [[-100, 0], [100, 0]])],
  local, roads: [street([[0, -150], [0, 150]])], radius: 300, ...extra,
});

test('an overpass: ends land ABUT up, the deck rises at GRADE and its underside clears the street by CLEAR(layer)', () => {
  const B = overpass(1);
  const d = B.decks.find((q) => !q.ramp);
  assert.ok(d && d.over, 'it crosses a street: an overpass');
  near(d.top[0], ABUT, 1e-6, 'free end');
  near(d.top[d.top.length - 1], ABUT, 1e-6, 'other free end');
  // 20 m in: ABUT + GRADE * 20
  near(d.at(20).top, ABUT + GRADE * 20, 0.05, '20 m in');
  // the middle (over the street): capped at the clearance plus the deck's own depth
  near(d.at(100).top, CLEAR(1) + DECK_T.road, 1e-6, 'top over the street');
  near(d.at(100).under, CLEAR(1), 1e-6, 'underside clears the street by CLEAR(1)');
  // layer 2 rides higher
  near(overpass(2).decks.find((q) => !q.ramp).at(100).under, CLEAR(2), 1e-6, 'layer 2 clearance');
  // the ceiling the camera keeps under: the underside right above, nothing beside the deck
  near(B.ceiling(0, 0), CLEAR(1) - GIRDER_D, 1e-6, 'ceiling at the middle: the girders\' bottoms');
  near(B.ceiling(-60, 3), d.at(40).top - DECK_T.road - GIRDER_D, 0.05, 'ceiling 40 m in');
  assert.equal(B.ceiling(0, d.hw + 1), Infinity);
  assert.equal(B.ceiling(220, 0), Infinity);
  // near a free end the deck is too low to pass under: a solid wall you ride onto, never a roof under your feet
  assert.ok(d.at(2).under < CLEAR_MIN); assert.equal(B.ceiling(-98, 0), Infinity, 'no ceiling over the low end');
});

test('approach embankments: straight on past each free end, down at EMB_GRADE to the ground, solid', () => {
  const B = overpass(1);
  const ramps = B.decks.filter((q) => q.ramp);
  assert.equal(ramps.length, 2);
  for (const r of ramps) {
    near(r.len, ABUT / EMB_GRADE, 0.5, 'ramp length');
    near(r.top[0], ABUT, 1e-6, 'starts at the deck end');
    near(r.top[r.top.length - 1], 0, 1e-6, 'lands on the ground');
    near(r.at(r.len / 2).top, ABUT / 2, 0.05, 'half way down');
    assert.ok(Math.abs(r.line[r.line.length - 1].x) > 100 + ABUT / EMB_GRADE - 1, 'carries straight on past the end');
  }
  // the low parts are solid: a wall you hit, as high as the parapet top; the high middle is not
  const solidAt = (x, z) => B.solids.find((s) => s.kind === 'embankment' && pointInPoly(x, z, s.pts));
  const e = solidAt(-110, 0);
  assert.ok(e, 'the embankment past the west end is solid');
  near(e.h, ABUT * (1 - 10 / (ABUT / EMB_GRADE)) + PARAPET.road, 0.35, 'its height');
  assert.ok(solidAt(-95, 0), 'the low end of the deck is solid (too low to ride under)');
  assert.equal(solidAt(0, 0), undefined, 'over the street: open underneath');
  // where it's solid the deck is too low to ride under, where it's open it isn't
  const d = B.decks.find((q) => !q.ramp);
  for (let s = 0; s <= d.len; s += 4) {
    const a = d.at(s), solid = !!solidAt(a.x, a.z + 0.01);
    if (a.under >= CLEAR_MIN + 0.4) assert.ok(!solid, `open at ${s} m (${a.under.toFixed(2)} m under)`);
    if (a.under < CLEAR_MIN - 0.4) assert.ok(solid, `solid at ${s} m (${a.under.toFixed(2)} m under)`);
  }
});

test('an embankment follows the street the bridge becomes', () => {
  // the overpass ends at x = 100; the street carries on north-east from there
  const B = buildBridges({
    around: [way(1, { highway: 'primary', bridge: 'yes' }, [[-100, 0], [100, 0]])], local, radius: 300,
    roads: [street([[0, -150], [0, 150]]), street([[100, 0], [130, 30], [160, 60]])],
  });
  const r = B.decks.find((q) => q.ramp && q.line[0].x > 0);
  const end = r.line[r.line.length - 1];
  assert.ok(end.x > 120 && end.z > 20, `ramp turns with the street (ends at ${end.x.toFixed(0)},${end.z.toFixed(0)})`);
  for (const p of r.line) assert.ok(segDist(p, { x: 100, z: 0 }, { x: 130, z: 30 }) < 0.01 || segDist(p, { x: 130, z: 30 }, { x: 160, z: 60 }) < 0.01, 'on the street');
  // a street shorter than the slope: the embankment still runs its full length (straight on past it), down to the ground
  const S = buildBridges({
    around: [way(1, { highway: 'primary', bridge: 'yes' }, [[-100, 0], [100, 0]])], local, radius: 300,
    roads: [street([[0, -150], [0, 150]]), street([[100, 0], [106, 6]])],
  });
  const sr = S.decks.find((q) => q.ramp && q.line[0].x > 0);
  near(sr.len, ABUT / EMB_GRADE, 0.5, 'full length');
  near(sr.top[sr.top.length - 1], 0, 1e-6, 'lands on the ground');
});

test('a footbridge that comes down into the park lands at grade there: no abutment step, no embankment across the park', () => {
  // the park x 0..60; a footway bridge from the street at x = -40 (over it) down to x = 30, inside the park
  const park = [{ x: 0, z: -30 }, { x: 60, z: -30 }, { x: 60, z: 30 }, { x: 0, z: 30 }];
  const B = buildBridges({
    around: [way(7, { highway: 'footway', bridge: 'yes' }, [[-80, 0], [30, 0]])],
    local, roads: [street([[-40, -150], [-40, 150]])], poly: park, radius: 300,
  });
  const d = B.decks.find((q) => !q.ramp);
  assert.ok(d && d.over, 'an overpass (it crosses the street)');
  near(d.top[d.top.length - 1], 0, 1e-6, 'the end in the park is on the park floor');
  near(d.top[0], ABUT, 1e-6, 'the end out in the street still lands ABUT up');
  assert.ok(d.at(40).under >= CLEAR(1) - 1e-6, 'still clears the street');
  for (const r of B.decks.filter((q) => q.ramp)) assert.ok(r.line.every((p) => p.x < 0), 'no approach embankment into the park');
  for (const sd of B.solids.filter((o) => o.kind === 'embankment')) assert.ok(sd.pts.every((p) => p.x < 30 + 1e-6), 'walls only where the deck is too low to pass under, short of the far end');
  // the same bridge ending just outside the park's edge (within PARK_EDGE) also lands at grade
  const E = buildBridges({ around: [way(8, { highway: 'footway', bridge: 'yes' }, [[-80, 0], [-2, 0]])], local, roads: [street([[-40, -150], [-40, 150]])], poly: park, radius: 300 });
  near(E.decks.find((q) => !q.ramp).top.at(-1), 0, 1e-6, 'at the park edge');
});

test('piers: about every SPAN metres where the deck stands high, never on a street or its sidewalks, nor in the park', () => {
  const park = [{ x: 35, z: -20 }, { x: 65, z: -20 }, { x: 65, z: 20 }, { x: 35, z: 20 }];
  const B = overpass(1, { poly: park });
  const d = B.decks.find((q) => !q.ramp);
  assert.ok(B.piers.length >= 3, `${B.piers.length} piers`);
  for (const p of B.piers) {
    assert.ok(Math.abs(p.x) > 4.5 + SIDEWALK_W + 0.6 - 1e-6, `pier at x=${p.x.toFixed(1)} is clear of the street and its sidewalks`);
    assert.ok(!(p.x > 32 && p.x < 68), `pier at x=${p.x.toFixed(1)} is out of the park`);
    // it holds the deck up: its top is the underside right there, high enough to stand under
    const s = p.x + 100;
    near(p.top, d.at(s).top - DECK_T.road, 1e-6, 'pier top = underside');
    assert.ok(d.at(s).under >= CLEAR_MIN, 'only where the deck is high');
  }
  const xs = [...new Set(B.piers.map((p) => p.x.toFixed(3)))].map(Number).sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= SPAN.road - 9 - 1e-6 && xs[i] - xs[i - 1] <= 2 * SPAN.road + 1e-6, `gap ${xs[i] - xs[i - 1]}`);
  // every pier is a solid column as tall as it stands
  const cols = B.solids.filter((s) => s.kind === 'pier');
  assert.equal(cols.length, B.piers.length);
  for (const c of cols) { const p = B.piers.find((q) => pointInPoly(q.x, q.z, c.pts)); assert.ok(p); near(c.h, p.top, 1e-6, 'column height'); }
  // a wide deck stands on two columns with a cap beam across
  const wide = buildBridges({ around: [way(1, { highway: 'motorway', bridge: 'yes', lanes: '4' }, [[-100, 0], [100, 0]])], local, roads: [street([[0, -150], [0, 150]])], radius: 300 });
  const wd = wide.decks.find((q) => !q.ramp);
  assert.ok(wd.caps.length >= 1 && wide.piers.length === wd.caps.length * 2, `${wide.piers.length} columns, ${wd.caps.length} caps`);
});

test('a road on a deck above a railway on its own: a train fits in between; beside one it lies as ever', () => {
  const two = (z) => buildBridges({ around: [way(1, { railway: 'subway', bridge: 'yes', layer: '1' }, [[-290, 0], [290, 0]]), way(2, { highway: 'primary', bridge: 'yes', layer: '2' }, [[-290, z], [290, z]])], local, roads: [street([[0, -150], [0, 150]])], radius: 300 }), at = (B, id) => { const d = B.decks.find((q) => q.id === id && !q.ramp); return d.at(290); };
  const B = two(2); near(at(B, 1).top, CLEAR(1) + DECK_T.rail, 1e-6, 'the railway'); near(at(B, 2).top - DECK_T.road - at(B, 1).top, TRAIN_ROOM, 1e-6, 'room for a train'); assert.ok(TRAIN_ROOM > BED_H + RAIL_H + Math.max(...Object.values(KINDS).map((k) => k.tall)), 'the highest of them');
  near(at(two(60), 2).under, CLEAR(2), 1e-6, 'one further off is not raised');
});

test('a plain crossing (over a creek, nothing under it) runs level between its banks and is ridden across', () => {
  // ground dips 3 m in a 20 m wide gully around x = 0; the bridge spans it
  const base = (x) => -3 * Math.max(0, 1 - Math.abs(x) / 10);
  const B = buildBridges({ around: [way(1, { highway: 'residential', bridge: 'yes' }, [[-14, 0], [14, 0]])], local, base: (x) => base(x), radius: 300 });
  const d = B.decks[0];
  assert.equal(d.over, false);
  assert.equal(B.decks.length, 1, 'no embankments');
  for (let s = 0; s <= d.len; s += 2) near(d.at(s).top, 0.05, 0.06, `level deck at ${s} m`);
  // only its parapets stand in the way (where the deck is near the ground); no piers block the gully
  assert.ok(B.solids.length > 0 && B.solids.every((q) => q.kind === 'parapet'));
  for (const q of B.solids) assert.ok(Math.min(...q.pts.map((p) => Math.abs(p.z))) >= d.hw - 0.36, 'parapets at the deck edges');
});

test('ways meeting at a node agree on its height; distances run along the network to the free ends', () => {
  // a Y: the trunk from x=-100 splits at x=0 into two arms; a street under the trunk
  const B = buildBridges({
    around: [
      way(1, { highway: 'primary', bridge: 'yes', layer: '3' }, [[-100, 0], [0, 0]]),
      way(2, { highway: 'primary', bridge: 'yes', layer: '3' }, [[0, 0], [60, 30]]),
      way(3, { highway: 'primary', bridge: 'yes', layer: '3' }, [[0, 0], [60, -30]]),
    ], local, roads: [street([[-50, -150], [-50, 150]])], radius: 300,
  });
  const ds = B.decks.filter((q) => !q.ramp);
  assert.equal(ds.length, 3);
  assert.equal(B.decks.filter((q) => q.ramp).length, 3, 'three free ends, three approaches');
  const atNode = ds.map((d) => (d.line[0].x === 0 && d.line[0].z === 0 ? d.top[0] : d.top[d.top.length - 1]));
  near(Math.max(...atNode), Math.min(...atNode), 1e-9, 'one height at the split');
  // the split is 67 m along from each arm's free end (nearer than the trunk's 100 m): it rises from
  // the nearest free end, measured along the deck (layer 3: well under its cap)
  near(atNode[0], ABUT + GRADE * Math.hypot(60, 30), 0.25, 'height at the split');
  assert.ok(ABUT + GRADE * Math.hypot(60, 30) < CLEAR(3) + DECK_T.road);
});

test('bridge deck triangles: road on top facing up at the deck height, parapets and soffit, no NaN', () => {
  const B = overpass(1);
  const d = B.decks.find((q) => !q.ramp);
  const g = bridgeDeckGeometry(d, () => 0);
  const segs = d.line.length - 1;
  assert.equal(g.top.pos.length / 9, segs * 4, 'two strips of two triangles per segment');
  assert.equal(g.top.uv.length / 2, g.top.pos.length / 3);
  for (let i = 0; i < g.top.pos.length; i += 9) {
    const a = g.top.pos.slice(i, i + 3), b = g.top.pos.slice(i + 3, i + 6), c = g.top.pos.slice(i + 6, i + 9);
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    assert.ok(ny > 0, 'road surface faces up');
  }
  // every top vertex sits on the deck's own height at that point
  for (let i = 0; i < g.top.pos.length; i += 3) near(g.top.pos[i + 1], d.at(g.top.pos[i] + 100).top, 0.02, 'top height');
  const open = d.under.slice(1).filter((u, i) => u >= CLEAR_MIN && d.under[i] >= CLEAR_MIN).length;
  const gd = girderOffsets(d);
  assert.ok(gd.length >= 3 && gd.every((o) => Math.abs(o) <= d.hw - 1 + 1e-9), `${gd.length} girders within the deck`);
  assert.equal(g.shell.pos.length / 9, segs * 12 + open * (2 + gd.length * 6), 'parapets both sides + soffit and girders where open');
  // the girders hang below the soffit by GIRDER_D: the lowest point under the open middle
  const ys = []; for (let i = 1; i < g.shell.pos.length; i += 3) if (Math.abs(g.shell.pos[i - 1]) < 5) ys.push(g.shell.pos[i]);
  near(Math.min(...ys), CLEAR(1) - GIRDER_D, 1e-6, 'girder bottoms');
  assert.deepEqual(girderOffsets({ kind: 'foot', hw: 1.6 }), []);
  for (const v of g.shell.pos.concat(g.shell.nrm, g.top.pos)) assert.ok(Number.isFinite(v));
  // the triangles really face the way their normals say (lighting and culling agree)
  for (let i = 0; i < g.shell.pos.length; i += 9) {
    const p = g.shell.pos, a = [p[i], p[i + 1], p[i + 2]], b = [p[i + 3], p[i + 4], p[i + 5]], c = [p[i + 6], p[i + 7], p[i + 8]];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const m = g.shell.nrm.slice((i / 3) * 3, (i / 3) * 3 + 3);
    if (Math.hypot(...n) > 1e-6) assert.ok(n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0, 'winding matches the normal');
  }
});

test('render: decks, shell and piers in a handful of draw calls, all but the paint casting shade', () => {
  const B = overpass(1);
  const ctx = { world: { size: 300, base: () => 0 }, settings: { quality: 'high' }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  Scene3D.prototype.buildBridges.call(ctx, { bridges: B });
  const kids = ctx.L.kids;
  assert.ok(kids.length >= 3 && kids.length <= 6, `${kids.length} draw calls`);
  assert.ok(kids.every((m) => m.receiveShadow && (m.castShadow || m.name === 'deckPaint')));
  const piers = kids.find((m) => m.isInstancedMesh && m.count === B.piers.length);
  assert.ok(piers, 'piers instanced');
  ctx.L.kids = []; ctx.settings.quality = 'low';
  Scene3D.prototype.buildBridges.call(ctx, { bridges: B });
  assert.ok(ctx.L.kids.every((m) => !m.castShadow), 'no bridge shadows on Low');
  ctx.L.kids = [];
  Scene3D.prototype.buildBridges.call(ctx, { bridges: { decks: [], piers: [] } });
  assert.equal(ctx.L.kids.length, 0);
});

test('render: a long viaduct (thousands of segments) builds without running out of stack', () => {
  // Coleman on a phone failed to load: the deck arrays were appended with push(...big)
  const pts = []; for (let x = -1800; x <= 1800; x += 1.5) pts.push([x, 25 * Math.sin(x / 300)]);
  const B = buildBridges({ around: [way(9, { highway: 'motorway', bridge: 'viaduct', layer: '2' }, pts)], local, roads: [street([[0, -150], [0, 150]])], radius: 2000 });
  const ctx = { world: { size: 2000, base: () => 0 }, settings: { quality: 'low' }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  Scene3D.prototype.buildBridges.call(ctx, { bridges: B });
  const floats = ctx.L.kids.filter((m) => !m.isInstancedMesh).reduce((n, m) => n + m.geometry.attributes.position.array.length, 0);
  assert.ok(floats > 300000, `a big deck (${floats} floats)`);
  for (const m of ctx.L.kids) if (!m.isInstancedMesh) assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
});

// a real assembled level: park at the origin, an overpass to its north crossing a street
function levelWithBridge() {
  const lat = 45.5, lon = -122.6, f = makeFrame(lat, lon, 0);
  const g = (pts) => pts.map(([x, z]) => f.toGeo(x, z));
  const ring = g([[-15, -15], [15, -15], [15, 15], [-15, 15], [-15, -15]]);
  const around = [
    { type: 'way', id: 1, tags: { leisure: 'skatepark' }, geometry: ring },
    { type: 'way', id: 2, tags: { highway: 'tertiary' }, geometry: g([[60, -200], [60, 200]]) },
    { type: 'way', id: 3, tags: { highway: 'primary', bridge: 'yes', layer: '1' }, geometry: g([[-120, 40], [160, 40]]) },
  ];
  const lv = assembleLevel({ id: 'way/1', name: 'T', lat, lon, ring, parkTags: {}, around, terrain: null, lidar: null, radius: 200 });
  // the level picks its own frame (turned to the park): P maps the plan's metres into it
  const P = (x, z) => { const q = f.toGeo(x, z); return lv.frame.toLocal(q.lat, q.lon); };
  return { lv, P };
}

test('in the world: piers and embankments are solid, under the high deck you ride on the ground, the camera has a ceiling', () => {
  const { lv, P } = levelWithBridge();
  const w = lv.world;
  assert.ok(lv.bridges && lv.bridges.decks.length >= 1);
  assert.equal(typeof w.ceiling, 'function');
  const d = lv.bridges.decks.find((q) => !q.ramp);
  // under the deck beside the street it crosses (past its sidewalk): open, ground level, ceiling = underside
  const h = P(60 + 12, 40);
  const s = Math.hypot(h.x - d.line[0].x, h.z - d.line[0].z);
  assert.ok(d.at(s).under >= CLEAR_MIN);
  assert.ok(w.height(h.x, h.z) < 0.5, `ground under the deck: ${w.height(h.x, h.z)}`);
  near(w.ceiling(h.x, h.z), d.at(s).top - DECK_T.road - GIRDER_D, 0.05, 'ceiling');
  near(d.at(s).under, CLEAR(1), 0.05, 'clears the street by CLEAR(1)');
  assert.ok(lv.bridges.piers.length > 0);
  for (const p of lv.bridges.piers) near(w.height(p.x, p.z), p.top, 0.01, 'a pier is solid to its top');
  // the low end (the plan's x = -110) is a wall
  const lo = P(-110, 40);
  assert.ok(w.height(lo.x, lo.z) > 3, `embankment: ${w.height(lo.x, lo.z)}`);
  // nothing of the street furniture stands inside an embankment (a low deck or an approach)
  const inLow = (q) => lv.bridges.decks.some((dd) => dd.line.slice(1).some((b, i) => Math.min(dd.under[i], dd.under[i + 1]) < CLEAR_MIN && segDist(q, dd.line[i], b) < dd.hw));
  const stuff = lv.lamps.concat(lv.cars, lv.traffic.signals, lv.traffic.signs, lv.furniture.hydrants, lv.furniture.bins);
  assert.ok(stuff.length > 10);
  for (const q of stuff) assert.ok(!inLow(q), `furniture at ${q.x.toFixed(0)},${q.z.toFixed(0)} inside an embankment`);
  // the park's own features aren't bridges or railways
  assert.ok(lv.spot.features.every((f) => f.kind !== 'pier'));
});

test('the chase camera stays under a deck it is riding beneath, smoothly', () => {
  const ceil = 4.6;
  const world = { height: () => 0, ceiling: (x, z) => (Math.abs(z) < 50 ? ceil : Infinity) };
  const s = { pos: { x: -60, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: Math.PI / 2, grounded: true };
  for (const mode of [0, 1]) {
    const cam = new ChaseCam(Math.PI / 2);
    let prev = null, maxStep = 0;
    s.pos.x = -60; s.vel.x = 0; s.vel.z = 8; s.pos.z = -80; s.yaw = 0;
    for (let i = 0; i < 600; i++) {
      const dt = 1 / 60;
      s.pos.z += s.vel.z * dt;
      const c = cam.update(dt, s, world, { mode });
      const y = c.pos ? c.pos.y : c.y;
      if (Math.abs(s.pos.z) < 40 && Math.abs((c.pos ? c.pos.z : c.z)) < 45) assert.ok(y <= ceil - CEIL_GAP + 0.25, `mode ${mode}: camera at ${y.toFixed(2)} under a ${ceil} m deck`);
      if (prev !== null) maxStep = Math.max(maxStep, Math.abs(y - prev));
      prev = y;
    }
    assert.ok(maxStep < 0.3, `mode ${mode}: camera height moved at most ${maxStep.toFixed(3)} m a frame`);
  }
});

test('Burnside: the park sits under the Burnside Bridge, piers stand off its streets and out of the park', () => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL('../data/places/burnside.json', import.meta.url))));
  const lv = assembleLevel({ id: `way/${d.park.id}`, name: 'Burnside', lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: d.radius });
  const names = new Set(lv.bridges.decks.map((q) => q.name).filter(Boolean));
  assert.ok(names.has('Burnside Bridge'), [...names].join(', '));
  // some of the park is roofed by the deck, high enough to skate under
  let roofed = 0, n = 0;
  for (let x = -40; x <= 40; x += 2) for (let z = -40; z <= 40; z += 2) {
    if (!pointInPoly(x, z, lv.poly)) continue;
    n++;
    const c = lv.world.ceiling(x, z);
    if (c < Infinity) { roofed++; assert.ok(c > 5 && c < 13, `underside over the park ${c.toFixed(1)} m`); }
  }
  assert.ok(roofed / n > 0.2, `${roofed}/${n} of the park under the deck`);
  for (const p of lv.bridges.piers) {
    assert.ok(!pointInPoly(p.x, p.z, lv.poly), 'no pier in the park');
    for (const r of lv.roads) for (let i = 1; i < r.pts.length; i++) assert.ok(segDist(p, r.pts[i - 1], r.pts[i]) >= r.hw + SIDEWALK_W + 0.6 - 1e-6, 'pier off the street');
  }
});

test('an overpass from high ground over a pit (Burnside): no abutment step, the deck stays at street level', () => {
  // ground is 9 m up east of x = 60 and 0 in the pit; the bridge runs from the street (x = 100) west,
  // over the pit and on out of the map data (as Burnside's runs off over the river)
  const base = (x) => (x > 60 ? 9 : 0);
  const B = buildBridges({
    around: [way(1, { highway: 'primary', bridge: 'yes', layer: '3' }, [[100, 0], [-400, 0]])], local, base: (x) => base(x),
    roads: [street([[0, -150], [0, 150]])], radius: 200,
  });
  const d = B.decks.find((q) => !q.ramp);
  near(d.top[0], 9, 1e-6, 'lands on the street, not above it');
  assert.ok(!B.decks.some((q) => q.ramp && q.line[0].x > 50), 'no embankment on the street');
  // over the pit it stays up at the street's level (it can't sag below where it starts), so the
  // ceiling over the pit is that, less the deck
  near(d.at(60).top, 9, 0.5, 'still at street level 60 m in');
  assert.ok(B.ceiling(20, 0) >= 9 - DECK_T.road - GIRDER_D - 0.5 && B.ceiling(20, 0) <= CLEAR(3) + 0.5, `ceiling over the pit ${B.ceiling(20, 0)}`);
});

test('a bridge running off the edge of the map data does not dive to the ground out there', () => {
  // the bake keeps the whole way that reaches the area, not the next one: this one stops at x = 400
  const B = buildBridges({
    around: [way(1, { highway: 'primary', bridge: 'yes' }, [[-100, 0], [400, 0]])], local,
    roads: [street([[0, -150], [0, 150]])], radius: 200,
  });
  const d = B.decks.find((q) => !q.ramp);
  near(d.top[d.top.length - 1], CLEAR(1) + DECK_T.road, 1e-6, 'still up at the far (cut) end');
  assert.equal(B.decks.filter((q) => q.ramp).length, 1, 'one approach: at the real end only');
});

test('an ollie under a low deck: your head meets it and you come back down; a high deck changes nothing', async () => {
  const { createWorld } = await import('../src/world.js');
  const { createSkater, step, emptyInput, HEAD_ROOM } = await import('../src/physics.js');
  const DT = 1 / 120;
  const fly = (ceiling) => {
    const w = createWorld();
    if (ceiling !== undefined) w.ceiling = () => ceiling;
    const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 0 });
    let top = 0, land = null;
    for (let i = 0; i < 400 && !land; i++) { land = step(w, s, { ...emptyInput(), ollie: i < 60 }, DT).find((e) => e.type === 'land'); top = Math.max(top, s.pos.y); }
    return { top, land };
  };
  const free = fly(), high = fly(20), low = fly(2.9);
  near(free.top, 1.5815, 0.002, 'a full ollie with nothing overhead');
  assert.equal(high.top, free.top, 'a deck 20 m up changes nothing');
  assert.ok(low.top <= 2.9 - HEAD_ROOM + 1e-9, `head stays under a 2.9 m deck: feet at ${low.top}`);
  assert.ok(low.land, 'and you land');
  assert.ok(low.land.air.t < free.land.air.t, 'sooner than without the deck');
});

test('every baked featured park assembles and draws its bridges (no throw, finite geometry, ceilings sane)', () => {
  const dir = new URL('../data/places/', import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  assert.ok(files.length >= 40, `${files.length} baked parks`);
  let decks = 0, rolls = 0;
  for (const f of files) {
    const d = unpackPlace(JSON.parse(readFileSync(new URL(f, dir))));
    if (!d.park) continue;                          // (a spot baked without a park outline)
    const lv = assembleLevel({ id: `way/${d.park.id}`, name: f, lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: d.radius });
    const ctx = { world: lv.world, settings: { quality: 'low' }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
    Scene3D.prototype.buildBridges.call(ctx, { bridges: lv.bridges });
    for (const m of ctx.L.kids) if (!m.isInstancedMesh) assert.ok(m.geometry.attributes.position.array.every(Number.isFinite), `${f}: finite deck geometry`);
    for (const q of lv.bridges.decks) { decks++; let y = null, ok = true; for (let s = 0.1; s < q.len - 0.1 && ok; s += 0.4) { const a = q.at(s), h = lv.world.tops(a.x, a.z, y ?? a.top); ok = h !== null && (y === null || Math.abs(h - y) < 0.25); y = h; } if (ok) rolls++; assert.ok(q.top.every((t) => Number.isFinite(t) && t > -50 && t < 120), `${f}: deck heights ${q.top.slice(0, 4)}`); }
    if (lv.world.ceiling) for (const [x, z] of [[0, 0], [20, 0], [0, 20], [-20, -20]]) { const c = lv.world.ceiling(x, z); assert.ok(c === Infinity || (c > lv.world.height(x, z) + 2 && c < 200), `${f}: ceiling ${c} at ${x},${z}`); }
  }
  assert.ok(decks > 0, 'some baked parks have bridges');
  // (the rest run into another bridge's embankment on the way: big stations, stacked junctions)
  assert.ok(rolls / decks > 0.85, `${rolls} of ${decks} can be ridden end to end without a step`);
});

test('the stairs the map draws for a footbridge are its way down: to the ground, evenly, no steeper than stairs, with no ramp behind them', () => {
  const st = { highway: 'steps', bridge: 'yes' }, B = buildBridges({ around: [way(1, { highway: 'footway', bridge: 'yes' }, [[-20, 0], [20, 0]]), way(2, st, [[-20, 0], [-36, 0]]), way(3, st, [[20, 0], [20, 14]])], local, roads: [street([[0, -150], [0, 150]])], radius: 300 });
  const by = (id) => B.decks.find((d) => d.id === id), up = CLEAR(1) + DECK_T.foot;
  assert.equal(B.count.ramps, 0);
  for (const id of [2, 3]) {
    const d = by(id), n = d.top.length - 1; assert.equal(d.steps, true); assert.ok(Math.abs(d.top[n]) < 1e-9, 'its foot is on the ground'); assert.ok(Math.abs(d.top[0] - up) < 0.01, `its head at the deck: ${d.top[0]}`);
    for (let i = 1; i <= n; i++) { const k = (d.top[i - 1] - d.top[i]) / (d.s[i] - d.s[i - 1]); assert.ok(k > 0.3 && k <= FLIGHT + 1e-6, `slope ${k}`); }
  }
  assert.ok(by(1).top.every((y) => Math.abs(y - up) < 0.01), 'the deck itself is level, clear of the street');
  // you walk them: what is ridden goes down with them
  assert.ok(Math.abs(B.tops(-28, 0, up) - up / 2) < 0.05);
});

test('stairs that join no bridge and climb nothing are left out; on a slope they lie on it', () => {
  const only = (base) => buildBridges({ around: [way(2, { highway: 'steps', bridge: 'yes' }, [[-8, 0], [8, 0]])], local, base, roads: [street([[0, -150], [0, 150]])], radius: 300 });
  assert.equal(only(() => 0).decks.length, 0);
  const d = only((x) => x * 0.3).decks; assert.equal(d.length, 1); d[0].line.forEach((p, i) => assert.ok(Math.abs(d[0].top[i] - p.x * 0.3) < 0.2));
});

test('a footbridge whose long ramp would lie across a railway ends in stairs', () => {
  const at = (rail) => buildBridges({ around: [way(1, { highway: 'footway', bridge: 'yes' }, [[-20, 0], [20, 0]]), ...(rail ? [way(5, { railway: 'rail' }, [[40, -100], [40, 100]])] : [])], local, roads: [street([[0, -150], [0, 150]])], radius: 300 }).decks.filter((d) => d.ramp && d.line[0].x > 0);
  assert.ok(at(false).some((d) => !d.steps && d.len > 30)); const now = at(true); assert.ok(now.every((d) => d.steps || d.landing)); assert.ok(now.every((d) => d.line.every((p) => p.x < 40 - TRACK_HW)));
});

test('a footbridge has a railing on a low curb, as high as its wall was, on both sides and level with the deck; a road bridge keeps its wall', () => {
  const B = buildBridges({ around: [way(1, { highway: 'footway', bridge: 'yes' }, [[-20, 0], [20, 0]]), way(2, { highway: 'steps', bridge: 'yes' }, [[-20, 0], [-36, 0]]), way(3, { highway: 'steps', bridge: 'yes' }, [[20, 0], [36, 0]]), way(7, { highway: 'residential', bridge: 'yes' }, [[-20, 90], [20, 90]])], local, roads: [street([[0, -150], [0, 150]])], radius: 300 });
  const d = B.decks.find((q) => q.id === 1), g = bridgeDeckGeometry(d, () => 0, true), top = d.top[0], ys = g.rail.pos.filter((_, i) => i % 3 === 1), zs = g.rail.pos.filter((_, i) => i % 3 === 2);
  assert.ok(Math.abs(Math.max(...ys) - top - PARAPET.foot) < 1e-6 && Math.min(...ys) >= top + CURB - 1e-6);
  assert.ok(zs.some((z) => z > 0) && zs.some((z) => z < 0) && zs.every((z) => Math.abs(z) > d.hw - PARA_W && Math.abs(z) < d.hw));
  assert.ok(Math.max(...g.shell.pos.filter((_, i) => i % 3 === 1)) <= top + CURB + 1e-6, 'no wall left');
  assert.equal(g.rail.nrm.length, g.rail.pos.length);
  assert.equal(bridgeDeckGeometry(d, () => 0).rail.pos.length, 0);      // (Low keeps the walls)
  // down the stairs it goes with the steps
  const s = B.decks.find((q) => q.id === 2), r = bridgeDeckGeometry(s, () => 0, true).rail.pos; for (let i = 0; i < r.length; i += 3) { const y = s.at(Math.max(0, Math.min(s.len, -20 - r[i]))).top; assert.ok(r[i + 1] > y && r[i + 1] < y + PARAPET.foot + 0.05, `${r[i + 1]} over ${y}`); }
  const road = B.decks.find((q) => q.id === 7), a = bridgeDeckGeometry(road, () => 0, true), b = bridgeDeckGeometry(road, () => 0); assert.equal(a.rail.pos.length, 0); assert.deepEqual(a.shell.pos, b.shell.pos);
  assert.equal(s.of, d.of);
});

test('no tree grows up through a bridge: not a tall one under it, nor one the photo seems to show on its deck; a bush under a high one and a tree beside it may stay', () => {
  const B = buildBridges({ around: [way(1, { highway: 'primary', bridge: 'yes' }, [[-150, 0], [150, 0]])], local, roads: [street([[0, -150], [0, 150]])], radius: 260 }), d = B.decks.find((q) => !q.ramp), hit = treeInDeck(B.decks), top = d.at(150).top, under = top - DECK_T.road;
  assert.ok(hit(20, 0) && hit(20, d.hw + 0.5) && hit(20, 0, under + 0.1)); assert.ok(!hit(20, 0, under - 0.1) && !hit(20, d.hw + TRUNK + 0.1) && !hit(20, -40)); assert.ok(hit(152, 0, 4), 'nor out of the slope up to it');
  assert.ok(!treeInDeck(B.decks, () => -5)(20, 0, under + 4), 'in a hollow there is more room'); assert.equal(treeInDeck(undefined)(0, 0), false);
});
test('round the featured parks no tree stands in a deck', () => {
  let n = 0, trees = 0; for (const f of ['millstreet', 'denver', 'burnside', 'fdr', 'stvanice', 'madridrio']) { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${f}.json`, import.meta.url)))), lv = assembleLevel({ id: null, name: f, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: {}, around: d.around, terrain: null, lidar: null, radius: 400 }), hit = treeInDeck(lv.bridges.decks); n += lv.bridges.decks.length; for (const t of lv.trees) { trees++; assert.ok(t.fixed || !hit(t.x, t.z, t.h), `${f} ${t.x},${t.z}`); } } assert.ok(n > 50 && trees > 300, `${n} ${trees}`);
});

test('over what looks like a river a bridge rises to its middle, and boats fit under it', () => {
  // banks at 0, water 4 m lower for 110 m; nothing known lies on it
  const river = (x) => (Math.abs(x) > 62 ? 0 : Math.abs(x) < 55 ? -4 : -4 * ((62 - Math.abs(x)) / 7)), at = (base, roads = []) => buildBridges({ around: [way(1, { highway: 'primary', bridge: 'yes', lanes: '2' }, [[-70, 0], [0, 0], [70, 0]])], local, base: (x) => base(x), roads, radius: 400 }).decks.find((d) => !d.ramp);
  const d = at(river), mid = d.at(70); assert.ok(mid.under > 4.9 && mid.under < 6, `${mid.under} m under its middle`); let steep = 0; for (let s = 4; s <= 140; s += 4) steep = Math.max(steep, Math.abs(d.at(s).top - d.at(s - 4).top) / 4); assert.ok(steep < 0.1, `${steep} its steepest`); assert.ok(Math.abs(d.at(0).top) < 0.2 && Math.abs(d.at(140).top) < 0.2, 'level with its banks');
  // a small creek, and a dip with a street in it, get nothing of the kind: as it was
  const creek = at((x) => (Math.abs(x) < 15 ? -4 : 0)); assert.ok(Math.abs(creek.at(70).top) < 0.3, `${creek.at(70).top}`);
});
