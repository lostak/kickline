// Watching a friend (src/spectate.js + crew.liveGhosts): the chase camera on their ghost, the bar's
// text, cycling riders, handing the camera back when you ride or they leave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Spectator, riderOf, doingOf, wantsRide } from '../src/spectate.js';
import { emptyInput } from '../src/physics.js';
import { Crew } from '../src/crew.js';

const flat = { height: () => 0 };
const ghost = (id, name, s) => ({ id, name, s: { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, grounded: true, ...s } });

test('a ghost reads as a rider to the chase camera; what they are doing reads for the bar', () => {
  const r = riderOf({ pos: { x: 1, y: 2, z: 3 }, yaw: 0.5, grounded: false, switchStance: true });
  assert.deepEqual(r.pos, { x: 1, y: 2, z: 3 });
  assert.deepEqual(r.vel, { x: 0, y: 0, z: 0 });
  assert.equal(r.yaw, 0.5); assert.equal(r.switchStance, true); assert.equal(r.grounded, false);
  assert.deepEqual(r.air, { vert: false });
  assert.equal(riderOf({ pos: { x: 0, y: 0, z: 0 }, grounded: true }).air, null);
  assert.equal(doingOf({ grind: { name: '50-50' }, grounded: true }), '50-50');
  assert.equal(doingOf({ manual: { name: 'Nose Manual' }, grounded: true }), 'Nose Manual');
  assert.equal(doingOf({ bail: 1, grind: { name: '50-50' } }), 'Slam');
  assert.equal(doingOf({ grounded: false, grab: { name: 'Indy' } }), 'Indy');
  assert.equal(doingOf({ grounded: false }), 'Air');
  assert.equal(doingOf({ grounded: true, vel: { x: 3, y: 0, z: 4 } }), '18 km/h');   // 5 m/s
  assert.equal(doingOf({ grounded: true, vel: { x: 0.1, y: 0, z: 0 } }), '');
  assert.equal(doingOf(null), '');
});

test('any riding input takes the camera back; standing still does not', () => {
  assert.equal(wantsRide(emptyInput()), false);
  assert.equal(wantsRide(null), false);
  for (const k of ['push', 'brake', 'ollie', 'slide', 'grab', 'special']) assert.equal(wantsRide({ ...emptyInput(), [k]: true }), true, k);
  assert.equal(wantsRide({ ...emptyInput(), steer: 0.4 }), true);
  assert.equal(wantsRide({ ...emptyInput(), steer: 0.01 }), false, 'a resting stick');
  assert.equal(wantsRide({ ...emptyInput(), dir: 'u' }), true);
  assert.equal(wantsRide({ ...emptyInput(), press: 'flip' }), true);
});

test('the camera follows the watched rider: behind them, looking at them, no jumps', () => {
  const w = new Spectator();
  const g = ghost('a', 'Sam', { vel: { x: 0, y: 0, z: 6 } });
  assert.equal(w.start('zz', [g]), false, 'no such rider');
  assert.equal(w.on, false);
  assert.equal(w.start('a', [g]), true);
  let prev = null, maxStep = 0, r;
  for (let i = 0; i < 240; i++) {
    g.s.pos.z += 6 / 60;
    r = w.update(1 / 60, [g], flat, emptyInput());
    const c = r.cam.pos;
    if (prev) maxStep = Math.max(maxStep, Math.hypot(c.x - prev.x, c.y - prev.y, c.z - prev.z));
    prev = { ...c };
  }
  const c = r.cam;
  assert.ok(c.pos.z < g.s.pos.z - 3 && c.pos.z > g.s.pos.z - 7, `behind them: cam z ${c.pos.z.toFixed(2)}, rider ${g.s.pos.z.toFixed(2)}`);
  assert.ok(Math.abs(c.pos.x - g.s.pos.x) < 0.3, 'straight behind');
  assert.ok(c.pos.y > 1 && c.pos.y < 3.5, `at chase height ${c.pos.y.toFixed(2)}`);
  assert.ok(Math.hypot(c.look.x - g.s.pos.x, c.look.z - g.s.pos.z) < 2.5, 'looking at them');
  assert.ok(maxStep < 6 / 60 + 0.05, `camera moved at most ${maxStep.toFixed(3)} m a frame (rider 0.1)`);
  assert.equal(r.name, 'Sam');
  assert.equal(r.doing, '22 km/h');
  assert.equal(r.ghost, g);
});

test('cycling riders goes by name and wraps both ways', () => {
  const gs = [ghost('3', 'Cleo'), ghost('1', 'Ana'), ghost('2', 'Ben')];
  const w = new Spectator();
  assert.equal(w.cycle(gs, 1), '1', 'first press: the first by name');
  assert.equal(w.cycle(gs, 1), '2');
  assert.equal(w.cycle(gs, 1), '3');
  assert.equal(w.cycle(gs, 1), '1', 'wraps');
  assert.equal(w.cycle(gs, -1), '3', 'back wraps');
  assert.equal(w.cycle(gs, -1), '2');
  assert.equal(w.cycle([], 1), null);
  const v = new Spectator();
  assert.equal(v.cycle(gs, -1), '3', 'first press back: the last by name');
});

test('riding hands the camera back at once; a rider who left is waited for 1.5 s, then given up', () => {
  const g = ghost('a', 'Sam');
  let wall = 0;
  const w = new Spectator(() => wall); w.start('a', [g]);
  assert.deepEqual(w.update(1 / 60, [g], flat, { ...emptyInput(), push: true }), { stopped: 'ride' });
  assert.equal(w.on, false);
  assert.equal(w.update(1 / 60, [g], flat, emptyInput()), null, 'not watching: nothing');
  w.start('a', [g]);
  let r;
  for (let i = 0; i < 15; i++) { r = w.update(0.1, [], flat, emptyInput()); assert.deepEqual(r, { hold: true }); wall += 100; }   // 1.4 s
  assert.ok(w.update(1 / 60, [g], flat, emptyInput()).cam, 'they came back in time: still watching');
  let n = 0;
  do { r = w.update(0.1, [], flat, emptyInput()); n++; wall += 100; } while (r && r.hold && n < 50);
  assert.deepEqual(r, { stopped: 'gone' });
  assert.ok(n >= 16 && n <= 17, `given up after ${(n - 1) / 10} s`);
  assert.equal(w.on, false);
  // the wait is wall time: a slow phone (capped 0.05 s game steps, 4 frames a second) still gives up in 1.5 s
  w.start('a', [g]); n = 0;
  do { r = w.update(0.05, [], flat, emptyInput()); n++; wall += 250; } while (r && r.hold && n < 50);
  assert.deepEqual(r, { stopped: 'gone' });
  assert.ok((n - 1) * 0.25 >= 1.5 && (n - 1) * 0.25 <= 1.75, `slow phone: given up after ${(n - 1) * 0.25} s`);
});

test('crew.liveGhosts: the riders are posed once a frame, however many readers', () => {
  let calls = 0;
  const me = { session: { ghosts: () => { calls++; return [ghost('a', 'Sam')]; } }, gc: null, lastWorld: flat };
  const a = Crew.prototype.liveGhosts.call(me, flat), b = Crew.prototype.liveGhosts.call(me, flat);
  assert.equal(a, b);
  assert.equal(calls, 1);
  me.gc.t -= 10;                                  // next frame
  Crew.prototype.liveGhosts.call(me, flat);
  assert.equal(calls, 2);
  assert.deepEqual(Crew.prototype.liveGhosts.call({ session: null }), []);
});
