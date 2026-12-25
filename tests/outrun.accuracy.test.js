// Outrunning the river outside the story (src/outrun.js): the stages, tricks holding it back, when it has got you, and the same
// water behind a party race. Ridden by a test rider down the real river of Dry Fork (src/drytown.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { OUTRUN, Outrun, RACE_DRY, heldBack, keepRun, raceFront, soaked, stageSpeed, wetRace } from '../src/outrun.js';
import { buildDry, riverD, riverRace, riverX, toBank } from '../src/drytown.js';
import { createSkater, emptyInput, step } from '../src/physics.js';
import { rng } from '../src/daily.js';
import { slot, through } from '../src/net/race.js';

let T = null; const town = () => (T = T || buildDry());
const aim = (s, x, z) => { const d = Math.atan2(x - s.pos.x, z - s.pos.z) - s.yaw; return Math.max(-1, Math.min(1, -2.5 * Math.atan2(Math.sin(d), Math.cos(d)))); };
// pushing down the middle, round what stands on the floor; `every` s a line of tricks worth `pts`
function ride(stage, { every = 0, pts = 0, stop = null } = {}) {
  const w = town().world, s = createSkater(w, { x: riverX(OUTRUN.from), z: OUTRUN.from, yaw: 0, speed: 0 }), r = new Outrun(stage); let said = null, next = every, falls = 0;
  for (let t = 0; t < 200 && !['home', 'caught', 'out'].includes(said); t += 1 / 120) {
    if (r.live) { const z = s.pos.z + 10, off = z > -34 && z < 2 ? 2.5 : z > -178 && z < -156 ? -3.5 : z > 178 && z < 200 ? -1.8 : 0, push = !(stop && r.t > stop[0] && r.t < stop[1]); step(w, s, { ...emptyInput(), steer: aim(s, riverX(z) + off, z), push, brake: !push }, 1 / 120); if (s.bail > 0) falls++; if (every && r.t > next) { next += every; r.trick(pts); } }
    const e = r.step(1 / 120, { z: s.pos.z, up: s.pos.y + riverD(s.pos.z), inside: toBank(s.pos.x, s.pos.z) < 0 }); if (e) said = e;
  }
  return { r, said, falls };
}

test('stages get quicker one by one, for ever, and a plain push wins the early ones and not the late ones', () => {
  for (let n = 1; n < 30; n++) assert.ok(stageSpeed(n + 1) > stageSpeed(n) && stageSpeed(n + 1) - stageSpeed(n) <= 0.81, `stage ${n + 1}`);
  assert.equal(stageSpeed(0), stageSpeed(1)); assert.equal(stageSpeed('x'), stageSpeed(1));
  const won = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => { const q = ride(n); assert.equal(q.falls, 0); return q.said === 'home'; });
  assert.ok(won.slice(0, 5).every(Boolean), `plain pushing: ${won}`); assert.equal(won[8], false); for (let i = 1; i < 9; i++) assert.ok(!won[i] || won[i - 1], 'never easier later');
  const slow = ride(1), fast = ride(5); assert.ok(slow.r.gap > fast.r.gap + 5, `home by ${slow.r.gap} and ${fast.r.gap} m`); assert.ok(slow.r.t > 45 && slow.r.t < 65, `${slow.r.t} s`);
});

test('standing still loses, wherever you are, and what you stopped for matters', () => {
  const q = ride(3, { stop: [10, 60] }); assert.equal(q.said, 'caught'); assert.ok(q.r.gap < 1 && q.r.far > 40 && q.r.far < 200, `${q.r.far} m`);
  assert.equal(ride(1, { stop: [20, 22.5] }).said, 'home', 'a short stop is forgiven in the first');
});

test('tricks hold it back: a line of them wins a stage that pushing loses', () => {
  assert.equal(heldBack(0), 0); assert.equal(heldBack(-5), 0); assert.equal(heldBack(20), 1); assert.equal(heldBack(400), 5); assert.equal(heldBack(1e6), 12);
  assert.equal(ride(9).said, 'caught'); const q = ride(9, { every: 6, pts: 500 }); assert.equal(q.said, 'home', `${q.r.far} m`); assert.ok(q.r.held > 20);
  const r = new Outrun(1); assert.equal(r.trick(1000), 0, 'not before it comes'); r.step(5, { z: OUTRUN.from }); assert.equal(r.trick(1000), 0, 'nor past where it started');
});

test('the wait, the water\'s start, and leaving the river', () => {
  const r = new Outrun(2); assert.equal(r.phase, 'wait'); for (let i = 0; i < 29; i++) assert.equal(r.step(0.1, { z: 0 }), null); assert.equal(r.front, OUTRUN.from - OUTRUN.head); assert.equal(r.step(0.2, { z: OUTRUN.from }), 'go');
  assert.equal(r.step(1, { z: OUTRUN.from, inside: false }), null); assert.equal(r.step(0.5, { z: OUTRUN.from, inside: true }), null); assert.equal(r.step(1.5, { z: OUTRUN.from, inside: false }), null, 'back in it, the count starts again'); assert.equal(r.step(0.6, { z: OUTRUN.from, inside: false }), 'out'); assert.equal(r.step(1, { z: 500 }), null, 'over is over');
  // up the bank you are dry until it has risen to you, and not for long
  assert.ok(!soaked(0, -0.1) && soaked(0, 1) && !soaked(1.8, 4) && soaked(1.8, 13) && soaked(9, OUTRUN.over + 0.1));
});

test('what is kept: the next stage, the best one, and how far you got in it', () => {
  let k = keepRun(null, { phase: 'caught', stage: 1, far: 120.4 }); assert.deepEqual(k, { stage: 1, best: 0, far: 120 }); k = keepRun(k, { phase: 'caught', stage: 1, far: 80 }); assert.equal(k.far, 120);
  k = keepRun(k, { phase: 'home', stage: 1, far: 442 }); assert.deepEqual(k, { stage: 2, best: 1, far: 0 }); k = keepRun(k, { phase: 'out', stage: 2, far: 9 }); assert.deepEqual(k, { stage: 2, best: 1, far: 9 });
});

test('races down the river have the water behind them, on one clock, and a rider who takes every ring stays dry', () => {
  let down = 0; const place = { spot: 'dryfork' };
  for (let seed = 1; seed < 60; seed++) {
    const R = riverRace(rng(seed)), wet = wetRace(place, R); assert.equal(wet, R[0][1] < R.at(-1)[1]); assert.ok(!wetRace({ spot: 'fogline' }, R) && !wetRace(null, R)); if (!wet) continue; down++; if (down > 6) continue;
    const w = town().world, s = createSkater(w, { ...slot(R, 0), speed: 0 }); let n = 0, t = 0, least = 99;
    for (; t < 90 && n < R.length - 1; t += 1 / 120) { const was = { x: s.pos.x, z: s.pos.z }, a = R[n + 1]; step(w, s, { ...emptyInput(), steer: aim(s, a[0], a[1]), push: true }, 1 / 120); if (through(R, n, was, s.pos)) n++; least = Math.min(least, s.pos.z - raceFront(t * 1000)); }
    assert.equal(n, R.length - 1); assert.ok(least > 8 && least < 34, `race ${seed}: ${least.toFixed(1)} m at the closest`); assert.ok(t * 1000 < RACE_DRY);
  }
  assert.ok(down > 15 && down < 45, `${down} of 59`); assert.equal(raceFront(-3000), OUTRUN.from - OUTRUN.head); assert.ok(Math.abs(raceFront(RACE_DRY) - OUTRUN.to - OUTRUN.over) < OUTRUN.race + 0.1);
});
