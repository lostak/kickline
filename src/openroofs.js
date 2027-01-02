// What stands on posts, not on walls: the roof over the pumps of a gas station, a shelter in a park, a market's roof. The map has them as
// buildings (building=roof), and they were drawn as solid boxes. Now you ride under them. Also which of the map's buildings lie under
// the ground, where nobody sees them (a subway station stood in the middle of Rotterdam's main street), and which begin above it.
// Plain numbers for place.js; drawOpenRoofs puts them in a level. No DOM. tests/openroofs.accuracy.test.js.
import { polyFeature } from './world.js';
import { quad as sheet, tri as corner, block, offsetRing, pitchedRoof } from './trim.js';
import { wallRing, pick } from './facade.js';

export const OPEN = {
  most: 5000,                   // m2: what is bigger is a hall, whatever the map says
  low: 2.3,                     // m: nobody bumps their head
  span: 7, bay: 9,              // m from post to post, and between the rows under a big one
  thin: 1.3,                    // m: a "building" no thicker than this is a roof
  room: 0.45,                   // m from a post to the road
};
export const BEAM = { step: 1.3, most: 16 };      // m from joist to joist, and at most so many
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const b = p[(i + 1) % p.length]; a += p[i].x * b.z - b.x * p[i].z; } return Math.abs(a) / 2; };

/** Is all of it under the ground? */
export function buried(t) {
  if (t.location === 'underground') return true; if (num(t.min_height) > 0 || num(t['building:min_level']) > 0 || num(t.height) > 0) return false;
  const l = (t.level || '').split(/[;,]/).filter(Boolean).map(Number).filter(Number.isFinite); return l.length ? l.every((v) => v < 0) : num(t.layer) < 0;
}
/** Where its underside is, m over the street; 0: it stands on the ground. h: how high its roof is */
export function raisedBy(t, h) {
  const m = num(t.min_height), l = num(t['building:min_level']), y = m > 0 ? m : l > 0 ? l * 3.2 + 0.6 : t.man_made === 'bridge' && num(t.layer) > 0 ? Math.max(4.4, h - 4.5) : 0;
  return y >= OPEN.low && y < h - 0.05 ? y : 0;
}

/** The same outline without the corners that are none */
export function cornersOf(pts) {
  let r = wallRing(pts); for (let i = 0; i < r.length && r.length > 3;) { const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length], l = Math.hypot(c.x - a.x, c.z - a.z) || 1; if (Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / l < 0.06) r = r.filter((_, k) => k !== i); else i++; }
  return r;
}
/**
 * An open roof from the map's tags and outline, or null when it is a building with walls: { id, pts, kind, y, top, col }: y its underside and
 * top its upper edge, m over the ground. kind: 'fuel' (over gas pumps), 'gable' (a shelter with a pitched roof on wooden posts), 'flat'
 */
// (a bus shelter or a hut in a park the map calls a building; without this it stood there three stories high, with windows)
const waiting = (t, A) => (t.amenity === 'shelter' || t.building === 'shelter' || !!t.shelter_type) && !/^(basic_hut|weather_shelter)$/.test(t.shelter_type || '') && A <= 200 && num(t.height) < 6 && num(t['building:levels']) < 2;
export function openRoof(t, pts, id = 0) {
  const ring = cornersOf(pts), A = area(ring), h = num(t.height), up = h > 0 ? raisedBy(t, h) : 0, roof = /^(roof|canopy|carport)$/.test(t.building) || waiting(t, A); if (ring.length < 3 || A < 3 || A > OPEN.most) return null;
  if (!roof && !(up && h - up <= OPEN.thin)) return null; if (/^(dome|onion|round)$/.test(t['roof:shape'] || '') && A > 400) return null;
  const fuel = t.amenity === 'fuel', thick = up ? Math.max(0.2, h - up) : fuel ? 0.95 : A < 40 ? 0.18 : A < 400 ? 0.32 : 0.5;
  const usual = fuel ? 5.6 : A < 16 ? 2.6 : A < 60 ? 3.1 : A < 250 ? 3.9 : A < 1200 ? 5.2 : 7.2, lv = num(t['building:levels']), top = Math.max(OPEN.low + thick, h > 1.5 ? h : lv > 1 ? lv * 3.2 : usual), y = top - thick;
  const box = ring.length === 4 && ring.every((p, i) => { const a = ring[(i + 3) % 4], b = ring[(i + 1) % 4], u = Math.hypot(a.x - p.x, a.z - p.z), v = Math.hypot(b.x - p.x, b.z - p.z); return Math.abs((a.x - p.x) * (b.x - p.x) + (a.z - p.z) * (b.z - p.z)) < 0.2 * u * v; });
  const kind = fuel ? 'fuel' : box && A >= 14 && A <= 260 && y < 5 && !up && t['roof:shape'] !== 'flat' && t.shelter_type !== 'public_transport' && (t['roof:shape'] || pick(id, 151) < 0.62) ? 'gable' : 'flat';
  return { id, pts: ring, kind, y, top, area: A, col: Math.floor(pick(id, 152) * 6) };
}

