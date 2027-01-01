// Instant replay: the last few seconds of riding, kept as small copies of what poses the rider,
// played back with a filmer's camera (Z, or the Replay tool on a phone). Airs with a trick in them
// drop to half speed like a skate video. Pure: no three.js, no DOM; main.js draws the frames.

export const REPLAY_KEEP = 16;       // seconds kept in the ring (a replay shows the last CLIP_MAX of them, the editor can go further back)
export const REPLAY_MAX = 1280;      // frames kept at most (16 s at 80 fps)
export const CLIP_MAX = 7;           // seconds a replay shows at most
export const CLIP_TAIL = 1.4;        // seconds kept after the last trick (the roll-away)
export const CLIP_MIN = 0.6;         // shorter than this: nothing worth replaying
export const CUT_JUMP = 4;           // m between two frames = a teleport (restart, return): the clip never spans it
export const SLOW = 0.5;             // playback rate through a trick air
export const SLOW_AIR = 0.45;        // a plain air this long (s) slows down too
export const STILL = 0.5;            // m/s: standing about, trimmed off the front of a clip

const prim = (o) => {
  const out = {};
  for (const k in o) { const v = o[k]; if (v === null || typeof v !== 'object') out[k] = v; }
  return out;
};

// One frame of the rider: only plain values, so later physics changes never reach the copy.
// The flip's spec is shared on purpose (a constant from tricks.js).
export function snapRide(s, t) {
  const f = {
    t, time: s.time || 0,
    pos: { x: s.pos.x, y: s.pos.y, z: s.pos.z }, vel: { x: s.vel.x, y: s.vel.y, z: s.vel.z }, yaw: s.yaw,
    grounded: !!s.grounded, bail: s.bail || 0, switchStance: !!s.switchStance, crouch: s.crouch || 0, pushPhase: s.pushPhase || 0, bone: !!s.bone, tuck: !!s.tuck, coffin: s.coffin ? {} : null,
    air: null, flip: null, grab: null, grind: null, manual: null, lip: null, wallride: null, wallplant: null, powerslide: null,
    walk: s.walk ? { v: s.walk.v || 0, air: !!s.walk.air, climb: s.walk.climb || 0 } : null,
  };
  if (s.air) f.air = { ...prim(s.air), nf: s.air.flips ? s.air.flips.length : 0, ng: s.air.grabs ? s.air.grabs.length : 0 };
  if (s.air && s.air.board) f.air.board = { ...s.air.board };
  if (s.flip) f.flip = { t: s.flip.t, dur: s.flip.dur, spec: s.flip.spec };
  if (s.grab) f.grab = prim(s.grab);
  if (s.grind) f.grind = { ...prim(s.grind), rail: { kind: s.grind.rail && s.grind.rail.kind } };
  if (s.manual) f.manual = prim(s.manual);
  if (s.lip) f.lip = prim(s.lip);
  if (s.tow) f.tow = prim(s.tow);
  if (s.wallride) f.wallride = { ...prim(s.wallride), w: s.wallride.w ? { x: s.wallride.w.x, y: s.wallride.w.y || 0, z: s.wallride.w.z } : { x: 0, y: 0, z: 1 } };
  if (s.wallplant) f.wallplant = { t: s.wallplant.t, w: { x: s.wallplant.w.x, y: 0, z: s.wallplant.w.z } };
  if (s.powerslide) f.powerslide = prim(s.powerslide);
  if (s.hill) f.hill = { wob: s.hill.wob };
  return f;
}

// anything a viewer would want to see again
export function isAction(f) {
  return !f.grounded || !!(f.grind || f.manual || f.lip || f.wallride || f.powerslide || f.flip || f.grab || f.tow) || f.bail > 0;
}
const speedOf = (f) => Math.hypot(f.vel.x, f.vel.z);
const gap = (a, b) => Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y, b.pos.z - a.pos.z);

