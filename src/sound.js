// Tiny synthesized sound: wheel roll, pop, land, grind, bank. No audio files.
//
// Never let the game's noise outlive the game:
// - The looping beds (roll, grind, scrape, wind) run on a lease. Every time the game sets one, the
//   audio thread is also told to fade it to silence LEASE seconds later. The game renews the lease
//   each frame through tick(), so if frames stop (tab hidden, menu open, page frozen or hung, browser
//   closing) the loops fade out by themselves without needing the page's code to run again.
// - bindPage() suspends the AudioContext when the page is hidden, loses focus or is frozen, and
//   closes it when the page is unloaded.
export const LEASE = 0.35;
// wheel roar filter: 220 Hz at a crawl, rising 38 Hz per m/s, capped at 900 Hz (about 18 m/s)
export const rollFreq = (speed) => Math.min(900, 220 + 38 * Math.max(0, speed));
export const GRIND_TONE = {
  rail: { freq: 2600, q: 6, gain: 0.12 },     // round or square metal rail: a bright ring
  coping: { freq: 1700, q: 4, gain: 0.13 },   // steel pool coping: lower, rattly
  ledge: { freq: 1100, q: 2.2, gain: 0.15 },  // waxed concrete or granite ledge: wide, gritty
  post: { freq: 700, q: 3, gain: 0.07 },      // the middle of the board turning on a hydrant: a low, dry creak
};
const LOOPS = ['roll', 'grind', 'scrape', 'wind', 'rain', 'water'];
const TC = { roll: 0.05, grind: 0.03, scrape: 0.04, wind: 0.1, cars: 0.15, train: 0.25, rain: 0.4, water: 0.35 };

// deck thock pitch (Hz): bigger drops land lower and heavier
export const landThock = (impact) => Math.round(Math.max(70, 150 - Math.max(0, impact) * 5));

export class Sound {
  constructor() { this.ctx = null; this.on = true; this.asleep = false; this.want = { roll: 0, grind: 0, scrape: 0, wind: 0, cars: 0, train: 0, rain: 0, water: 0 }; }

