// Motor scooters (scooters.js, scooterview.js): where rows of them stand, how, and the shape of one
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene3D } from '../src/render.js';
import { BEHIND, PAIR, ROWS, ROW, SCOOTER, RIDDEN, SHARES, SEAT, PAINTS, rowAt } from '../src/scooters.js';
import { mopedLook, astride, withMates } from '../src/moped.js';
import { AXLES, LAMPS, scooterShape, scooterAt, rideAt, ScooterView } from '../src/scooterview.js';
import { TrafficView } from '../src/trafficview.js';
import { HEAD, PeopleView, tipped } from '../src/peopleview.js';
import { seedFor, mixOf, mopedsOf } from '../src/carkinds.js';
import { carLook, roadNet, Traffic, bumper, hitCar } from '../src/drive.js';
import { reach } from '../src/cyclists.js';
import { ANKLE, HIP, SHIN, SHOULDER, THIGH, WRIST } from '../src/body.js';
import { parkedCars, carFootprint, CAR } from '../src/streetscape.js';
import { climateOf, BUILT } from '../src/region.js';
import { Matrix4 } from '../vendor/three.module.min.js';

const road = (id, hw, pts, tags = { highway: 'residential' }) => ({ id, hw, tags, pts: pts.map(([x, z]) => ({ x, z })) });
const R = Array.from({ length: 30 }, (_, i) => road(i, 5, [[-200, i * 40], [200, i * 40]]));

test('rows of scooters stand where people ride them, as many as the table says, and nowhere else', () => {
  for (const [where, lat, lon] of [['bali', -8.66, 115.13], ['isles', -6.2, 106.8], ['iberia', 41.38, 2.17], ['med', 41.9, 12.5], ['tropic', -22.87, -43.34], ['paris', 48.84, 2.38], ['luso', 38.71, -9.14], ['japan', 35.66, 139.7], ['asia', 37.57, 126.98], ['africa', 9.01, 38.76]]) { assert.equal(climateOf(lat, lon), where); assert.ok(ROWS[where] > 0); }
  for (const c of Object.keys(ROWS)) assert.ok(BUILT[c], `${c} is a region`);
  for (const [climate, share] of Object.entries(ROWS)) { const C = parkedCars(R, [], { climate, max: 9999 }), rows = C.filter((c) => c.row).length; assert.ok(C.length > 1500); assert.ok(Math.abs(rows / C.length - share) < 0.035, `${climate}: ${rows} of ${C.length}`); }
  for (const c of ['', 'mixed', 'london', 'nordic']) assert.ok(parkedCars(R, [], { climate: c }).every((q) => !q.row));
  // the cars left are the ones that stood there before
  const was = parkedCars(R, [], { max: 9999 }), now = parkedCars(R, [], { max: 9999, climate: 'med' }); assert.equal(was.length, now.length); now.forEach((c, i) => { if (!c.row) assert.deepEqual(c, was[i]); });
  assert.deepEqual(parkedCars(R, [], { climate: 'med' }), parkedCars(R, [], { climate: 'med' }), 'the same for everybody');
});

test('a row keeps to its parking place: off the sidewalk, no farther out than a car, one beside the other', () => {
  let n = 0, noses = 0, all = 0;
  for (const c of parkedCars(R, [], { climate: 'isles', max: 9999 })) {
    if (!c.row) continue; n++; const curb = Math.round(c.z / 40) * 40, F = carFootprint(c);
    for (const p of F) { const d = Math.abs(p.z - curb); assert.ok(d < 5 - 0.1 && d > 5 - CAR.wid - 0.4, `${d}`); }
    assert.ok(c.row.length >= ROW.least && c.row.length <= ROW.most); assert.ok(c.len <= 5.2);
    for (const q of c.row) {
      assert.ok(Math.abs(Math.hypot(q.dx, q.dz) - 1) < 1e-9); assert.ok(Math.abs(q.dz) > 0.9, 'square to the curb, more or less'); all++; if (Math.sign(q.dz) === Math.sign(q.z - curb)) noses++;
      // both wheels in the street, inside the solid
      for (const e of [AXLES.rear - AXLES.wheel, AXLES.front + AXLES.wheel]) { const x = q.x + q.dx * e, z = q.z + q.dz * e, d = Math.abs(z - curb); assert.ok(d < 5 - 0.05, `${d} of 5 m`); assert.ok(d > 5 - 2.25); assert.ok(Math.abs(x - c.x) < c.len / 2 + 0.35); }
    }
    for (let i = 1; i < c.row.length; i++) assert.ok(Math.hypot(c.row[i].x - c.row[i - 1].x, c.row[i].z - c.row[i - 1].z) > SCOOTER.wid, 'room for the bars');
  }
  assert.ok(n > 300); assert.ok(noses / all > 0.25 && noses / all < 0.75, 'some nose in, some tail in');
  let k = 0; for (let i = 0; i < 20000; i++) if (rowAt('med', i)) k++; assert.ok(Math.abs(k / 20000 - ROWS.med) < 0.02);
});

