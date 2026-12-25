// A line you can skate behind. While you ride, the last half minute is kept; when a line is banked it is cut out, from
// a run-up before its first trick to the roll-away after its last, and written as a few hundred letters: short enough
// for a link. Whoever opens it stands at the start of that line, its skater rolls off just ahead, and they try to beat
// it. Your own best line at every park is kept the same way. Pure (tests/ghostline.accuracy.test.js); main.js skates it.
import { Interp, poseKey } from './net/state.js';

export const GL = { keep: 34, every: 1 / 20, lead: 2.6, reach: 6, tail: 1.1, longest: 30, jump: 5, least: 1000, most: 400000, link: 1500, ahead: 0.55, gap: 3, aside: 1.3, places: 40 };
//  s kept; s between two kept frames; s of run-up before the first trick is done (looked for up to `reach` back); s after
//  the last; s at most; m between two frames that is no riding; points worth keeping; points anybody lands; letters in a
//  link; s the ghost is ahead of you at least, more until it is so many m; m you stand to one side of the line, to see its skater past yourself; parks your best line is kept for

// ---------- keeping ----------
const TURN = Math.PI * 2, clean = (v, n) => String(v ?? '').replace(/[^\x20-\x7e]/g, '').trim().slice(0, n);
export class LineTape {
  constructor() { this.clear(); }
  clear() { this.f = []; this.key = ''; this.prev = null; this.first = 0; this.last = 0; this.n = 0; }
  // every frame you ride: f a frame of replay.js (kept, not copied), n: tricks in the line so far
  push(f, n = 0) {
    const L = this.f, end = L[L.length - 1]; if (end && f.t <= end.t) return;
    if (n > this.n) { this.last = f.t; if (!this.n) this.first = f.t; } this.n = n;
    const key = poseKey(f), turn = this.prev && key !== this.key; if (turn && this.prev !== end) L.push(this.prev);
    if (!L.length || turn || f.t - L[L.length - 1].t >= GL.every) L.push(f);
    this.key = key; this.prev = f; let k = 0; while (k < L.length - 1 && f.t - L[k].t > GL.keep) k++; if (k > 60) L.splice(0, k);
  }
  /** The line that was just banked, as frames ({ t from 0 }), or null when it can't be skated behind. */
  cut() {
    const L = this.f, to = this.last + GL.tail; let e = L.length - 1; while (e > 0 && L[e].t > to) e--; if (e < 5 || !this.first) return null;
    // where to start from: rolling on the ground, nothing going on, long enough before the first trick was done
    const calm = (f) => f.grounded && !f.grind && !f.manual && !f.lip && !f.powerslide && !f.walk && !f.tow && f.bail <= 0; let i = e; while (i > 0 && L[i].t > this.first - GL.lead) i--;
    let b = -1; for (let k = i; k >= 0 && L[k].t > this.first - GL.lead - GL.reach; k--) if (calm(L[k])) { b = k; break; }
    if (b < 0) for (let k = i; k < e && L[k].t < this.first; k++) if (calm(L[k])) { b = k; break; }
    // (stood still there: from where you were rolling, if that was before the trick)
    const v = (f) => Math.hypot(f.vel.x, f.vel.z); if (b >= 0 && v(L[b]) < 2) for (let k = b + 1; k < e && L[k].t < this.first - 0.7; k++) if (calm(L[k]) && v(L[k]) >= 2) { b = k; break; }
    if (b < 0 || L[e].t - L[b].t > GL.longest || L[e].t - L[b].t < 1) return null;
    const out = L.slice(b, e + 1); for (let k = 0; k < out.length; k++) { if (out[k].walk || out[k].bail > 0) return null; if (k && Math.hypot(out[k].pos.x - out[k - 1].pos.x, out[k].pos.z - out[k - 1].pos.z) > GL.jump) return null; }
    return out.map((f) => ({ ...f, t: f.t - L[b].t }));
  }
}

