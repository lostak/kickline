// Dry Fork (src/drytown.js, desertview.js): the river is as deep as it says and can be ridden from one end to the other,
// up its banks and under every bridge; you can go over it on the street and on the old freeway; the town stands clear of
// both; and none of it needs a network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRY, PAINTS, riverRace, buildDry, dryPlan, dryFar, farDry, floorPlan, riverD, riverX, rivers, toBank } from '../src/drytown.js';
import { MESAS, SAGUARO, mesaShape, weedAt } from '../src/desertview.js';
import { MADE, madePlace } from '../src/made.js';
import { ART } from '../src/murallist.js';
import { washWide } from '../src/world.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { cleanRoute, isLoop, slot, through } from '../src/net/race.js';
import { rng } from '../src/daily.js';
import { offlineGroups } from '../src/appmode.js';
import { buildSpots } from '../src/world.js';
import { roadNet, Traffic } from '../src/drive.js';
import { bridgeRoads, carHeight } from '../src/bridges.js';

let made; const town = () => made || (made = buildDry()), S = DRY.streets.filter((s) => s.over);

test('the plan: every time the same, and no house in the river, on a street or on another house', () => {
  const p = dryPlan(); assert.deepEqual(dryPlan(), p); assert.ok(p.buildings.length > 230, p.buildings.length); assert.ok(p.buildings.filter((b) => b.tags.building === 'retail').length > 40, 'a Main Street');
  const B = p.buildings.map((b) => [b.pts[0].x, b.pts[2].x, b.pts[0].z, b.pts[2].z]);
  for (const [i, q] of B.entries()) { for (const r of B.slice(i + 1)) assert.ok(q[0] >= r[1] - 0.1 || q[1] <= r[0] + 0.1 || q[2] >= r[3] - 0.1 || q[3] <= r[2] + 0.1, `house ${i} stands in another`); for (let x = q[0]; x <= q[1]; x += 2) for (let z = q[2]; z <= q[3]; z += 2) assert.ok(toBank(x, z) > 3, `house ${i} hangs over the river`); }
  for (const r of [...p.roads, ...p.bridges]) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], c = r.pts[i]; for (let t = 0; t <= 1; t += 0.05) { const x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t; for (const q of B) assert.ok(Math.hypot(Math.max(q[0] - x, 0, x - q[1]), Math.max(q[2] - z, 0, z - q[3])) > r.width / 2 + 1.5, `${r.name} runs into a house at ${x.toFixed()},${z.toFixed()}`); } }
  for (const r of p.roads) for (let i = 1; i < r.pts.length; i++) for (let t = 0; t <= 1; t += 0.1) assert.ok(toBank(r.pts[i - 1].x + (r.pts[i].x - r.pts[i - 1].x) * t, r.pts[i - 1].z + (r.pts[i].z - r.pts[i - 1].z) * t) > 0.5, `${r.name} falls in`);
  for (const t of [...p.trees, ...p.cacti]) assert.ok(toBank(t.x, t.z) > 1.5);
});

test('the river: as deep as it says, round at the foot, banks you can ride, and flat land on both sides', () => {
  const w = town().world, f = rivers()[0]; assert.equal(riverD(-250), 5); assert.equal(riverD(-40), 6.2); assert.equal(riverD(250), 7);
  for (let z = -240; z <= 240; z += 9) { const x = riverX(z), D = riverD(z); if (S.some((s) => Math.abs(s.z - z) < 9) || Math.abs(z - DRY.spur.z) < 9) continue; assert.ok(Math.abs(w.height(x, z, true) + D) < 0.7, `${w.height(x, z)} at ${z}`); const e = washWide(f, D) + 1.4; for (const s of [-1, 1]) if (s > 0 || Math.abs(z + 40) > 16) assert.ok(Math.abs(w.height(x + s * e, z)) < 0.02, `the land by the bank at ${z}: ${w.height(x + s * e, z)}`); }
  let steep = 0; for (let x = riverX(30) - 20; x < riverX(30) + 20; x += 0.1) steep = Math.max(steep, Math.abs(w.height(x + 0.1, 30) - w.height(x, 30)) / 0.1); assert.ok(steep > 0.6 && steep < 0.75, `${steep}`);
});

