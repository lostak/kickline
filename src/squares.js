// The squares and promenades of the map, paved. From above a square in the shade of its houses looks like a lawn, and the ground's
// shader made one of it: the plaza in front of MACBA was grass. The map tiles say which ground is there to walk on (OpenMapTiles
// transportation, class "path", as areas), with the lawns and ponds in it cut out; they go into the same mask as the strips between
// the sidewalks and the walls (paving.js). No DOM, no three (tests/squares.accuracy.test.js).
import { pxToLon, pxToLat } from './geo.js';
import { ringArea } from './mvt.js';
import { makeBlocker } from './canopy.js';

export const SQUARE = { least: 30, gap: 5, park: 8, piece: 2, kinds: /^(pedestrian|footway|platform)$/ };      // m2; m from a wall, and from a skatepark, to a square that is still the square, looked at in pieces of this many; what people walk on as an area

/** Is this area of the tiles ground to walk on? Not a bridge, a deck over the street or a passage under it */
export const isSquare = (p = {}) => p.class === 'path' && SQUARE.kinds.test(p.subclass || '') && !p.brunnel && !(+p.layer);
/** [{ pts, holes }] within R metres, pts and holes rings of { x, z } */
export function squaresFromTiles(tiles, frame, R) {
  const out = [], size = (r) => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p.x * q.z - q.x * p.z; }, 0)) / 2;
  for (const t of tiles || []) {
    const L = t.layers && t.layers.transportation; if (!L) continue; const E = L.extent;
    const local = (r) => r.map(([x, y]) => frame.toLocal(pxToLat((t.y + y / E) * 256, t.z), pxToLon((t.x + x / E) * 256, t.z)));
    for (const f of L.features) {
      if (f.type !== 3 || !isSquare(f.props)) continue; let sign = 0, now = null;
      for (const r of f.rings) {
        if (r.length < 4) continue; const s = Math.sign(ringArea(r)); if (!s) continue; if (!sign) sign = s;
        if (s !== sign) { if (now) now.holes.push(local(r)); continue; }
        const pts = local(r), X = pts.map((p) => p.x), Z = pts.map((p) => p.z); now = null;
        if (Math.min(...X) > R || Math.max(...X) < -R || Math.min(...Z) > R || Math.max(...Z) < -R || size(pts) < SQUARE.least) continue; out.push(now = { pts, holes: [] });
      }
    }
  }
  return out;
}
/** Is (x, z) on one of them? null without any */
export function onSquare(squares) { if (!squares || !squares.length) return null; const on = makeBlocker({ polys: squares.map((s) => s.pts), cell: 32 }), off = makeBlocker({ polys: squares.flatMap((s) => s.holes), cell: 32 }); return (x, z) => on(x, z) && !off(x, z); }
/** The strip between a square and a wall or the skatepark on it: nobody leaves grass there. walls: rings; on: onSquare; stop(x, z): something else begins. Quads for pavingMask */
export function squareEdges(walls, on, stop = () => false, R = Infinity, gap = SQUARE.gap) {
  const out = []; if (!on) return out;
  for (const w of walls) {
    let area = 0; w.forEach((a, i) => { const b = w[(i + 1) % w.length]; area += a.x * b.z - b.x * a.z; }); const sg = area > 0 ? 1 : -1;
    w.forEach((a, i) => {
      const b = w[(i + 1) % w.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 0.4 || Math.min(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z)) > R + 20) return;
      const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, nx = dz * sg, nz = -dx * sg, n = Math.max(1, Math.round(l / SQUARE.piece)), far = [];
      for (let k = 0; k < n; k++) { const s = ((k + 0.5) / n) * l, x = a.x + dx * s, z = a.z + dz * s; let d = 0.4; while (d <= gap && !on(x + nx * d, z + nz * d) && !stop(x + nx * d, z + nz * d)) d += 0.4; far.push(d <= gap && on(x + nx * d, z + nz * d) ? d : 0); }
      for (let k = 0; k < n; k++) {
        const d = far[k]; if (d < 0.5) continue; const P = (s, e) => ({ x: a.x + dx * s + nx * e, z: a.z + dz * s + nz * e }), s0 = (k / n) * l - 0.3, s1 = ((k + 1) / n) * l + 0.3;
        out.push([P(s0, -0.5), P(s1, -0.5), P(s1, d + 0.8), P(s0, d + 0.8)]);
      }
    });
  }
  return out;
}
/** Draws them into the mask of paving.js: 128 at an edge, 127 more or less a cell further in or out */
export function squareMask(squares, R, n, px = new Uint8Array(n * n)) {
  const k = n / (R * 2), clamp = (v) => Math.max(0, Math.min(n - 1, v));
  for (const { pts, holes } of squares) {
    const rings = [pts, ...holes].map((r) => r.map((p) => [(p.x + R) * k - 0.5, (p.z + R) * k - 0.5])), edges = rings.flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length]])).filter(([a, b]) => a[0] !== b[0] || a[1] !== b[1]);
    const z0 = Math.max(0, Math.floor(Math.min(...rings[0].map((p) => p[1]))) - 1), z1 = Math.min(n - 1, Math.ceil(Math.max(...rings[0].map((p) => p[1]))) + 1), x0 = clamp(Math.floor(Math.min(...rings[0].map((p) => p[0]))) - 1), x1 = clamp(Math.ceil(Math.max(...rings[0].map((p) => p[0]))) + 1);
    if (z1 < z0) continue; const w = x1 - x0 + 1, h = z1 - z0 + 1, mine = new Int8Array(w * h).fill(-1), d = new Float32Array(w * h).fill(1);      // (which side of the edge, and how far from it, a cell at most)
    for (let j = 0; j < h; j++) {
      const z = j + z0, cut = []; for (const [a, b] of edges) if ((a[1] > z) !== (b[1] > z)) cut.push(a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]));
      cut.sort((a, b) => a - b); for (let c = 0; c + 1 < cut.length; c += 2) { const from = Math.max(x0, Math.ceil(cut[c])), to = Math.min(x1, Math.floor(cut[c + 1])); if (to >= from) mine.fill(1, j * w + from - x0, j * w + to - x0 + 1); }
    }
    for (const [a, b] of edges) {
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz, steps = Math.max(1, Math.ceil(Math.sqrt(l2)));
      for (let s = 0; s <= steps; s++) {      // (along the edge, and the cells beside it)
        const x = a[0] + (dx * s) / steps, z = a[1] + (dz * s) / steps;
        for (let j = Math.max(z0, Math.floor(z) - 1); j <= Math.min(z1, Math.floor(z) + 2); j++) for (let i = Math.max(x0, Math.floor(x) - 1); i <= Math.min(x1, Math.floor(x) + 2); i++) {
          const t = Math.max(0, Math.min(1, ((i - a[0]) * dx + (j - a[1]) * dz) / l2)), q = Math.hypot(a[0] + dx * t - i, a[1] + dz * t - j), o = (j - z0) * w + i - x0; if (q < d[o]) d[o] = q;
        }
      }
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; if (mine[o] < 0 && d[o] >= 1) continue; const v = Math.max(0, Math.min(255, Math.round(128 + mine[o] * d[o] * 127))), at = (j + z0) * n + i + x0; if (v > px[at]) px[at] = v; }
  }
  return px;
}
