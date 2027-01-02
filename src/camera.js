// The play camera (chase, far, filmer, first person), built to be smooth (Bradley, Dec 18 2026:
// "Make sure the games are smooth, angles aren't jerky"). Nothing here ever jumps: the heading, the
// camera's place round the rider, its height and what it looks at each move through a follower whose
// speed AND acceleration are capped. A sudden change of target (stance flips, a wall pulls the camera
// in, the pool cam takes over, a landing) becomes a quick but smooth move, never a step.
// Pure: no three.js; main.js applies the result to the scene camera.
import { isNatas } from './natas.js';
import { thumpStep, chaseDistance, THUMP_MAX } from './feel.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// heading: up to 3.2 rad/s on the ground, 1.6 in the air, reached and shed at ≤ 9 rad/s²
export const AIM_RATE = 3.2, AIM_RATE_AIR = 1.6, AIM_ACC = 9, AIM_K = 4.5;
// place round the rider (metres, in the rider's frame), height (absolute) and look point
export const OFF_K = 8, OFF_ACC = 40, OFF_V = 30;
export const Y_K = 5, Y_ACC = 30, Y_V = 14;
// m: where the middle of a fallen rider lies, seen from where they stood, and how high: a phone held upright shows less than two meters to each side
export const LAID = { out: 0.8, y: 0.45 };
export const LOOK_K = 10, LOOK_ACC = 40, LOOK_V = 20;
export const AT_K = 14, AT_ACC = 70;    // the rider point the camera frames
export const CAM_R = 0.5;            // m of room the camera keeps round itself
export const CEIL_GAP = 0.6;         // m it keeps under a bridge deck
export const THUMP_SPREAD = 0.06;    // s a landing's thump is pushed in over (a shove, not a step)

// Move v (scalar) toward target: velocity heads for min(maxV, k·d, √(2·acc·d)) (the √ term is the
// fastest speed it can still brake from without overshooting) and changes by at most acc·dt.
export function followScalar(st, target, dt, k, acc, maxV, angle = false) {
  const d = angle ? wrap(target - st.x) : target - st.x;
  const ad = Math.abs(d);
  const want = Math.sign(d) * Math.min(maxV, k * ad, Math.sqrt(2 * acc * ad));
  if (!(dt > 0)) return st.x;                 // no time passed (or a bogus negative step): stay put
  const dv = clamp(want - st.v, -acc * dt, acc * dt);
  st.v += dv;
  st.x += st.v * dt;
  if (angle) st.x = wrap(st.x);
  return st.x;
}
// the same for a point: one velocity vector, its change capped as a vector (no axis bias). tv, the
// target's own velocity, is fed forward: a target moving steadily is followed with no lag at all.
export function followVec(st, t, dt, k, acc, maxV, tv = null) {
  // with a fed-forward velocity, the gap is to where the target was a frame ago (this frame's own
  // move is the feed-forward), else the follower ends a frame ahead of it
  if (!(dt > 0)) return st;
  const lx = tv ? tv.x * dt : 0, ly = tv ? tv.y * dt : 0, lz = tv ? tv.z * dt : 0;
  const dx = t.x - lx - st.x, dy = t.y - ly - st.y, dz = t.z - lz - st.z, d = Math.hypot(dx, dy, dz);
  const sp = Math.min(maxV, k * d, Math.sqrt(2 * acc * d));
  let wx = d > 1e-9 ? (dx / d) * sp : 0, wy = d > 1e-9 ? (dy / d) * sp : 0, wz = d > 1e-9 ? (dz / d) * sp : 0;
  if (tv) { wx += tv.x; wy += tv.y; wz += tv.z; }
  let ax = wx - st.vx, ay = wy - st.vy, az = wz - st.vz;
  const a = Math.hypot(ax, ay, az), lim = acc * Math.max(0, dt);
  if (a > lim && a > 0) { ax *= lim / a; ay *= lim / a; az *= lim / a; }
  st.vx += ax; st.vy += ay; st.vz += az;
  st.x += st.vx * dt; st.y += st.vy * dt; st.z += st.vz * dt;
  return st;
}
const vec = (p) => ({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0 });

