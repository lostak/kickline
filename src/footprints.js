// The outlines of real buildings where the map has none: Overture Maps' open building tiles (OpenStreetMap, and what Microsoft and Google
// read off satellite photos), one big file on a web server of which a tile is a few hundred kilobytes. Whole towns are missing from
// OpenStreetMap (round the skatepark of Madureira in Rio it has 18 buildings; 650 stand there), and lay there as roofs painted on the ground.
// Only what isn't from OpenStreetMap is taken: the game has that already, with more to it. Pure but for fetch.
import { decode } from './mvt.js';
import { lonToPx, latToPx, pxToLon, pxToLat } from './geo.js';

export const STORE = 'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/', CREDIT = 'Overture Maps, Microsoft, Google';
export const SQUARE = { off: 0.33, area: 0.12, least: 18, most: 60000 };      // rad: how far from square a side may be; how much of the area may change; m2
const Z = 14;

/** The newest file there is, from the store's own list (each month's is thrown away after two) */
export const newest = (xml) => { const all = [...xml.matchAll(/<Prefix>tiles\/(\d{4}-\d\d-\d\d\.\d+)\/<\/Prefix>/g)].map((m) => m[1]).sort(); return all.length ? `${STORE}tiles/${all[all.length - 1]}/buildings.pmtiles` : null; };
export const LIST = `${STORE}?list-type=2&prefix=tiles/&delimiter=/`;

const area = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]); return a / 2; };
/**
 * An outline with its corners made square again (a tile keeps half a metre; houses came out as crooked as that). p: [[x, y]] in metres.
 * Sides are sorted by the way most of its length runs; each run of them becomes one straight side. null if it isn't that kind of building
 */
export function squared(p) {
  const n = p.length, A = area(p); let c4 = 0, s4 = 0; if (n < 4 || !A) return null;
  for (let i = 0; i < n; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % n], l = Math.hypot(c - a, d - b), t = Math.atan2(d - b, c - a) * 4; c4 += Math.cos(t) * l; s4 += Math.sin(t) * l; }
  const t = Math.atan2(s4, c4) / 4, c = Math.cos(t), s = Math.sin(t), q = p.map(([x, y]) => [x * c + y * s, y * c - x * s]), sides = [];
  for (let i = 0; i < n; i++) {
    const a = q[i], b = q[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const flat = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 1 : 0, lean = Math.asin(Math.min(1, Math.min(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / l));
    if (lean > SQUARE.off && l > 1.5) return null; const last = sides[sides.length - 1], v = ((a[flat] + b[flat]) / 2) * l; if (last && last.flat === flat) { last.v += v; last.l += l; } else sides.push({ flat, v, l });
  }
  if (sides.length > 1 && sides[0].flat === sides[sides.length - 1].flat) { const e = sides.pop(); sides[0].v += e.v; sides[0].l += e.l; }
  if (sides.length < 4 || sides.length % 2) return null;
  const out = sides.map((e, i) => { const b = sides[(i + 1) % sides.length], x = e.flat ? b.v / b.l : e.v / e.l, y = e.flat ? e.v / e.l : b.v / b.l; return [x * c - y * s, x * s + y * c]; });
  return Math.abs(area(out) / A - 1) <= SQUARE.area ? out : null;
}

/** The buildings of one unpacked tile that OpenStreetMap doesn't have, within R metres (as a square) of c, with square corners as far as `square`: [{ id, geometry: [{ lat, lon }], height }] */
export function footprints(bytes, { x, y, z = Z }, c, R, square = R) {
  const ky = 110574, kx = 111320 * Math.cos((c.lat * Math.PI) / 180), east = (a, E) => (pxToLon((x + a / E) * 256, z) - c.lon) * kx, north = (b, E) => (pxToLat((y + b / E) * 256, z) - c.lat) * ky;
  const L = decode(bytes, ['building'], { only: ['@geometry_source', 'is_underground', 'id', 'height'], near: (a, b, E) => Math.abs(east(a, E)) < R + 150 && Math.abs(north(b, E)) < R + 150 }).building, out = []; if (!L) return out; const E = L.extent;
  for (const f of L.features) {
    if (f.type !== 3 || f.props['@geometry_source'] === 'OpenStreetMap' || f.props.is_underground === true || !f.rings.length) continue;
    const r = f.rings[0], shut = r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1], k = r.length - (shut ? 1 : 0); if (k < 4) continue; let mx = 0, my = 0; for (let i = 0; i < k; i++) { mx += r[i][0] / k; my += r[i][1] / k; } if (mx < 0 || my < 0 || mx >= E || my >= E) continue;      // (across an edge: the tile its middle is in has it)
    const p = r.slice(0, k).map(([a, b]) => [east(a, E), north(b, E)]);
    if (p.every(([a, b]) => Math.abs(a) > R || Math.abs(b) > R)) continue; const m2 = Math.abs(area(p)); if (m2 < SQUARE.least || m2 > SQUARE.most) continue;
    const q = (Math.max(Math.abs(p[0][0]), Math.abs(p[0][1])) < square && squared(p)) || p, id = 8e12 + (parseInt(String(f.props.id).replace(/[^0-9a-f]/g, '').slice(-10) || '0', 16) % 9e11);      // (8 to 8.9 million million: no id of the map is near that)
    out.push({ id, geometry: [...q, q[0]].map(([a, b]) => ({ lat: c.lat + b / ky, lon: c.lon + a / kx })), height: +f.props.height || 0 });
  }
  return out;
}
export const tilesRound = (c, R, z = Z) => { const k = R / 111320, kx = k / Math.cos((c.lat * Math.PI) / 180), X = (lon) => Math.floor(lonToPx(lon, z) / 256), Y = (lat) => Math.floor(latToPx(lat, z) / 256), out = []; for (let x = X(c.lon - kx); x <= X(c.lon + kx); x++) for (let y = Y(c.lat + k); y <= Y(c.lat - k); y++) out.push({ x, y, z }); return out; };

