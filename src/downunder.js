// Australia and New Zealand: the veranda upstairs on a terrace house, white or dark iron cast like lace under a roof of striped sheets, and the flat
// awning that runs over the sidewalk along a row of shops, hung from the wall on rods. Pure: where each goes (`terraceOf`, `shelfAlong`) and how
// it is made; the lace comes in lengths of about a meter, one shape for all of them (render.js buildHung). tests/downunder.accuracy.test.js.
import { behindWorks, block, newTrim, quad } from './trim.js';
import { FLAG, pick, shopFloor } from './facade.js';
import { builtIn } from './region.js';

export const LACE = { deep: 1.15, floor: 2.9, wide: [3.4, 11], rail: 0.98, beam: 2.4, wall: 2.72, over: 0.12, slab: 0.14, fringe: 0.26, wing: 0.11, posts: 2.6, end: 0.06, dark: 0.3 };      // m; floor: storeys at least this high; beam: the front edge of its roof, wall: the back edge; posts: at most this far apart; dark: share in green-black
const WHITE = [0.74, 0.72, 0.66], DARK = [0.035, 0.05, 0.045], CREAM = [0.62, 0.57, 0.45], PALE = [0.4, 0.38, 0.33], IRON = [[0.2, 0.26, 0.24], [0.3, 0.3, 0.29]];

/** Where the veranda upstairs goes: null, or { q: the wall, l, tx, tz, w, y: its floor over the foot of the house }. The front of a house of two storeys or more, all of its width */
export function terraceOf(plan, look, b, climate = 'mixed') {
  const [least, most] = LACE.wide; if (look.style !== 'house' || look.kind === 'garage' || look.shopfront || plan.floors < 2 || plan.floors > 3 || plan.floor < LACE.floor || b.works || b.part || pick(b.id, 280) >= (builtIn(climate).lace || 0)) return null;
  let best = null; for (const q of plan.quads) {
    if (q.flags & (FLAG.blank | FLAG.back)) continue; const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), e = plan.edges.find((e) => e.a.x === q.a.x && e.a.z === q.a.z);
    if (e && e.street && !e.blank && l >= least && l <= most && (!best || l > best.l)) best = { q, l, e };
  } if (!best) return null;
  const { q, l } = best; return { q, l, tx: (q.c.x - q.a.x) / l, tz: (q.c.z - q.a.z) / l, w: l - 2 * LACE.end, y: plan.floor };
}
/** Puts up what every house has its own size of (into the trim T): floor and roof, the walls at both ends, or posts and a rail there; the posts between. Returns the lengths of lace: [{ x, y, z, yaw, w, dark, of }].
 *  shut(k): a neighbor stands against that end (k: 0 or 1). ground: the height of the foot of the house */
