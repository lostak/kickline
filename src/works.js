// Work on the buildings: scaffolding up the front of one here and there, some of it behind netting, with the covered
// sidewalk that goes with it in some parts of the world (a deck on posts over the whole walk, a painted board round it),
// and a tower crane on the skyline over a building that is still going up. Picked from what the map says, the same on
// every phone. Plain numbers, so tests/works.accuracy.test.js can check that all of it stands clear and is as solid as
// it looks. chooseWorks puts `works` on a building; worksSolids: what you can run into; drawWorks: into the trim.
import { buildingLook, neighbours, wallRing, pick } from './facade.js';
import { streetNear, CLEAR } from './dressing.js';
import { LANE } from './people.js';
import { quad } from './trim.js';
import { builtIn } from './region.js';
import { polyFeature } from './world.js';

export const WORKS = {
  high: [8, 60],          // m: how tall a building has works on it
  net: 27,                // m: scaffolding goes up this far; a taller one has the covered walk alone
  long: [7.5, 30],        // m of wall
  walk: [2.02, 5.4],       // m from the wall to the curb that a deck can cover
  curb: 0.34,             // m from the curb to the posts (nobody walks nearer to it than CLEAR beside LANE)
  deck: 3.3, thick: 0.2, board: 1.0,       // m: the deck's underside over the sidewalk, how thick, the board round it
  bay: 2.5, post: 0.06,   // m from post to post, and half a post's width
  lift: 2, deep: 1.15, off: 0.22,          // scaffolding: m from floor to floor, how deep, how far off the wall
  apart: 70,              // m at least from one to the next
};
const BOARD = [[0.018, 0.115, 0.062], [0.02, 0.09, 0.2], [0.36, 0.25, 0.14], [0.5, 0.5, 0.47]], PIPE = [0.33, 0.34, 0.35], DARK = [0.07, 0.072, 0.078], PLANK = [0.34, 0.25, 0.155], LAMP = [0.95, 0.9, 0.78];
const NET = [[0.035, 0.15, 0.085], [0.045, 0.05, 0.055], [0.42, 0.42, 0.4], [0.05, 0.14, 0.3]];

/**
 * Which buildings have works on: sets b.works = { a: [x, z] (where its stretch of wall starts), tx, tz, nx, nz, l, out (from
 * the wall to the posts at the curb), y (the sidewalk's level), top, shed, scaffold, net, tone } and returns them.
 * keep: what stands about ({ x, z, r }); cuts: driveways (streets.js); ok(x, z): not in the park; ground(x, z): the sidewalk.
 */
export function chooseWorks(buildings, { roads = [], cuts = null, keep = [], climate = 'mixed', ok = () => true, ground = () => 0, reach = 200, max = 6 } = {}) {
  const mine = buildings.filter((b) => !b.far), against = neighbours(mine), near = streetNear(roads, 7), R = builtIn(climate), found = [], out = [], W = WORKS;
  for (const b of buildings) delete b.works;
  for (const b of mine) {
    if (b.mural || b.h < W.high[0] || b.h > W.high[1] || (b.h0 || 0) > 0 || pick(b.id, 71) > 0.3) continue;
    const ring = wallRing(b.pts), n = ring.length; if (n < 4 || n > 24) continue;
    const look = buildingLook(b, climate); if (look.pitched || look.mansard || look.kind === 'house' || look.kind === 'garage') continue;
    const blank = against(b); let best = null;
    for (let i = 0; i < n; i++) {
      const a = ring[i], c = ring[(i + 1) % n], l = Math.hypot(c.x - a.x, c.z - a.z); if (l < W.long[0]) continue;
      const e = { i, l, tx: (c.x - a.x) / l, tz: (c.z - a.z) / l }; e.nx = -e.tz; e.nz = e.tx; const mid = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 };
      if (Math.hypot(mid.x, mid.z) > reach || blank(mid, e)) continue;
      const r = stretch(e, a, { near, cuts, keep, ok, ground }); if (r && (!best || r.l > best.l)) best = { ...r, i };
    }
    if (best) found.push({ b, w: best, v: pick(b.id, 72) });
  }
  for (const { b, w } of found.sort((p, q) => p.v - q.v)) {
    if (out.length >= max) break;
    const mx = w.a[0] + (w.tx * w.l) / 2, mz = w.a[1] + (w.tz * w.l) / 2; if (out.some((o) => Math.hypot(o.a[0] + (o.tx * o.l) / 2 - mx, o.a[1] + (o.tz * o.l) / 2 - mz) < W.apart)) continue;
    // (with no deck people walk past it: it needs a wider sidewalk)
    const shed = pick(b.id, 73) < R.shed || b.h > W.net || w.out + W.curb < W.off + W.deep + LANE + CLEAR, scaffold = b.h <= W.net && (!shed || pick(b.id, 74) < 0.72);
    b.works = { ...w, h: b.h, shed, scaffold, net: scaffold && pick(b.id, 75) < 0.45, tone: pick(b.id, 76), k: pick(b.id, 77) }; out.push(b.works);
  }
  return out;
}

