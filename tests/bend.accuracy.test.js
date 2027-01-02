// How far the knees are bent (src/bend.js): never in jumps, deep where you land hard, up at the top, ready on the way down; the same at every frame rate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Bend, BEND, tuckAt, stance } from '../src/bend.js';
import { film, STAGES } from '../src/lessons.js';
import { createSkater, emptyInput, step } from '../src/physics.js';

const run = (id, every = 1) => { const F = film(id).frames, b = new Bend(), out = []; for (let i = 0; i < F.length; i += every) out.push({ s: F[i], k: b.step(F[i], i ? F[i].t - F[i - every].t : 1 / 120) }); return out; };
test('a pop, a jump and a landing bend the knees in one flowing line, where physics jumps', () => {
  for (const id of ['Kickflip', 'Boneless', 'Indy']) {
    const R = run(id), most = (f) => Math.max(...R.slice(1).map((r, i) => Math.abs(f(r) - f(R[i])))); assert.ok(most((r) => r.s.crouch) > 0.35, `${id}: physics does jump`); assert.ok(most((r) => r.k) < 0.17, `${id}: ${most((r) => r.k)} in one frame of 1/120 s`);
    const up = R.findIndex((r) => !r.s.grounded), down = R.findIndex((r, i) => i > up && r.s.grounded), A = R.slice(up, down), top = A.reduce((a, b) => (b.s.pos.y > a.s.pos.y ? b : a)), when = A.reduce((a, b, i) => (i > 20 && b.k > A[a].k ? i : a), 21);
    assert.ok(R[up - 1].k > 0.9, `${id}: loaded before the pop`); const free = Math.max(0, A.findLastIndex((r) => r.s.grab) + 1); if (id !== 'Indy') assert.ok(A[free + 14].k < 0.15, `${id}: stretched out a tenth of a second after it, ${A[free + 14].k}`);
    assert.ok(top.k > 0.45 && (id === 'Indy' || Math.abs(when - A.indexOf(top)) < 18), `${id}: knees up at the top, ${top.k}`); assert.ok(A.at(-1).k > 0.05 && A.at(-1).k < 0.3, `${id}: reaching for the ground, ${A.at(-1).k}`);
    const L = R.slice(down), peak = L.reduce((a, b, i) => (b.k > L[a].k ? i : a), 0); assert.ok(L[peak].k > 0.55 && peak >= 2 && peak < 20, `${id}: gives way within a sixth of a second, ${L[peak].k} after ${peak}`); const v = Math.hypot(L.at(-1).s.vel.x, L.at(-1).s.vel.z); assert.ok(Math.abs(L.at(-1).k - stance(v)) < 0.06, `${id}: and stands easy again`);
  }
});
test('at 30, 40 and 60 pictures a second the knees are where they are at 120', () => {
  const R = run('Kickflip'); for (const e of [2, 3, 4]) { const Q = run('Kickflip', e); let off = 0; Q.forEach((q, i) => { off += Math.abs(q.k - R[i * e].k); }); assert.ok(off / Q.length < 0.035, `${120 / e}: ${off / Q.length}`); assert.ok(Math.abs(Math.max(...Q.map((q) => q.k)) - Math.max(...R.map((q) => q.k))) < 0.12); }
});
test('the harder you land the deeper you go, and rolling along is never on straight legs', () => {
  const W = STAGES.flat.make(), land = (h) => { const s = createSkater(W, { x: 0, z: 0, yaw: 0, speed: 5 }), b = new Bend(); s.pos.y = h; s.grounded = false; s.air = { t: 0, startY: h, maxY: h, spin: 0, flips: [], grabs: [] }; let most = 0, on = 0; for (let i = 0; i < 400; i++) { step(W, s, emptyInput(), 1 / 120); const k = b.step(s, 1 / 120); if (s.grounded && !(s.bail > 0)) { on++; most = Math.max(most, k); } } return on ? most : 1; };
  const D = [0.3, 0.8, 1.6].map(land); assert.ok(D[0] < D[1] && D[1] < D[2], JSON.stringify(D)); assert.ok(D[0] > 0.3 && D[2] <= 1);
  assert.equal(stance(0), 0); for (const v of [2, 5, 9, 14]) assert.ok(stance(v) >= BEND.easy && stance(v) <= BEND.easy + BEND.fast + 1e-9); assert.ok(stance(9) > stance(3));
  assert.ok(Math.abs(tuckAt(1, 0) - BEND.tuck) < 1e-9); assert.ok(tuckAt(1, 5) < 0.02 && tuckAt(0, 0) === 0); assert.ok(tuckAt(1, -5) >= BEND.ready * 0.99 && tuckAt(1, -5) < 0.2);
  const b = new Bend(); b.step({ grounded: true, crouch: 1, vel: { x: 0, y: 0, z: 0 }, pos: { y: 0 } }, 3); assert.equal(b.k, 1);      // (back from a pause: at once)
});