export const CLEAR = { park: 5, court: 1, lane: 2.4, path: 0.6, give: 0.92 };       // m: how far an outline keeps from the skatepark, a sports field, the middle of a street, of a path; and how much of it counts (outlines read off a photo lie half a metre out)
const COURT = /^(pitch|playground|track|swimming_pool|skatepark|stadium)$/, LANE = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|busway)(_link)?$/;
/** The lines and areas of an element of the map: [[{ lat, lon }]] */
const linesOf = (e) => (e.geometry ? [e.geometry] : (e.members || []).filter((m) => m.role !== 'inner' && m.geometry).map((m) => m.geometry));
const within = (x, y, p) => { let q = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) q = !q; return q; };
const cross = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
const toSide = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t); };
/** Does outline p come within r of the line q (or of the area, if `area`)? */
export function touches(p, q, r, area = false) {
  if (area && (within(...p[0], q) || within(...q[0], p))) return true; if (!area && within(...q[0], p)) return true; const n = area ? q.length : q.length - 1;
  for (let i = 0; i < p.length; i++) for (let j = 0; j < n; j++) { const a = p[i], b = p[(i + 1) % p.length], c = q[j], d = q[(j + 1) % q.length]; if (cross(a, b, c, d) || (r > 0 && Math.min(toSide(a, c, d), toSide(b, c, d), toSide(c, a, b), toSide(d, a, b)) < r)) return true; }
  return false;
}
/**
 * Of the outlines `more` those that stand where the map leaves room: clear of the skatepark (its bowls look like roofs from above), of courts
 * and water, of streets and rails, of every building the map has, and of each other. As elements of the map, to go in with the rest
 */
