// A rider who has fallen stays in the picture, also on a phone held upright, whichever way they went down (src/camera.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ChaseCam, LAID } from '../src/camera.js';
import { createWorld } from '../src/world.js';

// where p is in the picture, -1..1 from the left and from the bottom
function seen({ pos, look, fov }, p, aspect) {
  const d = ['x', 'y', 'z'].map((k) => look[k] - pos[k]), l = Math.hypot(...d), f = d.map((v) => v / l), h = Math.hypot(f[0], f[2]), r = [-f[2] / h, 0, f[0] / h], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], q = [p.x - pos.x, p.y - pos.y, p.z - pos.z];
  const dot = (a) => a[0] * q[0] + a[1] * q[1] + a[2] * q[2], z = dot(f), t = Math.tan((fov * Math.PI) / 360); return { x: dot(r) / z / t / aspect, y: dot(u) / z / t };
}
const PORTRAIT = 412 / 915, dt = 1 / 60;
function fall(turn, back = false, v = 0.6) {
  const w = createWorld(), c = new ChaseCam(), s = { pos: { x: 0, y: w.height(0, 0), z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, grounded: true, bail: 0 }; c.reset(0); let r, last = null, step = null, jerk = 0;
  for (let i = 0; i < 60; i++) c.update(dt, s, w, {}); s.yaw = turn; const k = back ? -1 : 1; s.vel = { x: Math.sin(turn) * v * k, y: 0, z: Math.cos(turn) * v * k }; s.bail = 1.5;      // (turned on the spot, then down: the camera stays where it was)
  for (let i = 0; i < 80; i++) { s.pos.x += s.vel.x * dt; s.pos.z += s.vel.z * dt; s.vel.x *= 0.96; s.vel.z *= 0.96; s.bail -= dt; r = c.update(dt, s, w, {}); const at = [r.look.x, r.look.y, r.look.z]; const go = last && at.map((q, m) => q - last[m]); if (step) jerk = Math.max(jerk, Math.hypot(...go.map((q, m) => q - step[m]))); step = go; last = at; if (i === 59) { r.jerk = jerk; r.s = structuredClone(s); return { r, s: r.s, k, c, w, live: s }; } }
}

test('feet, middle and head of a fallen rider are in an upright phone\'s picture, whichever way they fell', () => {
  for (let i = 0; i < 12; i++) for (const back of [false, true]) {
    const a = (i / 12) * Math.PI * 2, { r, s, k } = fall(a, back);
    for (const [name, m, y] of [['feet', 0, 0.1], ['middle', LAID.out, 0.25], ['head', 1.65, 0.25]]) { const p = seen(r, { x: s.pos.x + Math.sin(a) * k * m, y: s.pos.y + y, z: s.pos.z + Math.cos(a) * k * m }, PORTRAIT); assert.ok(Math.abs(p.x) < 0.8, `${name}, turned ${(a * 57.3).toFixed(0)}, back ${back}: ${p.x.toFixed(2)} of half the width`); assert.ok(p.y > -0.75 && p.y < 0.6, `${name}: ${p.y.toFixed(2)} up`); }
  }
});

test('the look moves there without a jerk, and back again when the rider is up', () => {
  const { r, live, c, w } = fall(Math.PI / 2); assert.ok(r.jerk < 0.025, `${r.jerk} m a frame faster from one frame to the next`); live.bail = 0; live.vel = { x: 0, y: 0, z: 0 }; let q; for (let i = 0; i < 240; i++) q = c.update(dt, live, w, {});
  const p = seen(q, { x: live.pos.x, y: live.pos.y + 0.9, z: live.pos.z }, PORTRAIT); assert.ok(Math.abs(p.x) < 0.05, `${p.x}`); assert.equal(c.fell, 0);
});
