// The hippie jump: you go up, the board rolls on under you along the ground, and is there when you come down. Over a
// bar and under it at once; never through a ledge, a curb or a bar in your shins.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkater, step, emptyInput, G, HIPPIE_JUMP } from '../src/physics.js';
import * as T from '../src/tricks.js';
import { snapRide } from '../src/replay.js';
import { encodeState, decodeState } from '../src/net/state.js';
import { createCity } from '../src/citystreets.js';

const DT = 1 / 120, flat = (height = () => 0, rails = []) => ({ size: 1000, rails, height, normal: () => ({ x: 0, y: 1, z: 0 }) }), bar = (z, y, x = 3) => ({ id: 0, kind: 'rail', pts: [[-x, y, z], [x, y, z]] });
// roll along +z at `speed`, load for `load` steps from the start, jump, and carry on until you are down (or for `far` steps)
function go(world, { speed = 6, load = 30, dir = 'l', at = {}, steps = 400, inp = {} } = {}) {
  const s = createSkater(world, { x: 0, z: 0, yaw: 0, speed, ...at }), out = { ev: [], gap: 0, top: 0, s, up: null }; let air = false;
  for (let i = 0; i < steps; i++) {
    const ev = step(world, s, { ...emptyInput(), ...(air ? inp : {}), dir: i < load ? dir : 'n', ollie: i < load, grab: i < load + 2, press: i === 3 ? 'grab' : null }, DT); out.ev.push(...ev); if (!s.grounded && !air) { air = true; out.up = { z: s.pos.z, vy: s.vel.y, v: s.vel.z }; }
    if (s.air && s.air.hippie) { const b = s.air.board; out.board = { ...b }; if (!s.air.lost) out.gap = Math.max(out.gap, Math.hypot(b.x - s.pos.x, b.z - s.pos.z)); out.top = Math.max(out.top, s.pos.y - b.y); assert.ok(Math.abs(b.y - world.height(b.x, b.z)) < 1e-9, 'the board is on the ground'); }
    if (air && (s.grounded || s.bail > 0)) break;
  } out.land = out.ev.find((e) => e.type === 'land'); out.bail = out.ev.find((e) => e.type === 'bail'); out.over = out.ev.find((e) => e.type === 'over'); return out;
}

test('up and down again, the board under you all the way, rolling on at your speed', () => {
  for (const [dir, load] of [['l', 30], ['r', 60], ['l', 8]]) {
    const r = go(flat(), { dir, load }); assert.ok(r.land && !r.bail); assert.ok(r.gap < 1e-9, `${r.gap} m apart`); assert.ok(r.top > 0.7 && r.top < 1.9, `${r.top} m up`); assert.ok(Math.abs(r.top - (r.up.vy ** 2) / (2 * G)) < 0.08); assert.ok(Math.abs(r.s.vel.z - r.up.v) < 0.05, 'no speed lost');
    const t = T.scoreAir(r.land.air, r.land.height); assert.equal(t.name, 'Hippie Jump'); assert.ok(t.points >= T.HIPPIE.pts && t.points < T.HIPPIE.pts * 1.5, String(t.points)); assert.deepEqual(T.inBook(t.name), ['Hippie Jump']); assert.ok(!r.over);
  }
  // nothing else goes on up there: no spin, no flip, no grab of a board that isn't there, and no grind
  const w = flat(() => 0, [{ id: 0, kind: 'rail', pts: [[0, 0.7, -20], [0, 0.7, 60]] }]), r = go(w, { load: 40, inp: { steer: 1, press: 'flip', grab: true } }); assert.ok(r.land && !r.ev.some((e) => /grind|flip/i.test(e.type))); assert.ok(Math.abs(r.s.yaw) < 1e-9); assert.equal(r.land.air.flips.length + r.land.air.grabs.length, 0);
  // the other foot jumps are as they were
  assert.equal(go(flat(), { dir: 'n' }).land.air.hippie, undefined); assert.ok(!go(flat(), { dir: 'u' }).board);
});

