// Walk cycle (Bradley Dec 20 2026: "that animation is hilariously bad for him walking"). The feet,
// hips and knees follow a real gait: walk.js gaitFoot / walkHip, drawn by render.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gaitFoot, walkHip, stanceOf, strideOf, HIP_HIGH, HIP_LOW } from '../src/walk.js';

const THIGH = 0.4, SHIN = 0.38, ANKLE = 0.045, LEG = THIGH + SHIN;   // render.js buildSkater

test('a planted foot moves back at exactly your speed: no skating feet', () => {
  for (const runK of [0, 0.5, 1]) {
    const dp = 1e-4, stride = strideOf(runK);
    for (let ph = 0; ph < 1; ph += 0.013) for (const i of [0, 1]) {
      const a = gaitFoot(ph, i, runK), b = gaitFoot(ph + dp, i, runK);
      if (!a.planted || !b.planted) continue;
      // you move stride * dp forward; the planted foot moves the same distance back relative to you
      assert.ok(Math.abs((b.z - a.z) + stride * dp) < 1e-9, `runK ${runK} phase ${ph.toFixed(3)}`);
      assert.equal(a.lift, 0);
    }
  }
});

test('feet alternate: half a cycle apart; walking always has a foot down, running has flight', () => {
  let walkBothUp = 0, runBothUp = 0, walkBothDown = 0;
  for (let ph = 0; ph < 1; ph += 0.005) {
    const w0 = gaitFoot(ph, 0, 0), w1 = gaitFoot(ph, 1, 0), r0 = gaitFoot(ph, 0, 1), r1 = gaitFoot(ph, 1, 1);
    if (!w0.planted && !w1.planted) walkBothUp++;
    if (w0.planted && w1.planted) walkBothDown++;
    if (!r0.planted && !r1.planted) runBothUp++;
    assert.ok(Math.abs(gaitFoot(ph, 0, 0).z - gaitFoot(ph + 0.5, 1, 0).z) < 1e-9);
  }
  assert.equal(walkBothUp, 0, 'walking never leaves the ground');
  assert.ok(walkBothDown > 0, 'walking has double support');
  assert.ok(runBothUp > 0, 'running has a flight phase');
  assert.ok(stanceOf(1) < 0.5 && stanceOf(0) > 0.5);
});

test('the swing foot lifts clear and comes forward smoothly, landing where the stance starts', () => {
  for (const runK of [0, 1]) {
    const st = stanceOf(runK);
    let maxLift = 0;
    for (let ph = st; ph < 1; ph += 0.01) maxLift = Math.max(maxLift, gaitFoot(ph, 0, runK).lift);
    assert.ok(maxLift > 0.1, `lift ${maxLift}`);
    // continuity at both ends of the swing
    assert.ok(Math.abs(gaitFoot(st - 1e-6, 0, runK).z - gaitFoot(st + 1e-6, 0, runK).z) < 1e-4);
    assert.ok(Math.abs(gaitFoot(1 - 1e-6, 0, runK).z - gaitFoot(1e-6, 0, runK).z) < 1e-4);
  }
});

test('walking hips keep the planted leg nearly straight, never over-stretched, never squatting', () => {
  for (let ph = 0; ph < 1; ph += 0.01) {
    const hip = walkHip(ph, 0, 1);
    assert.ok(hip >= HIP_LOW - 1e-9 && hip <= HIP_HIGH + 1e-9);
    for (const i of [0, 1]) {
      const f = gaitFoot(ph, i, 0);
      if (!f.planted) continue;
      const reach = Math.hypot(f.z, hip - ANKLE);
      assert.ok(reach <= LEG + 0.03, `over-stretched at ${ph.toFixed(2)}: ${reach.toFixed(3)}`);
      assert.ok(reach >= LEG * 0.88, `squatting at ${ph.toFixed(2)}: ${reach.toFixed(3)}`);
    }
  }
});

test('render.js draws the walk from these: gait feet, hip model, knees bending forward, board under the arm', () => {
  const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  assert.match(src, /gaitFoot\(walkPh, i, runK\)/);
  assert.match(src, /walkHip\(walkPh, runK/);
  // (which way the knees really bend: tests/legs.accuracy.test.js measures the drawn skater. This line used to
  // pin the sign in the source, and it was the wrong one)
  // carried board: deck on its side (rolled a quarter turn), long way along the walk, at hand height
  const m = src.match(/qCarry = new THREE\.Quaternion\(\)\.setFromEuler\(new THREE\.Euler\(([^)]*)\)\), vCarry = new THREE\.Vector3\(([^)]*)\)/);
  assert.ok(m, 'carry pose');
  const [ex, ey, ez] = m[1].split(',').map((t) => Function(`return ${t.replace(/Math\./g, 'Math.')}`)());
  assert.ok(Math.abs(Math.abs(ez) - Math.PI / 2) < 1e-6 && Math.abs(ey) < 1e-6 && Math.abs(ex) < 0.3, 'on its side, nose ahead');
  const [, y] = m[2].split(',').map(Number);
  assert.ok(y > 0.6 && y < 0.8, `at hand height (${y})`);
});
