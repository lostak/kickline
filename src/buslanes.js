// Bus lanes, as the map has them (`bus:lanes=yes|yes|designated`, `busway:right=lane`, `lanes:psv=1`, forward and backward): where they lie
// across the street, and what is written in them. Cars keep out, the buses of bus.js drive in them (drive.js). No DOM, no three.
import { LONG } from './bikelanes.js';
export const BUSLANE = { wide: 3, least: 2.55, most: 3.6, other: 2.3, line: 0.2, every: 48, first: 11, near: 12 };       // m; least: narrower is none; other: what the cars keep
const FOR = /^(designated|only)$/, LANE = /^(lane|exclusive_lane)$/, way = (t) => (t.oneway === 'yes' || t.oneway === '1' || t.junction === 'roundabout' ? 1 : t.oneway === '-1' ? -1 : 0);
// the map's lanes from left to right as they are driven: true for a bus lane; `k`: '', ':forward' or ':backward'
const pattern = (t, k) => { for (const w of ['bus', 'psv']) { const v = t[`${w}:lanes${k}`]; if (v && v.split('|').some((q) => FOR.test(q))) return v.split('|').map((q) => FOR.test(q)); } return null; };
const count = (t, k) => { for (const w of ['bus', 'psv']) { const n = parseInt(t[`lanes:${w}${k}`], 10); if (n > 0) return n; } return 0; };
/** Whether the map has a bus lane at this curb (s: -1 left, 1 right of the street as it was drawn), or one that may be at this one */
export function busAt(t, s) {
  if (!t) return false; const ow = way(t), k = s < 0 ? 'left' : 'right'; if (LANE.test(t['busway:' + k] || '') || LANE.test(t['busway:both'] || t.busway || '')) return true;
  if (ow) { const p = pattern(t, ''); return p ? p[(s === ow) ? p.length - 1 : 0] : count(t, '') > 0; }
  return [[':forward', 1], [':backward', -1]].some(([d, w]) => { const p = pattern(t, d); return p ? (s === w ? p[p.length - 1] : p[0]) : count(t, d) > 0; });
}
/**
 * The bus lanes of a street: [{ a, b: m across it, + to the right of the way it was drawn, a < b; dir: 1 driven along it, -1 against it;
 * lines: [m across] where one is painted, solid; edge: -1 or 1 if it is the outermost lane on that side }].
 * side: how much of each side is parked cars and bike lanes (bikelanes.js kerbs()); left: they drive on the left there
 */
export function busLanes(t, hw, side, left = false) {
  const out = []; if (!t || hw < 3) return out; const ow = way(t), n = parseInt(t.lanes, 10) || 0;
  // one direction: its lanes lie from x0 to x1, looked at the way they are driven; curb: the side its curb is on (1 right, -1 left, 0 both)
  const lay = (dir, x0, x1, p, curb) => {
    const m = p.length, W = x1 - x0, i0 = p.indexOf(true), i1 = p.lastIndexOf(true); if (i0 < 0) return; const runs = []; for (let i = i0; i <= i1; i++) if (p[i]) { const r = runs[runs.length - 1]; if (r && r[1] === i) r[1]++; else runs.push([i, i + 1]); }
    const beside = (k) => (dir * k > 0 ? side.right : side.left) > 0.6;                  // parked cars or a bike lane, that way
    for (const [i, j] of runs) {
      const w = W / m, L = i === 0 && curb <= 0, R = j === m && curb >= 0; let a = x0 + i * w, b = x0 + j * w; if (j - i === m) continue;
      // (drawn narrower than it is: at the curb it takes the room it needs, if the cars keep enough)
      if (w < BUSLANE.least) { if (j - i > 1 || !(L || R) || W - BUSLANE.least < BUSLANE.other) continue; if (R) a = b - BUSLANE.least; else b = a + BUSLANE.least; }
      if (w > BUSLANE.most) { if (R) a = b - BUSLANE.wide * (j - i); else if (L) b = a + BUSLANE.wide * (j - i); }
      const lines = []; if (L ? beside(-1) : i > 0) lines.push(a); if (R ? beside(1) : j < m) lines.push(b);
      out.push({ a: dir > 0 ? a : -b, b: dir > 0 ? b : -a, dir, lines: lines.map((v) => v * dir), edge: L ? -dir : R ? dir : 0 });
    }
  };
  const one = (m, k, curb) => { const p = Array(Math.max(m, k + 1)).fill(false); for (let i = 0; i < k; i++) p[curb > 0 ? p.length - 1 - i : i] = true; return p; }, drv = left ? -1 : 1, FL = hw - side.left, FR = hw - side.right;
  if (ow) {
    const [x0, x1] = ow > 0 ? [-FL, FR] : [-FR, FL], s = (k) => LANE.test(t['busway:' + k] || t['busway:both'] || ''); let p = pattern(t, '');
    if (!p) { const L = s(ow > 0 ? 'left' : 'right'), R = s(ow > 0 ? 'right' : 'left'), any = LANE.test(t.busway || '') || count(t, '') > 0; if (!L && !R && !any) return out; const k = Math.max(1, count(t, '')); p = one(n || 2, L && !R ? 0 : L || R ? 1 : k, L && !R ? -1 : L || R ? 1 : drv); if (L) p[0] = true; }
    lay(ow, x0, x1, p, 0);
  } else for (const dir of [1, -1]) {
    const d = dir > 0 ? ':forward' : ':backward', s = dir * drv, k = s > 0 ? 'right' : 'left', free = s > 0 ? FR : FL, tagged = LANE.test(t['busway:' + k] || t['busway:both'] || t.busway || '');
    const c = count(t, d) || (count(t, '') > 1 ? 1 : 0), p = pattern(t, d) || (tagged || c ? one(Math.max(2, parseInt(t['lanes' + d], 10) || Math.round(n / 2)), Math.max(1, Math.min(2, c)), drv) : null); if (!p) continue;
    if (p.length < 2) continue; lay(dir, drv > 0 ? 0 : -free, drv > 0 ? free : 0, p, drv);
  }
  return out;
}

