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

export class Spectator {
  constructor() { this.id = null; this.cam = new ChaseCam(); this.missing = 0; }
  get on() { return this.id !== null; }
  start(id, ghosts) {
    const g = ghosts.find((x) => x.id === id);
    if (!g) return false;
    this.id = id; this.missing = 0;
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
      this.missing += dt;
      if (this.missing > 1.5) { this.stop(); return { stopped: 'gone' }; }
      return { hold: true };
    }
    this.missing = 0;
    const s = riderOf(g.s);
    const c = this.cam.update(dt, s, world, { mode: 0, fov: opts.fov || 70, touch: !!opts.touch });
    return { cam: c, ghost: g, doing: doingOf(g.s), name: g.name || 'Skater' };
  }
}
