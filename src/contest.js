// The Opens: a judged contest at every real park of the World Tour, and before them the City Series, at the eleven parks of Kickline City, where the field is easier. Eight skaters, three runs of 45 seconds each, and the best run counts. Five
// judges each look for one thing (how hard, how many kinds, how little standing about, how big, how much of the park); the highest and the lowest
// of the five are dropped and the other three make the score, out of 100, as at a real contest. Nobody says "do a kickflip": any way of skating can
// win, and the card after a run says in words what held it back. Needs no network. Pure: main.js feeds it time, tricks and where you are,
// contestui.js shows it; tests/contest.accuracy.test.js wins every one of them with a rider on the real physics.
import { trickKey } from './net/skate.js';
import { inBook, moveBook } from './tricks.js';
import { RIVALS } from './rivals.js';
import { STOPS, stopOf } from './tour.js';
import { STOPS as MAPS } from './circuit.js';

export const SECS = 45, RUNS = 3, FIELD = 8, LAST = 8;      // s a run; runs; skaters with you; s a line may stay open after the horn
export const CELL = 7, FALL = 6, QUIET = 3.2;               // m: one spot of the park; points a slam costs with every judge; s after a trick that still count as busy

// What each of the five looks for. half: what makes it fifty points, and twice that seventy-five
export const JUDGES = [
  { id: 'hard', name: 'Ines', eye: 'Difficulty', half: 560, low: 'Bigger tricks. Your five best are what Ines counts.', high: 'Ines liked how hard it was.' },
  { id: 'kinds', name: 'Bo', eye: 'Variety', half: 10, low: 'Mix it up: flips, spins, grabs, grinds and manuals. Bo never counts the same trick twice.', high: 'Bo saw something new all the time.' },
  { id: 'flow', name: 'Kaz', eye: 'Flow', half: 0.42, low: 'Keep it going. Kaz looks at the clock when nothing happens.', high: 'Kaz never got to look at the clock.' },
  { id: 'big', name: 'Mona', eye: 'Size', half: 1.6, low: 'Higher airs and longer grinds for Mona.', high: 'Mona has not seen it done that big.' },
  { id: 'park', name: 'Ty', eye: 'Use of the park', half: 8, low: 'You stayed in one corner. Ty wants to see the whole park skated.', high: 'Ty says you used every corner of it.' },
];
/** The City Series: the parks of Kickline City, easiest field first. It has medals of its own and counts for nothing on the World Tour (ranking.js) */
export const CITY = ['harbor-plaza', 'mini-ramp', 'spillway', 'moon-bowl', 'skyway-bomb', 'rooftops', 'kicker-canyon', 'vert-yard', 'superpipe', 'mega-ramp', 'titan-mega'];
export const isCity = (id) => CITY.includes(id), isOpen = (id) => isCity(id) || !!stopOf(id);
const mark = (x, half) => (x > 0 ? 100 * (1 - 0.5 ** (x / half)) : 0), tenth = (v) => Math.round(v * 10) / 10;
const KINDS = [[/^(Flips|Shove|Specials|Big flips)/, 'flip'], [/^Grabs/, 'grab'], [/^(Grinds|Rail|Slides|Curbs)/, 'rail'], [/^(Manuals|Flatland)/, 'manual'], [/^(Lip|Handplants)/, 'lip'], [/^Wallrides/, 'wall'], [/^Foot/, 'foot'], [/^(Powerslides|Hills)/, 'slide'], [/^Reverts/, 'revert']];
let book = null; const groupOf = (key) => (book = book || new Map(moveBook().filter((r) => r.key).map((r) => [r.key, (KINDS.find(([re]) => re.test(r.group)) || [0, ''])[1]]))).get(key) || '';
/** What kinds of skating a landed trick is, by its name: 'flip', 'grab', 'rail', 'manual', 'lip', 'spin'... */
export const kindsOf = (name) => { const out = new Set(inBook(name).map(groupOf).filter(Boolean)); if (/\b(180|360|540|720|900|1080|Cab)\b/.test(name)) out.add('spin'); return [...out]; };

