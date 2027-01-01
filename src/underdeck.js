// The ground under a bridge. The aerial photo has the bridge itself there, with the cars that were on it that day: laid on the land below, it is lanes
// and smeared trucks running up a bank. What is really there is bare: gravel, dust and dry earth, where rain never comes. Pure (tests/underdeck.accuracy.test.js).
import { asphalt } from './carparks.js';

export const UNDER = { room: 2.2, past: 0.8, least: 1.9, cell: 2, fine: 0.75, color: [0.27, 0.245, 0.21], dust: [0.33, 0.315, 0.29] };      // m: under less than this there is no seeing; wider than the deck by this on either side (a photo leans); half as wide at least (a footbridge hides nothing much); pieces; pieces at an edge
// What is left of a small piece that lies across an edge: cut where the edge goes through its sides, so the edge is a line and not a row of teeth
function cutOff(T, out) {
  const O = T.map((p) => !!out(p.x, p.z)), n = O.filter(Boolean).length; if (n === 0 || n === 3) return !n && !out((T[0].x + T[1].x + T[2].x) / 3, (T[0].z + T[1].z + T[2].z) / 3) ? [T] : [];
  const at = (p, q) => { let a = p, b = q; for (let i = 0; i < 9; i++) { const m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; if (out(m.x, m.z)) b = m; else a = m; } return a; };      // p is laid, q is not
  const k = O.indexOf(n === 1), a = T[k], b = T[(k + 1) % 3], c = T[(k + 2) % 3]; if (n === 2) return [[a, at(a, b), at(a, c)]]; const u = at(b, a), v = at(c, a); return [[u, b, c], [u, c, v]];
}
/** What to lay, as triangles with their top up [[{ x, z } x 3]]. decks: bridges.js; out(x, z): none there (the park's own floor, water); R: m from the middle */
export function underDecks(decks, out = () => false, R = Infinity) {
  const lanes = []; for (const d of decks || []) {
    if (d.hw < UNDER.least) continue; let run = []; const end = () => { if (run.length > 1) lanes.push({ pts: run, hw: d.hw + UNDER.past }); run = []; };
    for (let i = 1; i < d.line.length; i++) { const a = d.line[i - 1], b = d.line[i]; if (Math.max(d.under[i - 1], d.under[i]) < UNDER.room || Math.min(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z)) > R + 30) { end(); continue; } if (!run.length) run.push(a); run.push(b); } end();
  }
  const tri = [], mid = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }), lay = (T) => {
    const [a, b, c] = T, m = { x: (a.x + b.x + c.x) / 3, z: (a.z + b.z + c.z) / 3 }, n = [a, b, c, mid(a, b), mid(b, c), mid(c, a), m].filter((p) => out(p.x, p.z)).length; if (n === 7 || Math.hypot(m.x, m.z) > R) return; if (!n) { tri.push(T); return; }
    const e = [Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(b.x - c.x, b.z - c.z), Math.hypot(c.x - a.x, c.z - a.z)], l = Math.max(...e); if (l < UNDER.fine) { tri.push(...cutOff(T, out)); return; }      // (an edge: in two across its longest side, until small)
    const k = e.indexOf(l), [p, q, r] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b], h = mid(p, q); lay([p, h, r]); lay([h, q, r]);
  };
  for (const T of asphalt([], lanes, UNDER.cell)) lay(T); return tri;
}
const noise = (x, z) => { const h = (i, j) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }, i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
/** The color of it at a place, linear: earth here, dust there */
export const underColor = (x, z) => { const k = noise(x / 6 + 40, z / 6 + 7) * 0.7 + noise(x / 1.7, z / 1.7) * 0.3; return UNDER.color.map((v, i) => v + (UNDER.dust[i] - v) * k); };
