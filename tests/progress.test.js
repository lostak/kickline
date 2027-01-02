import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Progress, levelFor, xpToNext, ACHIEVEMENTS, GEAR, SLOTS, DEFAULT_LOOK, mergeProgress, freshProgress, gearById } from '../src/progress.js';

test('levels: thresholds grow, level 1 at 0 xp', () => {
  assert.equal(levelFor(0).level, 1);
  assert.equal(levelFor(xpToNext(1) - 1).level, 1);
  assert.equal(levelFor(xpToNext(1)).level, 2);
  assert.ok(xpToNext(10) > xpToNext(2));
});

test('catalogue is consistent: unique ids, every reward and slot exists, starter set unlocked', () => {
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
  assert.equal(new Set(GEAR.map((g) => g.id)).size, GEAR.length);
  for (const a of ACHIEVEMENTS) if (a.gear) assert.ok(gearById(a.gear), a.gear);
  for (const g of GEAR) { assert.ok(SLOTS.includes(g.slot)); if (g.unlock.ach) assert.ok(ACHIEVEMENTS.some((a) => a.id === g.unlock.ach), g.id); }
  const p = new Progress();
  for (const slot of SLOTS) assert.ok(p.unlocked(gearById(DEFAULT_LOOK[slot])), slot);
});

test('game events count up, earn achievements once, give XP and gear', () => {
  const p = new Progress();
  p.event({ type: 'pop' });
  p.event({ type: 'land', air: { flips: ['Kickflip'], grabs: [], spin: Math.PI * 3, vert: false }, height: 0.5, perfect: true });
  const got = p.check().map((a) => a.id);
  assert.ok(got.includes('flip-1'));
  assert.ok(got.includes('spin-540'));
  assert.equal(p.stat('perfect'), 1);
  assert.equal(p.check().length, 0, 'not twice');
  const notes = p.take();
  assert.ok(notes.some((n) => n.kind === 'ach' && n.ach.id === 'flip-1'));
  assert.ok(p.xp > 0);
  for (let i = 0; i < 99; i++) p.event({ type: 'land', air: { flips: ['Kickflip'], grabs: [] }, height: 0.4 });
  p.check();
  assert.ok(p.has('flip-100'));
  assert.ok(p.unlocked(gearById('deck-checker')));
  assert.ok(p.take().some((n) => n.kind === 'gear' && n.gear.id === 'deck-checker'));
});

test('equipping: only unlocked gear, and the look falls back to defaults', () => {
  const p = new Progress();
  assert.equal(p.equip('deck-holo'), false);
  assert.equal(p.equip('deck-sky'), true);
  assert.equal(p.look().deck.id, 'deck-sky');
  p.d.look.wheels = 'wheels-glow';     // e.g. a tampered save
  assert.equal(p.look().wheels.id, 'wheels-white');
});

test('levelling up unlocks level gear and announces it', () => {
  const p = new Progress();
  p.addXp(xpToNext(1) + xpToNext(2));
  assert.equal(p.level.level, 3);
  const n = p.take();
  assert.ok(n.some((x) => x.kind === 'level' && x.level === 3));
  assert.ok(n.some((x) => x.kind === 'gear' && x.gear.id === 'deck-violet'));
  assert.ok(p.unlocked(gearById('deck-violet')));
});

test('merging device and account progress never loses anything', () => {
  const a = freshProgress(), b = freshProgress();
  a.xp = 500; a.stats.flips = 10; a.parks = ['x']; a.done = ['flip-1']; a.look.deck = 'deck-sky'; a.updated = 5;
  b.xp = 300; b.stats.flips = 40; b.stats.bestCombo = 9000; b.parks = ['y']; b.done = ['grind-1']; b.look.deck = 'deck-hot'; b.updated = 9;
  const m = mergeProgress(a, b);
  assert.equal(m.xp, 500); assert.equal(m.stats.flips, 40); assert.equal(m.stats.bestCombo, 9000);
  assert.deepEqual(m.parks.sort(), ['x', 'y']); assert.deepEqual(m.done.sort(), ['flip-1', 'grind-1']);
  assert.equal(m.look.deck, 'deck-hot', 'newer look wins');
});

test('parks and combos feed achievements', () => {
  const p = new Progress();
  for (const id of ['a', 'b', 'c', 'd', 'e', 'e']) p.visit(id);
  p.combo(12000);
  p.check();
  assert.ok(p.has('parks-5')); assert.ok(p.has('combo-10k'));
  assert.equal(p.stat('parks'), 5);
});

import { parkGoals } from '../src/daily.js';
test('park goals are stable per park and stars merge across devices', () => {
  const a = parkGoals('osm:123', 8000), b = parkGoals('osm:123', 8000), c = parkGoals('osm:999', 8000);
  assert.deepEqual(a, b);
  assert.equal(a.goals.length, 3);
  assert.ok(a.goals[0].n >= 9500);
  assert.ok(parkGoals('city:harbor-plaza', 8000, 'harbor-plaza').goals[1].label.startsWith('Land'));
  const p = new Progress(null);
  assert.equal(p.star('osm:1', 'score'), true);
  assert.equal(p.star('osm:1', 'score'), false);
  p.star('osm:1', 'trick'); p.star('osm:1', 'combo');
  assert.equal(p.stat('stars'), 3); assert.equal(p.stat('fullParks'), 1);
  assert.equal(p.xp, 270);
  p.check(); assert.ok(p.has('stars-1'));
  const q = new Progress(null); q.star('osm:2', 'trick'); q.star('osm:1', 'combo');
  const m = mergeProgress(p.toJSON(), q.toJSON());
  assert.equal(Object.values(m.stars).flat().length, 4);
});

test('the Daily in your progress: a day counts once, more goals of it count on, another device joins in, seven days running', () => {
  const p = new Progress(null), q = new Progress(null);
  assert.equal(p.day('2027-01-04', { score: true }), true); assert.equal(p.day('2027-01-04', { score: true }), false, 'the same again'); assert.equal(p.day('2027-01-04', {}), false); assert.equal(p.day('2027-01-04', { trick: true, combo: true }), true); assert.equal(p.stat('dailyFull'), 1); assert.equal(p.day('2026-11-30', {}), false, 'before the first');
  for (const d of [5, 6, 7]) p.day(`2027-01-0${d}`, {}); for (const d of ['08', '09', '10']) q.day(`2027-01-${d}`, { score: true });
  assert.equal(p.stat('dailyRun'), 4); assert.ok(!p.d.done.includes('run-7')); const both = new Progress(mergeProgress(p.d, q.d)); assert.equal(both.stat('dailyRun'), 7); assert.deepEqual(mergeProgress(q.d, p.d).days, both.d.days); both.check(); assert.ok(both.d.done.includes('run-7')); assert.ok(!both.d.done.includes('run-30'));
});
