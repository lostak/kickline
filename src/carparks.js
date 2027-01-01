// Parking lots, alleys and driveways of the real map. From above a parking lot is a smear of cars lying flat on the ground (Bondi, Venice); the
// map has its outline, and the lanes through it. So: asphalt over it, bays painted along the lanes, and cars standing in them, in the
// colors and makes of the country (streetscape.js). An alley behind the houses and the way into a lot get asphalt too, and a dropped curb where they meet
// the street. Pure: place.js asks, render.js (buildRoads) draws. tests/carparks.accuracy.test.js
import { makeBlocker } from './canopy.js';

export const LOT = {
  bay: [2.6, 5], along: [5.9, 2.25], aisle: 2.9,      // m: wide and deep, square to the lane; long and wide, beside it; half a lane between two rows
  least: 45, full: 0.66, most: 260, line: 0.1,        // m2 of the smallest lot; how much of it is taken; cars in all; m, a painted line
  hw: { parking_aisle: 2.9, alley: 2, driveway: 1.6, 'drive-through': 1.6, '': 2.6 }, short: 3, step: 0.5,      // half the width of a service way the map gives none; m of the shortest worth drawing; m it is looked at in
};
const num = (v) => { const n = parseFloat(v); return n > 0 ? n : 0; }, off = (v) => v && v !== 'no';
const LOOSE = /^(unpaved|gravel|fine_gravel|dirt|earth|ground|grass|sand|mud|compacted|pebblestone|woodchips|grass_paver|rock)$/;
const dist = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z); };
const area = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const b = r[(i + 1) % r.length]; a += r[i].x * b.z - b.x * r[i].z; } return a / 2; };
const inRing = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].z > z) !== (r[j].z > z) && x < ((r[j].x - r[i].x) * (z - r[i].z)) / (r[j].z - r[i].z) + r[i].x) c = !c; return c; };
const open = (t) => !off(t.tunnel) && !off(t.bridge) && !off(t.covered) && !off(t.indoor) && !(num(String(t.layer || '').replace('-', ''))) && t.location !== 'underground';

