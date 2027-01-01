// The instruments of the radio (radio.js), each a few sums a sample: no recordings, so nothing to download and nothing of
// anybody else's. Every one returns what one note or hit sounds like, as numbers from -1 to 1 at RATE a second. Pure:
// worker.js runs them off the game's thread. tests/radio.accuracy.test.js measures pitch, length and loudness.
export const RATE = 32000;
const TAU = Math.PI * 2, { sin, exp, tanh, min, max, abs, floor } = Math;
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const buf = (s) => new Float32Array(Math.ceil(s * RATE));
/** No click at either end: in over `a` s, out over the last `r` s */
function edges(o, a = 0.002, r = 0.02) { const n = o.length, A = max(1, a * RATE), R = max(1, min(n, r * RATE)); for (let i = 0; i < A && i < n; i++) o[i] *= i / A; for (let i = 0; i < R; i++) o[n - 1 - i] *= i / R; return o; }
/** As loud as it may be: its highest point at `top` */
function peak(o, top = 0.9) { let m = 0; for (const v of o) m = max(m, abs(v)); if (m > 0) { const k = top / m; for (let i = 0; i < o.length; i++) o[i] *= k; } return o; }
const noDC = (o) => { let x1 = 0, y1 = 0; for (let i = 0; i < o.length; i++) { const x = o[i]; y1 = x - x1 + 0.9965 * y1; x1 = x; o[i] = y1; } return o; };
// two poles, resonant, its corner free to move: Chamberlin's filter, twice a sample so that it holds still up high
class Svf { constructor() { this.l = this.b = this.h = 0; } run(x, f, q = 0.7) { const k = 2 * sin(Math.PI * min(0.23, f / (RATE * 2))); for (let i = 0; i < 2; i++) { this.l += k * this.b; this.h = x - this.l - this.b / q; this.b += k * this.h; } return this.l; } }
const one = (f) => 1 - exp((-TAU * f) / RATE);      // (one pole's step)
// a saw without the whistle of its corners
const blep = (p, d) => (p < d ? ((p /= d), p + p - p * p - 1) : p > 1 - d ? ((p = (p - 1) / d), p * p + p + p + 1) : 0);
const saw = (p, d) => 2 * p - 1 - blep(p, d), pulse = (p, d, w = 0.5) => { const q = p + 1 - w; return saw(p, d) - saw(q - floor(q), d); };