export class ReplayBuffer {
  constructor(keep = REPLAY_KEEP, max = REPLAY_MAX) { this.keep = keep; this.max = max; this.f = []; }
  get length() { return this.f.length; }
  get duration() { return this.f.length > 1 ? this.f[this.f.length - 1].t - this.f[0].t : 0; }
  clear() { this.f.length = 0; }
  push(frame) {
    const f = this.f;
    if (f.length && frame.t <= f[f.length - 1].t) return;        // same frame twice / clock reset: skip
    f.push(frame);
    let drop = 0;
    while (drop < f.length - 1 && (f.length - drop > this.max || frame.t - f[drop].t > this.keep)) drop++;
    if (drop) f.splice(0, drop);
  }
  // The frames worth showing: the last stretch with a trick in it (never across a teleport), ending
  // a beat after the last trick, at most CLIP_MAX long, without standing about at the front.
  clip(maxSec = CLIP_MAX) {
    const f = this.f;
    if (f.length < 2) return null;
    const segs = [];
    let a = 0;
    for (let i = 1; i < f.length; i++) if (gap(f[i - 1], f[i]) > CUT_JUMP) { segs.push([a, i - 1]); a = i; }
    segs.push([a, f.length - 1]);
    let seg = segs[segs.length - 1], lastAct = -1;
    for (let k = segs.length - 1; k >= 0 && lastAct < 0; k--) {
      for (let i = segs[k][1]; i >= segs[k][0]; i--) if (isAction(f[i])) { lastAct = i; seg = segs[k]; break; }
    }
    let end = seg[1];
    if (lastAct >= 0) { while (end > lastAct && f[end].t - f[lastAct].t > CLIP_TAIL) end--; }
    let start = end;
    while (start > seg[0] && f[end].t - f[start - 1].t <= maxSec) start--;
    // skip standing about at the front (keep a short lead-in before rolling off)
    let roll = start;
    while (roll < end && !isAction(f[roll]) && speedOf(f[roll]) < STILL) roll++;
    const lead = f[roll].t - 0.3;
    while (roll > start && f[roll - 1].t >= lead) roll--;
    start = roll;
    if (f[end].t - f[start].t < CLIP_MIN) return null;
    return f.slice(start, end + 1);
  }
}
// Which frames play slow: every air with a flip, grab or spin in it, or any air longer than SLOW_AIR.
export function slowFlags(frames) {
  const out = new Array(frames.length).fill(false);
  let i = 0;
  while (i < frames.length) {
    const air = !frames[i].grounded && !frames[i].grind && !frames[i].wallride && !(frames[i].bail > 0);
    if (!air) { i++; continue; }
    let j = i, trick = false;
    while (j < frames.length && !frames[j].grounded && !frames[j].grind && !frames[j].wallride && !(frames[j].bail > 0)) {
      const fr = frames[j];
      if (fr.flip || fr.grab || fr.lip || (fr.air && (fr.air.nf || fr.air.ng || Math.abs(fr.air.spin || 0) > 2))) trick = true;
      j++;
    }
    const dur = frames[Math.min(j, frames.length - 1)].t - frames[i].t;
    if (trick || dur > SLOW_AIR) for (let k = i; k < j; k++) out[k] = true;
    i = j;
  }
  return out;
}

const lerp = (a, b, k) => a + (b - a) * k;
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// A frame between two recorded ones (k 0..1): positions, heading and the moving parts of a trick
// blend; everything else comes from the nearer frame.
export function blendFrames(a, b, k) {
  const n = k < 0.5 ? a : b;
  const out = { ...n, pos: { x: lerp(a.pos.x, b.pos.x, k), y: lerp(a.pos.y, b.pos.y, k), z: lerp(a.pos.z, b.pos.z, k) },
    vel: { x: lerp(a.vel.x, b.vel.x, k), y: lerp(a.vel.y, b.vel.y, k), z: lerp(a.vel.z, b.vel.z, k) },
    yaw: a.yaw + wrap(b.yaw - a.yaw) * k, time: lerp(a.time, b.time, k), crouch: lerp(a.crouch, b.crouch, k) };
  if (a.flip && b.flip && a.flip.spec === b.flip.spec && b.flip.t >= a.flip.t) out.flip = { ...n.flip, t: lerp(a.flip.t, b.flip.t, k) };
  if (a.air && b.air && b.air.t >= a.air.t) out.air = { ...n.air, t: lerp(a.air.t, b.air.t, k) };
  if (a.grind && b.grind && a.grind.name === b.grind.name) out.grind = { ...n.grind, bal: lerp(a.grind.bal || 0, b.grind.bal || 0, k) };
  if (a.manual && b.manual) out.manual = { ...n.manual, bal: lerp(a.manual.bal || 0, b.manual.bal || 0, k) };
  if (a.pushPhase > 0 && b.pushPhase >= a.pushPhase) out.pushPhase = lerp(a.pushPhase, b.pushPhase, k);
  return out;
}