test('the start: you stand still on the west bank, and one push over the edge carries you up the other side', () => {
  const { world: w, spot } = town(), st = spot.start, idle = createSkater(w, st); for (let i = 0; i < 1200; i++) step(w, idle, emptyInput(), 1 / 120); assert.ok(Math.hypot(idle.pos.x - st.x, idle.pos.z - st.z) < 1); assert.ok(Math.abs(w.height(st.x, st.z)) < 0.02);
  const s = createSkater(w, st); let low = 0, far = 0; for (let i = 0; i < 120 * 9; i++) { step(w, s, { ...emptyInput(), push: s.pos.x < st.x + 5 }, 1 / 120); low = Math.min(low, s.pos.y); if (low < -5) far = Math.max(far, s.pos.y); if (s.bail > 0) break; } assert.ok(!(s.bail > 0), 'dropping in'); assert.ok(low < -riverD(6) + 0.3, `down to ${low}`); assert.ok(far > -2.5, `up to ${far}`);
});

test('riding it: from the top end to the bottom one, bank to bank, through every gate and under every bridge', () => {
  const { world: w, spot } = town(), z0 = -236, s = createSkater(w, { x: riverX(z0), z: z0, yaw: 0, speed: 5 }); const F = floorPlan(), things = [...F.boxes.map((b) => [b.z0, b.z1, (b.x0 + b.x1) / 2 - riverX((b.z0 + b.z1) / 2)]), ...F.rails.map((r) => [r.pts[0][2], r.pts[1][2], r.pts[0][0] - riverX((r.pts[0][2] + r.pts[1][2]) / 2) || 1])]; let gates = 0, high = 0, t = 0, side = 1; assert.ok(s.pos.y < -4.5, 'you start down in it');
  for (; t < 150 && s.pos.z < 236; t += 1 / 120) {
    const g = spot.gates[gates], under = S.concat(DRY.spur).some((q) => Math.abs(q.z - s.pos.z) < 14), ahead = things.find((b) => b[1] > s.pos.z - 1 && b[0] < s.pos.z + 16), aim = ahead && !(g && g[1] - s.pos.z < 9) ? [riverX(s.pos.z + 6) - Math.sign(ahead[2]) * 4.5, s.pos.z + 6] : g && g[1] - s.pos.z < 30 ? g : [riverX(s.pos.z + 9) + (under ? 0 : side * 14), s.pos.z + 9]; if (Math.abs(s.pos.x - riverX(s.pos.z)) > 11) side = s.pos.x > riverX(s.pos.z) ? -1 : 1;
    const want = Math.atan2(aim[0] - s.pos.x, aim[1] - s.pos.z), d = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)); step(w, s, { ...emptyInput(), steer: Math.max(-1, Math.min(1, -d * 2.5)), push: Math.hypot(s.vel.x, s.vel.z) < 7.5 }, 1 / 120);
    if (g && Math.hypot(s.pos.x - g[0], s.pos.z - g[1]) < 2.8) gates++; high = Math.max(high, s.pos.y + riverD(s.pos.z)); if (s.bail > 0) break;
  }
  assert.ok(!(s.bail > 0), `fell at ${s.pos.x.toFixed(1)}, ${s.pos.z.toFixed(1)}`); assert.ok(s.pos.z >= 236, `stuck at ${s.pos.z}`); assert.equal(gates, spot.gates.length); assert.ok(high > 1.2, `up the banks: ${high}`); assert.ok(t < 100, `${t} s`);
});

test('over the top: every street goes level from bank to bank, and the freeway goes over the lot', () => {
  const { world: w } = town(); const cross = (z, x0, x1, v) => { const s = createSkater(w, { x: x0, z, yaw: Math.PI / 2, speed: v }); let top = -9, low = 9; for (let t = 0; t < 70 && s.pos.x < x1; t += 1 / 120) { step(w, s, { ...emptyInput(), push: Math.hypot(s.vel.x, s.vel.z) < 7, steer: Math.max(-1, Math.min(1, (z - s.pos.z) * 0.25 - Math.atan2(Math.sin(s.yaw - Math.PI / 2), Math.cos(s.yaw - Math.PI / 2)) * -2)) }, 1 / 120); top = Math.max(top, s.pos.y); low = Math.min(low, s.pos.y); if (s.bail > 0) break; } return { x: s.pos.x, top, low, bail: s.bail > 0, z: s.pos.z }; };
  for (const q of S) { const r = cross(q.z, riverX(q.z) - 27, riverX(q.z) + 27, 5); assert.ok(!r.bail && r.x >= riverX(q.z) + 27, `${q.name}: ${JSON.stringify(r)}`); assert.ok(r.low > -0.1 && r.top < 0.2, `${q.name}: ${JSON.stringify(r)}`); assert.ok(w.height(riverX(q.z), q.z, false, -4) < -4.5, 'and you go under it down there'); }
  const r = cross(DRY.spur.z, -40, 236, 6); assert.ok(!r.bail && r.x >= 236, JSON.stringify(r)); assert.ok(r.top > 6 && r.top < 8, `${r.top} up`);
});

