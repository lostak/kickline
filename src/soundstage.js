// Plays what soundscape.js hears: a few voices made of the same noise as your own wheels, each in its place from left to right, the birds' notes, the
// crickets, a church bell, and the echo of a pool or a bridge on your own sounds (sound.js `you`). Everything that goes on by itself runs on sound.js's
// lease, so it dies away when the game stops asking for it. No files, and nothing is made again while you skate.
import { LEASE, rollFreq, GRIND_TONE } from './sound.js';
import { SCAPE } from './soundscape.js';

export class Stage {
  constructor(sound) { this.S = sound; this.ctx = null; this.next = 0; }
  /** The nodes, once for each audio context. false: no sound now, or a browser that can't place one */
  ready() {
    const S = this.S, c = S.ctx; if (!S.live() || !S.master) return false; if (this.ctx === c) return true; if (!c.createStereoPanner) return false;
    this.ctx = c; this.next = 0; const voice = (type = 'lowpass') => { const f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), n = c.createBufferSource(); f.type = type; f.Q.value = 0.7; g.gain.value = 0; n.buffer = S.noise; n.loop = true; n.connect(f); f.connect(g); g.connect(p); p.connect(S.master); n.start(0, Math.random() * 1.9); return { n, f, g, p }; };
    // a car: its tires, and under them an engine
    this.cars = Array.from({ length: SCAPE.car.n }, () => { const v = voice(), o = c.createOscillator(), og = c.createGain(), lp = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 40; lp.type = 'lowpass'; lp.frequency.value = 210; og.gain.value = 0; o.connect(lp); lp.connect(og); og.connect(v.p); o.start(); return { ...v, o, og }; });
    this.riders = Array.from({ length: SCAPE.rider.n }, () => voice()); this.surf = voice(); this.leaves = voice('bandpass'); this.leaves.f.frequency.value = 2600; this.leaves.f.Q.value = 0.4; this.hum = voice(); this.hum.f.frequency.value = 120;
    // the echo: a second of noise that dies away and gets duller, and only as loud as you are shut in
    this.echo = null; if (c.createConvolver && S.you) { const len = Math.floor(c.sampleRate * 0.9), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < len; i++) { const u = i / len; y += ((Math.random() * 2 - 1) - y) * (0.75 - 0.6 * u); d[i] = y * (1 - u) ** 3.2 * (i < c.sampleRate * 0.008 ? 0 : 1); } const v = c.createConvolver(), g = c.createGain(); v.buffer = b; g.gain.value = 0; S.you.connect(v); v.connect(g); g.connect(S.master); this.echo = g; }
    return true;
  }
  hold(p, v, tc) { const t = this.ctx.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tc); p.setTargetAtTime(0, t + LEASE, 0.06); }
  to(p, v, tc = 0.07) { p.setTargetAtTime(v, this.ctx.currentTime, tc); }
  /** out: Soundscape.step(...). Call it at least three times a second, or it all dies away */
  play(out) {
    if (!this.ready()) return false;
    this.cars.forEach((v, i) => {
      const q = out.cars[i]; if (!q) { this.hold(v.g.gain, 0, 0.08); this.hold(v.og.gain, 0, 0.08); return; } const jump = v.of !== q.of, tc = jump ? 0.005 : 0.07; v.of = q.of;
      this.to(v.p.pan, q.pan, tc); this.to(v.f.frequency, Math.min(q.cut, (q.bike ? 900 : 240 + 62 * Math.min(20, q.v)) * q.pitch), tc); this.to(v.n.playbackRate, q.pitch, tc); this.hold(v.g.gain, q.gain * SCAPE.car.loud, 0.07);
      this.to(v.o.frequency, (q.bus ? 27 : 36) * (1 + Math.min(1.4, (q.v % 7) / 7 + q.v / 26)) * q.pitch, jump ? 0.005 : 0.12); this.hold(v.og.gain, q.bike ? 0 : q.gain * SCAPE.car.loud * (q.bus ? 0.75 : 0.42), 0.07);
    });
    this.riders.forEach((v, i) => { const q = out.riders[i]; if (!q) { this.hold(v.g.gain, 0, 0.05); return; } const T = GRIND_TONE.rail, jump = v.of !== q.of; v.of = q.of; this.to(v.p.pan, q.pan, jump ? 0.005 : 0.06); this.to(v.f.frequency, Math.min(q.cut, q.rail ? T.freq : rollFreq(q.v) * q.pitch), 0.05); this.hold(v.g.gain, q.gain * SCAPE.rider.loud, 0.05); });
    this.to(this.surf.p.pan, out.surf.pan, 0.3); this.to(this.surf.f.frequency, out.surf.cut, 0.3); this.hold(this.surf.g.gain, out.surf.gain, 0.3); this.hold(this.leaves.g.gain, out.leaves.gain, 0.5); this.hold(this.hum.g.gain, out.hum.gain * 4, 0.5);
    if (this.echo) this.hold(this.echo.gain, out.room * 1.1, 0.15);
    for (const c of out.calls) this.call(c); for (const h of out.hits) this.S.from(h, () => (h.kind === 'land' ? this.S.thud(h.gain) : this.S.snap(h.gain)));
    if (out.cricket.gain > 0) this.crickets(out.cricket); if (out.bell) this.ring(out.bell);
    return true;
  }
  /** one tone that fades in and out softly, into node `to` */
  sing(to, at, a, b, dur, v, type = 'sine') { const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.linearRampToValueAtTime(b, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.22); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(to); o.start(t); o.stop(t + dur + 0.02); }
  call({ notes, gain, pan, cut }) { const c = this.ctx, p = c.createStereoPanner(), f = c.createBiquadFilter(); p.pan.value = pan; f.type = 'lowpass'; f.frequency.value = Math.max(1200, cut); f.connect(p); p.connect(this.S.master); for (const n of notes) this.sing(f, n.at, n.a, n.b, n.dur, 0.075 * gain * n.v, n.type); }
  /** the chirps that are due until the next look round: three quick pulses each */
  crickets({ gain, rate }) { const c = this.ctx, t = c.currentTime; if (this.next < t) this.next = t + 0.02; while (this.next < t + 0.2) { for (let i = 0; i < 3; i++) this.sing(this.S.master, this.next - t + i * 0.035, 4350, 4350, 0.026, gain); this.next += 1 / rate; } }
  /** the hour: three strokes of a big bell, with the minor third a bell has */
  ring({ gain, pan }) { const c = this.ctx, p = c.createStereoPanner(); p.pan.value = pan; p.connect(this.S.master); for (let k = 0; k < 3; k++) for (const [q, v, d] of [[0.5, 0.5, 3.2], [1, 1, 2.6], [1.2, 0.6, 1.9], [1.5, 0.3, 1.4], [2, 0.5, 1.2], [2.67, 0.2, 0.7]]) { const t = c.currentTime + k * 1.9, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = 330 * q; g.gain.setValueAtTime(0.06 * gain * v, t); g.gain.exponentialRampToValueAtTime(0.0002, t + d); o.connect(g); g.connect(p); o.start(t); o.stop(t + d); } }
}
