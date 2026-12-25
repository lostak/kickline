// What one skater sends to the others: small, and enough to pose the rider.
// Encoded as a flat array so it serialises to ~70 bytes of JSON. New fields only ever go on the
// END, so a rider on an older build (Pages caches for a while) still decodes the front part.
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const G = 12.5;                      // physics.js gravity (kept here so the net layer stays pure)

export function encodeState(s, t) {
  const an = s.flip ? s.flip.spec.anim : null, arc = (an && an.arc) || {};
  // v3: the arc (out-and-back turns) rides at the end of the flip array, where old builds ignore it
  const f = s.flip ? [r2(an.roll || 0), r2(an.yaw || 0), r2(an.pitch || 0), r3(Math.min(1, s.flip.t / s.flip.dur)), r2(arc.roll || 0), r2(arc.pitch || 0), String(s.flip.spec.name || '').slice(0, 24)] : 0;
  return [
    Math.round(t), r2(s.pos.x), r3(s.pos.y), r2(s.pos.z), r2(s.vel.x), r2(s.vel.y), r2(s.vel.z), r3(s.yaw),
    (s.grounded ? 1 : 0) | (s.bail > 0 ? 2 : 0) | (s.switchStance ? 4 : 0) | (s.grab || s.lip ? 8 : 0) | (s.walk ? 16 : 0) | (s.air && s.air.hippie && !s.grounded ? 32 : 0) | (s.tow ? 64 : 0) | (s.tuck ? 128 : 0) | (s.coffin ? 256 : 0),
    r2(s.crouch || 0), r2(s.pushPhase || 0), f,
    s.grind ? [s.grind.name, s.grind.kind === 'slide' ? 1 : 0, r2(s.grind.bal || 0)] : 0,
    s.manual ? [s.manual.name, r2(s.manual.bal || 0)] : 0,
    s.powerslide ? [s.powerslide.side, s.powerslide.save ? 1 : 0, r2(s.powerslide.time), s.powerslide.auto || 0, s.powerslide.hand || 0] : 0,
    // v2: which grab (the pose differs per grab), a lip trick, how long the flip lasts, gravity
    s.grab && s.grab.name ? String(s.grab.name).slice(0, 24) : 0,
    s.lip && s.lip.name ? String(s.lip.name).slice(0, 24) : 0,
    s.flip ? r3(s.flip.dur || 0.5) : 0,
    s.grav && s.grav !== 1 ? r2(s.grav) : 0,
  ];
}

const str = (v) => (typeof v === 'string' ? v.slice(0, 24) : null);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

// Back to a skater-shaped object the renderer can pose.
export function decodeState(a) {
  const [t, x, y, z, vx, vy, vz, yaw, fl, crouch, push, f, gr, man, ps, grab, lip, fdur, grav] = a;
  const lipName = str(lip);
  const dur = num(fdur) > 0 ? fdur : 0.5;
  return {
    t: num(t), pos: { x: num(x), y: num(y), z: num(z) }, vel: { x: num(vx), y: num(vy), z: num(vz) }, yaw: num(yaw),
    grounded: !!(fl & 1), bail: fl & 2 ? 1 : 0, switchStance: !!(fl & 4), walk: fl & 16 ? {} : null, air: fl & 32 ? { hippie: true, t: 0.3 } : null, tow: fl & 64 ? { t: 1 } : null, tuck: !!(fl & 128), coffin: fl & 256 ? {} : null,
    grab: str(grab) ? { name: str(grab) } : fl & 8 && !lipName ? {} : null,
    lip: lipName ? { name: lipName } : null,
    crouch: num(crouch), pushPhase: num(push),
    // flip progress travels as a fraction; t/dur gives it back in the renderer's units
    flip: Array.isArray(f) ? { t: num(f[3]) * dur, dur, spec: { name: str(f[6]) || undefined, anim: { roll: num(f[0]), yaw: num(f[1]), pitch: num(f[2]), arc: { roll: num(f[4]), pitch: num(f[5]) } } } } : null,
    grind: Array.isArray(gr) ? { name: String(gr[0]), kind: gr[1] ? 'slide' : 'straight', bal: num(gr[2]) } : null,
    manual: Array.isArray(man) ? { name: String(man[0]), bal: num(man[1]) } : null,
    powerslide: Array.isArray(ps) ? { side: num(ps[0], 1), save: !!ps[1], time: num(ps[2]), auto: ps[3] || undefined, hand: ps[4] ? 1 : 0 } : null,
    grav: num(grav) > 0 ? grav : 1,
  };
}