// Plays a clip: advance(dt) moves the replay clock (half speed through trick airs, easing in and
// out of the slow motion) and returns the frame to draw plus the game time that passed in it.
export class Playback {
  constructor(frames) {
    this.f = frames; this.slow = slowFlags(frames);
    this.t = frames[0].t; this.end = frames[frames.length - 1].t; this.i = 0; this.rate = 1; this.done = false;
  }
  get progress() { return Math.min(1, (this.t - this.f[0].t) / Math.max(1e-6, this.end - this.f[0].t)); }
  advance(dt) {
    const want = this.slow[this.i] || (this.i + 1 < this.f.length && this.slow[this.i + 1]) ? SLOW : 1;
    this.rate += (want - this.rate) * Math.min(1, dt * 8);
    const step = dt * this.rate;
    this.t = Math.min(this.end, this.t + step);
    const f = this.f;
    while (this.i < f.length - 2 && f[this.i + 1].t <= this.t) this.i++;
    const a = f[this.i], b = f[Math.min(f.length - 1, this.i + 1)];
    const k = b.t > a.t ? Math.max(0, Math.min(1, (this.t - a.t) / (b.t - a.t))) : 1;
    if (this.t >= this.end) this.done = true;
    return { frame: a === b ? a : blendFrames(a, b, k), dt: step };
  }
}

// ---------------- camera ----------------
// The filmer stands planted a few metres off the line, ahead of you, and pans as you go by; once
// you're too far off (or something's in the way) they run to a new spot further along. Always the
// same side of the line, like a real filmer, so the direction of travel reads the same on screen.
export const FILM_AHEAD = 7, FILM_SIDE = 3.4, FILM_FAR = 13, FILM_EYE = 1.15;

export function clearView(world, from, to) {
  for (let i = 1; i < 10; i++) {
    const t = i / 10, x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t, y = from.y + (to.y - from.y) * t;
    if (world.height(x, z, false, y) > y - 0.12) return false;
  }
  return true;
}

// where the filmer stands next, for a rider at p heading along (dx, dz)
export function filmerSpot(world, p, dx, dz, side = 1) {
  const l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l;
  const chest = { x: p.x, y: p.y + 1, z: p.z };
  const tries = [[FILM_AHEAD, FILM_SIDE * side], [FILM_AHEAD * 0.7, FILM_SIDE * side], [FILM_AHEAD, -FILM_SIDE * side], [4, 2.2 * side], [2.5, -2 * side]];
  for (const [ahead, off] of tries) {
    const x = p.x + fx * ahead + fz * off, z = p.z + fz * ahead - fx * off;
    const gy = world.height(x, z, false, p.y);
    if (gy > p.y + 1.2) continue;                                   // inside a wall or up on a roof
    const c = { x, y: Math.max(gy + FILM_EYE, p.y + 0.4), z };
    if (clearView(world, c, chest)) return { ...c, side: off >= 0 ? side : -side };
  }
  // nowhere clear at eye level: step up above and behind the rider
  const x = p.x - fx * 3, z = p.z - fz * 3;
  return { x, y: Math.max(world.height(x, z, false, p.y), p.y) + 3.5, z, side };
}

export class FilmCam {
  constructor() { this.spot = null; this.look = null; this.side = 1; this.mode = 0; this.ang = 0; }
  reset() { this.spot = null; this.look = null; }
  // returns { pos, look, fov } for a rider frame f
  update(world, f, dt) {
    const p = f.pos, hv = Math.hypot(f.vel.x, f.vel.z);
    const dx = hv > 0.3 ? f.vel.x : Math.sin(f.yaw), dz = hv > 0.3 ? f.vel.z : Math.cos(f.yaw);
    const chest = { x: p.x, y: p.y + 0.9, z: p.z };
    if (!this.look) this.look = { ...chest };
    const k = Math.min(1, dt * 7);
    this.look.x += (chest.x - this.look.x) * k; this.look.y += (chest.y - this.look.y) * k; this.look.z += (chest.z - this.look.z) * k;
    if (this.mode === 1) {
      // orbit: a slow circle round the rider at 5 m
      this.ang += dt * 0.45;
      const x = p.x + Math.sin(this.ang) * 5, z = p.z + Math.cos(this.ang) * 5;
      const pos = { x, y: Math.max(world.height(x, z, false, p.y) + 0.6, p.y + 1.6), z };
      return { pos, look: this.look, fov: 62 };
    }
    const sp = this.spot;
    const far = sp && Math.hypot(sp.x - p.x, sp.z - p.z) > FILM_FAR;
    const behind = sp && (sp.x - p.x) * dx + (sp.z - p.z) * dz < 0 && Math.hypot(sp.x - p.x, sp.z - p.z) > 8;   // you've gone by and away
    if (!sp || far || behind || !clearView(world, sp, chest)) {
      this.spot = filmerSpot(world, p, dx, dz, this.side);
      this.side = this.spot.side;
    }
    const d = Math.hypot(this.spot.x - p.x, this.spot.y - p.y, this.spot.z - p.z);
    // a long lens when you're far off, wide when you're close (the classic fisheye feel up close)
    const fov = Math.max(34, Math.min(78, 2 * Math.atan(2.6 / Math.max(0.5, d)) * 180 / Math.PI));
    return { pos: { x: this.spot.x, y: this.spot.y, z: this.spot.z }, look: this.look, fov };
  }
}
