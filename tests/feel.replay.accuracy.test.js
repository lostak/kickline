// Instant replay (src/replay.js): the ring keeps the right seconds, a clip picks the line with the
// trick in it, trick airs play at half speed, the replayed rider poses exactly like the live one,
// and the filmer's camera stays above ground with a clear view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { buildSkater } from '../src/render.js';
import {
  ReplayBuffer, Playback, FilmCam, snapRide, slowFlags, blendFrames, filmerSpot, clearView, isAction,
  REPLAY_KEEP, CLIP_MAX, CLIP_TAIL, SLOW, CUT_JUMP, FILM_FAR,
} from '../src/replay.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const flat = { size: 1000, round: false, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };
const DT = 1 / 120, FRAME = 1 / 60;

// a real ride: roll, stand about, then ollie and kickflip, roll away. Recorded at 60 fps like the game.
function session({ standFirst = 0, world = flat } = {}) {
  const s = createSkater(world, { x: 0, z: 0, yaw: 0, speed: 0 });
  const buf = new ReplayBuffer(), live = [];
  let t = 0, flipped = false;
  const run = (secs, inpFor) => {
    for (let f = 0; f < Math.round(secs / FRAME); f++) {
      for (let k = 0; k < 2; k++) step(world, s, inpFor(s), DT);
      t += FRAME;
      buf.push(snapRide(s, t)); live.push({ t, flip: !!s.flip, air: !s.grounded });
    }
  };
  if (standFirst) run(standFirst, () => emptyInput());
  run(1.5, () => ({ ...emptyInput(), push: true }));
  run(0.25, () => ({ ...emptyInput(), ollie: true }));
  run(1.2, (st) => {
    const i = emptyInput();
    if (!st.grounded && !flipped) { i.press = 'flip'; flipped = true; }
    return i;
  });
  run(2.5, () => emptyInput());
  return { s, buf, live };
}

test('the ring keeps the last REPLAY_KEEP seconds, oldest first, and never takes a frame twice', () => {
  const b = new ReplayBuffer();
  const s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 3 });
  for (let i = 1; i <= 1200; i++) b.push(snapRide(s, i / 60));
  near(b.duration, REPLAY_KEEP, 1 / 60 + 1e-9, 'seconds kept');
  b.push(snapRide(s, 1200 / 60));                    // same time again
  b.push(snapRide(s, 10));                           // clock went back
  assert.equal(b.f[b.length - 1].t, 20);
  for (let i = 1; i < b.length; i++) assert.ok(b.f[i].t > b.f[i - 1].t);
  b.clear(); assert.equal(b.length, 0); assert.equal(b.clip(), null);
});

test('a snapshot is a copy: physics carrying on never changes it', () => {
  const { s } = session();
  s.grounded = false; s.air = { t: 0.3, spin: 1, popped: true, flips: [{}], grabs: [], vert: false, fakie: false, nollie: true };
  s.grind = { name: '50-50', kind: 'straight', bal: 0.2, rail: { kind: 'rail', pts: [1, 2, 3] } };
  s.wallride = { w: { x: 1, z: 0 }, t: 0.2 };
  const f = snapRide(s, 1);
  s.pos.x += 5; s.vel.z = 99; s.air.t = 9; s.air.flips.push({}); s.grind.bal = 1; s.wallride.w.x = 0;
  assert.notEqual(f.pos.x, s.pos.x); assert.notEqual(f.vel.z, 99);
  assert.equal(f.air.t, 0.3); assert.equal(f.air.nf, 1); assert.equal(f.air.nollie, true); assert.equal(f.air.flips, undefined);
  assert.equal(f.grind.bal, 0.2); assert.equal(f.grind.rail.kind, 'rail'); assert.equal(f.grind.rail.pts, undefined, 'no rail geometry copied');
  assert.equal(f.wallride.w.x, 1);
});

