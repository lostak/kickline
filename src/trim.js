// What stands out from a building's walls: cornices and parapets, awnings, fire escapes, balconies, window air
// conditioners, rooftop gear, eaves and chimneys. Worked out as plain numbers from the wall plan (facade.js),
// so tests/facade.accuracy.test.js can check that everything hangs where a window or a roof edge really is.
import { clearFloor, MAT, ROW, FLAG, HEAD, SHOP_H, LOBBY_H, STOOP_H, pick, opening, shopFloor } from './facade.js';
import { builtIn } from './region.js';
import { Bag, more } from './bag.js';
import { CANVAS, IRON, TOLDO, canvasOf, hasIrons, letDown } from './toldos.js';

const newTrim = () => ({ pos: [], nor: [], col: [], idx: [] });
export { newTrim };

const face = (T, p, n, c) => {
  const k = p.length, o = T.pos.length / 3;
  if (!(T.pos instanceof Bag)) {
    for (let j = 0; j < k; j++) { const q = p[j]; T.pos.push(q[0], q[1], q[2]); T.nor.push(n[0], n[1], n[2]); T.col.push(c[0], c[1], c[2]); }
    for (let j = 2; j < k; j++) T.idx.push(o, o + j - 1, o + j); return;
  }
  let i = more(T.pos, k * 3), t = more(T.idx, (k - 2) * 3); more(T.nor, k * 3); more(T.col, k * 3); const P = T.pos.a, N = T.nor.a, C = T.col.a, I = T.idx.a;
  for (let j = 0; j < k; j++, i += 3) { const q = p[j]; P[i] = q[0]; P[i + 1] = q[1]; P[i + 2] = q[2]; N[i] = n[0]; N[i + 1] = n[1]; N[i + 2] = n[2]; C[i] = c[0]; C[i + 1] = c[1]; C[i + 2] = c[2]; }
  for (let j = 2; j < k; j++) { I[t++] = o; I[t++] = o + j - 1; I[t++] = o + j; }
};
/** a flat face, four corners or three */
export const quad = (T, p, n, c) => face(T, p, n, c);
export const tri = (T, p, n, c) => face(T, p, n, c);
const NONE = [];
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// Is this wall the one with the scaffolding on (works.js)? Nothing else hangs on it then
export const behindWorks = (b, e) => !!(b.works && b.works.nx * e.nx + b.works.nz * e.nz > 0.999 && Math.abs((e.a.x - b.works.a[0]) * e.nx + (e.a.z - b.works.a[1]) * e.nz) < 0.1);

// The ring pushed out by d metres (negative: in), corners mitred, sharp ones held back
export function offsetRing(ring, d) {
  const n = ring.length;
  return ring.map((p, i) => {
    const a = ring[(i + n - 1) % n], c = ring[(i + 1) % n];
    const l1 = Math.hypot(p.x - a.x, p.z - a.z) || 1, l2 = Math.hypot(c.x - p.x, c.z - p.z) || 1;
    const n1 = [-(p.z - a.z) / l1, (p.x - a.x) / l1], n2 = [-(c.z - p.z) / l2, (c.x - p.x) / l2];
    const k = Math.max(0.5, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return { x: p.x + ((n1[0] + n2[0]) / k) * d, z: p.z + ((n1[1] + n2[1]) / k) * d };
  });
}
// Runs a moulding round the ring. profile: [out, y] from the bottom of its face to the top and over
export function sweep(T, ring, profile, col) {
  const n = ring.length, R = profile.map(([d]) => offsetRing(ring, d));
  for (let k = 1; k < profile.length; k++) {
    const [d0, y0] = profile[k - 1], [d1, y1] = profile[k], A = R[k - 1], B = R[k], dd = d1 - d0, dy = y1 - y0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ex = ring[j].x - ring[i].x, ez = ring[j].z - ring[i].z, l = Math.hypot(ex, ez) || 1, ox = -ez / l, oz = ex / l;
      quad(T, [[A[i].x, y0, A[i].z], [A[j].x, y0, A[j].z], [B[j].x, y1, B[j].z], [B[i].x, y1, B[i].z]], unit([ox * dy, -dd, oz * dy]), col);
    }
  }
}

// The same along some of the walls only. on(i): it runs along the wall from corner i on; where the next wall has none it ends flush with the corner, closed by a flat cut
export function sweepAlong(T, ring, profile, col, on) {
  const n = ring.length, R = profile.map(([d]) => offsetRing(ring, d));
  for (let i = 0; i < n; i++) {
    if (!on(i)) continue; const j = (i + 1) % n, a = ring[i], c = ring[j], l = Math.hypot(c.x - a.x, c.z - a.z) || 1, tx = (c.x - a.x) / l, tz = (c.z - a.z) / l, ox = -tz, oz = tx, cut = [!on((i + n - 1) % n), !on(j)];
    const A = profile.map(([d, y], k) => (cut[0] ? [a.x + ox * d, y, a.z + oz * d] : [R[k][i].x, y, R[k][i].z])), C = profile.map(([d, y], k) => (cut[1] ? [c.x + ox * d, y, c.z + oz * d] : [R[k][j].x, y, R[k][j].z]));
    for (let k = 1; k < profile.length; k++) { const dd = profile[k][0] - profile[k - 1][0], dy = profile[k][1] - profile[k - 1][1]; quad(T, [A[k - 1], C[k - 1], C[k], A[k]], unit([ox * dy, -dd, oz * dy]), col); }
    for (let k = 2; k < profile.length; k++) { if (cut[0]) tri(T, [A[0], A[k - 1], A[k]], [-tx, 0, -tz], col); if (cut[1]) tri(T, [C[0], C[k], C[k - 1]], [tx, 0, tz], col); }
  }
}

// how far the walls run on above a flat roof
export const parapetOf = (b, look) => (look.pitched ? 0 : b.h >= 45 ? 1.4 : b.h < 4 ? 0.25 : 0.65 + 0.5 * pick(b.id, 3));

// The inside of a parapet, seen from the roof: the roofing runs up it, pale or gray, or it is the bare masonry; never the near black that a dark brick in its own shade was
export function parapetInside(b, c) { const t = pick(b.id, 6); return t < 0.4 ? [0.46, 0.455, 0.44] : t < 0.75 ? [0.30, 0.295, 0.285] : [c.r, c.g, c.b].map((v) => Math.max(0.14, v * 0.85)); }