export function roomFor(more, around, ring, c, most = Infinity) {
  const ky = 110574, kx = 111320 * Math.cos((c.lat * Math.PI) / 180), m = (g) => { const p = g.map((v) => [(v.lon - c.lon) * kx, (v.lat - c.lat) * ky]), a = p[0], b = p[p.length - 1]; if (p.length > 3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01) { p.pop(); p.shut = true; } return p; };
  const SIDE = 32, cells = new Map(), box = (p, r) => { let a = Infinity, b = Infinity, x = -Infinity, y = -Infinity; for (const v of p) { a = Math.min(a, v[0]); b = Math.min(b, v[1]); x = Math.max(x, v[0]); y = Math.max(y, v[1]); } return [a - r, b - r, x + r, y + r]; };
  const eachCell = (b, fn) => { for (let i = Math.floor(b[0] / SIDE); i <= Math.floor(b[2] / SIDE); i++) for (let j = Math.floor(b[1] / SIDE); j <= Math.floor(b[3] / SIDE); j++) fn(i * 4096 + j); };
  const put = (p, r, area) => { const t = { p, r, area, b: box(p, r) }; eachCell(t.b, (k) => { const l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]); }); };
  if (ring && ring.length > 2) put(m(ring), CLEAR.park, true); else put([[-20, -20], [20, -20], [20, 20], [-20, 20]], 0, true);
  for (const e of around) {
    const t = e.tags || {}, under = t.tunnel && t.tunnel !== 'no', wide = t.building && t.building !== 'no' ? 0 : COURT.test(t.leisure) || t.natural === 'water' || t.waterway === 'riverbank' || t.water ? CLEAR.court : null, half = under ? null : LANE.test(t.highway || '') ? Math.max(CLEAR.lane, (+t.lanes || 0) * 1.5) : t.highway || t.waterway ? CLEAR.path : t.railway && !/^(abandoned|razed|dismantled|proposed|platform|station)$/.test(t.railway) ? CLEAR.lane : null;
    if (wide === null && half === null) continue; for (const g of linesOf(e)) { if (g.length < 2) continue; const p = m(g); if (wide !== null) { if (p.length > 2) put(p, wide, true); } else for (let i = 0; i + 1 < p.length + (p.shut ? 1 : 0); i++) put([p[i], p[(i + 1) % p.length]], half, false); }
  }
  const out = [], far = (p) => Math.hypot(p[0][0], p[0][1]);
  for (const h of [...more].map((h) => ({ h, p: m(h.geometry) })).sort((a, b) => far(a.p) - far(b.p))) {
    if (out.length >= most) break; const { p } = h, cx = p.reduce((s, v) => s + v[0], 0) / p.length, cy = p.reduce((s, v) => s + v[1], 0) / p.length, q = p.map(([x, y]) => [cx + (x - cx) * CLEAR.give, cy + (y - cy) * CLEAR.give]), b = box(q, 0), seen = new Set(); let free = true;
    eachCell(b, (k) => { for (const t of (free && cells.get(k)) || []) { if (seen.has(t)) continue; seen.add(t); if (t.b[0] > b[2] || t.b[2] < b[0] || t.b[1] > b[3] || t.b[3] < b[1]) continue; if (touches(q, t.p, t.r, t.area)) { free = false; return; } } });
    if (!free) continue; put(q, 0, true); out.push({ type: 'way', id: h.h.id, tags: { building: 'yes', ...(h.h.height > 0 ? { height: String(h.h.height) } : {}) }, geometry: h.h.geometry });
  }
  return out;
}

export const EMPTY = { cell: 80, street: 40, share: 0.4, least: 10 };       // m, m of street in a cell for it to count; from what share of them without a house a town is missing
/** Are the houses of this town missing from the map? Counted in squares: those a street of homes runs through, and how many of them have no building */
export function housesMissing(around, c, R) {
  const ky = 110574, kx = 111320 * Math.cos((c.lat * Math.PI) / 180), S = EMPTY.cell, street = new Map(), built = new Set(), key = (x, y) => Math.floor(x / S) * 4096 + Math.floor(y / S);
  for (const e of around) {
    const t = e.tags || {}, house = t.building && t.building !== 'no', way = /^(primary|secondary|tertiary|unclassified|residential|living_street)$/.test(t.highway || ''); if (!house && !way) continue;
    for (const g of linesOf(e)) {
      const p = g.map((v) => [(v.lon - c.lon) * kx, (v.lat - c.lat) * ky]); if (house) { for (const [x, y] of p) built.add(key(x, y)); continue; }
      for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [x, y] = p[i], l = Math.hypot(x - a, y - b), n = Math.max(1, Math.round(l / 5)); for (let k = 0; k < n; k++) { const u = a + ((x - a) * (k + 0.5)) / n, v = b + ((y - b) * (k + 0.5)) / n; if (Math.abs(u) < R && Math.abs(v) < R) street.set(key(u, v), (street.get(key(u, v)) || 0) + l / n); } }
    }
  }
  let all = 0, bare = 0; for (const [k, l] of street) if (l >= EMPTY.street) { all++; if (!built.has(k)) bare++; }
  return { all, bare, missing: bare >= EMPTY.least && bare / all >= EMPTY.share };
}
