import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput, placeSkater } from '../src/physics.js';

const w = createWorld();
const DT = 1 / 120;

function run(s, secs, inpFn) {
  const evs = [];
  for (let t = 0; t < secs; t += DT) {
    const inp = inpFn ? inpFn(t) : emptyInput();
    evs.push(...step(w, s, inp, DT));
  }
  return evs;
}

test('pushing on flat ground speeds up to a cap, friction slows down', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0 });
  run(s, 4, () => ({ ...emptyInput(), push: true }));
  const v = Math.hypot(s.vel.x, s.vel.z);
  assert.ok(v > 7 && v < 9.5, `speed ${v}`);
  assert.ok(s.pos.z > 70);
  run(s, 3);
  assert.ok(Math.hypot(s.vel.x, s.vel.z) < v);
});

test('ollie leaves the ground and lands cleanly', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  const evs = run(s, 2, (t) => ({ ...emptyInput(), ollie: t < 0.3 }));
  const types = evs.map((e) => e.type);
  assert.ok(types.includes('pop'));
  const land = evs.find((e) => e.type === 'land');
  assert.ok(land, 'landed');
  assert.ok(land.height > 0.5, `ollie height ${land.height}`);
  assert.ok(!types.includes('bail'));
  assert.ok(s.grounded);
});

test('kickflip that finishes before landing is clean; a 90 bails', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  const evs = run(s, 2, (t) => ({ ...emptyInput(), ollie: t < 0.4, press: t > 0.45 && t < 0.47 ? 'flip' : null }));
  const land = evs.find((e) => e.type === 'land');
  assert.ok(land && land.air.flips.includes('Kickflip'));
  const s2 = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  const evs2 = run(s2, 2, (t) => ({ ...emptyInput(), ollie: t < 0.4, steer: t > 0.42 && t < 0.42 + 0.24 ? 1 : 0 }));
  assert.ok(evs2.some((e) => e.type === 'bail'), 'quarter turn should bail');
});

test('a 180 lands fakie and counts as clean', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  // 180° at 6.6 rad/s ≈ 0.476 s of steering
  const evs = run(s, 2.5, (t) => ({ ...emptyInput(), ollie: t < 0.45, steer: t > 0.47 && t < 0.47 + 0.476 ? 1 : 0 }));
  const land = evs.find((e) => e.type === 'land');
  assert.ok(land, 'landed');
  assert.ok(!evs.some((e) => e.type === 'bail'));
  assert.ok(Math.abs(Math.abs(land.air.spin) - Math.PI) < 0.3);
});

test('rolling into a quarter pipe goes up and comes back fakie', () => {
  const s = createSkater(w, { x: 20, z: 0, yaw: Math.PI / 2, speed: 7 });
  let maxY = 0;
  run(s, 3, () => { maxY = Math.max(maxY, s.pos.y); return emptyInput(); });
  assert.ok(maxY > 1.2, `climbed to ${maxY}`);
  assert.ok(s.vel.x < 0, 'rolling back down');
  assert.ok(s.bail <= 0);
});

test('vert air on the mega quarter returns onto the ramp', () => {
  const s = createSkater(w, { x: 146, z: -40, yaw: Math.PI / 2, speed: 15 });
  const evs = run(s, 5);
  assert.ok(evs.some((e) => e.type === 'launch'), 'launched off the lip');
  const land = evs.find((e) => e.type === 'land');
  assert.ok(land, 'came back down');
  assert.ok(s.pos.x < 166, 'did not end on the deck');
});

test('hitting a wall stops forward motion instead of passing through', () => {
  const s = createSkater(w, { x: 2, z: -12, yaw: Math.PI / 2, speed: 0 });
  // drive into the platform's back wall from the stairs side: start east of it, head west
  placeSkater(w, s, { x: 24, z: -12.5, yaw: -Math.PI / 2, speed: 5 });
  run(s, 1);
  assert.ok(s.pos.x > 21.7, `x ${s.pos.x}`);
});

test('dropping down the roll-in reaches big speed', () => {
  const s = createSkater(w, { x: 63, z: -40, yaw: Math.PI / 2, speed: 3 });
  let vmax = 0;
  run(s, 4, () => { vmax = Math.max(vmax, Math.hypot(s.vel.x, s.vel.y, s.vel.z)); return emptyInput(); });
  assert.ok(vmax > 15, `vmax ${vmax}`);
});

test('ollie onto the flat bar starts a grind', () => {
  const s = createSkater(w, { x: 4, z: 9.5, yaw: Math.PI / 2, speed: 6 });
  s.pos.z = 9.5;
  const evs = run(s, 2.5, (t) => ({ ...emptyInput(), ollie: t < 0.25 }));
  const g = evs.find((e) => e.type === 'grindStart');
  assert.ok(g, 'grind started');
  assert.equal(g.name, '50-50 Grind');
  assert.ok(evs.some((e) => e.type === 'grindEnd'));
});

