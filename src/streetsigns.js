// The names of the streets, where a town puts them. North America: green blades on top of the post at a corner, one along each street,
// and a long one under the arm of a traffic light that tells you what you are about to cross. Europe and Latin America: a plaque on the
// wall of the corner house. The names are the map's own, painted on the sheet that has the shops' (facade.js useSigns).
// Plain numbers here, so tests/streetsigns.accuracy.test.js can check that every sign names the street it stands on.
import { SIDEWALK_W } from './streets.js';
import { crossedWidth, pointAlong } from './streetscape.js';
import { buildingLook, FLAG, opening, ROW, SHOP_H } from './facade.js';
import { nameShare } from './blades.js';
import { signName } from './shops.js';

// most: names and signs at most; blade, plaque, arm: m high, and how wide at the least and at the most; post: how high its first blade is;
// wall: m a plaque may be from the corner, how far back its wall may stand, how high it hangs (over a shop: over its board)
export const SIGNS_AT = { names: 60, posts: 70, plaques: 110, blade: [0.21, 0.62, 1.5], arm: [0.42, 1.2, 2.6], plaque: [0.31, 0.55, 1.15], post: 2.66, gap: 0.02, under: 0.24, wall: { on: 9, back: 5.5, in: 0.28, up: 2.72 } };
const WHITE = [0.86, 0.86, 0.84], BLACK = [0.03, 0.03, 0.035], GREEN = [0.0, 0.17, 0.09], BLUE = [0.012, 0.075, 0.30], SKY = [0.01, 0.13, 0.36], RIM = [0.02, 0.16, 0.09], RED = [0.45, 0.012, 0.02];
/** How streets are signed here: { on: 'post' | 'wall', col, ink, rim } or null (Japan, Korea, China: hardly at all) */
export function signStyle(climate, region, town = 0) {
  if (region === 'na') return { on: 'post', col: town % 10 < 8 ? GREEN : SKY, ink: WHITE };
  if (climate === 'asia' || climate === 'japan') return null;
  if (climate === 'paris') return { on: 'wall', col: BLUE, ink: WHITE, rim: RIM };
  if (climate === 'london') return { on: 'wall', col: WHITE, ink: BLACK, rim: BLACK };
  if (climate === 'luso') return { on: 'wall', col: WHITE, ink: BLUE, rim: BLUE };
  if (climate === 'iberia') return town % 2 ? { on: 'wall', col: WHITE, ink: BLACK, rim: BLACK } : { on: 'wall', col: BLUE, ink: WHITE, rim: WHITE };
  if (climate === 'med') return { on: 'wall', col: WHITE, ink: town % 2 ? BLACK : BLUE, rim: town % 2 ? BLACK : BLUE };
  if (/^(euro|oldbrick|dutch|danish|nordic|tropic)$/.test(climate)) return { on: 'wall', col: BLUE, ink: WHITE, rim: WHITE };
  return { on: 'post', col: SKY, ink: WHITE };
}
export const STOP = 'STOP';
const SHORT = { street: 'St', avenue: 'Ave', boulevard: 'Blvd', drive: 'Dr', road: 'Rd', lane: 'Ln', court: 'Ct', place: 'Pl', highway: 'Hwy', parkway: 'Pkwy', terrace: 'Ter', circle: 'Cir', square: 'Sq', expressway: 'Expy' };
const WAYS = { north: 'N', south: 'S', east: 'E', west: 'W', northwest: 'NW', northeast: 'NE', southwest: 'SW', southeast: 'SE' };
/** A street's name as its sign has it: "Northwest 54th Street" is NW 54th St on a blade */
export function streetName(name, region) {
  if (region !== 'na') return signName({ name });
  const W = String(name || '').trim().split(/\s+/), kind = W.length > 1 ? W.findLastIndex((w, i) => i > 0 && SHORT[w.toLowerCase()]) : -1;
  return signName({ name: W.map((w, i) => (W.length > 1 && i === kind ? SHORT[w.toLowerCase()] : W.length > 2 && (i === 0 || i === W.length - 1) && WAYS[w.toLowerCase()]) || w).join(' ') });
}
// as wide as its name wants, h high
const wide = (name, [h, least, most]) => Math.max(least, Math.min(most, nameShare(name) * 8.3 * h * 0.86 + 0.1));