/** Which walls have the cornice: all of a building that stands free, those on a street of one in a row */
export const dressed = ({ edges: E }) => (E && E.some((e) => e.blank) && E.some((e) => e.street && !e.blank) ? (i) => E[i].street : () => true);
/** The molding between a white ground floor and the brick over it (look.white), along the street */
export function whiteBand(T, plan, look, ground) { const y = ground + plan.floor, { r, g, b } = look.white.col; sweepAlong(T, plan.ring, [[0, y - 0.13], [0.07, y - 0.09], [0.1, y + 0.06], [0, y + 0.09]], [r * 0.94, g * 0.94, b * 0.94], (i) => plan.edges[i].street && !plan.edges[i].blank && plan.edges[i].l >= 1.8); }
const COPING = (top, th) => [[0.0, top - 0.16], [0.05, top - 0.16], [0.05, top], [-th, top]];
// The top of the building: a cornice under old roof lines, a plain metal coping on new ones; the parapet's inside down to the roof
export function crownEdge(T, plan, look, b, roof, para, simple = false) {
  if (para <= 0 || plan.ring.length > 40) return null;
  const top = roof + para, c = look.col, t = pick(b.id, 4), th = 0.28;
  if (simple && b.far && b.h0 === undefined && (b.crown || b.h >= 45)) { sweep(T, plan.ring, [[0.06, top - 0.4], [0.06, top], [-th, top]], [0.42, 0.43, 0.44]); return null; }      // (a tower far off, higher than anybody gets: only what shows from below)
  if (look.lip && !simple && !b.sections) { const list = lipEdge(T, plan, look, b, top, th); sweep(T, plan.ring, [[-th, top], [-th, roof]], parapetInside(b, c)); return list; }
  const old = simple || b.sections ? null : corniceOf(look, b, roof, para);
  const pale = look.pressed === false ? (t < 0.6 ? [0.60, 0.56, 0.47] : [Math.min(0.7, c.r * 1.05), Math.min(0.68, c.g * 1.04), Math.min(0.64, c.b * 1.02)]) : t < 0.45 ? [0.60, 0.56, 0.47] : t < 0.7 ? [c.r * 0.55, c.g * 0.5, c.b * 0.48] : t < 0.85 ? [0.06, 0.10, 0.085] : [0.30, 0.30, 0.30];
  if (old) {
    const { o, y } = old;
    // (a house in a row has it along the street; its walls to the yard and to the neighbors got a plain coping. One that stands free has it all round)
    const front = dressed(plan), rich = [[0.0, y], [0.07, y], [0.09, top - 0.42], [o * 0.6, top - 0.34], [o, top - 0.2], [o, top - 0.03], [o - 0.03, top], [-th, top]];
    if (plan.ring.every((_, i) => front(i))) sweep(T, plan.ring, rich, pale); else { sweepAlong(T, plan.ring, rich, pale, front); sweepAlong(T, plan.ring, COPING(top, th), [0.36, 0.37, 0.38], (i) => !front(i)); }
  } else sweep(T, plan.ring, COPING(top, th), simple ? [0.42, 0.43, 0.44] : [0.36, 0.37, 0.38]);
  sweep(T, plan.ring, [[-th, top], [-th, roof]], parapetInside(b, c));
  return old && plan.edges ? { col: pale, list: corniceDress(plan, b, old) } : null;
}
// How tops are finished round the Mediterranean (look.lip): two steps of plaster with a row of tiles on them that sticks out over the street, the ends of a row of others showing under it
// (a genoise), or a slab of concrete. LIP: m out, and high; ends: the row under it, every `gap`
export const LIP = { tiles: { steps: [0.1, 0.21], drop: 0.36, out: 0.4, thick: 0.07, rise: 0.1 }, slab: { out: 0.45, thick: 0.2 }, ends: { gap: 0.27, w: 0.1, h: 0.1, out: 0.3 } };
export const TILES = [[0.47, 0.2, 0.11], [0.52, 0.25, 0.14], [0.42, 0.2, 0.13], [0.5, 0.29, 0.19]];
function lipEdge(T, plan, look, b, top, th) {
  const on = dressed(plan), { r, g, b: bl } = look.col, all = plan.ring.every((_, i) => on(i)), run = (profile, col) => (all ? sweep(T, plan.ring, profile, col) : sweepAlong(T, plan.ring, profile, col, on));
  if (!all) sweepAlong(T, plan.ring, COPING(top, th), [0.36, 0.37, 0.38], (i) => !on(i));
  if (look.lip === 'slab') { const S = LIP.slab, v = 0.42 + 0.12 * pick(b.id, 5); run([[0, top - S.thick], [S.out, top - S.thick], [S.out, top], [-th, top]], [v, v * 0.98, v * 0.93]); return null; }
  const L = LIP.tiles, E = LIP.ends, y = top - L.drop, m = (top - L.thick - y) / 2, col = TILES[Math.floor(pick(b.id, 6) * TILES.length)], pale = [Math.min(0.7, r * 1.08), Math.min(0.68, g * 1.06), Math.min(0.64, bl * 1.04)];
  run([[0, y], [L.steps[0], y], [L.steps[0], y + m], [L.steps[1], y + m], [L.steps[1], top - L.thick]], pale); run([[L.steps[1], top - L.thick], [L.out, top - L.thick - 0.03], [L.out, top - 0.03], [0, top + L.rise], [-th, top]], col);
  const list = []; if (b.works || !plan.edges) return null; for (const [i, e] of plan.edges.entries()) {
    if (e.blank || !on(i) || e.l < 1.5) continue; const n = Math.max(1, Math.round((e.l - 0.2) / E.gap)), step = (e.l - 0.2) / n;
    for (let j = 0; j <= n; j++) { const s = 0.1 + step * j; list.push({ x: e.a.x + e.tx * s + e.nx * L.steps[1], y: top - L.thick - 0.01 - E.h, z: e.a.z + e.tz * s + e.nz * L.steps[1], nx: e.nx, nz: e.nz, w: E.w, h: E.h, out: E.out - L.steps[1] }); }
  }
  return { col: col.map((v) => v * 0.9), list };
}
// Which old buildings have a cornice, and its measures: o how far it stands out, y its lower edge, top its upper one (m)
export function corniceOf(look, b, roof, para) {
  if (para <= 0 || b.h <= 5 || b.h >= 45 || look.style === 'industrial' || look.plain) return null; const top = roof + para;
  if (look.mat !== MAT.brick && look.mat !== MAT.stone && look.mat !== MAT.boards && !(look.mat === MAT.stucco && pick(b.id, 4) < 0.5)) return null;
  return { o: 0.28 + 0.22 * pick(b.id, 5), y: top - Math.min(1.25, para + HEAD * 0.8), top };
}
// What a cornice rests on, along every wall that has one and is not a neighbor's: scroll brackets (single, or in pairs), or a row of dentils.
// gap: m from one to the next, w: half as wide, h: high. Too many to draw for a whole town, so they are a list
// ({ x, y, z: middle of the lower edge on the wall, nx, nz, w, h, out }) and brackets.js draws the ones near you.
export const BRACKET = { single: { gap: 1.15, w: 0.085, h: 0.5 }, pair: { gap: 1.9, w: 0.075, h: 0.5, twin: 0.17 }, dentil: { gap: 0.46, w: 0.1, h: 0.17 } };
export const bracketKind = (b) => { const t = pick(b.id, 51); return t < 0.36 ? 'single' : t < 0.6 ? 'pair' : t < 0.86 ? 'dentil' : null; };
function corniceDress(plan, b, { o, y, top }) {
  const kind = bracketKind(b), K = BRACKET[kind], list = []; if (!K || b.works) return list; const y1 = top - 0.345, y0 = Math.max(y + 0.04, y1 - K.h), out = kind === 'dentil' ? 0.17 : o * 0.62;
  const on = dressed(plan); for (const [i, e] of plan.edges.entries()) {
    if (e.blank || !on(i) || e.l < 2.5) continue; const m = Math.max(1, Math.round((e.l - 0.6) / K.gap)), step = (e.l - 0.6) / m;
    for (let j = 0; j <= m; j++) for (const k of K.twin ? [-K.twin, K.twin] : [0]) {
      const s = 0.3 + step * j + k; if (s - K.w < 0.06 || s + K.w > e.l - 0.06) continue;
      list.push({ x: e.a.x + e.tx * s + e.nx * 0.05, y: y0, z: e.a.z + e.tz * s + e.nz * 0.05, nx: e.nx, nz: e.nz, w: K.w, h: y1 - y0, out: out - 0.05 });
    }
  }
  return list;
}
// a ledge between the shops and the floors above
export function shopLedge(T, plan) {
  for (const u of plan.units) {
    if (u.at !== 0 && !u.ys) continue; const { e } = u, on = (s) => ({ x: e.a.x + e.tx * s, z: e.a.z + e.tz * s });
    // (where the shops step down a hill, a length of it to each step)
    const runs = []; if (!u.ys) runs.push([u.y, e.a, e.c]); else for (let i = 0, j; i < u.bays; i = j) { j = i + 1; while (j < u.bays && u.ys[j] === u.ys[i]) j++; const s0 = Math.max(0, i * u.bay - u.at), s1 = Math.min(e.l, j * u.bay - u.at); if (s1 - s0 > 0.05 && u.ys[i] !== null) runs.push([u.ys[i], on(s0), on(s1)]); }
    for (const [yy0, a, c] of runs) {
      const y = yy0 + SHOP_H, P = [[0.02, y - 0.28], [0.16, y - 0.2], [0.18, y - 0.03], [0.02, y + 0.03]];
      for (let k = 1; k < P.length; k++) {
        const [d0, y0] = P[k - 1], [d1, y1] = P[k], at = (p, d, yy) => [p.x + e.nx * d, yy, p.z + e.nz * d];
        quad(T, [at(a, d0, y0), at(c, d0, y0), at(c, d1, y1), at(a, d1, y1)], unit([e.nx * (y1 - y0), -(d1 - d0), e.nz * (y1 - y0)]), [0.50, 0.47, 0.40]);
      }
    }
  }
}