/** One run of 45 seconds, as the judges see it */
export class Run {
  constructor() { this.left = SECS; this.t = 0; this.open = 0; this.over = false; this.best = new Map(); this.kinds = new Set(); this.cells = new Set(); this.sizes = []; this.busy = 0; this.until = 0; this.falls = 0; this.tricks = 0; this.rail = 0; }
  /** at the horn, with a line that is still open */
  get buzzer() { return !this.over && this.left <= 0; }
  /** dt: s skated; riding: in the air, on a rail, in a manual or with a line open. -> 'horn' | 'over' | null */
  tick(dt, riding = false) {
    if (this.over || !(dt > 0)) return null; const had = this.left > 0; this.t += dt;
    if (had) { this.left = Math.max(0, this.left - dt); if (this.tricks && (riding || this.t < this.until)) this.busy += dt; if (this.left > 0) return null; }
    this.open += dt; if (!riding || this.open > LAST) { this.over = true; return 'over'; } return had ? 'horn' : null;
  }
  /** a trick landed at (x, z). t: { name, points, height (m, of an air), time (s, of a grind) } */
  trick(t, x = 0, z = 0) {
    if (this.over || !t || !t.name) return; const k = trickKey(t.name.replace(/^(Perfect|Sloppy) /, '')) || t.name, pts = Math.max(0, t.points || 0);
    this.tricks++; this.best.set(k, Math.max(pts, this.best.get(k) || 0)); const K = kindsOf(t.name); for (const q of K) this.kinds.add(q);
    this.cells.add(Math.round(x / CELL) + ',' + Math.round(z / CELL)); if (t.height > 0) { this.sizes.push(t.height); this.sizes.sort((a, b) => b - a).length = Math.min(3, this.sizes.length); } if (t.time > 0 && K.includes('rail')) this.rail = Math.max(this.rail, t.time); this.until = this.t + QUIET;
  }
  fall() { if (!this.over) { this.falls++; this.until = 0; } }
  /** What each judge saw: { hard, kinds, flow, big, park } in their own measures */
  get seen() {
    const top = [...this.best.values()].sort((a, b) => b - a), W = [0.3, 0.25, 0.2, 0.15, 0.1];
    return { hard: W.reduce((n, w, i) => n + w * (top[i] || 0), 0), kinds: this.best.size + 1.5 * this.kinds.size, flow: this.busy / SECS, big: (this.sizes[0] || 0) * 0.5 + (this.sizes[1] || 0) * 0.3 + (this.sizes[2] || 0) * 0.2 + 0.4 * Math.min(3, this.rail), park: this.cells.size };
  }
  /** The five marks, in the order of JUDGES */
  get marks() { const S = this.seen; return JUDGES.map((j) => tenth(this.tricks ? Math.max(0, mark(S[j.id], j.half) - FALL * this.falls) : 0)); }
  get score() { return scoreOf(this.marks); }
}
/** One run after another for as long as a round lasts (Judged runs, with friends): each starts with a trick, and the best one counts */
export class Runs {
  constructor(id = '') { this.id = id; this.run = null; this.n = 0; this.best = 0; }
  /** -> null, or what the run that is over got: { n, score, best: whether it is your best yet, say } */
  tick(dt, riding = false) { return this.run && this.run.tick(dt, riding) === 'over' ? this.close() : null; }
  trick(t, x, z) { if (this.out) return; if (!this.run) this.run = new Run(); this.run.trick(t, x, z); }
  /** a moment of the round (phase, ms left): its last 0.4 s end the run, in time for everybody to hear of it (sooner where frames come so slowly that there
   * may be no other before the end); where no frame fell into those, the first one after them does */
  beat({ phase, left = null }, dt, riding = false) {
    const gap = left === null || this.left == null ? 0 : this.left - left; this.left = left; if (phase === 'scoring') this.out = true;
    return this.out || (left !== null && left < Math.max(400, Math.min(4000, gap * 1.5))) ? this.close() : this.tick(dt, riding);
  }
  fall() { if (this.run) this.run.fall(); }
  /** the run so far is the run: its clock, or the round's, is out */
  close() { const R = this.run; if (!R) return null; this.run = null; const score = R.score, best = score > this.best; this.best = Math.max(this.best, score); return { n: ++this.n, score, best, say: JUDGES[dropped(R.marks)[0]].low }; }
  get says() { const R = this.run; return R ? `run ${this.n + 1}: ${Math.ceil(R.left)} s, ${R.score.toFixed(1)} so far` : 'a trick starts your run'; }
}
/** Which two of the five don't count: [the lowest, the highest] */
export function dropped(marks) { let lo = 0, hi = 0; marks.forEach((m, i) => { if (m < marks[lo]) lo = i; if (m >= marks[hi]) hi = i; }); if (lo === hi) hi = lo ? 0 : 1; return [lo, hi]; }
export const scoreOf = (marks) => { const off = dropped(marks); return tenth(marks.reduce((n, m, i) => (off.includes(i) ? n : n + m), 0) / (marks.length - 2)); };

/** What to say after a run: about the highest mark (praise only for a good one) and about the lowest, and the slams where they cost most */
export function verdict(run) {
  if (!run.tricks) return 'Nothing landed, so there was nothing to judge. One clean trick beats five slams.';
  const M = run.marks, [lo, hi] = dropped(M), cost = FALL * run.falls;
  const nice = M[hi] >= 60 ? JUDGES[hi].high : `${JUDGES[hi].eye} was the best of it.`;
  return `${nice} ${cost >= 18 ? `But ${run.falls} slams cost you ${cost} points with every judge.` : JUDGES[lo].low}`;
}