/** Where its posts stand: [{ x, z, r }]. free(x, z): not in the road, not in a house, nothing there to skate on */
export function postsUnder(o, free = () => true) {
  const out = [], put = (x, z) => { if (free(x, z) && !out.some((q) => Math.hypot(q.x - x, q.z - z) < 1.2)) out.push({ x, z, r }); }, r = o.kind === 'fuel' ? 0.2 : o.kind === 'gable' ? 0.09 : o.area < 40 ? 0.05 : o.area < 400 ? 0.09 : 0.16;
  if (o.kind === 'fuel' && o.pts.length === 4) {
    // (a row of them down the middle, or two when it is wide; the ends stick out)
    const B = boxOf(o.pts), rows = B.w > 11 ? [-0.24, 0.24] : [0], n = Math.max(2, Math.round(B.l / 8)); for (const k of rows) for (let i = 0; i < n; i++) put(...B.at(((i + 0.5) / n - 0.5) * B.l * 0.98, k * B.w)); return out;
  }
  const I = offsetRing(o.pts, -Math.min(r + (o.area < 40 ? 0.06 : 0.35), 0.5)), n = I.length;
  for (let i = 0; i < n; i++) { const a = I[i], b = I[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z), m = Math.max(1, Math.ceil(l / OPEN.span)); if (l < 1.2 && n > 8 && i % 2) continue; for (let k = 0; k < m; k++) put(a.x + ((b.x - a.x) * k) / m, a.z + ((b.z - a.z) * k) / m); }
  if (o.area > 260) { const B = boxOf(o.pts), u = Math.floor(B.l / OPEN.bay), v = Math.floor(B.w / OPEN.bay); for (let i = 1; i < u; i++) for (let j = 1; j < v; j++) { const [x, z] = B.at((i / u - 0.5) * B.l, (j / v - 0.5) * B.w); if (within(x, z, o.pts, 2.5)) put(x, z); } }
  return out;
}
/** What holds a flat roof up: a beam from post to post round it, and joists across: [{ x, z, tx, tz, l: long, r: half as wide, h: deep, main }], all of it inside its outline */
export function beamsUnder(o) {
  if (o.kind !== 'flat' || o.area < 12) return []; const big = o.area > 400, out = [], I = offsetRing(o.pts, -(big ? 0.5 : 0.3)), B = boxOf(o.pts), step = Math.max(BEAM.step, B.l / BEAM.most), m = Math.max(1, Math.round(B.l / step)), R = I;
  for (let i = 0; i < I.length; i++) { const a = I[i], b = I[(i + 1) % I.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l > 0.4) out.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l, l, r: big ? 0.12 : 0.06, h: big ? 0.45 : 0.2, main: true }); }
  for (let i = 0; i < m; i++) {
    // (where a line across meets the outline, two by two)
    const s = ((i + 0.5) / m - 0.5) * B.l, cut = []; for (let k = 0; k < R.length; k++) { const a = B.of(R[k].x, R[k].z), b = B.of(R[(k + 1) % R.length].x, R[(k + 1) % R.length].z); if (a[0] > s !== b[0] > s) cut.push(a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0])); } cut.sort((a, b) => a - b);
    for (let k = 1; k < cut.length; k += 2) { const l = cut[k] - cut[k - 1]; if (l < 0.5) continue; const [x, z] = B.at(s, (cut[k] + cut[k - 1]) / 2); out.push({ x, z, tx: -B.tz, tz: B.tx, l, r: big ? 0.07 : 0.04, h: big ? 0.28 : 0.12 }); }
  }
  return out;
}
/** The pumps on their islands, between the posts of a gas station: [{ x, z, tx, tz }] */
export function pumpsUnder(o, posts, free = () => true) {
  if (o.kind !== 'fuel' || o.pts.length !== 4) return []; const B = boxOf(o.pts), out = [], rows = new Map();
  for (const p of posts) { const [s, d] = B.of(p.x, p.z), k = Math.round(d); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(s); }
  for (const [k, list] of rows) for (const s of list.sort((a, b) => a - b)) for (const e of [-1.5, 1.5]) { const [x, z] = B.at(s + e, posts.map((p) => B.of(p.x, p.z)).find((q) => Math.round(q[1]) === k)[1]); if (Math.abs(s + e) < B.l / 2 - 0.8 && free(x, z)) out.push({ x, z, tx: B.tx, tz: B.tz }); }
  return out;
}
// The box round a ring along its longest side: l long, w wide; at(s, d): a point of it from its middle
function boxOf(r) {
  let best = 0, tx = 1, tz = 0; for (let i = 0; i < r.length; i++) { const b = r[(i + 1) % r.length], l = Math.hypot(b.x - r[i].x, b.z - r[i].z); if (l > best) { best = l; tx = (b.x - r[i].x) / l; tz = (b.z - r[i].z) / l; } }
  const S = r.map((p) => p.x * tx + p.z * tz), D = r.map((p) => -p.x * tz + p.z * tx), s = (Math.min(...S) + Math.max(...S)) / 2, d = (Math.min(...D) + Math.max(...D)) / 2;
  return { tx, tz, l: Math.max(...S) - Math.min(...S), w: Math.max(...D) - Math.min(...D), at: (u, v) => [(s + u) * tx - (d + v) * tz, (s + u) * tz + (d + v) * tx], of: (x, z) => [x * tx + z * tz - s, -x * tz + z * tx - d] };
}
function inside(x, z, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].z > z) !== (p[j].z > z) && x < ((p[j].x - p[i].x) * (z - p[i].z)) / (p[j].z - p[i].z) + p[i].x) c = !c; return c; }
const within = (x, z, p, m) => inside(x, z, p) && p.every((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return Math.abs((x - a.x) * (b.z - a.z) - (z - a.z) * (b.x - a.x)) / l > m || (x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z) < 0 || (x - b.x) * (a.x - b.x) + (z - b.z) * (a.z - b.z) < 0; });

