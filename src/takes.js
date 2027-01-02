// The lines you land at a park, kept while you are there, for your part (part.js cuts them into one). Pure (tests/part.accuracy.test.js).
import { actsOf, frameAt, wholeTape } from './tape.js';
import { CallSheet } from './clip.js';
import { isAction } from './replay.js';

export const PART = { least: 3, most: 12, lines: 6, worth: 300, lead: 3, tail: 1.2, gap: 1 / 42, near: 8, in: 1.1, out: 0.45, long: 11, again: 0.36, title: 3.2, end: 1.6, free: 1 };      // lines a part needs, kept, and has at most; points a line has to be worth; s kept before and after; the least s between two frames kept; m that make two of the same line one; s before the first trick and after the last; the longest stretch of a line; how fast its trick is seen again; s the name stands; s of the end card; s a beat is where there is no music
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** What a line is good for in a part: points count, and so does how many different things there are in it */
export const worthOf = (t) => Math.sqrt(t.value) * (1 + 0.12 * Math.min(6, new Set(t.names).size));
/** The lines kept at this park, best first. The same tricks at the same place count once */
export class Takes {
  constructor() { this.list = []; this.n = 0; this.due = null; }
  clear() { this.list.length = 0; this.due = null; }
  /** Where you are: another park begins with none (album.js brings those of other visits). True if it is another one */
  at(place) { this.due = null; if (place === this.here) return false; this.here = place; this.clear(); return true; }
  /** A line was banked at t: { value, names, first: when its first trick was called }. It is kept once you have rolled away (tick) */
  bank(t, line) { if (!(line.value >= PART.worth) || !line.names.length) return; this.due = { t, ...line }; }
  /** now; frames(): the tape, street(a, b): who else was there then, sheet: the calls. True once a line has been kept */
  tick(now, frames, street, sheet) {
    const d = this.due; if (!d || (now >= d.t && now - d.t < PART.tail)) return false; this.due = null; if (now < d.t) return false; const all = frames(); if (all.length < 9) return false;
    const tape = wholeTape(all, d.t), f = []; let i = tape.findLastIndex((q) => q.t <= d.first + 0.02); while (i > 0 && (isAction(tape[i]) || tape[i].t > d.first - 0.1)) i--; if (i < 1) return false; const from = tape[i].t;      // (its first trick began where the last quiet moment before it ends; not if you were put there in the middle of it)
    for (const q of tape) if (q.t >= from - PART.lead && (!f.length || q.t - f.at(-1).t >= PART.gap)) f.push(q); if (f.length < 9 || f.at(-1).t < d.t) return false;
    const a = f[0].t, b = f.at(-1).t, calls = new CallSheet(Infinity); calls.c = sheet.c.filter((e) => e.t >= from && e.t <= d.t + 0.01); return this.add({ frames: f, street: street(a, b), sheet: calls, from, at: d.t, value: d.value, names: d.names });
  }
  add(take) {
    const acts = actsOf(take.frames, take.from - 0.05, take.at); if (!acts.length || acts.some((e) => e.kind === 'bail')) return false; take.best = acts.reduce((a, e) => (heft(e) > heft(a) ? e : a)); take.acts = acts; take.id = ++this.n;
    const p = frameAt(take.frames, take.best.a).frame.pos, key = [...new Set(take.names)].sort().join('|'); take.pos = { x: p.x, z: p.z }; take.key = key; const same = this.list.findIndex((o) => o.key === key && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < PART.near);
    if (same >= 0) { if (this.list[same].value >= take.value) return false; this.list.splice(same, 1); } this.list.push(take); this.list.sort((a, b) => worthOf(b) - worthOf(a) || a.id - b.id); this.list.length = Math.min(this.list.length, PART.most); return this.list.includes(take);
  }
  get ready() { return this.list.length >= PART.least; }
}
// which of a line's tricks is the one to wait for
export const heft = (e) => (e.kind === 'air' ? 2.2 * e.high + 1.6 * (e.b - e.a) + 0.6 : e.kind === 'grind' ? 1 + 1.3 * (e.b - e.a) : 0.6 * (e.b - e.a));
