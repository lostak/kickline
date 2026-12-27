// What finishes a house (src/housetrim.js): the boards, gutters, pipes and dormers sit on the roof and walls they belong to.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUSE, houseTrim, slopesOf, outdoors, boardCol } from '../src/housetrim.js';
import { newTrim, pitchedRoof } from '../src/trim.js';
import { buildingLook, planWalls, wallRing } from '../src/facade.js';

const rect = (w, d, turn = 0, x = 0, z = 0) => [[0, 0], [w, 0], [w, d], [0, d]].map(([a, b]) => ({ x: x + a * Math.cos(turn) - b * Math.sin(turn), z: z + a * Math.sin(turn) + b * Math.cos(turn) }));
const house = (id, pts, o = {}) => { const b = { id, h: 6.6, pts, kind: 'house' }, ring = wallRing(pts), look = buildingLook(b, o.climate || 'mixed'), slope = pitchedRoof(ring, b.h, 0.32, o.party || null), plan = planWalls(b, look, { ground: 0, roof: b.h }), T = newTrim(), roof = slope.tris.length, did = houseTrim(T, slope, plan, look, b, o); return { b, ring, look, slope, plan, T, did, roof }; };
// the height of the roof's own slopes over (x, z)
const over = (tris, x, z) => { let y = -Infinity; for (const [a, b, c] of tris) { const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z), u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d; if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) y = Math.max(y, u * a.y + v * b.y + (1 - u - v) * c.y); } return y; };

test('a plain house: a board up each half of both gables, two gutters, a pipe from each, and no more than 118 quads', () => {
  for (let id = 1; id < 60; id++) for (const turn of [0, 0.7, 2.9]) {
    const { T, did, b, slope, look } = house(id, rect(11, 8, turn)); assert.equal(did.rakes, 4); assert.equal(did.eaves, 2); assert.equal(did.pipes, 2); assert.equal(did.corners, look.mat === 2 ? 4 : 0); assert.ok(T.pos.length / 12 <= 118, `${T.pos.length / 12}`);
    for (let i = 0; i < T.pos.length; i += 3) { const y = T.pos[i + 1]; assert.ok(Number.isFinite(T.pos[i]) && Number.isFinite(y)); assert.ok(y > 0 && y < slope.ridge + 0.1); assert.ok(Math.abs(Math.hypot(T.nor[i], T.nor[i + 1], T.nor[i + 2]) - 1) < 0.02, 'a normal is a normal'); }
    assert.ok(b.h > 0);
  }
});
test('up in the gables: a little window, a vent or a round window, inside the triangle, clear of the boards, never between two houses', () => {
  const n = { window: 0, vent: 0, round: 0 }; let all = 0;
  for (let id = 1; id < 300; id++) for (const [w, d] of [[11, 8], [9, 7], [14, 10]]) {
    const { did, slope, look } = house(id, rect(w, d, id * 0.37)); if (look.style !== 'house') continue; all += 2; for (const a of did.attics) {
      n[a.kind]++; const g = slope.gables[a.g], l = Math.hypot(g.c.x - g.a.x, g.c.z - g.a.z), rh = g.apex.y - g.y0, tx = (g.c.x - g.a.x) / l, tz = (g.c.z - g.a.z) / l; assert.ok(a.y - a.h > g.y0 + 0.1); assert.ok(Math.abs((a.x - g.a.x) * tz - (a.z - g.a.z) * tx) < 1e-6, 'on the wall');
      // straight down from the roof to its upper corners: the depth of the boards and some wall
      const c = a.kind === 'round' ? a.w * 0.414 : a.w; assert.ok(g.apex.y - (c / (l / 2)) * rh - (a.y + a.h) > HOUSE.rake + 0.05, `${a.kind} ${w}x${d}`);
    }
  }
  assert.ok(n.window + n.vent + n.round > all * 0.9, 'nearly every gable has one'); for (const k in n) assert.ok(n[k] > all * 0.12, JSON.stringify(n));
  for (let id = 1; id < 40; id++) assert.ok(house(id, rect(11, 8), { climate: 'dry' }).did.attics.every((a) => a.kind === 'vent'), 'desert houses let the heat out');
  const pts = rect(6, 9), shared = (p, q) => Math.abs(p.x - q.x) < 0.01; assert.equal(house(3, pts, { party: wallRing(pts).map((p, i, r) => shared(p, r[(i + 1) % 4])), blank: () => true }).did.attics.length, 0);
});
test('a pipe runs down its wall: on it, never through a neighbor\'s, down to the ground', () => {
  for (let id = 1; id < 40; id++) { const { T, did } = house(id, rect(12, 8), { ground: 0.4 }); assert.equal(did.pipes, 2); let low = Infinity; for (let i = 0; i < T.pos.length; i += 3) { const [x, y, z] = T.pos.slice(i, i + 3); low = Math.min(low, y); if (y < 5.5) assert.ok((x > -0.2 && x < 12.2) && (z > -0.3 && z < 8.3) && (z < 0.05 || z > 7.95 || x < 0.05 || x > 11.95), `${x},${y},${z} in a room`); } assert.ok(low > 0.4 && low < 0.52, `${low}`); }
});
test('a terrace: nothing on the gables between two houses', () => {
  const pts = rect(6, 9), shared = (p, q) => Math.abs(p.x - q.x) < 0.01; const { did } = house(3, pts, { party: wallRing(pts).map((p, i, r) => shared(p, r[(i + 1) % 4])), blank: shared }); assert.equal(did.rakes, 0); assert.equal(did.eaves, 2);
});
test('an L: its eaves stop where the other wing begins', () => {
  const L = [[0, 0], [14, 0], [14, 8], [6, 8], [6, 13], [0, 13]].map(([x, z]) => ({ x, z })), { ring, slope, did, T } = house(5, L); assert.equal(slope.gables.length, 3); assert.equal(did.rakes, 6); assert.ok(did.eaves >= 4);
  const inside = (x, z) => (x > 0.35 && x < 13.65 && z > 0.35 && z < 7.65) || (x > 0.35 && x < 5.65 && z > 0.35 && z < 12.65); for (let i = 0; i < T.pos.length; i += 3) if (T.pos[i + 1] < 6.55) assert.ok(!inside(T.pos[i], T.pos[i + 2]), `${T.pos.slice(i, i + 3)}`);
  assert.deepEqual(outdoors({ x: -1, z: 4 }, { x: 15, z: 4 }, ring).map((r) => r.map((v) => Math.round(v))), [[0, 1], [15, 16]]);
});
test('dormers: on some houses, looking at the street, out of the slope and under the ridge, with a roof that meets the big one', () => {
  let some = 0, all = 0;
  for (let id = 1; id < 200; id++) {
    const north = (m, e) => e.nz < -0.9, { did, slope, look, roof } = house(id, rect(13, 9), { street: north }); if (look.style !== 'house') continue; all++; if (!did.dormers.length) { assert.equal(slope.tris.length, roof); continue; } some++;
    assert.ok(did.dormers.some((d) => d.nz < -0.9), 'on the street side'); assert.equal((slope.tris.length - roof) / 4, did.dormers.length); const big = slope.tris.slice(0, roof);
    for (const d of did.dormers) { assert.ok(d.top < slope.ridge - 0.1); assert.ok(Math.abs(over(big, d.x, d.z) - d.y) < 0.12, `${over(big, d.x, d.z)} ${d.y}`); assert.ok(d.x > 1 && d.x < 12); }
    // the back of each little roof is in under the big one, or on it
    for (let k = roof; k < slope.tris.length; k += 2) { const [a, z, r1] = slope.tris[k]; assert.ok(over(big, r1.x, r1.z) >= r1.y - 0.05, `${over(big, r1.x, r1.z)} ${r1.y}`); assert.ok(over(big, z.x, z.z) >= z.y - 0.03); assert.ok(over(big, a.x, a.z) < a.y, 'the front is out of it'); }
  }
  assert.ok(some / all > 0.28 && some / all < 0.56, `${some} of ${all}`); for (const climate of ['dry', 'med', 'asia', 'tropic']) for (let id = 1; id < 40; id++) assert.equal(house(id, rect(13, 9), { climate }).did.dormers.length, 0);
});
test('the paint: the same for a house every time, about half of it off-white', () => {
  let pale = 0; for (let id = 1; id < 300; id++) { const look = buildingLook({ id, h: 6, kind: 'house' }), c = boardCol(look, id); assert.deepEqual(c, boardCol(look, id)); if (c[0] > 0.6) pale++; } assert.ok(pale > 120 && pale < 290, `${pale}`);
  const s = slopesOf(pitchedRoof(wallRing(rect(12, 8)), 6)); assert.equal(s.length, 2); assert.ok(s.every((q) => q.gA >= 0 && q.gB >= 0 && q.gA !== q.gB)); assert.ok(HOUSE.rake < 0.3);
});

