// People who sit on the benches and at the tables, and shoot hoops (hangout.js): on their seats, facing the right way, the
// same for everyone at the same time; a ball that goes where a ball would.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { corners, KIT } from '../src/dressing.js';
import { COURT } from '../src/courtyards.js';
import { Hangout, HANG, SEAT, sitters, hoops, spotOf, made, fall, ROUND } from '../src/hangout.js';
import { PeopleView, HEAD, SIT, seatDrop, kindOf } from '../src/peopleview.js';
import { THIGH, SHIN } from '../src/people.js';

const { world: W, town: T } = createCity(), D = T.dressing, S = sitters(D), RZ = COURT.ring - COURT.d / 2 + 0.35;
const inside = (p, C) => { let c = false; for (let i = 0, j = 3; i < 4; j = i++) if ((C[i].z > p.z) !== (C[j].z > p.z) && p.x < (C[j].x - C[i].x) * (p.z - C[i].z) / (C[j].z - C[i].z) + C[i].x) c = !c; return c; };

test('everybody sits on a seat that is there, as high as it is, and looks at the street or over the table', () => {
  const seen = {};
  for (const w of S) {
    const q = D.find((o) => SEAT[o.t] && inside(w, corners({ ...o, ...(o.t === 'cafe' ? { w: 1.95 } : {}) }))); assert.ok(q, `nobody sits at ${w.x}, ${w.z}`); seen[q.t] = (seen[q.t] || 0) + 1;
    const high = w.foot - (q.up || 0); assert.ok(Math.abs(w.y - w.foot - SEAT[q.t]) < 1e-9); assert.ok(q.t === 'stands' ? [0, 0.42, 0.84].some((v) => Math.abs(high - v) < 1e-9) : high === 0);
    if (q.t !== 'cafe') assert.ok(Math.abs(W.height(w.x, w.z) - w.y) < 0.03, `${q.t}: the seat is ${W.height(w.x, w.z)} high, they sit at ${w.y}`);
    const out = Math.sin(q.yaw) * w.dx + Math.cos(q.yaw) * w.dz, to = ((q.x - w.x) * w.dx + (q.z - w.z) * w.dz) / Math.hypot(q.x - w.x, q.z - w.z); assert.ok(q.t === 'bench' || q.t === 'stands' ? out > 0.95 : to > 0.6, `${q.t} looks away`);
  }
  assert.ok(seen.stands > 90 && seen.stands < 21 * 18 && S.length - seen.stands < 340, `${S.length}`); assert.ok(seen.bench > 25 && seen.picnic > 40 && seen.cafe > 25, JSON.stringify(seen)); for (const a of S) for (const b of S) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.55, 'on somebody\'s lap');
  assert.deepEqual(sitters(createCity().town.dressing), S, 'the same people in the same places for everyone');
});

test('sitting: hips on the seat, thighs forward, shoes near the ground, whatever their size', () => {
  const HIP = THIGH + SHIN + 0.05; for (const scale of [0.9, 1, 1.07]) for (const seat of Object.values(SEAT)) {
    const hip = seat + seatDrop(scale) + HIP * scale; assert.ok(Math.abs(hip - seat - SIT.up * scale) < 1e-9);
    const knee = hip - THIGH * scale * Math.cos(SIT.hip), sole = knee - (HIP - THIGH) * scale; assert.ok(sole > -0.03 && sole < 0.12, `soles ${sole.toFixed(3)} m over the ground`); assert.ok(THIGH * Math.sin(SIT.hip) > 0.4);
  }
  assert.match(HEAD, /sits = has\(128\.0\)/); const g = new PeopleView({ max: 3 }), w = { ...S[0], look: { ...S[0].look } }; g.update([w, { ...w, sit: 0, play: 1 }], () => 99);
  assert.equal(g.walk.array[3], kindOf(w.look) + 128); assert.equal(g.walk.array[7], kindOf(w.look)); assert.ok(Math.abs(g.feet[0].y - w.y - seatDrop(w.scale)) < 1e-9); assert.equal(g.feet[1].y, w.y);
  assert.ok(Math.abs(g.shade.instanceMatrix.array[13] - w.foot - 0.02) < 1e-6, 'their shadow is on the ground');
});

test('a round of hoops: three on the court, apart, at a jog at most; the ball never jumps and never sinks', () => {
  for (const seed of [3, 77, 4021]) {
    let last = null, close = 9, fast = 0; const dt = 1 / 60;
    for (let t = 80; t < 80 + ROUND.long * 9; t += dt) {
      const { who, ball } = hoops(t, seed); assert.equal(who.length, 3);
      for (const [x, z, fx, fz, up] of who) { assert.ok(Math.abs(x) < COURT.w / 2 - 0.3 && Math.abs(z) < COURT.d / 2 - 0.3, `${x}, ${z}`); assert.ok(Math.abs(Math.hypot(fx, fz) - 1) < 1e-9 && up >= 0 && up <= 1); }
      for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) close = Math.min(close, Math.hypot(who[i][0] - who[j][0], who[i][1] - who[j][1]));
      assert.ok(ball.every(Number.isFinite) && ball[1] >= 0.119 && ball[1] < 5.2, `${ball}`);
      if (last) { const v = Math.hypot(...ball.map((q, i) => q - last.ball[i])) / dt; assert.ok(v < 13, `the ball at ${v.toFixed(1)} m/s, ${(t % ROUND.long).toFixed(2)} s in`); who.forEach((q, i) => { fast = Math.max(fast, Math.hypot(q[0] - last.who[i][0], q[1] - last.who[i][1]) / dt); }); }
      last = { who, ball };
    }
    assert.ok(fast < 5.2, `${fast} m/s`); assert.ok(close > 0.45, `${close} m apart`);
  }
});