// A tall building's way in: a steel and glass canopy over the doors, its two rods up to the wall, and the ledge over the
// hall's glass. Returns how many. (planWalls says where the doors are, on a wall long enough to hold them)
export const CANOPY = { half: 2.3, out: 1.9, y: 3.02, thick: 0.2 };
export function entrances(T, plan, b = {}) {
  let count = 0;
  for (const q of plan.quads) {
    if (q.row !== ROW.lobby || q.flags & FLAG.blank || behindWorks(b, q)) continue;
    const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z) || 1, tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, at = (s, d, y) => [q.a.x + tx * s + q.nx * d, y, q.a.z + tz * s + q.nz * d];
    quad(T, [at(0, 0.12, q.y1 - 0.16), at(l, 0.12, q.y1 - 0.16), at(l, 0.12, q.y1 + 0.1), at(0, 0.12, q.y1 + 0.1)], [q.nx, 0, q.nz], STEEL); quad(T, [at(0, 0.12, q.y1 + 0.1), at(l, 0.12, q.y1 + 0.1), at(l, 0, q.y1 + 0.1), at(0, 0, q.y1 + 0.1)], [0, 1, 0], STEEL); quad(T, [at(0, 0, q.y1 - 0.16), at(l, 0, q.y1 - 0.16), at(l, 0.12, q.y1 - 0.16), at(0, 0.12, q.y1 - 0.16)], [0, -1, 0], STEEL);
    const m = (q.door + 0.5 - q.u0) * q.bay, { half, out, y, thick } = CANOPY; if (!(q.flags & FLAG.door) || m < half + 0.1 || m > l - half - 0.1) continue;
    const y0 = q.y1 - LOBBY_H + y, c = at(m, out / 2, 0); block(T, c[0], c[2], tx, tz, half, out / 2, y0, y0 + thick, STEEL); quad(T, [at(m - half + 0.1, 0.02, y0 - 0.005), at(m + half - 0.1, 0.02, y0 - 0.005), at(m + half - 0.1, out - 0.1, y0 - 0.005), at(m - half + 0.1, out - 0.1, y0 - 0.005)], [0, -1, 0], [0.62, 0.58, 0.5]);
    for (const s of [m - half + 0.25, m + half - 0.25]) for (const [u, v] of [[0.03, 0], [0, 0.03]]) quad(T, [at(s - u, out - 0.2, y0 + thick - v), at(s + u, out - 0.2, y0 + thick + v), at(s + u, 0.02, y0 + 1.6 + v), at(s - u, 0.02, y0 + 1.6 - v)], u ? [0, 1, 0] : [tx, 0, tz], STEEL);
    count++;
  }
  return count;
}
const STEEL = [0.17, 0.175, 0.185];
// The small steel hood over the way out at the back. Returns how many.
export const HOOD = { half: 0.78, out: 0.62, y: 2.42, drop: 0.12, thick: 0.05 };
export function hoods(T, plan, b = {}) {
  let count = 0; const { half: w, out, y, drop, thick } = HOOD;
  for (const q of plan.quads) {
    if (!(q.flags & FLAG.back) || !(q.flags & FLAG.ground) || q.flags & FLAG.blank || behindWorks(b, q)) continue;
    const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z) || 1, tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, g = q.y0 - q.v0 * q.floor, m = (q.door + 0.5 - q.u0) * q.bay, at = (s, d, v) => [q.a.x + tx * s + q.nx * d, g + v, q.a.z + tz * s + q.nz * d], N = Math.hypot(drop, out);
    if (m < w || m > l - w) continue;
    quad(T, [at(m - w, out, y), at(m + w, out, y), at(m + w, 0, y + drop), at(m - w, 0, y + drop)], [q.nx * drop / N, out / N, q.nz * drop / N], STEEL); quad(T, [at(m - w, 0, y + drop - thick), at(m + w, 0, y + drop - thick), at(m + w, out, y - thick), at(m - w, out, y - thick)], [-q.nx * drop / N, -out / N, -q.nz * drop / N], [0.3, 0.3, 0.29]);
    quad(T, [at(m - w, out, y - thick), at(m + w, out, y - thick), at(m + w, out, y), at(m - w, out, y)], [q.nx, 0, q.nz], STEEL);
    for (const s of [-1, 1]) { const e = m + s * w, P = [at(e, 0, y - 0.22), at(e, out, y - thick), at(e, out, y), at(e, 0, y + drop)]; quad(T, s > 0 ? [P[1], P[0], P[3], P[2]] : P, [tx * s, 0, tz * s], STEEL); }
    count++;
  }
  return count;
}

// The little roof over the front door of a house: a gable with a pale face, or one slope down to the front, on two wooden
// brackets. Not where there is a porch, which has a roof of its own. Returns 'gable', 'shed' or null.
export const EAVE = { half: 0.98, out: 0.95, y: 2.5, thick: 0.1, rise: 0.5, drop: 0.2, brace: 0.55, gable: 0.42, shed: 0.8, room: 0.12 };
const SHINGLE = [[0.075, 0.07, 0.07], [0.12, 0.075, 0.055], [0.1, 0.105, 0.11]], JOINERY = [[0.78, 0.76, 0.7], [0.78, 0.76, 0.7], [0.2, 0.13, 0.085]];
export function doorHood(T, plan, look, b) {
  if (look.style !== 'house' || look.kind === 'garage' || b.porch || b.lace || b.works) return null;
  const { half: w, out, thick, rise, drop, brace, room } = EAVE, t = pick(b.id, 97); let kind = t < EAVE.gable ? 'gable' : t < EAVE.shed ? 'shed' : null; if (!kind) return null;
  const q = plan.quads.find((v) => v.flags & FLAG.door && v.flags & FLAG.ground && !(v.flags & (FLAG.blank | FLAG.back))); if (!q) return null;
  const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z) || 1, m = (q.door + 0.5 - q.u0) * q.bay, g = q.y0 - q.v0 * q.floor, y = EAVE.y + (q.flags & FLAG.stoop ? STOOP_H : 0), most = Math.min(q.y1 - g, b.h) - room; if (m < w + 0.1 || m > l - w - 0.1) return null;
  if (kind === 'gable' && y + rise + thick > most) kind = 'shed'; if (y + drop + thick > most) return null;
  const tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, at = (s, d, v) => [q.a.x + tx * (m + s) + q.nx * d, g + y + v, q.a.z + tz * (m + s) + q.nz * d], n = (s, d, v) => unit([tx * s + q.nx * d, v, tz * s + q.nz * d]);
  // a face looks the way n says, whichever way round its corners are given
  const face = (P, N, c) => { const [p, , r, o] = P, u = P[1].map((v, k) => v - p[k]), v = (Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2]) > 1e-6 ? r : o).map((e, k) => e - p[k]); quad(T, (u[1] * v[2] - u[2] * v[1]) * N[0] + (u[2] * v[0] - u[0] * v[2]) * N[1] + (u[0] * v[1] - u[1] * v[0]) * N[2] < 0 ? [P[3], P[2], P[1], p] : P, N, c); };
  const tar = SHINGLE[Math.floor(pick(b.id, 98) * 3)], wood = JOINERY[Math.floor(pick(b.id, 99) * 3)], dim = wood.map((v) => v * 0.55);
  if (kind === 'gable') {
    for (const s of [-1, 1]) {
      const E = (d) => at(s * w, d, 0), R = (d) => at(0, d, rise), up = (p) => [p[0], p[1] + thick, p[2]];
      face([up(E(out)), up(E(0)), up(R(0)), up(R(out))], n(s * rise, 0, w), tar);      // the slope
      face([E(out - 0.12), E(out), R(out), R(out - 0.12)], n(-s * rise, 0, -w), dim);      // under it, past the face
      face([E(out), up(E(out)), up(R(out)), R(out)], [q.nx, 0, q.nz], wood);      // the board along its front
      face([E(0), E(out), up(E(out)), up(E(0))], n(s, 0, 0), wood);
    }
    const f = out - 0.12; face([at(-w + 0.1, f, 0.02), at(w - 0.1, f, 0.02), at(0, f, rise - 0.03), at(0, f, rise - 0.03)], [q.nx, 0, q.nz], wood);      // the face of the gable
    face([at(-w + 0.1, 0, 0.02), at(w - 0.1, 0, 0.02), at(w - 0.1, f, 0.02), at(-w + 0.1, f, 0.02)], [0, -1, 0], dim);
  } else {
    const a = (s, d, v = 0) => at(s, d, drop * (1 - d / out) + v), N = n(0, drop, out);
    face([a(-w, out, thick), a(w, out, thick), a(w, 0, thick), a(-w, 0, thick)], N, tar); face([a(-w, 0), a(w, 0), a(w, out), a(-w, out)], N.map((v) => -v), dim);
    face([a(-w, out), a(w, out), a(w, out, thick), a(-w, out, thick)], [q.nx, 0, q.nz], wood);
    for (const s of [-1, 1]) { const P = [a(s * w, out), a(s * w, 0), a(s * w, 0, thick), a(s * w, out, thick)]; face(P, n(s, 0, 0), wood); }
  }
  // two brackets: a slanted brace each, seen from both sides and from the front
  const top = 0.02, r = 0.035; for (const s of [-1, 1]) {
    const c = s * (w - 0.14), P = (o) => [at(c + o, 0.02, top - brace), at(c + o, out * 0.72, top), at(c + o, out * 0.72 - 0.13, top), at(c + o, 0.02, top - brace + 0.13)];
    const A = P(-r), B = P(r); face(A, n(-1, 0, 0), wood); face(B, n(1, 0, 0), wood); face([A[0], B[0], B[1], A[1]], n(0, -out * 0.72, brace), wood);
  }
  return kind;
}

