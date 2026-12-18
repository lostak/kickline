// World and park generation accuracy (hand-worked shapes, pinned seeded layouts), plus XP levels and the
// dynamic-resolution steps that decide when High quality sheds bloom (render.js: below 0.62).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, buildSpots, featureHeight, quarter, bowl, box, wedge } from '../src/world.js';
import { buildPark } from '../src/parkgen.js';
import { hashKey } from '../src/daily.js';
import { ResScaler } from '../src/perf.js';
import { levelFor, xpToNext, MAX_LEVEL, GEAR, Progress } from '../src/progress.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b}`);
const round = (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);
const sig = (x) => hashKey(JSON.stringify(x, round));

test('the city: seven named spots then four special maps, in a fixed order with fixed score targets', () => {
  assert.deepEqual(buildSpots().map((s) => [s.id, s.target, !!s.special]), [
    ['harbor-plaza', 9000, false], ['moon-bowl', 7000, false], ['mega-ramp', 12000, false], ['mini-ramp', 6000, false],
    ['skyway-bomb', 8000, false], ['spillway', 7000, false], ['vert-yard', 9000, false],
    ['titan-mega', 16000, true], ['superpipe', 14000, true], ['rooftops', 11000, true], ['kicker-canyon', 10000, true],
  ]);
});

test('quarter pipe profile is a circle arc: y = R − √(R² − x²)', () => {
  const R = 3, H = 2.4, q = quarter(0, '+x', -5, 5, R, H).features[0];
  // L is where the arc reaches H: R − √(R² − L²) = H → L = √(R² − (R − H)²) = √(9 − 0.36) = 2.9394
  near(q.L, Math.sqrt(9 - 0.36), 1e-9, 'L');
  for (const x of [0.5, 1, 2, 2.5]) near(featureHeight(q, x, 0), R - Math.sqrt(R * R - x * x), 1e-9, `x=${x}`);
});

test('bowl: flat floor at −D inside r0, circular wall up to the rim', () => {
  const b = bowl(0, 0, 5, 4, 3);
  near(b.w, Math.sqrt(16 - 1), 1e-12, 'wall width √(R² − (R − D)²)');
  assert.equal(featureHeight(b, 4.99, 0), -3);
  assert.equal(featureHeight(b, 0, -4.99), -3);
  // on the wall, d metres out from r0: y = −D + R − √(R² − d²)
  for (const d of [1, 2, 3]) near(featureHeight(b, 5 + d, 0), -3 + 4 - Math.sqrt(16 - d * d), 1e-9, `d=${d}`);
});

test('boxes and wedges', () => {
  const bx = box(0, 2, 0, 1, 0.5);
  assert.equal(featureHeight(bx, 1, 0.5), 0.5);
  assert.equal(featureHeight(bx, 3, 0.5), null);
  const wd = wedge(0, 4, 0, 2, 'x', 0, 1);
  near(featureHeight(wd, 1, 1), 0.25, 1e-9, 'quarter of the way up');
  near(featureHeight(wd, 3, 1), 0.75, 1e-9);
});

test('world heights at known points of the city', () => {
  const w = createWorld();
  assert.equal(w.height(0, 60), 0);
  assert.equal(w.height(0, 200), 0);
  near(w.normal(0, 60).y, 1, 1e-9);
  // mega ramp quarter (the existing physics tests launch off it at x≈156) rises well above 3 m
  assert.ok(w.height(156 + 6.9, -40) > 3);
});

test('seeded improvised parks: pinned layout for seed 1234, different for 99', () => {
  const opt = { seed: 1234, rect: { cx: 0, cz: 0, w: 50, d: 30 }, mapped: [], equipment: [] };
  const a = buildPark(opt);
  assert.equal(a.features.length, 21);
  assert.equal(a.rails.length, 7);
  assert.deepEqual(a.placed.map((p) => p.kind || p.type), ['bowl', 'quarter', 'quarter', 'quarter', 'ledge', 'rail', 'funbox', 'steps', 'ledge', 'ramp', 'rail', 'ledge', 'funbox', 'ramp']);
  // a change in the generator (or its random stream) moves these: that changes every improvised park
  assert.equal(sig(a.features), 1643864773);
  assert.equal(sig(a.rails), 3192834025);
  assert.equal(sig(buildPark({ ...opt, seed: 99 }).features), 2935680459);
  assert.equal(sig(buildPark(opt).features), sig(a.features), 'same seed → same park');
});

