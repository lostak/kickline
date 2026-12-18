// Powerslide balance (Bradley, Dec 18 2026: "holding Shift lets you combo forever", "it lets you
// powerslide too easily"). Rules checked here:
//  - one powerslide per press of Shift: holding it never starts another one
//  - it needs real speed (SLIDE_MIN_SPEED) and a short cooldown after the last one
//  - a combo takes one powerslide; it links, but never restarts the combo clock, so a line banks
//    COMBO_WINDOW after the last real trick however much you slide
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput, SLIDE_MIN_SPEED, SLIDE_COOLDOWN } from '../src/physics.js';
import { ComboTracker, scoreHold, COMBO_WINDOW, POWERSLIDE } from '../src/tricks.js';

const w = createWorld();
const DT = 1 / 120;
function run(s, secs, inpFn) {
  const evs = [];
  for (let t = 0; t < secs; t += DT) evs.push(...step(w, s, inpFn(t), DT).map((e) => ({ ...e, t })));
  return evs;
}
const starts = (evs) => evs.filter((e) => e.type === 'slideStart' && e.name === 'Powerslide');

test('holding Shift while pushing back up to speed gives exactly one powerslide', () => {
  const s = createSkater(w, { x: 0, z: 40, yaw: 0, speed: 7 });
  // the old exploit: Shift held the whole time, W pushing back up to speed after every slide
  const evs = run(s, 12, () => ({ ...emptyInput(), slide: true, push: true }));
  assert.equal(starts(evs).length, 1);
  assert.ok(Math.hypot(s.vel.x, s.vel.z) > SLIDE_MIN_SPEED, 'and you can still roll on at speed');
});

test('a fresh press slides again, but only after the cooldown and above the minimum speed', () => {
  assert.equal(SLIDE_MIN_SPEED, 3.5); assert.equal(SLIDE_COOLDOWN, 0.8);
  // too slow: no slide at all
  const slow = createSkater(w, { x: 0, z: 40, yaw: 0, speed: 3 });
  assert.equal(starts(run(slow, 0.5, () => ({ ...emptyInput(), slide: true }))).length, 0);
  // tap, release, tap again straight away: the second tap falls inside the cooldown
  const s = createSkater(w, { x: 0, z: 40, yaw: 0, speed: 9 });
  const tap = (on) => () => ({ ...emptyInput(), slide: on, push: !on });
  let evs = [...run(s, 0.25, tap(true)), ...run(s, 0.05, tap(false))];
  const end1 = evs.find((e) => e.type === 'slideEnd');
  assert.ok(end1 && end1.clean, 'released: the slide ends clean');
  evs = run(s, 0.2, tap(true));
  assert.equal(starts(evs).length, 0, 'inside the cooldown');
  // let go, push back to speed, press again after the cooldown: a second slide
  run(s, 1.5, tap(false));
  assert.ok(Math.hypot(s.vel.x, s.vel.z) > SLIDE_MIN_SPEED);
  assert.equal(starts(run(s, 0.2, tap(true))).length, 1);
});

test('a combo takes one powerslide, and sliding never keeps a line alive', () => {
  const c = new ComboTracker();
  const slide = () => scoreHold(POWERSLIDE.name, 0.5, POWERSLIDE.pts);
  c.add({ name: 'Kickflip', points: 500 });
  c.tick(1.0, true);
  assert.ok(c.add(slide(), { ground: true }), 'the first powerslide links');
  assert.equal(c.add(slide(), { ground: true }), null, 'a second one in the same line adds nothing');
  assert.equal(c.mult, 2);
  // the clock was not restarted by the slide: the line banks COMBO_WINDOW after the kickflip
  assert.equal(c.tick(COMBO_WINDOW - 1.0 - 0.01, true), null);
  const res = c.tick(0.02, true);
  assert.ok(res, 'banked on time');
  assert.equal(res.value, (500 + 150 + 200) * 2);
  // the old way: every slide reset the clock and grew the multiplier without end
  const c2 = new ComboTracker();
  c2.add({ name: 'Ollie', points: 100 });
  let banked = null;
  for (let i = 0; i < 20 && !banked; i++) { c2.add(slide(), { ground: true }); banked = c2.tick(0.9, true); }
  assert.ok(banked, 'slides cannot hold the line open');
  assert.ok(banked.mult <= 2);
});

test('a slide save after a crooked landing still counts once', () => {
  const c = new ComboTracker();
  c.add({ name: 'Heelflip', points: 400 });
  assert.ok(c.add(scoreHold('Slide Save', 0.45, 100), { ground: true }));
  assert.deepEqual(c.tricks.map((t) => t.name), ['Heelflip', 'Slide Save']);
});

test('a held manual with no balance input always fails', () => {
  // the other ground trick that pauses the combo clock: it has to be balanced, or it ends in a bail
  for (const seed of [0.1, 0.5, 0.9]) {
    const r = Math.random; Math.random = () => seed;
    const s = createSkater(w, { x: 0, z: 40, yaw: 0, speed: 6 });
    let k = 0;
    const evs = run(s, 8, () => ({ ...emptyInput(), grab: true, press: k++ === 0 ? 'grab' : null }));
    Math.random = r;
    assert.ok(evs.some((e) => e.type === 'manualStart'), 'manual started');
    const bail = evs.find((e) => e.type === 'bail');
    assert.ok(bail && bail.t < 5, `lost the manual within 5 s (seed ${seed})`);
  }
});
