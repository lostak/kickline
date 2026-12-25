// "Tag": one of you is it. Touch somebody and it's them. On a rail you're safe. Longest free wins.
// Who is it is a token: only the one who has it can pass it on, so no two phones ever disagree about a touch, and it
// carries how long each of you has had it, so everybody's table adds up to the same. Pure (tests/tag.accuracy.test.js).
export const TAG = {
  touch: 1.7, up: 1.8,   // meters: this close is a touch, and no higher or lower than that
  head: 3000,            // ms the new one waits before they can tag, so nobody is tagged straight back, or where you all stood at the start
  pace: 1.15,            // the one who is it pushes this much faster: nobody can just roll away for ever
  gone: 4000,            // ms: it has left, so the leader hands it on
  idle: 20000,           // ms without moving: it has put the phone down, the same
};
export const TAG_MIN = 2;
const MAX_IDS = 24, ID = (v) => (typeof v === 'string' && v ? v.slice(0, 80) : null), MS = (v) => Math.max(0, Math.min(1e8, Math.round(Number(v) || 0)));

// n: how often it has moved; it: who; from: who tagged them (null: nobody, it was handed out); at: when, in ms after the start
export const newTag = (it) => ({ n: 0, it, from: null, at: 0, ms: {} });
export function passTag(t, to, el, from = t.it) {
  const at = Math.max(t.at, MS(el)); return { n: t.n + 1, it: to, from, at, ms: { ...t.ms, [t.it]: (t.ms[t.it] || 0) + at - t.at } };
}
// Which of two is the later one. The same count twice (it was handed on as it was passed): a touch beats a hand-out,
// then the earlier, then the lower id, so everybody settles on the same one whatever order they heard them in.
export function laterTag(a, b) {
  if (!a || !b) return a || b || null; if (a.n !== b.n) return a.n > b.n ? a : b;
  if (!a.from !== !b.from) return a.from ? a : b; if (a.at !== b.at) return a.at < b.at ? a : b; return a.it <= b.it ? a : b;
}
export function cleanTag(w) {
  if (!w || !ID(w.it) || !Number.isInteger(w.n) || w.n < 0 || w.n > 1e6) return null; const ms = {};
  for (const [k, v] of Object.entries(w.ms && typeof w.ms === 'object' ? w.ms : {}).slice(0, MAX_IDS)) if (ID(k)) ms[ID(k)] = MS(v);
  return { n: w.n, it: ID(w.it), from: ID(w.from), at: MS(w.at), ms };
}
// how long somebody has had it, el ms into the round
export const hadIt = (t, id, el) => (t ? (t.ms[id] || 0) + (t.it === id ? Math.max(0, el - t.at) : 0) : 0);
// Whole seconds free: since you got here, without the time you were it
export const freeFor = (t, id, el, since = 0) => Math.max(0, Math.floor((el - since - hadIt(t, id, el)) / 1000));
export const safe = (s) => !!(s && s.grind);
export const canTag = (t, id, el) => !!t && t.it === id && el - t.at >= TAG.head;
// The nearest rider there is to tag, and whether that is a touch. others: [{ id, s }]
export function nearest(me, others) {
  let best = null; for (const o of others) { if (!o.s || !o.s.pos) continue; const p = o.s.pos, d = Math.hypot(p.x - me.x, p.z - me.z), up = Math.abs(p.y - me.y); if (!best || d + (safe(o.s) ? 1e3 : 0) < best.d + (best.safe ? 1e3 : 0)) best = { id: o.id, d, safe: safe(o.s), pos: p, touch: d <= TAG.touch && up <= TAG.up && !safe(o.s) }; }
  return best;
}