test('a bar: you over it, the board under it, and it pays; too early and it has your shins', () => {
  const r = go(flat(() => 0, [bar(3.5, 0.5)])); assert.ok(r.land && !r.bail, r.bail && r.bail.reason); assert.equal(r.over.pts, T.HIPPIE_OVER.pts); assert.equal(r.land.air.bars, 1); assert.ok(r.ev.indexOf(r.over) > r.ev.indexOf(r.land));
  const two = go(flat(() => 0, [bar(3, 0.45), { ...bar(4, 0.45), id: 1 }]), { load: 40 }); assert.equal(two.over.pts, 2 * T.HIPPIE_OVER.pts);
  const early = go(flat(() => 0, [bar(1.75, 0.6)])); assert.equal(early.bail.reason, 'Caught your feet on the bar'); assert.ok(!early.land && !early.over);
  assert.ok(!go(flat(() => 0, [bar(3.5, HIPPIE_JUMP.bar - 0.04)])).over, 'nothing rolls under a bar that low'); assert.ok(!go(flat(() => 0, [{ ...bar(3.5, 0.5), pts: [[2, 0.5, 3.5], [5, 0.5, 3.5]] }])).over, 'past the end of it');
});

test('the board stops at what it cannot roll over, and then it is not there when you come down', () => {
  const box = go(flat((x, z) => (z > 3 && z < 3.6 ? 0.4 : 0))); assert.equal(box.bail.reason, 'The board stayed behind'); assert.ok(box.board.z < 3 && box.board.z > 2.8, `it stands at ${box.board.z}`); assert.ok(!box.land);
  assert.equal(go(flat((x, z) => (z > 3 ? 0.14 : 0))).bail.reason, 'The board stayed behind', 'a curb too'); assert.equal(go(flat((x, z) => (z > 3 ? -1 : 0))).bail.reason, 'The board stayed behind', 'and a ledge down');
  // a gentle bank it takes, up and down, and stairs down of a few cm
  assert.ok(go(flat((x, z) => Math.max(0, z - 2) * 0.2)).land); assert.ok(go(flat((x, z) => -Math.max(0, z - 2) * 0.2)).land); assert.ok(go(flat((x, z) => (z > 3 ? -0.14 : 0))).land);
  assert.equal(go(flat((x, z) => (z > 2.6 ? 4 : 0))).bail.reason, 'Slammed into a wall');
});

test('your friends and the replay see it too', () => {
  const s = createSkater(flat(), { x: 0, z: 0, yaw: 0, speed: 6 }); for (let i = 0; i < 60; i++) step(flat(), s, { ...emptyInput(), dir: 'l', ollie: i < 30, grab: i < 32, press: i === 3 ? 'grab' : null }, DT); assert.ok(s.air && s.air.hippie);
  const f = snapRide(s, 1), was = { ...f.air.board }; step(flat(), s, emptyInput(), DT); assert.deepEqual(f.air.board, was, 'a copy'); assert.ok(f.air.hippie); const g = decodeState(JSON.parse(JSON.stringify(encodeState(s, 5)))); assert.ok(g.air.hippie && !g.grounded); assert.equal(decodeState(encodeState(createSkater(flat(), { x: 0, z: 0, yaw: 0 }), 5)).air, null);
});

test('there are bars for it in the city, with room to roll under and to land', () => {
  const { world } = createCity(); let n = 0; for (const r of world.rails) if (r.kind === 'rail') for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b[0] - a[0], b[2] - a[2]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], nx = -(b[2] - a[2]) / L, nz = (b[0] - a[0]) / L; if (L < 2) continue; const h = Array.from({ length: 25 }, (_, k) => world.height(m[0] + nx * (k / 2 - 6), m[2] + nz * (k / 2 - 6))); if (Math.max(...h) - Math.min(...h) > 0.05 || m[1] - h[12] < HIPPIE_JUMP.bar || m[1] - h[12] > 1) continue;
    const r1 = go(world, { at: { x: m[0] - nx * 3.6, z: m[2] - nz * 3.6, yaw: Math.atan2(nx, nz) } }); assert.ok(r1.over && !r1.bail, `${m}: ${r1.bail && r1.bail.reason}`); n++; }
  assert.ok(n >= 3, `${n} of them`);
});
