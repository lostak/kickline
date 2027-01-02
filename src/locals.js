// Locals: a few skaters who hang out at a park. They stand at its edge with their boards, take turns, and each run is a
// real one: a rider with seeded hands skates the park on the game's own physics, a little a frame while you skate, and
// only the runs that came off are kept: no fall, never out of the park, back where the others stand at the end. What is
// shown goes by the clock, so a party sees the same local drop in at the same moment. They know a good line when they
// see one. Pure: no DOM, no three (tests/locals.accuracy.test.js). main.js hands it out, render.js draws them like friends.
import { createSkater, placeSkater, step, emptyInput, wrapAngle, newAir } from './physics.js';
import { snapRide } from './replay.js';
import { Interp } from './net/state.js';
import { rng } from './daily.js';
import { poured } from './geo.js';

export const LC = { n: 3, lite: 2, runs: 6, dt: 1 / 120, film: 1 / 30, longest: 17, shortest: 5.5, home: 2.2, slot: 24, apart: 1.5, ahead: 1.9, seeds: 120, near: 45, cheer: 1500, walk: 1.25, round: 20, stroll: 10 };
const NAMES = ['Theo', 'Mika', 'Dre', 'Sunny', 'Paz', 'Ines', 'Koji', 'Lou', 'Remy', 'Bo', 'Nia', 'Vik', 'Tess', 'Omar', 'Cleo', 'Jun'];
const DECKS = ['#e5484d', '#f2a33a', '#3aa675', '#4d7cf3', '#9a6bd6', '#e2c14b', '#2fb5c4', '#e07aa8'];
const CHEERS = [['Nice!', 'Yep!', 'Clean.', 'Ayy!'], ['Yeeew!', 'So good!', 'Sick!', 'Oh!'], ['No way!!', 'WHAT?!', 'Legend!', 'Did you see that?!']];
const FLIPS = [['flip', 'n'], ['flip', 'n'], ['flip', 'u'], ['flip', 'd'], ['shove', 'n'], ['shove', 'l'], ['flip', 'l']];
const hash = (a, b = 0, c = 0) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647 ^ 0x5bd1e995)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), flatAt = (W, x, z, r, most) => { const h = W.height(x, z); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; if (Math.abs(W.height(x + Math.sin(a) * r, z + Math.cos(a) * r) - h) > most) return false; } return true; };

// at the bottom of a bowl or a snake run: walls on most sides
function pit(W, x, y, z) { let n = 0; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; for (const r of [2, 4, 6, 8]) if (W.height(x + Math.sin(a) * r, z + Math.cos(a) * r) > y + 0.7) { n++; break; } } return n >= 6; }
/** Where they stand: flat ground at the edge of the park, side by side, the park in front of them and the start of yours left free. */
export function hangSpot(world, { bounds, center, start, inside = () => true, n = LC.n, grid = 10, clear = 4.5 }) {
  const [x0, x1, z0, z1] = bounds, y0 = world.height(start.x, start.z); let best = null, top = -1e9;      // (a story below where you start nobody sees them)
  for (let i = 0; i <= grid; i++) for (let j = 0; j <= grid; j++) {
    const x = x0 + ((x1 - x0) * i) / grid, z = z0 + ((z1 - z0) * j) / grid; if (!inside(x, z) || Math.hypot(x - start.x, z - start.z) < (Math.min(x1 - x0, z1 - z0) < 26 ? 4 : 7)) continue;
    const dx = center[0] - x, dz = center[1] - z, far = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz), ux = dz / far, uz = -dx / far, y = world.height(x, z); let ok = far > 4;
    for (let k = 0; k < n && ok; k++) { const e = (k - (n - 1) / 2) * LC.apart, px = x + ux * e, pz = z + uz * e; ok = inside(px, pz) && flatAt(world, px, pz, 0.7, 0.05) && Math.abs(world.height(px, pz) - y) < 0.1; }
    for (let t = 0.5; t <= clear && ok; t += 0.5) ok = Math.abs(world.height(x + (dx / far) * t, z + (dz / far) * t) - y) < 0.12;
    if (!ok) continue;
    // near the edge, but not so far away that nobody sees them
    const score = Math.min(far, 22) - 0.35 * Math.max(0, Math.hypot(x - start.x, z - start.z) - 25) - (y < y0 - 1 ? 30 : 0); if (score > top && !pit(world, x, y, z)) { top = score; best = { x, z, y, yaw, ux, uz }; }
  }
  return best;
}
const standing = (h, k, n) => { const e = (k - (n - 1) / 2) * LC.apart; return { x: h.x + h.ux * e, z: h.z + h.uz * e, yaw: h.yaw + (k - (n - 1) / 2) * -0.18 }; };

