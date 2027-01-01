// Where trains can run at a real place: the map's railway ways put together end to end into whole lines, each as high as the
// land or the viaduct it lies on, from one edge of what you see to the other (a train never appears out of nothing, nor
// stops being in the middle of a street). Which way they run on two tracks side by side goes by the country, and what runs
// there by what the map says: freight behind a diesel, an electric train, a short light rail car.
// Pure. trains.js moves them, trainview.js draws them. tests/trainlines.accuracy.test.js.
import { KINDS, along, dueAt, railLine, waysOf } from './trains.js';
import { BED_H, RAIL_H, TRAM_LIFT, crossingTest } from './rails.js';
const YARD = /^(yard|siding|spur|crossover)$/, RAIL = { rail: 'rail', light_rail: 'light', subway: 'metro', narrow_gauge: 'light', tram: 'tram', monorail: null };
export const LINES = { most: 3, trams: 4, halt: 9, join: 2.2, bend: 0.42, near: 330, edge: 0.84, short: 260, pair: 7.5 };
/** What runs on a way with these tags, or null: nothing. na: in North America */
export function runsOn(t, na = false) {
  const k = t && RAIL[t.railway]; if (!k || (t.tunnel && t.tunnel !== 'no') || YARD.test(t.service || '') || t.usage === 'tourism' || /^(abandoned|disused|razed)$/.test(t.railway)) return null;
  if (k !== 'rail') return k; const wired = t.electrified && t.electrified !== 'no', people = /amtrak|metro|transit|caltrain|septa|metra|coaster|tri.?rail|sounder|commuter|passenger/i.test(`${t.name || ''} ${t.operator || ''} ${t.network || ''}`);
  return t.usage === 'industrial' || t.usage === 'military' || (na && !wired && !people) ? 'freight' : 'train';
}
const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rev = (w) => ({ ...w, pts: [...w.pts].reverse() });
const turnOf = (a, b) => { const p = a.pts.at(-2), q = a.pts.at(-1), r = b.pts[0], s = b.pts[1], u = Math.atan2(q.z - p.z, q.x - p.x), v = Math.atan2(s.z - r.z, s.x - r.x); return Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))); };
/** ways: [{ pts, kind, id, name, wired }] -> lines [{ pts, kind, ids, len }], each way in one line only; at a switch the straightest way on */
export function joinWays(ways) {
  const left = new Set([...ways].filter((w) => w.pts.length > 1).sort((a, b) => a.id - b.id)), out = [];
  const on = (line) => { let best = null, turn = LINES.bend; for (const w of left) for (const q of [w, rev(w)]) { if (hyp(line.pts.at(-1), q.pts[0]) > LINES.join) continue; const t = turnOf(line, q); if (t < turn) { turn = t; best = [w, q]; } } return best; };
  while (left.size) {
    const first = left.values().next().value; left.delete(first); let line = { pts: [...first.pts], kind: first.kind, ids: [first.id], wired: !!first.wired };
    for (let side = 0; side < 2; side++) { for (let n = on(line); n; n = on(line)) { left.delete(n[0]); line.pts.push(...n[1].pts.slice(1)); line.ids.push(n[0].id); line.wired = line.wired || !!n[0].wired; if (n[0].kind === 'freight' && line.kind === 'train') line.kind = 'freight'; } line = { ...line, pts: line.pts.reverse() }; }
    line.len = line.pts.reduce((s, p, i) => s + (i ? hyp(p, line.pts[i - 1]) : 0), 0); out.push(line);
  }
  return out;
}
/** The part of a line that lies within R of the park, or null if it ends before the edge on either side */
export function across(line, R) {
  const d = (p) => Math.hypot(p.x, p.z), P = spread(line.pts, 25); let best = 0; P.forEach((p, i) => { if (d(p) < d(P[best])) best = i; });
  const walk = (dir) => { const out = []; for (let i = best + dir; i >= 0 && i < P.length; i += dir) { const a = out.at(-1) || P[best], b = P[i]; if (d(b) > R) { let lo = 0, hi = 1; if (d(a) >= R) break; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (Math.hypot(a.x + (b.x - a.x) * m, a.z + (b.z - a.z) * m) > R) hi = m; else lo = m; } out.push({ x: a.x + (b.x - a.x) * lo, z: a.z + (b.z - a.z) * lo }); break; } out.push(b); } return out; };
  const pts = [...walk(-1).reverse(), P[best], ...walk(1)], A = pts[0], B = pts.at(-1); return pts.length > 1 && d(A) > R * LINES.edge && d(B) > R * LINES.edge && hyp(A, B) > LINES.short ? pts : null;
}
function spread(pts, step) { const out = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(hyp(a, b) / step)); for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }); } return out; }
const middle = (pts) => pts.reduce((m, p) => (Math.hypot(p.x, p.z) < Math.hypot(m.x, m.z) ? p : m));
/** Heights of a line: top(x, z): the land or a deck there. Trains don't follow every bump: smoothed over 30 m, but never under what they stand on by more than a hand */
function level(pts, top, ids, kind) { const y = pts.map((p) => top(p.x, p.z, ids, kind)), n = y.length, W = 4; let q = y; for (let pass = 0; pass < 2; pass++) q = q.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - W); k <= Math.min(n - 1, i + W); k++) { s += q[k]; c++; } return s / c; }); return pts.map((p, i) => ({ ...p, y: Math.max(q[i], y[i] - 0.12) })); }
/** ways: as joinWays takes them; top(x, z, ids): how high the rails lie (ids: the ways of the line, as text); left(kind): trains keep left here. -> [{ pts: [{ x, z, y }], kind, back (runs from its end to its start), both (one track for both ways), out (the side with no other track: 1 left of it, -1 right), wired, d }] the nearest first */
export function trainLines(ways, { R = 400, top = () => 0, left = () => false, most = LINES.most } = {}) {
  const L = joinWays(ways).map((l) => ({ ...l, pts: across(l, R) })).filter((l) => l.pts).map((l) => { const m = middle(spread(l.pts, 8)); return { ...l, m, d: Math.hypot(m.x, m.z) }; }).filter((l) => l.d < Math.min(LINES.near, R * 0.84)).sort((a, b) => a.d - b.d || a.ids[0] - b.ids[0]).filter((l, i, all) => all.slice(0, i).filter((q) => (q.kind === 'tram') === (l.kind === 'tram')).length < (l.kind === 'tram' ? LINES.trams : most));
  return L.map((l) => {
    const pts = spread(l.pts, 8), i = Math.max(1, Math.min(pts.length - 2, pts.findIndex((p) => hyp(p, l.m) < 4.1))), a = pts[i - 1], b = pts[i + 1], len = hyp(a, b) || 1, nx = (b.z - a.z) / len, nz = -(b.x - a.x) / len;      // (n: to the left of the way it was drawn)
    let side = 0, near = LINES.pair; for (const o of L) if (o !== l) for (const q of spread(o.pts, 4)) { const d = hyp(q, pts[i]); if (d < near) { near = d; side = Math.sign((q.x - pts[i].x) * nx + (q.z - pts[i].z) * nz); } }
    // the other track is on its left: it runs on the right, as it is
    return { pts: level(pts, top, new Set(l.ids.map(String)), l.kind), out: side ? -side : 1, kind: l.kind, wired: l.wired, ids: l.ids, d: l.d, both: !side && l.kind !== 'tram', back: side ? (side > 0) === !!left(l.kind) : false };
  });
}