export function terrace(T, at, look, b, { ground = 0, shut = () => false } = {}) {
  const { q, l, tx, tz, w, y } = at, { nx, nz } = q, Y = ground + y, D = LACE.deep, dark = pick(b.id, 281) < LACE.dark, iron = dark ? DARK : WHITE, n = Math.max(1, Math.round(w)), W = w / n, yaw = Math.atan2(nx, nz), out = [], own = [look.col.r, look.col.g, look.col.b];
  const P = (s, o) => [q.a.x + tx * s + nx * o, q.a.z + tz * s + nz * o], part = (s, o, a, d, y0, y1, c) => { const [x, z] = P(s, o); block(T, x, z, tx, tz, a, d, Y + y0, Y + y1, c); };
  const [ox, oz] = P(l / 2, 0), of = { x: ox, z: oz }; for (let i = 0; i < n; i++) { const [x, z] = P(LACE.end + (i + 0.5) * W, 0); out.push({ x, y: Y, z, yaw, w: W, dark, of }); }
  for (const k of [0, 1]) {
    const s = k ? l - LACE.end : LACE.end, e = k ? -1 : 1;
    if (shut(k)) { part(s, D / 2, LACE.wing, D / 2 + 0.03, -0.38, LACE.wall + 0.12, own); part(s, D / 2, LACE.wing + 0.04, D / 2 + 0.07, LACE.wall + 0.12, LACE.wall + 0.2, CREAM); part(s, D * 0.3, LACE.wing, D * 0.3, -0.62, -0.38, own); continue; }      // (the wall between two of a row goes on out past the front)
    part(s + e * 0.03, D - 0.05, 0.035, 0.035, 0, LACE.beam, iron); part(s + e * 0.02, D / 2, 0.015, D / 2 - 0.05, LACE.rail - 0.045, LACE.rail, iron); part(s + e * 0.02, D / 2, 0.012, D / 2 - 0.05, 0.08, 0.11, iron); for (let j = 1; j < 6; j++) part(s + e * 0.02, (D * j) / 6, 0.009, 0.009, 0.11, LACE.rail - 0.045, iron);
  }
  // the floor, seen from above, below and in front; the roof: sheets in two colors, straight down from the wall, then bent like a bull's nose
  const A = (s, o, v) => [q.a.x + tx * s + nx * o, Y + v, q.a.z + tz * s + nz * o], turn = (a, b, c) => [nx * c + tx * a, b, nz * c + tz * a], s0 = LACE.end, s1 = l - LACE.end, sheet = (a, b, za, ya, zb, yb, n, c, under) => quad(T, under ? [A(a, za, ya), A(b, za, ya), A(b, zb, yb), A(a, zb, yb)] : [A(a, zb, yb), A(b, zb, yb), A(b, za, ya), A(a, za, ya)], turn(0, n[0], n[1]), c);
  sheet(s0, s1, 0, 0, D, 0, [1, 0], PALE); sheet(s0, s1, 0, -LACE.slab, D, -LACE.slab, [-1, 0], PALE.map((v) => v * 0.6), true); quad(T, [A(s0, D, -LACE.slab), A(s1, D, -LACE.slab), A(s1, D, 0), A(s0, D, 0)], [nx, 0, nz], iron);
  const E = D + LACE.over, R = [[0.02, LACE.wall], [E * 0.62, LACE.wall - 0.1], [E * 0.88, LACE.wall - 0.19], [E, LACE.beam - 0.02]], stripes = dark ? 1 : 2 * n;
  for (let j = 1; j < R.length; j++) {
    const [za, ya] = R[j - 1], [zb, yb] = R[j], h = Math.hypot(zb - za, yb - ya), up = [(zb - za) / h, (ya - yb) / h];
    for (let i = 0; i < stripes; i++) sheet(s0 + (w * i) / stripes, s0 + (w * (i + 1)) / stripes, za, ya, zb, yb, up, i % 2 ? CREAM : IRON[+dark]); sheet(s0, s1, za, ya - 0.02, zb, yb - 0.02, up.map((v) => -v), [0.34, 0.32, 0.28], true);
  }
  const m = Math.ceil(w / LACE.posts); for (let j = 1; j < m; j++) part(LACE.end + (w * j) / m, D - 0.05, 0.035, 0.035, 0, LACE.beam, iron);
  return out;
}
/** One length of it, a meter wide, to be stretched a little (lite: with half of the ironwork, for Low): the railing and the fringes under the beam and the floor. y = 0 is its floor */
export function laceShape(dark = false, lite = false) {
  const T = newTrim(), iron = dark ? DARK : WHITE, D = LACE.deep, F = [0, 0, 1], z = D - 0.03, bar = (x0, y0, x1, y1, t, o = 0) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, u = (-(y1 - y0) / l) * t, v = ((x1 - x0) / l) * t; quad(T, [[x0 - u, y0 - v, z + o], [x1 - u, y1 - v, z + o], [x1 + u, y1 + v, z + o], [x0 + u, y0 + v, z + o]], F, iron); };
  const flat = (y0, y1, z0, c, n = 0) => quad(T, [[-0.5, y0, z0], [0.5, y0, z0], [0.5, y1, z0], [-0.5, y1, z0]], F, c.map((v) => v * (1 - n)));
  // the railing: a rail above and below, and between them bars with a diamond in each gap
  flat(LACE.rail - 0.05, LACE.rail, D - 0.01, iron); quad(T, [[-0.5, LACE.rail, D - 0.01], [0.5, LACE.rail, D - 0.01], [0.5, LACE.rail, D - 0.07], [-0.5, LACE.rail, D - 0.07]], [0, 1, 0], iron); flat(0.07, 0.11, D - 0.02, iron);
  const N = 4, c = 1 / N, y0 = 0.11, y1 = LACE.rail - 0.05, ym = (y0 + y1) / 2; for (let i = 0; i < N; i++) {
    const x = -0.5 + (i + 0.5) * c, a = c * 0.42; bar(x - c / 2, y0, x - c / 2, y1, 0.009); if (lite) { bar(x - c / 2, y0, x + c / 2, y1, 0.009); bar(x - c / 2, y1, x + c / 2, y0, 0.009); } else { bar(x, y0, x - a, ym, 0.008); bar(x - a, ym, x, y1, 0.008); bar(x, y1, x + a, ym, 0.008); bar(x + a, ym, x, y0, 0.008); }
    // a fringe under the beam and one under the floor: points hanging down
    for (const [top, h] of [[LACE.beam - 0.06, LACE.fringe], [-LACE.slab, LACE.fringe * 0.8]]) { bar(x - c / 2, top - h * 0.5, x, top - h, 0.011); bar(x, top - h, x + c / 2, top - h * 0.5, 0.011); bar(x, top, x, top - h, 0.009); if (!lite && top > 0) bar(x - c / 2, top, x - c / 2, top - h * 0.55, 0.011); }
  }
  flat(LACE.beam - 0.08, LACE.beam, D - 0.02, iron);
  return T;
}

