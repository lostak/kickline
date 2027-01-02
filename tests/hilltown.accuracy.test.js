// Fogline Heights (src/hilltown.js, made.js, bayview.js): the land is as steep and as level as it says, houses stand clear of the
// streets, the hill can be ridden from top to bottom and throws you at the crossings when you are fast (hill.js crests), and
// none of it needs a network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parkGoals, checkGoals } from '../src/daily.js';
import { TOWN, landAt, farAt, townPlan, townElements, farTown, bayShape, buildTown } from '../src/hilltown.js';
import { MADE, madePlace } from '../src/made.js';
import { BRIDGE, LIGHT, bridgePlan, lampOf, lightAt } from '../src/bayview.js';
import { stepTreads, TREAD } from '../src/landlook.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { HILL, CREST, crests } from '../src/hill.js';
import { inWater } from '../src/water.js';
import { gradeOf, STOREY } from '../src/facade.js';
import { pointInPoly } from '../src/geo.js';
import { offlineGroups } from '../src/appmode.js';
import { buildSpots } from '../src/world.js';

let made; const town = () => made || (made = buildTown());

test('the land: level across every street, steep between them, and no steps in it', () => {
  const { streets: S, heights: H, main: x } = TOWN, side = landAt(x, S[0]) - H[0];
  S.forEach((z, i) => { for (const d of [-5, 0, 5]) if (S[i] + d < S.at(-1)) assert.ok(Math.abs(landAt(0, z + d) - H[i]) < 0.02, `street ${i} at ${d}: ${landAt(0, z + d)}`); });
  for (let i = 0; i < S.length - 1; i++) { let top = 0; for (let z = S[i]; z < S[i + 1]; z++) top = Math.max(top, landAt(0, z) - landAt(0, z + 1)); if (H[i] - H[i + 1] > 9) assert.ok(top > 0.15 && top < 0.36, `block ${i}: ${top}`); }
  let jump = 0; for (let a = -1290; a < 1290; a += 7) for (let b = -1290; b < 1290; b += 7) if (Math.hypot(a, b) < 1290) jump = Math.max(jump, Math.abs(farAt(a, b) - farAt(a + 0.5, b)), Math.abs(farAt(a, b) - farAt(a, b + 0.5))); assert.ok(jump < 0.75, `${jump} m in half a meter`);
  for (let a = 0; a < 6.28; a += 0.1) assert.equal(farAt(Math.cos(a) * 299, Math.sin(a) * 299), landAt(Math.cos(a) * 299, Math.sin(a) * 299)); assert.ok(Math.abs(side) < 2);
});

test('the plan: every time the same, no house on a street, on another house or on the steps', () => {
  const p = townPlan(); assert.deepEqual(townPlan(), p); assert.ok(p.buildings.length > 450, `${p.buildings.length}`);
  const box = (b) => [b.pts[0].x, b.pts[2].x, b.pts[0].z, b.pts[2].z], B = p.buildings.map(box);
  for (const r of p.roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], c = r.pts[i]; for (let t = 0; t <= 1; t += 0.05) { const x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t, m = r.width / 2 + 1.5; for (const q of B) assert.ok(x + m < q[0] || x - m > q[1] || z + m < q[2] || z - m > q[3], `a house at ${q} on the street at ${x},${z}`); } }
  for (let i = 0; i < B.length; i++) for (let j = 0; j < i; j++) assert.ok(B[i][0] >= B[j][1] - 1e-6 || B[j][0] >= B[i][1] - 1e-6 || B[i][2] >= B[j][3] - 1e-6 || B[j][2] >= B[i][3] - 1e-6, `${B[i]} | ${B[j]}`);
  for (const t of p.trees) assert.ok(!p.buildings.some((b) => pointInPoly(t.x, t.z, b.pts)), `a tree in a house at ${t.x},${t.z}`);
  for (const b of farTown().buildings) assert.ok(b.pts.every((q) => Math.hypot(q.x, q.z) > TOWN.radius && q.z < TOWN.shore), 'only past the edge, and on land');
  const ids = townElements(p).map((e) => e.id); assert.equal(new Set(ids).size, ids.length);
});