// The longest stretch of a wall that has a sidewalk of the right width along it, about level, and nothing in the way
function stretch(e, a, { near, cuts, keep, ok, ground }) {
  const W = WORKS, STEP = 0.5, n = Math.floor((e.l - 0.6) / STEP), at = (s, d) => [a.x + e.tx * s + e.nx * d, a.z + e.tz * s + e.nz * d];
  const about = keep.filter((k) => { const x = k.x - a.x, z = k.z - a.z, s = x * e.tx + z * e.tz, d = x * e.nx + z * e.nz; return s > -2 && s < e.l + 2 && d > -1 && d < W.walk[1] + 1.5; }).map((k) => ({ s: (k.x - a.x) * e.tx + (k.z - a.z) * e.tz, d: (k.x - a.x) * e.nx + (k.z - a.z) * e.nz, r: k.r }));
  let best = null, run = null;
  const end = () => { if (run && run.s1 - run.s0 >= W.long[0] && (!best || run.s1 - run.s0 > best.s1 - best.s0)) best = run; run = null; };
  for (let j = 0; j <= n; j++) {
    const s = 0.3 + j * STEP, [x, z] = at(s, 0), q = near(x, z), gap = q ? q.d - q.r.hw : -1;
    // (along the wall, straight ahead of it, not in somebody's driveway)
    let good = !!q && Math.abs(q.dx * e.tx + q.dz * e.tz) > 0.995 && (q.x - x) * e.nx + (q.z - z) * e.nz > 0 && gap >= W.walk[0] && gap <= W.walk[1] && ok(...at(s, 0.4)) && ok(...at(s, gap - W.curb))
      && !(cuts && cuts[q.ri] && cuts[q.ri].some(([c0, c1, sd]) => sd === q.side && c0 < q.s + 0.6 && c1 > q.s - 0.6)) && !about.some((k) => Math.abs(k.s - s) < k.r + 0.55 && k.d < gap + 0.3);
    const y = good ? ground(...at(s, gap / 2)) : 0;
    if (good && run) { const lo = Math.min(run.lo, y), hi = Math.max(run.hi, y); if (Math.max(run.g1, gap) - Math.min(run.g0, gap) > 0.22 || hi - lo > 0.45 || s - run.s0 > W.long[1]) end(); }
    if (!good) { end(); continue; }
    if (!run) run = { s0: s, s1: s, g0: gap, g1: gap, lo: y, hi: y };
    else { run.s1 = s; run.g0 = Math.min(run.g0, gap); run.g1 = Math.max(run.g1, gap); run.lo = Math.min(run.lo, y); run.hi = Math.max(run.hi, y); }
  }
  end(); if (!best) return null;
  return { a: at(best.s0, 0), tx: e.tx, tz: e.tz, nx: e.nx, nz: e.nz, l: best.s1 - best.s0, out: best.g0 - W.curb, lo: best.lo, y: best.hi };
}

export const worksAt = (w, s, d) => [w.a[0] + w.tx * s + w.nx * d, w.a[1] + w.tz * s + w.nz * d];
// How deep it stands out from the wall: the whole walk under a deck, else only the scaffolding itself
export const worksDeep = (w) => (w.shed ? w.out : WORKS.off + WORKS.deep);
// Where its posts are: [[s, d]] along the wall and out from it
export function worksPosts(w) {
  const n = Math.max(2, Math.round(w.l / WORKS.bay)), out = []; for (let i = 0; i <= n; i++) for (const d of [WORKS.off, worksDeep(w)]) out.push([0.1 + ((w.l - 0.2) * i) / n, d]);
  return out;
}

