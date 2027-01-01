// Playing S.K.A.T.E. against a rival (rivals.js) with the rules a party plays by (net/skate.js). No clock. When it is
// their go you see them skate it: their own set is one filmed on that map (rivaltakes.js); a trick of yours they match is
// your own ride, skated again by them; and a miss is the same ride up to where it goes wrong, then a slam on the real
// physics. Loaded when a game starts. Pure but for chance (rnd): main.js draws it and says what it wants said.
import { newGame, report, expire, judge, describe, trickKey, letters, player, setter, goes, WORD } from './net/skate.js';
import { chance, partsOf, starsFor } from './rivals.js';
import { readLine } from './ghostline.js';
import { Interp } from './net/state.js';
import { createSkater, placeSkater, step, knock, emptyInput } from './physics.js';
import { snapRide } from './replay.js';

export const ME = 'me', GHOST = '~rival';
export const DU = { lead: 1.9, tail: 1, jump: 3, think: 1.3, after: 0.9, show: 3.4, slam: 1.5, keep: 14, every: 1 / 30, fresh: 1.6, blind: 1.4 };
//  s of run-up before a trick, and of rolling away after it; m between two frames that is no riding; s before they drop in;
//  s their go stays on screen once it is over; s a letter is shown; s a slam lasts; s of your ride kept, and between two
//  frames of it; s after their set in which a trick of yours was under way already; s a go takes that can't be shown

const calm = (f) => f.grounded && !f.grind && !f.manual && !f.lip && !f.powerslide && !f.walk && !f.tow && !(f.bail > 0);
/** One trick out of a ride: L its frames ({ t in s }), at when it was landed. From the run-up to the roll-away, t from 0,
 *  with .at (when it is landed) and .from (when it began, on the clock of the ride), or null when there is too little of it. */
export function cutTrick(L, at) {
  let i = -1; for (let k = L.length - 1; k >= 0; k--) if (L[k].t <= at + 1e-6) { i = k; break; } if (i < 2) return null;
  const broken = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) > DU.jump || b.t - a.t > 0.3 || a.t >= b.t;
  let e = i; while (e < L.length - 1 && L[e + 1].t <= at + DU.tail && !(L[e + 1].bail > 0) && !L[e + 1].walk && !broken(L[e], L[e + 1])) e++;
  // back to the last time the wheels were on the ground, then along the run-up
  let b = i; while (b > 0 && (!calm(L[b]) || at - L[b].t < 0.12) && !broken(L[b - 1], L[b]) && !L[b - 1].walk && !(L[b - 1].bail > 0)) b--;
  const pop = L[b].t; while (b > 0 && calm(L[b - 1]) && !broken(L[b - 1], L[b]) && pop - L[b - 1].t < DU.lead) b--;
  if (L[e].t - L[b].t < 0.5 || L[e].t - L[b].t > 20) return null;
  const out = L.slice(b, e + 1).map((f) => ({ ...f, t: f.t - L[b].t })); out.at = at - L[b].t; out.from = L[b].t; return out;
}
/** The same go, missed: as it was until the trick comes down (or half-way along a grind), then a slam. frames: t in s. */
export function spoil(frames, at, world) {
  let i = 0; while (i < frames.length - 1 && frames[i + 1].t <= at + 1e-6) i++;
  while (i > 1 && calm(frames[i])) i--;
  const held = (f) => f.grind || f.lip || f.manual; if (held(frames[i])) { let a = i; while (a > 1 && held(frames[a - 1])) a--; i = Math.min(i, a + Math.ceil((i - a) * 0.45)); }
  const f = frames[i], out = frames.slice(0, i + 1), s = createSkater(world, { x: f.pos.x, z: f.pos.z, yaw: f.yaw });
  placeSkater(world, s, { x: f.pos.x, y: f.pos.y + 0.5, z: f.pos.z, yaw: f.yaw }); const ground = s.pos.y; s.pos = { x: f.pos.x, y: Math.max(ground, f.pos.y), z: f.pos.z }; s.grounded = s.pos.y - ground < 0.05;
  knock(s, 'slam', f.vel); if (!s.grounded) s.vel.y = Math.min(0, f.vel.y || 0);
  for (let t = 0, next = 0; t < DU.slam - 0.02; t += 1 / 120) { step(world, s, emptyInput(), 1 / 120); if (t >= next) { out.push(snapRide(s, f.t + t + 1 / 120)); next += 1 / 30; } }
  out.at = f.t; return out;
}
// frames with t in s -> something to play
class Take {
  constructor(frames) { this.tape = new Interp(); this.tape.buf = frames.map((f) => ({ ...f, t: f.t * 1000 })); this.dur = frames[frames.length - 1].t; this.start = frames[0]; }
  at(t) { return { ...this.tape.raw(Math.max(0, Math.min(this.dur, t)) * 1000), coasting: false }; }
}
/** A filmed trick: { name, at, frames }, or null. */
export function filmed(takes, rival, name) {
  const e = ((takes || {})[rival.id] || {})[name], l = e && readLine(e[2]); if (!l) return null;
  return { name: e[0], at: e[1], frames: l.frames.map((f) => ({ ...f, t: f.t / 1000 })) };
}

