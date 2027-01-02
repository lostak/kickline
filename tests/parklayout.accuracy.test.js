// Real park layouts: mapped ramps, bowls, stairs and rails must sit where, and as big as, OpenStreetMap says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPark, orientedBox, wayShape } from '../src/parkgen.js';
import { World, turned, wedge, featureHeight, polySdf } from '../src/world.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { makeFrame } from '../src/geo.js';

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);
const rect = { cx: 0, cz: 0, w: 60, d: 40 };
const deg = (d) => (d * Math.PI) / 180;
const along = (x, z, ang, u, v = 0) => ({ x: x + u * Math.cos(ang) - v * Math.sin(ang), z: z + u * Math.sin(ang) + v * Math.cos(ang) });
const box = (cx, cz, w, d, ang) => {
  const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => along(cx, cz, ang, u, v));
  return [...pts, pts[0]];                         // OSM areas repeat the first node at the end
};
const park = (mapped, extra = {}) => {
  const p = buildPark({ seed: 7, rect, mapped, equipment: [], ...extra });
  return { ...p, world: new World([{ id: 's', features: p.features, rails: p.rails, bounds: p.bounds }], { size: 100 }) };
};

test('turned(): a wedge built in its own frame is evaluated at its real angle', () => {
  const f = turned(wedge(-2, 2, -1, 1, 'x', 0, 1), 10, 5, deg(90));      // now rises toward +z
  near(featureHeight(f, 10, 5 - 2 + 0.001), 0, 0.01, 'low end');
  near(featureHeight(f, 10, 5), 0.5, 0.01, 'middle');
  near(featureHeight(f, 10, 5 + 1.999), 1, 0.01, 'high end');
  assert.equal(featureHeight(f, 10 + 1.5, 5), null, 'outside its width');
});

test('polySdf: negative inside a concave outline, positive outside, 0 on the edge', () => {
  const L = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 4 }, { x: 4, z: 4 }, { x: 4, z: 10 }, { x: 0, z: 10 }];
  near(polySdf(L, 2, 2), -2, 1e-9, 'inside');
  near(polySdf(L, 7, 7), 3, 1e-9, 'in the notch (outside)');
  near(polySdf(L, 12, 12), Math.hypot(2, 8), 1e-9, 'past the outer corner (nearest is the (10,4) corner)');
  near(polySdf(L, 10, 2), 0, 1e-9, 'edge');
});

test('a mapped rail keeps its real path, angle, kink and tagged height', () => {
  const path = [{ x: -8, z: -6 }, { x: -2, z: -2.5 }, { x: 5, z: -2.5 }];   // kinked, first leg at ~30°
  const p = park([{ kind: 'rail', pts: path, tags: { height: '0.4' } }]);
  const r = p.rails.find((q) => q.kind === 'rail' && q.pts.length === 3);
  assert.ok(r, 'the kinked rail is one 3-point rail');
  r.pts.forEach((q, i) => { near(q[0], path[i].x, 1e-9, 'x'); near(q[2], path[i].z, 1e-9, 'z'); near(q[1], 0.4, 1e-9, 'height'); });
});

test('a mapped ledge at 37° is solid along its real line and nowhere else', () => {
  const ang = deg(37), a = along(-4, 3, ang, 0), b = along(-4, 3, ang, 9);
  const p = park([{ kind: 'ledge', pts: [a, b], tags: { height: '0.5', width: '0.8' } }]);
  for (const u of [0.5, 4.5, 8.5]) {
    const q = along(-4, 3, ang, u);
    near(p.world.height(q.x, q.z), 0.5, 1e-9, `on the ledge at ${u} m`);
    const off = along(-4, 3, ang, u, 0.8);
    near(p.world.height(off.x, off.z), 0, 1e-9, `beside the ledge at ${u} m`);
  }
  const beyond = along(-4, 3, ang, 9.6);
  near(p.world.height(beyond.x, beyond.z), 0, 1e-9, 'past its real end');
  const edges = p.rails.filter((r) => r.kind === 'ledge');
  assert.equal(edges.length, 2, 'both long top edges grind');
  for (const e of edges) near(Math.hypot(e.pts[1][0] - e.pts[0][0], e.pts[1][2] - e.pts[0][2]), 9, 1e-6, 'edge length = real length');
  assert.equal(p.solids.length, 1, 'drawn as one block');
});

