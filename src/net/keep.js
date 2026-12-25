// "Keep it alive": one clock for all of you, and it only runs down. Every line anybody banks puts time back on it, a slam
// takes some off, and the longer you last the less a line buys. No winner: you all go out together.
// Pure (tests/keep.accuracy.test.js). Everybody works it out from the running totals each phone sends anyway, so a message
// that is lost, late or doubled changes nothing for long, and the leader's copy, sent with the round, is the one that counts.
export const KEEP = {
  first: 25000, most: 40000,        // ms on the clock at the start, and never more than this
  base: 3, more: 3.2, over: 400,    // s for a line: base + more x log2(1 + points / over)
  least: 100,                       // points a line needs to count at all
  tire: 300000, floor: 0.3,         // it buys less and less over this many ms, down to this share
  crew: 0.35,                       // and this much less for each rider past the first
  slam: 2000,                       // ms a slam costs
};
const MAX_IDS = 24, ID = (v) => (typeof v === 'string' && v ? v.slice(0, 80) : null), MS = (v) => Math.max(0, Math.min(1e8, Math.round(Number(v) || 0)));

// what a line of `pts` buys, in ms, el ms into the round with n of you
export const buys = (pts, el, n = 1) => (pts < KEEP.least ? 0 : Math.round(1000 * (KEEP.base + KEEP.more * Math.log2(1 + pts / KEEP.over)) * Math.max(KEEP.floor, 1 - el / KEEP.tire) / (1 + KEEP.crew * (Math.max(1, n) - 1))));

// due: when it runs out, ms after the start; n: how many started; lines: how many were banked;
// by: { id: [points so far, slams so far, ms they put on] }; last: { id, ms } the last thing that moved it (ms < 0: a slam)
export const newKeep = (n) => ({ due: KEEP.first, n: Math.max(1, n), lines: 0, by: {}, last: null });
// Somebody's totals, heard el ms into the round. -> the same one if that says nothing new
export function heard(k, id, pts, slams, el) {
  const was = k.by[id] || [0, 0, 0], more = pts - was[0], fell = slams - was[1]; if (!(more > 0) && !(fell > 0)) return k;
  let { due, lines, last } = k, on = was[2];
  if (fell > 0) { const c = Math.min(fell, 3) * KEEP.slam; due = Math.max(Math.min(due, el), due - c); last = { id, ms: -c }; }
  if (more > 0) { const to = Math.min(due + buys(more, el, k.n), Math.max(due, el + KEEP.most)), ms = to - due; due = to; if (more >= KEEP.least) { lines++; on += ms; last = { id, ms }; } }
  return { ...k, due, lines, last, by: { ...k.by, [id]: [Math.max(was[0], pts), Math.max(was[1], slams), on] } };
}
export const leftOf = (k, el) => Math.max(0, k.due - Math.max(0, el));
// off the wire: checked, and null for rubbish
export function cleanKeep(w) {
  if (!w || typeof w !== 'object' || !Number.isFinite(w.due) || !Number.isInteger(w.n) || w.n < 1 || w.n > MAX_IDS) return null; const by = {};
  for (const [id, v] of Object.entries(w.by && typeof w.by === 'object' ? w.by : {}).slice(0, MAX_IDS)) if (ID(id) && Array.isArray(v)) by[ID(id)] = [MS(v[0]), MS(v[1]), MS(v[2])];
  const l = w.last && ID(w.last.id) && Number.isFinite(w.last.ms) ? { id: ID(w.last.id), ms: Math.max(-1e6, Math.min(1e6, Math.round(w.last.ms))) } : null;
  return { due: MS(w.due), n: w.n, lines: MS(w.lines), by, last: l };
}
export const mmss = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
