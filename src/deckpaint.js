// What is painted on a road bridge, and its sidewalks: the lines of the street carry on over it, a highway has its edge
// lines, and where a bridge is wide enough for a sidewalk each side that is paved. Where two bridges run into one (an
// on-ramp), neither paints across the other. Pure: triangles lying on the deck; render.js draws them with the streets' paint.
import { roadHalfWidth } from './streets.js';
import { PARA_W } from './bridges.js';

export const PAINT = { w: 0.12, edge: 0.15, dash: 3, gap: 3, far: 9, in: 0.35, up: 0.018, walk: 0.9, curb: 0.16 };
//  m: a line's width, an edge line's; a dash and the gap after it, on a highway; an edge line from the rail or the curb; over
//  the deck; the narrowest strip that is a sidewalk; the curb beside it

/** What is on one deck: { lines: [{ off, w, dash: gap or 0, color }], walks: [[from, to]] } in m across, left is minus. t: the way's tags; back: the deck runs the other way (an approach at the way's start) */
export function deckLayout(t = {}, hw, na = false, back = false) {
  const half = hw - PARA_W, fast = /^(motorway|trunk)(_link)?$/.test(t.highway), link = /_link$/.test(t.highway), n = parseInt(t.lanes, 10) || 0;
  const car = fast ? half : Math.min(half, roadHalfWidth(t) || half), walk = half - car >= PAINT.walk && t.sidewalk !== 'no' && t.sidewalk !== 'none', lines = [], oneway = t.oneway === 'yes' || t.oneway === '1' || t.highway === 'motorway' || t.highway === 'motorway_link';
  const road = walk ? car : half, lanes = Math.max(1, Math.min(8, n || (oneway ? (link ? 1 : t.highway === 'motorway' ? 2 : 1) : 2))), s = back ? -1 : 1, e = road - PAINT.in, put = (off, color, dash = 0, w = PAINT.w) => lines.push({ off: off * s, w, dash, color });
  if (oneway) {
    // the edge lines of a highway: in North America the left one is yellow
    const x0 = fast ? -e : -road, x1 = fast ? e : road; if (fast) { put(-e, na ? 'yellow' : 'white', 0, PAINT.edge); put(e, 'white', 0, PAINT.edge); }
    for (let k = 1; k < lanes; k++) put(x0 + ((x1 - x0) * k) / lanes, 'white', fast ? PAINT.far : PAINT.gap);
  } else if (/^(motorway|trunk|primary|secondary|tertiary)/.test(t.highway) || lanes >= 2 && n) {
    const each = Math.max(1, Math.floor(lanes / 2));
    if (na && road >= 5) { put(-0.18, 'yellow'); put(0.18, 'yellow'); } else put(0, na ? 'yellow' : 'white', na || each > 1 ? 0 : PAINT.gap);
    for (let k = 1; k < each; k++) for (const q of [-1, 1]) put((q * road * k) / each, 'white', PAINT.gap);
    if (fast) for (const q of [-1, 1]) put(q * e, 'white', 0, PAINT.edge);
  }
  return { lines, walks: walk ? [[-half, -car], [car, half]] : [] };
}

const plain = (d) => String(d.id).replace(/e\d+$/, '');
// another bridge at the same height there: others(roads)(d, the bridge it goes up to) -> { near, taken(x, z, y) }
function others(roads) {
  const boxes = roads.map((d) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of d.line) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } return { d, x0: x0 - d.hw, x1: x1 + d.hw, z0: z0 - d.hw, z1: z1 + d.hw }; });
  return (d, of) => {
    const near = boxes.filter((b) => b.d !== d && plain(b.d) !== plain(of) && d.line.some((p) => p.x > b.x0 - d.hw && p.x < b.x1 + d.hw && p.z > b.z0 - d.hw && p.z < b.z1 + d.hw));
    return { near, taken: (x, z, y) => near.some(({ d: o, x0, x1, z0, z1 }) => {
      if (x < x0 || x > x1 || z < z0 || z > z1) return false;
      for (let i = 1; i < o.line.length; i++) { const a = o.line[i - 1], b = o.line[i], ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez || 1, t = ((x - a.x) * ex + (z - a.z) * ez) / l2; if (t < 0 || t > 1) continue; if (Math.hypot(x - a.x - ex * t, z - a.z - ez * t) < o.hw + 0.1 && Math.abs(o.top[i - 1] + (o.top[i] - o.top[i - 1]) * t - y) < 1.5) return true; }
      return false;
    }) };
  };
}