// ---------- writing ----------
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', B64 = new Map([...A64].map((c, i) => [c, i]));
class Out {
  constructor() { this.b = []; this.names = []; }
  byte(v) { this.b.push(v & 255); }
  u(v) { v = Math.max(0, Math.round(v)); while (v > 127) { this.b.push((v % 128) | 128); v = Math.floor(v / 128); } this.b.push(v); }
  i(v) { v = Math.round(v); this.u(v < 0 ? -v * 2 - 1 : v * 2); }
  text(t) { this.u(t.length); for (const c of t) this.b.push(c.charCodeAt(0)); }
  name(t) { t = clean(t, 24); const k = this.names.indexOf(t); if (k >= 0) return this.u(k); this.u(this.names.length); this.names.push(t); this.text(t); }
  end() { const b = this.b, s = sum(b, b.length); b.push(s & 255, s >> 8); let o = ''; for (let i = 0; i < b.length; i += 3) { const v = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0); o += A64[v >> 18] + A64[(v >> 12) & 63] + (i + 1 < b.length ? A64[(v >> 6) & 63] : '') + (i + 2 < b.length ? A64[v & 63] : ''); } return o; }
}
class In {
  constructor(t) { const b = []; let v = 0, n = 0; for (const c of t) { const k = B64.get(c); if (k === undefined) throw new Error('letter'); v = ((v << 6) | k) & 0xffffff; n += 6; if (n >= 8) { n -= 8; b.push((v >> n) & 255); } } this.n = b.length - 2; if (this.n < 8 || (v & ((1 << n) - 1)) || sum(b, this.n) !== (b[this.n] | (b[this.n + 1] << 8))) throw new Error('cut off'); this.b = b; this.k = 0; this.names = []; }
  byte() { if (this.k >= this.n) throw new Error('short'); return this.b[this.k++]; }
  u() { let v = 0, m = 1; for (let i = 0; i < 6; i++) { const b = this.byte(); v += (b & 127) * m; if (b < 128) return v; m *= 128; } throw new Error('long'); }
  i() { const v = this.u(); return v % 2 ? -(v + 1) / 2 : v / 2; }
  text(most) { const n = this.u(); if (n > most) throw new Error('text'); let t = ''; for (let i = 0; i < n; i++) t += String.fromCharCode(this.byte()); return clean(t, most); }
  name() { const k = this.u(); if (k < this.names.length) return this.names[k]; if (k > this.names.length || k > 200) throw new Error('name'); const t = this.text(24); this.names.push(t); return t; }
}
const sum = (b, n) => { let x = 1, y = 0; for (let i = 0; i < n; i++) { x = (x + b[i]) % 251; y = (y + x) % 241; } return x | (y << 8); };