test('the place: a park on a level terrace, the bay at the bottom and nowhere else, and a start you can stand on', () => {
  const L = town(), w = L.world, { park: k } = TOWN; assert.equal(L.spot.id, 'fogline'); assert.equal(L.buildings.length, townPlan().buildings.length);
  for (const [x, z] of [[0, 0], [k.x - 2, k.z - 2], [2 - k.x, k.z - 2]]) assert.ok(Math.abs(w.natural(x, z)) < 0.01, `${x},${z}`);
  for (const r of L.roads) for (const p of r.pts) assert.ok(w.water(p.x, p.z) < 0, `the street at ${p.x},${p.z} is dry`);
  assert.ok(w.water(0, TOWN.shore + 12) > 5 && w.water(0, TOWN.shore - 12) < -5); const y = w.height(0, TOWN.shore + 15); assert.ok(inWater(w, { x: 0, y, z: TOWN.shore + 15 })); assert.ok(y < w.height(0, TOWN.shore - 6) - 0.2);
  const s = L.spot.start, idle = createSkater(w, s); for (let i = 0; i < 1200; i++) step(w, idle, emptyInput(), 1 / 120); assert.ok(Math.hypot(idle.pos.x - s.x, idle.pos.z - s.z) < 1, 'nobody rolls off before they push'); assert.ok(Math.abs(w.height(s.x, s.z) - w.natural(s.x, s.z)) < 0.05); assert.equal(L.spot.gates.length, TOWN.streets.length - 1); for (const [x, z] of L.spot.gates) assert.ok(Math.abs(w.height(x, z) - w.natural(x, z)) < 0.05);
  assert.ok(L.surround.water.share > 0.05 && L.surround.water.share < 0.4); assert.ok(Math.abs(bayShape().polys[0].rings[0].pts[0].x) > TOWN.far);
  const near = farTown(800); assert.ok(near.buildings.length < farTown().buildings.length && near.buildings.every((b) => b.pts.every((q) => Math.hypot(q.x, q.z) < 800)), 'less of it for a small phone');
});

// down the main avenue: keeping to its lane, sliding when it shakes until it stops
function ride(tucked, cap = 99) {
  const L = town(), w = L.world, st = L.spot.start, s = createSkater(w, st), out = { t: 0, top: 0, hops: [], gates: 0, ev: [] }; let slide = false, up = 0;
  for (; out.t < 90 && s.pos.z < TOWN.streets.at(-1) - 1; out.t += 1 / 120) {
    const wob = s.hill ? s.hill.wob : 0, v = Math.hypot(s.vel.x, s.vel.z); slide = wob > HILL.warn || (slide && wob > 0.03) || v > cap;
    out.ev.push(...step(w, s, { ...emptyInput(), steer: Math.max(-1, Math.min(1, s.yaw * 3 - (st.x - s.pos.x) * 0.3)), ...(slide ? { slide: true } : { push: tucked || v < 5 }) }, 1 / 120)); out.top = Math.max(out.top, v);
    if (!s.grounded) up += 1 / 120; else if (up) { if (up > 0.2) out.hops.push(up); up = 0; }
    const g = L.spot.gates[out.gates]; if (g && Math.hypot(s.pos.x - g[0], s.pos.z - g[1]) < 2.8) out.gates++;
    if (s.bail > 0) break;
  }
  return { ...out, s };
}
test('bombing it: from the top to the water on your feet, through every gate, in the air at the crossings', () => {
  const r = ride(true); assert.ok(!(r.s.bail > 0), r.ev.filter((e) => e.type === 'bail').map((e) => e.reason).join()); assert.ok(r.s.pos.z > 212 && r.gates === 7, `${r.s.pos.z}, ${r.gates} gates`);
  assert.ok(r.top > 20 && r.top < 32, `${r.top} m/s`); assert.ok(r.t > 14 && r.t < 30, `${r.t} s`); assert.ok(r.hops.length >= 3 && r.hops.every((h) => h > 0.3 && h < 1.4), r.hops.map((h) => h.toFixed(2)).join());
  const slow = ride(false, 9); assert.equal(slow.hops.length, 0, 'taken slowly, the wheels stay down'); assert.ok(slow.s.pos.z > 212);
});

test('leaving the ground: over a brow only, only fast, only on a hill', () => {
  const world = (f) => ({ height: (x, z) => f(z) }), at = (v, more = {}) => ({ hill: {}, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: v }, ...more }), brow = world((z) => (z < 0.5 ? 0 : -0.25 * (z - 0.5)));
  assert.ok(crests(brow, at(18), 12.5)); assert.ok(!crests(brow, at(CREST.from - 0.1), 12.5)); assert.ok(!crests(brow, at(18, { hill: null }), 12.5)); assert.ok(!crests(brow, at(18, { powerslide: true }), 12.5));
  assert.ok(!crests(world(() => 0), at(25), 12.5)); assert.ok(!crests(world((z) => -0.12 * Math.sin(z * 2) ** 2), at(20), 12.5), 'a rough road'); assert.ok(!crests(world((z) => (z > 2 && z < 3 ? -2 : 0)), at(20), 12.5), 'a hole');
  const s = { ...at(20), vel: { x: 0, y: -5, z: 20 } }; assert.ok(!crests(world((z) => -0.25 * z), s, 12.5), 'on an even slope the wheels stay down');
});

