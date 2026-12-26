// Story mode's rules: what a mission's step asks for, when it is met or missed, what opens next, and the
// save. Pure (no DOM, no three.js); tested in tests/story.accuracy.test.js. The words, places and people
// are in chapter1.js, the glue to the game in game.js.
import { trickMatches } from '../daily.js';
import { track, at } from '../drive.js';
import { rounded } from './chalk.js';
import { atPiece, kitById, read, write } from '../pieces.js';
import { TOWNS, townOf } from './towns.js';
import { floodOn } from '../flood.js';
import { DYNAMO } from '../dynamo.js';

// ---------- what a step can ask for ----------
//   talk   { who }                       speak to somebody
//   go     { to: [x, z], r }             get there
//   get    { items: [[x, z, y?], ...] }  pick things up, any order (y: up on a bridge, that high)
//   gates  { pts: [[x, z, r?, y?]...] }  through each in turn (fly: true checks the height too)
//   race   { pts, rival: { who, v } }    the same, before the rival gets to the end
//   follow { pts, lead: { who, v }, r, lose }  stay within r metres of somebody all the way (out of reach for `lose` s: they're gone)
//   follow { ..., hold: n }              hold on behind them for n seconds in all, before they get to the end
// (a rival or a lead with a `long` is a bus that many metres long: it takes corners wide)
//   trick  { list: [name...] | name, n } land each once, or one of them n times
//   line   { count | points }            one banked line
//   score  { n }                         points banked since the step began
//   air    { h, n }                      land n airs at least h metres up
//   air    { brow: s, n }                ...or leave the ground n times without an ollie, for s seconds or more: over the brow of a hill
//   wake   { pts: [[x, z], ...] }        roll under each of those street lamps, any order, with your wheels shining (dynamo.js)
//   build  { k, zone, name }             put that piece (pieces.js) down there, wherever and whichever way round you like. It stays
// (`flood` { z0, v, near, deep }, on a step: the river comes down behind you, flood.js, from z0 at the start; it catches you, you've missed it)
// (`keep`, on a step: the light on your board may be out for that many seconds in a row, then you've missed it)
// (`rain`, on a step, a mission or a whole chapter: how hard it rains meanwhile, 0 to 1. The nearest one counts)
// (a mission's `meet` { id: [x, z] }: where people wait while it is the next one up)
// (`cut` { x, z, yaw }: you are put there, behind a fade, when that step begins)
// (a mission's `mood`: the light it is played in, whatever the city's own is)
// (a mission's `town`: the one it is in, towns.js; the 24 goes there. `board`: what is said as you get on it for that one)
// (`reel`: a name for the take, on a step: Pim's camera runs while you skate it, reel.js)
// and any of: with [[who, from gate n]...] (they ride with you), place { id: [x, z] } (who stands somewhere else meanwhile), zone (the id of a spot or a street spot: only there), time (seconds), slip (seconds a slam costs), start { x, z, yaw }
export const GROUPS = {
  '@rail': /grind|50-50|5-0|overcrook|hurricane|boardslide|noseslide|tailslide|lipslide|bluntslide|darkslide|primo/i,
  '@coping': /coping|rock to fakie|stall|disaster|blunt to fakie/i,
  '@stairs': /^(down|up) \d+ stairs/i, '@table': /^over a lunch table/i, '@gap': / gap$/i, '@plant': /invert|andrecht|eggplant|ho-ho/i, '@slappy': /^slappy/i, '@wallplant': /wallplant/i,
  '@hippie': /^hippie jump/i, '@bar': /^over a rail/i,
  '@bench': /^over a bench/i,
  '@flat': /^(one-foot manual|casper|railstand|handstand|space walk)/i, '@pivot': /^pivot/i,
  '@natas': /^natas spin/i, '@natas720': /^natas spin (720|900|1\d{3})/i,
};
export const GROUP_LABEL = { '@flat': 'Any flatland trick', '@pivot': 'A pivot', '@rail': 'Any grind or slide', '@coping': 'Any coping trick', '@flip': 'Any flip', '@stairs': 'Any stairs', '@table': 'A lunch table', '@gap': 'Any gap', '@plant': 'Any handplant', '@slappy': 'A slappy', '@wallplant': 'A wallplant', '@hippie': 'A hippie jump', '@bar': 'A rail', '@bench': 'Over a bench', '@natas': 'A hydrant spin', '@natas720': 'Twice round on a hydrant' };
export function meets(trick, goal) {
  if (goal === '@flip') return !!(trick.flips && trick.flips.length);
  const g = GROUPS[goal];
  return g ? g.test(trick.name) : trickMatches(trick.name, goal, trick.spin);
}
// m from a lamp's pole that is under it: the far lane of the widest street
export const UNDER = 9.8;
export const ITEM_R = 1.9, GATE_R = 4.5, ZONE_PAD = 8;