const YAW = 512, TICK = 200;                                   // steps in a full turn; steps in a second
const F = { ground: 1, bail: 2, fakie: 4, grab: 8, lip: 16, grind: 32, manual: 64, flip: 128, same: 256, slide: 512, hippie: 1024, tow: 2048, board: 4096, right: 8192, save: 16384 };
const mid = Interp.prototype.blend, wrap = (a) => { a %= TURN; return a > Math.PI ? a - TURN : a < -Math.PI ? a + TURN : a; };
// a frame as it is once written and read again, which is what the next one is measured from
function round(f) {
  return { ...f, q: Math.round(f.t * TICK), t: Math.round(f.t * TICK) / TICK * 1000, pos: { x: Math.round(f.pos.x * 100) / 100, y: Math.round(f.pos.y * 100) / 100, z: Math.round(f.pos.z * 100) / 100 }, vel: { x: Math.round(f.vel.x * 10) / 10, y: Math.round(f.vel.y * 10) / 10, z: Math.round(f.vel.z * 10) / 10 }, crouch: Math.round(Math.min(1, Math.max(0, f.crouch || 0)) * 15) / 15 };
}
// which frames to write: from each, as far on as riding from the one to the other comes out where you were
function pick(R, off) {
  const out = [0]; for (let i = 0; i < R.length - 1;) {
    let j = i + 1; const key = poseKey(R[i]);
    for (let m = i + 2; m < R.length && R[m].t - R[i].t <= 700 && R[m].q > R[i].q; m++) {
      if (poseKey(R[m - 1]) !== key || poseKey(R[m]) !== key) break; let ok = true;
      for (let k = i + 1; k < m && ok; k++) { const p = mid(R[i], R[m], R[k].t), q = R[k]; ok = Math.hypot(p.pos.x - q.pos.x, p.pos.y - q.pos.y, p.pos.z - q.pos.z) < off && Math.abs(wrap(p.yaw - q.yaw)) < off * 1.6 && Math.abs((p.crouch || 0) - (q.crouch || 0)) < 0.25; }
      if (!ok) break; j = m;
    }
    while (j < R.length - 1 && R[j].q <= R[i].q) j++; if (R[j].q <= R[i].q) break; out.push(j); i = j;
  }
  return out;
}
/** frames (from LineTape.cut) and whose they are -> text for a link. ground: the height of the ground under its start. */
export function writeLine(frames, { value, name = '', color = '#58c4ff', look = '', ground = 0, count = 1, grav = 1 }) {
  if (!frames || frames.length < 2) return ''; const R = frames.map(round);
  for (const off of [0.05, 0.08, 0.13, 0.2]) {
    const K = pick(R, off), o = new Out(); o.byte(1); o.u(Math.min(GL.most, value)); o.u(count); const c = parseInt(String(color).slice(1), 16) || 0; o.byte(c >> 16); o.byte(c >> 8); o.byte(c); o.text(clean(name, 16)); o.text(clean(look, 80)); o.i(ground * 100); o.u(grav * 20); o.u(K.length);
    let p = { q: 0, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, y: 0, flip: null };
    for (const k of K) {
      const f = R[k], dt = (f.q - p.q) / TICK, same = f.flip && p.flip && f.flip.spec === p.flip.spec && f.flip.t >= p.flip.t, ps = f.powerslide;
      const y = Math.round(f.yaw / TURN * YAW), bits = (f.grounded ? F.ground : 0) | (f.bail > 0 ? F.bail : 0) | (f.switchStance ? F.fakie : 0) | (f.grab ? F.grab : 0) | (f.lip ? F.lip : 0) | (f.grind ? F.grind : 0) | (f.manual ? F.manual : 0) | (f.flip ? F.flip : 0) | (same ? F.same : 0) | (ps ? F.slide : 0) | (f.air && f.air.hippie && !f.grounded ? F.hippie : 0) | (f.tow ? F.tow : 0) | (f.grind && f.grind.kind === 'slide' ? F.board : 0) | (ps && ps.side > 0 ? F.right : 0) | (ps && ps.save ? F.save : 0);
      o.u(f.q - p.q); o.u(bits); for (const a of ['x', 'y', 'z']) { o.i((f.pos[a] - p.pos[a] - p.vel[a] * dt) * 100); o.i((f.vel[a] - p.vel[a]) * 10); }
      let dy = (y - p.y) % YAW; if (dy > YAW / 2) dy -= YAW; if (dy < -YAW / 2) dy += YAW; o.i(dy); o.byte((Math.round(f.crouch * 15) << 4) | (f.pushPhase > 0 ? 1 + Math.round(Math.min(1, f.pushPhase) * 14) : 0));
      if (f.grind) { o.name(f.grind.name); o.i((f.grind.bal || 0) * 20); } if (f.manual) { o.name(f.manual.name); o.i((f.manual.bal || 0) * 20); } if (f.grab) o.name(f.grab.name || ''); if (f.lip) o.name(f.lip.name || ''); if (ps) o.u((ps.time || 0) * 20);
      if (f.flip) { o.u(f.flip.t * 100); if (!same) { const n = f.flip.spec.anim || {}, r = n.arc || {}; o.name(f.flip.spec.name || ''); o.u((f.flip.dur || 0.5) * 100); for (const v of [n.roll, n.yaw, n.pitch, r.roll, r.pitch]) o.i((v || 0) * 100); } }
      p = { q: f.q, pos: f.pos, vel: f.vel, y, flip: f.flip };
    }
    const t = o.end(); if (t.length <= GL.link) return t;
  }
  return '';
}
/** The text back as a line: { value, count, name, color, look, ground, dur (s), frames }, or null when it is no good. */
export function readLine(text) {
  try {
    if (typeof text !== 'string' || text.length > GL.link || text.length < 40) return null; const i = new In(text); if (i.byte() !== 1) return null;
    const value = i.u(), count = i.u(), color = '#' + ((i.byte() << 16) | (i.byte() << 8) | i.byte()).toString(16).padStart(6, '0'), name = i.text(16), look = i.text(80), ground = i.i() / 100, grav = i.u() / 20, n = i.u(); if (value < 1 || value > GL.most || n < 2 || n > 700 || !(grav > 0.05 && grav <= 2)) return null;
    const frames = []; let p = { q: 0, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, y: 0, flip: null };
    for (let k = 0; k < n; k++) {
      const q = p.q + i.u(), dt = (q - p.q) / TICK, b = i.u(), pos = {}, vel = {}; for (const a of ['x', 'y', 'z']) { pos[a] = Math.round((p.pos[a] + p.vel[a] * dt) * 100 + i.i()) / 100; vel[a] = Math.round(p.vel[a] * 10 + i.i()) / 10; if (Math.abs(pos[a]) > 6000 || Math.abs(vel[a]) > 90) return null; }
      const y = p.y + i.i(), cp = i.byte(), f = { t: q / TICK * 1000, q, pos, vel, yaw: wrap(y / YAW * TURN), grounded: !!(b & F.ground), bail: b & F.bail ? 1 : 0, switchStance: !!(b & F.fakie), crouch: (cp >> 4) / 15, pushPhase: cp & 15 ? ((cp & 15) - 1) / 14 || 0.01 : 0, walk: null, air: b & F.hippie ? { hippie: true, t: 0.3 } : null, tow: b & F.tow ? { t: 1 } : null, grind: null, manual: null, grab: null, lip: null, powerslide: null, flip: null, grav };
      if (b & F.grind) f.grind = { name: i.name(), kind: b & F.board ? 'slide' : 'straight', bal: i.i() / 20 }; if (b & F.manual) f.manual = { name: i.name(), bal: i.i() / 20 }; if (b & F.grab) { const g = i.name(); f.grab = g ? { name: g } : {}; } if (b & F.lip) f.lip = { name: i.name() }; if (b & F.slide) f.powerslide = { side: b & F.right ? 1 : -1, save: !!(b & F.save), time: i.u() / 20 };
      if (b & F.flip) { const t = i.u() / 100; if (b & F.same) { if (!p.flip) return null; f.flip = { ...p.flip, t }; } else { const nm = i.name(), dur = Math.max(0.05, i.u() / 100), [r, w, c, ar, ac] = [i.i(), i.i(), i.i(), i.i(), i.i()].map((v) => v / 100); f.flip = { t, dur, spec: { name: nm || undefined, anim: { roll: r, yaw: w, pitch: c, arc: { roll: ar, pitch: ac } } } }; } }
      if (k && q <= p.q) return null; frames.push(f); p = { q, pos, vel, y, flip: f.flip };
    }
    const dur = frames[n - 1].t / 1000; if (dur > GL.longest + 1 || dur < 0.5) return null;
    return { value, count, name, color, look, ground, dur, frames };
  } catch { return null; }
}