/** What there is to skate: ledges and rails to grind (each end to start from), lips of ramps and bowls to ride up to. */
export function thingsToSkate(world, { inside = () => true, bounds: b }) {
  const out = [];
  for (const q of world.rails) {
    if (q.hidden || q.gone || !q.pts || q.pts.length < 2) continue; const p = q.pts, n = p.length, a = p[0], z = p[n - 1], m = p[n >> 1];
    if (!(m[0] > b[0] && m[0] < b[1] && m[2] > b[2] && m[2] < b[3]) || !inside(a[0], a[2]) || !inside(z[0], z[2])) continue;
    if (q.kind === 'coping') { for (let i = 0; i + 1 < n; i += Math.max(1, Math.floor(n / 6))) out.push({ lip: true, x: (p[i][0] + p[i + 1][0]) / 2, z: (p[i][2] + p[i + 1][2]) / 2, y: p[i][1] }); continue; }
    const L = Math.hypot(z[0] - a[0], z[2] - a[2]); if (L < 1.6) continue;
    for (const [e, f] of [[a, z], [z, a]]) { const up = e[1] - world.height(e[0] - ((f[0] - e[0]) / L) * 1.2, e[2] - ((f[2] - e[2]) / L) * 1.2); if (up > 0.12 && up < 0.95 && inside(e[0] - ((f[0] - e[0]) / L) * 6, e[2] - ((f[2] - e[2]) / L) * 6) && inside(f[0] + ((f[0] - e[0]) / L) * 3, f[2] + ((f[2] - e[2]) / L) * 3)) out.push({ x: e[0], z: e[2], dx: (f[0] - e[0]) / L, dz: (f[2] - e[2]) / L, L, up }); }
  }
  return out;
}