/** What the lamps under a gas station's roof light, as nightlight.js wants its lamps: white, and a lot of it */
export const lampsUnder = (list = []) => list.filter((o) => o.kind === 'fuel').flatMap((o) => { const B = boxOf(o.pts), n = Math.max(1, Math.round(B.l / 7)); return Array.from({ length: n }, (_, i) => { const [x, z] = B.at(((i + 0.5) / n - 0.5) * B.l, 0); return { x, z, h: Math.min(6, 2.6 + B.w * 0.22), ax: 0, az: 0, flood: true }; }); });

/** Columns under a building that begins over the street (archways.js) and has little beside it to rest on: sets b.posts, returns what you run into */
export function columnsUnder(list, { base = null, free = () => true } = {}) {
  const b0 = base || (() => 0), solid = []; for (const b of list) {
    if (!b.h0 || (b.arch && !b.croft) || b.on || b.h0 > 9 || b.held > 0.4) continue; const ring = cornersOf(b.pts), low = Math.min(...b.pts.map((p) => b0(p.x, p.z))) + b.h0; b.posts = postsUnder({ kind: 'flat', pts: ring, area: Math.max(400, area(ring)) }, free).map((p) => ({ ...p, r: 0.32, y: b0(p.x, p.z), top: low })).filter((p) => p.top - p.y > 1);
    for (const p of b.posts) solid.push(polyFeature([[-p.r, -p.r], [p.r, -p.r], [p.r, p.r], [-p.r, p.r]].map(([i, k]) => ({ x: p.x + i, z: p.z + k })), low - p.y, 'pole'));
  }
  return solid;
}
/** Puts them on the ground: sets lift (what is added to y and top to have them over the real land), posts and pumps, and returns what you can run into */
export function settleRoofs(list, { base = null, free = () => true } = {}) {
  const solid = [], b = base || (() => 0);
  for (const o of list) {
    // (against a house or at the curb it is an entrance's or a bus stop's: flat, with a thin edge)
    if (o.kind === 'gable' && offsetRing(o.pts, 2.2).some((p, i, R) => { const q = R[(i + 1) % R.length]; return !free(p.x, p.z) || !free((p.x + q.x) / 2, (p.z + q.z) / 2); })) { o.kind = 'flat'; o.top = o.y + 0.24; }
    const ys = o.pts.map((p) => b(p.x, p.z)), mean = ys.reduce((s, y) => s + y, 0) / ys.length; o.lift = Math.max(mean, Math.max(...ys) + OPEN.low - o.y);
    o.posts = postsUnder(o, free); o.pumps = pumpsUnder(o, o.posts, free);
    for (const p of o.posts) { p.y = b(p.x, p.z); const r = p.r + 0.03; solid.push(polyFeature([[-r, -r], [r, -r], [r, r], [-r, r]].map(([i, k]) => ({ x: p.x + i, z: p.z + k })), o.lift + o.y - p.y, 'pole')); }
    for (const p of o.pumps) { p.y = b(p.x, p.z); solid.push(polyFeature([[-0.45, -0.3], [0.45, -0.3], [0.45, 0.3], [-0.45, 0.3]].map(([s, d]) => ({ x: p.x + p.tx * s - p.tz * d, z: p.z + p.tz * s + p.tx * d })), 1.75, 'furniture')); }
  }
  return solid;
}
/** Their undersides, for the camera and the top of your head (as bridges.js has it for a bridge) */
export function roofCeiling(list, under = null) {
  if (!list.length) return under; const L = list.map((o) => ({ y: o.lift + o.y + (o.kind === 'gable' ? 0.35 : 0), pts: o.pts, x0: Math.min(...o.pts.map((p) => p.x)), x1: Math.max(...o.pts.map((p) => p.x)), z0: Math.min(...o.pts.map((p) => p.z)), z1: Math.max(...o.pts.map((p) => p.z)) }));
  return (x, z, eye) => { let y = under ? under(x, z, eye) : Infinity; for (const o of L) if (o.y < y && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && !(eye > o.y) && inside(x, z, o.pts)) y = o.y; return y; };
}