export class Duel {
  /** o: { rival, world, takes, start: where you begin, first: 'me' | rival id, rnd, say({ text, kind }) } */
  constructor({ rival, world, takes, start, first = ME, rnd = Math.random, say = () => {} }) {
    Object.assign(this, { rival, world, takes, rnd, say });
    this.g = newGame([{ id: ME, name: 'You' }, { id: rival.id, name: rival.name }]); if (first !== ME) this.g.turn = 1;
    this.tape = []; this.t = 0; this.wait = null; this.go = null; this.landed = null; this.show = null; this.stood = this.beside(start); this.bubble = null; this.bn = 0; this.since = 0; this.turn();
    this.talk(rival.line, 5);
  }
  get over() { return this.g.phase === 'over'; }
  get won() { return this.over && !player(this.g, ME).out; }
  get stars() { return this.won ? starsFor(player(this.g, ME).l) : 0; }
  /** Is there something to watch: their go, and a moment after. */
  get filming() { return !!(this.go && this.go.take); }
  get mine() { return this.g.phase === 'set' || this.g.phase === 'match' ? (setter(this.g).id === ME) === (this.g.phase === 'set') : false; }
  // a few metres from where you start, to one side of your way, on ground as high as yours, looking at you
  beside(p) {
    const W = this.world, h = W.height(p.x, p.z); let best = null;
    for (const [d, a] of [[4.5, 0.5], [4.5, -0.5], [3.5, 0.7], [3.5, -0.7], [2.4, 1.2], [2.4, -1.2], [2, 1.9], [2, -1.9], [2, 2.8]]) { const x = p.x + Math.sin(p.yaw + a) * d, z = p.z + Math.cos(p.yaw + a) * d, y = W.height(x, z), off = Math.abs(y - h); if (!best || off < best.off - 0.05) best = { off, x, y, z, yaw: Math.atan2(p.x - x, p.z - z) }; }
    return { pos: { x: best.x, y: best.y, z: best.z }, vel: { x: 0, y: 0, z: 0 }, yaw: best.yaw, grounded: true, bail: 0, crouch: 0, pushPhase: 0, switchStance: false, flip: null, grab: null, grind: null, manual: null, lip: null, air: null };
  }
  talk(text, secs = 3) { this.bubble = { text, n: ++this.bn, until: this.t + secs }; }

