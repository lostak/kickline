// Headless smoke test of the game's critical path, without a browser: the city world, a skater driven by a
// scripted player for a full 90 s daily session at a fixed 1/120 s step, events fed through the same
// scoring/progress/goal code main.js uses (handle → ComboTracker / Progress / checkGoals), seeded
// Math.random and a fixed date. Asserts no exceptions and a pinned final score and state.
// (tests/browser/boot.smoke.mjs boots the real page in Chromium; CI runs it too.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput, placeSkater } from '../src/physics.js';
import { ComboTracker, scoreAir, scoreGrind, scoreHold, REVERT } from '../src/tricks.js';
import { dailyChallenge, checkGoals, shareText, rng, SESSION_SECONDS } from '../src/daily.js';
import { Progress } from '../src/progress.js';

function session() {
  const realRandom = Math.random;
  Math.random = rng(20261218);
  try {
    const w = createWorld();
    const ch = dailyChallenge('2026-12-18', w.spots.filter((x) => !x.special));
    const combo = new ComboTracker();
    const prog = new Progress(null, () => Date.UTC(2026, 11, 18));
    const done = {}, log = [];
    const addTrick = (t) => { if (!t) return; combo.add(t); log.push(t.name); checkGoals(ch, done, { kind: 'trick', name: t.name }, combo.score); };
    const handle = (evs) => {
      for (const ev of evs) {
        prog.event(ev);
        switch (ev.type) {
          case 'land': addTrick(scoreAir(ev.air, ev.height, ev.perfect ? 'perfect' : ev.sloppy ? 'sloppy' : '')); break;
          case 'grindStart': if (ev.air && (ev.air.popped || ev.air.flips.length)) addTrick(scoreAir({ ...ev.air, t: 0 }, ev.height)); break;
          case 'grindEnd': if (ev.clean) addTrick(scoreGrind(ev.name, ev.time, ev.pts)); break;
          case 'manualStart': combo.hold = true; break;
          case 'manualEnd': combo.hold = false; if (ev.clean && ev.time > 0.3) addTrick(scoreHold(ev.name, ev.time, ev.pts)); break;
          case 'lipStart': combo.hold = true; break;
          case 'lipEnd': combo.hold = false; addTrick(scoreHold(ev.name, ev.time, ev.pts)); break;
          case 'revert': addTrick({ name: REVERT.name, points: REVERT.pts }); break;
          case 'slideEnd': if (ev.clean) addTrick(scoreHold(ev.name, ev.time, ev.pts)); break;
          case 'bail': combo.hold = false; combo.bail(); log.push('BAIL'); break;
        }
      }
    };
    const sp = w.spot('harbor-plaza');
    const s = createSkater(w, sp.start);
    const DT = 1 / 120;
    // the scripted player repeats an 8-second routine on the open flat south of the plaza:
    // push up to speed, crouch and pop, flick a hardflip, land, manual, then a method grab with a 180
    const routine = (t) => {
      const inp = emptyInput();
      if (t < 2) inp.push = true;
      else if (t < 2.4) inp.ollie = true;
      else if (t >= 2.45 && t < 2.5) { inp.dir = 'd'; if (t < 2.455) inp.press = 'flip'; }   // S + J: hardflip
      else if (t >= 3.6 && t < 4.6) { inp.grab = true; if (t < 3.61) inp.press = 'grab'; }
      else if (t >= 4.8 && t < 5.2) inp.ollie = true;
      else if (t >= 5.25 && t < 5.7) { inp.grab = true; inp.dir = 'l'; inp.steer = t < 5.25 + 0.476 ? 1 : 0; }
      return inp;
    };
    let n = 0, reset = 0;
    const steps = SESSION_SECONDS * 120;
    for (let i = 0; i < steps; i++, n++) {
      const lt = (i % 960) * DT;
      if (lt === 0) { placeSkater(w, s, { x: 0, z: 60, yaw: 0, speed: 0 }); reset++; }
      handle(step(w, s, routine(lt), DT));
      const res = combo.tick(DT, s.grounded && !s.grind && s.bail <= 0);
      if (res) { prog.combo(res.value); checkGoals(ch, done, { kind: 'bank', count: res.count }, combo.score); }
      checkGoals(ch, done, null, combo.score);
    }
    const res = combo.bank();
    if (res) prog.combo(res.value);
    checkGoals(ch, done, null, combo.score);
    prog.check();
    return { ch, combo, prog, done, log, s, reset, n,
      share: shareText(ch, { score: combo.score, done, bestCombo: combo.bestCombo, streak: 2 }) };
  } finally {
    Math.random = realRandom;
  }
}

test('smoke: a full 90 s daily session plays through with a pinned score', () => {
  const r = session();
  assert.equal(r.n, 10800);
  assert.equal(r.reset, 12);
  assert.ok(Number.isFinite(r.s.pos.x) && Number.isFinite(r.s.pos.y) && Number.isFinite(r.s.pos.z));
  assert.ok(!r.log.includes('BAIL'), r.log.join(', '));
  assert.deepEqual(r.log.slice(0, 3), PINNED.firstTricks);
  assert.equal(r.combo.score, PINNED.score);
  assert.equal(r.combo.bestCombo.label, PINNED.best);
  assert.equal(r.combo.bestCombo.value, 8013);
  assert.deepEqual(r.done, PINNED.done);
  assert.equal(r.prog.xp, PINNED.xp);
  assert.equal(r.prog.stat('flips'), PINNED.flips);
  assert.equal(r.share.split('\n')[0], 'Kickline Daily #18 · Spillway');
});

test('smoke: the session is deterministic', () => {
  const a = session(), b = session();
  assert.equal(a.combo.score, b.combo.score);
  assert.deepEqual(a.log, b.log);
  assert.equal(JSON.stringify(a.s), JSON.stringify(b.s));
});

// 11 full routines (the 12th starts at 88 s and only gets to push), each banking the same 3-trick combo
// worth 8,013: 11 × 8,013 = 88,143. Score and trick goals done; the 5-trick combo goal is not.
const PINNED = { firstTricks: ['Hardflip', 'Manual', 'FS 180 Method'], score: 11 * 8013, best: 'Hardflip + Manual + FS 180 Method', done: { trick: true, score: true }, xp: 1649, flips: 11 };
