// Hipped roofs: closed, evenly steep on every side, down to the same eaves; at the ends where nobody has built; and eaves as far out as there is room
import test from 'node:test';
import assert from 'node:assert/strict';
import { pitchedRoof, newTrim, chimneys, HIP } from '../src/trim.js';
import { wallRing, buildingLook, planWalls, hippedRoof } from '../src/facade.js';
import { houseTrim, slopesOf } from '../src/housetrim.js';
import { coverOf } from '../src/rooftiles.js';
import { eaveOf, roomRound, EAVES } from '../src/eaves.js';
import { builtIn } from '../src/region.js';

const rect = (w, d, turn = 0, x = 0, z = 0) => [[0, 0], [w, 0], [w, d], [0, d]].map(([a, b]) => ({ x: x + a * Math.cos(turn) - b * Math.sin(turn), z: z + a * Math.sin(turn) + b * Math.cos(turn) }));
// the highest of the triangles over a point, or null
function over(tris, x, z) {
  let y = null; for (const [a, b, c] of tris) { const k = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(k) < 1e-9) continue; const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / k, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / k, w = 1 - u - v; if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue; const h = u * a.y + v * b.y + w * c.y; if (y === null || h > y) y = h; } return y;
}
const wall = (ring, x, z) => Math.min(...ring.map((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.z - p.z); return Math.abs((q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x)) / l; }));

test('a hipped roof rises from every wall alike, to a ridge as long as the house is longer than wide', () => {
  for (const [w, d, turn] of [[12, 8, 0], [8, 12, 0.7], [9, 9, 0.2], [20, 7, 2.1], [6, 15.5, 1]]) for (const out of [0, 0.32, 0.75]) {
    const pts = rect(w, d, turn), ring = wallRing(pts), R = pitchedRoof(ring, 6, out, null, true); assert.equal(R.gables.length, 0); assert.equal(R.slopes.length, 4); assert.ok(R.pitch <= HIP.pitch && R.pitch * out <= HIP.drop + 1e-9);
    for (let i = 0; i < 300; i++) { const u = ((i * 37) % 101) / 101, v = ((i * 53) % 97) / 97, x = pts[0].x + (pts[1].x - pts[0].x) * u + (pts[3].x - pts[0].x) * v, z = pts[0].z + (pts[1].z - pts[0].z) * u + (pts[3].z - pts[0].z) * v, y = over(R.tris, x, z); assert.ok(y !== null, 'no hole'); assert.ok(Math.abs(y - (6 + R.pitch * wall(ring, x, z))) < 0.06, `${y} at ${wall(ring, x, z)} m from the wall`); }
    assert.ok(Math.abs(Math.hypot(R.tops[1].x - R.tops[0].x, R.tops[1].z - R.tops[0].z) - Math.abs(w - d)) < 0.1); const ys = R.slopes.flatMap((s) => [s.A.y, s.B.y]); assert.ok(Math.max(...ys) - Math.min(...ys) < 1e-9, 'one eave all round');
    for (const s of slopesOf(R)) { assert.equal(s.gA, -1); assert.equal(s.gB, -1); }
  }
});

test('against the house next door it has a gable, at the free end a hip; with neighbors on both sides nothing changes', () => {
  const ring = wallRing(rect(12, 8)); for (let i = 0; i < 4; i++) { const party = ring.map((_, k) => k === i), R = pitchedRoof(ring, 6, 0.32, party, true), q = ring[(i + 1) % 4]; assert.equal(R.gables.length, 1); assert.equal(R.slopes.length, 3); const g = R.gables[0]; assert.ok([g.a, g.c].includes(ring[i]) && [g.a, g.c].includes(q), 'on that wall'); const S = slopesOf(R); assert.equal(S.filter((s) => s.gA >= 0 || s.gB >= 0).length, 2); }
  for (const party of [[true, false, true, false], [false, true, false, true]]) assert.deepEqual(pitchedRoof(ring, 6, 0.32, party, true), pitchedRoof(ring, 6, 0.32, party));
  assert.deepEqual(Object.keys(pitchedRoof(ring, 6)).sort(), ['gables', 'ridge', 'tris']);
});

