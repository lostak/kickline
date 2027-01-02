// Where the stick and the buttons of a phone are: as they come, or where you put them (padroom.js), bigger or smaller,
// swapped for a left hand. What you moved is kept for upright and for sideways, as how far each one went from where it
// would be; on another phone, or after a turn, each finds the nearest place where nothing is cut off and nothing covers
// anything else. Pure: no DOM (tests/pads.accuracy.test.js). main.js measures and puts them there.
export const PADS = ['ollie', 'flip', 'shove', 'special', 'grab', 'slide', 'walk'], PIECES = ['stick', ...PADS];
export const PAD = { least: 0.85, most: 1.35, gap: 6, edge: 6, low: 0.36, seeLeast: 0.3, tip: 0.72 };
const num = (v, d, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
export const PLAIN = Object.freeze({ size: 1, see: 1, lefty: false, float: false, up: {}, side: {} });

/** What was kept, made sure of */
export function cleanPads(p) {
  const at = (o) => { const out = {}; for (const k of PIECES) { const q = o && o[k]; if (Array.isArray(q) && q.length === 2 && q.every(Number.isFinite) && (Math.round(q[0]) || Math.round(q[1]))) out[k] = q.map((v) => Math.round(num(v, 0, -2000, 2000))); } return out; };
  const q = p && typeof p === 'object' ? p : {}; return { size: num(q.size, 1, PAD.least, PAD.most), see: num(q.see, 1, PAD.seeLeast, 1), lefty: q.lefty === true, float: q.float === true, up: at(q.up), side: at(q.side) };
}
export const isPlain = (p) => p.size === 1 && p.see === 1 && !p.lefty && !p.float && !Object.keys(p.up).length && !Object.keys(p.side).length;

/** The biggest they can be before the stick and the buttons meet. w: the width between the bars; plain: what the two take at size 1; apart: what stays free (the edges and a gap) */
export const mostSize = (w, plain, apart) => Math.max(PAD.least, Math.min(PAD.most, Math.floor(((w - apart) / plain) * 100) / 100));

const hits = (a, b, gap) => a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
/** The nearest place to `want` ({ x, y, w, h }) inside `area` that stays clear of everything in `solid`; null when there is none */
export function settle(want, area, solid, gap = PAD.gap) {
  const hx = Math.max(area.x, area.x + area.w - want.w), hy = Math.max(area.y, area.y + area.h - want.h), into = (x, y) => ({ ...want, x: Math.min(hx, Math.max(area.x, x)), y: Math.min(hy, Math.max(area.y, y)) });
  const at = into(want.x, want.y); if (!solid.some((s) => hits(at, s, gap))) return at;
  // it can only be stopped by the sides of things: along each of them, and where two of them meet
  const e = 0.01, xs = [at.x, area.x, hx, ...solid.flatMap((s) => [s.x - want.w - gap - e, s.x + s.w + gap + e])], ys = [at.y, area.y, hy, ...solid.flatMap((s) => [s.y - want.h - gap - e, s.y + s.h + gap + e])]; let best = null, far = Infinity;
  for (const x of xs) for (const y of ys) { const q = into(x, y), d = Math.hypot(q.x - at.x, q.y - at.y); if (d < far && !solid.some((s) => hits(q, s, gap))) { far = d; best = q; } }
  return best;
}

/** Every piece in its place. base: { piece: { x, y, w, h } } as they come; moved: { piece: [dx, dy] }; solid: what else is on the screen.
 *  Returns { piece: [dx, dy] }: how far each one really goes. The ones nobody moved stay, and the moved ones go round them. */
export function placeAll(base, moved, area, solid = []) {
  const out = {}, there = [...solid]; for (const k of PIECES) if (base[k] && !moved[k]) { out[k] = [0, 0]; there.push(base[k]); }
  for (const k of PIECES) { const b = base[k], m = moved[k]; if (!b || !m) continue; const q = settle({ ...b, x: b.x + m[0], y: b.y + m[1] }, area, there); const at = q || settle(b, area, there) || b; there.push(at); out[k] = [at.x - b.x, at.y - b.y]; }
  return out;
}
/** Where they may be: between the bars, and not up among the numbers. view: { w, h, t, r, b, l } with the bars' widths */
export function areaOf(v) { const top = Math.max(v.t + PAD.edge, v.h * PAD.low); return { x: v.l + PAD.edge, y: top, w: v.w - v.l - v.r - PAD.edge * 2, h: v.h - v.b - PAD.edge - top }; }
/** A stick that comes to the thumb: where its middle goes for a finger at x, y (size: its width), still all on the screen */
export const under = (x, y, size, v) => [Math.min(v.w - v.r - size / 2 - 2, Math.max(v.l + size / 2 + 2, x)), Math.min(v.h - v.b - size / 2 - 2, Math.max(v.t + size / 2, y))];