test('houses on a hill: the ground floor is level with the sidewalk by the door, never higher than the house allows', () => {
  const ring = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 8 }, { x: 0, z: 8 }], front = (mid, e) => e.nx < -0.9 || (mid.x < 0.01), base = (x, z) => -0.25 * z;
  assert.ok(Math.abs(gradeOf(ring, 10, front, base) - 1) < 1e-9); assert.equal(gradeOf(ring, 10, front, () => 3), 0); assert.equal(gradeOf(ring, 10, () => false, base), 0); assert.ok(Math.abs(gradeOf(ring, STOREY + 0.6, front, base) - 0.6) < 1e-9);
});

test('what is only looked at: steps that follow the slope, and a bridge that holds together', () => {
  const g = (x, z) => landAt(x, z), f = townPlan().steps[1], T = stepTreads(f.pts, g), len = Math.abs(f.pts.at(-1).z - f.pts[0].z); assert.ok(Math.abs(T.reduce((n, t) => n + t.d, 0) - len) < 0.01);
  for (let i = 1; i < T.length; i++) assert.ok(Math.abs(T[i].y - T[i - 1].y) <= TREAD.rise * 1.6 + 0.05, `${T[i].y - T[i - 1].y}`); for (const t of T) assert.ok(Math.abs(t.y - g(t.x, t.z)) < 1e-9 && t.d >= Math.min(TREAD.least, t.d));
  const { boxes, cable } = bridgePlan(), L = BRIDGE.z1 - BRIDGE.z0; for (const t of BRIDGE.towers) assert.ok(Math.abs(cable(t) - (BRIDGE.tall - 2)) < 0.01); for (let t = 0; t <= 1; t += 0.01) assert.ok(cable(t) > BRIDGE.deck, 'the cable never hangs under the deck');
  assert.ok(boxes.length < 400 && boxes.every((b) => [b.x, b.y, b.z, b.w, b.h, b.d].every(Number.isFinite) && b.h > 0)); assert.ok(farAt(BRIDGE.x, BRIDGE.z0) > TOWN.water && farAt(BRIDGE.x, BRIDGE.z0 + L) > TOWN.water, 'from shore to shore');
});

test('on the menu everywhere, first of the fun maps in the app, and no name is taken twice', async () => {
  const g = offlineGroups([...MADE, ...buildSpots()]); assert.match(g.fun[0].id, /^town-\d+$/); assert.equal(g.fun[1].id, 'fogline'); assert.ok(!g.parks.some((p) => p.id === 'fogline')); assert.ok(!buildSpots().some((s) => madePlace(s.id))); assert.equal(madePlace('harbor-plaza'), null);
  for (const m of MADE) { assert.ok(m.name && m.kind && m.blurb && !/\b[A-Z] key\b|press/i.test(m.blurb)); assert.equal(typeof await m.load(), 'function'); }
});

test('the light: off by day, once round in ten seconds, one flash each time', () => {
  assert.equal(lampOf(0.7), 0); assert.equal(lampOf(0.3), 0); assert.ok(lampOf(0.03) > 0.9); let n = 0, on = 0, was = 0; for (let t = 0; t < LIGHT.turn * 6; t += 0.05) { const f = lightAt(t).flash; if (f > 0.5 && was <= 0.5) n++; if (f > 0.05) on++; was = f; } assert.equal(n, 6); assert.ok(on * 0.05 / 6 < 2.2, `${on * 0.05 / 6} s of ten`);
});
test('a star for bombing a hill in Fogline: asked for there, and the ride down earns it', () => {
  const g = parkGoals('city:fogline', 8000).goals.find((x) => x.type === 'trick'); assert.equal(g.label, 'Bomb a hill');
  const r = ride(true); for (let t = 0; t < 6; t += 1 / 120) r.ev.push(...step(town().world, r.s, { ...emptyInput(), brake: true }, 1 / 120)); const hits = r.ev.filter((e) => e.type === 'hill' && e.drop > 10); assert.ok(hits.length > 0); const done = {}; assert.deepEqual(checkGoals(parkGoals('city:fogline', 8000), done, { kind: 'trick', name: hits[0].name }, 0), ['trick']); assert.ok(done.trick);
  const no = {}; assert.deepEqual(checkGoals(parkGoals('city:fogline', 8000), no, { kind: 'trick', name: 'Kickflip' }, 0), []);
  assert.equal(parkGoals('city:dryfork', 8000).goals.find((x) => x.type === 'trick').label.startsWith('Land'), true);
});