  wake(enabled) {
    this.on = enabled;
    if (typeof document !== 'undefined' && document.hidden) return;
    this.asleep = false;
    if (!enabled) { this.idle(); this.suspend(); return; }
    if (this.ctx) { this.resumeCtx(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      this.ctx = new C();
      const ctx = this.ctx;
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
      this.master = ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(ctx.destination);
      this.you = ctx.createGain(); this.you.connect(this.master); this.out = null;      // (what you make yourself: soundstage.js lets it echo in a pool)
      [this.rollG, this.rollF] = this.loop(400, 'lowpass', 0, true, this.you);
      [this.grindG, this.grindF] = this.loop(2600, 'bandpass', 0, true, this.you);
      this.scrapeG = this.loop(900, 'bandpass', 0, false, this.you);       // powerslide: urethane scrubbing
      [this.carsG, this.carsF] = this.loop(180, 'lowpass', 0, true);      // traffic going by
      this.trainP = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (this.trainP) this.trainP.connect(this.master);
      [this.trainG, this.trainF] = this.loop(120, 'lowpass', 0, true, this.trainP || this.master);      // a train: lower than the cars, and much more of it
      this.windG = this.loop(700, 'highpass', 0);         // rushing air on big airs
      this.rainG = this.loop(2100, 'highpass', 0);        // a steady hiss, however hard it rains
      this.waterG = this.loop(260, 'lowpass', 0);          // a river coming: low, and all of it at once
    } catch { this.ctx = null; }
  }

  enabled(v) {
    this.on = v; if (this.master) this.master.gain.value = v ? 0.5 : 0;
    if (!v) { this.idle(); this.suspend(); } else if (!this.asleep) this.resumeCtx();
  }
  idle() { for (const k of LOOPS) this.want[k] = 0; this.tick(); }

  // Renew every loop's lease. Call once per game frame while a session is being played.
  tick() { for (const k of LOOPS) this.hold(k); }
  set(k, v) { this.want[k] = v; this.hold(k); }
  hold(k) {
    const g = this[k + 'G']; if (!g || !this.ctx) return;
    const p = g.gain, t = this.ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(this.on && !this.asleep ? this.want[k] : 0, t, TC[k]);
    p.setTargetAtTime(0, t + LEASE, 0.06);              // dead man's switch, run by the audio thread
  }
  // everything the game plays, for a video (clipper.js); null when the sound is off
  listen() {
    if (!this.live() || !this.master || !this.ctx.createMediaStreamDestination) return null; const d = this.ctx.createMediaStreamDestination(), m = this.master; m.connect(d);
    return { stream: d.stream, off() { try { m.disconnect(d); } catch { /* already gone */ } } };
  }
  live() { return !!this.ctx && this.on && !this.asleep && this.ctx.state === 'running'; }

  // ---- page lifecycle ----
  suspend() { const c = this.ctx; if (c && c.state === 'running' && c.suspend) c.suspend().catch(() => {}); }
  resumeCtx() { const c = this.ctx; if (c && this.on && !this.asleep && c.state === 'suspended' && c.resume) c.resume().catch(() => {}); }
  sleep() { this.asleep = true; this.idle(); this.suspend(); }
  rouse() { this.asleep = false; this.resumeCtx(); }
  shut() {
    this.asleep = true; this.idle();
    const c = this.ctx; this.ctx = null; this.master = this.you = this.out = null;
    for (const k of LOOPS) this[k + 'G'] = null;
    if (c && c.state !== 'closed' && c.close) c.close().catch(() => {});
  }
  bindPage(win = window, doc = win.document) {
    const visible = () => !doc.hidden && (!doc.hasFocus || doc.hasFocus());
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) this.sleep(); else if (visible()) this.rouse(); });
    win.addEventListener('blur', () => this.sleep());
    win.addEventListener('focus', () => { if (!doc.hidden) this.rouse(); });
    doc.addEventListener('freeze', () => this.sleep());
    win.addEventListener('pagehide', (e) => { if (e && e.persisted) this.sleep(); else this.shut(); });
    win.addEventListener('beforeunload', () => this.sleep());
    win.addEventListener('pageshow', (e) => { if (e && e.persisted && visible()) this.rouse(); });
    if (doc.hidden) this.asleep = true;
    return this;
  }

  loop(freq, type, gain, withFilter = false, to = this.master) {
    const ctx = this.ctx, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = type === 'bandpass' ? 6 : 0.7;
    g.gain.value = gain; src.connect(f); f.connect(g); g.connect(to); src.start();
    return withFilter ? [g, f] : g;
  }

  burst(freq, type, dur, vol, delay = 0) {
    if (!this.live()) return;
    const ctx = this.ctx, t = ctx.currentTime + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.out || this.master); src.start(t); src.stop(t + dur);
  }

  tone(freq, dur, vol, type = 'triangle', after = 0) {
    if (!this.live()) return;
    const ctx = this.ctx, t = ctx.currentTime + after, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.out || this.master); o.start(t); o.stop(t + dur);
  }

  /** What fn plays comes from there: h { pan -1..1 }, as soundscape.js heard() says it */
  from(h, fn) {
    if (!this.live() || !h || !this.ctx.createStereoPanner) return fn(); const p = this.ctx.createStereoPanner(), was = this.out; p.pan.value = h.pan; p.connect(this.master); this.out = p; try { return fn(); } finally { this.out = was; }
  }
  /** ... comes from you, and echoes where you are */
  mine(fn) { const was = this.out; this.out = this.you; try { return fn(); } finally { this.out = was; } }
  // somebody else's board: a landing, a take-off
  thud(k) { this.burst(320, 'lowpass', 0.16, 0.8 * k); this.burst(1500, 'bandpass', 0.05, 0.22 * k); }
  snap(k) { this.burst(1900, 'highpass', 0.07, 0.5 * k); this.tone(165, 0.06, 0.22 * k, 'square'); }

  rain(k) { this.set('rain', 0.055 * k); }
  water(k) { this.set('water', 0.5 * k); }
  // wheels: louder and brighter the faster you roll (a low hum crawling, a hiss at speed)
  roll(speed) {
    this.set('roll', Math.min(0.35, speed / 30));
    const f = this.rollF; if (f && this.ctx) f.frequency.setTargetAtTime(rollFreq(speed), this.ctx.currentTime, 0.08);
  }
  // trucks on metal ring high, on a waxed concrete ledge they grit low, on pool coping in between
  grind(on, rail = 'rail') {
    this.set('grind', on ? GRIND_TONE[rail]?.gain ?? GRIND_TONE.rail.gain : 0);
    const t = GRIND_TONE[rail] || GRIND_TONE.rail, f = this.grindF;
    if (on && f && this.ctx) { f.frequency.setTargetAtTime(t.freq, this.ctx.currentTime, 0.01); f.Q.setTargetAtTime(t.q, this.ctx.currentTime, 0.01); }
  }
  scrape(on) { this.set('scrape', on ? 0.16 : 0); }        // powerslide
  wind(v) { this.set('wind', Math.min(0.12, Math.max(0, v - 6) / 80)); }
  // traffic: how loud it is where you are (drive.js loudness), brighter the closer and faster it goes by
  cars(v) { this.set('cars', Math.min(0.3, v * 0.3)); const f = this.carsF; if (f && this.ctx) f.frequency.setTargetAtTime(150 + 420 * Math.min(1, v), this.ctx.currentTime, 0.12); }
  bell() { for (const t of [0, 0.13]) for (const [f, v] of [[2350, 0.05], [3720, 0.025]]) this.tone(f, 0.5, v, 'sine', t); }        // a bike's: two quick rings
  // railsound.js RailEar: a train going by, its wheels on the joints, the bell of a crossing, its horn. spot(q): how q sounds from where you are, as soundscape.js heard() says it
  // (left or right, and higher while it comes nearer), or null
  train({ roll, knocks, bell, horn, gong, where = {} }, tune = [], spot = () => null) {
    const at = (q) => (q && Number.isFinite(q.x) && spot(q)) || null, mid = at(where.roll); if (mid && this.trainP) this.trainP.pan.setTargetAtTime(mid.pan, this.ctx.currentTime, 0.15);
    if (gong) this.from(at(where.gong), () => { for (const at of [0, 0.24]) for (const [q, v] of [[640, 1], [1610, 0.5], [2730, 0.22]]) this.tone(q, 0.7, gong * v, 'sine', at); });      // (a tram's: ding ding)
    this.set('train', Math.min(0.55, roll * 0.6)); const f = this.trainF; if (f && this.ctx) f.frequency.setTargetAtTime(90 + 360 * Math.min(1, roll), this.ctx.currentTime, 0.2);
    if (knocks.length) this.from(at(where.knock), () => { for (const v of knocks) for (const t of [0, 0.11, 0.36, 0.47]) { this.burst(420, 'bandpass', 0.06, v, t); this.burst(130, 'lowpass', 0.09, v, t); } });
    if (bell) this.from(at(where.bell), () => { for (const [q, v] of [[1180, 1], [2410, 0.35]]) this.tone(q, 0.32, bell * v, 'sine'); });
    if (horn) { const h = at(where.horn), k = h ? h.pitch : 1; this.from(h, () => { for (const [at, len] of tune) for (const q of [311, 370, 415, 494, 622]) this.tone(q * k, len, horn * 0.3, 'sawtooth', at); }); }
  }
  horn() { for (const f of [415, 523]) this.tone(f, 0.42, 0.07, 'sawtooth'); }
  // the horn of a ship some way off (hz: its two notes): it swells, holds, and dies away over the water. near: 0..1
  ship(hz, near) {
    if (!this.live() || !(near > 0)) return; const c = this.ctx, t = c.currentTime, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 300 + 700 * near; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.085 * near, t + 0.35); g.gain.setValueAtTime(0.085 * near, t + 2.3); g.gain.exponentialRampToValueAtTime(0.0004, t + 4.2); f.connect(g); g.connect(this.out || this.master);
    for (const [i, v] of hz.entries()) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(v * 0.97, t); o.frequency.linearRampToValueAtTime(v, t + 0.3); o.detune.value = i * 4; o.connect(f); o.start(t); o.stop(t + 4.3); }
  }
  flick() { this.mine(() => { this.burst(3200, 'bandpass', 0.09, 0.25); this.tone(420, 0.05, 0.08, 'sawtooth'); }); }        // board flicked
  clack() { this.mine(() => { this.burst(2400, 'highpass', 0.05, 0.5); this.tone(240, 0.06, 0.2, 'square'); }); }           // trucks on metal / coping
  push() { this.mine(() => { this.burst(520, 'lowpass', 0.16, 0.22); this.burst(2600, 'bandpass', 0.05, 0.05); }); }   // shoe scuffing the ground
  // a concrete expansion joint under the wheels: front truck, then the back one a wheelbase later
  joint(speed, wheelbase = 0.54) {
    if (speed < 1.2) return;
    const v = Math.min(0.28, 0.07 + speed / 50), gap = Math.min(0.25, wheelbase / speed);
    this.mine(() => { this.burst(900, 'bandpass', 0.035, v); this.burst(180, 'lowpass', 0.05, v * 0.8); this.burst(900, 'bandpass', 0.035, v * 0.85, gap); this.burst(180, 'lowpass', 0.05, v * 0.7, gap); });
    return gap;
  }
  pump() { this.mine(() => { this.burst(250, 'lowpass', 0.3, 0.18); }); }
  stall() { this.mine(() => { this.burst(1400, 'bandpass', 0.12, 0.35); this.tone(180, 0.08, 0.15, 'square'); }); }
  edge() { this.tone(520, 0.2, 0.08, 'sine'); setTimeout(() => this.tone(390, 0.25, 0.07, 'sine'), 120); }
  pop() { this.mine(() => { this.burst(1800, 'highpass', 0.08, 0.6); this.tone(160, 0.07, 0.3, 'square'); }); }
  // landing: the deck slapping down (a woody thock that deepens with the drop), the trucks' clack,
  // and on a sloppy one the wheels skidding
  land(impact = 4, sloppy = false) {
    const k = Math.min(1, 0.3 + impact / 12);
    this.mine(() => { this.burst(300, 'lowpass', 0.18, k); this.tone(landThock(impact), 0.09, 0.22 * k, 'sine'); this.burst(sloppy ? 900 : 1600, 'bandpass', 0.06, sloppy ? 0.35 : 0.2); });
  }

  bail() { this.mine(() => { this.burst(200, 'lowpass', 0.4, 0.9); this.burst(1200, 'bandpass', 0.25, 0.3); }); }
  body(k) { this.mine(() => { this.burst(190, 'lowpass', 0.17, 0.6 * k); this.burst(950, 'bandpass', 0.09, 0.16 * k); }); }      // a knee, a hip or a hand on the ground (tumble.js)
  splash() { this.burst(700, 'lowpass', 0.5, 0.8); this.burst(2600, 'bandpass', 0.45, 0.28, 0.04); this.burst(5200, 'highpass', 0.7, 0.1, 0.1); }
  bank() { this.tone(660, 0.12, 0.12); setTimeout(() => this.tone(990, 0.16, 0.1), 70); }
  flutter(k = 1) { for (let i = 0; i < 9; i++) this.burst(900 + 90 * (i % 3), 'bandpass', 0.05, k * 0.3 * (1 - i / 11), i * 0.052 + 0.012 * (i % 2)); }     // a flock goes up
  tails(n = 1, k = 1) { for (let p = 0; p < n; p++) for (let i = 0; i < 4; i++) { const at = 0.1 + p * 0.09 + i * (0.16 + p * 0.013), v = k * (0.5 - i * 0.07); this.burst(1500 - p * 180, 'bandpass', 0.035, v, at); this.burst(330 + p * 40, 'lowpass', 0.07, v * 1.1, at); } }     // skaters banging their boards on the ground: that one was good
  // people round a contest: clapping, and above it a few voices. k: 0..1
  crowd(k = 0.5) {
    const n = Math.round(10 + 34 * k), long = 0.5 + 1.5 * k; for (let i = 0; i < n; i++) { const at = 0.12 + long * Math.random() ** 1.3; this.burst(900 + Math.random() * 1500, 'bandpass', 0.03 + Math.random() * 0.03, (0.1 + 0.16 * k) * (1 - at / (long + 0.5)), at); }
    if (k > 0.35) for (let i = 0; i < 1 + Math.round(k * 3); i++) { const f = 330 + Math.random() * 260, at = 0.15 + Math.random() * 0.35; this.tone(f, 0.3 + 0.3 * k, 0.018 + 0.02 * k, 'sawtooth', at); this.tone(f * 1.25, 0.25 + 0.3 * k, 0.014 + 0.018 * k, 'triangle', at + 0.1); }
  }
  slap() { this.burst(1500, 'bandpass', 0.06, 0.9); this.burst(3400, 'highpass', 0.035, 0.5); }       // a high five
  gate() { this.tone(880, 0.1, 0.1, 'sine'); }
  count(last) { this.tone(last ? 880 : 520, last ? 0.35 : 0.08, 0.09, 'square'); }      // the last seconds of a clock
  goal() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 0.12), i * 90)); }
}