/**
 * What to sign: { names, posts: [{ x, z, own }], boards: [{ x, z, y, tx, tz, nx, nz, w, h, name, two, style }] }.
 * (x, z) is the middle of a board, y how far its middle is over the ground at (gx, gz), (tx, tz) the way it runs, (nx, nz) the way it looks;
 * name: its place in names; two: it is read from both sides. traffic: streetscape.js trafficControl's; a stop sign that carries blades gets
 * `top`, how high its post must be. ok(x, z): where a post may stand. ground: the land, for walls on a slope
 */
export function streetSigns({ roads, js, traffic, buildings = [], climate = 'mixed', region = 'world', town = 0, ok = () => true, reach = Infinity }) {
  const style = signStyle(climate, region, town), names = [], posts = [], boards = [], slot = new Map(); let found = null; if (!style) return { names, posts, boards, style };
  const nameOf = (ri) => { const t = roads[ri].tags || {}; return t.name && !/^(motorway|trunk_link|motorway_link)$/.test(t.highway || '') ? streetName(t.name, region) : null; };
  const use = (n) => { if (!slot.has(n)) { if (names.length >= SIGNS_AT.names) return -1; slot.set(n, names.length); names.push(n); } return slot.get(n); };
  // (a stop sign says so)
  if (style.on === 'post') for (const s of traffic.signs) { const name = use(STOP); boards.push({ x: s.x + s.fx * 0.08, z: s.z + s.fz * 0.08, gx: s.x, gz: s.z, y: 2.2, tx: s.fz, tz: -s.fx, nx: s.fx, nz: s.fz, w: 0.76, h: 0.76, name, two: false, stop: true }); }
  const J = js.map((j) => ({ j, d: Math.hypot(j.x, j.z) })).filter((q) => q.d < reach).sort((p, q) => p.d - q.d);
  if (style.on === 'wall') {
    const walls = wallsOf(buildings, climate); found = walls;
    for (const { j } of J) for (const a of j.arms) for (const side of [1, -1]) {
      if (boards.length >= SIGNS_AT.plaques) break; const n = nameOf(a.ri); if (!n || !crossedWidth(roads, j, a) || (side < 0) === !!(a.ri + Math.round(j.x) & 1)) continue;      // (on one side of the street)
      const q = onWall(walls, roads, j, a, side, wide(n, SIGNS_AT.plaque)); if (!q || boards.some((b) => Math.hypot(b.x - q.x, b.z - q.z) < 1.4)) continue;
      const name = use(n); if (name >= 0) boards.push({ ...q, h: SIGNS_AT.plaque[0], name });
    }
    return { names, posts, boards, style, walls: found };
  }
  for (const { j } of J) {
    const arms = [], by = (dx, dz) => arms.find((a) => Math.abs(a.dx * dx + a.dz * dz) > 0.94); for (const a of j.arms) { const n = nameOf(a.ri); if (n && !arms.some((q) => q.n === n) && !by(a.dx, a.dz)) arms.push({ n, dx: a.dx, dz: a.dz }); } if (!arms.length) continue;
    const lights = traffic.signals.filter((s) => s.jx === j.x && s.jz === j.z);
    if (lights.length) {
      // under the arm of a light: the street that you come to
      for (const s of lights) {
        const over = arms.find((a) => Math.abs(a.dx * s.fx + a.dz * s.fz) < 0.7); if (!over) continue; const w = wide(over.n, SIGNS_AT.arm); if (s.reach < w * 0.6 + 0.9) continue; const name = use(over.n); if (name < 0) continue;
        const d = 0.35 + w / 2; boards.push({ x: s.x + s.ax * d + s.fx * 0.06, z: s.z + s.az * d + s.fz * 0.06, gx: s.x, gz: s.z, y: 5.8 - SIGNS_AT.under - SIGNS_AT.arm[0] / 2, tx: s.ax, tz: s.az, nx: s.fx, nz: s.fz, w, h: SIGNS_AT.arm[0], name, two: false });
      }
      continue;
    }
    if (posts.length >= SIGNS_AT.posts) continue;
    // on the post of the stop sign, or on one of its own at a corner
    let at = traffic.signs.find((s) => Math.hypot(s.x - j.x, s.z - j.z) < j.hw + 9);
    if (!at) for (const a of j.arms) {
      const cross = crossedWidth(roads, j, a); if (!cross) continue; const back = cross + SIDEWALK_W + 0.35, r = roads[a.ri], room = a.dir > 0 ? a.total - a.s : a.s; if (room < back + 1) continue;
      const p = pointAlong(r, a.s + a.dir * back), x = p.x + a.dz * (r.hw + 0.5), z = p.z - a.dx * (r.hw + 0.5); if (!ok(x, z) || posts.some((q) => Math.hypot(q.x - x, q.z - z) < 6)) continue; at = { x, z, own: true }; break;
    }
    if (!at || posts.some((q) => q.x === at.x && q.z === at.z)) continue;
    const list = arms.slice(0, 2).map((a) => ({ a, name: use(a.n) })).filter((q) => q.name >= 0); if (!list.length) continue;
    const [h] = SIGNS_AT.blade; at.top = SIGNS_AT.post; posts.push(at.own ? at : { x: at.x, z: at.z, own: false });
    list.forEach(({ a, name }, i) => boards.push({ x: at.x, z: at.z, gx: at.x, gz: at.z, y: SIGNS_AT.post + h / 2 + i * (h + SIGNS_AT.gap), tx: a.dx, tz: a.dz, nx: -a.dz, nz: a.dx, w: wide(names[name], SIGNS_AT.blade), h, name, two: true }));
  }
  return { names, posts, boards, style };
}