  // ---- you ----
  /** Every frame you ride: f a frame of replay.js. */
  ride(f) {
    const L = this.tape, e = L[L.length - 1]; if (e && f.t <= e.t) return; if (e && f.t - e.t < DU.every && f.grounded === e.grounded && !f.grind === !e.grind && !(f.bail > 0) === !(e.bail > 0)) return;
    L.push(f); this.now = f.t; let k = 0; while (k < L.length - 1 && f.t - L[k].t > DU.keep) k++; if (k > 60) L.splice(0, k);
  }
  /** A trick you landed or a slam, as main.js tells a party. */
  skate(kind, name, { approach, tried } = {}) {
    const v = judge(this.g, ME, kind, name, { approach, tried, fresh: this.t - this.since < DU.fresh }); if (!v) return false;
    if (v.used) { this.say({ text: `${v.used} is used up. Set something new.`, kind: 'bad' }); return false; }
    const was = this.g, next = report(was, ME, was.n, was.tries[ME] || 0, v.kind, v.name); if (!next) return false;
    if (was.phase === 'set' && v.kind === 'land') this.landed = { at: this.now ?? 0, name: v.name };
    // (one go left of two: the trick stands, and so do you)
    if (next.n === was.n) this.say({ text: 'Last go', kind: 'bad' });
    this.to(next); return true;
  }