test('an L has hips on both of its wings, and no hole where they meet', () => {
  for (const [W, D, w, d] of [[14, 8, 6, 5], [11, 9, 5, 7], [16, 7, 7, 9]]) for (const flip of [1, -1]) for (const turn of [0, 0.8]) {
    const c = Math.cos(turn), s = Math.sin(turn), pts = [[0, 0], [W, 0], [W, D], [w, D], [w, D + d], [0, D + d]].map(([x, z]) => ({ x: (x * c - z * s) * flip, z: x * s + z * c })), ring = wallRing(pts), R = pitchedRoof(ring, 6, 0.4, null, true); assert.ok(R.slopes && R.gables.length === 0, `${R.gables.length} gables`);
    for (let i = 0; i < 400; i++) { const u = ((i * 37) % 101) / 101 * W, v = ((i * 53) % 97) / 97 * (D + d); if (u > w && v > D) continue; const x = (u * c - v * s) * flip, z = u * s + v * c, y = over(R.tris, x, z); assert.ok(y !== null && y > 5.99, `hole at ${u}, ${v}`); assert.ok(y <= R.ridge + 0.05); }
  }
});

test('how many: the map first, else the share of that part of the world', () => {
  for (const c of ['mixed', 'isles', 'nordic', 'med', 'asia']) {
    const H = Array.from({ length: 1500 }, (_, i) => ({ id: (i + 1) * 7919, h: 6, kind: 'house', pts: rect(10, 8) })), P = H.filter((b) => buildingLook(b, c).pitched), n = P.filter((b) => buildingLook(b, c).hip).length / P.length; assert.ok(Math.abs(n - builtIn(c).hipped) < 0.05, `${c}: ${n}`);
    assert.ok(H.filter((b) => !buildingLook(b, c).pitched).every((b) => !buildingLook(b, c).hip));
    for (const [roof, want] of [['hipped', true], ['pyramidal', true], ['half-hipped', true], ['gabled', false], ['flat', false]]) assert.ok(H.slice(0, 50).every((b) => hippedRoof({ ...b, roof }, c) === want && buildingLook({ ...b, roof }, c).hip === want), roof);
  }
});

test('its finish: gutters or boards on all four sides, tiles over the ridge and the four edges, chimneys, and nothing that is not a number', () => {
  for (const c of ['mixed', 'isles', 'oldbrick', 'brick']) for (const party of [null, [false, true, false, false]]) {
    const pts = rect(13, 8, 0.4); let id = 5; for (; id < 999; id++) if (buildingLook({ id, h: 6.6, kind: 'house', roof: 'hipped', pts }, c).mat === (c === 'mixed' ? 1 : buildingLook({ id, h: 6.6, kind: 'house', pts }, c).mat)) break;
    const b = { id, h: 6.6, kind: 'house', roof: 'hipped', pts }, look = buildingLook(b, c), ring = wallRing(pts), slope = pitchedRoof(ring, 6.6, eaveOf(c, 2, true), party, look.hip), plan = planWalls(b, look, { ground: 0, roof: 6.6 }), T = newTrim(), did = houseTrim(T, slope, plan, look, b, { climate: c, cover: coverOf(b, c) });
    assert.equal(did.eaves, party ? 3 : 4); assert.equal(did.hips, party ? 2 : 4); assert.equal(did.attics.length + did.dormers.length, party ? did.attics.length : 0); assert.ok(T.pos.length && T.pos.every(Number.isFinite) && T.nor.every(Number.isFinite)); const top = Math.max(...T.pos.filter((_, i) => i % 3 === 1)); assert.ok(top < slope.ridge + 0.15, `${top}`);
    const C = newTrim(); for (let i = 1; i < 60; i++) for (const q of chimneys(C, slope, { ...b, id: i }, 'oldbrick')) assert.ok(q.y > slope.ridge && over(slope.tris, q.x, q.z) > slope.ridge - 0.7, 'on the ridge');
  }
});

test('eaves are deep where it is hot, never past half of the way to the next house, and never before the windows', () => {
  const a = { pts: rect(10, 8) }, b = { pts: rect(6, 6, 0, 11.1, 1) }, c = { pts: rect(6, 6, 0, 40, 40) }, d = { pts: rect(10, 8, 0, 0, 8) }, R = roomRound([a, b, c, d]);
  assert.ok(Math.abs(R(b) - 1.1) < 1e-9); assert.equal(R(a), 0); assert.equal(R(c), EAVES.look);
  assert.equal(eaveOf('mixed'), EAVES.least); assert.equal(eaveOf('isles', 2, true), 0.75); assert.ok(eaveOf('isles', 2, false) * EAVES.steep <= HIP.drop + 1e-9);
  for (const room of [0, 0.4, 1.1, 1.6]) { const e = eaveOf('isles', room, true); assert.ok(e === EAVES.least || 2 * e <= room - EAVES.gap + 1e-9, `${e} at ${room}`); }
});