// What a country writes in them, from the nearest word to the furthest as the driver comes to it, and whether the asphalt is red
const GB = [[49.8, 50.95, -6.5, 1], [50.95, 61, -5.45, 1.9], [54, 61, -7.7, -5.45]], AU = [-48, -9.9, 112, 179], RED = [...GB, AU], BRITISH = [...RED, [51.3, 55.5, -11, -5.4], [22.1, 22.6, 113.8, 114.5]], inside = (B, lat, lon) => B.some(([a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d);
/** region: region.js ('na', 'bayarea' ... or null) */
export const busPaint = (lat, lon, american = false) => (american ? { words: ['BUS', 'ONLY'], red: true } : { words: inside(BRITISH, lat, lon) ? ['LANE', 'BUS'] : ['BUS'], red: inside(RED, lat, lon) });

// The letters, in strokes like the bicycle's: 1 wide and 1 high here
const LETTERS = {
  B: [[0, 0, 0, 1], [0, 1, 0.7, 1], [0.7, 1, 0.95, 0.88], [0.95, 0.88, 0.95, 0.64], [0.95, 0.64, 0.7, 0.53], [0, 0.53, 0.75, 0.53], [0.75, 0.53, 1, 0.4], [1, 0.4, 1, 0.13], [1, 0.13, 0.75, 0], [0.75, 0, 0, 0]],
  U: [[0, 1, 0, 0.18], [0, 0.18, 0.25, 0], [0.25, 0, 0.75, 0], [0.75, 0, 1, 0.18], [1, 0.18, 1, 1]], S: [[1, 0.86, 0.75, 1], [0.75, 1, 0.25, 1], [0.25, 1, 0, 0.86], [0, 0.86, 0, 0.64], [0, 0.64, 0.25, 0.53], [0.25, 0.53, 0.75, 0.47], [0.75, 0.47, 1, 0.36], [1, 0.36, 1, 0.14], [1, 0.14, 0.75, 0], [0.75, 0, 0.25, 0], [0.25, 0, 0, 0.14]],
  O: [[0, 0.2, 0, 0.8], [0, 0.8, 0.28, 1], [0.28, 1, 0.72, 1], [0.72, 1, 1, 0.8], [1, 0.8, 1, 0.2], [1, 0.2, 0.72, 0], [0.72, 0, 0.28, 0], [0.28, 0, 0, 0.2]], N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]], L: [[0, 1, 0, 0], [0, 0, 1, 0]],
  Y: [[0, 1, 0.5, 0.48], [1, 1, 0.5, 0.48], [0.5, 0.48, 0.5, 0]], A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.2, 0.36, 0.8, 0.36]], E: [[0, 0, 0, 1], [0, 1, 1, 1], [0, 0.52, 0.8, 0.52], [0, 0, 1, 0]],
};
export const LETTER = { high: 2.3, wide: 0.42, gap: 0.17, stroke: 0.1, row: 1.5 };      // m
/** Strokes for signTriangles(): the words of busPaint(), the nearest one first, in the middle of the lane */
export function busWords(words) {
  const out = [], { high, wide, gap, stroke, row } = LETTER;
  words.forEach((w, r) => { const W = w.length * wide + (w.length - 1) * gap; [...w].forEach((c, i) => { for (const [x0, y0, x1, y1] of LETTERS[c]) { const X = (x) => -W / 2 + i * (wide + gap) + x * wide, Y = (y) => (r * (high + row) + y * high) / LONG; out.push([X(x0), Y(y0), X(x1), Y(y1), stroke]); } }); });
  return out;
}