  // ---- the game moves on ----
  to(g) { const n = this.g.n; this.g = g; if (g.n !== n) this.turn(); }
  turn() {
    const g = this.g, R = this.rival; this.since = this.t; this.wait = null; this.show = null;
    if (g.phase === 'show') {
      this.show = DU.show; const m = g.msg, me = player(g, ME), rv = player(g, R.id);
      if (m.kind === 'match') {
        if (m.miss.includes(ME)) { this.say({ text: `${letters(me.l)} · ${m.trick}`, kind: 'bad', sound: 'letter' }); this.talk(me.l === WORD.length - 1 ? 'One more.' : `That's ${WORD[me.l - 1] === 'A' || WORD[me.l - 1] === 'E' || WORD[me.l - 1] === 'S' ? 'an' : 'a'} ${WORD[me.l - 1]}.`); }
        else if (m.miss.includes(R.id)) { this.say({ text: `${R.name} takes ${/[AES]/.test(WORD[rv.l - 1]) ? 'an' : 'a'} ${WORD[rv.l - 1]}`, kind: 'good', sound: 'goal' }); this.talk(rv.l === WORD.length - 1 ? 'Last letter. Fine.' : 'Hate that one.'); }
        else if (m.by === ME) { this.say({ text: `${R.name} matched it`, kind: '' }); this.talk('Easy.'); } else this.say({ text: 'Matched', kind: 'good', sound: 'goal' });
      } else this.say({ text: m.by === ME ? `You missed the set. ${R.name} sets` : `${R.name} missed the set. Your set`, kind: m.by === ME ? 'bad' : 'good' });
    } else if (g.phase === 'over') { this.say({ text: this.won ? `You beat ${R.name}` : `${R.name} wins`, kind: this.won ? 'good' : 'bad', sound: this.won ? 'goal' : 'letter' }); this.talk(this.won ? 'Good game. For real.' : 'Come back any time.', 6); }
    else if (!this.mine) this.wait = DU.think;
    else if (g.phase === 'match') this.say({ text: `Match it: ${g.trick}`, kind: 'good' }); else if (g.n > 1) this.say({ text: 'Your set: land any trick', kind: 'good' });
  }
  // what they try, and how it goes
  plan() {
    const g = this.g, R = this.rival, W = this.world;
    if (g.phase === 'set') {
      // (all of it used up: their own tricks count again, or nobody would ever set anything)
      let left = R.bag.filter((n) => !g.used.includes(trickKey(n))); if (!left.length) { const own = R.bag.map(trickKey); this.g = { ...g, used: g.used.filter((k) => !own.includes(k)) }; left = R.bag.slice(); this.talk('From the top, then.'); }
      // behind, they go for what is hardest for you; ahead, for what they like
      const down = player(g, R.id).l - player(g, ME).l, pts = (n) => partsOf(n).pts; left.sort((a, b) => pts(a) - pts(b));
      const k = Math.max(0, Math.min(left.length - 1, Math.floor((this.rnd() * 0.75 + Math.max(0, Math.min(0.25, down * 0.08))) * left.length))), name = left[k], ok = this.rnd() < R.sure, f = filmed(this.takes, R, name);
      return { kind: ok ? 'land' : 'miss', name, take: f && new Take(ok ? f.frames : spoil(f.frames, f.at, W)) };
    }
    const ok = this.rnd() < chance(R, g.trick), c = this.landed && cutTrick(this.tape, this.landed.at);
    return { kind: ok ? 'land' : 'miss', name: g.trick, take: c && new Take(ok ? c : spoil(c, c.at, W)) };
  }
  // (they wait while you are in the air or down, but not for ever)
  /** Each frame; s: you. Returns the rival to draw: a ghost as the crew's riders are. */
  tick(dt, s = null) {
    this.t += dt; const g = this.g, busy = !!s && (!s.grounded || !!s.grind || !!s.lip || s.bail > 0) && this.t - this.since < 6;
    if (this.show != null && (this.show -= dt) <= 0 && !this.go) { this.show = null; this.to(expire(g)); }
    else if (this.wait != null && !this.mine && (this.wait -= dt) <= 0 && !busy) { this.wait = null; this.go = { ...this.plan(), t: 0, told: false }; }
    const o = this.go;
    if (o) {
      o.t += dt; const dur = o.take ? o.take.dur : DU.blind;
      if (!o.told && o.t >= dur) { o.told = true; const k = this.g.tries[this.rival.id] || 0, next = report(this.g, this.rival.id, this.g.n, k, o.kind, o.name || null); if (o.take) { const e = o.take.at(dur); this.stood = { ...e, vel: { x: 0, y: 0, z: 0 }, pushPhase: 0, bail: 0, crouch: 0, grounded: true, flip: null, grab: null, grind: null, manual: null, lip: null, air: null }; } const same = next && next.n === this.g.n; if (next) this.to(next); if (same) this.wait = DU.think; }
      if (o.told && o.t >= dur + DU.after) this.go = null;
    }
    if (this.bubble && this.t > this.bubble.until) this.bubble = null;
    return { id: GHOST, name: this.rival.name, color: this.rival.color, look: this.rival.look, bubble: this.bubble, s: this.pose() };
  }
  pose() { const o = this.go; if (o && o.take && !(o.told && o.kind === 'miss' && o.t > o.take.dur)) return o.take.at(Math.min(o.t, o.take.dur)); return this.stood; }
  /** See the trick you have to match once more. */
  again() { if (this.g.phase !== 'match' || !this.mine || this.go) return false; const f = filmed(this.takes, this.rival, this.set()); if (!f) return false; this.go = { kind: 'again', name: this.g.trick, take: new Take(f.frames), t: 0, told: true }; this.go.t = 0; return true; }
  set() { const k = trickKey(this.g.trick); return this.rival.bag.find((n) => trickKey(n) === k) || ''; }
  /** What the bar says (net/skate.js describe), in words for two. */
  says() {
    const g = this.g, R = this.rival, d = describe(g, ME), last = goes(player(g, R.id)) - (g.tries[R.id] || 0);
    if (g.phase === 'over') return { ...d, note: this.won ? 'Well skated' : 'Play again?' };
    if (g.phase === 'set' && !d.go) return { ...d, trick: this.go && this.go.take ? this.go.name : '', note: 'Watch: you have to match it' };
    if (g.phase === 'match' && !d.go) return { ...d, head: `${R.name}'s go`, note: goes(player(g, R.id)) > 1 ? (last > 1 ? 'Two goes: the next letter is the last' : 'Last go') : `You landed it. Can ${R.name}?` };
    return d;
  }
  /** How the trick to match is done: the moves of the trick book in it. */
  how() { return this.g.phase === 'match' && this.mine ? partsOf(this.g.trick) : null; }
}
