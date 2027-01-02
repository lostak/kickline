// People who aren't going anywhere: sitting on the benches, at the café tables and the picnic tables (dressing.js, courtyards.js), and three at a
// time shooting hoops on the basketball courts. Who sits where, and every shot, follows from the place and the clock alone, so
// everybody in a session sees the same without a word about it going over the net. peopleview.js draws them with everybody
// else: the same shape, no extra draw. No DOM, no three (tests/hangout.accuracy.test.js).
import { personLook, STRIDE } from './people.js';
import { KIT } from './dressing.js';
import { COURT } from './courtyards.js';

export const HANG = { reach: 60, most: { low: 5, medium: 9, high: 13 }, ask: 0.5, shy: 26 };      // m: who is drawn; at most; s between looks at who is near; m: nobody comes or goes nearer than this
export const SEAT = { bench: 0.46, parkbench: 0.46, picnic: 0.44, cafe: 0.46, beachchair: 0.44, stands: 0.42 };                 // m: how high the seats are
const SHARE = { bench: 0.42, parkbench: 0.3, picnic: 0.34, cafe: 0.36, beachchair: 0.74, stands: 0.46 };                                          // of the seats taken
const dice = (n, k) => { let h = Math.imul((n | 0) + 1013, 374761393) ^ Math.imul((k | 0) + 577, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const place = (q) => Math.imul(Math.round(q.x * 10), 7919) ^ Math.round(q.z * 10);

// the seats of a thing: [across, out, the way they face (0: out, +z)]
const SEATS = {
  bench: [[-0.45, 0.02, 0], [0.45, 0.02, 0]],
  parkbench: [[-0.45, 0.06, 0], [0.45, 0.06, 0]],
  picnic: [[-0.45, -0.6, 0], [0.45, -0.6, 0], [-0.45, 0.6, Math.PI], [0.45, 0.6, Math.PI]],
  cafe: [[-0.64, 0, Math.PI / 2], [0.64, 0, -Math.PI / 2]],
  beachchair: [[0, 0.03, 0]],
  stands: [0.7, 0, -0.72].flatMap((z, row) => [-2.1, -1.26, -0.42, 0.42, 1.26, 2.1].map((x) => [x, z - 0.08, 0, row * 0.42])),      // (and how much higher the row is)
};
export const STANDS_FULL = 0.96;      // of them at a contest
/** Everybody who sits: [{ x, z, y: the seat's height, foot: the ground's, dx, dz, look, scale, sit: 1, … }], as people.js has its walkers. ground(x, z): the bare land. full: those who come on top of them when so many of the seats are taken */
export function sitters(dressing = [], ground = () => 0, full = 0) {
  const out = [];
  for (const q of dressing) {
    const S = SEATS[q.t]; if (!S) continue; const n = place(q), c = Math.cos(q.yaw), s = Math.sin(q.yaw), foot = ground(q.x, q.z) + (q.up || 0);
    S.forEach(([a, b, turn, high = 0], i) => {
      const k = dice(n, i); if (full ? k < SHARE[q.t] || k >= full : k >= SHARE[q.t]) return; const f = q.yaw + turn + (dice(n, i + 20) - 0.5) * 0.3;
      out.push({ ...personLook(n >>> 0, i), x: q.x + a * c + b * s, z: q.z - a * s + b * c, y: foot + high + SEAT[q.t], foot: foot + high, dx: Math.sin(f), dz: Math.cos(f), v: 0, phase: dice(n, i + 40) * 6.28, amp: 0, alarm: 0, sit: 1, here: null });
    });
  }
  return out;
}

// ---- hoops. One round: the one with the ball dribbles to a spot, shoots, and the next one fetches it
export const ROUND = { long: 8, there: 3, up: 3.2, shot: 3.7, flight: 1, go: 4.9, got: 7.3 };      // s into it
const RING = { z: COURT.ring - COURT.d / 2 + 0.35, y: 3.05 }, PICK = [0.35, RING.z + 1.3], G = 9.8, R = 0.12;
const ease = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
const toward = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]), turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
// where number i stands in round n: a third of the half circle in front of the ring each
export function spotOf(n, i, seed) { const a = (i - 1) * 0.95 + (dice(seed + i * 31, n) - 0.5) * 0.6, r = 2.9 + 2.9 * dice(seed + i * 17, n + 5000); return [Math.sin(a) * r, RING.z + Math.cos(a) * r]; }
export const made = (n, seed) => dice(seed, n + 900) < 0.62;
// how high a ball is that fell from y0, t seconds ago, coming up again each time with 0.72 of its speed
export function fall(y0, t, v = 0) { let y = y0, u = v; for (let i = 0; i < 9; i++) { const hit = (u + Math.sqrt(u * u + 2 * G * (y - R))) / G; if (t < hit) return y + u * t - G * t * t / 2; t -= hit; u = (G * hit - u) * 0.72; y = R; if (u < 0.5) break; } return R; }
/** A court's round at time t (s): { who: [[x, z, faces x, faces z, arms up 0..1]] of the three, ball: [x, y, z] }, in the court's own metres (x across, z away from the ring's end) */
export function hoops(t, seed = 1) {
  const n = Math.floor(t / ROUND.long), u = t - n * ROUND.long, A = ((n % 3) + 3) % 3, B = (A + 1) % 3, who = [];
  for (let i = 0; i < 3; i++) {
    const from = i === A ? PICK : spotOf(n - 1, i, seed), to = spotOf(n, i, seed), k = ease(u / ROUND.there), back = i === B ? ease((u - ROUND.go) / (ROUND.got - ROUND.go)) : 0;
    const x = mix(mix(from[0], to[0], k), PICK[0], back), z = mix(mix(from[1], to[1], k), PICK[1], back), was = spotOf(n - 1, i, seed), rim = [0, RING.z];
    // the way they face: as the round before left them, where they run, the ring, and the ball if it is theirs to fetch
    let f = i === A ? toward(was, PICK) : toward(was, rim); f = turnTo(f, toward(from, to), ease(u / 0.5)); f = turnTo(f, toward(to, rim), ease((u - ROUND.there + 0.8) / 0.8)); if (i === B) f = turnTo(f, toward(to, PICK), ease((u - ROUND.go) / 0.5));
    who.push([x, z, Math.sin(f), Math.cos(f), i === A ? ease((u - ROUND.up) / 0.4) * (1 - ease((u - ROUND.shot - 0.35) / 0.6)) : 0]);
  }
  const hand = ([x, z, fx, fz]) => [x + fx * 0.36 - fz * 0.24, z + fz * 0.36 + fx * 0.24], a = who[A], over = [a[0] + a[2] * 0.3, 2.12, a[1] + a[3] * 0.3], bounce = (x) => R + 0.72 * Math.abs(Math.cos(x * 5.4));
  if (u < ROUND.shot) { const [hx, hz] = hand(a), k = ease((u - ROUND.up + 0.2) / 0.55); return { who, ball: [mix(hx, over[0], k), mix(bounce(u), over[1], k), mix(hz, over[2], k)] }; }
  const f = (u - ROUND.shot) / ROUND.flight, good = made(n, seed), side = dice(seed, n + 300) < 0.5 ? -1 : 1, tx = good ? 0 : side * 0.24, ty = RING.y + (good ? 0 : R);
  if (f < 1) return { who, ball: [mix(over[0], tx, f), mix(over[1], ty, f) + G * ROUND.flight ** 2 / 2 * f * (1 - f), mix(over[2], RING.z, f)] };
  // through the net and down, or off the ring and up a little; then it hops over to where the next one picks it up
  const w = (f - 1) * ROUND.flight, k = ease((w - (good ? 0.35 : 0)) / 2.1), y = good ? fall(ty, w, -1) : fall(ty, w, 1.9), b = who[B], [hx, hz] = hand(b), g = ease((u - ROUND.got) / (ROUND.long - ROUND.got));
  return { who, ball: [mix(mix(tx, PICK[0], k), hx, g), mix(y, bounce(0), g), mix(mix(RING.z, PICK[1], k), hz, g)] };
}

