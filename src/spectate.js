// Watch a friend (Dec 20 2026): in a session, any rider's line can be watched through the same
// smooth chase camera you ride with (camera.js), pointed at their interpolated ghost instead of you.
// Cycle through the riders with the bar's arrows; start riding and it hands the camera back to you
// at once. Pure: main.js feeds it the session's ghosts and your input, and applies the camera.
import { ChaseCam } from './camera.js';

// a ghost's state, shaped like the skater state ChaseCam reads
export function riderOf(st) {
  return {
    pos: st.pos, vel: st.vel || { x: 0, y: 0, z: 0 }, yaw: st.yaw || 0,
    grounded: !!st.grounded, grind: st.grind || null, lip: st.lip || null, bail: st.bail || 0,
    switchStance: !!st.switchStance, wallride: null, air: st.grounded || st.grind ? null : { vert: false },
  };
}

// what they're doing right now, for the bar ("Watching Sam · 50-50")
export function doingOf(st) {
  if (!st) return '';
  if (st.bail) return 'Slam';
  if (st.grind && st.grind.name) return st.grind.name;
  if (st.manual && st.manual.name) return st.manual.name;
  if (st.lip && st.lip.name) return st.lip.name;
  if (st.grab && st.grab.name) return st.grab.name;
  if (!st.grounded) return 'Air';
  const v = st.vel ? Math.hypot(st.vel.x, st.vel.z) : 0;
  return v > 0.5 ? `${Math.round(v * 3.6)} km/h` : '';
}

// any riding input takes the camera back
export function wantsRide(inp) {
  return !!(inp && (inp.push || inp.brake || inp.ollie || inp.slide || inp.grab || inp.special || inp.press || Math.abs(inp.steer || 0) > 0.05 || (inp.dir && inp.dir !== 'n')));
}

export const GONE_WAIT = 1.5;   // s of real time a vanished rider is waited for (a dropped packet or two)
export class Spectator {
  // clock: wall time in ms. The wait for a rider who vanished is real time: game steps are capped
  // (0.05 s), so on a slow phone 1.5 s of game time was several seconds of a frozen camera
  constructor(clock = () => performance.now()) { this.id = null; this.cam = new ChaseCam(); this.missing = 0; this.missAt = null; this.clock = clock; }
  get on() { return this.id !== null; }
  start(id, ghosts) {
    const g = ghosts.find((x) => x.id === id);
    if (!g) return false;
    this.id = id; this.missing = 0; this.missAt = null;
    this.cam.reset(g.s.yaw || 0);
    return true;
  }
  stop() { this.id = null; }
  // the next (+1) or previous (-1) rider, by name, wrapping round
  cycle(ghosts, dir = 1) {
    if (!ghosts.length) return null;
    const list = [...ghosts].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')) || String(a.id).localeCompare(String(b.id)));
    const i = list.findIndex((x) => x.id === this.id);
    const n = list[((i < 0 ? (dir > 0 ? -1 : 0) : i) + dir + list.length) % list.length];
    this.start(n.id, ghosts);
    return n.id;
  }
  // one frame: the camera on the watched rider, or null once they've been gone a moment (left the
  // session) so main.js hands the camera back. inp: this frame's input (riding = stop watching).
  update(dt, ghosts, world, inp, opts = {}) {
    if (!this.on) return null;
    if (wantsRide(inp)) { this.stop(); return { stopped: 'ride' }; }
    const g = ghosts.find((x) => x.id === this.id);
    if (!g) {
      const now = this.clock();
      if (this.missAt == null) this.missAt = now;
      this.missing = (now - this.missAt) / 1000;
      if (this.missing > GONE_WAIT) { this.stop(); return { stopped: 'gone' }; }
      return { hold: true };
    }
    this.missing = 0; this.missAt = null;
    const s = riderOf(g.s);
    const c = this.cam.update(dt, s, world, { mode: 0, fov: opts.fov || 70, touch: !!opts.touch });
    return { cam: c, ghost: g, doing: doingOf(g.s), name: g.name || 'Skater' };
  }
}

// ---- tap a rider ----
// On a phone the crew panel is three taps away; tapping a friend's skater on the screen is one.
// TAP_R is a fingertip (48 css px, the size Android and iOS ask touch targets to be), measured from
// the rider's chest on screen. The nearest rider inside it wins; riders behind the camera never do.
export const TAP_R = 48;
export function pickRider(spots, screenOf, x, y, r = TAP_R) {
  let best = null, bd = r;
  for (const sp of spots || []) {
    for (const p of [sp.pos, sp.tag]) {             // their body or their name tag
      const q = p && screenOf(p);
      if (!q || !q.on) continue;
      const d = Math.hypot(q.x - x, q.y - y);
      if (d <= bd) { bd = d; best = sp.id; }
    }
  }
  return best;
}
// a tap, not a drag or a long press: quick (<= 350 ms) and still (<= 12 px)
export function isTap(down, up, maxMs = 350, maxPx = 12) {
  return !!down && !!up && up.t - down.t >= 0 && up.t - down.t <= maxMs && Math.hypot(up.x - down.x, up.y - down.y) <= maxPx;
}
// where the little rider card goes: above the rider, centred, kept on screen (margin m), and
// flipped below them when there's no room above
export function popAt(q, w, h, vw, vh, m = 8) {
  let x = q.x - w / 2, y = q.y - h - 14;
  if (y < m) y = q.y + 24;
  x = Math.max(m, Math.min(vw - m - w, x));
  y = Math.max(m, Math.min(vh - m - h, y));
  return { x, y };
}

// ---- friends off screen ----
// In a real-map park your friend is often round a corner or behind you. A small marker on the edge of
// the open part of the screen (box: clear of the HUD cards and the thumb controls) points the way,
// with their name and how far. n = the rider's NDC from the camera (x, y in -1..1 on screen, z > 1
// behind the camera), vw/vh the viewport. Returns null while they're on screen (their tag shows).
export function edgeSpot(n, vw, vh, box) {
  if (!n || !Number.isFinite(n.x) || !Number.isFinite(n.y)) return null;
  const behind = n.z > 1;
  if (!behind && Math.abs(n.x) <= 1 && Math.abs(n.y) <= 1) return null;
  const cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
  // someone behind you: on the bottom edge ("turn round"), to the side they're on (behind the camera
  // the projection comes out mirrored, so -x is their real side), the arrow leaning that way
  if (behind) {
    const sx = Math.max(-1, Math.min(1, -n.x));
    return { x: cx + sx * (box.r - box.l) / 2, y: box.b, angle: Math.atan2(1, sx), behind };
  }
  const x = n.x, y = n.y;
  // the way to them, in screen pixels from the box's centre
  const dx = x * vw / 2 + vw / 2 - cx, dy = -y * vh / 2 + vh / 2 - cy;
  const hw = Math.max(1, (box.r - box.l) / 2), hh = Math.max(1, (box.b - box.t) / 2);
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax < 1e-6 && ay < 1e-6) return { x: cx, y: box.b, angle: Math.PI / 2, behind };
  const t = Math.min(ax > 1e-6 ? hw / ax : Infinity, ay > 1e-6 ? hh / ay : Infinity);
  return { x: cx + dx * t, y: cy + dy * t, angle: Math.atan2(dy, dx), behind };
}
// "12 m", "140 m", "1.2 km"
export function farText(m) {
  if (!(m >= 0)) return '';
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}