/** One go at a run, step by step: tick() until `done`; then `frames`, or null when it was no good. */
export class Go {
  constructor(world, at, things, seed, { inside = () => true } = {}) {
    Object.assign(this, { world, at, things, inside, r: rng(seed), t: 0, next: 0, frames: [], done: false, why: '', did: 0, stuck: 0, look: 0, turn: 0, was: 0, charge: 0, hold: 0.9, plan: null, airT: 0 });
    this.s = createSkater(world, at); placeSkater(world, this.s, { ...at, speed: 0 }); const r = this.r, n = 2 + (r() * 2.2 | 0); this.list = [];
    // (in a big park they skate the part they stand at: from the far end nobody is back in time)
    const by = things.filter((q) => Math.hypot(q.x - at.x, q.z - at.z) < LC.round); if (by.length > 5) things = this.things = by;
    for (let i = 0; i < n; i++) this.list.push(things.length && r() < 0.78 ? { ...things[r() * things.length | 0], side: r() < 0.5 ? 1 : -1, back: 4.5 + r() * 3, v: 4.6 + r() * 2.2, early: 0.2 + r() * 0.14 } : this.flat(r));
    this.goal = this.list.shift(); this.phase = 0;
  }
  flat(r) { let x, z, k = 0; do { const a = this.at.yaw + (r() - 0.5) * 1.5, d = 8 + r() * 12 - k; x = this.at.x + Math.sin(a) * d; z = this.at.z + Math.cos(a) * d; } while (!this.inside(x + (x - this.at.x) * 0.2, z + (z - this.at.z) * 0.2) && ++k < 8); return { flat: true, x, z, v: 4 + r() * 2.2 }; }
  end(why) { this.done = true; this.why = why; if (why) this.frames = null; }
  // how far it is open that way: no step up or down a wheel would catch on, and still in the park
  open(a, far) {
    const { world: W, s } = this, ux = Math.sin(a), uz = Math.cos(a); let l = s.pos.y, r = l;
    for (let t = 0.4; t <= far; t += 0.4) { const x = s.pos.x + ux * t, z = s.pos.z + uz * t, a1 = W.height(x + uz * 0.28, z - ux * 0.28), b1 = W.height(x - uz * 0.28, z + ux * 0.28); if (Math.abs(a1 - l) > 0.16 || Math.abs(b1 - r) > 0.16 || !this.inside(x + ux, z + uz)) return t - 0.4; l = a1; r = b1; }
    return far;
  }
  walkable(way) { const { world: W, s, at } = this; let was = s.pos.y; for (let t = 0.5; t < way; t += 0.5) { const h = W.height(s.pos.x + ((at.x - s.pos.x) * t) / way, s.pos.z + ((at.z - s.pos.z) * t) / way); if (Math.abs(h - was) > 0.1) return false; was = h; } return true; }
  // steer for a place, round what is in the way (round: how far ahead it looks for that)
  head(i, x, z, v, round = 5) {
    const s = this.s, sp = Math.hypot(s.vel.x, s.vel.z), h = sp > 0.6 ? Math.atan2(s.vel.x, s.vel.z) : s.yaw; let way = Math.atan2(x - s.pos.x, z - s.pos.z);
    if (round) {
      if (this.t >= this.look) { this.look = this.t + 0.1; const far = Math.min(round, Math.hypot(x - s.pos.x, z - s.pos.z)); let top = -9; this.turn = 0;
        for (const k of [0, 1, -1, 2, -2, 3, -3, 5, -5, 7, -7]) { const o = this.open(way + k * 0.3, far), m = Math.min(1, o / far) * 3 - Math.abs(k) * 0.17 - Math.abs(k * 0.3 - this.was) * 0.25; if (m > top) { top = m; this.turn = k * 0.3; } if (!k && o >= far) break; } this.was = this.turn; }
      way += this.turn;
    }
    const off = wrapAngle(way - h);
    i.steer = clamp(-2.4 * off, -1, 1); const far = Math.hypot(x - s.pos.x, z - s.pos.z), want = Math.abs(off) > 0.5 ? Math.min(v, Math.max(1.8, Math.min(3, far * 0.55))) : v; i.push = sp < want - 0.2; i.brake = sp > want + 0.9; return far;
  }
  pop(i, hold) { if (this.charge <= 0) this.charge = hold; }
  trick(chance) { const r = this.r; this.plan = r() < chance ? { flip: FLIPS[r() * FLIPS.length | 0], at: 0.03 + r() * 0.05 } : null; }
  tick() {
    const { s, r, world: W } = this, D = LC.dt, i = emptyInput(), sp = Math.hypot(s.vel.x, s.vel.z), g = this.goal;
    if (s.grounded && !s.grind && !s.lip) {
      this.airT = 0;
      // down in a pool: pump from wall to wall until there is speed enough, then over the coping on the side they came from
      const low = s.pos.y < -0.35 ? s.pos.y : 0;
      if (low && !(g && (g.lip || this.phase === 1))) {
        const a = Math.atan2((g || this.at).x - s.pos.x, (g || this.at).z - s.pos.z);
        i.push = true; i.brake = false; i.steer = sp < 0.8 ? 0 : clamp(-2.4 * wrapAngle(a - Math.atan2(s.vel.x, s.vel.z)), -1, 1);
        if (s.vel.y > 0.6 && low > -0.9 && !this.charge) { this.pop(i, 0.1); this.leave = true; }
      } else if (!g) { // back to the others, and stop
        // (near enough and nothing in between: they step off and walk the rest)
        const way = Math.hypot(this.at.x - s.pos.x, this.at.z - s.pos.z); if (way < LC.stroll && this.did && this.t > LC.shortest && this.t + way / LC.walk < LC.slot - 4 && this.walkable(way)) { i.brake = true; if (sp < 0.5) return this.end(''); }
        const far = i.brake ? way : this.head(i, this.at.x, this.at.z, 9); if (!i.brake) { const v = clamp((Math.hypot(this.at.x - s.pos.x, this.at.z - s.pos.z) - 0.5) * 0.85, 0, 5); i.push = i.push && sp < v; i.brake = sp > v + 0.25; }
        if (far < LC.home && sp < 1.6) return this.end(this.did ? '' : 'nothing done');
      } else if (g.flat) { if (this.head(i, g.x, g.z, g.v) < 5 && sp > 2.4 && !this.charge) { this.pop(i, 0.16 + r() * 0.14); this.trick(0.85); this.goal = null; this.leave = true; } }
      else if (g.lip) { const d = this.head(i, g.x, g.z, g.v + 1, Math.hypot(g.x - s.pos.x, g.z - s.pos.z) > 6 ? 4 : 0); if (d < 0.7 || (d < 3 && s.pos.y > g.y - 0.3)) { this.leave = true; this.goal = null; this.plan = r() < 0.5 ? { grab: 'ndulr'[r() * 5 | 0], at: 0.05 } : null; } }
      else if (this.phase === 0) { if (this.head(i, g.x - g.dx * g.back - g.dz * g.side * 0.35, g.z - g.dz * g.back + g.dx * g.side * 0.35, Math.min(g.v, 4.2)) < 1.5) this.phase = 1; }
      else { // along it, an arm's length beside it, and up
        const along = (g.x - s.pos.x) * g.dx + (g.z - s.pos.z) * g.dz; this.head(i, g.x + g.dx * 1.5 - g.dz * g.side * 0.12, g.z + g.dz * 1.5 + g.dx * g.side * 0.12, g.v, 0);
        if (along < sp * g.early + 0.12 && along > -0.3 && sp > 2.6) { this.pop(i, 0.12 + g.up * 0.22); this.hold = 0.4 + r() * 1.1; this.plan = { rail: 'nnudlr'[r() * 6 | 0], at: 0 }; this.leave = true; } else if (along < -0.8) return this.end('missed');
      }
      if (this.charge > 0) { this.charge -= D; i.ollie = this.charge > 0; if (this.charge <= 0) this.charge = 0; }
      this.stuck = sp < 0.5 && this.t > 1.5 ? this.stuck + D : 0; if (this.stuck > 1.3) return this.end('stuck');
    } else if (s.air) {
      this.airT += D; const p = this.plan;
      if (p && p.flip && this.airT > p.at && !s.flip) { i.press = p.flip[0]; i.dir = p.flip[1]; this.plan = null; }
      if (p && p.rail) i.dir = p.rail; if (p && p.grab && this.airT > p.at) { i.dir = p.grab; i.grab = s.vel.y > -1.5; }
      if (this.airT > 2.2) return this.end('a long way down');
    } else if (s.grind) { i.steer = clamp((s.grind.bal || 0) * 4, -1, 1); if (s.grind.time > this.hold) { this.charge = this.charge > 0 ? this.charge - D : 0.2; i.ollie = this.charge > 0.02; } this.plan = null; }
    else if (s.lip) i.special = s.lip.t < 0.4;
    if (this.goal !== this.now) { this.now = this.goal; this.since = this.t; } else if (g && s.grounded && this.t - this.since > 6.5) { this.goal = this.list.shift() || null; this.phase = 0; }      // (can't get there: something else)
    const evs = step(W, s, i, D); this.t += D;
    for (const e of evs) { if (e.type === 'bail') return this.end('fell: ' + e.reason); if ((e.type === 'land' && e.air && (e.air.popped || e.air.t > 0.3)) || e.type === 'grindEnd' || e.type === 'lipEnd') { this.did++; if (this.leave) { this.leave = false; this.phase = 0; this.goal = this.list.shift() || null; } } }
    if (s.bail > 0) return this.end('fell'); if (!this.inside(s.pos.x, s.pos.z)) return this.end(`out of the park ${g ? (g.flat ? 'flat' : g.lip ? 'lip' : 'ledge' + this.phase) : this.leave ? 'flying' : 'home'}`); if (this.t > LC.longest) return this.end(`too long ${this.goal ? (this.goal.flat ? 'flat' : this.goal.lip ? 'lip' : 'ledge' + this.phase) : 'home'}`);
    if (this.t >= this.next) { this.frames.push(snapRide(s, this.t)); this.next += LC.film; }
  }
}

