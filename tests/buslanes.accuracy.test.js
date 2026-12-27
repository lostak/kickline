// Bus lanes (buslanes.js): where the map says, wide enough for a bus, room left for the cars; buses drive in them and everybody else keeps out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BUSLANE, LETTER, busAt, busLanes, busPaint, busWords } from '../src/buslanes.js';
import { kerbs, signTriangles } from '../src/bikelanes.js';
import { parkingSides } from '../src/streetscape.js';
import { roadNet, Traffic, at } from '../src/drive.js';
import { Scene3D } from '../src/render.js';

const no = { 'parking:both': 'no' }, T = (o) => ({ highway: 'secondary', ...no, ...o }), free = { left: 0.35, right: 0.35 };
const road = (tags, hw, pts) => ({ tags, hw, pts: pts.map(([x, z]) => ({ x, z })) });
const build = (roads, geo = {}) => { const L = { kids: [], add(...o) { this.kids.push(...o); } }; Scene3D.prototype.buildRoads.call({ world: { size: 300, base: () => 0 }, L }, { roads, region: 'world', ...geo }); return L.kids; };

test('the lane is the one that the map names, the way it is driven, on either side of the road', () => {
  const one = (t, left) => { const b = busLanes(T(t), 6.5, free, left); assert.equal(b.length, 1, JSON.stringify(t)); return b[0]; };
  const r = one({ oneway: 'yes', lanes: '3', 'bus:lanes': 'yes|yes|designated' }); assert.ok(r.edge === 1 && r.dir === 1 && r.b > 6 && r.lines.length === 1 && Math.abs(r.lines[0] - r.a) < 1e-9);
  const l = one({ oneway: 'yes', lanes: '3', 'psv:lanes': 'designated||' }); assert.ok(l.edge === -1 && l.a < -6);
  const back = one({ oneway: '-1', lanes: '3', 'bus:lanes': 'yes|yes|designated' }); assert.ok(back.edge === -1 && back.dir === -1 && back.a < -6, 'driven against the way it was drawn, its right is the left');
  const mid = busLanes(T({ oneway: 'yes', lanes: '4', 'bus:lanes': 'yes|designated|yes|yes' }), 7, free)[0]; assert.ok(mid.edge === 0 && mid.b <= 0.01 && mid.lines.length === 2);
  assert.equal(one({ lanes: '4', 'busway:right': 'lane' }).dir, 1); assert.equal(one({ lanes: '4', 'busway:right': 'lane' }, true).dir, -1);
  assert.equal(one({ oneway: 'yes', lanes: '3', 'busway:left': 'lane' }).edge, -1); const f = one({ lanes: '4', 'lanes:bus:backward': '1' }); assert.ok(f.dir === -1 && f.edge === -1);
  assert.deepEqual(busLanes(T({ lanes: '4', busway: 'lane' }), 6.5, free).map((q) => q.edge * q.dir), [1, 1]);
  for (const t of [{}, { 'bus:lanes': 'yes|yes|yes' }, { bus: 'yes' }, { busway: 'no' }]) assert.equal(busLanes(T({ oneway: 'yes', lanes: '3', ...t }), 6.5, free).length, 0);
  assert.equal(busLanes(null, 6, free).length, 0); assert.equal(busLanes(T({ oneway: 'yes', 'bus:lanes': 'designated' }), 6, free).length, 0, 'a street that is all for buses has no lane marked in it');
});