test('mapped stairs: real direction, tagged step count and height, handrail down to the bottom', () => {
  // OSM way drawn bottom → top (incline=up), heading +x from (0,0) to (4,0)
  const p = park([{ kind: 'steps', pts: [{ x: 0, z: 0 }, { x: 4, z: 0 }], incline: 'up', tags: { step_count: '6', height: '0.9', width: '2' } }]);
  // the top is at x=4, the bottom at x=0
  const hs = [];
  for (let i = 0; i < 6; i++) hs.push(p.world.height(4 - (i + 0.5) * (4 / 6), 0));
  near(p.world.height(5, 0), 0.9, 1e-3, 'platform at the top = tagged height');
  for (let i = 0; i < 5; i++) near(hs[i], 0.9 - (i + 1) * 0.15, 1e-3, `step ${i + 1}`);
  near(hs[5], 0, 1e-9, 'bottom landing is the ground');
  near(p.world.height(-0.5, 0), 0, 1e-9, 'flat ground past the bottom');
  near(p.world.height(2, 1.4), 0, 1e-9, 'stairs are 2 m wide, not wider');
  assert.equal(p.solids.filter((s) => s.kind === 'step').length, 5);
  const rail = p.rails.find((r) => r.kind === 'rail');
  near(rail.pts[2][0], 0, 1e-9, 'handrail ends at the bottom step');
  near(rail.pts[2][1], 0.85, 1e-9, 'handrail height at the bottom');
  near(rail.pts[1][0], 4, 1e-9, 'handrail kinks at the top step');
});

test('a mapped bowl keeps its real outline and tagged depth', () => {
  // an L-shaped pool, 12 m × 9 m, 2.5 m deep
  const L = [{ x: 0, z: 0 }, { x: 12, z: 0 }, { x: 12, z: 5 }, { x: 5, z: 5 }, { x: 5, z: 9 }, { x: 0, z: 9 }];
  const p = park([{ kind: 'bowl', pts: [...L, L[0]], area: 12 * 5 + 5 * 4, tags: { depth: '2.5' } }]);
  const pool = p.features.find((f) => f.type === 'pool');
  assert.equal(pool.shape, 'mapped');
  assert.ok(p.world.height(2.5, 2.5) < -1.6, `deep inside: ${p.world.height(2.5, 2.5)}`);
  near(p.world.height(8.5, 7), 0, 1e-9, 'the notch of the L is not dug out');
  near(p.world.height(-0.3, 4), 0, 1e-9, 'just outside the outline');
  let deepest = 0;
  for (let x = 0; x <= 12; x += 0.25) for (let z = 0; z <= 9; z += 0.25) deepest = Math.min(deepest, p.world.height(x, z));
  assert.ok(deepest >= -2.5 - 1e-6 && deepest < -2.2, `deepest point ${deepest} reaches toward, never past, the tagged 2.5 m`);
  const coping = p.rails.find((r) => r.kind === 'coping');
  assert.equal(coping.pts.length, 6, 'coping follows the 6 mapped corners');
  assert.ok(coping.loop);
});

test('a mapped quarter at 20° has its real width and faces the middle of the park', () => {
  const ang = deg(20);
  const pts = box(22, 4, 10, 5, ang);              // 10 m wide, 5 m deep, near the +x edge
  const p = park([{ kind: 'quarter', pts, tags: {} }]);
  // walking from the park centre toward it the ground rises, then the deck is flat at the top
  const dir = along(0, 0, ang + Math.PI / 2, 0);   // short axis
  const out = (22 * Math.cos(ang + Math.PI / 2) + 4 * Math.sin(ang + Math.PI / 2)) >= 0 ? 1 : -1;   // away from the centre
  void dir;
  const at = (u, v) => { const q = along(22, 4, ang, v, u * out); return p.world.height(q.x, q.z); };
  assert.ok(at(-2.4, 0) < at(-1, 0) && at(-1, 0) < at(0, 0), `rises away from the middle: ${at(-2.4, 0)} ${at(-1, 0)} ${at(0, 0)}`);
  near(at(2.3, 0), 2.2, 1e-6, 'deck at full height on the far side');
  assert.ok(at(0, 4.8) > 0, 'still ramp near the end of its 10 m width');
  near(at(0, 5.3), 0, 1e-9, 'nothing past its real width');
  const coping = p.rails.find((r) => r.kind === 'coping');
  near(Math.hypot(coping.pts[1][0] - coping.pts[0][0], coping.pts[1][2] - coping.pts[0][2]), 10 - 0.6, 1e-6, 'coping spans the width');
});

test('a mapped half-pipe uses its real length: two copings facing each other', () => {
  const pts = box(-5, -5, 14, 7, deg(-15));
  const p = park([{ kind: 'halfpipe', pts, tags: { height: '1.5' } }]);
  const cop = p.rails.filter((r) => r.kind === 'coping' && r.pts.every((q) => Math.hypot(q[0] + 5, q[2] + 5) < 9));
  assert.equal(cop.length, 2);
  for (const c of cop) for (const q of c.pts) near(q[1], 1.5, 1e-9, 'coping at the tagged height');
  const mid = (c) => [(c.pts[0][0] + c.pts[1][0]) / 2, (c.pts[0][2] + c.pts[1][2]) / 2];
  const [a, b] = cop.map(mid);
  near(Math.hypot(a[0] - b[0], a[1] - b[1]), 14 - 2 * 1.5, 1e-6, 'lip to lip = length minus the two decks');
  near(p.world.height(-5, -5), 0, 1e-9, 'flat bottom in the middle');
});

