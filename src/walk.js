// Off the board: step off (E, or the touch WALK button), walk or run with the board under your arm,
// hop, climb out of a pool, get back on anywhere. Bradley, Dec 20 2026: "You should also be able to
// get off your board, sometimes it's hard to leave pools". Pure: main.js runs walkStep() instead of
// physics.step() while s.walk is set; render.js poses the walk; tests/walk.accuracy.test.js.
import { G, newAir } from './physics.js';

export const WALK_V = 1.9;      // m/s walking
export const RUN_V = 4.6;       // m/s running (F or Shift / SLIDE held)
export const BACK_V = 1.2;      // m/s stepping backward
export const WALK_ACC = 9;      // m/s² to speed up or stop
export const WALK_TURN = 3.0;   // rad/s turning on the spot or on the move
export const STEP_UP = 2.1;     // m: a wall up to here is climbed (hands on the coping, pull up, knee over)
export const CLIMB_V = 1.6;     // m/s you rise while climbing a ledge or scrambling up a steep wall
export const HOP_V = 3.6;       // m/s up off the ground for a hop (~0.5 m)
export const STRIDE = 1.1;      // m per full gait cycle (two steps), for the rider's 0.83 m legs
export const SLOPE_MIN = 0.35;  // speed kept on the steepest walls you can scramble up (share of normal)
export const CAVE_V = 2.8;      // m/s you roll away with, at least, when you jump onto the board in the air
const PROBE = 0.35;             // m ahead that the feet feel for what's coming

const fwd = (yaw) => ({ x: Math.sin(yaw), z: Math.cos(yaw) });

// Can you step off right now? Rolling on the ground (not grinding, slamming or mid-trick) yes; in the
// air, on a rail or a wall, no.
export function canStepOff(s) {
  return !!(s && s.grounded && !s.walk && !s.grind && !s.lip && !s.wallride && !(s.bail > 0) && !s.flip && !s.manual);
}

// (as somebody at your height, here and below: on a bridge or under it)
export function startWalk(world, s) { const was = world.eye; world.eye = s.pos.y; try { return startWalkOn(world, s); } finally { world.eye = was; } }
function startWalkOn(world, s) {
  if (!canStepOff(s)) return false;
  // you run it out: momentum carries into the first strides, capped at a run
  const f = fwd(s.yaw), d = s.switchStance ? -1 : 1;
  const along = (s.vel.x * f.x + s.vel.z * f.z) * d;
  if (s.switchStance) { s.yaw += Math.PI; s.switchStance = false; }
  s.walk = { v: Math.max(-BACK_V, Math.min(RUN_V, along)), vy: 0, air: false, climb: 0, dist: 0 };
  s.vel = { x: Math.sin(s.yaw) * s.walk.v, y: 0, z: Math.cos(s.yaw) * s.walk.v };
  s.powerslide = null; s.pushPhase = 0; s.charge = 0; s.crouch = 0; s.grab = null; s.air = null;
  s.pos.y = world.height(s.pos.x, s.pos.z);
  return true;
}

// Back on the board where you stand, rolling off at walking pace in the way you face.
export function endWalk(world, s) { const was = world.eye; world.eye = s.pos.y; try { return endWalkOn(world, s); } finally { world.eye = was; } }
function endWalkOn(world, s) {
  if (!s.walk) return false;
  if (s.walk.air) return caveman(s);
  const v = Math.max(0, s.walk.v);
  s.walk = null;
  s.grounded = true; s.air = null; s.bail = 0;
  s.pos.y = world.height(s.pos.x, s.pos.z);
  s.vel = { x: Math.sin(s.yaw) * v, y: 0, z: Math.cos(s.yaw) * v };
  return true;
}

// Caveman: in the air on foot, the board goes under you and you land on it. It is an air like any other from
// there: flip it, grab it, come down on a rail. Off something high enough it is an acid drop (tricks.js).
export function caveman(s) {
  const w = s.walk; if (!w || !w.air) return false;
  const v = Math.max(CAVE_V, w.v * 1.1), f = fwd(s.yaw);
  s.walk = null; s.grounded = false; s.bail = 0; s.switchStance = false; s.railCooldown = 0; s.lastRail = -1; s.flipBuf = null; s.charge = 0;
  s.vel = { x: f.x * v, y: w.vy, z: f.z * v };
  s.air = { ...newAir(s, true, false), cave: true, startY: w.y0 === undefined ? s.pos.y : w.y0 };
  return true;
}