test('the shape: as long, wide and high as it says, on its wheels, every face looking out, light far off', () => {
  for (const fine of [true, false, null]) for (const box of [true, false]) {
    const G = scooterShape(fine, box), ax = (k) => { const v = G.pos.filter((_, i) => i % 3 === k); return [Math.min(...v), Math.max(...v)]; }, [x, y, z] = [0, 1, 2].map(ax);
    assert.ok(y[0] > -0.001 && y[0] < 0.02, `stands on the street: ${y[0]}`); assert.ok(x[1] - x[0] <= SCOOTER.wid + 0.03); assert.ok(Math.abs(x[0] + x[1]) < 0.02); assert.ok(z[1] - z[0] > 1.7 && z[1] - z[0] < (box ? 2 : 1.8)); assert.ok(y[1] > SCOOTER.h - 0.06 && y[1] < 1.25);
    assert.ok(G.idx.length / 3 < (fine ? 2200 : fine === null ? 120 : 450), `${G.idx.length / 3} triangles`); assert.equal(G.pos.length, G.own.length * 3); assert.ok(G.idx.every((i) => i < G.own.length)); assert.ok(G.pos.concat(G.nor).every(Number.isFinite));
    // a corner's normal goes with the faces it is in, and the outermost ones look outward
    let bad = 0; for (let i = 0; i < G.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => G.pos.slice(G.idx[i + k] * 3, G.idx[i + k] * 3 + 3)), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], m = G.nor.slice(G.idx[i] * 3, G.idx[i] * 3 + 3); if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < -1e-9) bad++; } assert.ok(bad < G.idx.length / 3 * 0.01, `${bad} faces against their corners`);
    // each closed piece of it holds a volume: none is inside out
    const of = G.own.map((_, i) => i), root = (i) => { while (of[i] !== i) i = of[i] = of[of[i]]; return i; }; for (let i = 0; i < G.idx.length; i += 3) { of[root(G.idx[i])] = root(G.idx[i + 1]); of[root(G.idx[i + 2])] = root(G.idx[i + 1]); }
    const P = new Map(); for (let i = 0; i < G.idx.length; i += 3) { const r = root(G.idx[i]); if (!P.has(r)) P.set(r, { v: 0, edges: new Map() }); const q = P.get(r), T = [0, 1, 2].map((k) => G.idx[i + k]), [a, b, c] = T.map((j) => G.pos.slice(j * 3, j * 3 + 3)); q.v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; for (let k = 0; k < 3; k++) { const e = [T[k], T[(k + 1) % 3]].sort((u, w) => u - w).join(); q.edges.set(e, (q.edges.get(e) || 0) + 1); } }
    const shut = [...P.values()].filter((q) => [...q.edges.values()].every((v) => v === 2)); assert.ok(shut.length > (fine ? 20 : fine === null ? 1 : 9)); for (const q of shut) assert.ok(q.v > 0, `${q.v} m3`);
    assert.ok(G.own.some((v) => v === 1) && G.own.some((v) => v === 0));
  }
});