test('mapped funbox and bank follow their outline and angle', () => {
  const fb = box(-15, 10, 8, 4, deg(50));
  const bank = box(-20, -12, 6, 3, 0);
  const p = park([{ kind: 'funbox', pts: fb, tags: { height: '0.6' } }, { kind: 'ramp', pts: bank, tags: { height: '1' } }]);
  near(p.world.height(-15, 10), 0.6, 1e-9, 'funbox top');
  const end = along(-15, 10, deg(50), 3.95);
  assert.ok(p.world.height(end.x, end.z) < 0.1, 'funbox ramps down to the ground at its real end');
  const off = along(-15, 10, deg(50), 0, 2.3);
  near(p.world.height(off.x, off.z), 0, 1e-9, 'not wider than mapped');
  // the bank rises away from the park centre (toward -x here)
  assert.ok(p.world.height(-22.9, -12) > 0.9 && p.world.height(-17.1, -12) < 0.1, 'bank rises toward the park edge');
});

test('a park mapped in detail gets nothing invented, and its listed equipment is not doubled', () => {
  const mapped = [
    { kind: 'rail', pts: [{ x: -10, z: 0 }, { x: -2, z: 0 }], tags: {} },
    { kind: 'ledge', pts: [{ x: 0, z: 8 }, { x: 8, z: 8 }], tags: {} },
    { kind: 'bowl', pts: [...box(15, -8, 8, 6, 0)], area: 48, tags: {} },
  ];
  const p = buildPark({ seed: 3, rect, mapped, equipment: ['bowl', 'rail', 'quarter'] });
  assert.equal(p.placed.filter((x) => x.src === 'gen').length, 0, 'no improvised features');
  assert.equal(p.features.filter((f) => f.type === 'pool').length, 1, 'the listed bowl is the mapped one');
  assert.deepEqual(p.placed.filter((x) => x.src === 'inventory').map((x) => x.kind), ['quarter'], 'only the unmapped listed item is added');
  assert.equal(p.quality, 'mapped');
});

test('helpers: oriented box of a rotated rectangle, closed ways', () => {
  const ob = orientedBox(box(3, -2, 10, 4, deg(25)).slice(0, -1));
  near(ob.w, 10, 1e-6, 'long side'); near(ob.d, 4, 1e-6, 'short side');
  near(ob.cx, 3, 1e-6, 'cx'); near(ob.cz, -2, 1e-6, 'cz');
  near(Math.abs(Math.cos(ob.ang - deg(25))), 1, 1e-9, 'angle');
  assert.equal(wayShape(box(0, 0, 2, 2, 0)).closed, true);
  assert.equal(wayShape([{ x: 0, z: 0 }, { x: 1, z: 0 }]).closed, false);
});

test('assembleLevel: angled real features end up in the world and are drawn', () => {
  const LAT = 39.75, LON = -105, f = makeFrame(LAT, LON, 0);
  const geo = (p) => f.toGeo(p.x, p.z);
  const ring = [[-30, -20], [30, -20], [30, 20], [-30, 20], [-30, -20]].map(([x, z]) => geo({ x, z }));
  const ang = deg(33), a = along(-5, 5, ang, 0), b = along(-5, 5, ang, 8);
  const around = [
    { type: 'way', id: 1, tags: { skatepark: 'ledge', height: '0.5' }, geometry: [geo(a), geo(b)] },
    { type: 'way', id: 2, tags: { highway: 'steps', step_count: '4' }, geometry: [geo({ x: 10, z: -10 }), geo({ x: 13, z: -10 })] },
    { type: 'way', id: 3, tags: { skatepark: 'bowl', depth: '2' }, geometry: box(-15, -8, 9, 7, deg(10)).map(geo) },
  ];
  const lv = assembleLevel({ id: 'way/9', name: 'Real Park', lat: LAT, lon: LON, ring, parkTags: {}, around, terrain: null, lidar: null });
  assert.equal(lv.quality, 'mapped');
  const m = lv.frame.toLocal(geo(along(-5, 5, ang, 4)).lat, geo(along(-5, 5, ang, 4)).lon);
  near(lv.world.height(m.x, m.z), 0.5, 1e-6, 'ledge where it is mapped');
  assert.ok(lv.streets.some((s) => s.kind === 'step'), 'stairs drawn');
  assert.ok(lv.streets.some((s) => s.kind === 'ledge' && Math.abs(s.h - 0.5) < 1e-9), 'ledge drawn');
  const c = lv.frame.toLocal(geo({ x: -15, z: -8 }).lat, geo({ x: -15, z: -8 }).lon);
  assert.ok(lv.world.height(c.x, c.z) < -1.4, 'bowl dug where it is mapped');
});