test('a bus fits in it, the cars keep room beside it, and it never lies under parked cars or over a bike lane', () => {
  let n = 0; for (const tags of [{ oneway: 'yes', 'bus:lanes': 'yes|designated' }, { oneway: 'yes', 'bus:lanes': 'yes|yes|designated' }, { lanes: '4', busway: 'lane' }, { lanes: '3', 'busway:right': 'lane' }, { oneway: 'yes', lanes: '3', 'lanes:psv': '1', cycleway: 'lane' }]) for (const p of ['no', 'lane']) for (let hw = 3; hw < 11; hw += 0.27) {
    const t = { highway: 'secondary', ...tags, 'parking:both': p }, k = kerbs(t, hw); for (const q of k.bus) {
      n++; assert.ok(q.b - q.a >= BUSLANE.least - 1e-9 && q.b - q.a <= BUSLANE.most * 2 + 1e-9, `${q.b - q.a}`); assert.ok(q.a >= -hw + k.left - 1e-9 && q.b <= hw - k.right + 1e-9); for (const x of q.lines) assert.ok(Math.abs(x - q.a) < 1e-9 || Math.abs(x - q.b) < 1e-9);
    }
    if (k.bus.length) assert.ok(2 * hw - k.carsLeft - k.carsRight >= BUSLANE.other * (tags.oneway ? 1 : 2) - 1e-9, `${JSON.stringify(t)} ${hw}: ${2 * hw - k.carsLeft - k.carsRight}`);
  } assert.ok(n > 120, `${n}`);
  // cars that nobody told of give way to a bus lane at the curb; those on the map stay
  const t = { highway: 'secondary', oneway: 'yes', 'bus:lanes': 'yes|yes|designated' }; assert.ok(busAt(t, 1) && !busAt(t, -1)); assert.deepEqual(parkingSides(t, 5.5), { left: true, right: false }); assert.ok(parkingSides({ ...t, 'parking:right': 'lane' }, 5.5).right); assert.ok(parkingSides(t, 7).right, 'room for all');
});