export const zoneAt = (world, id) => (world.storySpots || []).find((q) => q.id === id) || world.spot(id) || (world.pockets || []).find((q) => q.id === id);
export function inZone(world, zone, p) {
  if (!zone) return true;
  const b = zoneAt(world, zone).bounds;
  return p.x > b[0] - ZONE_PAD && p.x < b[1] + ZONE_PAD && p.z > b[2] - ZONE_PAD && p.z < b[3] + ZONE_PAD;
}

// A rival's place on their line t seconds after the start: up to speed over the first 1.5 s, then steady.
export function rivalAt(tr, v, t, long = 0) {
  const s = t <= 0 ? 0 : t < 1.5 ? (v * t * t) / 3 : v * (t - 0.75);
  return onLine(tr, s, t < 1.5 ? (v * t) / 1.5 : v, long);
}
// (a bus is on the line with its front and back wheels, its middle cuts the corner between them)
function onLine(tr, s, v, long = 0) {
  const d = Math.min(tr.len, s), w = long ? long * 0.32 : 1.6, a = at(tr, Math.max(0, d - w)), b = at(tr, Math.min(tr.len, d + w)), p = long ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : at(tr, d);
  return { x: p.x, z: p.z, yaw: Math.atan2(b.x - a.x, b.z - a.z), v: s >= tr.len ? 0 : v, done: s >= tr.len };
}
// Somebody you follow: AHEAD metres in front at the start, and they ease off when you drop back
export const AHEAD = 6, EASE_OFF = 0.55;
// the line a rival or a lead goes along: a race's is `way`, where the rival has their own, or straight from ring to ring
export const BUS_ROUND = 10;
export function lineOf(st) {
  const s = [st.start.x, st.start.z];
  if (st.type === 'follow') return track(rounded(st.way || [s, ...st.pts], st.lead.long ? BUS_ROUND : undefined));
  return track(st.way ? rounded(st.way, st.rival.long ? BUS_ROUND : undefined) : [s, ...st.pts].map(([x, z]) => ({ x, z })));
}
// how long a rival takes over the whole line
export const rivalTime = (tr, v) => tr.len / v + 0.75;

// The way you came, for the friends who ride behind you: they go exactly where you went, so never through a
// wall, and jump where you jumped. `behind(d)`: where you were d metres ago, or null if that's before the start.
export class Trail {
  constructor(max = 60) { this.max = max; this.p = []; this.len = 0; }
  add(x, y, z) {
    // the last point is always you; the one before it is left behind every 20 cm
    if (!this.p.length) this.p.push({ x, y, z, d: 0 }, { x, y, z, d: 0 });
    const a = this.p[this.p.length - 2], l = this.p[this.p.length - 1], s = Math.hypot(x - a.x, z - a.z);
    l.x = x; l.y = y; l.z = z; l.d = this.len = a.d + s; if (s >= 0.2) this.p.push({ ...l });
    while (this.p.length > 2 && this.len - this.p[1].d > this.max) this.p.shift();
  }
  behind(d) {
    const { p } = this, want = this.len - d; if (p.length < 2 || want < p[0].d) return null;
    let i = p.length - 1; while (i > 1 && p[i - 1].d > want) i--;
    const a = p[i - 1], b = p[i], k = Math.max(0, Math.min(1, (want - a.d) / (b.d - a.d || 1)));
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
  }
}

// Why a piece can't go there: all of it stays on the lot, and off its two long sides, where people stand
export const LOT_EDGE = 1.7;
export function offLot(world, zone, p) {
  const B = zoneAt(world, zone).bounds, [a, b, c, d] = kitById(p.k).size;
  return [[a, c], [a, d], [b, c], [b, d]].every(([u, v]) => { const [x, z] = atPiece(p, u, v); return x > B[0] + LOT_EDGE && x < B[1] - LOT_EDGE && z > B[2] && z < B[3]; }) ? '' : 'Keep it on the lot';
}
// (tricks that only count on the lot: show the way back to it)
const zoneIsLot = (st) => st.zone === 'empty-lot';