// ---- drums ----
export function kick({ from = 150, to = 48, fall = 0.035, decay = 0.28, click = 0.25, drive = 1.4, seed = 1 } = {}) { const o = buf(decay * 2.6), r = rng(seed); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / RATE; p += (to + (from - to) * exp(-t / fall)) / RATE; o[i] = tanh(drive * (sin(TAU * p) * exp(-t / decay) + click * (r() * 2 - 1) * exp(-t / 0.0025))); } return peak(edges(o, 0.0006, 0.03)); }
export function snare({ tone = 190, body = 0.6, ring = 0.09, rattle = 0.13, low = 900, drive = 1.5, seed = 2 } = {}) { const o = buf(max(ring, rattle) * 3.4), r = rng(seed), f = new Svf(); let p = 0, q = 0; for (let i = 0; i < o.length; i++) { const t = i / RATE, bend = 1 + 0.5 * exp(-t / 0.012); p += (tone * bend) / RATE; q += (tone * 1.74 * bend) / RATE; const n = r() * 2 - 1; f.run(n, low, 0.8); o[i] = tanh(drive * (body * (sin(TAU * p) * 0.7 + sin(TAU * q) * 0.4) * exp(-t / ring) + 0.75 * f.h * (0.35 * exp(-t / 0.012) + 0.65 * exp(-t / rattle)))); } return peak(edges(o, 0.0006, 0.03)); }
const METAL = [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523];
/** A hat (short), a ride or a crash (long): six bars of metal and noise, all of it high */
export function metal({ decay = 0.04, base = 320, low = 7000, noise = 0.6, ping = 0, seed = 3 } = {}) { const o = buf(min(2.6, decay * 5.5)), r = rng(seed), f = new Svf(), g = new Svf(), ph = METAL.map(() => r()); for (let i = 0; i < o.length; i++) { const t = i / RATE; let m = 0; for (let k = 0; k < 6; k++) { ph[k] += (base * METAL[k] * 4.1) / RATE; ph[k] -= floor(ph[k]); m += ph[k] < 0.5 ? 1 : -1; } f.run(m / 6 * (1 - noise) + (r() * 2 - 1) * noise, low, 0.8); g.run(f.h, low * 0.8, 0.8); o[i] = g.h * (0.6 * exp(-t / (decay * 0.35)) + 0.4 * exp(-t / decay)) + ping * sin(TAU * base * 9.3 * t) * exp(-t / (decay * 0.5)) * 0.25; } return peak(edges(o, 0.0008, 0.04)); }
export function rim({ seed = 4 } = {}) { const o = buf(0.12), r = rng(seed); for (let i = 0; i < o.length; i++) { const t = i / RATE; o[i] = (sin(TAU * 1720 * t) * 0.6 + sin(TAU * 820 * t) * 0.5) * exp(-t / 0.014) + (r() * 2 - 1) * 0.3 * exp(-t / 0.004); } return peak(edges(o, 0.0005, 0.02)); }
export function tom({ tone = 110, decay = 0.22, seed = 5 } = {}) { const o = buf(decay * 3), r = rng(seed); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / RATE; p += (tone * (1 + 0.55 * exp(-t / 0.04))) / RATE; o[i] = tanh(1.4 * (sin(TAU * p) * exp(-t / decay) + 0.2 * (r() * 2 - 1) * exp(-t / 0.01))); } return peak(edges(o, 0.0006, 0.04)); }
/** The dust on an old record, a loop of it */
export function dust({ long = 4, seed = 6 } = {}) { const o = buf(long), r = rng(seed); let l = 0; for (let i = 0; i < o.length; i++) { l += 0.25 * ((r() * 2 - 1) - l); o[i] = l * 0.05; } for (let n = 0; n < long * 9; n++) { const at = floor(r() * (o.length - 400)), a = (0.15 + 0.85 * r() ** 4) * (r() < 0.5 ? -1 : 1), w = 2 + r() * 10; for (let k = 0; k < 300; k++) o[at + k] += a * exp(-k / w) * sin(k * 0.9); } return peak(o, 0.8); }

