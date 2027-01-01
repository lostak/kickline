// What wheels leave behind (src/marks.js): where they touched, when there is something to leave it in, and gone after a while
import test from 'node:test'; import assert from 'node:assert/strict';
import { Marks, contacts, boardYaw, markLeft, markMesh, MARK } from '../src/marks.js';
import { TRUCK } from '../src/board.js';

const rider = (x, z, yaw = 0, more = {}) => ({ pos: { x, y: 0, z }, vel: { x: Math.sin(yaw) * 6, y: 0, z: Math.cos(yaw) * 6 }, yaw, grounded: true, ...more }), flat = { height: () => 0 };
const ride = (M, n, more, how, at = (i) => [0, i * 0.1]) => { for (let i = 0; i < n; i++) { const [x, z] = at(i); M.tick('me', rider(x, z, 0, typeof more === 'function' ? more(i) : more), { ...flat, now: i / 60, ...how }); } };
const strips = (M) => Array.from({ length: M.count }, (_, i) => Array.from({ length: 4 }, (_, k) => [...M.pos.slice(i * 12 + k * 3, i * 12 + k * 3 + 3)]));

test('the wheels: left and right of you as you roll, the two trucks across your way in a powerslide', () => {
  const [a, b] = contacts(rider(3, 4, 0.7)), side = [Math.cos(0.7), -Math.sin(0.7)]; for (const [c, k] of [[a, -1], [b, 1]]) { assert.ok(Math.abs((c.x - 3) * side[0] + (c.z - 4) * side[1] - k * TRUCK.WHEEL) < 1e-9); assert.ok(Math.abs((c.x - 3) * Math.sin(0.7) + (c.z - 4) * Math.cos(0.7)) < 1e-9); }
  const s = rider(0, 0, 0, { powerslide: { side: 1, time: 0.2 } }), [p, q] = contacts(s); assert.ok(Math.abs(Math.hypot(p.x - q.x, p.z - q.z) - 2 * TRUCK.Z) < 1e-9); assert.ok(Math.abs(p.x - q.x) > 0.45, 'far apart across the way you go'); assert.equal(boardYaw(rider(0, 0, 0.3)), 0.3);
});
test('two unbroken tracks in the snow, a wheel wide and as far apart as the wheels; none where there is no snow', () => {
  const M = new Marks(); ride(M, 101, {}, { snow: 1 }); const S = strips(M); assert.ok(M.count > 90 && M.count < 145, `${M.count}`);
  const L = S.filter((q) => q[0][0] < 0), R = S.filter((q) => q[0][0] > 0); assert.equal(L.length, R.length); for (const T of [L, R]) { const len = T.reduce((s, q) => s + q[2][2] - q[0][2], 0); assert.ok(len > 9.7 && len < 10.01, `${len}`); for (let i = 1; i < T.length; i++) assert.deepEqual(T[i].slice(0, 2), T[i - 1].slice(2), 'no gap'); for (const q of T) { assert.ok(Math.abs(Math.abs(q[0][0] - q[1][0]) - MARK.wheel) < 1e-6); assert.ok(Math.abs(Math.abs((q[0][0] + q[1][0]) / 2) - TRUCK.WHEEL) < 1e-6); } }
  const N = new Marks(); ride(N, 60, {}, { snow: 0 }); assert.equal(N.count, 0); ride(N, 60, {}, { snow: 1, keep: () => 0.05 }); assert.equal(N.count, 0, 'the park is swept');
});
test('a powerslide leaves two dark bands on bare ground as long as it lasts; in the air, on a rail, on foot and standing still nothing', () => {
  const M = new Marks(); ride(M, 100, (i) => (i >= 30 && i < 70 ? { powerslide: { side: 1, time: i / 60 } } : {}), {}); const S = strips(M); assert.ok(M.count > 30); assert.ok(S.every((q) => q.every((p) => p[2] > 2.6 && p[2] < 7.3)), 'only where you slid'); assert.ok([...Array(M.count).keys()].every((i) => M.info[i * 16 + 2] === 1));
  for (const more of [{ grounded: false }, { grind: {} }, { walk: true }, { bail: 1 }, { manual: {} }]) { const Q = new Marks(); ride(Q, 50, more, { snow: 1 }); assert.equal(Q.count, 0, JSON.stringify(more)); }
  const Q = new Marks(); ride(Q, 50, {}, { snow: 1 }, () => [0, 0]); assert.equal(Q.count, 0, 'standing'); ride(Q, 4, {}, { snow: 1 }, (i) => [0, i * 30]); assert.equal(Q.count, 0, 'put somewhere else: no line there');
  const J = new Marks(); ride(J, 60, (i) => ({ grounded: i < 20 || i > 40 }), { snow: 1 }); assert.ok(strips(J).every((q) => q[2][2] - q[0][2] < 0.3) && !strips(J).some((q) => q[0][2] > 2.1 && q[2][2] < 3.9), 'a jump is a gap');
});
test('on a slope they lie on it, over a ledge they break; the oldest make room, and only what is new goes to the graphics', () => {
  const M = new Marks(); ride(M, 60, {}, { snow: 1, height: (x, z) => z * 0.3 }); for (const q of strips(M)) for (const p of q) assert.ok(Math.abs(p[1] - p[2] * 0.3 - MARK.lift) < 0.02); const E = new Marks(); ride(E, 60, {}, { snow: 1, height: (x, z) => (z > 3 ? -1 : 0) }); assert.ok(strips(E).every((q) => Math.abs(q[0][1] - q[2][1]) < 0.01), 'no strip down a wall');
  const S = new Marks(50), m = markMesh(S); ride(S, 20, {}, { snow: 1 }); m.sync(1); assert.ok(m.visible && m.geometry.attributes.position.updateRanges[0].count === S.count * 12); assert.ok(S.to < S.from, 'taken'); ride(S, 400, {}, { snow: 1 }); assert.equal(S.count, 50); assert.ok([...S.pos].every(Number.isFinite)); S.clear(); m.sync(2); assert.equal(m.visible, false);
});
test('they fade: whole at first, gone after their time, a slide sooner than a track', () => {
  for (const slide of [false, true]) { const L = slide ? MARK.life.slide : MARK.life.snow; assert.equal(markLeft(0, slide), 1); assert.equal(markLeft(L * 0.5, slide), 1); assert.ok(Math.abs(markLeft(L * (1 + MARK.full) / 2, slide) - 0.5) < 1e-9); assert.equal(markLeft(L, slide), 0); } assert.ok(MARK.life.slide < MARK.life.snow);
});
