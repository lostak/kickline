// Your part: the best lines you skated at a park since you came, cut into one video like a skater's part, on the beat of a song that the game writes itself.
// Every cut falls on a beat and the best trick of every line lands on one; the last line is your best, the chorus comes in with it, and its trick is seen
// a second time, slower. All of it is worked out before it plays. Pure (tests/part.accuracy.test.js): partroom.js is the panel, edit.js has the cameras.
import { EDIT, Edit } from './edit.js';
import { frameAt } from './tape.js';
import { PART, Takes, worthOf } from './takes.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export { PART, Takes, worthOf };

// ---- time: s of the line -> s of the video, and back
/** A table of how long it takes to see an edit up to each moment of its tape: out(t) and at(s) turn into each other */
export function ruler(edit) {
  const H = 1 / 120, n = Math.ceil((edit.to - edit.from) / H) + 1, S = new Float64Array(n + 1); for (let i = 1; i <= n; i++) S[i] = S[i - 1] + H / edit.rateAt(Math.min(edit.to, edit.from + (i - 0.5) * H));
  const out = (t) => { const u = clamp((t - edit.from) / H, 0, n), i = Math.min(n - 1, u | 0); return S[i] + (S[i + 1] - S[i]) * (u - i); };
  const at = (s) => { let a = 0, b = n; if (s <= 0) return edit.from; if (s >= S[n]) return edit.to; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; } return Math.min(edit.to, edit.from + (a + (s - S[a]) / (S[a + 1] - S[a])) * H); };
  return { out, at, long: out(edit.to) };
}
/** How many beats go between two cuts at the least: about a second and a quarter */
export const cellOf = (beat) => (beat > 0.5 ? 2 : 4);

const CAM = { air: ['tripod', 'fisheye', 'filmer', 'nose'], big: ['drone', 'tripod', 'filmer', 'orbit'], grind: ['fisheye', 'chase', 'tripod'], manual: ['nose', 'fisheye', 'chase'] }, INTO = ['chase', 'filmer', 'fisheye', 'drone'];
// which camera next: of those that suit it the one seen least so far, never the one before
const picker = (turn) => { const seen = {}; let last = ''; return (list) => { const q = list.map((c, i) => [c, (seen[c] || 0) + ((i + turn) % list.length) / 10]).filter(([c]) => c !== last).sort((a, b) => a[1] - b[1])[0][0]; seen[q] = (seen[q] || 0) + 1; return (last = q); }; };
/** One line as it is in the part: where to begin and end it, so that its best trick ends on a beat and the cut after it falls on one; and its shots, cut on beats too */
function sceneOf(take, beat, pick) {
  const E = new Edit(take.frames), R = ruler(E), cell = cellOf(beat) * beat, e = take.best, acts = take.acts, hit = R.out(e.b); let first = acts[0].a; while (R.out(Math.min(E.to, acts.at(-1).b)) - R.out(first) > PART.long && first < e.a) first = (acts.find((q) => q.a > first + 1e-6) || e).a;
  // from so many beats before the trick is landed...
  let k = Math.ceil((hit - R.out(first) + PART.in) / beat - 1e-9); const most = Math.floor(hit / beat + 1e-9); k = Math.max(1, Math.min(k, most)); const s0 = hit - k * beat;
  // ...to the first place to cut after you have ridden away
  const last = R.out(acts.filter((q) => R.out(q.b) - s0 < PART.long + 1).at(-1)?.b ?? e.b), want = Math.max(hit, last) + PART.out - s0; let m = Math.ceil(want / cell - 1e-9) * cellOf(beat); while (s0 + m * beat > R.long + 1e-6 && m > k) m--;      // (the tape ends before: on any beat then)
  const long = m * beat, a = R.at(s0), b = R.at(s0 + long); E.trim(a, b); const kind = (q) => CAM[q.kind === 'air' && q.high > 1.3 ? 'big' : q.kind], min = Math.max(0.9, beat), shots = []; let was = 0;
  for (const q of acts) { const o = Math.floor((R.out(q.a) - 0.25 - s0) / beat) * beat; if (o < min) { if (q === e || q === acts.at(-1)) shots[0] = { t: E.a, cam: pick(kind(q)), speed: 'auto' }; continue; } if (!shots.length) shots.push({ t: E.a, cam: pick(INTO), speed: 'auto' }); if (o - was < min || long - o < min) continue; shots.push({ t: R.at(s0 + o), cam: pick(kind(q)), speed: 'auto' }); was = o; }
  if (!shots.length) shots.push({ t: E.a, cam: pick(INTO), speed: 'auto' });
  E.shots = shots.slice(0, EDIT.most); return { take, edit: E, long, hit: k * beat, t: (s) => R.at(s0 + clamp(s, 0, long)), rate: (t) => E.rateAt(t) };
}
/** The best trick once more, slow, from somewhere else */
function againOf(take, beat, cam) {
  const e = take.best, E = new Edit(take.frames), a = Math.max(E.from, e.a - 0.3), b = Math.min(E.to, e.b + 0.5), c = cellOf(beat), m = Math.max(1, Math.round((b - a) / PART.again / (c * beat))) * c, long = m * beat, rate = (b - a) / long; E.trim(a, b); E.shots = [{ t: E.a, cam, speed: rate }]; return { take, edit: E, long, hit: (e.b - a) / rate, again: true, t: (s) => Math.min(b, a + clamp(s, 0, long) * rate), rate: () => rate };
}