// Boxes of flowers under the windows by the front door, at about one house in four: a painted box on the sill's line, full of
// leaves, with blossoms in the one or two colors that house likes. Returns how many.
export const SILLBOX = { share: 0.22, high: 0.17, out: 0.22, under: 0.02, step: 0.1, bloom: 0.55 };
const BLOOMS = [[0.52, 0.03, 0.04], [0.62, 0.17, 0.28], [0.72, 0.42, 0.04], [0.72, 0.7, 0.64], [0.24, 0.1, 0.46], [0.66, 0.17, 0.03]], LEAF = [[0.05, 0.11, 0.03], [0.075, 0.15, 0.04]];
export function flowerBoxes(T, plan, look, b, ground = null) {
  if (look.style !== 'house' || look.kind === 'garage' || b.works || b.porch || pick(b.id, 100) > SILLBOX.share) return 0;
  const q = plan.quads.find((v) => v.flags & FLAG.door && v.flags & FLAG.ground && !(v.flags & (FLAG.blank | FLAG.back))); if (!q) return 0;
  const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z) || 1, tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, g = q.y0 - q.v0 * q.floor, o = opening(q.row, q.bay, q.floor), y = g + q.floor / 2 - o.hh - SILLBOX.under - 0.08, { high, out, step } = SILLBOX;
  if (y - high - g < 0.35) return 0;                                                   // (a window down to the floor)
  const wood = JOINERY[Math.floor(pick(b.id, 99) * 3)], like = Math.floor(pick(b.id, 101) * BLOOMS.length), also = Math.floor(pick(b.id, 102) * BLOOMS.length); let count = 0;
  for (let k = Math.ceil(q.u0 - 0.5 - 1e-6); k + 0.5 <= q.u1 + 1e-6; k++) {
    const m = (k + 0.5 - q.u0) * q.bay, w = Math.min(o.hw + 0.04, 0.8); if (k === q.door || m < w + 0.05 || m > l - w - 0.05 || (ground && clearFloor(q, k, ground) > 0)) continue;
    const at = (s, d, v) => [q.a.x + tx * (m + s) + q.nx * d, y + v, q.a.z + tz * (m + s) + q.nz * d], N = [q.nx, 0, q.nz];
    quad(T, [at(-w, out, -high), at(w, out, -high), at(w, out, 0), at(-w, out, 0)], N, wood); quad(T, [at(-w, 0, -high), at(w, 0, -high), at(w, out, -high), at(-w, out, -high)], [0, -1, 0], wood.map((v) => v * 0.5));
    quad(T, [at(-w, 0, -high), at(-w, out, -high), at(-w, out, 0), at(-w, 0, 0)], [-tx, 0, -tz], wood); quad(T, [at(w, out, -high), at(w, 0, -high), at(w, 0, 0), at(w, out, 0)], [tx, 0, tz], wood);
    // earth and leaves: a dark bed, blades standing up behind and hanging out over the edge in front, blossoms at their tips
    quad(T, [at(-w + 0.02, out - 0.02, -0.02), at(w - 0.02, out - 0.02, -0.02), at(w - 0.02, 0.03, 0.05), at(-w + 0.02, 0.03, 0.05)], [0, 1, 0], LEAF[0].map((v) => v * 0.6));
    const n = Math.round(2 * w / step), tri = (P, N, c) => { const v = T.pos.length / 3; for (const e of P) { T.pos.push(...e); T.nor.push(...N); T.col.push(...c); } T.idx.push(v, v + 1, v + 2); };
    for (let i = 0; i < n; i++) for (const row of [0, 1]) {
      const r = (j) => pick(b.id * 17 + k * 131 + i * 2 + row, j), s = -w + 2 * w * (i + 0.5 + 0.5 * row - 0.25 + 0.3 * (r(103) - 0.5)) / n, d = row ? out - 0.05 : 0.1, f = row ? out + 0.05 + 0.06 * r(104) : 0.1 + 0.05 * r(104), h = row ? 0.02 + 0.09 * r(105) : 0.1 + 0.12 * r(105), t = 0.06 * (r(106) - 0.5), z = row ? -0.05 : -0.01, N = unit([q.nx, 0.9, q.nz]);
      tri([at(s - 0.06, d, z), at(s + 0.06, d, z), at(s + t, f, h)], N, LEAF[(i + row) & 1]);
      if (r(107) > SILLBOX.bloom) continue; const e = 0.024 + 0.014 * r(108), u = s + t, c = BLOOMS[r(109) < 0.7 ? like : also];
      quad(T, [at(u - e, f + 0.012, h), at(u, f + 0.012 + e * 0.5, h - e), at(u + e, f + 0.012, h), at(u, f + 0.012 - e * 0.5, h + e)], N, c);
    }
    count++;
  }
  return count;
}

const CLOTH = [[0.36, 0.03, 0.03], [0.02, 0.13, 0.08], [0.03, 0.07, 0.2], [0.55, 0.36, 0.06], [0.05, 0.05, 0.055], [0.40, 0.14, 0.04]], CREAM = [0.72, 0.68, 0.56];
// Awnings over some of the shop windows, plain or striped, with a hanging edge. Returns how many.
export function awnings(T, plan, b) {
  let count = 0;
  for (const u of plan.units) {
    const { e, bay, bays } = u; if (behindWorks(b, e) || u.at !== 0 || bays * bay > e.l + 0.05) continue;      // (straight fronts only)
    for (let i = 0; i < bays; i++) {
      const q = pick(b.id * 31 + i, 6), floor = shopFloor(u, i); if (q > 0.42 || floor === null) continue;
      const cloth = CLOTH[Math.floor(pick(b.id * 31 + i, 7) * CLOTH.length)], striped = pick(b.id * 31 + i, 8) < 0.45;
      const half = bay * 0.45, mid = (i + 0.5) * bay, y1 = floor + 3.0, y0 = floor + 2.42, out = 1.15, n = striped ? Math.max(4, 2 * Math.round(half / 0.32) + 1) : 1;
      const at = (s, d, y) => [e.a.x + e.tx * s + e.nx * d, y, e.a.z + e.tz * s + e.nz * d], slope = unit([e.nx * (y1 - y0), out, e.nz * (y1 - y0)]);
      for (let k = 0; k < n; k++) {
        const s0 = mid - half + (2 * half * k) / n, s1 = mid - half + (2 * half * (k + 1)) / n, c = k % 2 ? CREAM : cloth;
        quad(T, [at(s0, out, y0), at(s1, out, y0), at(s1, 0.05, y1), at(s0, 0.05, y1)], slope, c);
        quad(T, [at(s0, out, y0 - 0.2), at(s1, out, y0 - 0.2), at(s1, out, y0), at(s0, out, y0)], [e.nx, 0, e.nz], c.map((v) => v * 0.9));
      }
      for (const [s, k] of [[mid - half, -1], [mid + half, 1]]) quad(T, [at(s, 0.05, y0 - 0.2), at(s, out, y0 - 0.2), at(s, out, y0), at(s, 0.05, y1)], [e.tx * k, 0, e.tz * k], cloth.map((v) => v * 0.8));
      count++;
    }
  }
  return count;
}

// A pitched roof's overhang: the boards round its edge
export function eaves(T, plan, look, roof) {
  if (plan.ring.length > 24) return;
  sweep(T, plan.ring, [[0.0, roof - 0.16], [0.24, roof - 0.12], [0.24, roof + 0.02], [0.0, roof + 0.05]], [0.66, 0.64, 0.58]);
}

const low0 = (plan) => (plan.base ? 0 : 1);
export const hasBands = (plan, look, b, climate) => look.style === 'mid' && look.kind !== 'office' && look.kind !== 'civic' && plan.floors >= 3 && plan.ring.length <= 16 && pick(b.id, 20) < builtIn(climate).bands;
// A balcony along every floor of the long sides: a slab, a parapet and a board between one flat and the next. Returns
// [{ e, s0, s1, y }]: the wall it runs on, from where to where along it, and the height of its floor.
export function bandBalconies(T, plan, look, b, { ground = 0, climate = 'mixed', clear = [] } = {}) {
  const out = []; if (!hasBands(plan, look, b, climate)) return out;
  const n = plan.edges.length, D = 1.25, UP = 1.08, SLAB = 0.18, longest = Math.max(...plan.edges.map((e) => e.l)), c = look.col, t = pick(b.id, 21);
  const face = t < 0.45 ? [c.r * 0.96, c.g * 0.96, c.b * 0.95] : t < 0.75 ? [0.34, 0.40, 0.42] : [0.62, 0.60, 0.56], slab = [0.50, 0.49, 0.46], board = [0.66, 0.65, 0.61];
  plan.edges.forEach((e, i) => {
    if (e.blank || behindWorks(b, e) || e.l < 6 || e.l < longest * 0.55) return;
    // (in a corner of the building it stops short of the other wall's balcony)
    const p = plan.edges[(i + n - 1) % n], q = plan.edges[(i + 1) % n];
    const sign = clear.find((v) => v.e === e);      // (and of a tall sign at the end of the front: blades.js)
    const a0 = p.tx * e.nx + p.tz * e.nz < -0.1 ? D + 0.2 : sign ? sign.s + 0.35 : 0.12, a1 = q.tx * e.nx + q.tz * e.nz > 0.1 ? e.l - D - 0.2 : e.l - 0.12; if (a1 - a0 < 4) return;
    const at = (s, d, y) => [e.a.x + e.tx * s + e.nx * d, y, e.a.z + e.tz * s + e.nz * d], N = [e.nx, 0, e.nz], I = [-e.nx, 0, -e.nz], L = [-e.tx, 0, -e.tz], R = [e.tx, 0, e.tz];
    const flats = Math.max(1, Math.round((a1 - a0) / 6.4));
    for (let f = low0(plan); f < plan.floors; f++) {
      const y = ground + plan.base + f * plan.floor, y0 = y - SLAB, y1 = y + UP;
      quad(T, [at(a0, D, y0), at(a1, D, y0), at(a1, D, y + 0.05), at(a0, D, y + 0.05)], N, slab);
      quad(T, [at(a0, D, y + 0.05), at(a1, D, y + 0.05), at(a1, D, y1), at(a0, D, y1)], N, face);
      quad(T, [at(a0, 0, y0), at(a1, 0, y0), at(a1, D, y0), at(a0, D, y0)], [0, -1, 0], slab);
      quad(T, [at(a0, D, y), at(a1, D, y), at(a1, 0, y), at(a0, 0, y)], [0, 1, 0], slab);
      quad(T, [at(a1, D - 0.1, y), at(a0, D - 0.1, y), at(a0, D - 0.1, y1), at(a1, D - 0.1, y1)], I, face);
      quad(T, [at(a0, D, y1), at(a1, D, y1), at(a1, D - 0.1, y1), at(a0, D - 0.1, y1)], [0, 1, 0], [0.45, 0.45, 0.44]);
      quad(T, [at(a0, 0, y0), at(a0, D, y0), at(a0, D, y1), at(a0, 0, y1)], L, face);
      quad(T, [at(a1, D, y0), at(a1, 0, y0), at(a1, 0, y1), at(a1, D, y1)], R, face);
      for (let k = 1; k < flats; k++) {
        const s = a0 + ((a1 - a0) * k) / flats, h = y + Math.min(2.1, plan.floor - 0.4);
        quad(T, [at(s, 0, y), at(s, D - 0.1, y), at(s, D - 0.1, h), at(s, 0, h)], L, board); quad(T, [at(s, D - 0.1, y), at(s, 0, y), at(s, 0, h), at(s, D - 0.1, h)], R, board);
      }
      out.push({ e, s0: a0, s1: a1, y });
    }
  });
  return out;
}

