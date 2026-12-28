// The camera and spins (src/camera.js): a 360 turns the skater, not the picture, at any speed
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { ChaseCam } from '../src/camera.js';
const flat = { height: () => 0, eye: 0 }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), DT = 1 / 60;
const rider = (v, o = {}) => ({ pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: v }, yaw: 0, grounded: true, air: null, lip: null, grind: null, bail: 0, switchStance: false, ...o });
// rolls, jumps and turns by `deg` in 0.6 s, lands, rolls on; the most the picture turned
const spin = (v, deg, stance = false) => {
  const cam = new ChaseCam(0), s = rider(v, stance ? { yaw: Math.PI, switchStance: true } : {}); let most = 0; const y0 = s.yaw;
  const go = (n, f) => { for (let i = 0; i < n; i++) { f(i / n); s.pos.z += v * DT; cam.update(DT, s, flat, {}); most = Math.max(most, Math.abs(wrap(cam.aim.x))); } };
  go(60, () => {}); s.grounded = false; s.air = { t: 0 }; go(36, (k) => { s.yaw = y0 + deg * Math.PI / 180 * k; s.pos.y = 2.4 * k * (1 - k); }); s.yaw = y0 + deg * Math.PI / 180; s.pos.y = 0; s.grounded = true; s.air = null; if (Math.abs(deg) % 360 === 180) s.switchStance = !s.switchStance; go(60, () => {}); return most * 180 / Math.PI;
};
test('180, 360, 540: the picture stays, fast, slow and standing, riding forward or fakie', () => { for (const v of [0, 0.5, 1.2, 2, 3, 4, 6, 10]) for (const deg of [180, -180, 360, -360, 540]) for (const f of [false, true]) { const m = spin(v, deg, f); assert.ok(m < 1, `${deg} at ${v} m/s${f ? ' fakie' : ''}: the picture turned ${m.toFixed(0)} degrees`); } });
test('it still comes round when you turn on the ground, and follows the way you fly', () => {
  const cam = new ChaseCam(0), s = rider(5); s.yaw = 1; s.vel = { x: 5 * Math.sin(1), y: 0, z: 5 * Math.cos(1) }; for (let i = 0; i < 120; i++) cam.update(DT, s, flat, {}); assert.ok(Math.abs(cam.aim.x - 1) < 0.02);
  s.grounded = false; s.air = { t: 0 }; s.vel = { x: 2, y: 0, z: 0 }; for (let i = 0; i < 120; i++) cam.update(DT, s, flat, {}); assert.ok(Math.abs(cam.aim.x - Math.PI / 2) < 0.05);
});
