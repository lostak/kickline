// Dynamic resolution: lower the render scale when frames run slow, raise it back when there is
// headroom. Pure (no DOM), so it can be tested. Feed it the real frame time each frame.
export class ResScaler {
  constructor({ min = 0.5, slowMs = 24, fastMs = 18.5, downAfter = 1, upAfter = 6 } = {}) {
    Object.assign(this, { min, slowMs, fastMs, downAfter, upAfter });
    this.scale = 1;      // multiplier on the quality's pixel ratio cap
    this.ema = 16.7;
    this.slowT = 0; this.fastT = 0;
    this.strikes = 0;    // times a raise was followed by a quick drop: stop raising after 2
    this.sinceUp = 99;
  }
  // returns the new scale when it changes, else null
  sample(ms) {
    if (!(ms > 0) || ms > 250) return null;      // tab switch or a stall: ignore
    const dt = ms / 1000;
    this.ema += (ms - this.ema) * 0.08;
    this.sinceUp += dt;
    this.slowT = this.ema > this.slowMs ? this.slowT + dt : 0;
    this.fastT = this.ema < this.fastMs ? this.fastT + dt : 0;
    if (this.slowT > this.downAfter && this.scale > this.min) {
      if (this.sinceUp < 3) this.strikes++;
      this.scale = Math.max(this.min, +(this.scale * 0.85).toFixed(3));
      this.slowT = 0; this.fastT = 0; this.ema = (this.ema + this.fastMs) / 2;
      return this.scale;
    }
    if (this.fastT > this.upAfter && this.scale < 1 && this.strikes < 2) {
      this.scale = Math.min(1, +(this.scale * 1.12).toFixed(3));
      this.fastT = 0; this.sinceUp = 0;
      return this.scale;
    }
    return null;
  }
  reset() { this.scale = 1; this.slowT = this.fastT = 0; this.strikes = 0; this.ema = 16.7; this.sinceUp = 99; }
}

// Battery: behind a menu the world holds still (only clouds drift, and other skaters if there are
// any), so the scene is drawn at IDLE_FPS instead of the screen's 60-165 Hz.
export const IDLE_FPS = 15;
export function shouldDraw(now, lastDraw, idle, fps = IDLE_FPS) {
  return !idle || now - lastDraw >= 1000 / fps - 1;          // 1 ms slack: 60 Hz gives exactly 15
}

// Battery: a frame-rate cap. Phones with 90-120 Hz screens otherwise draw every refresh, doubling the
// GPU's work (and heat) for motion the 120 Hz physics already blends smoothly at 60. Draws are paced
// on a schedule, not 'every Nth refresh', so 90 and 144 Hz screens get the cap too, not 45 or 72.
export const CAP_SLACK = 1.5;                                  // ms of vsync jitter tolerated
export class FrameCap {
  constructor() { this.due = -Infinity; }
  ok(now, fps) {
    if (!(fps > 0)) return true;
    const step = 1000 / fps;
    if (now < this.due - CAP_SLACK) return false;
    this.due = now - this.due > step ? now + step : this.due + step;   // fell behind (stall, tab switch): resync
    return true;
  }
}
// A drawn frame's interval in 60 fps terms, for the res scaler: at a 30 fps cap a GPU that keeps up
// shows 33 ms gaps, which mean 'on time', not 'slow'.
export const capOf = (ms, fps) => (fps > 0 && fps < 60 ? (ms * fps) / 60 : ms);

// Adaptive cap (default): full screen rate (120 Hz on a Pixel 10) while frames keep up; 60 only when
// they don't. A frame 'misses' when its gap is over 1.5 refreshes; over 10% misses in the last second
// caps at 60 (even 60 beats a judder between 60 and 120). After `hold` s it tries full rate again; a
// probe that misses at once doubles the hold (up to maxHold) so a slow phone doesn't keep juddering.
// Screens at 75 Hz or less are never capped. `force` (low battery, thermal pressure) caps at once.
export class AutoCap {
  constructor({ hold = 20, maxHold = 160, rate = 0.1 } = {}) {
    Object.assign(this, { baseHold: hold, hold, maxHold, rate });
    this.hist = []; this.win = []; this.capped = false; this.until = 0; this.probe = -1e9;
  }
  get refresh() { const a = this.hist.slice().sort((x, y) => x - y); return a.length ? a[Math.floor(a.length * 0.1)] : 16.7; }
  // A light frame (menu, loading screen, a skipped draw) shows the screen's real refresh interval;
  // a missed play frame doesn't, so misses never teach it a slower screen.
  light(gap) { if (gap > 3 && gap < 250) { this.hist.push(gap); if (this.hist.length > 120) this.hist.shift(); } }
  // gap: ms between two drawn play frames; force: cap regardless. Returns the fps cap (0 = none).
  sample(gap, now, force = false) {
    if (gap > 3 && gap < this.refresh * 1.5) this.light(gap);
    const r = this.refresh;
    if (r > 13.3 || this.hist.length < 30) return force && r <= 13.3 ? 60 : 0;
    if (force) return 60;
    if (this.capped) {
      if (now < this.until) return 60;
      this.capped = false; this.probe = now; this.win = [];
    }
    if (gap > 0 && gap < 250) this.win.push([now, gap > r * 1.5]);
    while (this.win.length && now - this.win[0][0] > 1000) this.win.shift();
    const miss = this.win.filter((w) => w[1]).length;
    if (this.win.length >= 30 && miss / this.win.length > this.rate) {
      this.hold = now - this.probe < 3000 ? Math.min(this.maxHold, this.hold * 2) : this.baseHold;
      this.capped = true; this.until = now + this.hold * 1000; this.win = [];
      return 60;
    }
    return 0;
  }
}