// ---------- the other seven ----------
export const dice = (key) => { let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
export const CITY_FIRST = 32, CITY_LAST = 54, FIRST = 56, FINAL = 74, STEP = 3.4, SWING = 5;      // what the best of them usually gets at the first stop of the tour and at the last; each of the others so much less; how far a run is off that
const SKILL = RIVALS.slice().sort((a, b) => a.level * a.sure - b.level * b.sure).map((r) => r.id);
/** Who skates at a park's Open, best first: [{ id, name, color, mean, sure }]. The same ones every time */
export function fieldOf(id) {
  const town = isCity(id), n = town ? CITY.indexOf(id) : STOPS.findIndex((q) => q.id === id); if (n < 0) return []; const d = dice('open ' + id), lead = town ? CITY_FIRST + ((CITY_LAST - CITY_FIRST) * n) / (CITY.length - 1) : FIRST + ((FINAL - FIRST) * n) / (STOPS.length - 1);
  return RIVALS.map((r) => ({ r, k: SKILL.indexOf(r.id) + d() * 7 })).sort((a, b) => b.k - a.k).filter((q, i) => i < FIELD - 1).map(({ r }, i) => ({ id: r.id, name: r.name, color: r.color, mean: tenth(lead - (town ? STEP * 0.7 : STEP) * i), sure: r.sure }));
}
/** One run of one of them: a slam in the middle of it, or as good as they usually are, give or take */
export const rivalRun = (q, rnd = Math.random) => tenth(rnd() > q.sure ? q.mean * 0.42 + rnd() * 14 : q.mean + (rnd() + rnd() - 1) * SWING);

/** A contest: eight skaters, three runs each, the best one counts */
export class Open {
  constructor(id, rnd = Math.random) { this.id = id; this.month = ''; this.title = nameOf(id); this.rnd = rnd; this.n = 0; this.run = new Run(); this.all = [{ id: 'you', name: 'You', you: true, runs: [] }, ...fieldOf(id).map((q) => ({ ...q, runs: [] }))]; }
  get done() { return this.n >= RUNS; }
  /** your run is over: everybody has had theirs -> the standings */
  close() { if (this.done || !this.run.over || this.run.judged) return this.table; const mine = this.run.score; this.run.judged = true; this.n++; for (const q of this.all) q.runs.push(q.you ? mine : rivalRun(q, this.rnd)); return this.table; }
  next() { if (!this.done) this.run = new Run(); return this.run; }
  /** best first, with { best, place }; who has the same best run is split by the next best */
  get table() {
    const rows = this.all.map((q) => { const sorted = q.runs.slice().sort((a, b) => b - a); return { ...q, sorted, best: sorted[0] || 0 }; });
    rows.sort((a, b) => { for (let i = 0; i < RUNS; i++) { const d = (b.sorted[i] || 0) - (a.sorted[i] || 0); if (d) return d; } return a.you ? -1 : b.you ? 1 : 0; });
    return rows.map((q, i) => ({ ...q, place: i + 1 }));
  }
  get place() { return this.table.find((q) => q.you).place; }
  get best() { return this.table.find((q) => q.you).best; }
  /** the best run anybody else has had yet */
  get lead() { return this.table.find((q) => !q.you); }
}

// ---------- what you have ----------
// have: { park: [best place, best score] }, kept with the rest of your progress (progress.js)
export const nameOf = (id) => { const q = stopOf(id); return isCity(id) ? `${MAPS[id][0]} Open` : q ? `${q.place.replace(/ Beach$/, '')} Open` : ''; };
const clean = (v) => (Array.isArray(v) && v[0] >= 1 && v[0] <= FIELD && v[1] >= 0 && v[1] <= 100 ? [Math.round(v[0]), tenth(v[1])] : null);
export function joined(a = {}, b = {}) {
  const out = {}; for (const src of [a || {}, b || {}]) for (const id of [...STOPS.map((q) => q.id), ...CITY]) { const v = clean(src[id]), w = out[id]; if (v) out[id] = w ? [Math.min(v[0], w[0]), Math.max(v[1], w[1])] : v; } return out;
}
/** Of the World Tour: medals, golds, the next one to skate (the first without a medal, then the first without gold); the same of the City Series under `city`; at(id): [place, score] or null, of either; offer: what the menu offers, a city one until you have a medal somewhere */
export function standing(have) {
  const at = (id) => clean((have || {})[id]), place = (r) => (r.v ? r.v[0] : 99), of = (ids) => { const rows = ids.map((id) => ({ id, v: at(id) })), next = rows.find((r) => place(r) > 3) || rows.find((r) => place(r) > 1); return { medals: rows.filter((r) => place(r) <= 3).length, golds: rows.filter((r) => place(r) === 1).length, total: ids.length, next: next ? next.id : '', skated: rows.filter((r) => r.v).length }; };
  const world = of(STOPS.map((q) => q.id)), city = of(CITY); return { ...world, at, city, offer: !world.skated && !city.medals ? city.next : world.next || city.next };
}
export const nth = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
