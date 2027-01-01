// High fits itself to the device. The things High draws are ordered from the least to the most visible
// (rungs, best first); a device that can't hold 60 frames a second steps down that list until it can, and
// one with room to spare climbs back. So a weak laptop gives up a little sharpness nobody sees on its
// 4K screen long before it gives up the glow, and the glow long before the picture turns soft.
// Everything here is pure (no DOM), so it can be tested. Feed Fit each drawn frame's real length.
export const FIT = {
  STEP: 0.85,                  // each sharpness step draws this many times the pixels across (72% of the area)
  LATE: 1.5,                   // a frame is late when it takes this many beats (a beat: one frame at 60)
  DROP: 0.2, HOLD: 0.6,        // this share of late frames for this many seconds steps down
  EASY: 5, CALM: 0.03,         // s with hardly a late frame before a step up is tried
  TRIAL: 4, FAIL: 0.12,        // a step up is on trial this long, and ends at this share of late frames
  WAIT: [60, 300],             // s before a step that failed is tried again (then every 300)
  GRACE: 1.5,                  // s after a start or a pause that count for nothing (things are still loading)
  START: { desk: 3.7e6, touch: 1.2e6 },   // pixels a device we know nothing about starts with
  AGAIN: 35,                   // s until a device at a crawl is asked again whether less sharpness helps; twice as long after each no
  CRAWL: 250,                  // ms: frames longer than this, one after the other, are no longer hitches
  STALL: 1000,                 // ms: while pictures take longer than this the full one never comes back
  FLOOR: 330,                  // never fewer lines than this
  DAYS: 14,                    // how long the device remembers where it settled
};
// One beat in ms, from the screen's own refresh interval: 60 is the aim on faster screens too, and a 50 Hz
// screen can't show more than 50. Never slower than that: a device drawing 30 is slow, not a 30 Hz screen.
export const beatOf = (refresh) => Math.min(21, Math.max(16.7, refresh || 0));
// The list for a screen: css size w x h, dpr device pixels per css pixel, cap the quality's own limit. steady: only
// the pixels change (the Android app: some phones' drivers don't like being handed new kinds of picture as you skate).
export function rungs({ w = 1280, h = 720, dpr = 1, cap = 2, post = true, steady = false } = {}) {
  const top = Math.min(dpr, cap), min = Math.min(top, Math.max(0.4, FIT.FLOOR / Math.min(w, h))), out = [], few = steady ? 4 : 2;
  const put = (pr, msaa, bloom) => out.push({ pr: +pr.toFixed(3), msaa: post ? msaa : 0, bloom: post && bloom });
  let pr = top;
  for (; pr > 1.12; pr *= FIT.STEP) put(pr, 4, true);           // finer than the screen's own css pixels: hardly seen
  pr = Math.min(pr, 1);
  put(pr, 4, true);
  if (post && !steady) put(pr, 2, true);                                    // edges a touch less smooth
  for (pr *= FIT.STEP; pr > min * 1.02; pr *= FIT.STEP) put(pr, few, pr > 0.7);
  if (out[out.length - 1].pr > min + 0.01) put(min, few, min > 0.7);
  return out;
}
// what a rung costs next to another: mostly its pixels, and part of the frame doesn't go by pixels at all
export const costOf = (r) => 0.25 + r.pr * r.pr * (r.bloom ? 1 : 0.92) * (r.msaa === 4 ? 1.08 : 1);
export const sameRung = (a, b) => !!a && !!b && a.pr === b.pr && a.msaa === b.msaa && a.bloom === b.bloom;
// Where to begin: where this device settled last time (note), else as many pixels as a middling one can take.
export function startRung(list, { w = 1280, h = 720, touch = false, note = null, day = 0, q = 'high' } = {}) {
  if (note && note.q === q && day - note.day >= 0 && day - note.day < FIT.DAYS) {
    const i = list.findIndex((r) => sameRung(r, note.rung)); if (i >= 0) return i;
  }
  const px = touch ? FIT.START.touch : FIT.START.desk, i = list.findIndex((r) => w * h * r.pr * r.pr <= px || r.pr <= 1);
  return i < 0 ? list.length - 1 : i;
}
export class Fit {
  constructor(list = rungs(), at = 0) { this.set(list, at); }
  set(list, at = 0) { this.list = list; this.at = Math.max(0, Math.min(list.length - 1, at)); this.crawl = 0; this.bad = new Map(); this.t = 0; this.held = 0; this.futile = 0; this.from = null; this.rest(); }
  get rung() { return this.list[this.at]; }
  // a pause, a menu, a park still arriving: start counting afresh
  rest() { this.grace = FIT.GRACE; this.clear(); this.trial = 0; }
  clear() { this.late = 0; this.ema = 16.7; this.slowT = this.easyT = 0; }
  // ms: a drawn frame's length in 60 fps terms (capOf). Returns the new rung when it changes, else null.
  sample(ms, beat = 16.7) {
    if (!(ms > 0)) return null;
    // One frame over a second long is a tab switch, a shorter one a hitch. The next one as long right after it is a device that
    // needs that for every frame, and it needs help most: Android closes an app whose window waits too long for its drawing.
    this.crawl = ms > FIT.CRAWL ? this.crawl + 1 : 0; const crawl = this.crawl > 1;
    if (!crawl && ms > 1000) return null;
    const dt = Math.min(ms, crawl ? 1000 : FIT.CRAWL) / 1000;
    this.t += dt;
    if (this.grace > 0) { this.grace -= dt; return null; }
    const isLate = ms > beat * FIT.LATE, k = Math.min(0.25, 0.05 * Math.max(1, ms / beat));   // (by time: at 10 fps a frame says more)
    this.late += ((isLate ? 1 : 0) - this.late) * k;
    if (crawl) this.ema = this.ema < FIT.CRAWL ? ms : (this.ema + ms) / 2; else this.ema += (Math.min(ms, FIT.CRAWL) - this.ema) * k;      // (a dozen such frames is all there is to go by)
    this.held = Math.max(0, this.held - (crawl ? ms / 1000 : dt));      // (by the clock: at a frame every three seconds sixty counted ones are three minutes)
    if (this.trial > 0) {
      this.trial -= dt;
      if (this.late > FIT.FAIL) return this.back();
    }
    this.slowT = this.late > FIT.DROP ? this.slowT + dt : 0;
    this.easyT = this.late < FIT.CALM ? this.easyT + dt : 0;
    if (this.slowT > FIT.HOLD && !this.held) {
      if (this.at < this.list.length - 1) {
        if (this.from == null) { this.from = this.at; this.fromMs = this.ema; }
        // far too slow: go straight to about the right place instead of crawling there
        const want = costOf(this.rung) * Math.max(0.3, beat / this.ema) * 1.08;
        let to = this.at + 1; while (to < this.list.length - 1 && to < this.at + 4 && costOf(this.list[to]) > want) to++;
        return this.go(to);
      }
      // At the end of the list and no faster than at the top: it isn't the drawing. The screen is held at
      // 30 (a phone saving power) or the processor is the slow one; a poorer picture helps with neither.
      // Never while a picture takes over a second, though: nobody sees the blur at that pace, and Android closes an app whose
      // graphics keep it waiting too long (Jan 1 2027, the emulator: "stuck fence", back at four times the pixels).
      if (this.from != null && this.slowT > 2.5 && this.ema <= FIT.STALL) {
        const to = this.from; this.from = null;
        if (this.ema > this.fromMs * 0.92) {
          // (at a crawl the verdict may be about a town still being built, not about the drawing: asked again sooner, then ever later. Such
          // a device needs the help most: a frame that takes 5 s has its app closed by Android)
          this.held = crawl ? Math.min(240, FIT.AGAIN * 2 ** this.futile) : 60; this.futile++; return this.go(to);
        }
      }
    }
    if (this.easyT > 2) this.from = null;
    const up = this.at - 1;
    if (up >= 0 && this.easyT > FIT.EASY && !this.onTrial() && this.t >= (this.bad.get(up)?.until || 0)) { const r = this.go(up); this.trial = FIT.TRIAL; return r; }
    return null;
  }
  onTrial() { return this.trial > 0; }
  go(i) { this.at = i; this.clear(); this.trial = 0; return this.rung; }
  // the step up was too much: back, and leave it alone for a while
  back() {
    const b = this.bad.get(this.at) || { n: 0 };
    this.bad.set(this.at, { n: b.n + 1, until: this.t + FIT.WAIT[Math.min(b.n, FIT.WAIT.length - 1)] });
    return this.go(this.at + 1);
  }
}