// One mission being played, a step at a time. Every call returns what just happened: 'tick' (progress),
// 'step' (this step is done, the next one is up), 'done', 'fail'.
export class Run {
  constructor(m, stage = 0) { this.m = m; this.i = Math.max(0, Math.min(stage, m.stages.length - 1)); this.total = 0; this.begin(); }
  get st() { return this.m.stages[this.i]; }
  begin() {
    const st = this.st;
    this.t = 0; this.n = 0; this.got = []; this.why = null; this.live = !st.start; this.over = false;
    this.track = st.type === 'race' || st.type === 'follow' ? lineOf(st) : null;
    this.front = st.flood ? st.flood.z0 : null; this.d = AHEAD + ((st.lead && st.lead.long) || 0) / 2; this.v = 0; this.far = 0; this.held = 0; this.out = 0;
  }
  // whoever rides this step ahead of you or against you: { who, x, z, yaw, v }, or null
  rider() {
    const st = this.st;
    if (st.type === 'race') return { who: st.rival.who, ...rivalAt(this.track, st.rival.v, this.live ? this.t : 0, st.rival.long) };
    return st.type === 'follow' ? { who: st.lead.who, ...onLine(this.track, this.d, this.v, st.lead.long) } : null;
  }
  // out of their reach: the seconds left to get back to them, else null
  get losing() { return this.st.type === 'follow' && this.far > 0 ? Math.max(0, this.st.lose - this.far) : null; }
  next() {
    this.total += this.t;
    if (this.i + 1 >= this.m.stages.length) { this.over = true; return 'done'; }
    this.i++; this.begin(); return 'step';
  }
  fail(why) { this.why = why; this.over = true; return 'fail'; }
  retry() { this.begin(); }

  trick(t, world, p) {
    const st = this.st;
    if (this.over || !this.live || st.type !== 'trick' || !inZone(world, st.zone, p)) return null;
    if (st.list) {
      const k = st.list.findIndex((g, i) => !this.got.includes(i) && meets(t, g));
      if (k < 0) return null;
      this.got.push(k); return this.got.length >= st.list.length ? this.next() : 'tick';
    }
    if (!meets(t, st.name)) return null;
    return ++this.n >= (st.n || 1) ? this.next() : 'tick';
  }
  bank(res, world, p) {
    const st = this.st;
    if (this.over || !this.live || !inZone(world, st.zone, p)) return null;
    if (st.type === 'line') return (st.count && res.count >= st.count) || (st.points && res.value >= st.points) ? this.next() : null;
    if (st.type === 'score') { this.n += res.value; return this.n >= st.n ? this.next() : 'tick'; }
    return null;
  }
  // air: { t, popped } of the jump
  land(height, world, p, air = {}) {
    const st = this.st;
    if (this.over || !this.live || st.type !== 'air' || (st.brow ? air.popped || !(air.t >= st.brow) : height < st.h) || !inZone(world, st.zone, p)) return null;
    return ++this.n >= (st.n || 1) ? this.next() : 'tick';
  }
  bail() { if (this.over || !this.live || !this.st.slip) return null; this.t += this.st.slip; return 'tick'; }
  built(k) { return !this.over && this.st.type === 'build' && this.st.k === k ? this.next() : null; }
  talked(who) { return !this.over && this.st.type === 'talk' && this.st.who === who ? this.next() : null; }

  // held: you have hold of whoever leads; spark: how brightly your wheels shine, 0 to 1
  tick(dt, p, world, held = false, spark = 1) {
    const st = this.st;
    if (this.over || !this.live) return null;
    this.t += dt;
    const near = (q, r) => Math.hypot(p.x - q[0], p.z - q[1]) < r;
    if (st.type === 'go' && near(st.to, st.r || GATE_R)) return this.next();
    if (st.type === 'get') {
      const k = st.items.findIndex((q, i) => !this.got.includes(i) && near(q, st.r || ITEM_R) && Math.abs(p.y - (q[2] ?? world.height(q[0], q[1]))) < 2.2);
      if (k >= 0) { this.got.push(k); return this.got.length >= st.items.length ? this.next() : 'tick'; }
    }
    if (st.type === 'wake' && spark >= DYNAMO.wakes) {
      const k = st.pts.findIndex((q, i) => !this.got.includes(i) && near(q, UNDER));
      if (k >= 0) { this.got.push(k); return this.got.length >= st.pts.length ? this.next() : 'tick'; }
    }
    if (st.keep && (this.out = spark < DYNAMO.out ? this.out + dt : 0) >= st.keep) return this.fail('dark');
    if (st.type === 'gates' || st.type === 'race') {
      const q = st.pts[this.n];
      if (near(q, q[2] || GATE_R) && (q[3] === undefined || Math.abs(p.y + 1 - q[3]) < 4)) return ++this.n >= st.pts.length ? this.next() : 'tick';
      if (st.type === 'race' && rivalAt(this.track, st.rival.v, this.t).done) return this.fail('beaten');
    }
    if (st.type === 'follow') {
      const q = this.rider(), gap = Math.max(0, Math.hypot(p.x - q.x, p.z - q.z) - (st.lead.long || 0) / 2), slack = st.r * 0.55, k = gap < slack ? 1 : Math.max(EASE_OFF, 1 - (gap - slack) / st.r), v = st.lead.v * k;
      this.v += Math.max(-3 * dt, Math.min(3 * dt, v - this.v)); this.d = Math.min(this.track.len, this.d + this.v * dt);
      this.far = gap > st.r ? this.far + dt : Math.max(0, this.far - 2 * dt);
      if (this.far >= st.lose) return this.fail('lost');
      if (st.hold) { if (held) this.held += dt; if (this.held >= st.hold) return this.next(); if (this.d >= this.track.len) return this.fail('gone'); } else if (this.d >= this.track.len && gap < st.r * 0.6) return this.next();
    }
    if (st.flood && (this.front = floodOn(st.flood, this.front, p.z, dt)) > p.z) return this.fail('wet');
    if (st.time && this.t >= st.time) return this.fail('late');
    return null;
  }

