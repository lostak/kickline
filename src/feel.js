// Small input-feel helpers, kept pure so the numbers can be tested.

// Keyboard steering is on/off. Fed straight to the trucks it snaps the board into full lock in one
// frame and wobbles the camera, so on the ground we lean into it instead: full lock in STEER_RISE⁻¹
// seconds, back to centre (or across to the other side) twice as fast, so letting go never feels
// sluggish. In the air the keys go straight through, because spins need to be exact.
export const STEER_RISE = 9;    // per second: 0 → full lock in ~0.11 s
export const STEER_FALL = 18;   // per second: full lock → centre in ~0.056 s
export function rampSteer(cur, target, dt, { air = false, analog = false } = {}) {
  if (air || analog) return target;
  const growing = Math.abs(target) > Math.abs(cur) && (cur === 0 || Math.sign(target) === Math.sign(cur));
  const rate = growing ? STEER_RISE : STEER_FALL;
  const d = target - cur, stepMax = rate * dt;
  return Math.abs(d) <= stepMax ? target : cur + Math.sign(d) * stepMax;
}

// Camera thump: a landing (or a slam) kicks the chase camera down and a spring brings it back, so a
// big drop feels heavy and a small one barely registers. Under-damped a touch for one soft rebound.
export const THUMP_K = 110, THUMP_DAMP = 0.62, THUMP_MAX = 3.5;
export function thumpKick(cam, impact, bail = false) {
  // m/s of camera drop speed: nothing under 3 m/s of impact, then 0.3 per m/s, capped
  const v = Math.min(THUMP_MAX, Math.max(0, impact - 3) * 0.3 + (bail ? 1.2 : 0));
  cam.v -= v;
  return v;
}
export function thumpStep(cam, dt) {
  const h = Math.min(dt, 1 / 30), d = 2 * Math.sqrt(THUMP_K) * THUMP_DAMP;
  cam.v += (-cam.y * THUMP_K - cam.v * d) * h;
  cam.y += cam.v * h;
  if (Math.abs(cam.y) < 1e-4 && Math.abs(cam.v) < 1e-3) { cam.y = 0; cam.v = 0; }
  return cam.y;
}