// Where trains keep left: where cars do, and on the main lines of some countries besides (their metros go with the cars).
const LEFT_RAIL = [[42.3, 51.1, -5, 7.6], [49.5, 51.5, 2.5, 6.2], [45.8, 47.8, 6, 10.5], [37, 46.5, 7, 18.5], [37, 42.2, -9.5, -6.2], [55.3, 69, 11.1, 24.2], [21.8, 25.4, 120, 122], [30, 42.5, 112, 122.5]];
export const keepsLeft = (kind, lat, lon, cars) => cars || (kind === 'train' && LEFT_RAIL.some(([a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d));
/** One line for trains.js out of one of trainLines */
export function runLine(l) { const line = railLine(l.pts), id = l.ids[0] % 1e6; return { ...line, T: KINDS[l.kind], kind: l.kind, ways: l.both ? [0, 1] : [l.back ? 1 : 0], both: l.both, phase: ((id * 0.61803) % 1 + 1) % 1, id, ids: l.ids, wired: l.wired, out: l.out }; }
/** The trains of a real place. around: the map's elements; local(el): its points in m; decks: bridges.js; base(x, z): the land; roads: streets.js */
export function trainsAt({ around = [], local, decks = [], base = () => 0, roads = [], R = 400, na = false, left = () => false, at = null } = {}) {
  const ways = []; for (const el of around) { const kind = el.type === 'way' && el.tags && runsOn(el.tags, na); if (!kind) continue; const pts = local(el); if (pts && pts.length > 1) ways.push({ id: el.id, kind, pts, wired: wiredBy(el.tags, kind) }); }
  if (!ways.length) return []; const stops = around.filter((el) => el.type === 'node' && el.tags && el.tags.railway === 'tram_stop').flatMap((el) => local({ ...el, geometry: el.geometry || [{ lat: el.lat, lon: el.lon }] }) || []);
  const over = decks.filter((d) => d.kind === 'rail' && d.line && d.line.length > 1 && d.at), onRoad = crossingTest(roads), key = (d) => String(d.id).split(/[a-z]/)[0];
  const top = (x, z, ids, kind) => {
    let y = -Infinity; for (const d of over) { if (!ids.has(key(d))) continue; for (let i = 1; i < d.line.length; i++) { const a = d.line[i - 1], b = d.line[i], ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / l2)); if (Math.hypot(a.x + ux * t - x, a.z + uz * t - z) < 1.2) y = Math.max(y, d.at(d.s[i - 1] + t * (d.s[i] - d.s[i - 1])).top + BED_H + RAIL_H); } }
    return y > -Infinity ? y : base(x, z) + (kind === 'tram' || onRoad(x, z) ? TRAM_LIFT : BED_H + RAIL_H);
  };
  return haltsOn(trainLines(ways, { R, top, left }).map(runLine).map((l) => (l.kind === 'tram' ? { ...l, where: at } : l)), stops);
}
/** Where the trams of a line stop: at the map's tram stops on its track, or beside it (one between two tracks is for both) */
export function haltsOn(lines, stops) {
  const near = (l, p) => { let best = { d: Infinity, s: 0 }; for (let i = 1; i < l.pts.length; i++) { const a = l.pts[i - 1], b = l.pts[i], vx = b.x - a.x, vz = b.z - a.z, k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / (vx * vx + vz * vz || 1))), d = Math.hypot(a.x + vx * k - p.x, a.z + vz * k - p.z); if (d < best.d) best = { d, s: l.at[i - 1] + k * (l.at[i] - l.at[i - 1]) }; } return best; };
  const trams = lines.filter((l) => l.kind === 'tram'); for (const p of stops) { const q = trams.map((l) => near(l, p)), d = Math.min(...q.map((o) => o.d)); if (d <= LINES.halt) trams.forEach((l, i) => { if (q[i].d < d + 1.2) (l.halts || (l.halts = [])).push(q[i].s); }); }
  return lines;
}
/** Where people wait for them: [{ x, z (on the track), gx, gz (the way that tram goes), ox, oz (to the side its doors open), room: m of track before and after, lat(u): how far over to that side the track is u m further on }]; left: where they drive on the left */
export const waitsOf = (lines, left = false) => lines.flatMap((l) => (l.kind !== 'tram' ? [] : (l.halts || []).flatMap((s) => waysOf(l).map((way) => { const p = along(l, s), k = way ? -1 : 1, gx = p.dx * k, gz = p.dz * k, o = left ? -1 : 1; const ox = -gz * o, oz = gx * o; return { x: p.x, z: p.z, gx, gz, ox, oz, tram: true, room: Math.min(s, l.len - s), lat: (u) => { const q = along(l, s + u * k); return (q.x - p.x) * ox + (q.z - p.z) * oz; } }; }))));
const wiredBy = (t, kind) => (t.electrified ? /contact_line|^yes$/.test(t.electrified) && kind !== 'metro' : kind === 'light' || kind === 'tram');
/** Where streets cross the tracks on the ground: [{ x, z, dx, dz (along the street), hw, tracks: [{ line, s, off }], from, to }]: tracks side by side are one crossing, which reaches from..to m along the street. line: its number in lines */
export function crossingsOf(lines, roads, { R = 380, raised = () => false } = {}) {
  const hits = [];
  lines.forEach((l, li) => { for (const r of roads) { if (r.bridge || r.hw < 1.6) continue; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], ex = b.x - a.x, ez = b.z - a.z, L = Math.hypot(ex, ez); if (L < 0.5) continue; for (let j = 1; j < l.pts.length; j++) {
    const p = l.pts[j - 1], q = l.pts[j], fx = q.x - p.x, fz = q.z - p.z, D = ex * fz - ez * fx; if (Math.abs(D) < 1e-6) continue; const t = ((p.x - a.x) * fz - (p.z - a.z) * fx) / D, u = ((p.x - a.x) * ez - (p.z - a.z) * ex) / D; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
    const x = a.x + ex * t, z = a.z + ez * t, sin = Math.abs(D) / (L * Math.hypot(fx, fz)); if (sin < 0.42 || Math.hypot(x, z) > R || raised(x, z, p.y + (q.y - p.y) * u)) continue;
    hits.push({ x, z, dx: ex / L, dz: ez / L, hw: r.hw, sin, road: r, line: li, s: l.at[j - 1] + u * (l.at[j] - l.at[j - 1]) });
  } } } });
  const out = []; for (const h of hits) {
    if (out.some((c) => c.tracks.some((q) => q.line === h.line && Math.abs(q.s - h.s) < 4))) continue;      // (two pieces of a street that meet on the track)
    const near = out.find((c) => (c.road === h.road || (nameOf(h.road) && nameOf(c.road) === nameOf(h.road))) && Math.hypot(c.x - h.x, c.z - h.z) < 26 && Math.abs(c.dx * h.dx + c.dz * h.dz) > 0.9), side = near && Math.abs(-(h.x - near.x) * near.dz + (h.z - near.z) * near.dx);
    if (near && side < near.hw) near.tracks.push({ line: h.line, s: h.s, off: (h.x - near.x) * near.dx + (h.z - near.z) * near.dz, sin: h.sin }); else out.push({ x: h.x, z: h.z, dx: h.dx, dz: h.dz, hw: h.hw, one: /^(yes|-1|1|true)$/.test((h.road.tags && h.road.tags.oneway) || '') ? (h.road.tags.oneway === '-1' ? -1 : 1) : 0, road: h.road, tracks: [{ line: h.line, s: h.s, off: 0, sin: h.sin }] });
  }
  // (the barrier stands 3.6 m clear of the middle of the track, by the square of the track, and more of the street where it crosses aslant)
  for (const c of out) { const lo = c.tracks.map((q) => q.off - clear(q, c)), hi = c.tracks.map((q) => q.off + clear(q, c)); c.from = Math.min(...lo); c.to = Math.max(...hi); delete c.road; }
  return out;
}
const clear = (q, c) => (3.6 + c.hw * Math.sqrt(1 - q.sin * q.sin)) / q.sin;
const nameOf = (r) => (r.tags && r.tags.name) || '';
// trams have no barriers: who drives or walks there waits this long before one comes
export const TRAM = { stop: 6, foot: 4 };
export const GATE = { warn: 15, fall: 10, down: 5, rise: 5, stop: 12, foot: 2.6 };
/** How a crossing stands at t seconds: { flash, down: 0 up .. 1 across the street, in: s until the next train } */
export function gateAt(c, lines, t) {
  let flash = false, down = 0, soon = Infinity;
  for (const q of c.tracks) { const d = dueAt(lines[q.line], t, q.s), G = GATE; if (d.in < G.warn && d.gone > 0) flash = true; down = Math.max(down, d.gone > 0 ? Math.min(1, Math.max(0, (G.fall - d.in) / G.down)) : Math.max(0, 1 + d.gone / G.rise)); soon = Math.min(soon, d.in); }
  return { flash, down, in: soon };
}
/** The barriers of a crossing: one on each side of the track over the half that drives up to it, or over all of a one-way street. { x, z: its post; ix, iz: from there over the street; len, dx, dz: the way they drive who stop at it } */
export function gatesOf(c, left = false) {
  const out = []; for (const way of [1, -1]) {
    if (c.one && c.one !== way) continue; const at = way > 0 ? c.from : c.to, dx = c.dx * way, dz = c.dz * way, k = left ? -1 : 1, rx = -dz * k, rz = dx * k, side = c.hw + 0.9;      // (r: the side they drive on)
    out.push({ x: c.x + c.dx * at + rx * side, z: c.z + c.dz * at + rz * side, ix: -rx, iz: -rz, len: c.one ? 2 * c.hw + 0.7 : c.hw + 0.7, dx, dz });
  }
  return out;
}
/** Where drivers stop while it is shut, as drive.js takes those in the way: two a lane */
export const stopsOf = (g) => [0.35, 0.8].map((k) => ({ x: g.x + g.ix * g.len * k, z: g.z + g.iz * g.len * k, vx: 0, vz: 0, walking: true, gate: true, gx: g.dx, gz: g.dz }));
