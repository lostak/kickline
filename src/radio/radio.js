// Kickline Radio: four stations of music that the game writes and plays itself (compose.js, mix.js), on the air by the clock,
// so a party that listens to the same station hears the same bar. It follows the ride: under water while you are in the
// air or in a menu, dull for a moment after a slam, and the tune comes forward as a line grows. tests/radio.accuracy.test.js,
// tests/browser/radio.smoke.mjs.
import { LAYERS } from './mix.js';
import { PIECE, Press } from './press.js';
import { RATE } from './dsp.js';
import { STATIONS, onAir, song, stationOf } from './compose.js';
export { STATIONS, stationOf };

export const FOLLOW = { open: 15000, air: 1500, menu: 900, slam: 420, high: 0.42, top: [0.5, 1], body: [0.85, 1], line: 6 };
/** What the ride makes of the music: { cut (Hz), beat, body, top (loudness) }. air: s off the ground; line: tricks in the combo; slam: lying there; away: a menu, the globe, a pause */
export function follow({ air = 0, line = 0, slam = false, away = false } = {}) {
  const F = FOLLOW, k = Math.min(1, line / F.line), cut = away ? F.menu : slam ? F.slam : air > F.high ? F.open * (F.air / F.open) ** Math.min(1, (air - F.high) / 0.5) : F.open; return { cut, beat: away ? 0.75 : 1, body: F.body[0] + (F.body[1] - F.body[0]) * k, top: F.top[0] + (F.top[1] - F.top[0]) * k };
}
const AHEAD = 5, START = 0.25;
export class Radio {
  constructor({ now = () => Date.now() / 1000, engine = null } = {}) { this.now = now; this.station = null; this.level = 0.6; this.engine = engine; this.tag = 0; this.queue = []; this.was = {}; }
  get on() { return !!this.station; }
  /** What is playing: { title, bpm, station, into, long } */
  playing() { return this.on ? onAir(this.station, this.now()) : null; }
  /** Where in the song you are, as you hear it, s; null while there is nothing to hear yet */
  heard() { return this.on && this.ctx && this.at !== null && this.zero ? this.from + this.ctx.currentTime - this.zero.ctx : null; }
  // its own thread; where there is none to be had, in small pieces between the pictures
  press() {
    if (this.engine) return this.engine; let w = null; try { w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { /* below */ }
    const slow = () => { let p = null; return { post: (q) => setTimeout(async () => { if (!p) { const { Mixer } = await import('./mix.js'); p = new Press((id, n) => new Mixer(song(id, n)), LAYERS); } const o = p.ask(q); if (o) this.got(o); }, 0) }; };
    this.engine = w ? { post: (q) => w.postMessage(q), stop: () => w.terminate() } : slow(); if (w) { w.onmessage = (e) => this.got(e.data); w.onerror = () => { w.terminate(); this.engine = slow(); this.again(); }; } return this.engine;
  }
  /** Turns to a station, or off (null). ctx, out: where the game's sounds go */
  tune(id, ctx, out) { const S = id && STATIONS.find((s) => s.id === id); if (!S) return this.off(); if (S.id === this.station && ctx === this.ctx) return; this.hush(); this.station = S.id; if (ctx) { this.wire(ctx, out); this.again(); } }
  wire(ctx, out) {
    if (this.ctx === ctx) return; this.ctx = ctx; this.gain = ctx.createGain(); this.gain.gain.value = this.level; this.cut = ctx.createBiquadFilter(); this.cut.type = 'lowpass'; this.cut.frequency.value = FOLLOW.open; this.cut.Q.value = 0.5; const C = ctx.createDynamicsCompressor(); C.threshold.value = -12; C.ratio.value = 4; C.attack.value = 0.004; C.release.value = 0.16;
    this.cut.connect(C); C.connect(this.gain); this.gain.connect(out); this.parts = LAYERS.map(() => { const g = ctx.createGain(); g.connect(this.cut); return g; }); this.was = {};
  }
  // from here on by the timetable
  again() { if (!this.on || !this.ctx) return; this.stopQueue(); this.tag++; this.piece = 0; this.asked = 0; this.at = null; this.late = 1.2; const a = onAir(this.station, this.now() + this.late); this.from = a.into; this.due = this.ctx.currentTime + this.late; this.send({ tune: { id: this.station, n: a.n, into: a.into } }); }
  send(o = {}) { this.asked++; this.press().post({ tag: this.tag, piece: this.asked, ...o }); }
  got({ tag, sides }) {
    if (tag !== this.tag || !this.ctx || !this.on) return; this.asked--; const c = this.ctx, rate = c.sampleRate; let at = this.at ?? Math.max(this.due, c.currentTime + START); if (at < c.currentTime + 0.02) at = c.currentTime + START;      // (the phone was asleep, or slow: on from now)
    at = Math.round(at * rate) / rate; if (this.at === null) this.zero = { ctx: at, wall: this.now() + at - c.currentTime }; const q = LAYERS.map((_, i) => { const b = c.createBuffer(2, sides[0].length, RATE); b.getChannelData(0).set(sides[i * 2]); b.getChannelData(1).set(sides[i * 2 + 1]); const s = c.createBufferSource(); s.buffer = b; s.connect(this.parts[i]); s.start(at, 0, PIECE.long); return s; }); this.queue.push({ q, end: at + PIECE.long }); this.at = at + PIECE.long; this.queue = this.queue.filter((v) => v.end > c.currentTime);
  }
  /** Once a picture */
  tick(ride) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime; if (this.at !== null && (this.at < t - 1 || Math.abs(this.now() - this.zero.wall - (t - this.zero.ctx)) > 2.5)) return this.again();      // (back from a pause: to where the song is now)
    if (this.asked < 2 && (this.at === null ? 0 : this.at - t) + this.asked * PIECE.long < AHEAD) this.send();
    const f = follow(ride), set = (k, p, v, c) => { if (Math.abs((this.was[k] ?? -1e9) - v) <= Math.abs(v) * 0.01) return; this.was[k] = v; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, c); }; set('cut', this.cut.frequency, f.cut, f.cut > (this.was.cut ?? 0) ? 0.06 : 0.14); LAYERS.forEach((l, i) => set(l, this.parts[i].gain, f[l], 0.35)); set('level', this.gain.gain, this.level, 0.08);
  }
  volume(v) { this.level = Math.max(0, Math.min(1, v)); }
  stopQueue() { for (const { q } of this.queue) for (const s of q) { try { s.stop(); } catch { /* not begun */ } s.disconnect(); } this.queue = []; }
  hush() { this.stopQueue(); this.tag++; this.at = null; this.asked = 0; }
  off() { this.hush(); this.station = null; if (this.engine && this.engine.stop) { this.engine.stop(); this.engine = null; } }
}
