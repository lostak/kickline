// Every flip and special ends right side up, and the board never snaps at the catch: not when the flip
// finishes in the air, not when it's landed a little early, not on a half-turn (varial) trick.
// Bradley, Dec 20 2026: "On hospital flips the guy lands on the board upside down and then the board
// just flips in a snapping motion". Measured on the real skater model (render.js buildSkater).
import { boardGeo } from '../src/board.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater, flipEase, FLIP_FINISH } from '../src/render.js';
import { FLIPS, FLIPS_DIAG, flipAngles } from '../src/tricks.js';
import { createWorld } from '../src/world.js';
import { createSkater } from '../src/physics.js';

const w = createWorld(), DT = 1 / 60;
const ALL = [...Object.values(FLIPS), ...Object.values(FLIPS_DIAG)].flatMap((g) => Object.values(g));
const deckOf = (sk) => { let d = null; sk.parts.board.traverse((m) => { if (!d && m.geometry === boardGeo.deck()) d = m; }); return d; };
const quat = (o) => o.getWorldQuaternion(new THREE.Quaternion());
const upOf = (q) => new THREE.Vector3(0, 1, 0).applyQuaternion(q);

test('every trick finishes right side up: whole turns of roll and pitch, out-and-back arcs return', () => {
  for (const t of ALL) {
    const a = flipAngles(t.anim, 1), e = new THREE.Euler(a.pitch, a.yaw, a.roll, 'YXZ');
    const up = new THREE.Vector3(0, 1, 0).applyEuler(e);
    assert.ok(up.y > 0.999, `${t.name} lands with the deck up ${up.y.toFixed(2)}`);
    // the arc really happens: something about the trick is off-axis mid-air
    const m = flipAngles(t.anim, 0.5);
    assert.ok(Math.abs(m.pitch) + Math.abs(m.yaw) + Math.abs(m.roll) > 1, `${t.name} moves`);
  }
  const hosp = FLIPS.special.r, mid = flipAngles(hosp.anim, 0.5);
  assert.ok(Math.abs(Math.abs(mid.roll) - Math.PI) < 1e-9, 'hospital flip: half flipped over at its peak, flipped back by the catch');
});

function fly(t, landAt = 1) {
  const sk = buildSkater(), deck = deckOf(sk);
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 4 });
  s.grounded = false; s.pos.y = 2.5; s.air = { t: 0.3, popped: true, flips: [], grabs: [] };
  s.flip = { t: 0, dur: t.dur, spec: t };
  const qs = [], step = () => { s.time += DT; sk.update(s, DT, w); sk.root.updateMatrixWorld(true); qs.push(quat(deck)); };
  for (let i = 0; i < 20; i++) step();         // settle the drawn rider (tilt follower etc.) before the flip starts
  qs.length = 0;
  while (s.flip.t / s.flip.dur < landAt) { s.flip.t = Math.min(s.flip.dur, s.flip.t + DT); step(); if (s.flip.t >= s.flip.dur) break; }
  const inFlip = qs.length;
  s.flip = null; s.grounded = true; s.air = null; s.pos.y = w.height(0, 60);
  for (let i = 0; i < 30; i++) step();
  const turn = (i) => qs[i].angleTo(qs[i - 1]);
  let maxIn = 0; for (let i = Math.max(1, inFlip - 8); i < inFlip; i++) maxIn = Math.max(maxIn, turn(i));
  let maxAfter = 0; for (let i = inFlip; i < qs.length; i++) maxAfter = Math.max(maxAfter, turn(i));
  return { qs, maxIn, maxAfter, end: qs[qs.length - 1], sk };
}

test('caught in the air: no jump when the flip ends, the deck stays right side up, half-turns stay on the deck', () => {
  for (const t of ALL) {
    const r = fly(t);
    assert.ok(r.maxAfter < 0.12, `${t.name}: ${r.maxAfter.toFixed(3)} rad in one frame after the catch`);
    assert.ok(upOf(r.end).y > 0.98, `${t.name}: deck up ${upOf(r.end).y.toFixed(2)}`);
  }
});

test('landed early (65%): the board turns the rest of the way under the feet, no faster than it was spinning', () => {
  for (const t of ALL) {
    const r = fly(t, 0.65);
    // the finish moves at most (rest of the rotation) / (FLIP_FINISH / DT) frames; never a one-frame snap
    const a0 = flipAngles(t.anim, flipEase(0.65)), a1 = flipAngles(t.anim, 1);
    const rest = Math.max(Math.abs(a1.pitch - a0.pitch), Math.abs(a1.yaw - a0.yaw), Math.abs(a1.roll - a0.roll));
    const perFrame = rest / Math.floor(FLIP_FINISH / DT) * 1.6 + 0.05;
    assert.ok(r.maxAfter <= perFrame, `${t.name}: ${r.maxAfter.toFixed(2)} rad in one frame (allowed ${perFrame.toFixed(2)})`);
    assert.ok(upOf(r.end).y > 0.98, `${t.name}: lands upside down (${upOf(r.end).y.toFixed(2)})`);
  }
});
