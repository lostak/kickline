// People on the sidewalks (src/people.js, peopleview.js): where they walk on real map streets, how they
// cross, how they get out of a skater's way, and a walk whose feet don't slide.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { readFileSync } from 'node:fs';
import { footNet, pavement, People, personLook, bump, footAt, shoeTip, LANE, STRIDE, THIGH, SHIN, CARRY, HEEL_IN, TOE_OFF, LOOKS } from '../src/people.js';
import { CLEAR, PeopleView, personGeometry, kindOf, ELBOW, HEAD } from '../src/peopleview.js';
import { roadNet, Traffic, drivesLeft, hitCar } from '../src/drive.js';
import { signalPhase, SIGNAL_CYCLE } from '../src/streetscape.js';
import { makeBlocker } from '../src/canopy.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';

const near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} vs ${b}`);
const road = (id, pts, walk = { left: true, right: true }, hw = 4) => ({ id, hw, walk, tags: { highway: 'residential' }, pts: pts.map(([x, z]) => ({ x, z })) });
const cross = () => [road(1, [[-150, 0], [0, 0], [150, 0]]), road(2, [[0, -150], [0, 0], [0, 150]])];

test('sidewalk paths: behind the curb on the sides that have one, stopping short of every street', () => {
  const one = footNet([road(1, [[-100, 0], [100, 0]], { left: true, right: false })], { R: 190 });
  assert.equal(one.paths.length, 1); for (const p of one.paths[0].tr.pts) near(p.z, -(4 + LANE), 1e-9); near(one.length, 200, 3);
  const X = footNet(cross(), { R: 190 }); assert.equal(X.paths.length, 8, 'two sides of four arms');
  for (const p of X.paths) for (const q of p.tr.pts) assert.ok(Math.min(Math.abs(q.x), Math.abs(q.z)) > 4.34, `off the road at ${q.x},${q.z}`);
  // at the junction every path goes round its corner and over both streets
  for (const p of X.paths) { const last = p.tr.pts[p.tr.pts.length - 1], e = p.ends[Math.hypot(last.x, last.z) < Math.hypot(p.tr.pts[0].x, p.tr.pts[0].z) ? 1 : 0]; assert.equal(e.filter((q) => !q.cross).length, 1); assert.ok(e.filter((q) => q.cross).length >= 1); for (const q of e.filter((r) => r.cross)) assert.ok(q.d > 8 && q.d < 15); }
  assert.equal(footNet(cross(), { R: 190, blocked: (x) => x > 0 }).paths.length, 4, 'nothing through a building');
  assert.deepEqual(footNet([], {}).paths, []); assert.equal(new People(footNet([], {})).folk.length, 0);
});

test('crossing: with the walk light only, or when no car is coming', () => {
  const signals = [{ jx: 0, jz: 0, axis: 0 }], net = footNet(cross(), { R: 190, signals }), P = new People(net, { count: 20, seed: 9 }); let n = 0;
  for (let i = 0; i < 60 * SIGNAL_CYCLE * 12; i++) {
    const t = (i * 1000) / 60, was = new Set(P.crossing()); P.step(1 / 60, { t });
    for (const w of P.crossing()) if (!was.has(w)) { n++; assert.equal(signalPhase(t, w.hop.signal), 'green'); assert.equal(signalPhase(t, { ...w.hop.signal, axis: 1 - w.hop.signal.axis }), 'red', 'the street they cross is stopped'); assert.equal(w.hop.signal.axis, Math.abs(w.hop.to.x - w.hop.x) > Math.abs(w.hop.to.z - w.hop.z) ? 0 : 1); }
  }
  assert.ok(n > 8, `${n} crossed`);
  // no light: a car 20 m off at 10 m/s means wait; a parked-up or passing-away one doesn't
  const Q = new People(footNet(cross(), { R: 190 }), { count: 1, seed: 1 }), w = Q.folk[0]; w.hop = { x: -6, z: -5, to: { x: 6, z: -5 }, d: 12, cross: true, signal: null };
  const car = (z, v, dz) => ({ x: 1, z, dx: 0, dz, v });
  assert.equal(Q.mayCross(w, 0, [car(-25, 10, 1)]), false); assert.equal(Q.mayCross(w, 0, [car(-25, 10, -1)]), true); assert.equal(Q.mayCross(w, 0, [car(-25, 0, 1)]), true); assert.equal(Q.mayCross(w, 0, [car(-5, 0, 1)]), false, 'not into a car standing there'); assert.equal(Q.mayCross(w, 0, []), true);
});

for (const id of ['coleman', 'macba', 'soma', 'bondi']) test(`${id}: ninety seconds with traffic: on the sidewalk or the crossing, never run over, never through each other`, () => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url))));
  const L = assembleLevel({ id: `way/${d.park.id}`, name: id, lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: d.radius });
  const solid = makeBlocker({ polys: [L.poly, ...L.buildings.map((b) => b.pts)] }), street = makeBlocker({ segs: L.roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw - 0.3 }))) });
  const P = new People(footNet(L.roads, { R: 210, signals: L.traffic.signals, blocked: solid, paved: pavement(L.streets) }), { count: 22, seed: 5 }), flat = pavement(L.streets); let off = 0, strolls = 0;
  const T = new Traffic(roadNet(L.roads, { R: L.world.size - 8, left: drivesLeft(d.lat, d.lon), signals: L.traffic.signals, signs: L.traffic.signs }), { count: 18, seed: 6 });
  assert.ok(P.folk.length >= 12, `${P.folk.length} people`); let road = 0, wall = 0, n = 0, through = 0, over = 0, walking = 0;
  for (let i = 0; i < 60 * 90; i++) {
    const t = (i * 1000) / 60, was = P.folk.map((w) => [w.x, w.z]); P.step(1 / 60, { t, cars: T.cars }); T.step(1 / 60, { t, riders: P.crossing().map((w) => ({ x: w.x, z: w.z, vx: w.dx * w.v, vz: w.dz * w.v, walking: true })) });
    P.folk.forEach((w, k) => {
      const m = Math.hypot(w.x - was[k][0], w.z - was[k][1]); assert.ok(m < 0.12 || m > 8, `jumped ${m}`); n++; if (w.v > 0.5) walking++;
      const on = w.hop && w.hop.cross && w.hop.go; if (on) over++; else if (street(w.x, w.z)) road++; if (!w.hop && w.alarm === 0) { strolls++; if (!flat(w.x, w.z)) off++; } if (solid(w.x, w.z)) wall++;
      const c = hitCar(T.cars, w, 0, () => 0, 0); assert.ok(!c, `${id}: somebody inside a car`);
      if (i % 30 === 0) for (let j = 0; j < k; j++) if (Math.hypot(P.folk[j].x - w.x, P.folk[j].z - w.z) < 0.25) through++;
    });
  }
  assert.ok(off / strolls < 0.06, `${(100 * off / strolls).toFixed(1)}% of the walk on bare ground`);
  assert.ok(road / n < 0.003, `${(100 * road / n).toFixed(2)}% in the road`); assert.ok(wall / n < 0.002, `${(100 * wall / n).toFixed(2)}% in a wall`); assert.ok(walking / n > 0.7);
  // whether one of these few comes to a crossing is up to the dice: if not, other crowds have to
  for (let seed = 6; !over && seed < 14; seed++) { const Q = new People(P.net, { count: 22, seed }); for (let i = 0; i < 60 * 90 && !over; i++) { Q.step(1 / 60, { t: (i * 1000) / 60, cars: [] }); if (Q.folk.some((w) => w.hop && w.hop.cross && w.hop.go)) over++; } } assert.ok(over > 0, `${id}: nobody ever crosses`);
  assert.ok(through / (n / 30) < 0.01, `${through} through each other`);
});

test('a car standing on the crossing: round it, not through it', () => {
  const P = new People(footNet(cross(), { R: 190 }), { count: 1, seed: 1 }), w = P.folk[0], car = { x: 0, z: -5, dx: 0, dz: 1, v: 0, len: 4.4, wid: 1.8, h: 1.4 };
  const to = P.net.paths[0].ends.flat()[0].to; w.x = -7; w.z = -6; w.dx = 1; w.dz = 0; w.lat = w.home = 0; w.hop = { x: -7, z: -6, to: { ...to, x: 7, z: -6 }, d: 14, s: 0, cross: true, go: true, signal: null };
  let far = -9; for (let i = 0; i < 60 * 9; i++) { P.step(1 / 60, { cars: [car] }); assert.equal(hitCar([car], w, 0, () => 0, 0.2), null, `at ${w.x}, ${w.z}`); far = Math.max(far, w.x); } assert.ok(far > 2, `got to ${far}`);
});

test('a skater coming: they stop and step out of the line, then walk on; a slow roll past is nothing', () => {
  const P = new People(footNet([road(1, [[-150, 0], [150, 0]], { left: true, right: false })], { R: 190 }), { count: 1, seed: 4 }), w = P.folk[0]; w.home = w.lat = 0; w.dir = 1;
  P.step(1 / 60, {}); let me = { x: w.x + 14, z: w.z, vx: -7, vz: 0 }, least = 9;
  for (let i = 0; i < 240; i++) { me.x += me.vx / 60; P.step(1 / 60, { riders: [me] }); least = Math.min(least, Math.hypot(me.x - w.x, me.z - w.z)); if (i === 90) assert.ok(w.alarm > 0.3 && w.v < 0.4, `alarm ${w.alarm}, ${w.v} m/s`); }
  assert.ok(least > 0.85, `missed by ${least.toFixed(2)} m`); assert.equal(bump([w], me), null); for (let i = 0; i < 300; i++) P.step(1 / 60, {}); assert.ok(w.alarm === 0 && w.v > 1 && Math.abs(w.lat) < 0.1, 'back on their way');
  me = { x: w.x, z: w.z + 4, vx: 3, vz: 0 }; P.step(1 / 60, { riders: [me] }); assert.equal(w.alarm, 0, 'going by across the street');
  assert.equal(bump([w], { x: w.x + 0.3, z: w.z }), w); assert.equal(bump([w], { x: w.x + 0.6, z: w.z }), null);
});

test('the walk: the planted foot stays put on the ground, the other one lifts to pass', () => {
  // over the half of the cycle when a foot is behind-going (planted), it moves back as fast as the body moves on
  let slide = 0, n = 0, lift = 0; const N = 200;
  for (let i = 0; i < N; i++) { const a = (i / N) * 2 * Math.PI, b = ((i + 1) / N) * 2 * Math.PI, f0 = footAt(a, 1), f1 = footAt(b, 1), ds = STRIDE / N; if (Math.cos(a) < -0.35) { slide += Math.abs(f1.z - f0.z + ds); n++; } lift = Math.max(lift, f0.up); }
  assert.ok((slide / n) / (STRIDE / N) < 0.3, `slides ${(100 * slide / n / (STRIDE / N)).toFixed()}% of the way`); assert.ok(lift > 0.08 && lift < 0.3, `lifts ${lift.toFixed(2)} m`);
  assert.deepEqual([footAt(1, 0).z, footAt(1, 0).up], [0, 0]); near(Math.abs(footAt(Math.PI / 2, 1).z - footAt(-Math.PI / 2, 1).z), STRIDE / 2, 0.05, 'step length');
});

test('the shader moves the foot where the sums say: forward is forward, knees bend back', () => {
  // the shader's own spin() and swing lines, run as JavaScript
  const spin = new Function('q', 'a', HEAD.match(/vec2 spin\([^)]*\) \{(.*?)\}/)[1].replace('float c = cos(a), s = sin(a);', 'const c = Math.cos(a), s = Math.sin(a);').replace(/vec2\((.*?), (.*)\);/, '({ x: $1, y: $2 });'));
  const [, hs, ev] = HEAD.match(/float hip = ([\d.]+) \* amp \* asin\(([\d.]+) \* sin\(ph\)\) \+ 0\.3000 \* amp \* pow\(max\(0\.0, cos\(ph\)\), 2\.0\)/).map(Number), kn = +HEAD.match(/knee = ([\d.]+) \* amp \* pow\(max\(0\.0, cos\(ph\)\), 1\.5\)/)[1];
  assert.match(HEAD, /q\.yz - vec2\([\d.]+, 0\.0\), -knee\)/); assert.match(HEAD, /q\.yz - vec2\([\d.]+, 0\.0\), hip\)/);
  for (let i = 0; i < 24; i++) {
    const ph = (i / 24) * 2 * Math.PI, hip = hs * Math.asin(ev * Math.sin(ph)) + CARRY * Math.max(0, Math.cos(ph)) ** 2, knee = kn * Math.max(0, Math.cos(ph)) ** 1.5;
    const shin = spin({ x: -SHIN, y: 0 }, -knee), foot = spin({ x: shin.x - THIGH, y: shin.y }, hip), want = footAt(ph, 1);
    near(foot.y, want.z, 2e-3, `ahead at ${i}`); near(foot.x + THIGH + SHIN, want.up, 2e-3, `up at ${i}`);
  }
  assert.ok(footAt(Math.PI / 2, 1).z > 0.3 && footAt(-Math.PI / 2, 1).z < -0.3); const pass = footAt(0, 1); assert.ok(pass.z < -0.05 && pass.z > -0.2 && pass.up > 0.05, `the lifted foot passes under a bent knee, not kicked up behind (${pass.z.toFixed(2)})`);
});

test('shoes: heel first, flat while they carry you, toes last, and never through the ground', () => {
  assert.equal(CARRY, 0.3); near(shoeTip(Math.PI / 2, 1), HEEL_IN, 1e-9); near(shoeTip(-Math.PI / 2, 1), -TOE_OFF, 1e-9); assert.equal(shoeTip(2, 0), 0);
  for (let ph = Math.PI * 0.76; ph < Math.PI * 1.2; ph += 0.05) near(shoeTip(ph, 1), 0, 1e-9, `flat at ${ph.toFixed(2)}`);
  // the shader's line is the same sum
  const [, a, b] = HEAD.match(/tip = amp \* \(([\d.]+) \* smoothstep\(0\.7, 1\.0, sin\(ph\)\) - ([\d.]+) \* smoothstep\(0\.6, 1\.0, -sin\(ph\)\)\) - \(hip - knee\);/).map(Number); assert.deepEqual([a, b], [HEEL_IN, TOE_OFF]);
  for (let i = 0; i < 96; i++) {                                    // lowest point of the shoe: heel 0.075 behind the ankle, toe 0.185 ahead, sole 0.07 below it
    const ph = (i / 96) * 2 * Math.PI, tip = shoeTip(ph, 1), up = footAt(ph, 1).up + 0.022 * Math.cos(ph * 2) - 0.02, low = 0.07 + up + Math.min(-0.075 * Math.sin(tip), 0.185 * Math.sin(tip)) - 0.07 * Math.cos(tip);
    assert.ok(low > -0.045, `${(low * 100).toFixed(1)} cm into the ground at ${i}`);
  }
});

test('drawn in two calls on Low and three above it, person-sized, each in their own clothes', () => {
  for (const low of [true, false]) { const g = personGeometry(low); g.computeBoundingBox(); const b = g.boundingBox; near(b.min.y, 0, 0.01); near(b.max.y, 1.78, 0.05); near(b.max.x - b.min.x, 0.56, 0.08); assert.ok(g.attributes.position.count < (low ? 1080 : 1640), `${g.attributes.position.count} points`); assert.ok([...g.attributes.position.array, ...g.attributes.normal.array].every(Number.isFinite)); }
  const P = new People(footNet(cross(), { R: 190 }), { count: 10, seed: 2 }), V = new PeopleView({ max: 10 }); V.update(P.folk, () => 1.5);
  assert.equal(V.root.children.length, 3); assert.equal(new PeopleView({ max: 2, low: true }).root.children.length, 2); assert.equal(V.mesh.count, P.folk.length); assert.ok(!V.far.mesh.visible); const m = V.mesh.instanceMatrix.array, w = P.folk[3]; near(m[3 * 16 + 12], w.x, 1e-4); near(m[3 * 16 + 14], w.z, 1e-4); near(m[3 * 16 + 13], 1.5, 0.05); near(m[3 * 16 + 5], w.scale, 1e-5);
  // facing the way they walk: the model looks down +z
  near(m[3 * 16 + 8], w.dx * w.scale, 1e-5); near(m[3 * 16 + 10], w.dz * w.scale, 1e-5); assert.ok(P.folk.every((q) => LOOKS.top.includes(q.look.top) && LOOKS.skin.includes(q.look.skin))); near(V.walk.array[3 * 4], w.phase, 1e-5);
});

test('on Medium and High somebody has a face, a haircut, elbows, and only what is theirs', () => {
  const g = personGeometry(false), A = g.attributes, P = A.position, tag = (i) => [A.aTag.getX(i), A.aTag.getY(i)], n = P.count;
  for (const k of ['aAlt', 'aAlt2']) for (let i = 0; i < n; i++) { const d = Math.hypot(A[k].getX(i) - P.getX(i), A[k].getY(i) - P.getY(i), A[k].getZ(i) - P.getZ(i)); if (tag(i)[0] !== 3) assert.ok(d === 0, 'only hair has other shapes'); else assert.ok(d < 0.25); }
  const box = (f) => { const b = [9, -9, 9, -9]; for (let i = 0; i < n; i++) if (f(...tag(i))) { b[0] = Math.min(b[0], P.getY(i)); b[1] = Math.max(b[1], P.getY(i)); b[2] = Math.min(b[2], P.getZ(i)); b[3] = Math.max(b[3], P.getZ(i)); } return b; };
  const eyes = box((q) => q === 5); assert.ok(eyes[2] > 0.08 && eyes[0] > 1.55 && eyes[1] < 1.7, 'eyes and mouth look the way they walk (+z)');
  const bag = box((q) => q === 8); assert.ok(bag[3] < -0.05 && bag[0] > 0.95 && bag[1] < 1.45, 'the backpack is on the back');
  const up = box((q, p) => p === 5), fore = box((q, p) => p === 7); assert.ok(up[0] < ELBOW - 0.03 && fore[1] > ELBOW + 0.029, 'both halves of an arm go past the elbow');
  assert.ok(fore[0] > 0.76 && fore[0] < 0.82, 'hands at the thigh');
  // one number says it all, and the shader reads it back
  const seen = new Set(); for (let cut = 0; cut < 3; cut++) for (let b = 0; b < 16; b++) { const l = { cut, sleeves: b & 1, cap: b & 2, bag: b & 4, white: b & 8 }, k = kindOf(l), has = (bit) => Math.floor(k / bit) % 2 === 1; seen.add(k); assert.deepEqual([k % 4, has(4), has(8), has(16), has(32)], [cut, !!l.sleeves, !!l.cap, !!l.bag, !!l.white]); }
  assert.equal(seen.size, 48);
  // who somebody is stays what it was for a game from before the haircuts
  const l = personLook(7, 3); assert.deepEqual(personLook(7, 3), l); const many = Array.from({ length: 300 }, (_, i) => personLook(9, i).look), share = (f) => many.filter(f).length / 300;
  for (const c of [0, 1, 2]) near(share((q) => q.cut === c), 1 / 3, 0.1); near(share((q) => q.cap), 0.18, 0.07); near(share((q) => q.bag), 0.22, 0.07);
});

test('only who is in the picture is drawn, each still themselves, and nobody you can see is missing', () => {
  const P = new People(footNet(cross(), { R: 190 }), { count: 40, seed: 5 }), V = new PeopleView({ max: 40 }), c = new THREE.PerspectiveCamera(65, 2.2, 0.1, 2000), v = new THREE.Vector3(), col = new THREE.Color(), close = new Set(), apart = new Set(); let drawn = 0, all = 0;
  for (let i = 0; i < 48; i++) {
    const yaw = i * 0.7, e = P.folk[i % 40]; c.position.set(e.x + 9 * Math.sin(i), 3, e.z + 9 * Math.cos(i)); c.lookAt(c.position.x + Math.sin(yaw), 2.8, c.position.z + Math.cos(yaw)); c.updateMatrixWorld(true); V.update(P.folk, () => 1.5, c.position); V.cull(c);
    const there = new Set(); for (const S of [V, V.far]) { const m = S.mesh.instanceMatrix.array; for (let k = 0; k < S.mesh.count; k++) { const w = P.folk.find((q) => Math.abs(q.x - m[k * 16 + 12]) < 1e-3 && Math.abs(q.z - m[k * 16 + 14]) < 1e-3); assert.ok(w && !there.has(w)); there.add(w); col.setStyle(w.look.top); near(S.wear.top.array[k * 3], col.r, 1e-5); near(S.walk.array[k * 4], w.phase, 1e-5); const d = Math.hypot(w.x - c.position.x, w.z - c.position.z); assert.ok(S === V ? d <= CLEAR : d > CLEAR, `${d} m`); (S === V ? close : apart).add(w); } }
    for (const w of P.folk) for (const h of [0, 0.9, 1.8]) for (const a of [-0.4, 0, 0.4]) { v.set(w.x + a, 1.5 + h, w.z + a).project(c); if (v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1) assert.ok(there.has(w), 'somebody is missing'); }
    assert.equal(V.shade.count, there.size); drawn += there.size; all += P.folk.length;
  }
  assert.ok(drawn < all * 0.45, `${drawn} of ${all}`); assert.ok(close.size > 5 && apart.size > 5);
});

test('further off somebody has half the faces and the same outline, so nothing jumps when they come near', () => {
  const a = personGeometry(false), b = personGeometry(false, true); assert.ok(b.index.count < a.index.count * 0.56, `${b.index.count} of ${a.index.count}`); assert.deepEqual(Object.keys(b.attributes), Object.keys(a.attributes));
  // each part, by what it is and what it hangs from, reaches as far
  const box = (g) => { const H = {}, P = g.attributes.position, T = g.attributes.aTag; for (let i = 0; i < P.count; i++) { const k = `${T.getX(i)}/${T.getY(i)}`, q = H[k] || (H[k] = [9, 9, 9, -9, -9, -9]); [P.getX(i), P.getY(i), P.getZ(i)].forEach((v, e) => { q[e] = Math.min(q[e], v); q[e + 3] = Math.max(q[e + 3], v); }); } return H; }, A = box(a), B = box(b);
  for (const k in A) { if (k === '5/0') { assert.ok(!B[k], 'no eyes to see from there'); continue; } A[k].forEach((v, e) => near(B[k][e], v, k.startsWith('0/') ? 0.034 : 0.022, `${k} side ${e}`)); }
});