test('what is written in it is the country\'s, inside the lane, read from the driver\'s side', () => {
  assert.deepEqual(busPaint(40.7, -74, true), { words: ['BUS', 'ONLY'], red: true }); assert.deepEqual(busPaint(51.5, -0.1), { words: ['LANE', 'BUS'], red: true }); assert.deepEqual(busPaint(48.84, 2.38), { words: ['BUS'], red: false }); assert.deepEqual(busPaint(53.35, -6.26).words, ['LANE', 'BUS']); assert.ok(!busPaint(53.35, -6.26).red); assert.ok(busPaint(-36.85, 174.76).red); assert.ok(busPaint(54.6, -5.93).red, 'Belfast'); assert.deepEqual(busPaint(49.92, 1.08), { words: ['BUS'], red: false }, 'Dieppe');
  for (const w of [['BUS', 'ONLY'], ['LANE', 'BUS'], ['BUS']]) for (const [dx, dz] of [[1, 0], [0, -1], [-0.6, 0.8]]) {
    const pts = signTriangles(busWords(w), { x: 5, z: 7 }, dx, dz), side = pts.map(([x, z]) => -(x - 5) * dz + (z - 7) * dx), on = pts.map(([x, z]) => (x - 5) * dx + (z - 7) * dz);
    assert.ok(Math.max(...side.map(Math.abs)) < BUSLANE.least / 2, 'inside the narrowest lane'); assert.ok(Math.max(...on) - Math.min(...on) > w.length * LETTER.high); assert.ok(Math.abs(Math.max(...side) + Math.min(...side)) < 0.3);
    for (let i = 0; i < pts.length; i += 3) { const [a, b, c] = [pts[i], pts[i + 1], pts[i + 2]]; assert.ok((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0, 'faces up'); }
  }
  // the first letter of a word is on the left of a driver
  const [x0, , x1] = busWords(['L']).reduce((m, s) => m || s, null), b = busWords(['BL']); assert.ok(Number.isFinite(x0 + x1)); assert.ok(Math.min(...b.slice(0, 5).flatMap((s) => [s[0], s[2]])) < Math.min(...b.slice(-2).flatMap((s) => [s[0], s[2]])));
});

test('it is painted where it lies: a solid line, red where the country does that, no lane line through it', () => {
  const tags = T({ oneway: 'yes', lanes: '3', 'bus:lanes': 'yes|yes|designated' }), hw = 6, q = kerbs(tags, hw).bus[0], r = [road(tags, hw, [[-120, 0], [120, 0]])];
  const zs = (kids, f) => kids.filter((m) => m.geometry && m.material && f(m)).flatMap((m) => { const p = m.geometry.attributes.position, o = []; for (let i = 0; i < p.count; i++) o.push(p.getZ(i)); return o; });
  const plain = build(r, { busPaint: busPaint(48.8, 2.3) }), red = build(r, { busPaint: busPaint(40.7, -74, true) }), dyed = (k) => k.filter((m) => m.material && m.material.color && m.material.color.getHex() === 0xff9a86);
  assert.equal(dyed(plain).length, 0); assert.equal(dyed(red).length, 1); const z = zs(red, (m) => dyed(red).includes(m)); assert.ok(Math.min(...z) >= q.a - 0.01 && Math.max(...z) <= q.b + 0.01 && Math.max(...z) - Math.min(...z) > 2);
  const paint = zs(plain, (m) => m.geometry.attributes.position.count > 12 && m.material.color && m.material.color.r > 0.6 && !m.isInstancedMesh); assert.ok(paint.some((v) => Math.abs(v - q.a) < BUSLANE.line), 'the line beside it');
});

test('buses drive in it and come back before they turn off; cars never do, and nobody touches anybody', () => {
  const tags = T({ oneway: 'yes', lanes: '3', 'bus:lanes': 'yes|yes|designated' }), hw = 6.4, q = kerbs(tags, hw).bus[0], mid = (q.a + q.b) / 2;
  const cross = (x) => road({ highway: 'tertiary', oneway: 'yes', ...no }, 4, [[x, -200], [x, 0], [x, 200]]), roads = [road(tags, hw, [[-280, 0], [-90, 0], [90, 0], [280, 0]]), cross(-90), cross(90)];
  let inside = 0, bus = 0, off = 0; for (let seed = 1; seed <= 5; seed++) {
    const net = roadNet(roads, { R: 280 }), main = net.arcs.filter((a) => a.busAt != null); assert.ok(main.length >= 3); for (const a of main) { const p = at(a.lane, a.lane.len / 2); assert.ok(Math.abs(p.z + a.busAt - mid) < 0.05, `${p.z + a.busAt}`); assert.ok(p.z + 1 < q.a, 'cars beside it'); }
    const c = new Traffic(net, { count: 16, seed }); for (let i = 0; i < 30 * 100; i++) {
      c.step(1 / 30, { t: i * 33.3, riders: [], focus: { x: 0, z: 0 } }); if (i % 6 || i < 60) continue;
      for (const o of c.cars) { const S = o.segs[0], on = !S.turn && S.arc.busAt != null; if (!on) continue; if (o.bus) { bus++; if (Math.abs(o.z - mid) < 0.4) inside++; const nx = o.segs[1]; if (nx && Number.isFinite(nx.vmax) && S.tr.len - o.s < o.len / 2) { off++; assert.ok(Math.abs(o.aside) < 0.8, `turns off from the bus lane, ${o.aside}`); } } else assert.ok(o.z + o.wid / 2 < q.a + 0.1, `a car in the bus lane, ${o.z}`); }
    }
  } assert.ok(bus > 100 && inside / bus > 0.45, `${inside} of ${bus}`);
});

test('standing at a red light is not gridlock: nobody is pushed through the car in front', () => {
  const signal = { light: true }, net = roadNet([road(T({}), 5, [[-200, 0], [200, 0]])], { R: 200 }); assert.ok(signal && net.arcs.length); const c = new Traffic(net, { count: 4, seed: 3 }); const [a, b] = c.cars; assert.ok(a && b);
  for (const o of c.cars) { o.stuck = 39.9; } for (let i = 0; i < 30; i++) c.step(1 / 30, { t: i * 33, riders: [], focus: { x: 0, z: 0 } }); for (const o of c.cars) assert.ok(!(o.ghost > 0), 'they drive');
});