// A Paris roof: steep zinc sides with a window in line with every other one below, nearly flat on top. top: where the
// walls end, MANSARD metres under the roof line. Same answer as pitchedRoof (its sides go to T), plus dormers: [{ x, y, z, yaw }].
export const MANSARD = 2.6;
const IN = 0.95;
export function mansardFits(ring) {
  const n = ring.length, I = offsetRing(ring, -IN);
  return n >= 3 && n <= 16 && ring.every((p, i) => { const j = (i + 1) % n, q = ring[j], x = q.x - p.x, z = q.z - p.z; return (I[j].x - I[i].x) * x + (I[j].z - I[i].z) * z > 0.3 * (x * x + z * z); });
}
export function mansardRoof(T, plan, look, top) {
  const ring = plan.ring, I = offsetRing(ring, -IN), dormers = [], zinc = [0.17, 0.185, 0.20], pale = [0.60, 0.57, 0.49];
  sweep(T, ring, [[0.0, top], [-IN, top + MANSARD]], zinc);
  sweep(T, ring, [[0.0, top - 0.5], [0.08, top - 0.46], [0.12, top - 0.2], [0.42, top - 0.12], [0.42, top + 0.04], [0.0, top + 0.1]], pale);
  for (const q of plan.quads) {
    if (q.white || q.flags & FLAG.blank || q.row !== look.row || (plan.base && q.flags & FLAG.ground)) continue;
    const { a, c } = q, l = Math.hypot(c.x - a.x, c.z - a.z), tx = (c.x - a.x) / l, tz = (c.z - a.z) / l, W = 0.62, H = 1.75, D = (IN * (H + 0.1)) / MANSARD, at = (s, d, y) => [a.x + tx * s + q.nx * d, y, a.z + tz * s + q.nz * d];
    for (let k = Math.ceil(q.u0 - 0.5 - 1e-6); k + 0.5 <= q.u1 + 1e-6; k++) {
      const s = (k + 0.5 - q.u0) * q.bay; if (((k % 2) + 2) % 2 || s < W + IN + 0.1 || s > l - W - IN - 0.1 || dormers.length >= 16) continue;
      const o = -0.06, y0 = top + 0.1, y1 = y0 + H, N = [q.nx, 0, q.nz];
      quad(T, [at(s - W, o, y0), at(s + W, o, y0), at(s + W, o, y1), at(s - W, o, y1)], N, pale);
      quad(T, [at(s - W + 0.16, o + 0.012, y0 + 0.22), at(s + W - 0.16, o + 0.012, y0 + 0.22), at(s + W - 0.16, o + 0.012, y1 - 0.2), at(s - W + 0.16, o + 0.012, y1 - 0.2)], N, [0.035, 0.045, 0.055]);
      quad(T, [at(s - 0.025, o + 0.02, y0 + 0.22), at(s + 0.025, o + 0.02, y0 + 0.22), at(s + 0.025, o + 0.02, y1 - 0.2), at(s - 0.025, o + 0.02, y1 - 0.2)], N, pale);
      quad(T, [at(s - W - 0.06, o + 0.08, y1), at(s + W + 0.06, o + 0.08, y1), at(s + W + 0.06, -D, y1 + 0.06), at(s - W - 0.06, -D, y1 + 0.06)], [0, 1, 0], zinc);
      quad(T, [at(s - W - 0.06, o + 0.08, y1 - 0.1), at(s + W + 0.06, o + 0.08, y1 - 0.1), at(s + W + 0.06, o + 0.08, y1), at(s - W - 0.06, o + 0.08, y1)], N, zinc);
      quad(T, [at(s - W, -D, y0), at(s - W, o, y0), at(s - W, o, y1), at(s - W, -D, y1)], [-tx, 0, -tz], zinc); quad(T, [at(s + W, o, y0), at(s + W, -D, y0), at(s + W, -D, y1), at(s + W, o, y1)], [tx, 0, tz], zinc);
      const m = at(s, o, y0); dormers.push({ x: m[0], y: y0, z: m[2], yaw: Math.atan2(q.nx, q.nz) });
    }
  }
  return { tris: [], gables: [], cap: I, capY: top + MANSARD, ridge: top + MANSARD, dormers };
}

// Brick chimneys with their pots, by one end of a ridge or both. Returns [{ x, y, z }], y the top of the stack.
export function chimneys(T, slope, b, climate = 'mixed') {
  const out = []; if (!slope || (slope.gables.length < 2 && !slope.tops) || pick(b.id, 22) >= builtIn(climate).chimneys) return out;
  const [g, h] = slope.tops || slope.gables.map((q) => q.apex), l = Math.hypot(h.x - g.x, h.z - g.z); if (l < 4) return out;
  const tx = (h.x - g.x) / l, tz = (h.z - g.z) / l, t = pick(b.id, 23), col = stackCol(b, t), y1 = g.y + 0.95, y0 = g.y - 0.9, both = l > 9 && t < 0.5;
  for (const s of both ? [0.55, l - 0.55] : [t < 0.75 ? 0.55 : l - 0.55]) {
    const cx = g.x + tx * s, cz = g.z + tz * s; block(T, cx, cz, tx, tz, 0.32, 0.5, y0, y1, col); block(T, cx, cz, tx, tz, 0.38, 0.56, y1 - 0.2, y1 - 0.08, col.map((v) => v * 0.85));
    for (const k of [-0.24, 0.24]) block(T, cx - tz * k, cz + tx * k, tx, tz, 0.1, 0.1, y1, y1 + 0.34, [0.42, 0.17, 0.09]);
    out.push({ x: cx, y: y1, z: cz });
  }
  return out;
}
const stackCol = (b, t) => (t * 7) % 1 < 0.7 ? [0.26, 0.12, 0.08] : [0.40, 0.36, 0.30];
// an upright box: half its width along (tx, tz), half its depth across; no underside
export function block(T, x, z, tx, tz, w, d, y0, y1, c) {
  const at = (s, o, y) => [x + tx * s - tz * o, y, z + tz * s + tx * o];
  quad(T, [at(w, d, y0), at(w, -d, y0), at(w, -d, y1), at(w, d, y1)], [tx, 0, tz], c); quad(T, [at(-w, -d, y0), at(-w, d, y0), at(-w, d, y1), at(-w, -d, y1)], [-tx, 0, -tz], c);
  quad(T, [at(-w, d, y0), at(w, d, y0), at(w, d, y1), at(-w, d, y1)], [-tz, 0, tx], c); quad(T, [at(w, -d, y0), at(-w, -d, y0), at(-w, -d, y1), at(w, -d, y1)], [tz, 0, -tx], c);
  quad(T, [at(-w, d, y1), at(w, d, y1), at(w, -d, y1), at(-w, -d, y1)], [0, 1, 0], c);
}