test('how it stands: looking its way, wheels on the street on a hill too, leaning to its left on the stand', () => {
  const m = scooterAt(new Matrix4(), { x: 3, z: -2, dx: 0.6, dz: 0.8, lean: 0 }, 5), at = (M, x, y, z) => { const e = M.elements; return [0, 1, 2].map((k) => e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]); }, near = (a, b) => a.forEach((v, k) => assert.ok(Math.abs(v - b[k]) < 1e-6, `${a} not ${b}`));
  near(at(m, 0, 0, 1), [3.6, 5, -1.2]); near(at(m, 0, 1, 0), [3, 6, -2]); near(at(m, 1, 0, 0), [3.8, 5, -2.6]); assert.ok(Math.abs(m.determinant() - 1) < 1e-9);
  const l = scooterAt(new Matrix4(), { x: 0, z: 0, dx: 0, dz: 1, lean: ROW.stand }, 0), top = at(l, 0, 1, 0); assert.ok(top[0] > 0.1 && top[1] > 0.98, 'the top goes to its left, x while it looks along z'); assert.ok(Math.abs(l.determinant() - 1) < 1e-9);
  const g = 0.2, up = [0, 1 / Math.hypot(1, g), -g / Math.hypot(1, g)], h = scooterAt(new Matrix4(), { x: 0, z: 0, dx: 0, dz: 1, lean: 0 }, 0, up), f = at(h, 0, 0, AXLES.front), b = at(h, 0, 0, AXLES.rear); assert.ok(Math.abs(f[1] - f[2] * g) < 1e-9 && Math.abs(b[1] - b[2] * g) < 1e-9 && f[1] > b[1]);
});

test('in traffic: as many of the cars are scooters as the seed says, the same ones for everybody, none where nobody rides them', () => {
  for (const [climate, k] of Object.entries(RIDDEN)) for (const r of [0, 0.31, 0.77, 0.9999999]) {
    const seed = seedFor('world', r, climate); assert.ok(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32); assert.equal(mixOf(seed), 'world'); assert.equal(mopedsOf(seed), SHARES[k]);
    let n = 0, cars = 0; for (let i = 0; i < 4000; i++) { const c = carLook(seed, i); if (c.bus) continue; cars++; if (c.moped) { n++; assert.deepEqual(c, carLook(seed, i)); assert.equal(c.len, SCOOTER.len); assert.ok(PAINTS.includes(c.colour) && c.look && c.scale > 0.9 && c.scale < 1.1 && c.temper > 0.8 && c.temper < 1.2); } } assert.ok(Math.abs(n / cars - SHARES[k]) < 0.035, `${climate} ${n / cars}`);
  }
  for (const seed of [seedFor('na', 0.5, 'tropic'), seedFor('cab', 0.5, 'med'), seedFor('world', 0.5, 'nordic'), seedFor('world', 0.5)]) { assert.equal(mopedsOf(seed), 0); for (let i = 0; i < 300; i++) assert.ok(!carLook(seed, i).moped); }
  assert.equal(new Set([0.1, 0.2, 0.3, 0.4].map((r) => seedFor('world', r, 'med'))).size, 4);
});

test('they drive with the cars, stay in their lanes and come to no harm; nobody holds on to one, but it can be hit', () => {
  const roads = [road(1, 5, [[-240, 0], [240, 0]], { highway: 'secondary' }), road(2, 5, [[0, -240], [0, 240]], { highway: 'secondary' }), road(3, 5, [[-240, 90], [240, 90]]), road(4, 5, [[120, -240], [120, 240]])];
  const T = new Traffic(roadNet(roads, { R: 240 }), { count: 18, seed: seedFor('world', 0.42, 'isles') }), M = T.cars.filter((c) => c.moped); assert.ok(M.length >= 5 && M.length < T.cars.length, `${M.length} of ${T.cars.length}`); let far = 0, near = Infinity; const was = M.map((c) => ({ x: c.x, z: c.z }));
  for (let i = 0; i < 2400; i++) { T.step(1 / 30, { t: 1.7e12 + i * 33, riders: [], focus: { x: 0, z: 0 } }); M.forEach((c, k) => { far += Math.min(2, Math.hypot(c.x - was[k].x, c.z - was[k].z)); was[k] = { x: c.x, z: c.z }; }); for (let a = 0; a < T.cars.length; a++) for (let b = a + 1; b < T.cars.length; b++) if ((T.cars[a].moped || T.cars[b].moped) && T.cars[a].grow > 0.9 && T.cars[b].grow > 0.9) near = Math.min(near, Math.hypot(T.cars[a].x - T.cars[b].x, T.cars[a].z - T.cars[b].z)); }
  assert.ok(far / M.length > 150, `${far / M.length} m each in 80 s`); assert.ok(near > 1, `${near} m apart at least`);
  const c = { ...M[0], x: 0, z: 0, y: 0, dx: 0, dz: 1, v: 5 }; assert.equal(bumper([c], { x: 0, z: -c.len / 2 - 0.6 }, { x: 0, z: 1 }), null); assert.ok(bumper([{ ...c, moped: false }], { x: 0, z: -c.len / 2 - 0.6 }, { x: 0, z: 1 })); assert.equal(hitCar([c], { x: 0.2, z: 0.5 }, 0, () => 0).car, c); assert.equal(hitCar([c], { x: 1.2, z: 0 }, 0, () => 0), null);
});