// ---- notes: f in Hz, long in s (how long it is held) ----
/** An electric piano: a tine that rings with the note, more of it the harder it is hit */
export function keys(f, long, { bright = 1 } = {}) { const o = buf(long + 0.5), R = RATE; for (let i = 0; i < o.length; i++) { const t = i / R, w = TAU * f * t + 0.00004 * f * sin(TAU * 4.7 * t), off = t > long ? exp(-(t - long) / 0.11) : 1; o[i] = (sin(w + bright * (1.15 * exp(-t / 0.55) + 0.18) * sin(w)) * 0.82 + 0.1 * bright * sin(w * 14) * exp(-t / 0.05) + 0.16 * sin(2 * w) * exp(-t / 0.4)) * exp(-t / (1.9 * (220 / f) ** 0.35)) * off; } return edges(o, 0.004, 0.05); }
export function vibes(f, long) { const o = buf(long + 0.9); for (let i = 0; i < o.length; i++) { const t = i / RATE, off = t > long ? exp(-(t - long) / 0.25) : 1; o[i] = (sin(TAU * f * t) * exp(-t / 1.3) + 0.22 * sin(TAU * f * 4 * t) * exp(-t / 0.22) + 0.07 * sin(TAU * f * 9.8 * t) * exp(-t / 0.05)) * (1 - 0.22 * (0.5 - 0.5 * Math.cos(TAU * 5.2 * t))) * off * 0.8; } return edges(o, 0.002, 0.08); }
/** A soft bass: a sine with just enough of its overtones to be heard on a phone */
export function bass(f, long, { grit = 1.5 } = {}) { const o = buf(long + 0.12); for (let i = 0; i < o.length; i++) { const t = i / RATE, w = TAU * f * t, off = t > long ? exp(-(t - long) / 0.03) : 1; o[i] = tanh(grit * (sin(w) + (0.3 + 0.35 * exp(-t / 0.12)) * sin(2 * w) + 0.16 * sin(3 * w) * exp(-t / 0.3))) * 0.8 * (0.72 + 0.28 * exp(-t / 0.3)) * off; } return edges(o, 0.004, 0.03); }
/** Saws side by side through a filter that opens with the note: bass, arpeggio, lead or pad by its numbers */
export function synth(f, long, { voices = 2, apart = 0.006, sub = 0, open = 1800, rest = 500, close = 0.15, q = 0.9, attack = 0.004, fade = 0.5, hold = 0.7, release = 0.08, vibrato = 0, square = false, seed = 7 } = {}) {
  const o = buf(long + release * 4), r = rng(seed + Math.round(f * 7)), ph = Array.from({ length: voices }, () => r()), d = ph.map((_, k) => (f * (1 + apart * (voices > 1 ? (2 * k) / (voices - 1) - 1 : 0))) / RATE), F = new Svf(), G = new Svf();
  for (let i = 0; i < o.length; i++) { const t = i / RATE, v = vibrato ? 1 + vibrato * 0.006 * min(1, max(0, t - 0.18) * 4) * sin(TAU * 5.4 * t) : 1; let x = 0; for (let k = 0; k < voices; k++) { const e = d[k] * v; ph[k] += e; ph[k] -= floor(ph[k]); x += square ? pulse(ph[k], e, 0.42) * 0.7 : saw(ph[k], e); } x /= Math.sqrt(voices) * 1.25; if (sub) x += sub * sin(TAU * f * 0.5 * t); const c = rest + (open - rest) * exp(-t / close); x = G.run(F.run(x, c, q), c * 1.6, 0.6); o[i] = x * (1 - exp(-t / attack)) * (hold + (1 - hold) * exp(-t / fade)) * (t > long ? exp(-(t - long) / release) : 1); }
  return edges(noDC(o), 0.002, 0.04);
}
// A string that is plucked: noise going round a loop as long as the note, duller each time (Karplus and Strong), tuned to a part of a sample
function string(o, f, { damp = 0.5, sustain = 0.9985, pick = 0.13, gain = 1, seed = 8 }) {
  const r = rng(seed + Math.round(f * 3)), per = RATE / f - damp, n = floor(per - 0.2), frac = per - n, c = (1 - frac) / (1 + frac), d = new Float32Array(n); let lp = 0; for (let i = 0; i < n; i++) { lp += 0.55 * ((r() * 2 - 1) - lp); d[i] = lp; } const at = max(1, floor(n * pick)), e = d.slice(); for (let i = 0; i < n; i++) d[i] = e[i] - e[(i + n - at) % n];
  let p = 0, was = 0, x1 = 0, y1 = 0; for (let i = 0; i < o.length; i++) { const x = d[p], s = sustain * ((1 - damp) * x + damp * was); was = x; const y = c * s + x1 - c * y1; x1 = s; y1 = y; d[p] = y; p = p + 1 === n ? 0 : p + 1; o[i] += gain * x; }
}
/** Guitar into an amplifier turned up: the strings of a chord together, crushed, and the speaker takes the fizz off */
export function guitar(notes, long, { mute = false, gain = 9, seed = 9 } = {}) {
  const o = buf(mute ? min(long, 0.2) + 0.06 : long + 0.1), L = o.length; notes.forEach((f, i) => string(o, f, { damp: mute ? 0.5 : 0.28, sustain: mute ? 0.93 : 0.9992, gain: i ? 0.75 : 1, seed: seed + i * 17 })); const A = new Svf(), B = new Svf(), H = new Svf(), M = new Svf();
  for (let i = 0; i < L; i++) { const t = i / RATE; H.run(o[i], 110, 0.7); let x = tanh(gain * H.h); x = tanh(2.2 * (x + 0.12)) - 0.258; const y = B.run(A.run(x, 4300, 0.75), 5200, 0.6); M.run(y, 1900, 1.1); o[i] = (y + 0.35 * M.b) * (mute ? exp(-t / 0.085) : 1) * (t > long ? exp(-(t - long) / 0.025) : 1); }
  return edges(noDC(o), 0.0015, 0.03);
}
/** A bass guitar with a pick */
export function pickBass(f, long, { seed = 11 } = {}) { const o = buf(long + 0.08), A = new Svf(); string(o, f, { damp: 0.42, sustain: 0.9975, pick: 0.22, seed }); for (let i = 0; i < o.length; i++) { const t = i / RATE, x = tanh(3.2 * o[i]) * 0.55 + 0.6 * sin(TAU * f * t) * exp(-t / 0.5); o[i] = A.run(x, 2600, 0.7) * (t > long ? exp(-(t - long) / 0.02) : 1); } return edges(noDC(o), 0.002, 0.03); }
export { peak };