export const SHELF = { low: 2.68, thick: 0.22, most: 2.5, least: 1.1, curb: 0.7, rods: 3.4, up: 1.15 };      // m: its underside over the sidewalk; how far out at most and at least; it ends this far before the curb; its rods that far apart, and how high up the wall they hold
const PAINT = [[0.5, 0.48, 0.42], [0.1, 0.14, 0.12], [0.3, 0.05, 0.04], [0.06, 0.1, 0.19], [0.55, 0.42, 0.14], [0.2, 0.2, 0.2], [0.6, 0.59, 0.55]];
/** How far out the awning over this shop front reaches: 0 where there is no room. toCurb: m from the wall to the curb */
export const shelfOut = (toCurb) => { const d = Math.min(SHELF.most, toCurb - SHELF.curb); return d >= SHELF.least ? d : 0; };
/** Over one row of shop windows u (plan.units), out m deep, its underside at height y. Returns its corners [{ x, z }] */
export function shelfOver(T, u, y, out, id, { l = u.bays * u.bay, wall = Infinity } = {}) {
  const { e } = u, P = (s, o, v) => [e.a.x + e.tx * s + e.nx * o, v, e.a.z + e.tz * s + e.nz * o], s0 = 0.04, s1 = l - 0.04, y1 = y + SHELF.thick, c = PAINT[Math.floor(pick(id, 283) * PAINT.length)], N = [e.nx, 0, e.nz], top = [0.3, 0.31, 0.31], under = [0.5, 0.49, 0.46];
  quad(T, [P(s0, 0, y), P(s1, 0, y), P(s1, out, y), P(s0, out, y)], [0, -1, 0], under); quad(T, [P(s0, out, y1 - 0.05), P(s1, out, y1 - 0.05), P(s1, 0, y1 + 0.05), P(s0, 0, y1 + 0.05)], [0, 1, 0], top);
  quad(T, [P(s0, out, y), P(s1, out, y), P(s1, out, y1), P(s0, out, y1)], N, c); for (const [y0, h] of [[y, 0.03], [y1 - 0.03, 0.03]]) quad(T, [P(s0, out + 0.012, y0), P(s1, out + 0.012, y0), P(s1, out + 0.012, y0 + h), P(s0, out + 0.012, y0 + h)], N, c.map((v) => v * 0.55 + 0.02));
  for (const [s, k] of [[s0, -1], [s1, 1]]) quad(T, k < 0 ? [P(s, 0, y), P(s, out, y), P(s, out, y1), P(s, 0, y1 + 0.05)] : [P(s, out, y), P(s, 0, y), P(s, 0, y1 + 0.05), P(s, out, y1)], [e.tx * k, 0, e.tz * k], c.map((v) => v * 0.85));
  // rods from near its edge back up to the wall
  const up = Math.min(SHELF.up, wall - y1 - 0.2); if (up > 0.4) { const n = Math.max(2, Math.ceil((s1 - s0) / SHELF.rods) + 1); for (let i = 0; i < n; i++) { const s = s0 + 0.3 + ((s1 - s0 - 0.6) * i) / (n - 1), a = out - 0.25, r = 0.014, rod = [0.12, 0.12, 0.12]; for (const k of [-1, 1]) quad(T, k < 0 ? [P(s - r, 0.02, y1 + up), P(s - r, a, y1), P(s - r, a, y1 + 2 * r), P(s - r, 0.02, y1 + up + 2 * r)] : [P(s + r, a, y1), P(s + r, 0.02, y1 + up), P(s + r, 0.02, y1 + up + 2 * r), P(s + r, a, y1 + 2 * r)], [e.tx * k, 0, e.tz * k], rod); quad(T, [P(s - r, a, y1 + 2 * r), P(s + r, a, y1 + 2 * r), P(s + r, 0.02, y1 + up + 2 * r), P(s - r, 0.02, y1 + up + 2 * r)], N, rod); } }
  return [[s0, 0], [s1, 0], [s1, out], [s0, out]].map(([s, o]) => { const p = P(s, o, 0); return { x: p[0], z: p[2] }; });
}
/** The awnings along the shops of building b: over every front that has room, a step in them where the sidewalk climbs. street: streetSide's; roof: the height of its top. Returns their outlines, each { pts, y: its underside } */
export function shelves(T, plan, b, street, { climate = 'mixed', roof = Infinity } = {}) {
  const out = []; if (!street || !plan.units.length || pick(b.id, 282) >= (builtIn(climate).shelf || 0)) return out;
  for (const u of plan.units) {
    const { e, bay, bays } = u; if (behindWorks(b, e) || u.at !== 0 || bays * bay > e.l + 0.05) continue;      // (straight fronts only)
    const deep = shelfOut(street.deep({ x: (e.a.x + e.tx * e.l / 2), z: e.a.z + e.tz * e.l / 2 }, e)); if (!deep || !Number.isFinite(deep)) continue;
    for (let i = 0; i < bays;) {
      const y = shopFloor(u, i); if (y === null || y === undefined) { i++; continue; } let j = i + 1, top = y; for (; j < bays; j++) { const v = shopFloor(u, j); if (v === null || v === undefined || Math.abs(v - y) > 0.22) break; top = Math.max(top, v); }
      const low = top + SHELF.low; if (low + SHELF.thick + 0.25 < roof) out.push({ pts: shelfOver(T, { e: { ...e, a: { x: e.a.x + e.tx * i * bay, z: e.a.z + e.tz * i * bay } }, bay, bays: j - i }, low, deep, b.id, { wall: roof }), y: low, u, from: i, to: j }); i = j;
    }
  }
  return out;
}