// (each the way round that its normal says: the other way it is lit as the side that faces away)
const facing = (p, n) => { const [a, b, c] = p, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] >= 0 ? p : [...p].reverse(); };
const quad = (T, p, n, c) => sheet(T, facing(p, n), n, c), tri = (T, p, n, c) => corner(T, facing(p, n), n, c);
const STEEL = [0.42, 0.43, 0.44], WHITE = [0.78, 0.78, 0.76], WOOD = [0.27, 0.165, 0.09], BAND = [[0.62, 0.05, 0.035], [0.02, 0.15, 0.42], [0.02, 0.26, 0.12], [0.78, 0.33, 0.02], [0.05, 0.35, 0.42], [0.55, 0.42, 0.03]];
const EDGE = [[0.55, 0.55, 0.53], [0.16, 0.17, 0.18], [0.36, 0.13, 0.08], [0.24, 0.30, 0.24], [0.62, 0.58, 0.50], [0.20, 0.25, 0.32]], SHINGLE = [[0.20, 0.185, 0.17], [0.15, 0.20, 0.15], [0.26, 0.13, 0.09], [0.17, 0.17, 0.18], [0.30, 0.24, 0.18], [0.12, 0.17, 0.21]];
/**
 * Draws one into the trim T (posts, edges, what is under it). Its roof goes through the caller: flat(ring, y, col), sloped(tris, col, ring);
 * soffit(ring, y, col): a ceiling, seen from below. Colors with 2 added shine after dark (litTrim)
 */