test('XP levels: thresholds 150 + 90·(n − 1), level 40 at 72,540 XP and no further', () => {
  assert.deepEqual([1, 2, 3, 10, 39].map(xpToNext), [150, 240, 330, 960, 3570]);
  assert.deepEqual(levelFor(149), { level: 1, into: 149, need: 150 });
  assert.deepEqual(levelFor(150), { level: 2, into: 0, need: 240 });
  assert.deepEqual(levelFor(390), { level: 3, into: 0, need: 330 });
  assert.deepEqual(levelFor(4589), { level: 9, into: 869, need: 870 });
  assert.deepEqual(levelFor(4590), { level: 10, into: 0, need: 960 });
  assert.equal(MAX_LEVEL, 40);
  assert.deepEqual(levelFor(72539), { level: 39, into: 3569, need: 3570 });
  assert.deepEqual(levelFor(72540), { level: 40, into: 0, need: 0 });
  assert.deepEqual(levelFor(10 ** 7), { level: 40, into: 10 ** 7 - 72540, need: 0 });
});

test('every level reward is reachable and unlocks exactly at its level', () => {
  const lv = GEAR.filter((g) => g.unlock.level).map((g) => g.unlock.level);
  assert.ok(Math.max(...lv) <= MAX_LEVEL);
  assert.ok(lv.includes(40), 'a level-40 reward exists');
  const p = new Progress(null, () => 0);
  p.addXp(72540 - 1);
  assert.equal(p.level.level, 39);
  assert.equal(p.unlocked(GEAR.find((g) => g.unlock.level === 40)), false);
  p.take();
  p.addXp(1);
  const notes = p.take();
  assert.deepEqual(notes.filter((n) => n.kind === 'level').map((n) => n.level), [40]);
  assert.deepEqual(notes.filter((n) => n.kind === 'gear').map((n) => n.gear.unlock.level), [40]);
  for (const g of GEAR) if (g.unlock.level) assert.ok(p.unlocked(g), g.id);
});

test('combo XP: 5 + value/60, rounded, capped at 2,000 per combo', () => {
  const p = new Progress(null, () => 0);
  p.combo(6000); assert.equal(p.xp, 105);
  p.combo(1000); assert.equal(p.xp, 105 + 22);          // 5 + 16.67 = 21.67 → 22
  p.combo(10 ** 7); assert.equal(p.xp, 127 + 2000);
  assert.equal(p.stat('combos'), 3);
  assert.equal(p.stat('bestCombo'), 10 ** 7);
});

test('park stars: 40 XP each, the third gives 190', () => {
  const p = new Progress(null, () => 0);
  p.star('osm:1', 'score'); assert.equal(p.xp, 40);
  p.star('osm:1', 'trick'); assert.equal(p.xp, 80);
  p.star('osm:1', 'combo'); assert.equal(p.xp, 270);
  assert.equal(p.star('osm:1', 'combo'), false);
  assert.equal(p.star('', 'score'), false);
  assert.equal(p.xp, 270);
});

test('dynamic resolution at 25 fps steps 1 → 0.85 → 0.722 → 0.614 → 0.522 → 0.5; bloom sheds on the third step', () => {
  const r = new ResScaler();
  const steps = [];
  for (let i = 0; i < 2000; i++) { const v = r.sample(40); if (v != null) steps.push([i, v]); }
  assert.deepEqual(steps, [[28, 0.85], [53, 0.722], [78, 0.614], [103, 0.522], [128, 0.5]]);
  // render.js setResScale drops the bloom pass below 0.62: not at 0.722, yes at 0.614
  assert.deepEqual(steps.map(([, k]) => k < 0.62), [false, false, true, true, true]);
});
