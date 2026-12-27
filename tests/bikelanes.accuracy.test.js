// Bike lanes (bikelanes.js): on the side the map says, beside the parked cars, room left for the cars, and moving cars keep out of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STRIP, bikeLanes, kerbs, stripsAt, tintOf, signTriangles, BIKE, SHARROW, ARROW, LONG } from '../src/bikelanes.js';
import { parkingSides, CAR } from '../src/streetscape.js';
import { realHalfWidth, roadHalfWidth, REAL, levelOff, LEVEL } from '../src/streets.js';
import { roadNet, at } from '../src/drive.js';
import { Scene3D } from '../src/render.js';

const T = (o) => ({ highway: 'residential', ...o }), no = { 'parking:both': 'no' };
const road = (tags, hw, pts) => ({ tags, hw, pts: pts.map(([x, z]) => ({ x, z })) });
const build = (roads, geo = {}) => { const L = { kids: [], add(...o) { this.kids.push(...o); } }; Scene3D.prototype.buildRoads.call({ world: { size: 200, base: () => 0 }, L }, { roads, region: 'world', ...geo }); return L.kids; };
const across = (m) => { const p = m.geometry.attributes.position, z = []; for (let i = 0; i < p.count; i++) z.push(p.getZ(i)); return [Math.min(...z), Math.max(...z)]; };

test('the side, and the way they are ridden, are what the map says, where they drive on the right and on the left', () => {
  const two = bikeLanes(T({ cycleway: 'lane', ...no }), 5); assert.ok(two.left && two.right); assert.equal(two.right.dir, 1); assert.equal(two.left.dir, -1);
  const uk = bikeLanes(T({ cycleway: 'lane', ...no }), 5, true); assert.equal(uk.left.dir, 1); assert.equal(uk.right.dir, -1);
  const one = bikeLanes(T({ cycleway: 'lane', oneway: 'yes', ...no }), 4); assert.ok(one.right && !one.left && one.right.dir === 1); const back = bikeLanes(T({ cycleway: 'lane', oneway: '-1', ...no }), 4); assert.ok(back.left && !back.right && back.left.dir === -1);
  const left = bikeLanes(T({ cycleway: 'lane', oneway: 'yes', ...no }), 4, true); assert.ok(left.left && !left.right && left.left.dir === 1);
  const against = bikeLanes(T({ cycleway: 'opposite_lane', oneway: 'yes', ...no }), 4); assert.ok(against.left && !against.right && against.left.dir === -1);
  const r = bikeLanes(T({ 'cycleway:right': 'lane', 'cycleway:left': 'no', ...no }), 5); assert.ok(r.right && !r.left); assert.ok(bikeLanes(T({ 'cycleway:both': 'lane', oneway: 'yes', ...no }), 5).left);
  for (const v of ['no', 'track', 'separate', 'share_busway', undefined]) { const b = bikeLanes(T({ cycleway: v, ...no }), 5); assert.ok(!b.left && !b.right && !b.shared, v); } assert.ok(bikeLanes(T({ cycleway: 'shared_lane' }), 5).shared); assert.equal(bikeLanes(T({ 'cycleway:right': 'soft_lane', ...no }), 5).right.soft, true);
  assert.equal(stripsAt(T({ cycleway: 'lane' })), 2); assert.equal(stripsAt(T({ cycleway: 'lane', oneway: 'yes' })), 1); assert.equal(stripsAt(T({ 'cycleway:right': 'lane' })), 1); assert.equal(stripsAt(T({})), 0);
});

test('it lies beside the parked cars, never under them, and leaves the cars their room', () => {
  for (const ow of ['no', 'yes']) for (const lanes of ['1', '2']) for (const p of ['lane', 'no', undefined]) for (const c of [{ cycleway: 'lane' }, { 'cycleway:both': 'lane' }, { 'cycleway:right': 'lane' }]) for (let hw = 2.5; hw < 9; hw += 0.31) {
    const t = T({ oneway: ow, lanes, ...c, ...(p ? { 'parking:both': p } : {}) }), b = bikeLanes(t, hw), park = parkingSides(t, hw), k = kerbs(t, hw);
    for (const s of ['left', 'right']) if (b[s]) { const q = b[s]; assert.ok(q.b - q.a >= 1.08 && q.b - q.a <= STRIP.most, `${q.b - q.a}`); assert.ok(q.b <= hw - (park[s] ? CAR.wid + 0.25 : STRIP.gutter) + 1e-9, 'not under a car, not in the gutter'); assert.equal(q.car, park[s]); assert.ok(Math.abs(k[s] - (hw - q.a)) < 1e-9); }
    if (b.left || b.right) assert.ok(2 * hw - k.left - k.right >= (ow === 'yes' ? 2.7 : 5) - 0.1, `${hw}: ${2 * hw - k.left - k.right}`);
  }
  // cars the map doesn't tell of make room for a lane it does; those it tells of stay
  const t = T({ cycleway: 'lane' }); assert.deepEqual(parkingSides(t, 4.3), { left: false, right: false }); assert.ok(bikeLanes(t, 4.3).left && bikeLanes(t, 4.3).right); assert.deepEqual(parkingSides({ ...t, 'parking:both': 'lane' }, 4.3), { left: true, right: true }); assert.deepEqual(parkingSides(T({}), 4.3), { left: true, right: true });
  assert.deepEqual(parkingSides(t, 7), { left: true, right: true }, 'room for all of it');
});