test('the shot: up in an arc over the front of the ring, through it when it is good, off its edge when not', () => {
  let good = 0; const N = 300; for (let n = 0; n < N; n++) {
    const at = (u) => hoops(n * ROUND.long + u, 9).ball, end = at(ROUND.shot + ROUND.flight + 1e-4), r = Math.hypot(end[0], end[2] - RZ); if (made(n, 9)) { good++; assert.ok(r < 0.01 && Math.abs(end[1] - 3.05) < 0.01); } else assert.ok(r > 0.2 && r < 0.27 && end[1] > 3.1);
    let top = 0; for (let f = 0.02; f < 1; f += 0.02) { const b = at(ROUND.shot + f * ROUND.flight); top = Math.max(top, b[1]); if (f > 0.5 && Math.hypot(b[0], b[2] - RZ) < 0.35) assert.ok(b[1] > 3.05, 'from above'); } assert.ok(top > 3.5 && top < 5, `${top}`);
    const p = spotOf(n, n % 3, 9), q = hoops(n * ROUND.long + 3.5, 9).who[n % 3]; assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6); assert.ok((-q[0]) * q[2] + (RZ - q[1]) * q[3] > 0, 'looking at the ring');
  }
  assert.ok(good / N > 0.5 && good / N < 0.74, `${good} of ${N}`);
  assert.ok(Math.abs(fall(3.05, 0.5) - (3.05 - 4.9 * 0.25)) < 1e-9); let hi = 0; const t1 = Math.sqrt(2 * (3.05 - 0.12) / 9.8); for (let t = t1; t < t1 + 1.1; t += 0.01) hi = Math.max(hi, fall(3.05, t)); assert.ok(Math.abs(hi - 0.12 - (3.05 - 0.12) * 0.72 ** 2) < 0.01, `comes up to ${hi}`);
});

test('who is drawn: only those near you, no more than the setting says, one court; nobody comes or goes beside you', () => {
  const court = D.find((q) => q.t === 'court');
  for (const quality of ['low', 'medium', 'high']) { const h = new Hangout(D, { quality }); h.step(0.016, { t: 100, at: court }); assert.ok(h.list.length <= HANG.most[quality] && h.list.length >= 3); assert.equal(h.balls.length, 1); assert.ok(h.list.every((w) => Math.hypot(w.x - court.x, w.z - court.z) < HANG.reach + 9)); }
  const a = new Hangout(D), b = new Hangout(D); a.step(0.016, { t: 500.5, at: court }); for (let i = 0; i < 90; i++) b.step(0.016, { t: 499.06 + i * 0.016, at: court }); b.step(0.016, { t: 500.5, at: court }); const pos = (h) => h.list.map((w) => [w.x.toFixed(6), w.z.toFixed(6)]); assert.deepEqual(pos(a), pos(b), 'the same for two players'); assert.deepEqual(a.balls[0], b.balls[0]);
  // rain: who sits right here stays, the others stay home; away and back, and they are gone
  const seat = S[0], h = new Hangout(D); h.step(1, { t: 1, at: seat }); const before = h.list.length; h.step(1, { t: 2, at: seat, rain: 1 }); assert.ok(h.list.length && h.list.length < before + 1 && h.list.every((w) => Math.hypot(w.x - seat.x, w.z - seat.z) < HANG.shy + 1)); h.step(1, { t: 3, at: { x: seat.x + 900, z: 0 }, rain: 1 }); h.step(1, { t: 4, at: seat, rain: 1 }); assert.equal(h.list.length, 0);
  h.step(1, { t: 5, at: seat }); assert.ok(!h.list.includes(h.seated.find((w) => w.x === seat.x && w.z === seat.z)), 'nobody pops up beside you when it stops');
  // hands up when a board comes at them
  const k = new Hangout(D); k.step(0.016, { t: 1, at: seat, riders: [{ x: seat.x - 3, z: seat.z, vx: 6, vz: 0 }] }); assert.ok(k.list[0].alarm > 0.5); for (let i = 0; i < 90; i++) k.step(0.016, { t: 1, at: seat }); assert.equal(k.list[0].alarm, 0);
  assert.deepEqual(new Hangout([]).list, []); assert.ok(KIT.court.flat);
});