test('the clip is the line with the trick: it holds the kickflip and ends CLIP_TAIL after the last trick', () => {
  const { buf, live } = session({ standFirst: 3 });
  const clip = buf.clip();
  assert.ok(clip, 'a clip');
  assert.ok(clip.some((f) => f.flip && f.flip.spec.name === 'Kickflip'), 'the kickflip is in it');
  assert.ok(clip[clip.length - 1].t - clip[0].t <= CLIP_MAX + 1e-9);
  const lastAct = [...clip].reverse().find(isAction);
  near(clip[clip.length - 1].t - lastAct.t, CLIP_TAIL, FRAME + 1e-9, 'roll-away after the landing');
  // the 3 s of standing about at the start are trimmed to a 0.3 s lead-in
  const rolling = clip.findIndex((f) => Math.hypot(f.vel.x, f.vel.z) >= 0.5 || isAction(f));
  near(clip[rolling].t - clip[0].t, 0.3, FRAME + 1e-9, 'lead-in');
  assert.ok(live.some((l) => l.flip));
});

test('standing still all along: nothing to replay', () => {
  const b = new ReplayBuffer();
  const s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 0 });
  for (let i = 1; i <= 300; i++) b.push(snapRide(s, i / 60));
  assert.equal(b.clip(), null);
});

test('a teleport (restart, return to a checkpoint) cuts the clip: it never flies across the map', () => {
  const { s, buf } = session();
  let t = buf.f[buf.length - 1].t;
  s.pos.x += 50;                                     // teleported, then just rolling about
  for (let i = 0; i < 120; i++) { t += FRAME; s.pos.z += 4 * FRAME; buf.push(snapRide(s, t)); }
  const clip = buf.clip();
  for (let i = 1; i < clip.length; i++) assert.ok(Math.hypot(clip[i].pos.x - clip[i - 1].pos.x, clip[i].pos.z - clip[i - 1].pos.z) <= CUT_JUMP);
  assert.ok(clip.some((f) => f.flip), 'the trick before the teleport is what replays');
});

test('trick airs play at half speed, the rolling at full speed', () => {
  const { buf } = session();
  const clip = buf.clip(), slow = slowFlags(clip);
  clip.forEach((f, i) => { if (f.flip) assert.ok(slow[i], 'flip frame slow'); if (f.grounded) assert.ok(!slow[i], 'ground frame normal'); });
  // play it: the real seconds it takes = rolling seconds + 2 × air seconds (give or take the ease)
  const pb = new Playback(clip);
  let real = 0, minRate = 1;
  while (!pb.done && real < 60) { pb.advance(FRAME); real += FRAME; minRate = Math.min(minRate, pb.rate); }
  let airT = 0;
  for (let i = 0; i + 1 < clip.length; i++) if (slow[i]) airT += clip[i + 1].t - clip[i].t;
  const total = clip[clip.length - 1].t - clip[0].t;
  near(minRate, SLOW, 0.02, 'reaches half speed');
  near(real, total + airT * (1 / SLOW - 1), 0.2, 'replay length');
  assert.ok(real > total + 0.3, 'longer than the real line');
});

test('a short hop with no trick stays at full speed', () => {
  const f = (t, grounded) => ({ t, grounded, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 4 }, air: grounded ? null : { t: 0, spin: 0, nf: 0, ng: 0 }, flip: null, grab: null, bail: 0 });
  const frames = [f(0, true), f(0.1, false), f(0.2, false), f(0.3, false), f(0.4, true)];
  assert.deepEqual(slowFlags(frames), [false, false, false, false, false]);
  frames[2].grab = { name: 'Indy' };
  assert.deepEqual(slowFlags(frames), [false, true, true, true, false]);
});

test('blending two frames: halfway in position, the short way round in heading, flip progress too', () => {
  const { buf } = session();
  const fl = buf.f.filter((f) => f.flip);
  const a = fl[3], b = fl[4];
  const m = blendFrames(a, b, 0.5);
  near(m.pos.z, (a.pos.z + b.pos.z) / 2, 1e-12);
  near(m.flip.t, (a.flip.t + b.flip.t) / 2, 1e-12);
  const y = blendFrames({ ...a, yaw: Math.PI - 0.1 }, { ...b, yaw: -Math.PI + 0.1 }, 0.5).yaw;
  near(Math.abs(Math.atan2(Math.sin(y), Math.cos(y))), Math.PI, 1e-9, 'across ±π, not through 0');
});