// Things that hang on windows. Every spot is a real opening of the plan: middle of a bay, on a floor.
// Returns { ac, escapes, balconies, runs, irons, toldos }: each { x, y, z, yaw }, what is as wide as its window with its width w, a sun blind with its color (canvas), a piece of a running balcony with the middle of the whole (of) too (yaw turns +z to face out of the wall), y as given below.
export function hangings(plan, look, b, { ground = 0, climate = 'mixed' } = {}) {
  const out = { ac: [], escapes: [], balconies: [], runs: [], irons: [], toldos: [], laces: [] }, homes = look.kind === 'apartments' || look.kind === 'shop' || look.kind === 'yes' || look.kind === 'house';
  if (!homes || look.style === 'tower' || look.style === 'industrial' || !plan.floors) return out;
  const y0 = ground + plan.base, F = plan.floor, seenEsc = new Set();
  const B = builtIn(climate), tall = [ROW.french, ROW.ribbon, ROW.shutters, ROW.casement, ROW.cross].includes(look.row);
  const esc = look.mat === MAT.brick && plan.floors >= 3 && plan.floors <= 8 && pick(b.id, 9) < B.escapes && !b.oriels && !b.sections;
  const banded = hasBands(plan, look, b, climate), balc = !esc && !banded && look.style === 'mid' && !b.oriels && (b.sections ? pick(b.id, 10) < 0.7 : tall && pick(b.id, 10) < B.hung);
  const irons = !esc && !banded && tall && hasIrons(b, look, B), canvas = banded ? -1 : canvasOf(b, look, B);
  const rows = plan.floors - low0(plan), paris = B.mansard > 0;                                                  // (Paris: a balcony right across the second floor and the top one)
  for (const q of plan.quads) {
    if (q.flags & FLAG.blank || q.row !== look.row || behindWorks(b, q) || (q.v0 > 0.01 && !plan.base) || (plan.base && q.flags & FLAG.ground)) continue;
    const { a, c } = q, l = Math.hypot(c.x - a.x, c.z - a.z), tx = (c.x - a.x) / l, tz = (c.z - a.z) / l, yaw = Math.atan2(q.nx, q.nz), o = opening(q.row, q.bay, F);
    // (a wall with a ground floor of its own is two pieces, one over the other: what stands out from the upper one is in the way all the same)
    const spots = []; for (let k = Math.ceil(q.u0 - 0.5 - 1e-6); k + 0.5 <= q.u1 + 1e-6; k++) { const s = (k + 0.5 - q.u0) * q.bay; if (s > o.hw && s < l - o.hw && !(b.oriels || b.sections || NONE).some((w) => (w.q === q || (w.q.a === q.a && w.q.c === q.c)) && Math.abs(w.m - s) < w.half + (b.sections ? 1.25 : 0.4))) spots.push([k, s]); }
    const at = (s, f, y) => ({ x: a.x + tx * s, y: y0 + f * F + y, z: a.z + tz * s, yaw });
    const low = plan.base ? Math.max(0, Math.round(q.v0)) : 1;                                                    // nothing over the pavement at street level
    let stair = -1;
    if (esc && spots.length >= 2 && l >= 7 && !seenEsc.size) { stair = Math.floor(spots.length / 2); seenEsc.add(q); for (let f = low; f < plan.floors; f++) out.escapes.push(at(spots[stair][1], f, F / 2 - o.hh - 0.12)); }
    const of = at(l / 2, 0, 0);      // (a wall has all of its small balconies and blinds, or none: nearest)
    if (canvas >= 0) for (const [k, s] of spots) for (let f = low; f < plan.floors; f++) if (letDown(b, k, f)) out.toldos.push({ ...at(s, f, F / 2 + o.hh + TOLDO.over), w: o.hw * 2 + TOLDO.side * 2, canvas, of });
    if (irons) { for (const [, s] of spots) for (let f = low; f < plan.floors; f++) out.irons.push({ ...at(s, f, F / 2 - o.hh - 0.08), w: Math.min(q.bay - 0.12, o.hw * 2 + IRON.side * 2), of }); } else if (balc && B.runs && rows >= 4 && l >= RUN.least) {      // along the whole front, in pieces a window wide, with one across at either end, or on into the next wall where the outline has a point in the middle of a straight front
      const E = plan.edges, j = E.findIndex((e) => e.a.x === a.x && e.a.z === a.z), on = (e) => !!e && !e.blank && e.l >= RUN.least && e.tx * tx + e.tz * tz > 0.995, m = E.length, more = [j >= 0 && on(E[(j + m - 1) % m]), j >= 0 && on(E[(j + 1) % m])], s0 = more[0] ? 0 : RUN.short, s1 = more[1] ? l : l - RUN.short, n = Math.max(1, Math.round((s1 - s0) / q.bay)), w = (s1 - s0) / n;
      for (const f of new Set([low + 1, plan.floors - 1])) if (f < plan.floors && (f === low + 1 || rows > 4)) {
        const y = F / 2 - o.hh - 0.1, of = at(l / 2, f, y); for (let i = 0; i < n; i++) out.runs.push({ ...at(s0 + w * (i + 0.5), f, y), w, of });
        for (const e of [-1, 1]) { if (more[e < 0 ? 0 : 1]) continue; const p = at(e < 0 ? s0 + RUN.deep : s1 - RUN.deep, f, y); out.runs.push({ x: p.x + (q.nx * RUN.deep) / 2, y: p.y, z: p.z + (q.nz * RUN.deep) / 2, yaw: Math.atan2(tx * e, tz * e), w: RUN.deep, of }); }
      }
    } else if (balc && spots.length >= 2) spots.forEach(([k, s], i) => { if (paris || (i + (b.id % 2)) % 2 === 0) for (let f = low; f < plan.floors; f++) if (!paris || rows < 4 || f === low + 1 || f === plan.floors - 1) out.balconies.push(at(s, f, F / 2 - o.hh - 0.1)); });
    if (B.ac === 'wall' && !banded && !irons) spots.forEach(([k, s], i) => {                                                // the outdoor half, on the wall below the window
      for (let f = low; f < plan.floors; f++) if ((!balc || (i + (b.id % 2)) % 2) && pick(b.id * 13 + k * 101 + f, 11) < 0.12) out.ac.push(at(s, f, Math.max(0.05, F / 2 - o.hh - 0.3)));
    });
    if (B.ac === 'window' && !balc && (look.row === ROW.pair || look.row === ROW.tall || look.row === ROW['house-sash'])) spots.forEach(([k, s], i) => {
      for (let f = low; f < plan.floors; f++) if (Math.abs(i - stair) > 1 && pick(b.id * 13 + k * 101 + f, 11) < 0.09) out.ac.push(at(s, f, F / 2 - o.hh + 0.21));
    });
  }
  return out;
}