test('ridge tiles lie along the top of the roof, a hand above it on either side, facing up, in the color of the roof', () => {
  for (const turn of [0, 0.7, 2.9, 4.1]) for (const kind of ['tile', 'metal']) {
    const pts = rect(11, 8, turn), b = { id: 7, h: 6.6, pts, kind: 'house' }, ring = wallRing(pts), look = buildingLook(b, 'med'), slope = pitchedRoof(ring, b.h, 0.32), plan = planWalls(b, look, { ground: 0, roof: b.h }), tris = slope.tris.slice(), top = Math.max(...tris.flat().map((p) => p.y)), cover = { kind, col: [0.4, 0.12, 0.06] }, bare = newTrim(), T = newTrim(), did0 = houseTrim(bare, slope, plan, look, b, { climate: 'med' }), did = houseTrim(T, slope, plan, look, b, { climate: 'med', cover }); assert.equal(did0.ridges, undefined); assert.equal(did.ridges, 2); assert.equal(T.pos.length - bare.pos.length, 24);
    for (let q = 0; q < 2; q++) {
      const at = (i) => T.pos.slice(q * 12 + i * 3, q * 12 + i * 3 + 3), P = [0, 1, 2, 3].map(at), n = T.nor.slice(q * 12, q * 12 + 3), u = P[1].map((v, k) => v - P[0][k]), w = P[2].map((v, k) => v - P[0][k]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...x);
      assert.ok(x.every((v, k) => Math.abs(v / l - n[k]) < 0.01), `its face looks the way its normal says (${x.map((v) => v / l)} ${n})`); assert.ok(n[1] > 0.5);
      for (const p of P) { const roof = over(tris, p[0], p[2]); assert.ok(p[1] - roof > 0.02 && p[1] - roof < 0.06, `${p[1] - roof}`); assert.ok(p[1] > top - 0.2 && p[1] < top + 0.06, `${p[1]} at ${top}`); }
      assert.ok(Math.max(...P.map((p) => p[1])) > top); const c = T.col.slice(q * 12, q * 12 + 3); assert.ok(Math.abs(c[0] / c[1] - 0.4 / 0.12) < 1e-6);
    }
  }
});