/** The lots out in the open: [{ id, pts, side }], side: a strip of bays beside a street */
export function lotsOf(around, local, R = Infinity) {
  const out = []; for (const el of around) {
    const t = el.tags || {}; if (t.amenity !== 'parking' || off(t.building) || !open(t) || /^(underground|multi-storey|rooftop|sheds|carports|garage_boxes|half_on_kerb|on_kerb)$/.test(t.parking || '') || el.type === 'node') continue;
    let pts = local(el); if (pts.length > 3 && Math.hypot(pts[0].x - pts.at(-1).x, pts[0].z - pts.at(-1).z) < 0.05) pts = pts.slice(0, -1); if (pts.length < 3 || Math.abs(area(pts)) < LOT.least * (/^(street_side|lane|layby)$/.test(t.parking || '') ? 0.25 : 1) || pts.every((p) => Math.hypot(p.x, p.z) > R)) continue;
    out.push({ id: el.id, pts: area(pts) < 0 ? pts.reverse() : pts, side: /^(street_side|lane|layby)$/.test(t.parking || ''), how: t.orientation || '', ...(LOOSE.test(t.surface || '') && { loose: true }) });
  }
  return out;
}
/** The service ways, from curb to curb: [{ pts, hw, kind, ends: [from a street, to a street] }]. roads: the streets with their width; stop(x, z): a park or a house begins */
export function lanesOf(around, local, roads, { R = Infinity, stop = () => false } = {}) {
  const out = [], segs = roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw }))), street = makeBlocker({ segs, cell: 16 });
  for (const el of around) {
    const t = el.tags || {}; if (el.type !== 'way' || t.highway !== 'service' || t.area === 'yes' || !open(t) || LOOSE.test(t.surface || '')) continue;
    const line = local(el); if (line.length < 2 || line.every((p) => Math.hypot(p.x, p.z) > R)) continue; const hw = num(t.width) >= 2 && num(t.width) < 20 ? num(t.width) / 2 : num(t.lanes) >= 2 ? 3 : LOT.hw[t.service || ''] || LOT.hw[''];
    let run = null, was = false; const end = (to) => { if (run) { let l = 0; for (let i = 1; i < run.pts.length; i++) l += Math.hypot(run.pts[i].x - run.pts[i - 1].x, run.pts[i].z - run.pts[i - 1].z); if (l >= LOT.short) out.push({ ...run, ends: [run.ends[0], to] }); } run = null; };
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(l / LOT.step));
      for (let k = i ? 1 : 0; k <= n; k++) {
        const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }, on = street(p.x, p.z), shut = on || Math.hypot(p.x, p.z) > R || stop(p.x, p.z);
        if (shut) { if (run && run.tip) run.pts.push(run.tip); end(on); was = on; continue; }
        if (!run) run = { pts: [p], hw, kind: t.service || '', ends: [was, false], tip: null }; else if (k === n) { run.pts.push(p); run.tip = null; } else run.tip = p;      // (the corners of the map's line, and where it is cut)
        was = false;
      }
    }
    if (run && run.tip) run.pts.push(run.tip); end(false);
  }
  return out;
}
/** The least box round a ring: { x, z, tx, tz, l, w }, l along t */
export function boxRound(r) {
  let best = null; for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 0.5) continue; const tx = (b.x - a.x) / l, tz = (b.z - a.z) / l; let s0 = Infinity, s1 = -Infinity, d0 = Infinity, d1 = -Infinity;
    for (const p of r) { const s = p.x * tx + p.z * tz, d = -p.x * tz + p.z * tx; s0 = Math.min(s0, s); s1 = Math.max(s1, s); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
    const A = (s1 - s0) * (d1 - d0); if (best && A > best.A - 1e-6) continue; const s = (s0 + s1) / 2, d = (d0 + d1) / 2, turn = d1 - d0 > s1 - s0;
    best = { A, x: s * tx - d * tz, z: s * tz + d * tx, tx: turn ? -tz : tx, tz: turn ? tx : tz, l: Math.max(s1 - s0, d1 - d0), w: Math.min(s1 - s0, d1 - d0) };
  }
  return best;
}
/** The four corners of a bay */
export const cornersOf = (b) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => ({ x: b.x + (b.dx * i * b.len - b.dz * k * b.wid) / 2, z: b.z + (b.dz * i * b.len + b.dx * k * b.wid) / 2 }));
/** The bays of a lot: [{ x, z, dx, dz (the way a car stands), len, wid, row }]. lanes: those of the whole map; stop(x, z): no bay there */
export function baysOf(lot, lanes = [], stop = () => false) {
  const out = [], P = lot.pts, taken = [], [W, D] = LOT.bay, [AL, AW] = LOT.along; let row = 0;
  const mine = lanes.flatMap((w) => w.pts.slice(1).map((b, i) => ({ a: w.pts[i], b, hw: w.hw, kind: w.kind }))).filter((s) => { for (let t = 0; t <= 1; t += 0.25) if (inRing(s.a.x + (s.b.x - s.a.x) * t, s.a.z + (s.b.z - s.a.z) * t, P)) return true; return false; });
  const fits = (b) => {
    const C = cornersOf(b), near = C.map((c) => ({ x: c.x + (b.x - c.x) * 0.08, z: c.z + (b.z - c.z) * 0.08 })); if (!near.every((c) => inRing(c.x, c.z, P) && !stop(c.x, c.z)) || stop(b.x, b.z)) return false;
    for (const s of mine) for (const c of [...near, b, { x: (near[0].x + near[3].x) / 2, z: (near[0].z + near[3].z) / 2 }, { x: (near[1].x + near[2].x) / 2, z: (near[1].z + near[2].z) / 2 }]) if (dist(c, s.a, s.b) < s.hw - 0.05) return false;
    return !taken.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 7 && meet(q, b));
  }, put = (b) => { if (fits(b)) { taken.push(b); out.push(b); } };
  const aisles = mine.filter((s) => s.kind === 'parking_aisle' || (!lanes.some((w) => w.kind === 'parking_aisle') && s.kind !== 'alley')), line = (x, z, tx, tz, l, side, hw) => {      // a row beside a lane
    const nx = -tz * side, nz = tx * side, n = Math.floor((l + 0.05) / W), gap = (l - n * W) / 2, id = row++; for (let i = 0; i < n; i++) { const s = gap + (i + 0.5) * W, d = hw + D / 2; put({ x: x + tx * s + nx * d, z: z + tz * s + nz * d, dx: nx, dz: nz, len: D, wid: W, row: id }); }
  };
  if (aisles.length && !lot.side) for (const s of aisles) { const l = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z); if (l < W) continue; const tx = (s.b.x - s.a.x) / l, tz = (s.b.z - s.a.z) / l; for (const side of [-1, 1]) line(s.a.x, s.a.z, tx, tz, l, side, s.hw); }
  if (out.length) return out;
  const B = boxRound(P); if (!B) return out; const { tx, tz, l, w } = B, nx = -tz, nz = tx, at = (s, d) => [B.x + tx * s + nx * d, B.z + tz * s + nz * d];
  if (w < 4.2 || (lot.side && lot.how === 'parallel')) {      // one behind the other, beside the street
    if (w < 1.8) return out; const n = Math.floor((l + 0.05) / AL), id = row++; for (let i = 0; i < n; i++) { const [x, z] = at((i + 0.5 - n / 2) * AL, 0); put({ x, z, dx: tx, dz: tz, len: AL, wid: Math.min(AW, w), row: id }); } return out;
  }
  // rows across it: one alone, one and a lane, or a lane between each two
  const lane = 2 * LOT.aisle + 0.2, rows = []; if (w < D + lane * 0.7) rows.push(0); else { let d = -w / 2; while (d + D + lane <= w / 2 + 0.3) { rows.push(d + D / 2); d += D + lane; if (d + D <= w / 2 + 0.3) { rows.push(d + D / 2); d += D; } } }
  for (const d of rows) { const n = Math.floor((l + 0.05) / W), id = row++, [x0, z0] = at(0, d); for (let i = 0; i < n; i++) { const s = (i + 0.5 - n / 2) * W, back = d > 0 ? 1 : -1; put({ x: x0 + tx * s, z: z0 + tz * s, dx: nx * back, dz: nz * back, len: rows.length > 1 ? D : Math.min(D, w), wid: W, row: id }); } }
  return out;
}
// do two bays lie over each other? (a hand's width doesn't count)
function meet(a, b) {
  const A = cornersOf(a), B = cornersOf(b); for (const [dx, dz] of [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]]) { const s = (C) => C.map((p) => p.x * dx + p.z * dz), u = s(A), v = s(B); if (Math.max(...u) < Math.min(...v) + 0.2 || Math.max(...v) < Math.min(...u) + 0.2) return false; } return true;
}
const mix = (a, b) => { let h = Math.imul(Math.round(a * 10), 374761393) ^ Math.imul(Math.round(b * 10), 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
/** Who stands in them, the nearest bays first: [{ x, z, dx, dz, roll }], as place.js wants what is parked */
export function carsIn(bays, most = LOT.most) {
  const out = []; for (const b of [...bays].sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z))) { const r = mix(b.x, b.z); if ((r % 1000) / 1000 >= LOT.full) continue; if (out.length >= most) break; const way = (r >>> 11) & 3 ? 1 : -1, slip = (((r >>> 13) % 9) - 4) * 0.05; out.push({ x: b.x + b.dx * slip, z: b.z + b.dz * slip, dx: b.dx * way, dz: b.dz * way, roll: r }); } return out;
}
/** The lines between the bays, as quads [a, b, c, d]: one between two neighbors, none across the lane */
export function linesOf(bays) {
  const out = [], seen = new Set(), h = LOT.line / 2; for (const b of bays) for (const k of [-1, 1]) {
    const x = b.x - (b.dz * k * b.wid) / 2, z = b.z + (b.dx * k * b.wid) / 2, key = `${Math.round(x * 3)},${Math.round(z * 3)}`; if ([-1, 0, 1].some((i) => [-1, 0, 1].some((j) => seen.has(`${Math.round(x * 3) + i},${Math.round(z * 3) + j}`)))) continue; seen.add(key);
    const P = (s, d) => ({ x: x + b.dx * s - b.dz * d, z: z + b.dz * s + b.dx * d }), l = b.len / 2 - 0.1; out.push([P(-l, -h), P(-l, h), P(l, h), P(l, -h)]);      // (its top up)
  }
  return out;
}
// a ring (counter-clockwise by area() > 0) as triangles
function ears(r) {
  const V = r.map((p, i) => i), out = [], cross = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x); let left = V.length * V.length;
  while (V.length > 3 && left-- > 0) { let cut = false; for (let i = 0; i < V.length && !cut; i++) { const [a, b, c] = [V[(i + V.length - 1) % V.length], V[i], V[(i + 1) % V.length]].map((k) => r[k]), s = cross(a, b, c); if (s < 1e-9) { if (s > -1e-9) { V.splice(i, 1); cut = true; } continue; } if (V.some((k) => { const p = r[k]; return p !== a && p !== b && p !== c && cross(a, b, p) > -1e-9 && cross(b, c, p) > -1e-9 && cross(c, a, p) > -1e-9; })) continue; out.push([a, b, c]); V.splice(i, 1); cut = true; } if (!cut) break; }
  if (V.length === 3) out.push(V.map((k) => r[k])); return out;
}
// a ring cut by the line side(p) >= 0
const clip = (P, side) => { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], u = side(a), v = side(b); if (u >= 0) out.push(a); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const t = u / (u - v); out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }); } } return out; };
/** Lots and lanes as triangles that follow the land, in squares of `cell` m: [[{ x, z } x 3]], each with its top up (counter-clockwise from above, as THREE wants it) */
export function asphalt(lots, lanes, cell = 4) {
  const out = [], up = (a, b, c) => ((b.z - a.z) * (c.x - a.x) > (b.x - a.x) * (c.z - a.z) ? [a, b, c] : [a, c, b]);
  const lay = (P) => {
    const X = P.map((p) => p.x), Z = P.map((p) => p.z); for (let i = Math.floor(Math.min(...X) / cell); i * cell < Math.max(...X); i++) { const col = clip(clip(P, (p) => p.x - i * cell), (p) => (i + 1) * cell - p.x); if (col.length < 3) continue; for (let j = Math.floor(Math.min(...Z) / cell); j * cell < Math.max(...Z); j++) { const q = clip(clip(col, (p) => p.z - j * cell), (p) => (j + 1) * cell - p.z); for (let k = 2; k < q.length; k++) { const T = [q[0], q[k - 1], q[k]]; if (Math.abs(area(T)) > 1e-4) out.push(up(...T)); } } }
  };
  for (const l of lots) if (!l.loose) for (const t of ears(l.pts)) lay(t);
  for (const w of lanes) {
    const n = w.pts.length, S = w.pts.map((p, i) => { const a = w.pts[Math.max(0, i - 1)], b = w.pts[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, e = Math.hypot(p.x - a.x, p.z - a.z) || 1, k = w.hw / (i && i < n - 1 ? Math.max(0.6, ((p.x - a.x) * dx + (p.z - a.z) * dz) / e) : 1); return [{ x: p.x + dz * k, z: p.z - dx * k }, { x: p.x - dz * k, z: p.z + dx * k }]; });
    for (let i = 1; i < n; i++) { const [a, b] = S[i - 1], [c, d] = S[i]; lay([a, c, d]); lay([a, d, b]); }
  }
  return out;
}