// Boxes [cx, cy, cz, sx, sy, sz, colour, faces] as one coloured shape. faces: 'post' two crossed strips for a thin
// upright bar, 'top' just its upper side (a tread), 'front' just the side facing out, 'strip' that with the top and the underside; hundreds of these are drawn.
function boxes(list) {
  const T = newTrim(), ALL = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], SOME = { post: [[1, 0, 0], [0, 0, 1]], top: [[0, 1, 0]], front: [[0, 0, 1]], strip: [[0, 1, 0], [0, -1, 0], [0, 0, 1]] };
  for (const [cx, cy, cz, sx, sy, sz, c, faces] of list) for (const n of SOME[faces] || ALL) {
    const u = n[0] ? [0, 0, -n[0]] : n[1] ? [1, 0, 0] : [n[2], 0, 0], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], k = faces === 'post' ? 0 : 1;
    const p = (a, b) => [cx + ((n[0] * k + u[0] * a + v[0] * b) * sx) / 2, cy + ((n[1] * k + u[1] * a + v[1] * b) * sy) / 2, cz + ((n[2] * k + u[2] * a + v[2] * b) * sz) / 2];
    quad(T, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], n, c);
  }
  return T;
}
// one storey of a fire escape, 3.4 m wide, its landing at y = 0, standing out along +z; the stair climbs one floor
export function escapeShape(floor = 3.3) {
  const iron = [0.035, 0.035, 0.04], L = [], W = 3.4, D = 1.05;
  L.push([0, 0, D / 2 + 0.05, W, 0.05, D, iron], [0, 0.95, D + 0.03, W, 0.04, 0.04, iron], [0, 0.5, D + 0.03, W, 0.03, 0.03, iron, 'front']);
  for (const s of [-1, 1]) L.push([s * W / 2, 0.95, D / 2, 0.04, 0.04, D, iron], [s * W / 2, -0.28, D * 0.4, 0.05, 0.5, 0.05, iron, 'post']);
  for (let i = 0; i <= 8; i++) L.push([-W / 2 + (W * i) / 8, 0.48, D + 0.03, 0.03, 0.95, 0.03, iron, 'post']);
  for (let i = 1; i < 11; i++) L.push([-W / 2 + 0.35 + (i / 11) * (W - 0.9), (i / 11) * floor, D * 0.62, 0.3, 0.035, 0.6, iron, 'top']);     // treads
  return boxes(L);
}
// A balcony right across a front, as Paris has on its second floor and under the roof: this deep, ending so far from the building's edge
export const RUN = { deep: 0.75, short: 0.3, least: 2 };      // (least: no shorter wall has one)
/** A piece of it one meter wide, to be stretched: the slab, the iron rail along its edge. As seen from the street: its neighbors hide its sides */
export function runShape() {
  const slab = [0.62, 0.6, 0.55], iron = [0.05, 0.05, 0.055], D = RUN.deep, L = [[0, 0, D / 2, 1, 0.13, D, slab, 'strip'], [0, -0.11, D / 2 - 0.08, 1, 0.09, D - 0.16, slab, 'front'], [0, 1.0, D - 0.04, 1, 0.05, 0.05, iron, 'strip'], [0, 0.2, D - 0.04, 1, 0.025, 0.02, iron, 'front'], [0, 0.84, D - 0.04, 1, 0.025, 0.02, iron, 'front']];
  for (let i = 0; i < 8; i++) L.push([-0.5 + (i + 0.5) / 8, 0.53, D - 0.04, 0.014, 0.92, 0.024, iron, 'front']);
  return boxes(L);
}
/** The little iron balcony of an old Spanish block (toldos.js) one meter wide, to be stretched to its window */
export function ironShape() {
  const slab = [0.5, 0.47, 0.41], iron = [0.05, 0.05, 0.055], D = IRON.deep, H = IRON.high, L = [[0, 0, D / 2, 1, 0.09, D, slab], [0, H, D - 0.02, 1, 0.045, 0.045, iron, 'strip'], [0, 0.16, D - 0.02, 1, 0.022, 0.02, iron, 'front']];
  for (let i = 0; i < IRON.bars; i++) L.push([-0.49 + (0.98 * i) / (IRON.bars - 1), H / 2, D - 0.02, 0.016, H - 0.06, 0.02, iron, 'front']);
  for (const s of [-1, 1]) { L.push([s * 0.49, H, D / 2, 0.02, 0.04, D, iron]); for (const z of [0.12, 0.27]) L.push([s * 0.49, H / 2, z, 0.013, H - 0.06, 0.02, iron, 'post']); }
  return boxes(L);
}
/** A sun blind let down over a window, one meter wide: its canvas seen from above and from below, the strip along its edge, the two arms. y = 0 is where it leaves the wall */
export function toldoShape(canvas) {
  const T = newTrim(), c = CANVAS[canvas][0], dim = c.map((v) => v * 0.6), { deep: D, drop: H, frill: h } = TOLDO, l = Math.hypot(D, H), up = [0, D / l, H / l], z0 = 0.03, arm = [0.45, 0.45, 0.44];
  const sheet = [[-0.5, -H, D], [0.5, -H, D], [0.5, 0, z0], [-0.5, 0, z0]], edge = [[-0.5, -H - h, D], [0.5, -H - h, D], [0.5, -H, D], [-0.5, -H, D]];
  quad(T, sheet, up, c); quad(T, sheet.slice().reverse(), up.map((v) => -v), dim); quad(T, edge, [0, 0, 1], c.map((v) => v * 0.9)); quad(T, edge.slice().reverse(), [0, 0, -1], dim);
  const A = boxes([[-0.485, -H + 0.01, D / 2, 0.014, 0.025, D, arm], [0.485, -H + 0.01, D / 2, 0.014, 0.025, D, arm]]), o = T.pos.length / 3; T.pos.push(...A.pos); T.nor.push(...A.nor); T.col.push(...A.col); T.idx.push(...A.idx.map((i) => i + o));
  return T;
}
/** Those nearest to the middle, at most so many: a running balcony whole or not at all */
export function nearest(list, max) {
  if (list.length < 2) return list; const far = (a) => { const p = a.of || a; return p.x * p.x + p.z * p.z; }, all = list.slice().sort((c, d) => far(c) - far(d)); if (all.length <= max) return all;
  let n = max; const cut = all[n].of; while (cut && n && all[n - 1].of === cut) n--; return all.slice(0, n);
}
export function balconyShape() {
  const slab = [0.52, 0.5, 0.46], rail = [0.06, 0.06, 0.065], L = [[0, 0, 0.55, 2.3, 0.14, 1.1, slab], [0, 1.02, 1.05, 2.3, 0.05, 0.05, rail]];
  for (const s of [-1, 1]) L.push([s * 1.125, 1.02, 0.52, 0.05, 0.05, 1.05, rail]);
  for (let i = 0; i <= 12; i++) L.push([-1.125 + (2.25 * i) / 12, 0.54, 1.05, 0.026, 0.95, 0.026, rail, 'post']);
  for (const s of [-1, 1]) for (let i = 1; i < 5; i++) L.push([s * 1.125, 0.54, (i / 5) * 1.05, 0.026, 0.95, 0.026, rail, 'post']);
  return boxes(L);
}
export function acShape() {
  const L = [[0, 0, 0.16, 0.62, 0.42, 0.5, [0.62, 0.61, 0.57]]];
  for (let i = 0; i < 4; i++) L.push([0, -0.13 + i * 0.085, 0.415, 0.52, 0.03, 0.015, [0.12, 0.12, 0.12], 'front']);
  return boxes(L);
}

// Rooftop gear on a flat roof of any outline: a stair head on the big ones, boxed units and pipes. inside(x, z, pad): on the roof.
export function roofGear(b, plan, roof) {
  const out = []; if (b.h < 4 || plan.ring.length > 40) return out;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of plan.ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const big = plan.edges.reduce((a, e) => (e.l > a.l ? e : a)), yaw = Math.atan2(big.nx, big.nz), area = Math.abs(plan.ring.reduce((s, p, i) => { const q = plan.ring[(i + 1) % plan.ring.length]; return s + p.x * q.z - q.x * p.z; }, 0)) / 2;
  const want = Math.min(6, Math.floor(area / 70)) + 1;
  for (let k = 0, n = 0; k < 18 && n < want; k++) {
    const u = pick(b.id * 7 + k, 12), v = pick(b.id * 7 + k, 13), x = x0 + u * (x1 - x0), z = z0 + v * (z1 - z0);
    const stair = n === 0 && area > 120 && b.h > 8, w = stair ? 2.6 : 0.9 + 1.4 * pick(b.id * 7 + k, 14), d = stair ? 3.4 : 0.8 + 1.0 * pick(b.id * 7 + k, 15), h = stair ? 2.5 : 0.7 + 0.8 * pick(b.id * 7 + k, 16);
    const r = Math.hypot(w, d) / 2 + 0.6;
    if (!clearOf(plan, x, z, r) || out.some((o) => Math.hypot(o.x - x, o.z - z) < r + Math.hypot(o.w, o.d) / 2)) continue;
    out.push({ x, y: roof, z, w, h, d, yaw, kind: stair ? 'stair' : 'unit' }); n++;
  }
  return out;
}
// (x, z) is inside the ring and at least r metres from its walls
export function clearOf(plan, x, z, r) {
  let inside = false;
  for (const e of plan.edges) {
    const { a, c } = e;
    if ((a.z > z) !== (c.z > z) && x < ((c.x - a.x) * (z - a.z)) / (c.z - a.z) + a.x) inside = !inside;
    const t = Math.max(0, Math.min(e.l, (x - a.x) * e.tx + (z - a.z) * e.tz));
    if (Math.hypot(a.x + e.tx * t - x, a.z + e.tz * t - z) < r) return false;
  }
  return inside;
}