export class ChaseCam {
  constructor(yaw = 0) { this.reset(yaw); }
  // a cut (new spot, restart, checkpoint): the next frame places the camera outright
  reset(yaw = this.aim ? this.aim.x : 0) {
    this.aim = { x: yaw, v: 0 };
    this.off = null; this.y = null; this.look = null; this.fov = null;
    this.thump = { y: 0, v: 0 }; this.pend = 0; this.vertW = { x: 0, v: 0 }; this.at = null; this.hold = null; this.prev = null; this.fell = 0;
  }
  get dir() { return { x: Math.sin(this.aim.x), z: Math.cos(this.aim.x) }; }
  // a landing or a slam: the camera dips and springs back
  kick(impact, bail = false) {
    const v = Math.min(THUMP_MAX, Math.max(0, impact - 3) * 0.3 + (bail ? 1.2 : 0));
    this.pend += v;
    return v;
  }
  // s: the rider as drawn (pos, vel, yaw, grounded, air, lip, bail, switchStance)
  // returns { pos, look, fov, heading (0..1 for the direction arrow), rider (draw the rider?) }
  // (up on a bridge, its deck is the ground: world.js height)
  update(dt, s, world, opt) { const was = world.eye; world.eye = s.pos.y; try { return this.follow(dt, s, world, opt); } finally { world.eye = was; } }
  follow(dt, s, world, { mode = 0, fov = 70, touch = false, look: round = 0 } = {}) {
    const hv = Math.hypot(s.vel.x, s.vel.z);
    const vert = !!((s.air && s.air.vert) || s.lip);
    // heading: where the board points (honouring fakie), toward the travel line once there's speed;
    // held still through a vert air, a lip trick, a natas spin or a slam
    const d = s.switchStance ? -1 : 1;
    let aim = Math.atan2(Math.sin(s.yaw) * d, Math.cos(s.yaw) * d);
    if (hv > 1.5 && !vert) aim += wrap(Math.atan2(s.vel.x, s.vel.z) - aim) * Math.min(1, (hv - 1.5) / 3);
    const grounded = s.grounded || s.grind || s.wallride;
    // off the ground it looks the way you fly, however slow: a 360 turns the skater in the picture, not the picture. (Hardly moving, it stays as it was)
    if (!grounded) aim = hv > 1 ? Math.atan2(s.vel.x, s.vel.z) : this.aim.x;
    if (vert || s.bail > 0 || isNatas(s)) aim = this.aim.x;
    followScalar(this.aim, aim, dt, AIM_K, AIM_ACC, grounded ? AIM_RATE : AIM_RATE_AIR, true);
    // (looking round with a gamepad's other stick)
    const f = round ? { x: Math.sin(this.aim.x + round), z: Math.cos(this.aim.x + round) } : this.dir;
    // where it wants to be
    const dist = mode < 2 ? chaseDistance([4.6, 9][mode], hv) : [4.6, 9, 3.2, 0][mode], hgt = [2.1, 4.2, 0.55, 1.55][mode];
    const want = mode === 3
      ? { x: s.pos.x + f.x * 0.2, y: s.pos.y + hgt, z: s.pos.z + f.z * 0.2 }
      : mode === 2
        ? { x: s.pos.x - f.x * dist + f.z * 2.2, y: s.pos.y + hgt, z: s.pos.z - f.z * dist - f.x * 2.2 }
        : { x: s.pos.x - f.x * dist, y: s.pos.y + hgt, z: s.pos.z - f.z * dist };
    if (mode !== 3) {
      // its spot is up against or inside something tall (riding along a wall, past a building): step
      // it sideways to open ground first, and only go up over the top when there's nowhere beside
      const tall = (x, z) => Math.max(world.height(x, z), world.height(x + CAM_R, z), world.height(x - CAM_R, z), world.height(x, z + CAM_R), world.height(x, z - CAM_R)) > s.pos.y + 0.5;
      if (tall(want.x, want.z)) {
        for (const o of [0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) {
          const x = want.x + f.z * o, z = want.z - f.x * o;
          if (!tall(x, z)) { want.x = x; want.z = z; break; }
        }
      }
      const hc = world.height(want.x, want.z);
      want.y = Math.max(want.y, hc + (hc > s.pos.y + 0.5 ? 2.2 : 0.4));
      // a clear line of sight: a wall, ledge or building between you and the camera pulls it in
      // front of that (and a touch higher) instead of looking through it
      const ex = s.pos.x, ey = s.pos.y + 1.0, ez = s.pos.z;
      for (let i = 1; i <= 8; i++) {
        const t = i / 8, x = ex + (want.x - ex) * t, z = ez + (want.z - ez) * t, y = ey + (want.y - ey) * t;
        if (world.height(x, z) > y - 0.15) {
          const k = Math.max(0.15, t - 0.14);
          want.x = ex + (want.x - ex) * k; want.z = ez + (want.z - ez) * k;
          want.y = Math.max(ey + (want.y - ey) * k, world.height(want.x, want.z) + 0.4) + 0.5;
          break;
        }
      }
    }
    // pool cam: on a vert air or lip trick the camera holds its spot down in the bowl and looks up at
    // you, instead of chasing you up the wall; the switch in and out is eased, not cut
    followScalar(this.vertW, vert && mode !== 3 ? 1 : 0, dt, 6, 30, 4);
    const vw = clamp(this.vertW.x, 0, 1);
    const first = !this.off;
    const rel = { x: want.x - s.pos.x, y: 0, z: want.z - s.pos.z };
    if (first) {
      this.off = vec(rel); this.y = { x: want.y, v: 0 };
      this.look = vec({ x: 0, y: 0.9, z: 0 }); this.fov = fov;
    }
    // the place round the rider follows in the rider's frame: no lag at speed, smooth when it changes
    const rk = mode === 3 ? 6 : 1;
    if (vw > 0 && this.hold) {
      // held in the bowl: aim to stay where it is in the world while the rider moves
      rel.x += (this.hold.x - s.pos.x - rel.x) * vw; rel.z += (this.hold.z - s.pos.z - rel.z) * vw;
      want.y += (Math.min(this.hold.y, s.pos.y + 0.6) - want.y) * vw;
    }
    followVec(this.off, rel, dt, OFF_K * rk, OFF_ACC * rk * rk, OFF_V * rk);
    let px = s.pos.x + this.off.x, pz = s.pos.z + this.off.z;
    // never drive into a wall: slide along it (keep whichever axis is clear) instead of popping up
    if (mode !== 3 && this.prev && world.height(px, pz) > this.y.x - 0.25) {
      const pv = this.prev;
      if (world.height(px, pv.z) <= this.y.x - 0.25) pz = pv.z;
      else if (world.height(pv.x, pz) <= this.y.x - 0.25) px = pv.x;
      else { px = pv.x; pz = pv.z; }
      this.off.vx *= 0.5; this.off.vz *= 0.5;
      this.off.x = px - s.pos.x; this.off.z = pz - s.pos.z;
    }
    // the floor ahead: sample between the camera and the rider, so a ledge it's about to pass over
    // lifts it in advance instead of popping it up the frame it gets there
    let floor = Math.max(world.height(px, pz), ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => world.height(px + a * CAM_R, pz + b * CAM_R) - 0.1));
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      floor = Math.max(floor, world.height(px + (s.pos.x - px) * t * 0.6, pz + (s.pos.z - pz) * t * 0.6) - 0.25 * t);
    }
    if (mode !== 3) want.y = Math.max(want.y, floor + 0.35);
    // under a bridge (world.ceiling: the deck's underside, bridges.js) it stays below the deck, or it
    // would rise through it and show the road on top instead of you
    if (mode !== 3 && world.ceiling) {
      const c = Math.min(world.ceiling(px, pz, s.pos.y), world.ceiling(s.pos.x, s.pos.z, s.pos.y));
      if (c < Infinity && s.pos.y < c) want.y = Math.min(want.y, Math.max(s.pos.y + 0.9, c - CEIL_GAP));
    }
    const yk = mode === 3 ? 30 : Y_K * (vw > 0.5 ? 0.5 : 1);
    followScalar(this.y, want.y, dt, yk, mode === 3 ? 400 : Y_ACC, mode === 3 ? 40 : Y_V);
    this.prev = { x: px, z: pz };
    if (!vert) this.hold = { x: px, y: this.y.x, z: pz };
    else if (!this.hold) this.hold = { x: px, y: this.y.x, z: pz };
    // landing thump: a spring offset on top, pushed in over THUMP_SPREAD seconds
    let th = 0;
    if (mode !== 3) {
      const push = this.pend * Math.min(1, dt / THUMP_SPREAD);
      this.pend -= push; this.thump.v -= push;
      th = thumpStep(this.thump, dt);
    }
    let py = this.y.x + th;
    if (mode !== 3) py = Math.max(py, world.height(px, pz) + 0.2);   // last guard: never inside a surface
    // what it looks at (rider-relative, eased): just ahead of you; up at you in the pool; far ahead in first person
    const lookRel = mode === 3
      ? { x: f.x * 6, y: 1.1, z: f.z * 6 }
      : { x: f.x * 1.5 * (1 - vw), y: 0.9 - 0.1 * vw, z: f.z * 1.5 * (1 - vw) };
    // down on the ground the rider lies to one side of where the board was: that is where to look
    if (!(s.bail > 0)) this.fell = 0; else { if (!this.fell) this.fell = Math.sin(s.yaw) * s.vel.x + Math.cos(s.yaw) * s.vel.z < -0.2 ? -1 : 1; if (mode !== 3) Object.assign(lookRel, { x: Math.sin(s.yaw) * this.fell * LAID.out, y: LAID.y, z: Math.cos(s.yaw) * this.fell * LAID.out }); }
    if (first) Object.assign(this.look, { x: lookRel.x, y: lookRel.y, z: lookRel.z });
    followVec(this.look, lookRel, dt, LOOK_K * rk, LOOK_ACC * rk * rk, LOOK_V * rk);
    // the rider point it frames: follows you with your own velocity fed forward, so it never lags a
    // steady ride but can't stop dead the frame you land, hit a wall or slam (that's a jerk on screen)
    if (first || !this.at) this.at = { ...vec(s.pos), vx: s.vel.x, vy: s.vel.y, vz: s.vel.z };
    else if (Math.hypot(s.pos.x - this.at.x, s.pos.y - this.at.y, s.pos.z - this.at.z) > 4) Object.assign(this.at, vec(s.pos));
    else followVec(this.at, s.pos, dt, AT_K, AT_ACC, 60, s.vel);
    // a little speed kick in the field of view
    const fv = fov + Math.min(12, hv * 0.45);
    this.fov += (fv - this.fov) * Math.min(1, dt * 3);
    return {
      pos: { x: px, y: py, z: pz },
      look: { x: this.at.x + this.look.x, y: this.at.y + this.look.y, z: this.at.z + this.look.z },
      fov: this.fov,
      heading: touch || hv < 2.5 ? Math.max(0, 1 - hv / 6) : 0,
      rider: mode !== 3,
    };
  }
}
