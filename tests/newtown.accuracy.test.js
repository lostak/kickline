// The town of the day (src/newtown.js): whatever the day, the streets hang together, no house stands in a street or a ditch, every
// ditch can be ridden from end to end under its bridges, and everybody has the same town.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NEW, TILES, townGrid, townPlan, townId, townNumber, townOfDay, buildNew, ditchRace, RUN } from '../src/newtown.js';
import { MADE, madePlace } from '../src/made.js';
import { EPOCH } from '../src/daily.js';
import { landSpec } from '../src/madeland.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { roadNet } from '../src/drive.js';
import { cleanRoute, isLoop, slot, through } from '../src/net/race.js';
import { rng } from '../src/daily.js';

const DAYS = Array.from({ length: 60 }, (_, i) => 20 + i), D = NEW.ditch.D, built = {}, town = (n) => built[n] || (built[n] = buildNew(n)());
test('a new one every day at midnight UTC, counted like the daily session, and found again by its id', () => {
  assert.equal(townOfDay(EPOCH), 1); assert.equal(townOfDay(EPOCH + 86400000 * 24.99), 25); assert.equal(townOfDay(EPOCH + 86400000 * 25), 26); assert.equal(townOfDay(0), 1);
  assert.equal(townNumber(townId(25)), 25); for (const bad of ['town-0', 'town-', 'town-1x', 'fogline', '', null, 'town-9999999']) assert.equal(townNumber(bad), 0);
  assert.equal(MADE[0].id, townId(townOfDay())); assert.equal(madePlace('town-3').id, 'town-3'); assert.equal(madePlace('town-0'), null); assert.equal(madePlace('town-x'), null); assert.ok(landSpec('town-3') && !landSpec('town-'));
});
test('sixty days running: every side fits, the streets are one net, there is a long ditch with bridges, and plazas and greens', () => {
  const names = new Set(); for (const n of DAYS) {
    const g = townGrid(n), N = NEW.n, C = (k) => g.cells.filter((c) => TILES[c].kind === k).length; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const t = g.at(i, j); if (i + 1 < N) assert.equal(t.sides[1], g.at(i + 1, j).sides[3], `${n}: ${i},${j}`); if (j + 1 < N) assert.equal(t.sides[2], g.at(i, j + 1).sides[0]); }
    assert.ok(g.lost.size <= 0.12 * g.all, `${n}: ${g.lost.size} of ${g.all} lost`); assert.ok(Math.max(...g.chains.map((c) => c.cells.length)) >= 8, `${n}: ditch`); assert.ok(C('bridge') + C('span') >= 2 && C('plaza') >= 4 && C('green') >= 4, `${n}`); names.add(townPlan(n).name);
  }
  assert.ok(names.size > 45, `${names.size} names`);
});
test('the plan: the same each time; no house in a street, a ditch, the park, a plaza or another house, and no tree in a street', () => {
  for (const n of DAYS.slice(0, 14)) {
    const p = townPlan(n), B = p.buildings.map((b) => [b.pts[0].x, b.pts[2].x, b.pts[0].z, b.pts[2].z]); assert.ok(B.length > 200, `${n}: ${B.length} houses`);
    for (const [i, q] of B.entries()) {
      for (const r of B.slice(i + 1)) assert.ok(q[0] >= r[1] - 0.1 || q[1] <= r[0] + 0.1 || q[2] >= r[3] - 0.1 || q[3] <= r[2] + 0.1, `${n}: house ${i} in another`); assert.ok(q[0] > NEW.park.x || q[1] < -NEW.park.x || q[2] > NEW.park.z || q[3] < -NEW.park.z);
      for (let x = q[0]; x <= q[1]; x += 2) for (let z = q[2]; z <= q[3]; z += 2) assert.ok(p.toDitch(x, z) > 1.5 && p.toRoad(x, z) > 1.2, `${n}: house ${i} at ${x}, ${z}`);
      for (const s of p.squares) if (s.kind === 'plaza') assert.ok(q[0] > s.x + 17 || q[1] < s.x - 17 || q[2] > s.z + 17 || q[3] < s.z - 17, `${n}: house on a plaza`);
    }
    for (const t of p.trees) assert.ok(p.toRoad(t.x, t.z) > 0.6 && p.toDitch(t.x, t.z) > 1.5, `${n}: tree`); for (const r of p.roads) for (let i = 1; i < r.pts.length; i++) for (let t = 0; t <= 1; t += 0.1) assert.ok(p.toDitch(r.pts[i - 1].x + (r.pts[i].x - r.pts[i - 1].x) * t, r.pts[i - 1].z + (r.pts[i].z - r.pts[i - 1].z) * t) > 0.8, `${n}: ${r.name} falls in`);
  }
  const a = townPlan(31), b = (townPlan(32), townPlan(31)); assert.notEqual(a, b); assert.deepEqual(JSON.parse(JSON.stringify([a.roads, a.buildings, a.trees, a.boxes])), JSON.parse(JSON.stringify([b.roads, b.buildings, b.trees, b.boxes])));
});
test('riding it: down the longest ditch from one end to the other, under every bridge, without a fall', () => {
  for (const n of [25, 27, 30]) {
    const { world: w } = town(n), p = townPlan(n), line = [...p.ditches].sort((a, b) => b.line.length - a.line.length)[0].line, s0 = line[2], s1 = line[3], s = createSkater(w, { x: s0.x, z: s0.z, yaw: Math.atan2(s1.x - s0.x, s1.z - s0.z), speed: 5 }); let k = 3, t = 0, deep = 0, all = 0;
    for (; t < 220 && k < line.length - 3; t += 1 / 120) { while (k < line.length - 3 && Math.hypot(line[k].x - s.pos.x, line[k].z - s.pos.z) < 6) k++; const want = Math.atan2(line[k].x - s.pos.x, line[k].z - s.pos.z), d = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)); step(w, s, { ...emptyInput(), steer: Math.max(-1, Math.min(1, -d * 2.5)), push: Math.hypot(s.vel.x, s.vel.z) < 6.5 }, 1 / 120); all++; if (s.pos.y < -D + 1) deep++; if (s.bail > 0) break; }
    assert.ok(!(s.bail > 0), `${n}: fell at ${s.pos.x.toFixed(1)}, ${s.pos.z.toFixed(1)}`); assert.ok(k >= line.length - 3, `${n}: got to ${k} of ${line.length}`); assert.ok(deep / all > 0.9);
  }
});
test('a ditch is as deep as it says, streets go level over it, and you can ride along one', () => {
  for (const n of [25, 27]) { const { world: w } = town(n), p = townPlan(n); for (const b of p.bridges) { const [a, c] = b.pts, x = (a.x + c.x) / 2, z = (a.z + c.z) / 2; assert.ok(Math.abs(w.height(x, z, false, 1.7) ) < 0.4, `${n}: deck ${w.height(x, z, false, 1.7)}`); assert.ok(Math.abs(w.height(x, z, false, -D + 1.5) + D) < 0.7, `${n}: under it ${w.height(x, z, false, -D + 1.5)}`); } const net = roadNet(town(n).roads || [], {}); assert.ok(net); }
});
test('plazas: ledges and a rail to grind in every one, standing on level ground, and you start standing still in the park', () => {
  const L = town(25), w = L.world, p = townPlan(25); for (const b of p.boxes) { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; assert.ok(Math.abs(w.height(x, z) - b.h) < 0.05, `${w.height(x, z)} for ${b.h}`); assert.ok(Math.abs(w.height(b.x0 - 1.2, b.z0 - 1.2)) < 0.05); }
  for (const s of p.squares.filter((q) => q.kind === 'plaza')) { const near = (q) => Math.abs(q[0] - s.x) < 18 && Math.abs(q[2] - s.z) < 18; assert.ok(p.boxes.filter((b) => near([b.x0, 0, b.z0])).length >= 3); assert.ok(p.rails.some((r) => near(r.pts[0]))); }
  const st = L.spot.start, s = createSkater(w, st); for (let i = 0; i < 600; i++) step(w, s, emptyInput(), 1 / 120); assert.ok(Math.hypot(s.pos.x - st.x, s.pos.z - st.z) < 1.5 + 4 * (st.speed || 0)); assert.ok(Math.abs(st.x) < NEW.park.x + 4 && Math.abs(st.z) < NEW.park.z + 4); assert.match(L.spot.blurb, /number 25\./);
});
test('a party race along the ditch, any day: rings down in it all the way, a line everybody stands level on, both ways, and it can be won', () => {
  let ways = 0, first = null;
  for (const n of DAYS) for (let seed = 1; seed < 7; seed++) {
    const p = townPlan(n), R = ditchRace(p, rng(seed)); assert.ok(R && R.length >= 5 && R.length <= RUN.most + 1, `${n}: ${R && R.length}`); assert.deepEqual(cleanRoute(R), R); assert.deepEqual(ditchRace(p, rng(seed)), R);
    const f = [...p.ditches].sort((a, b) => b.line.length - a.line.length)[0]; for (let i = 1; i < R.length; i++) { const l = Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]); assert.ok(l > 10 && l < 27, `${n}: ${l} m to the next`); for (let t = 0; t <= 1; t += 0.1) { const x = R[i - 1][0] + (R[i][0] - R[i - 1][0]) * t, z = R[i - 1][1] + (R[i][1] - R[i - 1][1]) * t; assert.ok(Math.min(...p.ditches.map((d) => d.at(x, z).d)) < NEW.ditch.half + 1.6, `${n}: out of the ditch at ${x},${z}`); } }
    if (seed === 1) first = R; else if (f && Math.sign(R[1][0] - R[0][0]) !== Math.sign(first[1][0] - first[0][0])) ways++;
  }
  assert.ok(ways > 20, 'one way and the other');
  for (const n of [25, 27, 30]) {
    const { world: w, course } = town(n); assert.ok(cleanRoute(course.plan()) && /ditch/.test(course.words)); const R = ditchRace(townPlan(n), rng(n)); for (let k = 0; k < 8; k++) { const q = slot(R, k); assert.ok(w.height(q.x, q.z) < -D + 0.6, `${n}: rider ${k} at ${w.height(q.x, q.z)}`); }
    const s = createSkater(w, { ...slot(R, 0), speed: 0 }); let k = 0, t = 0; for (; t < 150 && k < R.length - 1 && !(s.bail > 0); t += 1 / 120) { const was = { x: s.pos.x, z: s.pos.z }, a = R[k + 1], d = Math.atan2(a[0] - s.pos.x, a[1] - s.pos.z) - s.yaw; step(w, s, { ...emptyInput(), steer: Math.max(-1, Math.min(1, -2.5 * Math.atan2(Math.sin(d), Math.cos(d)))), push: Math.hypot(s.vel.x, s.vel.z) < 7.5 }, 1 / 120); if (through(R, k, was, s.pos)) k++; }
    assert.ok(!(s.bail > 0), `${n}: fell at ${s.pos.x.toFixed(1)}, ${s.pos.z.toFixed(1)}`); assert.equal(k, R.length - 1, `${n}: ${k} rings`); assert.ok(t > 12 && t < 90, `${n}: ${t} s, loop ${isLoop(R)}`);
  }
});

test('houses past the edge of a made town have colors of their own, not all white', async () => {
  const { buildNew } = await import('../src/newtown.js'), { buildDry } = await import('../src/drytown.js').then((m) => ({ buildDry: m.buildDry || m.buildDrytown || m.buildTown })), { surround: S } = buildNew(31)(), seen = new Set();
  for (const b of S.buildings) { assert.match(b.colour, /^#[0-9a-f]{6}$/i); assert.equal(b.own, true); assert.equal(b.colour, b.tags['building:colour']); seen.add(b.colour); }
  assert.ok(S.buildings.length > 60 && seen.size >= 4, `${seen.size} colors on ${S.buildings.length} houses`); if (buildDry) for (const b of buildDry().surround.buildings) assert.ok(b.colour);
});

test('no street in a made town is lined with conifers: people walk under street trees', async () => {
  const { speciesOf } = await import('../src/species.js'); let n = 0;
  for (let k = 1; k <= 12; k++) for (const t of townPlan(k).trees) if (t.street) { n++; assert.notEqual(speciesOf({ natural: 'tree', genus: t.g }), 'pine', `town ${k}: ${t.g}`); }
  assert.ok(n > 2000, `${n}`);
});