/** A run that was kept: how long it takes, where everything is at a moment of it, and when something was landed. */
class Kept {
  constructor(go) { this.tape = new Interp(); this.tape.buf = go.frames.map((f) => ({ ...f, t: f.t * 1000 })); this.dur = go.frames[go.frames.length - 1].t; this.did = go.did; }
  at(t) { return { ...this.tape.raw(clamp(t, 0, this.dur) * 1000), coasting: false }; }
}

/** What they wear: gear ids (progress.js), the same local every time you come to this park. */
export function wears(seed, k) {
  const pick = (list, c) => list[((hash(seed, 1, c) * list.length | 0) + k) % list.length];      // (no two of them in the same things)
  return { name: NAMES[(Math.floor(hash(seed, 7) * NAMES.length) + k * 5) % NAMES.length], color: DECKS[(Math.floor(hash(seed, 8) * DECKS.length) + k * 3) % DECKS.length],
    look: [pick(['deck-lime', 'deck-sky', 'deck-hot', 'deck-violet', 'deck-checker'], 1), pick(['wheels-white', 'wheels-black', 'wheels-red'], 2), pick(['hoodie-grey', 'hoodie-navy', 'hoodie-rust', 'hoodie-white', 'hoodie-green', 'hoodie-red', 'hoodie-black', 'hoodie-sky'], 3), pick(['pants-dark', 'pants-khaki', 'pants-denim'], 4), pick(['hat-none', 'hat-cap', 'hat-none', 'hat-beanie', 'hat-none'], 5), pick(['shoes-white', 'shoes-black'], 6), `skin-${1 + ((hash(seed, 1, 9) * 8 | 0) + k * 3) % 8}`, pick(['hair-short', 'hair-long', 'hair-curly', 'hair-buzz', 'hair-tail', 'hair-afro', 'hair-bun'], 10), pick(['dye-black', 'dye-espresso', 'dye-brown', 'dye-auburn', 'dye-blond'], 11)].join(',') };
}