test('the replayed rider poses exactly like the live one (a snapshot carries all the renderer reads)', () => {
  const liveSk = buildSkater(), repSk = buildSkater();
  const s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 0 });
  let flipped = false, worst = 0, n = 0;
  const parts = (sk) => [sk.parts.board, sk.parts.body, sk.parts.torso, ...sk.parts.legs.map((l) => l.foot), ...sk.parts.wheels];
  const plan = [[90, () => ({ ...emptyInput(), push: true })], [15, () => ({ ...emptyInput(), ollie: true })],
    [70, (st) => { const i = emptyInput(); if (!st.grounded && !flipped) { i.press = 'flip'; flipped = true; } return i; }],
    [40, () => ({ ...emptyInput(), steer: 1 })], [30, () => ({ ...emptyInput(), slide: true })]];
  for (const [frames, inp] of plan) for (let f = 0; f < frames; f++) {
    for (let k = 0; k < 2; k++) step(flat, s, inp(s), DT);
    s.time = (s.time || 0);
    liveSk.update(s, FRAME, flat); repSk.update(snapRide(s, f), FRAME, flat);
    liveSk.root.updateMatrixWorld(true); repSk.root.updateMatrixWorld(true);
    const pl = parts(liveSk), pr = parts(repSk);
    for (let i = 0; i < pl.length; i++) {
      const a = pl[i].getWorldPosition(new THREE.Vector3()), b = pr[i].getWorldPosition(new THREE.Vector3());
      worst = Math.max(worst, a.distanceTo(b)); n++;
    }
  }
  assert.ok(flipped);
  assert.ok(worst < 1e-9, `parts differ by ${worst} m over ${n} checks`);
});

test('the filmer stands ahead and off to one side at eye level, and keeps that side of the line', () => {
  const sp = filmerSpot(flat, { x: 0, y: 0, z: 0 }, 0, 1, 1);
  assert.ok(sp.z > 3, 'ahead of the rider');
  assert.ok(Math.abs(sp.x) > 2, 'off the line');
  near(sp.y, 1.15, 1e-9, 'eye level');
  const cam = new FilmCam();
  const sides = new Set();
  for (let i = 0; i < 600; i++) {
    const f = { pos: { x: 0, y: 0, z: i * 0.1 }, vel: { x: 0, y: 0, z: 6 }, yaw: 0 };
    const c = cam.update(flat, f, FRAME);
    const d = Math.hypot(c.pos.x - f.pos.x, c.pos.z - f.pos.z);
    assert.ok(d <= FILM_FAR + 0.7, `never further than ${FILM_FAR} m (${d.toFixed(2)})`);
    sides.add(Math.sign(c.pos.x));
    assert.ok(c.fov >= 34 && c.fov <= 78);
  }
  assert.equal(sides.size, 1, 'same side of the line throughout');
});

test('the filmer never stands inside a wall and always has a clear view of the rider', () => {
  // a 6 m wall on the rider's right (x < -2) and a low ledge ahead-left
  const H = (x, z) => (x < -2 ? 6 : x > 2 && z > 3 && z < 5 ? 0.5 : 0);
  const world = { ...flat, height: H };
  const cam = new FilmCam();
  for (let i = 0; i < 400; i++) {
    const f = { pos: { x: 0, y: 0, z: i * 0.08 }, vel: { x: 0, y: 0, z: 5 }, yaw: 0 };
    const c = cam.update(world, f, FRAME);
    assert.ok(c.pos.y >= H(c.pos.x, c.pos.z) + 0.3, 'above the ground under it');
    assert.ok(clearView(world, c.pos, { x: f.pos.x, y: f.pos.y + 1, z: f.pos.z }), `clear view at frame ${i}`);
  }
});

test('orbit shot circles the rider at 5 m, above the ground', () => {
  const cam = new FilmCam(); cam.mode = 1;
  const f = { pos: { x: 3, y: 1, z: -2 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0 };
  let a0 = null, swept = 0, prev = null;
  for (let i = 0; i < 300; i++) {
    const c = cam.update(flat, f, FRAME);
    near(Math.hypot(c.pos.x - 3, c.pos.z + 2), 5, 1e-9);
    assert.ok(c.pos.y >= 2.6 - 1e-9);
    const a = Math.atan2(c.pos.x - 3, c.pos.z + 2);
    if (prev !== null) swept += Math.abs(Math.atan2(Math.sin(a - prev), Math.cos(a - prev)));
    prev = a; a0 = a0 ?? a;
  }
  near(swept, 0.45 * 299 * FRAME, 1e-6, 'turns at 0.45 rad/s');
});
