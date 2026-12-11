// Tiny synthesized sound: wheel roll, pop, land, grind, bank. No audio files.
export class Sound {
  constructor() { this.ctx = null; this.on = true; }

  wake(enabled) {
    this.on = enabled;
    if (!enabled || this.ctx) { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      this.ctx = new C();
      const ctx = this.ctx;
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
      this.master = ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(ctx.destination);
      this.rollG = this.loop(400, 'lowpass', 0);
      this.grindG = this.loop(2600, 'bandpass', 0);
      this.scrapeG = this.loop(900, 'bandpass', 0);       // powerslide: urethane scrubbing
      this.windG = this.loop(700, 'highpass', 0);         // rushing air on big airs
    } catch { this.ctx = null; }
  }

  enabled(v) { this.on = v; if (this.master) this.master.gain.value = v ? 0.5 : 0; }
  idle() { this.roll(0); for (const g of [this.grindG, this.scrapeG, this.windG]) if (g) g.gain.value = 0; }

  loop(freq, type, gain) {
    const ctx = this.ctx, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = type === 'bandpass' ? 6 : 0.7;
    g.gain.value = gain; src.connect(f); f.connect(g); g.connect(this.master); src.start();
    return g;
  }

  burst(freq, type, dur, vol) {
    if (!this.ctx || !this.on) return;
    const ctx = this.ctx, t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t); src.stop(t + dur);
  }

  tone(freq, dur, vol, type = 'triangle') {
    if (!this.ctx || !this.on) return;
    const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur);
  }

  roll(speed) { if (this.rollG) this.rollG.gain.setTargetAtTime(this.on ? Math.min(0.35, speed / 30) : 0, this.ctx.currentTime, 0.05); }
  grind(on) { if (this.grindG) this.grindG.gain.setTargetAtTime(on && this.on ? 0.12 : 0, this.ctx.currentTime, 0.03); }
  scrape(on) { if (this.scrapeG) this.scrapeG.gain.setTargetAtTime(on && this.on ? 0.16 : 0, this.ctx.currentTime, 0.04); }
  wind(v) { if (this.windG) this.windG.gain.setTargetAtTime(this.on ? Math.min(0.12, Math.max(0, v - 6) / 80) : 0, this.ctx.currentTime, 0.1); }
  flick() { this.burst(3200, 'bandpass', 0.09, 0.25); this.tone(420, 0.05, 0.08, 'sawtooth'); }        // board flicked
  clack() { this.burst(2400, 'highpass', 0.05, 0.5); this.tone(240, 0.06, 0.2, 'square'); }           // trucks on metal / coping
  push() { this.burst(520, 'lowpass', 0.16, 0.22); this.burst(2600, 'bandpass', 0.05, 0.05); }   // shoe scuffing the ground
  pump() { this.burst(250, 'lowpass', 0.3, 0.18); }
  stall() { this.burst(1400, 'bandpass', 0.12, 0.35); this.tone(180, 0.08, 0.15, 'square'); }
  edge() { this.tone(520, 0.2, 0.08, 'sine'); setTimeout(() => this.tone(390, 0.25, 0.07, 'sine'), 120); }
  pop() { this.burst(1800, 'highpass', 0.08, 0.6); this.tone(160, 0.07, 0.3, 'square'); }
  land(impact = 4, sloppy = false) { this.burst(300, 'lowpass', 0.18, Math.min(1, 0.3 + impact / 12)); this.burst(sloppy ? 900 : 1600, 'bandpass', 0.06, sloppy ? 0.35 : 0.2); }
  bail() { this.burst(200, 'lowpass', 0.4, 0.9); this.burst(1200, 'bandpass', 0.25, 0.3); }
  bank() { this.tone(660, 0.12, 0.12); setTimeout(() => this.tone(990, 0.16, 0.1), 70); }
  gate() { this.tone(880, 0.1, 0.1, 'sine'); }
  goal() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 0.12), i * 90)); }
}