// ---------- skating behind it ----------
/** How it went: { won, text }. */
export function verdict(line, mine, fmt = String) {
  const who = line.mine ? 'your best' : `${line.name || 'Their'}${line.name ? '\'s line' : ' line'}`;
  if (mine > line.value) return { won: true, text: line.mine ? `New best line: ${fmt(mine)}` : `You beat ${who} by ${fmt(mine - line.value)}` };
  return { won: false, text: mine > 0 ? `${fmt(line.value - mine)} short of ${who}` : line.mine ? `Your best is ${fmt(line.value)}` : `${line.name || 'They'} got ${fmt(line.value)}` };
}
export class Behind {
  // line: from readLine; world: what is skated (its ground may be a hand higher or lower than where the line was made)
  constructor(line, world) {
    this.line = line; this.world = world; const p = line.frames[0].pos, off = world.height(p.x, p.z) - line.ground; this.off = Math.abs(off) < 2.5 ? off : 0;
    this.tape = new Interp(); this.tape.buf = line.frames; this.t = 0; this.on = false; this.mine = 0; this.ahead = GL.ahead;
    while (this.ahead < 1.6 && Math.hypot(this.at(this.ahead).pos.x - p.x, this.at(this.ahead).pos.z - p.z) < GL.gap) this.ahead += 0.05; this.over = false; this.result = null;
  }
  get start() {
    const f = this.line.frames[0], v = Math.hypot(f.vel.x, f.vel.z), yaw = v > 0.5 ? Math.atan2(f.vel.x, f.vel.z) : f.yaw, dx = Math.sin(yaw), dz = Math.cos(yaw), W = this.world;
    // to the left of it, or the right, where that is as open and as level as the line itself for the first few metres
    let k = 0; for (const s of [GL.aside, -GL.aside]) if (!k && [0, 1, 2, 3.5, 5].every((d) => [1, 1.4].every((e) => { const x = f.pos.x + dx * d, z = f.pos.z + dz * d; return Math.abs(W.height(x + dz * s * e, z - dx * s * e) - W.height(x, z)) < 0.12; }))) k = s;
    return { x: f.pos.x + dz * k, z: f.pos.z - dx * k, yaw, speed: Math.min(12, v), fakie: f.switchStance };
  }
  /** The skater of the line, t seconds in: a state to draw. */
  at(t) { const f = this.tape.raw(Math.max(0, Math.min(this.line.dur, t)) * 1000); return { ...f, pos: { x: f.pos.x, y: f.pos.y + this.off, z: f.pos.z }, coasting: false }; }
  // go: rolling (not held at the start). The ghost has its head start already as you stand there
  tick(dt, go) { if (go) { this.on = true; this.t += dt; } return this.t + this.ahead; }
  get gone() { return this.t + this.ahead > this.line.dur + 0.6; }
  // a line of yours was banked, or lost
  banked(v) { if (!this.over && this.t > 0.3) this.mine = Math.max(this.mine, v); return this.settle(true); }
  // it is over once the ghost is home and you have nothing going; done: you just banked (or slammed)
  settle(done, going = false) {
    if (this.over || !this.on) return null; if (!(this.mine > this.line.value || (this.gone && !going && (done || this.t > this.line.dur + 2.5)))) return null;
    this.over = true; return (this.result = { won: this.mine > this.line.value, mine: this.mine });
  }
}

// ---------- your best at every park ----------
/** all: { park: [value, text, pieces it was skated with] } in the order they were made. Returns the new one when this line is better, else null. */
export function keepBest(all, park, value, text, pieces = '') {
  if (!park || !text || value < GL.least || value > GL.most || (all[park] && all[park][0] >= value)) return null;
  const out = { ...all }; delete out[park]; out[park] = [Math.round(value), text, ...(pieces ? [pieces] : [])]; const ks = Object.keys(out); while (ks.length > GL.places) delete out[ks.shift()]; return out;
}
