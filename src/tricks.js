// Trick naming, scoring and combos. Pure module.

export const FLIP_NAMES = { kick: 'Kickflip', heel: 'Heelflip', shove: 'Shove-it' };
export const FLIP_POINTS = { kick: 500, heel: 500, shove: 300 };
export const COMBO_WINDOW = 1.6;     // seconds on the ground before a combo banks

// Round a spin (radians) to the nearest landed 180.
export function spinDegrees(rad) {
  const d = Math.abs(rad) * 180 / Math.PI;
  return Math.floor((d + 40) / 180) * 180;
}

export function spinPoints(deg) { return deg <= 0 ? 0 : Math.round(300 * Math.pow(deg / 180, 1.6)); }

// Collapse repeated flips: ['kick','kick'] -> 'Double Kickflip'; kick+shove -> 'Varial Kickflip'
export function flipName(flips) {
  if (!flips.length) return '';
  const counts = {};
  for (const f of flips) counts[f] = (counts[f] || 0) + 1;
  const parts = [];
  if (counts.shove && (counts.kick || counts.heel) && flips.length === 2) return counts.kick ? 'Varial Kickflip' : 'Varial Heelflip';
  const mult = ['', '', 'Double ', 'Triple ', 'Quad '];
  for (const k of ['kick', 'heel', 'shove']) if (counts[k]) parts.push((counts[k] > 1 ? mult[counts[k]] || counts[k] + 'x ' : '') + FLIP_NAMES[k]);
  return parts.join(' + ');
}

// Score one air from its landing event data.
export function scoreAir(air, height) {
  const deg = spinDegrees(air.spin);
  const flips = flipName(air.flips);
  let pts = 0;
  const fp = air.flips.reduce((n, f) => n + FLIP_POINTS[f], 0) * (air.flips.length > 1 ? 1.25 : 1);
  pts += fp;
  pts += spinPoints(deg);
  if (air.grabT > 0.12) { pts += 250 + Math.round(air.grabT * 500); }
  if (air.t > 0.6) pts += Math.round((air.t - 0.6) * 200);
  if (height > 2) pts += Math.round((height - 2) * 120);
  const grab = air.grabT > 0.12;
  let name = [deg ? (air.vert && !flips ? 'Air ' : '') + deg : '', flips].filter(Boolean).join(' ');
  if (grab) name = name ? name + ' Indy' : (air.vert ? 'Indy Air' : 'Indy Grab');
  if (!name) name = air.vert ? 'Air' : air.popped ? 'Ollie' : 'Drop';
  if (!pts && air.popped) pts = 100;
  if (!pts && !air.popped && air.t < 0.5) return null;   // tiny drops are not tricks
  if (!pts) pts = 60;
  return { name, points: Math.round(pts), spin: deg, flips: air.flips.slice(), height, grab: air.grabT };
}

export function scoreGrind(name, time) {
  return { name, points: Math.round(200 + time * 650), time };
}

// Tracks the live combo and banks it into the run score.
export class ComboTracker {
  constructor() { this.reset(); }
  reset() { this.score = 0; this.best = 0; this.tricks = []; this.ground = 0; this.feed = []; this.landed = []; this.bestCombo = null; }
  get base() { return this.tricks.reduce((n, t) => n + t.points, 0); }
  get mult() { return this.tricks.length; }
  get value() { return this.base * this.mult; }
  get label() { return this.tricks.map((t) => t.name).join(' + '); }

  add(trick) {
    if (!trick) return null;
    // repeats inside one combo are worth less
    const reps = this.tricks.filter((t) => t.name === trick.name).length;
    const t = { ...trick, points: Math.round(trick.points * Math.pow(0.5, reps)) };
    this.tricks.push(t);
    this.ground = 0;
    this.landed.push(trick);
    return t;
  }

  // Call every frame with whether the skater is rolling on the ground.
  tick(dt, onGround) {
    if (!this.tricks.length) return null;
    if (onGround) this.ground += dt; else this.ground = 0;
    if (this.ground >= COMBO_WINDOW) return this.bank();
    return null;
  }

  bank() {
    if (!this.tricks.length) return null;
    const res = { label: this.label, base: this.base, mult: this.mult, value: this.value, count: this.tricks.length };
    this.score += res.value;
    if (!this.bestCombo || res.value > this.bestCombo.value) this.bestCombo = res;
    this.feed.unshift(res); this.feed.length = Math.min(this.feed.length, 5);
    this.tricks = []; this.ground = 0;
    return res;
  }

  bail() {
    const lost = this.tricks.length ? { label: this.label, value: this.value } : null;
    this.tricks = []; this.ground = 0;
    return lost;
  }
}

export function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