/** The part: { scenes: [{ take, edit, from, long, hit, t(s), rate(t) }], long, beat }. takes: best first; beat: s; turn: another cut each time you ask; without: ids left out */
export function cutPart(takes, { beat = PART.free / 2, turn = 0, without = [] } = {}) {
  const have = takes.filter((t) => !without.includes(t.id)).slice(0, PART.lines); if (!have.length) return null; const [ender, opener, ...rest] = have;
  // the middle: no two after another with the same best trick, where there is a choice
  const mid = [], left = rest.map((t, i) => ({ t, k: (i * 7 + turn * 5) % Math.max(1, rest.length) })).sort((a, b) => a.k - b.k).map((q) => q.t); let was = opener; while (left.length) { const i = Math.max(0, left.findIndex((t) => !was || t.best.kind !== was.best.kind)); [was] = left.splice(i, 1); mid.push(was); }
  const order = [...(opener ? [opener] : []), ...mid, ender], pick = picker(turn), scenes = order.map((t) => sceneOf(t, beat, pick)), used = scenes.at(-1).edit, seen = used.shots[used.shotAt(ender.best.a)].cam; scenes.push(againOf(ender, beat, ['tripod', 'fisheye', 'drone'].filter((c) => c !== seen)[turn % 2]));
  let at = 0; for (const s of scenes) { s.from = at; at += s.long; } return { scenes, long: at, beat, total: order.reduce((n, t) => n + t.value, 0), lines: order.length };
}

/** Where in a song the part begins, so that the chorus comes in with the last line: s into the song. head: compose.js song() */
export function songStart(song, part) {
  const beat = song.bar / 4, drop = part.scenes.at(-2).from, at = (p) => p.bar * song.bar, good = song.parts.filter((p) => p.name === 'B' && at(p) - drop > -1e-6).sort((a, b) => at(a) - at(b))[0], x = good ? at(good) - drop : at(song.parts.find((p) => p.name === 'A') || song.parts[0]); return Math.max(0, Math.round(x / beat) * beat);
}

/** What is written over it at s of the video: { dark (0..1), big, small, k (how much of the words there is) } */
export function cardAt(part, s, { name = '', place = '' } = {}) {
  const left = part.long - s, ease = (k) => { const q = clamp(k, 0, 1); return q * q * (3 - 2 * q); }; if (left < PART.end) return { dark: ease((PART.end - left) / 0.7), big: 'KICKLINE', small: `${part.lines} lines · ${Math.round(part.total).toLocaleString('en-US')} points`, k: ease((PART.end - left - 0.4) / 0.4), end: true };
  if (s < PART.title) return { dark: ease(1 - s / 0.5), big: name, small: place, k: Math.min(ease((s - 0.3) / 0.4), ease((PART.title - s) / 0.4)) }; return null;
}

/** Plays it, like edit.js EditPlay. clock(): s since its music began, or null without music: then the pictures keep time themselves */
export class PartPlay {
  constructor(part, clock = () => null) { this.part = part; this.clock = clock; this.s = 0; this.i = 0; this.held = false; this.done = false; this.rate = 1; this.place(); }
  place() { const P = this.part.scenes; this.i = 0; while (this.i + 1 < P.length && P[this.i + 1].from <= this.s + 1e-9) this.i++; this.scene = P[this.i]; this.t = this.scene.t(this.s - this.scene.from); this.rate = this.scene.rate(this.t); }
  get f() { return this.scene.take.frames; } get end() { return this.scene.edit.b; } get progress() { return clamp(this.s / this.part.long, 0, 1); }
  seek(s) { this.s = clamp(s, 0, this.part.long); this.done = false; this.place(); }
  advance(dt) {
    const i = this.i, was = this.t; this.cut = false;
    if (!this.held && !this.done) { const c = this.clock(); let to = this.s + dt; if (c !== null) to = Math.abs(c - to) > 0.2 ? Math.max(this.s, c) : Math.max(this.s, to + (c - to) * 0.2); this.s = Math.min(this.part.long, to); this.place(); if (this.s >= this.part.long - 1e-9) this.done = true; this.cut = this.i !== i; }
    return { frame: frameAt(this.f, this.t).frame, dt: this.held || this.cut ? 0 : this.t - was };
  }
  camera(world) { return this.scene.edit.camera(world, clamp(this.t, this.scene.edit.a, this.scene.edit.b)); }
}
