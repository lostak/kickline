// A song of compose.js turned into sound, a few bars at a time: every note once from dsp.js and kept, laid where it belongs
// with its loudness and its side, a room round it, an echo behind the tune, and the chords ducking under the kick where a
// station plays like that. Three layers come out, so that radio.js can follow the ride with them: beat (drums and bass), body
// (chords) and top (the tune). Pure: worker.js runs it off the game's thread. tests/radio.accuracy.test.js.
import * as D from './dsp.js';
const { RATE, hz } = D;

// what plays each part on each station: make(note in Hz, s, its chord in Hz) -> mono, or [left, right]; gain; pan -1..1; room, echo: how much of it goes there; vary: renderings that take turns
const drum = (make, gain, o = {}) => ({ make, gain, hit: true, ...o });
export const KITS = {
  curb: {
    kick: drum(() => D.kick({ from: 120, to: 50, fall: 0.03, decay: 0.2, click: 0.12, drive: 1.8 }), 0.62), snare: drum(() => D.snare({ tone: 175, body: 0.7, ring: 0.07, rattle: 0.12, low: 900, drive: 2 }), 0.42, { room: 0.16 }), rim: drum(() => D.rim(), 0.22, { room: 0.3 }), hat: drum(() => D.metal({ decay: 0.03, low: 6200, noise: 0.75 }), 0.62, { pan: 0.2 }), hatopen: drum(() => D.metal({ decay: 0.16, low: 6000, noise: 0.75 }), 0.3, { pan: 0.2 }), ride: drum(() => D.metal({ decay: 0.5, low: 4800, noise: 0.35, ping: 0.5 }), 0.07, { pan: 0.3 }),
    bass: { make: (f, d) => D.bass(f, d), gain: 0.42, layer: 'beat' }, keys: { make: (f, d) => D.keys(f, d, { bright: 1.25 }), gain: 0.135, room: 0.28, wide: 0.5 }, vibes: { make: (f, d) => D.vibes(f, d), gain: 0.15, room: 0.4, echo: 0.3, pan: -0.15, layer: 'top' }, dust: 0.03, tone: 10000,
  },
  garage: {
    kick: drum(() => D.kick({ from: 190, to: 56, fall: 0.018, decay: 0.15, click: 0.6, drive: 2.2 }), 0.46), snare: drum(() => D.snare({ tone: 205, body: 0.75, ring: 0.08, rattle: 0.12, low: 1100, drive: 2.6 }), 0.38, { room: 0.2 }), hat: drum(() => D.metal({ decay: 0.03, low: 7000, noise: 0.6 }), 0.28, { pan: 0.3 }), hatopen: drum(() => D.metal({ decay: 0.18, low: 6000, noise: 0.6 }), 0.2, { pan: 0.3 }), ride: drum(() => D.metal({ decay: 0.7, low: 4600, noise: 0.3, ping: 0.6 }), 0.1, { pan: -0.35 }), crash: drum(() => D.metal({ decay: 1.1, low: 3800, noise: 0.7, base: 270 }), 0.17, { pan: -0.3, room: 0.1 }), tomhi: drum(() => D.tom({ tone: 150 }), 0.36, { pan: 0.25, room: 0.15 }), tomlo: drum(() => D.tom({ tone: 95, decay: 0.28 }), 0.4, { pan: -0.25, room: 0.15 }),
    pick: { make: (f, d) => D.pickBass(f, d), gain: 0.34, layer: 'beat' }, power: { make: (f, d, c) => [D.guitar(c, d, { seed: 9 }), D.guitar(c, d, { seed: 31, gain: 8 })], gain: 0.2, room: 0.05 }, mute: { make: (f, d, c) => [D.guitar(c, d, { mute: true, seed: 12 }), D.guitar(c, d, { mute: true, seed: 47 })], gain: 0.34 }, lead: { make: (f, d) => D.guitar([f, f * 2], d, { gain: 6, seed: 21 }), gain: 0.15, room: 0.15, echo: 0.12, layer: 'top' },
  },
  nightbus: {
    kick: drum(() => D.kick({ from: 170, to: 52, decay: 0.2, click: 0.4, drive: 2 }), 0.46), snare: drum(() => D.snare({ tone: 180, body: 0.55, ring: 0.1, rattle: 0.24, low: 900, drive: 2 }), 0.34, { room: 0.45 }), hat: drum(() => D.metal({ decay: 0.028, low: 7400, noise: 0.5 }), 0.44, { pan: 0.15 }), crash: drum(() => D.metal({ decay: 1, low: 4200, noise: 0.7 }), 0.12, { room: 0.2, pan: -0.2 }), tomhi: drum(() => D.tom({ tone: 165, decay: 0.26 }), 0.36, { pan: 0.35, room: 0.4 }), tomlo: drum(() => D.tom({ tone: 105, decay: 0.3 }), 0.4, { pan: -0.35, room: 0.4 }),
    sawbass: { make: (f, d) => D.synth(f, d, { voices: 2, apart: 0.004, open: 1500, rest: 320, close: 0.09, q: 1.1, sub: 0.25, release: 0.03 }), gain: 0.3, layer: 'beat', duck: 0.5 }, pad: { chord: true, make: (f, d) => [D.synth(f, d, { voices: 3, apart: 0.008, open: 2600, rest: 1900, close: 1, q: 0.6, attack: 0.35, hold: 1, release: 0.35, seed: 3 }), D.synth(f, d, { voices: 3, apart: 0.009, open: 2600, rest: 1900, close: 1, q: 0.6, attack: 0.35, hold: 1, release: 0.35, seed: 5 })], gain: 0.085, room: 0.4, duck: 0.6 },
    arp: { make: (f, d) => D.synth(f, d, { voices: 1, square: true, open: 5200, rest: 1100, close: 0.06, q: 1.2, hold: 0.3, fade: 0.1, release: 0.05 }), gain: 0.085, room: 0.2, echo: 0.25, wide: 0.7, duck: 0.3 }, neon: { make: (f, d) => D.synth(f, d, { voices: 2, apart: 0.005, open: 4200, rest: 2400, close: 0.3, vibrato: 1, attack: 0.02, hold: 0.85, release: 0.12 }), gain: 0.13, room: 0.35, echo: 0.35, layer: 'top' },
  },
  jungle: {
    kick: drum(() => D.kick({ from: 180, to: 58, fall: 0.02, decay: 0.13, click: 0.5, drive: 2.2 }), 0.5), snare: drum(() => D.snare({ tone: 215, body: 0.6, ring: 0.06, rattle: 0.09, low: 1300, drive: 2.4 }), 0.38, { room: 0.16 }), rim: drum(() => D.rim(), 0.16, { room: 0.5 }), hat: drum(() => D.metal({ decay: 0.022, low: 7600, noise: 0.6 }), 0.42, { pan: 0.2 }), ride: drum(() => D.metal({ decay: 0.4, low: 5600, noise: 0.35, ping: 0.4 }), 0.08, { pan: -0.2 }), crash: drum(() => D.metal({ decay: 1.1, low: 4000, noise: 0.7 }), 0.13, { room: 0.2, pan: 0.2 }),
    reese: { make: (f, d) => D.synth(f, d, { voices: 3, apart: 0.011, open: 620, rest: 360, close: 0.5, q: 0.8, sub: 0, hold: 1, release: 0.05 }).map((v, i) => v * 0.55 + 0.7 * Math.sin((Math.PI * 2 * f * i) / RATE) * Math.min(1, i / 200) * Math.min(1, (d * RATE + 1500 - i) / 1500 > 0 ? (d * RATE + 1500 - i) / 1500 : 0)), gain: 0.36, layer: 'beat', duck: 0.35 }, pad: { chord: true, make: (f, d) => [D.synth(f, d, { voices: 2, apart: 0.006, open: 1300, rest: 900, close: 1.5, q: 0.6, attack: 0.5, hold: 1, release: 0.5, seed: 3 }), D.synth(f, d, { voices: 2, apart: 0.007, open: 1300, rest: 900, close: 1.5, q: 0.6, attack: 0.5, hold: 1, release: 0.5, seed: 5 })], gain: 0.085, room: 0.5, duck: 0.35 }, bell: { make: (f, d) => D.keys(f, d, { bright: 1.5 }), gain: 0.14, room: 0.45, echo: 0.45, layer: 'top' },
  },
};
export const LAYERS = ['beat', 'body', 'top'];
// how loud each layer is, measured over whole songs: the beat carries, the chords a little under it, the tune in front of them, every station as loud as the next
export const LEVEL = { curb: [0.72, 1.9, 2], garage: [0.72, 1, 1.9], nightbus: [0.72, 2.7, 2.7], jungle: [0.74, 3, 2.9] };
// a room: eight combs and four all-passes a side (Schroeder, Moorer)
class Room {
  constructor(size = 1, damp = 0.35) { const k = (RATE / 44100) * size, C = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], A = [556, 441, 341, 225]; this.damp = damp; this.sides = [0, 23].map((s) => ({ c: C.map((n) => ({ b: new Float32Array(Math.round((n + s) * k)), i: 0, l: 0 })), a: A.map((n) => ({ b: new Float32Array(Math.round((n + s) * k)), i: 0 })) })); }
  run(x, L, R, gain) { const out = [L, R]; for (let s = 0; s < 2; s++) { const S = this.sides[s], o = out[s]; for (let n = 0; n < x.length; n++) { let y = 0; const v = x[n] * 0.03; for (const q of S.c) { const w = q.b[q.i]; q.l = w * (1 - this.damp) + q.l * this.damp; q.b[q.i] = v + q.l * 0.8; if (++q.i === q.b.length) q.i = 0; y += w; } for (const q of S.a) { const w = q.b[q.i]; q.b[q.i] = y + w * 0.5; y = w - y; if (++q.i === q.b.length) q.i = 0; } o[n] += y * gain; } } }
}
export class Mixer {
  constructor(song) { this.song = song; this.kit = KITS[song.station]; this.kept = new Map(); this.room = new Room(song.station === 'curb' ? 0.8 : 1.15); const e = song.bar * 3 / 16; this.echo = { n: Math.round(e * RATE), l: new Float32Array(Math.round(e * RATE) * 2), i: 0 }; this.dust = this.kit.dust ? D.dust({}) : null; this.from(0); }
  /** Goes on from `t` s into the song: what began before and still sounds is heard too */
  from(t) { this.at = Math.round(t * RATE); this.live = []; const N = this.song.notes; let i = 0; while (i < N.length && N[i].t < t) i++; this.i = i; for (let k = i - 1; k >= 0 && N[k].t > t - 8; k--) if (N[k].t + N[k].d + 0.3 > t) this.begin(N[k]); return this; }
  // the sound of a note, made the first time it is asked for
  sound(n) { const q = this.kit[n.i], long = q.hit ? 0 : Math.round(n.d * 20) / 20 || 0.05, key = q.hit ? n.i : `${n.i}:${n.m}:${long}:${q.chord ? n.c : ''}`; let s = this.kept.get(key); if (!s) { const o = q.chord ? null : q.make(n.m === null ? 0 : hz(n.m), long, n.c && n.c.map(hz)); if (q.chord) { const all = n.c.map((m) => q.make(hz(m), long)); s = [0, 1].map((k) => { const b = new Float32Array(all[0][k].length); for (const a of all) for (let i = 0; i < b.length; i++) b[i] += a[k][i]; return b; }); } else s = Array.isArray(o) ? o : [o, o]; this.kept.set(key, s); } return s; }
  begin(n) { const q = this.kit[n.i], [l, r] = this.sound(n), g = q.gain * (q.hit ? n.v ** 1.25 : n.v), pan = q.wide ? q.wide * Math.sin(n.m * 2.4) : q.pan || 0, a = ((pan + 1) * Math.PI) / 4; this.live.push({ l, r, gl: g * Math.cos(a) * 1.414, gr: g * Math.sin(a) * 1.414, at: Math.round(n.t * RATE), layer: q.hit ? 'beat' : q.layer || 'body', room: q.room || 0, echo: q.echo || 0, duck: q.duck || 0 }); }
  /** The next n samples: { beat: [L, R], body: [L, R], top: [L, R] } */
  next(n) {
    const out = Object.fromEntries(LAYERS.map((k) => [k, [new Float32Array(n), new Float32Array(n)]])), room = new Float32Array(n), echo = new Float32Array(n), N = this.song.notes, end = this.at + n, duck = new Float32Array(n).fill(0);
    while (this.i < N.length && Math.round(N[this.i].t * RATE) < end) this.begin(N[this.i++]);
    // how deep the kick pushes the rest down just now: at once, and back up over a sixth of a second
    if (this.song.station === 'nightbus' || this.song.station === 'jungle') for (const v of N) { if (v.i !== 'kick') continue; const k = Math.round(v.t * RATE) - this.at; if (k > n || k < -RATE) continue; for (let i = Math.max(0, k); i < n && i - k < RATE * 0.6; i++) duck[i] = Math.max(duck[i], Math.exp(-(i - k) / (RATE * 0.09)) * Math.min(1, (i - k + 1) / 120)); }
    for (const v of this.live) { const [L, R] = out[v.layer], a = Math.max(0, v.at - this.at), b = Math.min(n, v.at + v.l.length - this.at), o = this.at - v.at; for (let i = a; i < b; i++) { const d = 1 - v.duck * duck[i], l = v.l[i + o] * v.gl * d, r = v.r[i + o] * v.gr * d; L[i] += l; R[i] += r; const m = (l + r) * 0.5; if (v.room) room[i] += m * v.room; if (v.echo) echo[i] += m * v.echo; } }
    this.live = this.live.filter((v) => v.at + v.l.length > end); const E = this.echo, [tl, tr] = out.top;
    for (let i = 0; i < n; i++) { const j = E.i, w = E.l[j], far = E.l[(j + E.n) % (E.n * 2)]; E.l[j] = echo[i] + w * 0.42; tl[i] += far * 0.9; tr[i] += w * 0.9; room[i] += w * 0.2; E.i = (j + 1) % (E.n * 2); }
    this.room.run(room, out.body[0], out.body[1], 1); if (this.dust) { const g = this.kit.dust; for (let i = 0; i < n; i++) { const v = this.dust[(this.at + i) % this.dust.length] * g; out.body[0][i] += v; out.body[1][i] += this.dust[(this.at + i + 51200) % this.dust.length] * g; } }
    LAYERS.forEach((k, j) => { const g = LEVEL[this.song.station][j]; for (const o of out[k]) for (let i = 0; i < n; i++) o[i] *= g; });
    // (the top taken off for the old tape)
    if (this.kit.tone) { const k = 1 - Math.exp((-Math.PI * 2 * this.kit.tone) / RATE); this.lp = this.lp || {}; for (const name of LAYERS) out[name].forEach((o, s) => { let y = this.lp[name + s] || 0; for (let i = 0; i < n; i++) { y += k * (o[i] - y); o[i] = y; } this.lp[name + s] = y; }); }
    this.at = end; return out;
  }
}