test('what stands in it: ledges and rails on the floor, clear of the bridges and of the line', () => {
  const { world: w, spot } = town(), F = floorPlan(); for (const b of F.boxes) { const z = (b.z0 + b.z1) / 2, x = (b.x0 + b.x1) / 2, h = b.h + riverD(z); assert.ok(h > 0.35 && h < 0.7, `${h}`); assert.ok(Math.abs(w.height(x, z) - b.h) < 0.02); }
  for (const g of spot.gates) for (const b of F.boxes) assert.ok(Math.hypot(Math.max(b.x0 - g[0], 0, g[0] - b.x1), Math.max(b.z0 - g[1], 0, g[1] - b.z1)) > 1.2);
  for (const z of [...F.boxes.map((b) => (b.z0 + b.z1) / 2), ...F.rails.map((r) => (r.pts[0][2] + r.pts[1][2]) / 2)]) assert.ok(![...S, DRY.spur].some((q) => Math.abs(q.z - z) < 10), `under a bridge at ${z}`);
});

test('the paintings lie on the banks, the right way round, away from the bridges and the mouth of the ditch', () => {
  const { world: w, paints } = town(); assert.equal(paints.length, PAINTS.length); assert.equal(new Set(PAINTS.map((p) => p.art)).size, PAINTS.length); for (const p of PAINTS) assert.ok(ART[p.art]);
  for (const [i, p] of paints.entries()) for (const q of p.quads) { for (const [x, y, z] of q.pts) { const d = y - w.height(x, z); assert.ok(d > -0.02 && d < 0.12, `${PAINTS[i].id}: ${d.toFixed(3)} off the bank at ${x.toFixed(1)},${z.toFixed(1)}`); assert.ok(![...S, DRY.spur].some((s) => Math.abs(s.z - z) < 7.5), `${PAINTS[i].id} under a bridge`); }
    // seen from the middle of the river, its left edge is on the left
    const [a, b, , c] = q.pts, m = [riverX(a[2]), a[2]], fx = (a[0] + b[0]) / 2 - m[0], fz = (a[2] + b[2]) / 2 - m[1]; assert.ok((b[0] - a[0]) * -fz + (b[2] - a[2]) * fx > 0, `${PAINTS[i].id} is in a mirror`); assert.ok(c[1] > a[1] && q.uv[3] > q.uv[1] && q.uv[2] > q.uv[0]); }
});

test('what is only looked at: mesas past the last house, cactus arms that go up, tumbleweeds that cross and are gone', () => {
  for (const [i, m] of MESAS.entries()) { assert.ok(Math.hypot(m[0], m[1]) - 1.7 * m[2] > DRY.radius - 60, `mesa ${i}`); const q = mesaShape(m, 31 + i); assert.ok(q.P.every(Number.isFinite) && q.I.every((k) => k < q.P.length / 3)); assert.ok(Math.max(...q.P.filter((_, k) => k % 3 === 1)) <= m[4] + 2.01); }
  assert.ok(SAGUARO.filter((a) => a.x0 === a.x1 || Math.abs(a.x1 - a.x0) < 0.1).length >= 3); let seen = 0; for (let t = 0; t < 400; t += 0.5) for (let i = 0; i < 3; i++) { const w = weedAt(i, t); if (!w) continue; seen++; assert.ok(Math.hypot(w.x, w.z) < 330 && w.y >= 0.4); const n = weedAt(i, t + 0.02); if (n && n.x > w.x) assert.ok(n.x - w.x < 0.3); } assert.ok(seen > 300 && seen < 2300, seen);
  for (let a = 0; a < 6.28; a += 0.1) assert.ok(Math.abs(dryFar(Math.cos(a) * 299, Math.sin(a) * 299)) < 1e-9); const near = farDry(800); assert.ok(near.buildings.length && near.buildings.length <= farDry().buildings.length && near.buildings.every((b) => b.pts.every((q) => Math.hypot(q.x, q.z) < 800 && Math.hypot(q.x, q.z) > DRY.radius)));
});