  // where the pointer aims: the next thing to reach, or null when it is a matter of tricks
  target(p, places, world = null) {
    const st = this.st, q = (a) => ({ x: a[0], z: a[1], y: a[3] }), up = (a) => ({ x: a[0], z: a[1], y: a[2] });
    if (st.type === 'talk') return places(st.who);
    if (st.type === 'go') return q(st.to);
    if (world && (st.type === 'build' || zoneIsLot(st))) { const c = zoneAt(world, st.zone).center; return { x: c[0], z: c[1] }; }
    if (st.type === 'gates' || st.type === 'race') return q(st.pts[Math.min(this.n, st.pts.length - 1)]);
    if (st.type === 'follow') return this.rider();
    if (st.type === 'get' || st.type === 'wake') return (st.items || st.pts).filter((_, i) => !this.got.includes(i)).map(up).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] || null;
    return null;
  }
  // "2/3", "1,250 / 2,500", '' : how far along this step is
  progress(fmt = String) {
    const st = this.st;
    if (st.type === 'trick') { const of = st.list ? st.list.length : st.n || 1; return of > 1 ? `${st.list ? this.got.length : this.n}/${of}` : ''; }
    if (st.type === 'get' || st.type === 'wake') { const n = (st.items || st.pts).length; return n > 1 ? `${this.got.length}/${n}` : ''; }
    if (st.type === 'gates' || st.type === 'race') return `${this.n}/${st.pts.length}`;
    if (st.hold) return `${Math.floor(this.held)}/${st.hold} s`;
    if (st.type === 'follow') return `${Math.floor(100 * this.d / this.track.len)}%`;
    if (st.type === 'score') return `${fmt(this.n)} / ${fmt(st.n)}`;
    if (st.type === 'air') return (st.n || 1) > 1 ? `${this.n}/${st.n}` : '';
    return '';
  }
  get left() { return this.st.time ? Math.max(0, this.st.time - this.t) : null; }
}

// ---------- the save ----------
export const MEDALS = ['gold', 'silver', 'bronze'];
export function medalFor(job, t) { const i = (job.medals || []).findIndex((m) => t <= m); return i < 0 ? null : MEDALS[i]; }

