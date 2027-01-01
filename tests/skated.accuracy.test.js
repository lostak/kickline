// A park that has been skated for years (src/skated.js): wax on the edges, wheel lines on the ground they belong to, nowhere else
import test from 'node:test'; import assert from 'node:assert/strict';
import { skatedIn, skatedSteps, spotRails, SKATED } from '../src/skated.js';
import { buildSpots, World } from '../src/world.js';

const LINE = 0, EDGE = 1, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''}: ${a}, not ${b}`);
const points = (M, kind) => { const out = []; for (let i = 0; i < M.pos.length / 3; i++) { const [u, v, k, strong] = M.info.slice(i * 4, i * 4 + 4); if (kind === undefined || k === kind) out.push({ x: M.pos[i * 3], y: M.pos[i * 3 + 1], z: M.pos[i * 3 + 2], u, v, k, strong }); } return out; };
const inSpot = (b) => (x, z) => x > b[0] && x < b[1] && z > b[2] && z < b[3], parks = buildSpots().filter((s) => s.bounds).map((s) => { const w = new World([s]), h = (x, z, y) => w.height(x, z, false, y); return { s, h, opts: { ok: inSpot(s.bounds), ramps: s.features.filter((f) => f.type === 'wedge'), area: s.bounds } }; });

test('a ledge: waxed along its edge, on top and down its side, and the lines beside it lie on the ground on the side that falls away', () => {
  for (const s of [1, -1]) {
    const top = (x, z) => (z * s >= 0 && z * s <= 1 && Math.abs(x) <= 5 ? 0.4 : 0), M = skatedIn([{ kind: 'ledge', pts: [[-5, 0.4, 0], [5, 0.4, 0]] }], top), E = points(M, EDGE); assert.ok(E.length > 30);
    const over = E.filter((p) => p.y > 0.4), side = E.filter((p) => p.y <= 0.4); assert.ok(over.length && side.length); for (const p of over) { near(p.y, 0.406, 1e-6, 'on top'); assert.ok(p.z * s <= SKATED.wax + 1e-9 && p.z * s > -0.02, 'from the edge inward'); if (p.u < 0) near(p.z, 0, 0.01, 'darkest at the edge'); }
    for (const p of side) { near(p.z * s, -0.006, 1e-6, 'just off its face'); assert.ok(p.y >= 0.4 - SKATED.face - 1e-9); } const mid = over.filter((p) => Math.abs(p.x) < 1)[0], tip = over.filter((p) => Math.abs(p.x) > 4.99)[0]; assert.ok(mid.strong > tip.strong * 1.5, 'most in the middle');
    const L = points(M).filter((p) => p.k !== EDGE); assert.ok(L.length > 40); for (const p of L) { near(p.y, SKATED.lift, 0.003, 'on the ground'); assert.ok(p.z * s < 0, 'beside it, not under it'); }
  }
  const flat = () => 0; assert.equal(skatedIn([{ kind: 'ledge', pts: [[-5, 0.1, 0], [5, 0.1, 0]] }], flat).n, 0, 'a low edge is no ledge'); assert.equal(skatedIn([{ kind: 'ledge', pts: [[-5, 3, 0], [5, 3, 0]] }], (x, z) => (z > 0 ? 3 : 0)).n, 0, 'nor a wall'); assert.equal(skatedIn([{ kind: 'curb', hidden: true, pts: [[-5, 0.15, 0], [5, 0.15, 0]] }], flat).n, 0);
});
test('a handrail down stairs: ridden up to at the top, landed past the bottom, no line over the steps', () => {
  const g = (x) => (x < 0 ? 1.5 : x > 2.4 ? 0 : 1.5 - 0.3 * Math.ceil(x / 0.48)), M = skatedIn([{ kind: 'rail', pts: [[0, 2.35, 0], [2.4, 0.85, 0]] }], g), P = points(M); assert.ok(P.length > 50); const up = P.filter((p) => p.x < 0), down = P.filter((p) => p.x > 2.4); assert.equal(up.length + down.length, P.length, 'none on the steps');
  assert.ok(up.length > 20 && down.length > 20); for (const p of up) near(p.y, 1.5 + SKATED.lift, 0.003); for (const p of down) near(p.y, SKATED.lift, 0.003); assert.ok(Math.max(...down.map((p) => p.x)) > 5 && Math.max(...down.filter((p) => p.strong > 0.5).map((p) => p.x)) < 9);
});
test('in the parks of the app every mark lies on what you ride: not under it, not in the air, inside the park', () => {
  for (const { s, h, opts } of parks) {
    const M = skatedIn(spotRails(s), h, opts), b = s.bounds; assert.ok(M.n < SKATED.most && M.pos.every(Number.isFinite) && M.info.every(Number.isFinite), s.id); assert.equal(M.info.length / 4, M.pos.length / 3); assert.ok(M.idx.every((i) => i < M.pos.length / 3)); assert.equal(M.idx.length, M.n * 6);
    let bad = 0, all = 0; for (const p of points(M)) { if (p.k === EDGE) continue; all++; let lo = Infinity, hi = -Infinity; for (const [a, c] of [[0, 0], [0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03]]) { const y = h(p.x + a, p.z + c, p.y + 0.05); lo = Math.min(lo, y); hi = Math.max(hi, y); } if (p.y < lo - 0.01 || p.y > hi + 0.05) bad++; assert.ok(p.x > b[0] - 1 && p.x < b[1] + 1 && p.z > b[2] - 1 && p.z < b[3] + 1, `${s.id}: outside`); }
    assert.ok(bad <= all * 0.004, `${s.id}: ${bad} of ${all} off the ground`);
  }
});
test('the walls of a pool carry lines up to the coping, and it is black right under it', () => {
  const { s, h, opts } = parks.find((p) => p.s.id === 'moon-bowl'); for (const r of s.rails.filter((q) => q.kind === 'coping')) {
    const M = skatedIn([r], h, opts), L = points(M, LINE), E = points(M, EDGE), top = r.pts[0][1]; assert.ok(L.length > 200); const d = (p) => Math.min(...r.pts.map((q) => Math.hypot(p.x - q[0], p.z - q[2]))); assert.ok(L.filter((p) => p.y > top - 0.4 && p.y < top).length > 20, 'high on the wall'); assert.ok(L.filter((p) => p.y < top - 1).length > 50, 'and down in it');
    assert.ok(L.every((p) => p.y < top + 0.03), 'none on the deck'); for (const p of E) assert.ok(p.y < top && p.y > top - 1.2 && d(p) < 0.4, `right under the coping: ${p.y}`);
  }
});
test('a ditch has lines up both its banks, and no black edge: it has no coping', () => {
  const { s, h, opts } = parks.find((p) => p.s.id === 'spillway'), M = skatedIn(spotRails(s), h, opts), L = points(M, LINE); assert.equal(points(M, EDGE).length, 0); for (const e of [-1, 1]) assert.ok(L.filter((p) => (p.x - 150) * e > 2 && p.y > -1.2).length > 100, 'up that bank');
});
test('the same every time, and bit by bit it comes to the same as at once', () => {
  const { s, h, opts } = parks[0], a = skatedIn(spotRails(s), h, opts), b = skatedIn(spotRails(s), h, opts); assert.deepEqual(a, b); const G = skatedSteps(spotRails(s), h, opts); let n = 0, q; do { q = G.next(); n++; } while (!q.done); assert.ok(n > 40, 'in many bits'); assert.deepEqual(q.value, a);
  const few = skatedIn(spotRails(s), h, { ...opts, most: 300 }); assert.ok(few.n <= 300 && few.n > 200);
  const open = skatedIn([], () => 0, { area: [0, 60, 0, 40], ok: (x) => x < 30 }), P = points(open); assert.ok(P.length > 300, 'an empty floor has been skated too'); assert.ok(P.every((p) => p.x < 31 && Math.abs(p.y - SKATED.lift) < 0.002)); assert.ok(P.some((p) => p.x < 10) && P.some((p) => p.x > 20 && p.z > 20));
});