// The walls a plaque can hang on, by 24 m squares: those of buildings that stand on the ground and are tall enough
export function wallsOf(buildings, climate) {
  const grid = new Map(), key = (x, z) => Math.floor(x / 24) * 65536 + Math.floor(z / 24);
  for (const b of buildings) {
    if (b.far || b.h0 > 0 || b.h < 4 || b.pts.length < 3 || b.kind === 'garage') continue; let A = 0; b.pts.forEach((p, i) => { const q = b.pts[(i + 1) % b.pts.length]; A += p.x * q.z - q.x * p.z; }); const s = A > 0 ? 1 : -1; let up = 0;
    b.pts.forEach((p, i) => {
      const q = b.pts[(i + 1) % b.pts.length], l = Math.hypot(q.x - p.x, q.z - p.z); if (l < 1.6) return; if (!up) up = buildingLook(b, climate).shopfront ? SHOP_H + 0.14 : SIGNS_AT.wall.up; if (b.h < up + (up > SHOP_H ? 1.4 : 0.7)) return;
      const e = { a: p, b: q, l, tx: (q.x - p.x) / l, tz: (q.z - p.z) / l, nx: (s * (q.z - p.z)) / l, nz: (-s * (q.x - p.x)) / l, up, house: b }, seen = new Set();
      for (let k = 0; k <= Math.ceil(l / 12); k++) { const t = Math.min(1, (k * 12) / l), c = key(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t); if (seen.has(c)) continue; seen.add(c); if (!grid.has(c)) grid.set(c, []); grid.get(c).push(e); }
    });
  }
  return (x, z) => { const out = new Set(); for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) for (const e of grid.get(key(x + i * 24, z + k * 24)) || []) out.add(e); return out; };
}
// On the corner house beside this arm: on its wall along the street, at the end toward the crossing. null: no wall there that could take it
function onWall(walls, roads, j, a, side, w) {
  const W = SIGNS_AT.wall, sx = a.dz * side, sz = -a.dx * side, hw = roads[a.ri].hw, from = crossedWidth(roads, j, a); let best = null;
  for (const e of walls(j.x + a.dx * from, j.z + a.dz * from)) {
    if (e.nx * sx + e.nz * sz > -0.94 || e.l < w + 2 * W.in) continue;                       // (it looks at the street)
    const on = (p) => [(p.x - j.x) * a.dx + (p.z - j.z) * a.dz, (p.x - j.x) * sx + (p.z - j.z) * sz], A = on(e.a), B = on(e.b), near = A[0] < B[0] ? e.a : e.b, [s, d] = A[0] < B[0] ? A : B, k = near === e.a ? 1 : -1;
    if (s < from - 0.5 || s > from + W.on || d < hw || d > hw + W.back || (best && best.s <= s)) continue;
    const m = W.in + w / 2; best = { s, x: near.x + e.tx * k * m, z: near.z + e.tz * k * m, y: e.up + SIGNS_AT.plaque[0] / 2, tx: e.tx, tz: e.tz, nx: e.nx, nz: e.nz, w, two: false, wall: true, house: e.house };
  }
  if (!best) return null; const { s, ...q } = best; return { ...q, gx: q.x + q.nx * 0.8, gz: q.z + q.nz * 0.8 };
}