export function drawOpenRoof(T, o, { flat, sloped, soffit }) {
  const y0 = o.lift + o.y, y1 = o.lift + o.top, R = o.pts, n = R.length, edge = o.kind === 'fuel' ? WHITE : EDGE[o.col];
  for (const p of o.posts) { const c = o.kind === 'gable' ? WOOD : o.kind === 'fuel' ? [0.6, 0.6, 0.59] : STEEL; block(T, p.x, p.z, 1, 0, p.r, p.r, p.y - 0.3, y0, c); if (o.kind === 'fuel') block(T, p.x, p.z, 1, 0, p.r + 0.06, p.r + 0.06, p.y - 0.3, p.y + 0.95, BAND[o.col]); }
  if (o.kind === 'gable') {
    const S = pitchedRoof(R, y1, 0.45); if (S) {
      sloped(S.tris, SHINGLE[o.col], R); for (const { a, c, y0: g, apex } of S.gables) { const l = Math.hypot(c.x - a.x, c.z - a.z) || 1, N = [-(c.z - a.z) / l, 0, (c.x - a.x) / l]; tri(T, [[a.x, g, a.z], [c.x, g, c.z], [apex.x, apex.y, apex.z]], N, WOOD.map((q) => q * 1.25)); }
      for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; block(T, (a.x + b.x) / 2, (a.z + b.z) / 2, (b.x - a.x) / l, (b.z - a.z) / l, l / 2, 0.07, y1 - 0.26, y1, WOOD); }
      return;
    }
  }
  for (let i = 0; i < n; i++) {
    const a = R[i], b = R[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, wall = (p, q, out, c) => quad(T, [[a.x + nx * out, p, a.z + nz * out], [b.x + nx * out, p, b.z + nz * out], [b.x + nx * out, q, b.z + nz * out], [a.x + nx * out, q, a.z + nz * out]], [nx, 0, nz], c);
    if (o.kind === 'fuel') { const m = y0 + (y1 - y0) * 0.34, k = y0 + (y1 - y0) * 0.44; wall(y0, m, 0, BAND[o.col]); wall(m, k, 0, WHITE.map((v) => v * 0.55)); wall(k, y1, 0, WHITE); } else wall(y0, y1, 0, edge);
  }
  flat(R, y1, o.kind === 'fuel' ? [0.6, 0.6, 0.58] : edge.map((v) => 0.1 + v * 0.5)); soffit(R, y0, o.kind === 'fuel' ? [0.8, 0.8, 0.78] : o.kind === 'gable' ? WOOD : [0.7, 0.69, 0.66]);
  for (const q of beamsUnder(o)) block(T, q.x, q.z, q.tx, q.tz, q.l / 2, q.r, y0 - q.h, y0 - 0.002, q.main ? STEEL : STEEL.map((v) => v * 1.25));
  if (o.kind !== 'fuel' || n !== 4) return;
  // lamps set into the ceiling, and the pumps on their islands
  const B = boxOf(R), u = Math.max(2, Math.round(B.l / 5)), v = Math.max(2, Math.round(B.w / 5)), y = y0 - 0.02;
  for (let i = 0; i < u; i++) for (let j = 0; j < v; j++) { const s = ((i + 0.5) / u - 0.5) * B.l, d = ((j + 0.5) / v - 0.5) * B.w, c = (p, q) => { const [x, z] = B.at(s + p * 0.32, d + q * 0.32); return [x, y, z]; }; quad(T, [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)], [0, -1, 0], [2.95, 2.93, 2.86]); }
  for (const p of o.pumps) {
    const at = (s, d) => [p.x + p.tx * s - p.tz * d, p.z + p.tz * s + p.tx * d], box = (s, d, w, k, a, b, c) => { const [x, z] = at(s, d); block(T, x, z, p.tx, p.tz, w / 2, k / 2, p.y + a, p.y + b, c); };
    box(0, 0, 2.7, 1.15, -0.2, 0.15, [0.55, 0.54, 0.51]); box(0, 0, 0.82, 0.5, 0.15, 1.5, [0.68, 0.68, 0.66]); box(0, 0, 0.86, 0.54, 1.5, 1.75, BAND[o.col]); box(0, 0, 0.86, 0.54, 0.15, 0.4, [0.12, 0.12, 0.13]);
    for (const d of [-0.26, 0.26]) { box(0, d, 0.44, 0.03, 1.05, 1.38, [2.25, 2.32, 2.3]); box(-0.3, d, 0.1, 0.06, 0.75, 1.2, [0.06, 0.06, 0.065]); box(0.3, d, 0.1, 0.06, 0.75, 1.2, [0.1, 0.32, 0.12]); }
  }
}