// Battery: behind a menu the world holds still (only clouds drift, and other skaters if there are
// any), so the scene is drawn at IDLE_FPS instead of the screen's 60-165 Hz.
export const IDLE_FPS = 15;
// busy: how long the last picture kept the device from its next one, ms (class Busy). Where that is long, the world behind a menu takes a
// quarter of the time at most: the list you are reading scrolls, and Android doesn't close the app for a screen that waits seconds.
export const SHARE = 4, HEAVY = 60, STILLEST = 20000;
export function shouldDraw(now, lastDraw, idle, fps = IDLE_FPS, busy = 0) {
  return !idle || now - lastDraw >= (busy > HEAVY ? Math.min(STILLEST, busy * SHARE) : 1000 / fps - 1);          // 1 ms slack: 60 Hz gives exactly 15
}
/** The longest wait between two calls since the last picture: what drawing it cost, also where the graphics chip is a frame or two behind. */
export class Busy {
  constructor() { this.ms = 0; }
  tick(gap) { if (gap > this.ms) this.ms = gap; return this.ms; }
  drawn() { this.ms = 0; }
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
// A drawn frame's interval in 60 fps terms, for Fit: at a 30 fps cap a GPU that keeps up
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

// Battery saver (Settings, and one tap on the offline app's menu): for a flight or a long day out. The whole game runs
// at 30 frames a second, the sums as well as the drawing, and draws about half the pixels. Nothing else changes.
export const SAVER = { FPS: 30, SHARP: 0.75, LOW: 0.3 };
export const saverCap = (cap) => cap * SAVER.SHARP;
// Where it starts in its own, shorter list: less sharp than the picture was (pr), never sharper. A device that had
// already stepped down was handed the top of the new list at first, and a slow test phone's graphics hung on it.
export function saverStart(list, pr) { const i = list.findIndex((r) => r.pr <= pr * SAVER.SHARP + 0.001); return i < 0 ? list.length - 1 : i; }
// How long the battery lasts at the rate it has been going while you play. The full-screen app hides the phone's own
// clock and battery, so the menu says both. Phones tell whole percents, so it counts from one drop to a later one, and
// only time the game was on screen: tick(seconds) each frame, level(0..1, charging) whenever the phone says so.
export class Drain {
  constructor() { this.now = null; this.charging = false; this.reset(); }
  reset() { this.from = null; this.t = 0; }                    // (the saver switched, the phone put away: another rate from here)
  tick(s) { if (s > 0) this.t += Math.min(s, 1); }
  level(l, charging = false) {
    if (!(l >= 0 && l <= 1)) return;
    const was = this.now; this.now = l; this.charging = !!charging;
    if (charging || (was != null && l > was)) return this.reset();
    if (was != null && l < was && this.from == null) { this.from = l; this.t = 0; }
  }
  /** hours left, or null while nobody can know: two percent and five minutes of play say something */
  get hours() {
    if (this.charging || this.from == null) return null;
    const gone = this.from - this.now; if (gone < 0.0199 || this.t < 300) return null;
    return (this.now / gone) * (this.t / 3600);
  }
}
/** "1:05 PM · Battery 64% · about 3 h 10 min left" (pure: clock as the phone writes it) */
export function batteryLine(d, clock = '') {
  const out = clock ? [clock] : [], h = d ? d.hours : null;
  if (d && d.now != null) out.push(`Battery ${Math.round(d.now * 100)}%${d.charging ? ', charging' : ''}`);
  if (h != null && h < 24) { const m = Math.max(10, Math.round(h * 6) * 10), H = Math.floor(m / 60), M = m % 60; out.push(`about ${[H ? `${H} h` : '', M ? `${M} min` : ''].filter(Boolean).join(' ')} left`); }
  return out.join(' · ');
}