// Speed sense: the chase camera drifts back as you go faster (up to 1.1 m extra at ~40 km/h).
export function chaseDistance(base, speed) {
  return base + Math.min(1.1, Math.max(0, speed - 3) * 0.13);
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---- fixed timestep with render interpolation ----
// Physics runs at a fixed 1/120 s. A screen refreshing at 144 Hz (or any rate that isn't a whole
// multiple of 120) gets 0, 1 or 2 physics steps per frame, so drawing the raw state judders. The clock
// says how many steps to run this frame and how far (alpha 0..1) the frame sits between the last two
// states; the renderer draws the blend, which moves the skater evenly at any refresh rate.
export class FixedClock {
  constructor(step = 1 / 120, maxFrame = 0.05) { this.step = step; this.maxFrame = maxFrame; this.acc = 0; }
  advance(dt) {
    this.acc += Math.min(this.maxFrame, Math.max(0, dt));
    const n = Math.floor(this.acc / this.step + 1e-9);
    this.acc -= n * this.step;
    if (this.acc < 0) this.acc = 0;
    return n;
  }
  get alpha() { return Math.min(1, this.acc / this.step); }
  reset() { this.acc = 0; }
}

// Trick presses (J/K/L/I, pad buttons, touch buttons) are queued and handed to physics steps one at
// a time. A frame that runs no physics step (fast screens) must keep its press for the next frame:
// taking it anyway dropped the trick.
export class PressQueue {
  constructor(max = 4) { this.q = []; this.max = max; }
  push(k) { this.q.push(k); if (this.q.length > this.max) this.q.splice(0, this.q.length - this.max); }
  // the press for one physics step (null when none is waiting)
  take() { return this.q.length ? this.q.shift() : null; }
  get size() { return this.q.length; }
  clear() { this.q.length = 0; }
}

// Where to draw the skater: between the previous step's state and the current one. A jump of more
// than `snap` metres (respawn, checkpoint, recover) is drawn at once, never slid across the park.
export function blendPose(prev, cur, alpha, snap = 3) {
  if (!prev) return { pos: { ...cur.pos }, yaw: cur.yaw };
  const dx = cur.pos.x - prev.pos.x, dy = cur.pos.y - prev.pos.y, dz = cur.pos.z - prev.pos.z;
  if (dx * dx + dy * dy + dz * dz > snap * snap) return { pos: { ...cur.pos }, yaw: cur.yaw };
  const a = Math.max(0, Math.min(1, alpha));
  return {
    pos: { x: prev.pos.x + dx * a, y: prev.pos.y + dy * a, z: prev.pos.z + dz * a },
    yaw: wrap(prev.yaw + wrap(cur.yaw - prev.yaw) * a),
  };
}

// Expansion joints: poured concrete is cut every JOINT metres (the 4 m lines drawn by the concrete
// shader in render.js, at whole multiples of 4 in world x and z). Rolling over one goes clack-clack:
// front wheels, then back wheels a wheelbase later. Counts the joint lines crossed between two points.
export const JOINT = 4, WHEELBASE = 0.54;
export function jointsCrossed(ax, az, bx, bz, size = JOINT) {
  return Math.abs(Math.floor(bx / size) - Math.floor(ax / size)) + Math.abs(Math.floor(bz / size) - Math.floor(az / size));
}

// ---- the drawn position never jumps ----
// Physics sometimes moves the rider outright: locking onto a rail, a lip trick, settling onto a ledge.
// Drawn as is, that's a snap sideways on screen. PoseSmoother keeps the drawn rider where it was and
// closes the gap at up to POS_V m/s, speeding up and slowing at ≤ POS_A: a quick slide, not a jump.
// Ordinary motion (the step expected from the velocity) passes straight through; a jump over CUT
// metres (restart, checkpoint) is a cut, not smoothed.
export const POS_SNAP = 0.04, POS_K = 18, POS_A = 60, POS_V = 5, POS_CUT = 4;
export class PoseSmoother {
  constructor() { this.reset(); }
  reset() { this.last = null; this.vel = null; this.o = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; }
  apply(pos, vel, dt) {
    const o = this.o;
    if (this.last && dt > 0) {
      const pv = this.vel, dx = pos.x - this.last.x, dy = pos.y - this.last.y, dz = pos.z - this.last.z;
      const ex = dx - dt * (pv.x + vel.x) / 2, ey = dy - dt * (pv.y + vel.y) / 2, ez = dz - dt * (pv.z + vel.z) / 2;
      const jump = Math.hypot(ex, ey, ez), dv = Math.hypot(vel.x - pv.x, vel.y - pv.y, vel.z - pv.z);
      if (Math.hypot(dx, dy, dz) > POS_CUT) { o.x = o.y = o.z = o.vx = o.vy = o.vz = 0; }
      else if (jump > POS_SNAP + 0.5 * dt * dv) { o.x -= ex; o.y -= ey; o.z -= ez; }
      // close the gap: velocity heads for min(POS_V, POS_K·gap, √(2·POS_A·gap)) back toward zero
      const d = Math.hypot(o.x, o.y, o.z);
      if (d > 1e-6 || o.vx || o.vy || o.vz) {
        const sp = d > 1e-9 ? Math.min(POS_V, POS_K * d, Math.sqrt(2 * POS_A * d)) / d : 0;
        let ax = -o.x * sp - o.vx, ay = -o.y * sp - o.vy, az = -o.z * sp - o.vz;
        const am = Math.hypot(ax, ay, az), lim = POS_A * dt;
        if (am > lim) { ax *= lim / am; ay *= lim / am; az *= lim / am; }
        o.vx += ax; o.vy += ay; o.vz += az;
        o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
        if (d < 1e-4 && Math.hypot(o.vx, o.vy, o.vz) < 1e-3) { o.x = o.y = o.z = o.vx = o.vy = o.vz = 0; }
      }
    }
    this.last = { x: pos.x, y: pos.y, z: pos.z }; this.vel = { x: vel.x, y: vel.y, z: vel.z };
    return { x: pos.x + o.x, y: pos.y + o.y, z: pos.z + o.z };
  }
}

