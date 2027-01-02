// Arenas and stadiums: a hall for ten thousand people was a drum of bare concrete as far as the town was concerned. It has a foyer of glass all round,
// over it a shell of panels that leans out and turns in again under the roof, and a shallow ribbed roof; one for football is open in the middle, with
// its stands and the grass. structures.js says it is one and where it stops you; as vertices into the trim. Pure (tests/arena.accuracy.test.js).
import { offsetRing, quad } from './trim.js';

export const ARENA = { least: 2500, centre: 6000, open: 25000, step: 3.6, most: 170, high: [12, 48], glass: 0.42, out: 2.1, rise: 0.065, hole: 0.6, solid: 0.74, round: 0.6 };      // m2; m2 of a sports centre that is one hall; m2; m a panel is long; panels round it at most; m high; the share of its height that is foyer; m the shell leans out; of its width the roof rises; the hole over the grass; how much of the string round it it fills; how round that is, 1 a circle
const SHELLS = [[0.62, 0.64, 0.65], [0.5, 0.52, 0.55], [0.34, 0.27, 0.19], [0.66, 0.63, 0.56], [0.2, 0.24, 0.28]], SEATS = [[0.05, 0.12, 0.32], [0.3, 0.04, 0.04], [0.05, 0.2, 0.12], [0.4, 0.26, 0.03]];
const dice = (id, k) => { let h = Math.imul((Number(id) || 0) | 0, 374761393) ^ Math.imul(k + 11, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Do all its corners see its middle? (then a roof can be drawn from the rim inward) */
export function starred(s) { let side = 0; return s.ring.length > 3 && s.ring.every((p, i) => { const q = s.ring[(i + 1) % s.ring.length], k = (p.x - s.x) * (q.z - s.z) - (q.x - s.x) * (p.z - s.z), l = Math.hypot(q.x - p.x, q.z - p.z); if (l < 0.05) return true; if (Math.abs(k) < l * 2) return false; if (!side) side = Math.sign(k); return Math.sign(k) === side; }); }
/** The outline it is drawn by: its own, or the tight string round it where a loading dock or a stair makes a notch in it; null: it is no one round thing */
export function outlineOf(s) {
  if (starred(s)) return s.ring; const P = [...s.ring].sort((a, b) => a.x - b.x || a.z - b.z), half = (L) => { const H = []; for (const p of L) { while (H.length > 1) { const a = H[H.length - 2], b = H[H.length - 1]; if ((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x) > 0) break; H.pop(); } H.push(p); } H.pop(); return H; };
  const hull = [...half(P), ...half([...P].reverse())], area = (r) => r.reduce((v, p, i) => { const q = r[(i + 1) % r.length]; return v + (p.x * q.z - q.x * p.z) / 2; }, 0), H = area(hull) * area(s.ring) < 0 ? hull.reverse() : hull; return s.area / Math.abs(area(H)) >= ARENA.solid ? H : null;      // (a stadium's outline comes with its hole cut into it)
}
const ringed = (r) => { if (!r) return false; let a = 0, l = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; a += (p.x * q.z - q.x * p.z) / 2; l += Math.hypot(q.x - p.x, q.z - p.z); }); return (4 * Math.PI * Math.abs(a)) / (l * l) >= ARENA.round; };
/** Is it one, by its tags and its outline (structures.js shapeOf)? -> { form: 'arena', h, open } or null */
export function arenaOf(t, s) {
  const b = t.building || '', l = t.leisure || ''; if (!/^(stadium|sports_hall|arena|sports_centre|yes|civic|public)$/.test(b) || t.amenity || t['building:min_level']) return null;
  const hall = /^(stadium|sports_hall|arena)$/.test(b) || l === 'stadium' || l === 'ice_rink', centre = l === 'sports_centre' || b === 'sports_centre'; if (!hall && !centre) return null;
  if (s.area < (hall ? ARENA.least : ARENA.centre) || s.wide < 34 || !ringed(outlineOf(s))) return null;
  const known = parseFloat(t.height) > 0 ? parseFloat(t.height) : 0, name = t.name || '', open = !known || known > 14 ? s.area >= ARENA.open && !t['roof:shape'] && !t['roof:movable'] && !/arena|dome|coliseum|cent(er|re)|hall/i.test(name) : false;
  return { form: 'arena', open, h: Math.round(Math.max(ARENA.high[0], Math.min(known ? 110 : ARENA.high[1], known || 8 + Math.sqrt(s.area) * 0.15)) * 10) / 10 };
}
/** The outline with a corner every few meters, so that it can be paneled */
export function paneled(ring, step = ARENA.step) { return ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.z - p.z), n = Math.max(1, Math.round(l / step)); return l < 0.05 ? [] : Array.from({ length: n }, (_, k) => ({ x: p.x + ((q.x - p.x) * k) / n, z: p.z + ((q.z - p.z) * k) / n })); }); }
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); }, tone = (c, k) => c.map((v) => v * k);
/** Into the trim T. s: structures.js shapeOf(its outline); y0: the ground at its foot */
export function drawArena(T, { form: f, id }, s, { y0 = 0, lite = false } = {}) {
  const line = outlineOf(s) || s.ring, round = line.reduce((v, p, i) => v + Math.hypot(line[(i + 1) % line.length].x - p.x, line[(i + 1) % line.length].z - p.z), 0), H = f.h, R = paneled(line, Math.max(ARENA.step, round / ARENA.most) * (lite ? 2 : 1)), n = R.length, skin = SHELLS[Math.floor(dice(id, 1) * (f.open ? 2 : SHELLS.length))], seats = SEATS[Math.floor(dice(id, 2) * SEATS.length)], gy = y0 + H * ARENA.glass, rise = f.open ? 0 : Math.min(10, s.wide * ARENA.rise), eave = y0 + H - rise, lean = Math.min(ARENA.out, H * 0.12), rim = [s.x, s.z];
  // one strip of quads between two rings, each at its own height; col(i): a panel's color
  const strip = (A, ya, B, yb, col) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = [A[i].x, ya, A[i].z], b = [A[j].x, ya, A[j].z], c = [B[j].x, yb, B[j].z], d = [B[i].x, yb, B[i].z], u = b.map((v, k) => v - a[k]), w = d.map((v, k) => v - a[k]); let N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (!Math.hypot(...N)) { const w2 = c.map((v, k) => v - a[k]); N = [u[1] * w2[2] - u[2] * w2[1], u[2] * w2[0] - u[0] * w2[2], u[0] * w2[1] - u[1] * w2[0]]; } quad(T, [a, b, c, d], unit(N), col(i)); } };
  // the foyer: panes between mullions, two floors of them, standing on a plinth
  const wall = (d) => offsetRing(R, d), W0 = wall(0), plinth = y0 + 0.9, mid = plinth + (gy - plinth) * 0.52, pane = (i) => { const k = dice(i, 7); return k < 0.12 ? [0.16, 0.15, 0.12] : tone([0.035, 0.055, 0.07], 0.8 + k * 0.6); };
  const P = wall(0.25); strip(P, y0 - 1.5, P, plinth, () => [0.3, 0.3, 0.29]); strip(P, plinth, W0, plinth, () => [0.34, 0.34, 0.33]); strip(W0, plinth, W0, mid - 0.35, pane); const M = wall(0.3); strip(W0, mid - 0.35, M, mid - 0.35, () => [0.2, 0.2, 0.2]); strip(M, mid - 0.35, M, mid + 0.35, () => tone(skin, 0.9)); strip(M, mid + 0.35, W0, mid + 0.35, () => tone(skin, 0.9)); strip(W0, mid + 0.35, W0, gy, (i) => pane(i + 500));
  if (!lite) for (let i = 0; i < n; i++) { const p = W0[i], q = W0[(i + 1) % n], l = Math.hypot(q.x - p.x, q.z - p.z) || 1, tx = (q.x - p.x) / l, tz = (q.z - p.z) / l, ox = -tz * 0.22, oz = tx * 0.22, a = [p.x - tx * 0.07 + ox, p.z - tz * 0.07 + oz], b = [p.x + tx * 0.07 + ox, p.z + tz * 0.07 + oz]; quad(T, [[a[0], plinth, a[1]], [b[0], plinth, b[1]], [b[0], gy, b[1]], [a[0], gy, a[1]]], [-tz, 0, tx], [0.42, 0.43, 0.44]); }
  // the shell over it: out, up, and in again
  const span = eave - gy, S = [[0.1, gy - 0.05], [lean * 0.72, gy + span * 0.08], [lean, gy + span * 0.4], [lean * 0.9, gy + span * 0.74], [lean * 0.35, gy + span * 0.95], [-0.9, eave + 0.35]], rings = S.map(([d]) => wall(d));
  for (let k = 1; k < S.length; k++) strip(rings[k - 1], S[k - 1][1], rings[k], S[k][1], (i) => (k === 1 ? tone(skin, 0.45) : tone(skin, 0.9 + 0.16 * dice(i, 20 + k) - (i % 8 === 0 ? 0.28 : 0))));
  // the roof, from the rim inward: as far as the middle, or to the edge of the hole
  const lip = rings[S.length - 1], ly = S[S.length - 1][1], toward = (k) => lip.map((p) => ({ x: rim[0] + (p.x - rim[0]) * k, z: rim[1] + (p.z - rim[1]) * k })), roof = [0.46, 0.47, 0.47], at = (k) => ly + (rise - 0.35) * (1 - k * k), rib = (i) => (i % 8 === 0 ? tone(roof, 0.62) : tone(roof, 0.95 + 0.1 * dice(i, 31)));
  if (!f.open) { const K = [1, 0.82, 0.6, 0.36, 0.12, 0.001]; for (let k = 1; k < K.length; k++) strip(toward(K[k - 1]), at(K[k - 1]), toward(K[k]), at(K[k]), rib); return { slabs: [] }; }
  const k0 = ARENA.hole, a = toward(k0), b = toward(k0 - 0.03), c = toward(0.36), deep = y0 + Math.min(2, H * 0.1); strip(lip, ly, a, ly - H * 0.04, rib); strip(a, ly - H * 0.04, b, ly - H * 0.07, () => tone(skin, 0.8));
  strip(toward(0.9), y0 + H * 0.72, c, deep, (i) => (i % 9 === 0 ? [0.4, 0.4, 0.39] : tone(seats, 0.85 + 0.4 * dice(i, 40)))); strip(c, deep, toward(0.001), deep, (i) => (i % 2 ? [0.06, 0.16, 0.035] : [0.07, 0.18, 0.04])); return { slabs: [] };
}