/** How high the middle of a plaque hangs on a house as it is built: over the shop's board, or between the windows of the ground floor and the molding over them. null: as it comes */
export function plaqueHeight(plan, q) {
  const h = SIGNS_AT.plaque[0]; let up = null;
  for (const p of plan.quads) {
    if (p.nx * q.nx + p.nz * q.nz < 0.99 || !(p.flags & FLAG.ground)) continue; const l = Math.hypot(p.c.x - p.a.x, p.c.z - p.a.z) || 1, s = ((q.x - p.a.x) * (p.c.x - p.a.x) + (q.z - p.a.z) * (p.c.z - p.a.z)) / l; if (s < -0.01 || s > l + 0.01 || Math.abs((q.x - p.a.x) * p.nx + (q.z - p.a.z) * p.nz) > 0.1) continue;
    const zero = p.y0 - p.v0 * p.floor, line = zero + p.floor - 0.2; if (p.row === ROW.shop) return zero + SHOP_H + 0.14 + h / 2;
    const top = p.flags & FLAG.blank ? zero + 2.4 : zero + p.floor / 2 + opening(p.row, p.bay, p.floor).hh; up = Math.max((top + line) / 2, top + 0.05 + h / 2);
  }
  return up;
}

const THIN = 0.012, METAL = [0.28, 0.29, 0.30];
/** The boards into B (blades.js newBlades). first: where the names begin on the sheet; ground(x, z); high(board): plaqueHeight on its house, if that is known; skip(board): there is something there already. Returns how many */
export function drawStreetSigns(B, { boards, names, style }, first, ground, high = () => null, skip = () => false) {
  let count = 0; const { col, ink, rim } = style, put = (p, n, c, name) => { const o = B.pos.length / 3; p.forEach((q, i) => { B.pos.push(...q); B.nor.push(...n); B.col.push(...c, 0); B.ink.push(...ink); B.name.push(...(name ? name[i] : [-1, 0, 0])); }); B.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const q of boards) {
    const y = (q.wall ? high(q) : null) ?? ground(q.gx, q.gz) + q.y; if (skip(q, y)) continue; count++;
    if (q.stop) {
      // eight sides: red in a white rim, bare metal behind
      const ring = (r, d, k) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) * Math.PI) / 4, u = Math.cos(a) * r * k, v = Math.sin(a) * r; return [q.x + q.nz * u + q.nx * d, y + v, q.z - q.nx * u + q.nz * d]; }), R8 = q.w / 2 / Math.cos(Math.PI / 8), w8 = q.w * 0.82, h8 = w8 * 0.35;      // (narrow letters, as on a real one)
      for (const [r, d, k, c] of [[R8, 0.004, 1, WHITE], [R8 * 0.93, 0.01, 1, RED], [R8, -0.012, -1, METAL]]) { const P = ring(r, d, k); for (const [a, b, e, f] of [[0, 1, 2, 3], [0, 3, 4, 7], [4, 5, 6, 7]]) put([P[a], P[b], P[e], P[f]], [q.nx * k, 0, q.nz * k], c); }
      const slot = first + q.name, s = nameShare(STOP) / 2; put([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [q.x + (q.nz * u * w8) / 2 + q.nx * 0.014, y + (v * h8) / 2, q.z - (q.nx * u * w8) / 2 + q.nz * 0.014]), [q.nx, 0, q.nz], RED, [[-s, -0.4], [s, -0.4], [s, 0.4], [-s, 0.4]].map(([u, v]) => [slot, 0.5 + u, 0.5 + v])); continue;
    }
    const share = nameShare(names[q.name]), pad = q.wall ? 0.1 : 0.07, across = Math.min(q.w - pad, share * 8.3 * q.h * (q.wall ? 0.68 : 0.9)), tall = across / (share * 8.3), slot = first + q.name;
    // a face that looks at (nx, nz): u runs to the right of whoever reads it
    const face = (nx, nz, d, w, h, c, text) => { const rx = nz, rz = -nx, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; put(P.map(([s, t]) => [q.x + (rx * s * w) / 2 + nx * d, y + (t * h) / 2, q.z + (rz * s * w) / 2 + nz * d]), [nx, 0, nz], c, text && P.map(([s, t]) => [slot, 0.5 + (s * w * share) / (2 * across), 0.5 + (t * h) / (2 * tall)])); };
    if (rim) { face(q.nx, q.nz, 0.03, q.w, q.h, rim); face(q.nx, q.nz, 0.036, q.w - 0.04, q.h - 0.04, col, true); } else { face(q.nx, q.nz, THIN, q.w, q.h, col, true); face(-q.nx, -q.nz, THIN, q.w, q.h, col, q.two); }
  }
  return count;
}