test('who rides one: over into the bend, a foot down at the light, on the seat with the hands on the grips and the feet on the floor', () => {
  const car = (o) => ({ ...mopedLook(5, 3, 1, { id: 3 }), x: 0, z: 0, y: 1, rise: 0, dx: 0, dz: 1, v: 8, grow: 1, ...o }), c = car(), stop = car({ v: 0 }); let w, q;
  for (let i = 0; i < 120; i++) { [w] = astride([c], 1 / 60); } assert.ok(Math.abs(w.tilt) < 1e-9 && w.amp > 0.99 && w.rides && w.moped);
  // a bend to its left: x goes up while it looks along z
  for (let i = 0; i < 120; i++) { const a = Math.atan2(c.dx, c.dz) + 0.5 / 60; c.dx = Math.sin(a); c.dz = Math.cos(a); [w] = astride([c], 1 / 60); } const want = Math.sin(Math.atan(0.5 * 8 / 9.81)); assert.ok(Math.abs(w.tilt - want) < 0.01, `${w.tilt} of ${want}`);
  for (let i = 0; i < 120; i++) { const a = Math.atan2(c.dx, c.dz) - 3 / 60; c.dx = Math.sin(a); c.dz = Math.cos(a); [w] = astride([c], 1 / 60); } assert.ok(Math.abs(w.tilt + Math.sin(SEAT.tilt)) < 0.01, 'never farther over than that');
  for (let i = 0; i < 120; i++) [q] = astride([stop, { bike: true }, { x: 1 }], 1 / 60); assert.ok(q.amp < 0.01 && q.tilt === 0); assert.equal(astride([stop], 0.016)[0], q, 'the same object all along'); assert.equal(astride([car()], 0, true)[0].alarm, 1);
  // the scooter and the rider stand by the same matrix
  w = { ...w, rise: 0.12, tilt: 0.3, x: 4, y: 2, z: -3 }; const s = w.scale, u = w.rise, h = Math.sqrt(1 - u * u), A = rideAt(new Matrix4(), w, s), B = tipped(new Matrix4().set(w.dz * s, -w.dx * u * s, w.dx * h * s, w.x, 0, h * s, u * s, w.y, -w.dx * s, -w.dz * u * s, w.dz * h * s, w.z, 0, 0, 0, 1), w.tilt); A.elements.forEach((v, i) => assert.ok(Math.abs(v - B.elements[i]) < 1e-9, `${i}`)); assert.ok(Math.abs(A.determinant() - s ** 3) < 1e-9);
  // the seat holds them up, legs and arms are long enough, the feet are on the floor and beside the wheels
  const G = scooterShape(true, false, false), top = (z, half = 0.05) => { let y = 0; for (let i = 0; i < G.own.length; i++) if (Math.abs(G.pos[i * 3 + 2] - z) < half && Math.abs(G.pos[i * 3]) < 0.16) y = Math.max(y, G.pos[i * 3 + 1]); return y; };
  const [hz, hy] = SEAT.hip; assert.ok(Math.abs(hy - 0.085 - top(hz, 0.15)) < 0.035, `seat at ${top(hz, 0.15)}`); assert.ok(Math.abs(SEAT.foot[1] - ANKLE - 0.34) < 0.03, 'soles on the floor'); assert.ok(SEAT.down.foot[1] - ANKLE < 0.03);
  for (const [z, y] of [SEAT.foot, SEAT.down.foot]) { const d = Math.hypot(z - hz, y - hy); assert.ok(d < THIGH + SHIN - 0.01 && d > 0.3, `${d}`); const [a, k] = reach(z - hz, y - hy, THIGH, SHIN, 1), kz = hz + Math.sin(a) * THIGH, ky = hy - Math.cos(a) * THIGH; assert.ok(kz > hz && ky < hy + 0.12 && kz < 0.33, 'the knees forward, not through the shield'); assert.ok(Math.abs(Math.hypot(z - kz, y - ky) - SHIN) < 1e-6 && k >= 0); }
  const sz = hz + (SHOULDER - HIP) * Math.sin(SEAT.lean), sy = hy + (SHOULDER - HIP) * Math.cos(SEAT.lean); assert.ok(Math.hypot(SEAT.grip[0] - sz, SEAT.grip[1] - sy) < SHOULDER - WRIST, 'the arms reach'); let bar = Infinity; for (let i = 0; i < G.own.length; i++) bar = Math.min(bar, Math.hypot(G.pos[i * 3] - SEAT.grip[2], G.pos[i * 3 + 1] - SEAT.grip[1], G.pos[i * 3 + 2] - SEAT.grip[0])); assert.ok(bar < 0.07, `hands ${bar} m off the bar`);
  assert.ok(scooterShape(true, false, true).idx.length > G.idx.length, 'no stand while it rides');
});