const V = (p, y) => ({ x: p.x, y, z: p.z }), len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// How steep a hipped roof is (m up for each m in), the highest one, and how far down its eaves may come: the windows are under them
export const HIP = { pitch: 0.64, most: 4.2, drop: 0.44, tip: 0.56, fly: 0.24 };
// four slopes over four corners, or three where one end stands against the house next door and has a gable (hips: is the end at d-a one, the one at b-c)
// tip: a small gable stands on each hip, that far up it (0..1), as on Japan's houses: the ridge runs on over it, FLY past it
function hipRoof([a, b, c, d], top, over, hips, pitch = 0, tip = 0) {
  const short = (len(b, c) + len(d, a)) / 2, long = (len(a, b) + len(c, d)) / 2, k = pitch || Math.min(HIP.pitch, HIP.most / (short / 2), HIP.drop / Math.max(over, 0.1)), rh = (k * short) / 2, inset = Math.min(short / 2, long / (hips[0] && hips[1] ? 2 : 1.25)), R = top + rh + 0.04;
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }), O = offsetRing([a, b, c, d], over), [A, B, C, D] = O.map((p) => V(p, top - k * over)), wA = mid(d, a), wB = mid(b, c), l = len(wA, wB) || 1, ux = (wB.x - wA.x) / l, uz = (wB.z - wA.z) / l;
  const rA = V(hips[0] ? { x: wA.x + ux * inset, z: wA.z + uz * inset } : mid(O[3], O[0]), R), rB = V(hips[1] ? { x: wB.x - ux * inset, z: wB.z - uz * inset } : mid(O[1], O[2]), R), one = Math.hypot(rB.x - rA.x, rB.z - rA.z) < 0.02;
  if (tip) {
    const up = (p, r) => ({ x: p.x + (r.x - p.x) * tip, y: p.y + (r.y - p.y) * tip, z: p.z + (r.z - p.z) * tip }), HA = up(A, rA), HB = up(B, rB), HC = up(C, rB), HD = up(D, rA), fly = [hips[0] ? HIP.fly : 0, hips[1] ? HIP.fly : 0], out = (p, e) => ({ x: p.x + ux * (e ? fly[1] : -fly[0]), y: p.y, z: p.z + uz * (e ? fly[1] : -fly[0]) });
    const pA = V(mid(HD, HA), R), pB = V(mid(HB, HC), R), qA = out(pA, 0), qB = out(pB, 1), slopes = [{ A, B, rA: HA, rB: HB, low: true }, { A: C, B: D, rA: HC, rB: HD, low: true }, { A: out(HA, 0), B: out(HB, 1), rA: qA, rB: qB, up: true }, { A: out(HC, 1), B: out(HD, 0), rA: qB, rB: qA, up: true }], gables = [], edges = [];
    if (hips[1]) { slopes.push({ A: B, B: C, rA: HB, rB: HC, low: true }); edges.push([B, HB], [C, HC]); gables.push({ a: HB, c: HC, y0: HB.y, apex: pB }); } else gables.push({ a: b, c, y0: top, apex: V(wB, top + rh) });
    if (hips[0]) { slopes.push({ A: D, B: A, rA: HD, rB: HA, low: true }); edges.push([D, HD], [A, HA]); gables.push({ a: HD, c: HA, y0: HA.y, apex: pA }); } else gables.push({ a: d, c: a, y0: top, apex: V(wA, top + rh) });
    return { tris: slopes.flatMap((q) => [[q.A, q.B, q.rB], [q.A, q.rB, q.rA]]), gables, slopes, edges, pitch: k, y0: top, tops: [V(qA, top + rh), V(qB, top + rh)], ridge: top + rh, tip: true };
  }
  const slopes = [{ A, B, rA, rB }, { A: C, B: D, rA: rB, rB: rA }], gables = [], edges = [], tris = [];
  if (hips[1]) { slopes.push({ A: B, B: C, rA: rB, rB }); edges.push([B, rB], [C, rB]); } else gables.push({ a: b, c, y0: top, apex: V(wB, top + rh) });
  if (hips[0]) { slopes.push({ A: D, B: A, rA, rB: rA }); edges.push([D, rA], [A, rA]); } else gables.push({ a: d, c: a, y0: top, apex: V(wA, top + rh) });
  for (const q of slopes) { tris.push([q.A, q.B, q.rB]); if (q.rA !== q.rB && !one) tris.push([q.A, q.rB, q.rA]); }
  return { tris, gables, slopes, edges, pitch: k, y0: top, tops: [V(rA, top + rh), V(rB, top + rh)], ridge: top + rh };
}
// two slopes over four corners, the ridge along the first wall and the third, a gable on the other two
function gableRoof([a, b, c, d], top, over) {
  const short = (len(b, c) + len(d, a)) / 2, rh = Math.min(3.4, Math.max(1.2, short * 0.36)), drop = (rh / (short / 2)) * over;      // the slope carries on past the wall
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }), gA = V(mid(d, a), top + rh), gB = V(mid(b, c), top + rh);
  const [A, B, C, D] = offsetRing([a, b, c, d], over).map((p) => V(p, top - drop)), rA = V(mid(D, A), top + rh + 0.04), rB = V(mid(B, C), top + rh + 0.04);
  return { tris: [[A, B, rB], [A, rB, rA], [C, D, rA], [C, rA, rB]], gables: [{ a: b, c, y0: top, apex: gB }, { a: d, c: a, y0: top, apex: gA }], ridge: top + rh };
}
// An L of six corners as a main house and a wing: { main, wing, party }, the wing's last side the one they share.
// Of the two ways to cut it, the one whose main part has the neighbors, else the bigger one. null: not that kind of outline.
export function splitL(ring, party = null) {
  const n = 6, turn = (i) => { const p = ring[(i + n - 1) % n], q = ring[i], r = ring[(i + 1) % n]; return (q.x - p.x) * (r.z - q.z) - (q.z - p.z) * (r.x - q.x); };
  const inward = ring.map((_, i) => i).filter((i) => turn(i) > 0); if (inward.length !== 1) return null;
  const at = (k) => ring[(inward[0] + k) % n], by = (k) => !!(party && party[(inward[0] + k) % n]), P = [0, 1, 2, 3, 4, 5].map(at);
  for (let k = 0; k < n; k++) { const p = P[k], q = P[(k + 1) % n], r = P[(k + 2) % n], l = len(p, q) * len(q, r); if (!l || Math.abs((q.x - p.x) * (r.x - q.x) + (q.z - p.z) * (r.z - q.z)) > 0.2 * l) return null; }      // (square corners only)
  const meet = (p, q, r, s) => { const ux = q.x - p.x, uz = q.z - p.z, vx = s.x - r.x, vz = s.z - r.z, k = ux * vz - uz * vx, t = ((r.x - p.x) * vz - (r.z - p.z) * vx) / k; return { x: p.x + ux * t, z: p.z + uz * t }; };
  const X = meet(P[5], P[0], P[2], P[3]), Y = meet(P[1], P[0], P[3], P[4]), area = (q) => len(q[0], q[1]) * len(q[1], q[2]);
  const cuts = [{ main: [X, P[3], P[4], P[5]], wing: [P[0], P[1], P[2], X], party: [by(2), by(3), by(4), false], end: by(1) }, { main: [P[1], P[2], P[3], Y], wing: [Y, P[4], P[5], P[0]], party: [by(1), by(2), by(3), false], end: by(4) }];
  const both = (c) => ((c.party[0] && c.party[2]) || c.party[1] ? 1e6 : 0) + area(c.main);
  const best = both(cuts[0]) >= both(cuts[1]) ? cuts[0] : cuts[1];
  return len(best.wing[1], best.wing[2]) < 1.5 || len(best.wing[0], best.wing[1]) < 0.8 ? null : best;
}

// A pitched roof over the ring: a ridge along the long side with gable ends and an overhang on four-cornered
// houses, two of those on an L, slopes up to a smaller flat top on other outlines that have the room, null where neither fits.
// party: which walls stand against a neighbor; in a terrace the ridge runs on from house to house.
// hip: slopes down at the ends too, wherever nobody has built against them.
// { tris: [[p, p, p]], gables: [{ a, c, y0, apex }], ridge } (p: { x, y, z }); of a hipped one also its slopes (housetrim.js slopesOf), the
// edges between them [[low, high]] and the two ends of the ridge (tops).
export function pitchedRoof(ring, top, over = 0.32, party = null, hip = false, pitch = 0) {
  const n = ring.length;
  if (n === 4) {
    const ends = party && (party[1] || party[3]) !== (party[0] || party[2]) ? !!(party[1] || party[3]) : len(ring[0], ring[1]) + len(ring[2], ring[3]) >= len(ring[1], ring[2]) + len(ring[3], ring[0]);
    const R = ends ? ring : [ring[1], ring[2], ring[3], ring[0]]; if (!hip) return gableRoof(R, top, over);
    const free = [3, 1].map((i) => !(party && party[ends ? i : (i + 1) % 4])); return free[0] || free[1] ? hipRoof(R, top, over, free, pitch, hip === 'gablet' ? HIP.tip : 0) : gableRoof(R, top, over);
  }
  const L = n === 6 && splitL(ring, party); if (L) {
    // the wing's ridge carries on into the main roof, which hides its inner end
    const R = pitchedRoof(L.main, top, over, L.party, hip), [a, b, c, d] = L.wing, l = len(a, b) || 1, deep = Math.min(len(L.main[0], L.main[1]), len(L.main[1], L.main[2])) / 2, ex = ((a.x - b.x) / l) * deep, ez = ((a.z - b.z) / l) * deep;
    const Q = [{ x: a.x + ex, z: a.z + ez }, b, c, { x: d.x + ex, z: d.z + ez }], W = R.slopes ? hipRoof(Q, top, over, [false, !L.end], R.pitch, R.tip && !L.end ? HIP.tip : 0) : gableRoof(Q, top, over);
    if (R.slopes && W.ridge <= R.ridge + 1e-6) return { ...R, tris: [...R.tris, ...W.tris], slopes: [...R.slopes, ...W.slopes], edges: [...R.edges, ...W.edges], gables: [...R.gables, ...W.gables.filter((g) => g.a === b)] };
    if (W.ridge <= R.ridge + 1e-6) return { tris: [...R.tris, ...W.tris], gables: [...R.gables, W.gables[0]], ridge: R.ridge };
  }
  let near = Infinity; for (let i = 0; i < n; i++) near = Math.min(near, len(ring[i], ring[(i + 1) % n]));
  if (n < 3 || n > 16) return null;
  for (const d of [2.4, 1.5]) {
    const I = offsetRing(ring, -d);
    const ok = ring.every((p, i) => { const j = (i + 1) % n, q = ring[j]; return (I[j].x - I[i].x) * (q.x - p.x) + (I[j].z - I[i].z) * (q.z - p.z) > 0.08 * len(p, q) ** 2; }) && ring.every((_, i) => ring.every((p, k) => { const q = ring[(k + 1) % n], l = len(p, q) || 1, t = Math.max(0, Math.min(1, ((I[i].x - p.x) * (q.x - p.x) + (I[i].z - p.z) * (q.z - p.z)) / (l * l))); return Math.hypot(p.x + (q.x - p.x) * t - I[i].x, p.z + (q.z - p.z) * t - I[i].z) > d * 0.93; }));
    if (!ok) continue;
    const O = offsetRing(ring, over), rh = d * 0.62, tris = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = V(O[i], top - over * 0.62), b = V(O[j], top - over * 0.62), c = V(I[j], top + rh), e = V(I[i], top + rh); tris.push([a, b, c], [a, c, e]); }
    return { tris, gables: [], cap: I, capY: top + rh, ridge: top + rh };
  }
  return null;
}
