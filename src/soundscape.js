// The sound of a place: where each thing you hear is, and what there is to hear. A car is heard from the side it is on, goes by with the drop in pitch a
// passing car has, and sounds duller from behind you or far off; other skaters roll and land where they are; surf comes from the sea; by day the birds of
// that part of the world sing in the trees round the park, on a warm night crickets do, as fast as the air is warm; the leaves rustle in the wind, a church
// rings the hour, and your own wheels sound hollow down in a pool or under a bridge. This file says what to play and where: pure, but for the dice
// (tests/soundscape.accuracy.test.js). sound.js plays it, main.js tells it what is there.
export const SCAPE = {
  air: 343, turn: 0.9, step: 1 / 15,                 // m/s, the speed of sound; how far to one ear a thing right beside you goes; s between two looks round
  car: { n: 4, near: 5.5, far: 130, loud: 0.17 }, rider: { n: 3, near: 2.4, far: 46, loud: 0.3 },
  surf: { near: 45, far: 420, loud: 0.15, open: 320, every: 9 }, tree: { reach: 26, loud: 0.1 }, hum: 0.03,
  song: { near: 14, far: 85, wait: [1.6, 7] }, cricket: { least: 15, most: 38, loud: 0.022 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;

/** How one thing at q { x, y, z, vx, vz } sounds to ear { x, y, z, fx, fz (the way it looks, flat and of length 1), vx, vz }.
 *  near: as loud as it gets up to there (m), half of that at twice the way; nothing at far. -> { d, gain 0..1, pan -1..1 (left..right), cut (Hz: what is above is gone), pitch } */
export function heard(ear, q, near, far) {
  const dx = q.x - ear.x, dz = q.z - ear.z, dy = (q.y || 0) - (q.y === undefined ? 0 : ear.y || 0), d = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz) || 1e-6;
  if (d >= far) return { d, gain: 0, pan: 0, cut: 400, pitch: 1 };
  const side = (dx * -ear.fz + dz * ear.fx) / flat, ahead = (dx * ear.fx + dz * ear.fz) / flat;      // (the right of where you look: looking along -z, +x is right)
  const gain = (near / Math.max(near, d)) * (1 - (d / far) ** 2), close = Math.min(1, flat / near);
  // coming nearer: higher; going away: lower
  const closing = d > 0.5 ? -((((q.vx || 0) - (ear.vx || 0)) * dx + ((q.vz || 0) - (ear.vz || 0)) * dz) / d) : 0;
  return { d, gain, pan: clamp(side * SCAPE.turn * close, -1, 1), cut: clamp(16000 / (1 + (d / 45) ** 1.3) * (1 + 0.35 * Math.min(0, ahead) * close), 300, 16000), pitch: SCAPE.air / (SCAPE.air - clamp(closing, -60, 60)) };
}

/** Which of them get a voice: the loudest n, and one that has a voice keeps it until another is a good deal louder. slots: who has each voice now (changed here) */
export function voicesFor(list, slots, n) {
  const best = list.filter((q) => q.gain > 0.004).map((q) => ({ q, k: q.gain * (slots.includes(q.of) ? 1.35 : 1) })).sort((a, b) => b.k - a.k).slice(0, n).map((e) => e.q);
  for (let i = 0; i < n; i++) if (!best.some((q) => q.of === slots[i])) slots[i] = null;
  for (const q of best) if (!slots.includes(q.of)) { const i = slots.slice(0, n).indexOf(null); slots[i < 0 ? 0 : i] = q.of; }
  return slots.slice(0, n).map((of) => (of ? best.find((q) => q.of === of) || null : null));
}

/** Where the sea is from here: the nearest water that goes on for a good way, { x, z, d }, or null. wet(x, z): whether there is water */
export function seaFrom(x, z, wet, { far = SCAPE.surf.far, open = SCAPE.surf.open } = {}) {
  let best = null;
  for (let a = 0; a < 24; a++) {
    const c = Math.cos((a * Math.PI) / 12), s = Math.sin((a * Math.PI) / 12), top = best ? best.d : far; let d = 6; while (d < top && !wet(x + c * d, z + s * d)) d += Math.max(4, d * 0.08); if (d >= top) continue;
    let all = true; for (const more of [0.25, 0.5, 0.75, 1]) if (!wet(x + c * (d + open * more), z + s * (d + open * more))) { all = false; break; }      // (a pond or a river is over by then)
    if (all) best = { x: x + c * d, z: z + s * d, d };
  }
  return best;
}
/** The swell, 0..1: a wave comes in, breaks and runs back, no two alike */
export function swell(t) { const k = t / SCAPE.surf.every, n = Math.floor(k), u = k - n, big = 0.62 + 0.38 * (Math.sin(n * 2.4) * 0.5 + 0.5); return big * (u < 0.38 ? (u / 0.38) ** 2 : ((1 - u) / 0.62) ** 1.4); }

/** How shut in you are, 0..1: walls that stand over your head all round (a pool), or a roof (a bridge). height(x, z): the ground; over: m from your feet to a roof, or 0 */
export function shutIn(x, y, z, height, over = 0) {
  let sum = 0; for (let a = 0; a < 8; a++) { let up = 0; for (const r of [1.6, 3.2, 5.5]) up = Math.max(up, height(x + Math.cos((a * Math.PI) / 4) * r, z + Math.sin((a * Math.PI) / 4) * r) - y); sum += clamp((up - 0.5) / 1.8, 0, 1); }
  return clamp(Math.max((sum / 8 - 0.4) / 0.55, over > 1.5 ? clamp(1.25 - over / 16, 0, 0.9) : 0), 0, 1);
}

// ---------- who sings ----------
// A call: notes of { at (s), a, b (Hz, from and to), dur (s), v (loudness), type }. r: dice
const note = (at, a, b, dur, v = 1, type = 'sine') => ({ at, a, b, dur, v, type });
export const CALLS = {
  sparrow: (r) => Array.from({ length: 3 + Math.floor(r() * 5) }, (_, i) => note(i * (0.16 + r() * 0.12), 4300 + r() * 900, 3100 + r() * 500, 0.06 + r() * 0.03, 1.7)),
  blackbird: (r) => { const out = []; let at = 0; for (let i = 0; i < 4 + Math.floor(r() * 4); i++) { const a = 1700 + r() * 1100, d = 0.12 + r() * 0.2; out.push(note(at, a, a * (0.8 + r() * 0.5), d)); at += d + 0.03 + r() * 0.06; } for (let i = 0; i < 4; i++) out.push(note(at + i * 0.05, 5200 + r() * 1200, 4200, 0.04, 0.35)); return out; },
  robin: (r) => { const out = []; let at = 0; for (let p = 0; p < 2 + Math.floor(r() * 2); p++) { for (let i = 0; i < 3; i++) { const a = 2100 + r() * 900; out.push(note(at, a, a * (i % 2 ? 1.28 : 0.78), 0.14, 0.9)); at += 0.17; } at += 0.3 + r() * 0.2; } return out; },
  dove: (r) => { const f = 480 + r() * 60; return [note(0, f, f * 1.06, 0.26, 0.9), note(0.34, f * 1.16, f * 1.04, 0.5), note(0.98, f, f * 0.95, 0.3, 0.8)]; },
  crow: (r) => Array.from({ length: 2 + Math.floor(r() * 2) }, (_, i) => note(i * 0.42, 760 + r() * 60, 560, 0.24, 1, 'sawtooth')),
  gull: (r) => { const n = 2 + Math.floor(r() * 4), f = 1150 + r() * 250; return Array.from({ length: n }, (_, i) => note(i * 0.34, f * 1.25, f * (0.86 - i * 0.02), 0.27, 1, 'sawtooth')); },
  magpie: (r) => { const out = []; let at = 0; for (let i = 0; i < 7; i++) { const a = 800 + r() * 900, d = 0.09 + r() * 0.16; out.push(note(at, a, a * (0.7 + r() * 0.7), d, 0.8, 'triangle')); at += d * 0.9; } return out; },      // (the Australian one, that warbles)
  owl: (r) => { const f = 380 + r() * 30; return [note(0, f, f * 0.97, 0.45), note(1.5, f, f * 0.98, 0.16, 0.7), note(1.8, f * 1.02, f * 0.9, 0.8)]; },
};
/** The birds of a place: [[name, share]]. sea: whether you can hear it from here */
export function birdsOf(lat, lon, sea = false) {
  const au = lat < -10 && lon > 110 && lon < 155, nz = lat < -33 && lon >= 160, na = lat > 24 && lon > -170 && lon < -50, eu = lat > 30 && lon > -30 && lon < 60;
  const land = au ? [['magpie', 5], ['sparrow', 2], ['crow', 2], ['dove', 1]] : nz ? [['blackbird', 3], ['sparrow', 3], ['magpie', 2]] : na ? [['robin', 4], ['sparrow', 4], ['crow', 2], ['dove', 2]] : eu ? [['blackbird', 4], ['sparrow', 4], ['dove', 2], ['crow', 1]] : [['sparrow', 5], ['dove', 3], ['crow', 2]];
  return sea ? [['gull', 6], ...land] : land;
}
/** How many birds sing, 0..1: most at sunrise, some all day, none in the dark or in the rain, few in winter. sun: how high it stands (degrees); temp: °C or null */
export function chorus(sun, rain = 0, temp = null) {
  const up = sun < -7 ? 0 : sun < 0 ? (sun + 7) / 7 : 1, dawn = Math.exp(-(((sun - 2) / 9) ** 2)); return clamp(up * (0.42 + 0.58 * dawn) * (1 - 0.85 * Math.min(1, rain * 1.6)) * (temp === null ? 1 : clamp((temp + 6) / 16, 0.12, 1)), 0, 1);
}
/** Chirps a minute of a field cricket at so many °C (Dolbear 1897: °F = 50 + (N - 40) / 4), or 0 when it is too cold or too hot for them */
export const chirps = (temp) => (temp < SCAPE.cricket.least || temp > SCAPE.cricket.most ? 0 : Math.round(40 + 4 * (temp * 1.8 + 32 - 50)));
/** The leaves, 0..1: how many trees stand near you and how hard it blows (m/s), with gusts */
export const rustle = (trees, wind, t) => clamp(trees / 9, 0, 1) * clamp(wind / 9, 0.08, 1) * (0.62 + 0.38 * Math.sin(t * 0.43 + 1.7 * Math.sin(t * 0.19)));

export class Soundscape {
  /** P: { lat, lon, trees: [{ x, z }], wet: (x, z) => bool or null, churches: [{ x, z }], lanes: how busy the streets are 0..1, country: no town about, rnd } */
  constructor(P = {}) { this.P = { trees: [], churches: [], lanes: 0, wet: null, lat: 40, lon: 0, rnd: Math.random, ...P }; this.cars = Array(SCAPE.car.n).fill(null); this.riders = Array(SCAPE.rider.n).fill(null); this.was = new Map(); this.sea = null; this.near = []; this.seen = null; this.sing = 2; this.since = 0; this.chirp = 0; this.hour = -1; this.room = 0; }
  /** What to play now. Q: { t (s, the clock on the wall), ear, cars, riders: [{ id, x, y, z, v, up (off the ground), rail }], sun, rain, temp, wind, height, over }. dt: s since the last time.
   *  -> { cars: [voice or null], riders: [...], surf, leaves, hum: { gain, pan?, cut? }, room, calls: [{ notes, gain, pan, cut }], hits: [{ kind, gain, pan, cut }], bell } */
  step(dt, Q) {
    const { ear, t } = Q, P = this.P, out = { calls: [], hits: [], bell: null };
    out.cars = voicesFor((Q.cars || []).map((c) => { const h = heard(ear, { x: c.x, z: c.z, vx: c.dx * c.v, vz: c.dz * c.v }, SCAPE.car.near, SCAPE.car.far); return { of: c, ...h, v: c.v, gain: h.gain * (c.bike ? 0.05 : (c.bus ? 1.35 : 1) * (0.16 + Math.min(1, c.v / 13) * 0.84)), bike: !!c.bike, bus: !!c.bus }; }), this.cars, SCAPE.car.n);
    // the others on boards: rolling, and the clack of every take-off and landing
    const R = (Q.riders || []).map((r) => { const h = heard(ear, r, SCAPE.rider.near, SCAPE.rider.far), had = this.was.get(r.id); if (had && h.gain > 0.03 && !r.walk) { if (had.up && !r.up) out.hits.push({ kind: 'land', ...h }); else if (!had.up && r.up) out.hits.push({ kind: 'pop', ...h }); } return { of: r.id, ...h, v: r.v, rail: !!r.rail, gain: r.up || r.walk ? 0 : h.gain * (r.rail ? 0.7 : Math.min(1, r.v / 7)) }; });
    this.was.clear(); for (const r of Q.riders || []) this.was.set(r.id, { up: !!r.up }); out.riders = voicesFor(R, this.riders, SCAPE.rider.n);
    // what stands round you changes only as you go
    if (!this.seen || Math.hypot(ear.x - this.seen.x, ear.z - this.seen.z) > 14) {
      this.seen = { x: ear.x, z: ear.z }; this.sea = P.wet ? seaFrom(ear.x, ear.z, P.wet) : null; this.near = P.trees.filter((q) => (q.x - ear.x) ** 2 + (q.z - ear.z) ** 2 < SCAPE.song.far ** 2); this.close = this.near.filter((q) => (q.x - ear.x) ** 2 + (q.z - ear.z) ** 2 < SCAPE.tree.reach ** 2).length;
    }
    out.surf = { gain: 0, pan: 0, cut: 900 }; if (this.sea) { const h = heard(ear, { x: this.sea.x, z: this.sea.z }, SCAPE.surf.near, SCAPE.surf.far), w = swell(t); out.surf = { gain: h.gain * (0.35 + 0.65 * w) * SCAPE.surf.loud, pan: h.pan * 0.8, cut: mix(420, 2100, w) * clamp(1.15 - h.d / 500, 0.4, 1) }; }
    const wind = Number.isFinite(Q.wind) ? Q.wind : 2.5; out.leaves = { gain: rustle(this.close, wind, t) * SCAPE.tree.loud * (Q.bare ? 0.35 : 1) }; out.hum = { gain: SCAPE.hum * P.lanes * (Q.sun > -6 ? 1 : 0.45) };
    // the birds, one after another, each in a tree of its own (a gull: over the water, or over you)
    const share = chorus(Q.sun, Q.rain, Q.temp === undefined ? null : Q.temp), sea = !!this.sea && this.sea.d < 260; this.sing -= dt;
    if (this.sing <= 0) {
      const r = P.rnd; this.sing = mix(SCAPE.song.wait[1], SCAPE.song.wait[0], share) * (0.6 + 0.8 * r()); if (share > 0 && r() < 0.25 + share) this.bird(out, ear, sea, r); else if (share === 0 && Q.sun < -10 && !(Q.rain > 0.1) && this.near.length > 6 && r() < 0.06) this.bird(out, ear, false, r, 'owl');
    }
    // crickets where there is grass and no frost, from dusk on
    out.cricket = { gain: 0, rate: 0 }; const n = Q.temp === null || Q.temp === undefined ? 0 : chirps(Q.temp); if (n && Q.sun < 0 && !(Q.rain > 0.15)) out.cricket = { gain: SCAPE.cricket.loud * clamp(-Q.sun / 7, 0, 1) * clamp(this.near.length / 12, 0, 1) * (P.lanes > 0.8 ? 0.5 : 1), rate: n / 60 };
    // the full hour, from the nearest church
    const hour = Math.floor(t / 3600); if (this.hour >= 0 && hour !== this.hour && P.churches.length) { let best = null; for (const c of P.churches) { const h = heard(ear, c, 90, 900); if (!best || h.gain > best.gain) best = h; } if (best.gain > 0.03) out.bell = best; } this.hour = hour;
    const room = Q.height ? shutIn(ear.x0 ?? ear.x, ear.y0 ?? ear.y, ear.z0 ?? ear.z, Q.height, Q.over || 0) : 0; this.room += (room - this.room) * Math.min(1, dt * 5); out.room = this.room < 0.01 ? 0 : this.room;
    return out;
  }
  bird(out, ear, sea, r, name = '') {
    const all = birdsOf(this.P.lat, this.P.lon, sea), sum = all.reduce((n, q) => n + q[1], 0); let k = r() * sum; if (!name) for (const [q, w] of all) { k -= w; if (k <= 0) { name = q; break; } } if (!name) name = all[0][0];
    let at; if (name === 'gull') { const a = r() * 6.283, m = 15 + r() * 40; at = { x: ear.x + Math.cos(a) * m, z: ear.z + Math.sin(a) * m }; if (this.sea) { at.x = mix(at.x, this.sea.x, 0.3); at.z = mix(at.z, this.sea.z, 0.3); } } else { if (!this.near.length) return; at = this.near[Math.floor(r() * this.near.length)]; }
    const h = heard(ear, at, SCAPE.song.near, SCAPE.song.far + 40); if (h.gain > 0.03) out.calls.push({ name, notes: CALLS[name](r), gain: h.gain, pan: h.pan, cut: h.cut });
  }
}