test('direction picks the flip: S + J is a hardflip, A + L a 360 flip', () => {
  for (const [dir, press, name] of [['d', 'flip', 'Hardflip'], ['l', 'shove', '360 Flip'], ['n', 'special', 'Impossible']]) {
    const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
    const evs = run(s, 2, (t) => ({ ...emptyInput(), ollie: t < 0.45, dir: t > 0.46 && t < 0.5 ? dir : 'n', press: t > 0.46 && t < 0.468 ? press : null }));
    const land = evs.find((e) => e.type === 'land');
    assert.ok(land, name + ' landed');
    assert.deepEqual(land.air.flips, [name]);
  }
});

test('the same flip twice in one air is recorded twice (double)', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  s.grounded = false; s.pos.y = 4; s.vel.y = 4;
  s.air = { t: 0, spin: 0, startY: 0, maxY: 4, popped: true, flips: [], grabs: [], vert: false };
  const evs = run(s, 2.5, (t) => ({ ...emptyInput(), press: (t < 0.008) || (t > 0.095 && t < 0.104) ? 'flip' : null }));
  const land = evs.find((e) => e.type === 'land');
  assert.ok(land);
  assert.deepEqual(land.air.flips, ['Kickflip', 'Kickflip']);
});

test('holding K in the air records the grab picked by direction', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  const evs = run(s, 2, (t) => ({ ...emptyInput(), ollie: t < 0.45, dir: t > 0.46 ? 'l' : 'n', grab: t > 0.47 && t < 0.8 }));
  const land = evs.find((e) => e.type === 'land');
  assert.equal(land.air.grabs[0].name, 'Method');
  assert.ok(land.air.grabs[0].t > 0.2);
});

test('manual: hold K while rolling, release to finish cleanly', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 6 });
  const evs = run(s, 1.2, (t) => ({ ...emptyInput(), grab: t < 0.8, press: t < 0.005 ? 'grab' : null }));
  assert.ok(evs.some((e) => e.type === 'manualStart'));
  const end = evs.find((e) => e.type === 'manualEnd');
  assert.ok(end && end.clean && end.time > 0.5);
});

test('grind name comes from the direction held when locking on', () => {
  const s = createSkater(w, { x: 4, z: 9.5, yaw: Math.PI / 2, speed: 6 });
  const evs = run(s, 2.5, (t) => ({ ...emptyInput(), ollie: t < 0.25, dir: 'r' }));
  const g = evs.find((e) => e.type === 'grindStart');
  assert.equal(g.name, 'Smith Grind');
});

test('lip trick at the mini ramp coping: stall then drop back in', () => {
  const s = createSkater(w, { x: 60, z: 90, yaw: Math.PI / 2, speed: 9 });
  let started = false;
  const evs = run(s, 4, () => {
    const inp = { ...emptyInput() };
    if (s.air && s.air.vert && !started) { inp.press = 'special'; inp.special = true; started = true; }
    else if (s.lip) inp.special = s.lip.t < 0.6;
    return inp;
  });
  const st = evs.find((e) => e.type === 'lipStart');
  assert.ok(st, 'stalled on the coping');
  const end = evs.find((e) => e.type === 'lipEnd');
  assert.ok(end && end.time >= 0.5);
});

test('a slightly crooked landing becomes a slide save, not a bail', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 6 });
  let evs = run(s, 0.25, () => ({ ...emptyInput(), ollie: true }));
  evs = run(s, 0.05);                         // pop
  s.yaw += 0.8;                               // about 46° off the travel line
  evs = run(s, 1.5);
  assert.ok(!evs.some((e) => e.type === 'bail'), evs.map((e) => e.type).join(','));
  assert.ok(evs.some((e) => e.type === 'slideStart' && e.name === 'Slide Save'));
  assert.ok(evs.some((e) => e.type === 'slideEnd' && e.clean));
});

test('holding slide powerslides and brakes hard', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 7 });
  const evs = run(s, 0.6, () => ({ ...emptyInput(), slide: true }));
  assert.ok(evs.some((e) => e.type === 'slideStart' && e.name === 'Powerslide'));
  assert.ok(Math.hypot(s.vel.x, s.vel.z) < 4);
});

test('landing quality: a straight landing is perfect, a crooked one is sloppy', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  const land = run(s, 2, (t) => ({ ...emptyInput(), ollie: t < 0.4 })).find((e) => e.type === 'land');
  assert.ok(land && land.perfect && !land.sloppy);
  const s2 = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 6 });
  run(s2, 0.25, () => ({ ...emptyInput(), ollie: true })); run(s2, 0.05);
  s2.yaw += 0.8;
  const land2 = run(s2, 1.5).find((e) => e.type === 'land');
  assert.ok(land2 && land2.sloppy && !land2.perfect);
});

test('pushing comes in strokes, one foot-plant event per 0.62 s stroke', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0 });
  const evs = run(s, 2, () => ({ ...emptyInput(), push: true }));
  const n = evs.filter((e) => e.type === 'push').length;
  assert.ok(n >= 3 && n <= 4, `pushes ${n}`);
  run(s, 1);
  assert.equal(s.pushPhase, 0, 'stroke finishes and the foot comes back up after letting go');
});