// What changes the rider's pose in a way people notice at once (a trick starting, a landing, a
// bail). When it changes, the next update goes out straight away instead of waiting its turn.
export function poseKey(s) {
  return [s.grounded ? 1 : 0, s.bail > 0 ? 1 : 0, s.switchStance ? 1 : 0, s.flip ? s.flip.spec.name || 'f' : '',
    s.grind ? s.grind.name : '', s.manual ? s.manual.name : '', s.grab ? s.grab.name || 'g' : '', s.lip ? s.lip.name || 'l' : '',
    s.powerslide ? (s.powerslide.hand ? 'b' : 'p') : '', s.coffin ? 'c' : '', s.walk ? 'w' : '', s.tow ? 't' : ''].join('|');
}
// is this rider doing anything worth sending at full rate?
export function isActive(s) {
  return !s.grounded || s.bail > 0 || !!(s.flip || s.grind || s.manual || s.grab || s.lip || s.powerslide)
    || !!s.walk && (s.walk.air || Math.abs(s.walk.v || 0) > 0.1) || (s.pushPhase || 0) > 0 || Math.hypot(s.vel.x, s.vel.y, s.vel.z) > 0.15;
}

const lerp = (a, b, k) => a + (b - a) * k;
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const lerpAng = (a, b, k) => a + angDiff(a, b) * k;
// push stroke phase runs 0..1 and wraps to the next stroke; 0 means not pushing
function lerpPhase(a, b, k) {
  if (!(a > 0) || !(b > 0)) return k < 0.5 ? a : b;
  const bb = b < a ? b + 1 : b;
  const v = lerp(a, bb, k);
  return v >= 1 ? v - 1 : v;
}
// cubic Hermite between two snapshots, with their velocities as tangents (h = gap in seconds):
// curves through a carve or an air instead of cutting corners like a straight blend
function hermite(p0, v0, p1, v1, h, k) {
  const k2 = k * k, k3 = k2 * k;
  const h00 = 2 * k3 - 3 * k2 + 1, h10 = k3 - 2 * k2 + k, h01 = -2 * k3 + 3 * k2, h11 = k3 - k2;
  return h00 * p0 + h10 * h * v0 + h01 * p1 + h11 * h * v1;
}

// a flip's progress (0..1) at time t (ms, sender clock), from whichever snapshot knows about it
function flipAt(sn, t) {
  const f = sn.flip; if (!f) return null;
  const frac = f.t / f.dur + (t - sn.t) / 1000 / f.dur;
  if (frac >= 1) return null;
  return { ...f, t: Math.max(0, frac) * f.dur };
}

export const DELAY = 100;            // starting playout delay (ms), before the link is measured
export const MIN_DELAY = 45;
export const MAX_DELAY = 400;
export const COAST_MS = 300;         // how far past the newest update a rider keeps moving
export const TELEPORT = 6;           // metres between two updates that can't be skated: snap, don't slide
export const STALE_MS = 2500;        // nothing heard for this long: the rider is shown as lagging
export const SLEW = 0.08;
export const CORR_SPEED = 4;         // m/s: the fastest a correction is eased in            // the drawn clock runs at most 8% fast or slow while it re-syncs
const SNAP_CORR = 3;                 // a correction this big is a respawn, not a late packet

