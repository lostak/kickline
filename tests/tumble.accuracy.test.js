// A fall is a body's: the bones keep their length, nothing goes into the ground or through a wall, knees and elbows fold the way they do, it ends lying
// down where you are, and then on your haunches over the board (tumble.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BONES, J, N, TUMBLE, frameOf, riseOf, startTumble, stepTumble } from '../src/tumble.js';

/** The joints of somebody standing across a board that goes along yaw, `high` over the ground at x, z */
function stood(x, y, z, yaw) { const s = Math.sin(yaw), c = Math.cos(yaw), q = (f, u, a) => [x + c * f + s * a, y + u, z - s * f + c * a]; return [q(0, 0.8, -0.1), q(0, 0.8, 0.1), q(0.02, 1.3, -0.2), q(0.02, 1.3, 0.2), q(0.05, 1.63, 0), q(0.02, 1.05, -0.36), q(0.02, 1.05, 0.36), q(0.18, 0.84, -0.5), q(0.18, 0.84, 0.5), q(0.17, 0.44, -0.18), q(0.17, 0.44, 0.18), q(0, 0.12, -0.25), q(0, 0.12, 0.25)]; }
const flat = () => 0, stairs = (x, z) => -0.17 * Math.max(0, Math.min(12, Math.floor((z - 1) / 0.3))), bank = (x, z) => Math.max(0, z - 2) * 0.6, wall = (x, z) => (z > 2.5 ? 3 : 0);
const at = (T, i) => [T.p[i * 3], T.p[i * 3 + 1], T.p[i * 3 + 2]], apart = (T, a, b) => Math.hypot(...at(T, a).map((v, k) => v - at(T, b)[k]));
/** The fall as the game has it: you slide on, slower and slower, for a second and a half. each(T, t, pos) after every picture */
function fall(ground, speed, { yaw = 0, up = 0, vy = 0, lean = 0.3, fps = 60, rise = true, each = () => {} } = {}) {
  const y0 = ground(0, 0) + up, T = startTumble(stood(0, y0, 0, yaw), { x: 0, y: vy, z: speed }, lean, up), pos = { x: 0, y: y0, z: 0, yaw }; let v = speed, w = vy, hit = 0;
  for (let t = 1.5; t > 0; t -= 1 / fps) { v *= Math.exp(-3 / fps); const nz = pos.z + v / fps; if (ground(0, nz) - ground(0, pos.z) < 1) pos.z = nz; else v = 0; w -= 11 / fps; pos.y = Math.max(ground(0, pos.z), pos.y + w / fps); if (pos.y <= ground(0, pos.z)) w = 0; hit = Math.max(hit, stepTumble(T, 1 / fps, ground, pos, rise ? riseOf(t) : 0)); each(T, 1.5 - t, pos); }
  return { T, pos, hit };
}
const PLACES = [['flat', flat], ['stairs', stairs], ['bank', bank], ['wall', wall]];

test('bones keep their length and nothing is under the ground, wherever and however fast', () => {
  for (const [name, g] of PLACES) for (const speed of [0, 3, 7, 12]) for (const yaw of [0, 0.7, Math.PI]) for (const up of [0, 1.5]) fall(g, speed, { yaw, up, vy: up ? -4 : 0, lean: yaw - 0.5, each: (T, t) => {
    assert.ok(T.p.every(Number.isFinite), name); if (t > 0.12) for (const [a, b, l, k] of BONES) if (k === 1) assert.ok(Math.abs(apart(T, a, b) - l) < l * 0.3 && (Math.abs(apart(T, a, b) - l) < l * 0.16 || name !== 'flat'), `${name} ${speed} ${yaw} ${up} at ${t.toFixed(2)}: ${a}-${b} is ${apart(T, a, b).toFixed(2)}, not ${l}`);
    for (let i = 0; i < N; i++) { const [x, y, z] = at(T, i); assert.ok(y > g(x, z) - 0.12, `${name} ${speed} ${yaw}: joint ${i} ${(g(x, z) - y).toFixed(2)} m down at ${t.toFixed(2)}`); }
  } });
});

test('it goes down with the speed you had, hands out before your head, and lies there', () => {
  for (const speed of [2, 6, 10]) { let low = 9, first = null; const { T, pos } = fall(flat, speed, { rise: false, each: (T, t) => { const hands = Math.min(T.p[J.HAL * 3 + 1], T.p[J.HAR * 3 + 1]), head = T.p[J.HEAD * 3 + 1]; if (!first && (hands < 0.1 || head < 0.16)) first = hands < 0.1 ? 'hands' : 'head'; if (t > 0.8) low = Math.min(low, T.p[1]); } }); assert.equal(first, 'hands', `${speed}`); assert.ok(low < 0.3, `${speed}: the hips at ${low}`); const f = frameOf(T); assert.ok(f.up[1] < 0.4, 'lying'); assert.ok(Math.hypot(f.hip[0] - pos.x, f.hip[2] - pos.z) < 0.7, `${speed}: ${f.hip} by ${pos.z}`); let v = 0; for (let i = 0; i < N * 3; i++) v = Math.max(v, Math.abs(T.v[i])); assert.ok(v < 1, `at rest: ${v}`); }
  const soft = fall(flat, 2).hit, hard = fall(flat, 2, { up: 2.5, vy: -6 }).hit; assert.ok(hard > soft + 1, `${soft} ${hard}`);
});