/** decks: of buildBridges. -> { white, yellow }: flat lists of triangles facing up; and walk, a Map: deck -> { car: half the roadway, on(i, side): is there a sidewalk beside its i-th piece } for bridgeDeckGeometry */
export function deckPaint(decks, na = false, most = Infinity) {
  const out = { white: [], yellow: [], walk: new Map() }, roads = (decks || []).filter((d) => d.kind === 'road' && !d.steps && d.line.length > 1), by = new Map(roads.filter((d) => d.tags).map((d) => [String(d.id), d]));
  const other = others(roads);
  for (const d of roads) {
    if (d.line.every((p) => Math.hypot(p.x, p.z) > most)) continue;
    // an approach has no tags of its own: those of the bridge it goes up to, the other way round at that one's start
    const of = d.tags ? d : by.get(plain(d)); if (!of) continue;
    const L = d.line, n = L.length, far = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), A = of.line[0], B = of.line[of.line.length - 1], back = of !== d && Math.min(far(L[0], A), far(L[n - 1], B)) < Math.min(far(L[0], B), far(L[n - 1], A));
    const { lines, walks } = deckLayout(of.tags, d.hw, na, back); if (!lines.length && !walks.length) continue;
    const nrm = L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; });
    const { near, taken } = other(d, of);
    const at = (i, t, off, up) => { const a = L[i], b = L[i + 1], m = nrm[i], q = nrm[i + 1]; return [a.x + (b.x - a.x) * t + (m[0] + (q[0] - m[0]) * t) * off, d.top[i] + (d.top[i + 1] - d.top[i]) * t + up, a.z + (b.z - a.z) * t + (m[1] + (q[1] - m[1]) * t) * off]; };
    const quad = (list, i, t0, t1, o0, o1, up) => {
      const a = at(i, t0, o0, up), b = at(i, t0, o1, up), c = at(i, t1, o1, up), e = at(i, t1, o0, up), m = at(i, (t0 + t1) / 2, (o0 + o1) / 2, 0); if (near.length && taken(m[0], m[2], m[1])) return null;
      const flip = (c[0] - a[0]) * (b[2] - a[2]) - (c[2] - a[2]) * (b[0] - a[0]) < 0; for (const v of flip ? [a, c, b, a, e, c] : [a, b, c, a, c, e]) list.push(...v); return flip;
    };
    const W = new Set(); if (walks.length) out.walk.set(d, { car: walks[1][0], on: (i, side) => W.has(i * side + side) });
    let along = 0;
    for (let i = 0; i < n - 1; i++) {
      const l = far(L[i], L[i + 1]), cut = near.length ? Math.max(1, Math.ceil(l / 2)) : 1; if (l < 1e-6) continue;
      for (const { off, w, dash, color } of lines) {
        if (!dash) { for (let k = 0; k < cut; k++) quad(out[color], i, k / cut, (k + 1) / cut, off - w / 2, off + w / 2, PAINT.up); continue; }
        const per = PAINT.dash + dash; for (let s = Math.floor(along / per) * per; s < along + l; s += per) { const t0 = Math.max(0, (s - along) / l), t1 = Math.min(1, (s + PAINT.dash - along) / l); if ((t1 - t0) * l > 0.05) quad(out[color], i, t0, t1, off - w / 2, off + w / 2, PAINT.up); }
      }
      for (const [o0, o1] of walks) {
        const s = o0 < 0 ? -1 : 1, c = o0 < 0 ? o1 : o0, m = at(i, 0.5, (o0 + o1) / 2, 0); if (near.length && taken(m[0], m[2], m[1])) continue;
        W.add(i * s + s); quad(out.white, i, 0, 1, Math.min(c, c - s * PAINT.curb), Math.max(c, c - s * PAINT.curb), PAINT.up);
      }
      along += l;
    }
  }
  return out;
}