// One remote rider's timeline. Snapshots carry the SENDER's clock; arrivals use ours.
//   offset  ≈ our clock − their clock for the quickest packet seen (one-way delay + clock skew),
//           so nothing ever has to agree on the time
//   delay   how far behind that we draw them: one send interval plus room for the jitter we measured,
//           so there's nearly always a snapshot on each side to blend between
// Drawing at now − offset − delay keeps riders smooth through uneven Wi-Fi and phone networks.
export class Interp {
  constructor() {
    this.buf = []; this.offset = undefined; this.delay = DELAY; this.target = DELAY; this.lag = undefined;
    this.gap = 1000 / 12; this.jit = 0; this.lastArrive = -Infinity;
    this.corr = { x: 0, y: 0, z: 0 }; this.lastOut = null; this.lastRT = null; this.lastClock = null; this.newestSeen = -Infinity;
  }
  push(snap, arrival) {
    const b = this.buf, last = b[b.length - 1];
    if (last && snap.t <= last.t) return false;   // late or duplicate
    if (arrival === undefined) arrival = snap.t + (this.offset ?? 0);
    const o = arrival - snap.t;
    if (this.offset === undefined || Math.abs(o - this.offset) > 1500) { this.offset = o; this.jit = 0; this.lag = undefined; }
    else if (o < this.offset) this.offset = o;                    // a quicker path: take it
    else this.offset += (o - this.offset) * 0.02;                 // let it drift up slowly (clock skew, route change)
    const extra = Math.max(0, o - this.offset);                   // how late this one was
    this.jit += (extra - this.jit) * (extra > this.jit ? 0.25 : 0.05);   // rises fast, settles slowly
    if (last) { const g = snap.t - last.t; if (g < 250) this.gap += (g - this.gap) * 0.1; }   // idle keepalives don't count
    this.target = Math.max(MIN_DELAY, Math.min(MAX_DELAY, this.gap + 2.2 * this.jit + 10));
    this.lastArrive = arrival;
    b.push(snap);
    if (b.length > 40) b.shift();
    return true;
  }
  // render time (sender clock) for our clock `now`. `lag` (offset + delay) only ever slews, at most
  // SLEW of real time, so a quicker packet or a change in jitter never makes the rider skip.
  renderTime(now) {
    if (this.offset === undefined) return -Infinity;
    if (this.lag === undefined) this.lag = this.offset + this.delay;
    return now - this.lag;
  }

  // the raw pose at sender time t (no correction)
  raw(t) {
    const b = this.buf;
    if (!b.length) return null;
    if (t <= b[0].t) return b[0];
    for (let i = b.length - 1; i > 0; i--) {
      const a = b[i - 1], c = b[i];
      if (t >= a.t && t <= c.t) return this.blend(a, c, t);
    }
    // past the newest: coast on its velocity (and gravity, in the air) for a moment
    // (full speed for the first 0.1 s, a missed packet or two; then easing off, so a rider who
    // stopped or turned while we heard nothing doesn't overshoot far)
    const last = b[b.length - 1], dtc = Math.min(COAST_MS, t - last.t) / 1000;
    const te = dtc <= 0.1 ? dtc : 0.1 + (dtc - 0.1) - (dtc - 0.1) ** 2 / (2 * (COAST_MS / 1000 - 0.1));
    const fall = last.grounded || last.grind || last.manual ? 0 : 0.5 * G * (last.grav || 1) * dtc * dtc;
    return {
      ...last, pos: { x: last.pos.x + last.vel.x * te, y: last.pos.y + last.vel.y * dtc - fall, z: last.pos.z + last.vel.z * te },
      flip: flipAt(last, last.t + dtc * 1000), coasting: true,
    };
  }
  blend(a, c, t) {
    const span = c.t - a.t || 1, k = (t - a.t) / span, h = span / 1000;
    const d = Math.hypot(c.pos.x - a.pos.x, c.pos.y - a.pos.y, c.pos.z - a.pos.z);
    const sp = Math.max(Math.hypot(a.vel.x, a.vel.y, a.vel.z), Math.hypot(c.vel.x, c.vel.y, c.vel.z));
    if (d > TELEPORT && d > sp * h * 2.5) return k < 1 ? { ...a, pos: { ...a.pos } } : c;   // respawn / skate-to: no slide across the park
    const near = k < 0.5 ? a : c;
    const pos = {
      x: hermite(a.pos.x, a.vel.x, c.pos.x, c.vel.x, h, k),
      y: hermite(a.pos.y, a.vel.y, c.pos.y, c.vel.y, h, k),
      z: hermite(a.pos.z, a.vel.z, c.pos.z, c.vel.z, h, k),
    };
    // a landing mid-gap: never draw them under the ground they landed on
    if (c.grounded && !a.grounded) pos.y = Math.max(pos.y, Math.min(a.pos.y, c.pos.y));
    const out = {
      ...near, pos,
      vel: { x: lerp(a.vel.x, c.vel.x, k), y: lerp(a.vel.y, c.vel.y, k), z: lerp(a.vel.z, c.vel.z, k) },
      yaw: lerpAng(a.yaw, c.yaw, k),
      crouch: lerp(a.crouch || 0, c.crouch || 0, k),
      pushPhase: lerpPhase(a.pushPhase || 0, c.pushPhase || 0, k),
      // the flip turns at its own speed between updates (12 a second would make it tick)
      flip: c.flip ? flipAt(c, t) || (a.flip ? flipAt(a, t) : null) : a.flip ? flipAt(a, t) : null,
    };
    if (a.grind && c.grind && a.grind.name === c.grind.name) out.grind = { ...near.grind, bal: lerp(a.grind.bal, c.grind.bal, k) };
    if (a.manual && c.manual && a.manual.name === c.manual.name) out.manual = { ...near.manual, bal: lerp(a.manual.bal, c.manual.bal, k) };
    if (a.powerslide && c.powerslide) out.powerslide = { ...near.powerslide, time: lerp(a.powerslide.time, c.powerslide.time, k) };
    return out;
  }