// What you can run into: the posts
export function worksSolids(list, h = WORKS.deck) {
  return list.flatMap((w) => worksPosts(w).map(([s, d]) => { const p = WORKS.post + 0.02, c = (i, k) => { const [x, z] = worksAt(w, s + i * p, d + k * p); return { x, z }; }; return Object.assign(polyFeature([c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)], h, 'pole'), { thing: 'works' }); }));
}
// The underside of the decks, for the camera and the top of your head (as bridges.js has it for a bridge)
export function worksCeiling(list, under = null) {
  const sheds = list.filter((w) => w.shed); if (!sheds.length) return under;
  return (x, z, eye) => { let y = under ? under(x, z, eye) : Infinity; for (const w of sheds) { const ex = x - w.a[0], ez = z - w.a[1], s = ex * w.tx + ez * w.tz; if (s < 0 || s > w.l) continue; const d = ex * w.nx + ez * w.nz; if (d > 0 && d < w.out + 0.1) y = Math.min(y, w.y + WORKS.deck); } return y; };
}

const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
// Draws one: the deck with its board and lamps, the scaffolding above it, the netting. top: the wall's top edge, m
export function drawWorks(T, w, top) {
  const W = WORKS, at = (s, d, y) => { const [x, z] = worksAt(w, s, d); return [x, y, z]; }, N = [w.nx, 0, w.nz], B = [-w.nx, 0, -w.nz], R = [w.tx, 0, w.tz], L = [-w.tx, 0, -w.tz], UP = [0, 1, 0], DOWN = [0, -1, 0];
  // a box along the wall (s0..s1, d0..d1, y0..y1); faces: which of f(ront) b(ack) l(eft) r(ight) t(op) u(nder)
  const box = (s0, s1, d0, d1, y0, y1, c, faces = 'fblrtu', under = c) => {
    if (faces.includes('f')) quad(T, [at(s0, d1, y0), at(s1, d1, y0), at(s1, d1, y1), at(s0, d1, y1)], N, c);
    if (faces.includes('b')) quad(T, [at(s1, d0, y0), at(s0, d0, y0), at(s0, d0, y1), at(s1, d0, y1)], B, c);
    if (faces.includes('r')) quad(T, [at(s1, d1, y0), at(s1, d0, y0), at(s1, d0, y1), at(s1, d1, y1)], R, c);
    if (faces.includes('l')) quad(T, [at(s0, d0, y0), at(s0, d1, y0), at(s0, d1, y1), at(s0, d0, y1)], L, c);
    if (faces.includes('t')) quad(T, [at(s0, d1, y1), at(s1, d1, y1), at(s1, d0, y1), at(s0, d0, y1)], UP, c);
    if (faces.includes('u')) quad(T, [at(s0, d0, y0), at(s1, d0, y0), at(s1, d1, y0), at(s0, d1, y0)], DOWN, under);
  };
  // a thin pole from one place to another, seen from the street: a strip facing it and one facing along
  const rod = (s0, d0, y0, s1, d1, y1, r, c) => {
    const len = Math.hypot(s1 - s0, y1 - y0) || 1, us = (-(y1 - y0) / len) * r, uy = ((s1 - s0) / len) * r;
    quad(T, [at(s0 - us, d0, y0 - uy), at(s1 - us, d1, y1 - uy), at(s1 + us, d1, y1 + uy), at(s0 + us, d0, y0 + uy)], N, c);
    quad(T, [at(s0, d0 - r, y0), at(s1, d1 - r, y1), at(s1, d1 + r, y1), at(s0, d0 + r, y0)], R, c);
  };
  const n = Math.max(2, Math.round(w.l / W.bay)), S = (i) => 0.1 + ((w.l - 0.2) * i) / n, deep = worksDeep(w), foot = w.shed ? w.y + W.deck + W.thick : w.y, paint = BOARD[Math.floor(w.tone * BOARD.length)];
  const p = W.post, low = w.lo - 0.05;
  if (w.shed) {
    const y0 = w.y + W.deck, y1 = y0 + W.thick;
    for (const [s, d] of worksPosts(w)) box(s - p, s + p, d - p, d + p, low, y0, DARK, 'fblr');
    box(0.02, w.l - 0.02, 0.05, deep + 0.05, y0, y1, DARK, 'tu', mul(PLANK, 0.75));
    // the beams under it, and a brace either side of each post at the curb
    for (let i = 0; i <= n; i++) { box(S(i) - 0.05, S(i) + 0.05, 0.1, deep, y0 - 0.16, y0, DARK, 'lru'); for (const k of [-1, 1]) if (S(i) + k * 0.6 > 0 && S(i) + k * 0.6 < w.l) rod(S(i), deep, y0 - 0.62, S(i) + k * 0.6, deep, y0 - 0.02, 0.025, DARK); }
    for (let i = 0; i < n; i++) { const m = (S(i) + S(i + 1)) / 2; box(m - 0.5, m + 0.5, deep / 2 - 0.05, deep / 2 + 0.05, y0 - 0.09, y0 - 0.03, LAMP, 'lru'); }
    // the painted board round it, a sheet of plywood at a time, no two weathered alike
    const m = Math.max(3, Math.round(w.l / 2.44)), yb = y1 + W.board, tint = (i) => mul(paint, 0.88 + 0.24 * pick(Math.floor(w.k * 1e6) + i, 78));
    for (let i = 0; i < m; i++) { const s0 = (w.l * i) / m, s1 = (w.l * (i + 1)) / m; box(s0, s1, deep + 0.06, deep + 0.1, y0 - 0.05, yb, tint(i), 'fbt'); }
    for (const [s, c] of [[0, 90], [w.l - 0.04, 91]]) box(s, s + 0.04, 0.05, deep + 0.1, y0 - 0.05, yb, tint(c), 'lrt');
  }
  if (!w.scaffold) return;
  const d0 = W.off, d1 = W.off + W.deep, end = Math.min(top, w.y + W.net) + 1.0, floors = Math.max(1, Math.floor((end - 1.1 - foot) / W.lift)), r = 0.032;
  for (let i = 0; i <= n; i++) for (const d of [d0, d1]) { const y0 = w.shed ? foot : low; if (w.net && d === d1 && i && i < n && !w.shed) continue; rod(S(i), d, y0, S(i), d, end, r, PIPE); }
  for (let f = w.shed ? 0 : 1; f <= floors; f++) {
    const y = foot + f * W.lift; if (f) box(0, w.l, d0 + 0.05, d1 - 0.05, y - 0.05, y, mul(PLANK, 0.85 + 0.3 * pick(Math.floor(w.k * 1e6) + f, 79)), 'fltru', mul(PLANK, 0.7));
    if (w.net) continue;
    for (const h of f ? [0, 0.5, 1.0] : []) rod(0, d1, y + h, w.l, d1, y + h, 0.024, PIPE);
    for (const s of [S(0), S(n)]) rod(s, d0, y + 1, s, d1, y + 1, 0.024, PIPE);
    // braces: a zigzag up every third bay
    if (f < floors) for (let i = 0; i < n; i += 3) rod(f % 2 ? S(i) : S(i + 1), d1, y, f % 2 ? S(i + 1) : S(i), d1, y + W.lift, 0.022, PIPE);
  }
  if (w.net) {
    // netting: sheets a bay wide and two floors high, laced to the poles, bellied out and creased a little differently
    const c = NET[Math.floor(((w.tone * 7) % 1) * NET.length)], from = w.shed ? foot + W.board * 0.6 : w.y + 2.2, rows = Math.max(1, Math.round((end - from) / (W.lift * 2))), hy = (end - from) / rows;
    const sheet = (s0, dA, s1, dB, y0, y1, nor, q) => {
      const l = Math.hypot(s1 - s0, dB - dA), bs = (dB - dA) / l, bd = (s1 - s0) / l, K = [0, 0.18, 0.82, 1], bulge = 0.05 + 0.07 * q, P = (k, y, o) => at(s0 + (s1 - s0) * k + bs * o, dA + (dB - dA) * k + bd * o, y);
      for (let k = 0; k < 3; k++) { const o0 = k ? bulge : 0, o1 = k < 2 ? bulge : 0, tone = (k === 0 ? 1.1 : k === 1 ? 1 : 0.86) * (0.9 + 0.22 * q), lean = (o0 - o1) / (l * (K[k + 1] - K[k])), a = [nor[0] + (nor === N ? w.tx : 0) * lean, 0, nor[2] + (nor === N ? w.tz : 0) * lean], m = Math.hypot(a[0], a[2]) || 1; quad(T, [P(K[k], y0, o0), P(K[k + 1], y0, o1), P(K[k + 1], y1, o1), P(K[k], y1, o0)], [a[0] / m, 0, a[2] / m], mul(c, tone)); }
    };
    for (let f = 0; f < rows; f++) {
      const y0 = from + f * hy + 0.02, y1 = from + (f + 1) * hy - 0.02, q = (i) => pick(Math.floor(w.k * 1e6) + f * 40 + i, 80);
      for (let i = 0; i < n; i++) sheet(S(i) + 0.02, d1 + 0.04, S(i + 1) - 0.02, d1 + 0.04, y0, y1, N, q(i));
      sheet(S(n) + 0.04, d1, S(n) + 0.04, d0, y0, y1, R, q(38)); sheet(S(0) - 0.04, d0, S(0) - 0.04, d1, y0, y1, L, q(39));
    }
  }
}