export function freshSave() { return { v: 1, done: {}, best: {}, stickers: [], seen: [], active: null, ease: {}, pos: null, time: 0, intro: false }; }
// a save from disk: anything odd in it is dropped, never trusted
export function cleanSave(d, chapter) {
  const out = freshSave(); if (!d || typeof d !== 'object') return out;
  const ids = new Set([...chapter.missions, ...chapter.jobs].map((m) => m.id)), num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
  for (const id of Object.keys(d.done || {})) if (ids.has(id)) out.done[id] = 1;
  for (const [id, t] of Object.entries(d.best || {})) if (ids.has(id) && num(t)) out.best[id] = t;
  for (const [id, k] of Object.entries(d.ease || {})) if (ids.has(id) && k > 1 && k < 3) out.ease[id] = k;
  out.stickers = [...new Set(Array.isArray(d.stickers) ? d.stickers : [])].filter((i) => Number.isInteger(i) && i >= 0 && i < chapter.stickers.length);
  out.seen = [...new Set(Array.isArray(d.seen) ? d.seen : [])].filter((s) => typeof s === 'string');
  out.time = num(d.time); out.intro = !!d.intro;
  const a = d.active, m = a && [...chapter.missions, ...chapter.jobs].find((x) => x.id === a.id);
  if (m) out.active = { id: m.id, stage: Math.max(0, Math.min(m.stages.length - 1, a.stage | 0)) };
  if (typeof d.been === 'string') out.been = d.been;
  if (typeof d.yard === 'string' && d.yard) out.yard = write(read(d.yard));
  const p = d.pos; if (p && [p.x, p.z, p.yaw].every(Number.isFinite) && Math.abs(p.x) < 240 && Math.abs(p.z) < 240) out.pos = { x: p.x, z: p.z, yaw: p.yaw };
  // the other town: whether that is where you are, where you stood there and what you have seen of it
  if (d.town !== 'city' && Object.hasOwn(TOWNS, d.town)) out.town = d.town;
  if (typeof d.lamps === 'string' && /^[0-9a-f]{1,64}$/.test(d.lamps)) out.lamps = d.lamps;      // the street lamps you have woken, while the power is off (dynamo.js)
  if (out.active && townOf(m) !== (out.town || 'city')) out.active = null;
  for (const [id, q] of Object.entries(d.away || {})) if (id !== 'city' && Object.hasOwn(TOWNS, id) && q) {
    const w = q.pos, ok = w && [w.x, w.z, w.yaw].every(Number.isFinite) && Math.hypot(w.x, w.z) < TOWNS[id].half - 10;
    (out.away ||= {})[id] = { ...(ok && { pos: { x: w.x, z: w.z, yaw: w.yaw } }), ...(typeof q.been === 'string' && { been: q.been }) };
  }
  return out;
}

export class StoryLog {
  constructor(chapter, data) { this.ch = chapter; this.d = cleanSave(data, chapter); }
  has(id) { return !!this.d.done[id]; }
  find(id) { return [...this.ch.missions, ...this.ch.jobs].find((m) => m.id === id) || null; }
  // the story mission that is up next (they go in order), or null when the chapter is finished
  next() { return this.ch.missions.find((m) => !this.has(m.id)) || null; }
  get finished() { return !this.next(); }
  open(job) { return !job.after || this.has(job.after); }
  jobs() { return this.ch.jobs.filter((j) => this.open(j)); }
  // what somebody has for you in that town: the story first, then their side jobs you haven't done
  offer(who, town = null) {
    const m = this.next(), here = (q) => !town || townOf(q) === town;
    if (m && m.giver === who && here(m)) return m;
    return this.jobs().find((j) => j.giver === who && !this.has(j.id) && here(j)) || null;
  }
  mark(who, town = null) { const o = this.offer(who, town); return o ? (o.job ? 'job' : 'main') : null; }
  finish(id, t = 0) {
    const m = this.find(id), first = !this.has(id), old = this.d.best[id];
    this.d.done[id] = 1; this.d.active = null;
    const best = !!(m.medals && t && (!old || t < old));
    if (best) this.d.best[id] = Math.round(t * 100) / 100;
    return { first, best, medal: m.medals ? medalFor(m, t) : null };
  }
  medal(id) { const m = this.find(id), t = this.d.best[id]; return m && t ? medalFor(m, t) : null; }
  sticker(i) { if (this.d.stickers.includes(i)) return false; this.d.stickers.push(i); return true; }
  // where somebody is by now, { at, yaw }, or null while they aren't in that town. (`there`: where they are in another
  // than the city, by town, from which mission on: the ones who come over on the bus)
  home(c, town = 'city') {
    if (town !== 'city') { const w = ((c.there && c.there[town]) || []).filter(([id]) => !id || this.has(id)).pop(); return w ? { at: w[1], yaw: w[2] } : null; }
    const w = (c.when || []).filter(([id]) => this.has(id)).pop(); return w ? { at: w[1], yaw: w[2] } : c.hidden ? null : { at: c.at, yaw: c.yaw };
  }
  see(id) { if (!id || this.d.seen.includes(id)) return false; this.d.seen.push(id); return true; }
  // how much of a chapter is done, 0..100: missions, side jobs and stickers (only Chapter One has those)
  percent(ch = this.ch) {
    const { missions, jobs, stickers } = ch, n = (l) => l.filter((m) => this.has(m.id)).length;
    if (!stickers) return Math.round(100 * (0.7 * n(missions) / missions.length + 0.3 * n(jobs) / jobs.length));
    return Math.round(100 * (0.6 * n(missions) / missions.length + 0.25 * n(jobs) / jobs.length + 0.15 * this.d.stickers.length / stickers.length));
  }
}