  // the pose to draw at our clock `now`. A late packet that changes where we thought they were
  // is eased in over ~0.1 s instead of making them jump.
  at(now, ground) {
    if (!this.buf.length) return null;
    const dtw = this.lastClock === null ? 0 : Math.max(0, Math.min(0.25, (now - this.lastClock) / 1000));
    this.lastClock = now;
    // ease the playout delay toward the target, and the whole lag with it (at most SLEW faster or
    // slower than real time: riders speed up or slow down by a few percent, they never skip)
    const step = dtw * 1000 * SLEW;
    this.delay += Math.max(-step, Math.min(step, this.target - this.delay));
    if (this.lag !== undefined) this.lag += Math.max(-step, Math.min(step, this.offset + this.delay - this.lag));
    const t = this.renderTime(now);
    const newest = this.buf[this.buf.length - 1].t;
    if (this.lastOut && newest !== this.newestSeen && this.lastRT !== null) {
      // what the new data says they were doing at the moment we last drew them
      const again = this.raw(this.lastRT);
      const dx = this.lastOut.x - again.pos.x, dy = this.lastOut.y - again.pos.y, dz = this.lastOut.z - again.pos.z;
      if (Math.hypot(dx, dy, dz) > SNAP_CORR) this.corr = { x: 0, y: 0, z: 0 };
      else this.corr = { x: this.corr.x + dx, y: this.corr.y + dy, z: this.corr.z + dz };
    }
    this.newestSeen = newest;
    const s = this.raw(t);
    if (s.coasting && ground) { const g = ground(s.pos.x, s.pos.z, s.pos.y); if (Number.isFinite(g) && s.pos.y < g) s.pos = { ...s.pos, y: g }; }
    // small errors melt away in ~0.1 s; big ones are skated off at no more than CORR_SPEED
    const cm = Math.hypot(this.corr.x, this.corr.y, this.corr.z);
    if (cm < 0.002) this.corr = { x: 0, y: 0, z: 0 };
    else {
      const cut = Math.min(cm * (1 - Math.exp(-dtw / 0.1)), CORR_SPEED * dtw), k = (cm - cut) / cm;
      this.corr = { x: this.corr.x * k, y: this.corr.y * k, z: this.corr.z * k };
    }
    this.lastRT = t;
    this.lastOut = { x: s.pos.x, y: s.pos.y, z: s.pos.z };
    const pos = { x: s.pos.x + this.corr.x, y: s.pos.y + this.corr.y, z: s.pos.z + this.corr.z };
    return { ...s, pos };
  }
  // kept for older callers and tests: draw at `now` on the sender's own clock
  sample(now) { return this.raw(now - DELAY); }
  stale(now) { return now - this.lastArrive > STALE_MS; }
  get lastT() { return this.buf.length ? this.buf[this.buf.length - 1].t : -Infinity; }
}