test('drawn: a scooter leaves its place among the cars empty, has its lamps, and its brake light by day', () => {
  const kit = Scene3D.prototype.carKit.call({ settings: { quality: 'high' } }), v = new TrafficView({ ...kit.moving, max: 6 }), car = { ...carLook(8, 0), x: 5, z: 0, dx: 0, dz: 1, v: 5, grow: 1 }, m = { ...mopedLook(5, 3, 1, { id: 3 }), x: 0, z: 0, dx: 0, dz: 1, v: 5, grow: 1, brake: true }; v.update([car, m], (x, z) => z * 0.1, 1);
  assert.equal(v.body.count, 2); assert.ok(v.body.instanceMatrix.array[5] > 1); assert.equal(v.body.instanceMatrix.array[16 + 5], 0); assert.equal(v.lamps.count, 2, "the car's own"); assert.equal(v.heads.length, 2, 'both light the street'); assert.ok(Math.abs(m.rise - 0.1 / Math.hypot(1, 0.1)) < 1e-3);
  const S = new ScooterView({ fine: true, max: 4 }); S.ready = true; const on = astride([m], 0.016); S.update(on, 0, { x: 0, z: 3 }); assert.equal(S.sets[0].reduce((a, o) => a + o.mesh.count, 0), 1); assert.equal(S.lamps.count, 2); S.update(on, 0, { x: 0, z: 60 }); assert.equal(S.sets[1].reduce((a, o) => a + o.mesh.count, 0), 1); assert.equal(S.sets[0].reduce((a, o) => a + o.mesh.count, 0), 0); m.brake = false; S.update(astride([m], 0.016), 0, null); assert.equal(S.lamps.count, 1);
  const e = S.lamps.instanceMatrix.array; assert.ok(Math.abs(e[13] - (m.y + LAMPS.front[1] * m.scale)) < 0.1 && e[14] > 0.4);
});