test('a street with bike lanes is that much wider; made towns and streets with a width keep theirs', () => {
  const a = T({ lanes: '2', ...no }); assert.ok(Math.abs(realHalfWidth({ ...a, highway: 'tertiary', cycleway: 'lane' }, 'world') - (2 * REAL.lane + 2 * REAL.bike) / 2) < 1e-9); assert.equal(realHalfWidth({ ...a, cycleway: 'lane', width: '8' }, 'na'), 4); assert.equal(realHalfWidth({ ...a, cycleway: 'lane' }, null), roadHalfWidth(a));
  const roads = [road({ name: 'A' }, 5, [[0, 0], [40, 0]]), road({ name: 'A' }, 4.4, [[40, 0], [80, 2]]), road({ name: 'A' }, 3, [[80, 2], [120, 2]]), road({ name: 'B' }, 3.2, [[120, 2], [160, 2]])]; levelOff(roads); assert.deepEqual(roads.map((r) => r.hw), [4.4, 4.4, 3, 3.2]); assert.ok(LEVEL.most < 1);
});

test('moving cars keep out of it', () => {
  for (const left of [false, true]) for (const [tags, hw] of [[{ highway: 'secondary', cycleway: 'lane', ...no }, 5], [{ highway: 'secondary', cycleway: 'lane', 'parking:both': 'lane' }, 7], [{ highway: 'tertiary', cycleway: 'lane', oneway: 'yes', ...no }, 3.4]]) {
    const net = roadNet([road(tags, hw, [[-90, 0], [0, 0], [90, 0]]), road({ highway: 'secondary' }, 5, [[0, -90], [0, 0], [0, 90]])], { R: 88, left }), b = bikeLanes(tags, hw, left); let n = 0;
    for (const arc of net.arcs) if (arc.way.tags === tags) { const q = at(arc.lane || arc.tr, (arc.lane || arc.tr).len / 2); n++; if (b.right) assert.ok(q.z + CAR.wid / 2 <= b.right.a + 0.05, `${q.z}`); if (b.left) assert.ok(q.z - CAR.wid / 2 >= -b.left.a - 0.05, `${q.z}`); } assert.ok(n >= 2, `${n}`);
  }
});

test('drawn: the line, the bicycles, and the color of the country', () => {
  const t = { highway: 'residential', 'cycleway:right': 'lane', ...no }, r = [road(t, 5, [[-80, 0], [80, 0]])], b = bikeLanes(t, 5).right, plain = build(r), nl = build(r, { pave: 'tegels' }), name = (l, n) => l.find((m) => m.name === n);
  const white = plain[1]; const [lo, hi] = across(white); assert.ok(lo >= b.a - 0.061 && hi <= b.b, `${lo} ${hi}: on the right`); assert.ok(!name(plain, 'bikes-red')); const red = name(nl, 'bikes-red'), [z0, z1] = across(red); assert.ok(z0 > b.a && z1 < b.b && z1 - z0 > 1.2); assert.equal(red.material.blending, 4); assert.equal(red.material.depthWrite, false);
  // in America only before a crossing
  const cross = road({ highway: 'primary', lanes: '2' }, 5, [[0, -80], [0, 0], [0, 80]]), us = build([road(t, 5, [[-80, 0], [0, 0], [80, 0]]), cross], { region: 'na' }), g = name(us, 'bikes-green'), p = g.geometry.attributes.position; let most = 0, least = 99; for (let i = 0; i < p.count; i++) { most = Math.max(most, Math.abs(p.getX(i))); least = Math.min(least, Math.abs(p.getX(i))); } assert.ok(least >= 5 && most < 5 + STRIP.near + 3, `${least} to ${most}`);
  assert.deepEqual(tintOf({ color: 'blue' }, { region: 'na' }), { color: 'blue', all: true }); assert.equal(tintOf({ plain: true }, { pave: 'tegels' }), null); assert.equal(tintOf({}, {}), null);
  assert.equal(build([road({ ...t, surface: 'sett' }, 5, [[-80, 0], [80, 0]])]).length, 1, 'no paint on stone');
});

test('the signs lie face up, the right way round for who rides toward them', () => {
  for (const S of [BIKE, SHARROW, ARROW]) for (const a of [0, 1, 2.5, 4]) {
    const dx = Math.cos(a), dz = Math.sin(a), t = signTriangles(S, { x: 3, z: 4 }, dx, dz); assert.equal(t.length, S.length * 6); assert.ok(S.length < 32);
    for (let i = 0; i < t.length; i += 3) { const [p, q, r] = [t[i], t[i + 1], t[i + 2]]; assert.ok((q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0, 'up'); }
    const v = t.map(([x, z]) => (x - 3) * dx + (z - 4) * dz), u = t.map(([x, z]) => -(x - 3) * dz + (z - 4) * dx); assert.ok(Math.max(...u) - Math.min(...u) <= 1.12, 'narrower than the lane'); assert.ok(Math.max(...v) - Math.min(...v) < 2.6);
  }
  // the handlebar is at the rider's right (it rides to the right), and an arrow points ahead
  const up = signTriangles([[0, 0.62, 0, 1.12, 0.09]], { x: 0, z: 0 }, 0, 1), top = Math.max(...up.map((q) => q[1])); assert.ok(Math.abs(top - 1.12 * LONG) < 1e-9);
});