test('knees go forward, elbows back, a joint folds only so far', () => {
  for (const [name, g] of PLACES) for (const speed of [3, 8]) fall(g, speed, { each: (T, t) => {
    const f = frameOf(T).front, over = (a, b, c) => at(T, b).reduce((s, v, k) => s + (v - (at(T, a)[k] + at(T, c)[k]) / 2) * f[k], 0); for (const [a, b, c] of [[J.HL, J.KL, J.FL], [J.HR, J.KR, J.FR]]) assert.ok(over(a, b, c) > -0.13, `${name} ${t.toFixed(2)}: a knee bent the wrong way by ${over(a, b, c)}`); for (const [a, b, c] of [[J.SL, J.EL, J.HAL], [J.SR, J.ER, J.HAR]]) assert.ok(over(a, b, c) < 0.09, `${name} ${t.toFixed(2)}: an elbow ${over(a, b, c)}`);
    assert.ok(apart(T, J.HL, J.FL) > 0.24 && apart(T, J.HR, J.FR) > 0.24 && apart(T, J.HEAD, J.HL) > 0.5, name);
  } });
});

test('down the stairs you go down the stairs, and into a wall not through it', () => {
  const s = fall(stairs, 9, { rise: false }); assert.ok(frameOf(s.T).hip[1] < -0.3, `${frameOf(s.T).hip}`); fall(wall, 9, { each: (T, t) => { for (let i = 0; i < N; i++) assert.ok(T.p[i * 3 + 2] < 2.56, `joint ${i} at ${T.p[i * 3 + 2]} after ${t}`); } });
  fall(wall, 9, { each: (T) => { for (let i = 0; i < N; i++) assert.ok(T.p[i * 3 + 1] < 2.3, 'nobody is thrown up it'); } });
});

test('from high up you come down flat, not on your head', () => {
  for (const up of [0.8, 1.6, 2.5, 4]) for (const speed of [3, 9]) { let by = null; fall(flat, speed, { up, vy: -1, rise: false, each: (T, t) => { if (by !== null) return; let low = 9, who = 0; for (let i = 0; i < N; i++) if (T.p[i * 3 + 1] < low) { low = T.p[i * 3 + 1]; who = i; } if (low < 0.16) by = [who, frameOf(T).up[1]]; } }); assert.ok(by && by[0] !== J.HEAD && by[1] > -0.35, `${up} m, ${speed} m/s: ${by}`); }
});

test('at the end you are on your haunches over the board, across it, whichever way you lay', () => {
  for (const [name, g] of PLACES.slice(0, 3)) for (const yaw of [0, 1.2, Math.PI, -2]) for (const speed of [2, 8]) { const { T, pos } = fall(g, speed, { yaw }), f = frameOf(T); assert.ok(f.hip[1] - pos.y > 0.3 && f.hip[1] - pos.y < 0.7, `${name} ${yaw} ${speed}: hips ${f.hip[1] - pos.y}`); assert.ok(f.up[1] > 0.6, `${name} ${yaw} ${speed}: ${f.up}`); assert.ok(Math.hypot(f.hip[0] - pos.x, f.hip[2] - pos.z) < 0.35); assert.ok(f.across[0] * Math.sin(yaw) + f.across[2] * Math.cos(yaw) > 0.75, `${name} ${yaw} ${speed}: across ${f.across}`); }
  assert.equal(riseOf(1.5), 0); assert.equal(riseOf(1), 0); assert.equal(riseOf(0.1), 1); assert.ok(riseOf(0.3) > 0.5 && riseOf(0.55) < 0.1); assert.ok(TUMBLE.up < 1, 'you have lain there first');
});

test('the same fall at 30, 60 and 120 pictures a second', () => {
  const at3 = [30, 60, 120].map((fps) => frameOf(fall(flat, 6, { fps, rise: false }).T).hip.slice()); for (const q of at3) assert.ok(Math.hypot(q[0] - at3[1][0], q[2] - at3[1][2]) < 0.35, JSON.stringify(at3));
  const T = startTumble(stood(0, 0, 0, 0), { x: 0, y: 0, z: 3 }), was = T.p.slice(); stepTumble(T, 0, flat); assert.deepEqual(T.p, was, 'a picture that stands still stands still');
});