/** The lamps of road bridges, standing on their parapets: [{ x, z, y: the deck there, h, ax, az }], as streetscape.js streetLamps has them. Both sides in turn on a street, one on a highway; none where the map says it is unlit */
export const DECK_LAMP = { street: 17, fast: 46, h: 8, mast: 10.5 };      // m along from one to the next (on a street the next is across), how high
export function deckLamps(decks, most = Infinity, max = 240) {
  const roads = (decks || []).filter((d) => d.kind === 'road' && !d.steps && !d.ramp && d.tags && d.line.length > 1), other = others(roads), out = [];
  for (const d of roads) {
    if (d.tags.lit === 'no' || d.tags.lit === 'disused' || d.len < 20) continue; const fast = /^(motorway|trunk)(_link)?$/.test(d.tags.highway), step = fast ? DECK_LAMP.fast : DECK_LAMP.street, { taken } = other(d, d), L = d.line;
    for (let i = 1, s = 0, next = Math.min(step / 2, d.len / 2), k = 0; i < L.length; i++) {
      const a = L[i - 1], b = L[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1e-9, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      for (; next <= s + l; next += step, k++) {
        const t = (next - s) / l, side = fast || k % 2 ? 1 : -1, o = (d.hw - PARA_W / 2) * side, x = a.x + (b.x - a.x) * t + nx * o, z = a.z + (b.z - a.z) * t + nz * o, y = d.top[i - 1] + (d.top[i] - d.top[i - 1]) * t;
        if (Math.hypot(x, z) > most || taken(x, z, y) || out.some((q) => Math.hypot(q.x - x, q.z - z) < 12 && Math.abs(q.y - y) < 4)) continue;
        out.push({ x, z, y, h: fast ? DECK_LAMP.mast : DECK_LAMP.h, ax: -nx * side, az: -nz * side });
      }
      s += l;
    }
  }
  return out.sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z)).slice(0, max);
}
/**
 * What those lamps light: the field of the street lamps (nightlight.js) lies on the ground, so a deck has a skin of light of
 * its own, laid over the road and up the insides of its walls. lamps: of deckLamps; pool(d, h): how much of its light a lamp
 * h up throws d from its foot; wall: how high the parapet is. -> { pos, lum }: triangles and, for each corner, the light there
 */
export const GLOW = { road: 0.1, walk: 0.34, wall: 0.3, over: 0.035 };      // how much of the light asphalt, paving and concrete give back; m over the deck
export function deckGlow(decks, lamps, pool, { reach, arm, wall, walks = null, most = Infinity }) {
  const pos = [], lum = [], heads = lamps.map((l) => ({ x: l.x + l.ax * arm, z: l.z + l.az * arm, y: l.y, h: l.h, r: reach * l.h }));
  for (const d of (decks || []).filter((q) => q.kind === 'road' && !q.steps)) {
    const L = d.line, hi = d.hw - PARA_W - 0.01, W = walks && walks.get(d), car = W ? W.car : hi, near = heads.filter((h) => L.some((p) => Math.hypot(p.x - h.x, p.z - h.z) < h.r + d.hw)); if (!near.length || L.every((p) => Math.hypot(p.x, p.z) > most)) continue;
    // across: how far out, how high over the deck, what it gives back
    const X = [[-hi, wall, GLOW.wall], [-hi, GLOW.over, GLOW.wall], [-hi, GLOW.over, W ? GLOW.walk : GLOW.road], [-car, GLOW.over, W ? GLOW.walk : GLOW.road], [-car, GLOW.over, GLOW.road], [-car / 2, GLOW.over, GLOW.road], [0, GLOW.over, GLOW.road]], A = [...X, ...X.slice(0, -1).reverse().map(([o, y, g]) => [-o, y, g])];
    const rows = []; L.forEach((p, i) => {
      const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      rows.push(A.map(([o, y, g]) => { const x = p.x + nx * o, z = p.z + nz * o; let e = 0; for (const h of near) if (Math.abs(h.y - d.top[i]) < 3) e += pool(Math.hypot(x - h.x, z - h.z), h.h); return [x, d.top[i] + y, z, e * g]; }));
    });
    for (let i = 1; i < rows.length; i++) for (let k = 1; k < A.length; k++) {
      if (A[k][0] === A[k - 1][0] && A[k][1] === A[k - 1][1]) continue; const a = rows[i - 1][k - 1], b = rows[i - 1][k], c = rows[i][k], e = rows[i][k - 1]; if (a[3] + b[3] + c[3] + e[3] < 1e-4) continue;
      for (const v of [a, b, c, a, c, e]) { pos.push(v[0], v[1], v[2]); lum.push(v[3]); }
    }
  }
  return { pos, lum };
}