export class Locals {
  /** o: { world, spot: { bounds, center, start }, poly: the park's outline where there is one, seed: of the park, n: how many } */
  constructor({ world, spot, poly = null, beds = [], seed = 1, n = LC.n }) {
    const b = spot.bounds, on = poly && poured(poly, beds), within = (x, z) => x > b[0] + 0.6 && x < b[1] - 0.6 && z > b[2] + 0.6 && z < b[3] - 0.6 && (!poly || on(x, z));
    Object.assign(this, { world, seed, inside: within, runs: [], tried: 0, go: null, said: new Map(), yaws: [], n });
    const at = { ...spot, inside: within }; this.hang = hangSpot(world, { ...at, n }) || hangSpot(world, { ...at, n: (this.n = Math.min(2, n)) }) || hangSpot(world, { ...at, n: (this.n = 1), grid: 40, clear: 1.5 });      // (an old snake run has next to no room beside it: one of them, then)
    if (!this.hang) { this.n = 0; return; }
    const h = this.hang; this.from = { x: h.x + Math.sin(h.yaw) * LC.ahead, z: h.z + Math.cos(h.yaw) * LC.ahead, yaw: h.yaw }; this.things = thingsToSkate(world, { ...at });
    this.who = [...Array(this.n)].map((_, k) => ({ ...wears(seed, k), ...standing(h, k, this.n) })); this.yaws = this.who.map((w) => w.yaw);
  }
  get ready() { return !this.n || this.runs.length >= LC.runs || this.tried >= LC.seeds; }
  /** The same number for the same park, whoever asks. */
  static seedOf(name) { let h = 7; for (const c of String(name)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return (h >>> 0) % 1e6; }
  /** Films for `ms` milliseconds at most; true while there is more to do. */
  work(ms, now = () => performance.now()) {
    const end = now() + ms;
    while (!this.ready) {
      if (!this.go) this.go = new Go(this.world, this.from, this.things, (this.seed | 0) + ++this.tried * 7919, { inside: this.inside });
      for (let i = 0; i < 24 && !this.go.done; i++) this.go.tick();
      if (this.go.done) { const g = this.go; this.go = null; if (!g.why && g.t >= LC.shortest) this.runs.push(new Kept(g)); }
      if (now() >= end) return !this.ready;
    }
    return false;
  }
  /** Whose turn it is at a moment of the clock (s), and how far in: { k, run, t } or null. */
  turn(t) { if (!this.n || !this.runs.length) return null; const i = Math.floor(t / LC.slot), run = this.runs[hash(this.seed, i, 3) * LC.runs | 0]; return run ? { k: (i + (hash(this.seed, Math.floor(i / this.n)) * this.n | 0)) % this.n, run, t: t - i * LC.slot, i } : null; }
  // one of them at a moment: standing with the rest, walking out, riding, walking back
  pose(k, t, turn = this.turn(t)) {
    const w = this.who[k], W = this.world, on = (x, z, yaw, v) => ({ pos: { x, y: W.height(x, z), z }, vel: { x: Math.sin(yaw) * v, y: 0, z: Math.cos(yaw) * v }, yaw, grounded: true, bail: 0, crouch: 0, pushPhase: 0, walk: { v, air: false, climb: 0 } });
    if (turn && turn.k === k) {
      const f = this.from, out = Math.hypot(f.x - w.x, f.z - w.z), go = out / LC.walk, e = turn.run.at(turn.run.dur).pos, back = Math.hypot(w.x - e.x, w.z - e.z), a = turn.t;
      const along = (x0, z0, x1, z1, d, L) => on(x0 + (x1 - x0) * (d / L), z0 + (z1 - z0) * (d / L), Math.atan2(x1 - x0, z1 - z0), LC.walk);
      if (a < go) return along(w.x, w.z, f.x, f.z, a * LC.walk, out); if (a < go + turn.run.dur) return { ...turn.run.at(a - go), rides: true };
      const d = (a - go - turn.run.dur - 0.5) * LC.walk; if (d < 0) { const q = turn.run.at(turn.run.dur); return { ...q, vel: { x: 0, y: 0, z: 0 }, pushPhase: 0 }; } if (d < back) return along(e.x, e.z, w.x, w.z, d, back);
    }
    return on(w.x, w.z, w.yaw, 0);
  }
  /** Everybody as render.js draws friends. me: { x, z } */
  list(t, dt, me) {
    const turn = this.turn(t), out = [];
    for (let k = 0; k < this.n; k++) {
      const w = this.who[k], s = this.pose(k, t, turn); s.time = t;
      if (s.walk && !s.walk.v) { // they look at who is riding, or at you when you come by
        const q = turn && turn.k !== k && this.pose(turn.k, t, turn), near = me && Math.hypot(me.x - w.x, me.z - w.z) < 14, at = near ? me : q && q.rides ? q.pos : null;
        const want = at ? Math.atan2(at.x - w.x, at.z - w.z) : w.yaw, off = clamp(wrapAngle(want - w.yaw), -1.1, 1.1); this.yaws[k] += wrapAngle(w.yaw + off - this.yaws[k]) * Math.min(1, dt * 2.5); s.yaw = this.yaws[k];
      } else this.yaws[k] = s.yaw;
      const b = this.said.get(k), age = b ? (t - b.at) * 1000 : 0; if (b && (age > 4000 || age < 0)) this.said.delete(k);
      out.push({ id: `~local${k}`, name: w.name, color: w.color, look: w.look, quiet: true, s, bubble: b && age >= 0 && age <= 4000 ? { n: b.n, text: b.text, age } : null });
    }
    // the others say so when one of them had a good go
    if (turn && turn.run.did > 1 && !this.told && turn.t > turn.run.dur + 1.8 && turn.t < turn.run.dur + 4) { this.told = turn.i; if (hash(this.seed, turn.i, 5) < 0.6) this.says((turn.k + 1) % this.n, 0, t, turn.i); } else if (!turn || this.told !== turn.i) this.told = 0;
    return out;
  }
  says(k, how, t, pick) { this.count = (this.count || 0) + 1; const c = CHEERS[how]; this.said.set(k, { n: this.count, text: c[(pick + k * 3) % c.length], at: t }); }
  /** You banked a line of `points` at `me`: who stands near enough cheers, one after the other. Returns how many. */
  cheer(points, me, t) {
    if (!this.n || points < LC.cheer || Math.hypot(me.x - this.hang.x, me.z - this.hang.z) > LC.near) return 0;
    const how = points >= 12000 ? 2 : points >= 4500 ? 1 : 0, turn = this.turn(t); let n = 0;
    for (let k = 0; k < this.n && n <= how; k++) { if (turn && turn.k === k && this.pose(k, t, turn).rides) continue; this.says(k, how, t + n * 0.35, Math.floor(points)); n++; }
    return n;
  }
}