test('on the menu with the fun maps, and the same place whatever the device', () => {
  const g = offlineGroups([...MADE, ...buildSpots()]); assert.ok(g.fun.slice(0, 3).some((p) => p.id === 'dryfork')); assert.equal(madePlace('dryfork').name, DRY.name);
  const L = town(); assert.equal(L.spot.id, 'dryfork'); assert.equal(L.buildings.length, dryPlan().buildings.length); assert.equal(L.surround.water, null); assert.equal(buildDry({ far: 800 }).buildings.length, L.buildings.length);
});

test('the traffic goes over the bridges and up on the freeway, and none of it ends up in the river', () => {
  const L = town(), w = L.world, N = roadNet(L.roads.concat(bridgeRoads(L.bridges.decks, L.roads)), { R: w.size - 8, left: false, signals: L.traffic.signals, signs: L.traffic.signs }), T = new Traffic(N, { count: 28, seed: 3 }); let over = 0, high = 0;
  for (let i = 0; i < 30 * 60; i++) { T.step(1 / 30, { t: i * 33 }); for (const c of T.cars) { c.y = carHeight(w, c.x, c.z, c); assert.ok(c.y > -0.1, `a car in the river at ${c.x.toFixed()},${c.z.toFixed()}`); if (toBank(c.x, c.z) < -4) over++; if (c.y > 5) high++; } }
  assert.ok(over > 100 && high > 100, `${over}, ${high}`);
});

test('a party race runs the length of the river: rings up both banks, a line everybody stands level on, and no pier in the way', () => {
  const { world: w } = town(), ways = new Set(); assert.ok(town().course.plan === riverRace && /river/.test(town().course.words));
  for (let seed = 1; seed < 25; seed++) {
    const rnd = rng(seed), R = riverRace(rnd); assert.deepEqual(cleanRoute(R), R); assert.ok(!isLoop(R)); assert.deepEqual(riverRace(rng(seed)), R); ways.add(Math.sign(R[1][1] - R[0][1])); for (let k = 0; k < 8; k++) { const q = slot(R, k); assert.ok(Math.abs(w.height(q.x, q.z) - w.height(...R[0])) < 0.3); }
    for (let i = 1; i < R.length; i++) { assert.ok(toBank(...R[i]) < -5, 'down in it'); for (let t = 0; t <= 1; t += 0.02) { const x = R[i - 1][0] + (R[i][0] - R[i - 1][0]) * t, z = R[i - 1][1] + (R[i][1] - R[i - 1][1]) * t; assert.ok(w.height(x, z) < -1.5, `something in the way at ${x.toFixed(1)},${z.toFixed(1)}: ${w.height(x, z)}`); } }
  }
  assert.equal(ways.size, 2, 'up it as well as down it');
  const R = riverRace(rng(3)), s = createSkater(w, { ...slot(R, 0), speed: 0 }); let n = 0, t = 0; for (; t < 150 && n < R.length - 1 && !(s.bail > 0); t += 1 / 120) { const was = { x: s.pos.x, z: s.pos.z }, a = R[n + 1], d = Math.atan2(a[0] - s.pos.x, a[1] - s.pos.z) - s.yaw; step(w, s, { ...emptyInput(), steer: Math.max(-1, Math.min(1, -2.5 * Math.atan2(Math.sin(d), Math.cos(d)))), push: Math.hypot(s.vel.x, s.vel.z) < 8 }, 1 / 120); if (through(R, n, was, s.pos)) n++; }
  assert.ok(!(s.bail > 0), `fell at ${s.pos.x.toFixed(1)},${s.pos.z.toFixed(1)}`); assert.equal(n, R.length - 1, `${n} rings`); assert.ok(t > 35 && t < 110, `${t} s`);
});