test('some take somebody along: as many as it says, the same two for everybody, nobody with a bag in between', () => {
  let n = 0, helmets = 0; for (let i = 0; i < 6000; i++) { const c = mopedLook(911, i, 1, { id: i }); if (!c.mate) continue; n++; if (c.mate.helmet) helmets++; assert.ok(!c.look.bag && !c.mate.cap); assert.deepEqual(mopedLook(911, i, 1, { id: i }).mate, c.mate); }
  assert.ok(Math.abs(n / 6000 - PAIR) < 0.02, `${n / 6000}`); assert.ok(Math.abs(helmets / n - 0.8) < 0.05); let i = 0; while (!mopedLook(911, i, 1, {}).mate) i++;
  const c = { ...mopedLook(911, i, 1, { id: 1 }), x: 3, z: 4, y: 1, rise: 0.1, dx: 0.6, dz: 0.8, v: 6, grow: 0.7 }, [w] = astride([c, { x: 1 }], 0.016), all = withMates([w]); assert.equal(all.length, 2); const b = all[1]; assert.equal(w.mate, b); assert.ok(b.behind && b.rides && b.moped && !w.behind);
  for (const k of ['x', 'z', 'dx', 'dz', 'y', 'rise', 'grow', 'scale', 'tilt']) assert.equal(b[k], w[k], k); assert.equal(astride([c], 0.016)[0].mate, b, 'the same object all along'); assert.equal(withMates(astride([{ ...c, mate: undefined }], 0.016)).length, 1);
});

test('and how: on the seat behind, holding on at the waist, knees around the one in front, feet on the bike and off the street', () => {
  const [hz, hy] = BEHIND.hip, G = scooterShape(true, false); let seat = 0; for (let i = 0; i < G.own.length; i++) if (Math.abs(G.pos[i * 3]) < 0.15 && Math.abs(G.pos[i * 3 + 2] - hz) < 0.2) seat = Math.max(seat, G.pos[i * 3 + 1]);
  assert.ok(Math.abs(hy - 0.085 - seat) < 0.06, `hip ${hy}, seat ${seat}`); assert.ok(SEAT.hip[0] - hz > 0.28 && SEAT.hip[0] - hz < 0.4, 'close, not inside'); assert.ok(BEHIND.foot[1] - ANKLE > 0.2 && BEHIND.foot[1] < SEAT.foot[1]);
  const [z, y] = BEHIND.foot, d = Math.hypot(z - hz, y - hy); assert.ok(d < THIGH + SHIN - 0.01 && d > 0.3); const [a] = reach(z - hz, y - hy, THIGH, SHIN, 1), kz = hz + Math.sin(a) * THIGH; assert.ok(kz > hz + 0.2 && kz < 0.05, `knee ${kz}`); assert.ok(BEHIND.out + 0.1 - 0.07 > 0.17, 'round the other one\'s hips');
  const sz = hz + (SHOULDER - HIP) * Math.sin(BEHIND.lean), sy = hy + (SHOULDER - HIP) * Math.cos(BEHIND.lean); assert.ok(Math.hypot(BEHIND.grip[0] - sz, BEHIND.grip[1] - sy) < SHOULDER - WRIST, 'the arms reach'); assert.ok(BEHIND.grip[1] > SEAT.hip[1] + 0.12 && BEHIND.grip[1] < SEAT.hip[1] + 0.32 && Math.abs(BEHIND.grip[2]) < 0.2, 'the waist');
  assert.match(HEAD, /bool behind = has\(2048\.0\)/); assert.ok(!/%\w+%/.test(HEAD) && !/undefined|NaN/.test(HEAD), 'every number is there');
});

test('two on a scooter are two people and one shadow', () => {
  let i = 0; while (!mopedLook(911, i, 1, {}).mate) i++; const V = new PeopleView({ max: 6 }), c = { ...mopedLook(911, i, 1, { id: 1 }), x: 0, z: 5, y: 0, rise: 0, dx: 0, dz: 1, v: 6, grow: 1 }; V.update(withMates(astride([c], 0.016)), () => 0);
  const o = [V, V.far].find((q) => q && q.mesh.count); assert.equal(o.mesh.count, 2); assert.equal(V.shade.count, 1); const bit = (k, b) => Math.floor(o.walk.getW(k) / b) % 2; assert.deepEqual([bit(0, 2048), bit(1, 2048), bit(0, 1024), bit(1, 1024)], [0, 1, 1, 1]); assert.equal(Math.fround(o.walk.getW(1)), o.walk.getW(1));
});