export class Hangout {
  constructor(dressing = [], { ground = () => 0, quality = 'medium' } = {}) {
    this.most = HANG.most[quality] || HANG.most.medium; this.seated = sitters(dressing, ground); this.wait = 0; this.list = []; this.balls = [];
    this.courts = dressing.filter((q) => q.t === 'court').map((q) => { const seed = place(q) & 0xffff, c = Math.cos(q.yaw), s = Math.sin(q.yaw), foot = ground(q.x, q.z) + (q.up || 0) + KIT.court.h; return { x: q.x, z: q.z, c, s, seed, foot, ball: { x: q.x, y: foot, z: q.z }, folk: [0, 1, 2].map((i) => ({ ...personLook(seed + 5, i), x: NaN, z: 0, y: foot, foot, dx: 0, dz: 1, v: 0, phase: 0, amp: 0, alarm: 0, play: 1 })) }; });
  }
  // t: the clock, s; at: { x, z }, riders: [{ x, z, vx, vz }]. Afterwards `list` is who to draw, `balls` the balls
  step(dt, { t = 0, at = { x: 0, z: 0 }, riders = [], rain = 0 } = {}) {
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = HANG.ask; const near = [], far = (q) => (q.x - at.x) ** 2 + (q.z - at.z) ** 2, dry = rain < 0.15, reach = HANG.reach ** 2;
      // (they come and go when you are not looking: nobody sits down in the rain, nobody vanishes beside you)
      this.on = this.courts.filter((c) => { const d = far(c); if (d > HANG.shy ** 2 || c.here === undefined) c.here = dry; return c.here && d < reach; }).slice(0, 1);
      for (const w of this.seated) { const d = far(w); if (d > HANG.shy ** 2 || w.here === null) w.here = dry; if (w.here && d < reach) near.push([d, w]); }
      const room = this.most - this.on.length * 3; near.sort((a, b) => a[0] - b[0]); this.now = near.slice(0, Math.max(0, room)).map((q) => q[1]);
    }
    this.list = this.now.slice(); this.balls = [];
    for (const c of this.on) {
      const { who, ball } = hoops(t, c.seed); c.folk.forEach((w, i) => {
        const [a, b, fa, fb, up] = who[i], x = c.x + a * c.c + b * c.s, z = c.z - a * c.s + b * c.c, fx = fa * c.c + fb * c.s, fz = -fa * c.s + fb * c.c, went = Number.isNaN(w.x) ? 0 : Math.hypot(x - w.x, z - w.z);
        const k = Number.isNaN(w.x) ? 1 : Math.min(1, dt * 7); let turn = Math.atan2(fx, fz) - Math.atan2(w.dx, w.dz); turn = Math.atan2(Math.sin(turn), Math.cos(turn)) * k; const A = Math.atan2(w.dx, w.dz) + turn; w.dx = Math.sin(A); w.dz = Math.cos(A);
        w.x = x; w.z = z; if (went < 1) { w.phase = (w.phase + went / (STRIDE * w.scale) * Math.PI * 2) % (Math.PI * 2); w.v = dt > 0 ? went / dt : 0; w.amp += (Math.min(1.25, w.v / 1.35) - w.amp) * Math.min(1, dt * 7); } w.reach = up; this.list.push(w);
      });
      c.ball.x = c.x + ball[0] * c.c + ball[2] * c.s; c.ball.z = c.z - ball[0] * c.s + ball[2] * c.c; c.ball.y = c.foot + ball[1]; this.balls.push(c.ball);
    }
    // somebody on a board coming close, fast: hands up
    for (const w of this.list) { w.shock = Math.max(0, (w.shock || 0) - dt * 1.1); for (const p of riders) { const ex = w.x - p.x, ez = w.z - p.z, d = ex * ex + ez * ez; if (d < 12 && (ex * (p.vx || 0) + ez * (p.vz || 0)) > 3.2 * Math.sqrt(d)) w.shock = 1; } w.alarm = Math.max(w.shock * (w.sit ? 0.6 : 1), w.reach || 0); }
  }
}
