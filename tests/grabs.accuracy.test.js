// Grabs (src/grabs.js), measured on the real rider: the right hand on the right edge of the board, the feet where they belong, and smooth ways in and out
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater } from '../src/render.js';
import { GRAB_POSE, grabPose } from '../src/grabs.js';
import { GRABS, GRAB_SPECIAL } from '../src/tricks.js';
import { DECK } from '../src/board.js';

const world = { height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }), rails: [], solids: [] }, at = (o) => o.getWorldPosition(new THREE.Vector3());
const flying = (name, o = {}) => ({ pos: { x: 3, y: 3, z: -2 }, vel: { x: 0, y: 1, z: 6 }, yaw: 0, grounded: false, time: 1, push: 0, air: { t: 0.3, popped: true }, bail: 0, crouch: 1, grab: name ? { name, t: 0 } : null, ...o });
const go = (sk, s, n, each) => { for (let i = 0; i < n; i++) { s.time += 1 / 60; sk.update(s, 1 / 60, world); sk.root.updateMatrixWorld(true); if (each) each(i); } };
const NAMES = [...Object.values(GRABS).map((g) => g.name), GRAB_SPECIAL.name];

test('every grab of the game has a pose of its own, by its name or the one on a list', () => {
  for (const n of NAMES) { assert.ok(GRAB_POSE[n], n); for (const w of [n, `${n} Grab`, `${n} Air`]) assert.equal(grabPose(w), GRAB_POSE[n], w); } assert.equal(Object.keys(GRAB_POSE).length, NAMES.length); assert.equal(grabPose('Something new'), GRAB_POSE.Indy);
  // as skaters name them: the back hand on the toe edge is an Indy, the front one on the heel edge a Melon, and a Method is a Melon with the board pulled up behind you
  const is = (n, hand, edge) => { assert.equal(GRAB_POSE[n].hand, hand, n); assert.equal(Math.sign(GRAB_POSE[n].at[0]), edge, n); }; is('Indy', 0, 1); is('Melon', 1, -1); is('Stalefish', 0, -1); is('Method', 1, -1); is('Japan', 1, 1);
  for (const n of NAMES) { const [x, , z] = GRAB_POSE[n].at; assert.ok(Math.abs(Math.abs(x) - DECK.W) < 0.005 && Math.abs(z) < 0.16, `${n}: on the edge, between the feet`); }
});

test('the hand is on the board, and stays there through the whole grab', () => {
  for (const n of NAMES) {
    const sk = buildSkater(), s = flying(null), G = GRAB_POSE[n]; go(sk, s, 30); s.grab = { name: n, t: 0 }; go(sk, s, 15);
    go(sk, s, 50, (i) => { const P = sk.parts, edge = P.board.localToWorld(new THREE.Vector3(...G.at)), d = at(P.arms[G.hand].userData.hand).distanceTo(edge); assert.ok(d < 0.055, `${n}, frame ${i}: ${(d * 100).toFixed(1)} cm off`); const o = at(P.arms[1 - G.hand].userData.hand).distanceTo(edge); assert.ok(o > 0.45, `${n}: the other hand is free (${o.toFixed(2)})`); });
    const P = sk.parts, up = new THREE.Vector3(0, 1, 0).transformDirection(P.board.matrixWorld);
    for (const [i, L] of P.legs.entries()) { const f = P.board.worldToLocal(at(L.foot)); if (G.off) assert.ok(at(L.foot).distanceTo(at(P.board)) > 0.7, 'the feet are off it'); else assert.ok(Math.abs(f.y - 0.115) < 0.02 && Math.abs(f.x) < 0.02 && Math.abs(Math.abs(f.z) - 0.21) < 0.02, `${n}: foot ${i} on the bolts ${f.toArray().map((v) => v.toFixed(2))}`); }
    if (n === 'Method') { assert.ok(up.x > 0.7, 'a Method: the wheels show behind you'); assert.ok(at(P.board).x < at(P.torso).x - 0.15, 'and the board is at your back'); } else if (n === 'Japan') assert.ok(up.x > 0.3); else if (!G.off) assert.ok(up.y > 0.95, `${n}: the board stays flat`);
    if (G.off) { const a = P.arms.map((q) => at(q.userData.hand).sub(at(q))); for (const [i, v] of a.entries()) assert.ok(Math.abs(v.z) > 0.55 && Math.abs(v.y) < 0.22 && Math.sign(v.z) === (i ? 1 : -1), `arms out like a cross ${v.toArray().map((q) => q.toFixed(2))}`); assert.ok(at(P.legs[0].foot).distanceTo(at(P.legs[1].foot)) < 0.15, 'the feet together'); }
  }
});

test('in and out of it without a jump, and the board is under your feet again a moment after you let go', () => {
  for (const n of NAMES) {
    const sk = buildSkater(), s = flying(null), P = sk.parts; go(sk, s, 30); const calm = at(P.board).sub(sk.root.position), G = GRAB_POSE[n]; let was = null, most = 0;
    const watch = () => { const now = [at(P.board), at(P.torso), at(P.head), ...P.legs.map((L) => at(L.foot)), ...P.arms.map((A) => at(A.userData.hand))]; if (was) now.forEach((q, i) => { most = Math.max(most, q.distanceTo(was[i])); }); was = now; };
    watch(); s.grab = { name: n, t: 0 }; go(sk, s, 40, watch); s.grab = null; go(sk, s, 8, watch); assert.ok(at(P.board).sub(sk.root.position).distanceTo(calm) < 0.02, `${n}: back in 0.13 s`);
    for (const L of P.legs) assert.ok(Math.abs(P.board.worldToLocal(at(L.foot)).y - 0.115) < 0.03, `${n}: and the feet on it`); assert.ok(most < (G.off ? 0.36 : 0.22), `${n}: ${most.toFixed(3)} m in one frame`);
  }
});