// One physics step on foot. inp: the same input as riding (steer, push, brake, ollie, slide).
export function walkStep(world, s, inp, dt) { const was = world.eye; world.eye = s.pos.y; try { return walkStepOn(world, s, inp, dt); } finally { world.eye = was; } }
function walkStepOn(world, s, inp, dt) {
  const ev = [], w = s.walk;
  s.time += dt;
  const g = G * (s.grav || 1);
  s.yaw -= (inp.steer || 0) * WALK_TURN * dt;
  const want = inp.push ? (inp.slide ? RUN_V : WALK_V) : inp.brake ? -BACK_V : 0;
  const dv = want - w.v;
  w.v += Math.sign(dv) * Math.min(Math.abs(dv), WALK_ACC * dt);
  const f = fwd(s.yaw);
  if (w.air) {
    if (inp.ollie && !s.prevOllie) { caveman(s); s.prevOllie = true; ev.push({ type: 'caveman' }); return ev; }
    w.vy -= g * dt;
    s.pos.x += f.x * w.v * dt; s.pos.z += f.z * w.v * dt; s.pos.y += w.vy * dt;
    const h = world.height(s.pos.x, s.pos.z);
    if (s.pos.y <= h) { s.pos.y = h; w.air = false; w.vy = 0; ev.push({ type: 'walkLand' }); }
  } else {
    if (inp.ollie && !s.prevOllie) { w.air = true; w.vy = HOP_V; w.y0 = s.pos.y; ev.push({ type: 'hop' }); }
    // what's just ahead in the way you're moving
    const dir = Math.sign(w.v) || 1;
    const ax = s.pos.x + f.x * PROBE * dir, az = s.pos.z + f.z * PROBE * dir;
    const ahead = world.height(ax, az), rise = ahead - s.pos.y;
    if (rise > STEP_UP && w.v * dir > 0) {
      // a wall taller than you can climb: you stop against it
      w.v = 0; w.climb = 0;
      if (!w.blocked) ev.push({ type: 'walkBlocked' });
      w.blocked = true;
    } else w.blocked = false;
    // steep ground (bowl walls, banks): slower going up, the steepest you scramble up on hands and feet
    const n = world.normal(s.pos.x, s.pos.z);
    const uphill = rise > 0.02 && w.v * dir > 0;
    const k = uphill ? Math.max(SLOPE_MIN, Math.min(1, n.y * 1.25)) : 1;
    const step = w.v * k * dt;
    const nx = s.pos.x + f.x * step, nz = s.pos.z + f.z * step;
    const h = world.height(nx, nz);
    if (h > s.pos.y + 0.03) {
      // climbing: the body rises at most CLIMB_V; the feet move on only once you're up there
      const up = Math.min(h - s.pos.y, CLIMB_V * dt + Math.abs(step) * 1.2);
      s.pos.y += up;
      w.climb = h - s.pos.y > 0.25 ? 1 : 0;
      if (s.pos.y >= h - 1e-6 || h - s.pos.y < 0.25) { s.pos.x = nx; s.pos.z = nz; }
    } else if (h < s.pos.y - 0.45) {
      // walked off a drop: fall, keeping your stride
      w.y0 = s.pos.y; s.pos.x = nx; s.pos.z = nz; w.air = true; w.vy = 0; w.climb = 0;
    } else {
      s.pos.x = nx; s.pos.z = nz; s.pos.y = h; w.climb = 0;
    }
    w.dist += Math.abs(step);
  }
  // stay inside the world
  const lim = world.size - 1;
  if (world.round) { const r = Math.hypot(s.pos.x, s.pos.z); if (r > lim) { s.pos.x *= lim / r; s.pos.z *= lim / r; } }
  else { s.pos.x = Math.max(-lim, Math.min(lim, s.pos.x)); s.pos.z = Math.max(-lim, Math.min(lim, s.pos.z)); }
  if (!w.air && !w.climb) s.pos.y = world.height(s.pos.x, s.pos.z);
  s.vel = { x: f.x * w.v, y: w.air ? w.vy : 0, z: f.z * w.v };
  s.grounded = !w.air;
  s.prevOllie = inp.ollie;
  return ev;
}

// gait phase 0..1 from distance walked (the renderer keeps its own from speed, for other riders)
export const gaitPhase = (dist) => (dist / STRIDE) % 1;

// One foot's place in the walk cycle (render.js), relative to the hip, along the way you face.
// Stance: the foot is planted and moves back at exactly your speed (no skating feet: over a stance
// the foot travels stance * STRIDE while you cover the same distance). Swing: it lifts, the knee
// bends, and it comes forward to plant ahead. Running: shorter stance, higher swing.
// phase: gait cycle 0..1 (distance / STRIDE); i: 0 or 1 (half a cycle apart); runK 0 walk .. 1 run.
export function stanceOf(runK) { return 0.6 - 0.24 * runK; }
// running covers more ground per cycle (longer flight), so the cadence doesn't double
export function strideOf(runK = 0) { return STRIDE + 0.9 * runK; }
export function gaitFoot(phase, i, runK = 0) {
  const st = stanceOf(runK), amp = (st * strideOf(runK)) / 2;
  const ph = (((phase + i * 0.5) % 1) + 1) % 1;
  if (ph < st) {
    const u = ph / st;
    return { z: amp * (1 - 2 * u), lift: 0, planted: true, u };
  }
  const u = (ph - st) / (1 - st), e = u * u * (3 - 2 * u);
  return { z: -amp + 2 * amp * e, lift: Math.sin(Math.PI * u) * (0.11 + 0.1 * runK), planted: false, u };
}
// How far the foot tips (rad, + = toe down) through the cycle: the heel lands first and the sole rolls flat,
// the heel peels up at the end of the stance, and the toes come up again on the way forward. `heel`: how
// far that lifts the ankle, so the toes stay on the ground while the heel is off it.
const TOE_OFF = 0.55, HEEL_IN = -0.28, FORE = 0.13, ease = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export function footTip(foot) {
  const tip = foot.planted ? HEEL_IN * (1 - ease(foot.u / 0.25)) + TOE_OFF * ease((foot.u - 0.62) / 0.38) : TOE_OFF + (HEEL_IN - TOE_OFF) * ease(foot.u / 0.9);
  return { tip, heel: FORE * Math.sin(Math.max(0, tip)) };
}
// Hip height above the ground while walking (render.js): highest mid-stance, lowest at double support
// (both feet down, a step apart), so the planted leg is never stretched past its length and never
// squats. k: 0 standing .. 1 moving; running sits lower.
export const HIP_HIGH = 0.8, HIP_LOW = 0.748, HIP_STAND = 0.818;   // (standing about: legs all but straight)
export function walkHip(phase, runK = 0, k = 1) {
  const mid = (HIP_HIGH + HIP_LOW) / 2, a = (HIP_HIGH - HIP_LOW) / 2;
  return mid - a * k * Math.cos(4 * Math.PI * (phase - 0.05)) - 0.025 * runK + (1 - k) * (HIP_STAND - mid);
}
