// A tall building that is still going up: two storeys of bare columns and floors on top of it, orange netting round the
// edge, the core ahead of the rest, and a tower crane standing beside that, its long arm slowly swinging round. One or
// two in a made city, none where nothing is tall; a real one keeps the roofs it has. Plain numbers for tests/works.accuracy.test.js; render.js puts it up.
import { pick, wallRing } from './facade.js';
import { quad, newTrim, sweep, offsetRing } from './trim.js';
import { clear } from './tanks.js';

export const CRANE = { low: 20, high: 150, tall: 18, city: 8, room: 6.2, storey: 3.5, floors: 2, mast: 17, arm: 40, back: 13, near: 45, apart: 160, beside: 60, turn: 150 };  // city: how many buildings over `tall` make one; room: m free round the core; turn: seconds there and back
const CONCRETE = [0.4, 0.39, 0.37], RAW = [0.31, 0.3, 0.285], ORANGE = [0.72, 0.2, 0.03], YELLOW = [0.62, 0.36, 0.02], WHITE = [0.6, 0.6, 0.58], RED = [0.42, 0.04, 0.03], GREY = [0.3, 0.3, 0.3];

/** How many a place gets of our own making: a made town one, the city two. A real place has its cranes where the map says somebody is building (buildsite.js) */
export const cranesIn = ({ made = false, climate = '' } = {}) => (!made ? 0 : climate === 'city' ? 2 : 1);
/** Which buildings: [{ b, x, z, yaw, paint, phase }]. skip(b): not this one (its roof has something else on it) */
export function chooseCranes(buildings, { max = 1, skip = () => false, reach = 400 } = {}) {
  const tall = buildings.filter((b) => b.h >= CRANE.tall); if (tall.length < CRANE.city) return [];
  const out = [];
  for (const b of tall.filter((b) => !b.far && b.h >= CRANE.low && b.h <= CRANE.high && !b.mural && !(b.h0 > 0) && !/^(church|cathedral|temple|mosque|stadium|school|hospital|castle|tower)$/.test(b.kind || '') && !skip(b)).sort((p, q) => pick(p.id, 91) - pick(q.id, 91))) {
    if (out.length >= max) break; const ring = wallRing(b.pts); if (ring.length < 4 || ring.length > 16) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, long = 0, yaw = 0;
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.z - p.z); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); if (l > long) { long = l; yaw = Math.atan2(q.x - p.x, q.z - p.z); } });
    let at = null; for (let k = 0; k < 16 && !at; k++) { const f = k ? [pick(b.id * 7 + k, 92), pick(b.id * 7 + k, 93)] : [0.5, 0.5], x = x0 + f[0] * (x1 - x0), z = z0 + f[1] * (z1 - z0); if (clear(ring, x, z, CRANE.room)) at = { x, z }; }
    if (!at) continue; const d = Math.hypot(at.x, at.z); if (d < CRANE.near || d > reach || out.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < CRANE.apart)) continue;
    out.push({ b, ...at, yaw, paint: Math.floor(pick(b.id, 94) * 3), phase: pick(b.id, 95) });
  }
  return out;
}
// Where the arm points at a time in seconds: out and back, slower at the ends
export const swing = (phase, t) => phase * Math.PI * 2 + 1.25 * Math.sin((t / CRANE.turn + phase) * Math.PI * 2);
// How high the arm turns above the building's roof
export const armAt = () => CRANE.floors * CRANE.storey + CRANE.mast;

// a bar from one place to another, as two crossed strips
function bar(T, a, b, r, c) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, u = Math.abs(d[1]) / l > 0.9 ? [1, 0, 0] : [0, 1, 0], x = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], norm = (p) => { const m = Math.hypot(...p) || 1; return p.map((v) => v / m); };
  const s = norm(x(d, u)), v = norm(x(s, d)); for (const [w, n] of [[s, v], [v, s]]) quad(T, [[a, -1], [b, -1], [b, 1], [a, 1]].map(([p, k]) => p.map((q, i) => q + w[i] * r * k)), n, c);
}
function box(T, x0, x1, y0, y1, z0, z1, c) {
  const P = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0];
  quad(T, [P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)], [0, 0, 1], c); quad(T, [P(1, 0, 0), P(0, 0, 0), P(0, 1, 0), P(1, 1, 0)], [0, 0, -1], c); quad(T, [P(1, 0, 1), P(1, 0, 0), P(1, 1, 0), P(1, 1, 1)], [1, 0, 0], c);
  quad(T, [P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)], [-1, 0, 0], c); quad(T, [P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), P(0, 1, 0)], [0, 1, 0], c); quad(T, [P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)], [0, -1, 0], c);
}

// The unfinished storeys, into the trim. Returns the floors' heights, for the slabs
export function unfinished(T, q, roof) {
  const ring = offsetRing(wallRing(q.b.pts), -0.25), n = ring.length, S = CRANE.storey, ys = [];
  for (let f = 0; f < CRANE.floors; f++) {
    const y = roof + f * S, top = y + S; ys.push(top);
    for (let i = 0; i < n; i++) {
      const a = ring[i], c = ring[(i + 1) % n], l = Math.hypot(c.x - a.x, c.z - a.z), k = Math.max(1, Math.round(l / 6)), tx = (c.x - a.x) / l, tz = (c.z - a.z) / l;
      for (let j = 0; j < k; j++) { const x = a.x + tx * (l * j / k) + (tz - (j ? 0 : tx * -1)) * 0.4, z = a.z + tz * (l * j / k) + (-tx - (j ? 0 : tz * -1)) * 0.4; for (const [ux, uz] of [[0.24, 0], [0, 0.24]]) quad(T, [[x - ux, y, z - uz], [x + ux, y, z + uz], [x + ux, top, z + uz], [x - ux, top, z - uz]], [uz ? 1 : 0, 0, ux ? 1 : 0], RAW); }
    }
    sweep(T, ring, [[0, top - 0.3], [0, top]], CONCRETE); sweep(T, ring, [[0.06, top + 0.05], [0.06, top + 1.15]], ORANGE);
  }
  deck(T, q, ring, ys[ys.length - 1]);
  coreInto(T, q, roof, roof + CRANE.floors * S + 3.2); return ys;
}
// The core: stairs and lifts in a box of concrete, from one height to another
export function coreInto(T, q, y0, y1) { const C = newTrim(); box(C, -2.4, 2.4, y0, y1, -4.6, -0.2, RAW); put(T, C, q.x, 0, q.z, Math.cos(q.yaw), Math.sin(q.yaw)); }
// What stands on the top floor: columns begun, their steel sticking out, boards laid over the part that is poured next, and
// what the crane has brought up. In rows along the building; nothing over the edge, in the core or under the mast
const BOARD = [0.5, 0.36, 0.19], RUST = [0.23, 0.12, 0.07], BLUE = [0.05, 0.13, 0.27], GREEN = [0.05, 0.2, 0.12];
export const DECK = { grid: 7.5, board: 2.44, poured: 0.6, stack: 9 };                                                // m between columns, a board's side; the part already poured; how many piles
export function deck(T, q, ring, y) {
  const C = newTrim(), c = Math.cos(q.yaw), s = Math.sin(q.yaw), id = q.b.id, G = DECK.grid, B = DECK.board;
  const at = (a, d) => [q.x + a * c + d * s, q.z - a * s + d * c], free = (a, d, r) => clear(ring, ...at(a, d), r), core = (a, d, r) => Math.abs(a) < 3 + r && d > -5.2 - r && d < 3.4 + r;
  let a0 = Infinity, a1 = -Infinity, d0 = Infinity, d1 = -Infinity; for (const p of ring) { const x = p.x - q.x, z = p.z - q.z, a = x * c - z * s, d = x * s + z * c; a0 = Math.min(a0, a); a1 = Math.max(a1, a); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
  const line = d0 + (d1 - d0) * DECK.poured, out = { columns: 0, boards: 0, piles: 0 };
  for (let a = (Math.ceil(a0 / G) + 0.5) * G - G; a < a1; a += G) for (let d = (Math.ceil(d0 / G) + 0.5) * G - G; d < line - 0.5; d += G) {
    if (core(a, d, 0.5) || !free(a, d, 0.9)) continue; const h = pick(id + Math.round(a) * 31 + Math.round(d), 96) < 0.4 ? 2.6 : 0.25;    // (some have their forms on already)
    if (h > 1) box(C, a - 0.34, a + 0.34, y, y + h, d - 0.34, d + 0.34, BOARD); else box(C, a - 0.24, a + 0.24, y, y + h, d - 0.24, d + 0.24, CONCRETE);
    for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bar(C, [a + i * 0.17, y + h, d + k * 0.17], [a + i * 0.17, y + h + 1.1, d + k * 0.17], 0.022, RUST); out.columns++;
  }
  for (let a = Math.floor(a0 / B) * B; a < a1; a += B) for (let d = line; d < d1; d += B) {
    const [e, f] = [a + B / 2, d + B / 2]; if (core(e, f, B / 2) || !free(e, f, B * 0.71)) continue; const k = 0.88 + 0.2 * pick(id + Math.round(a * 13) + Math.round(d * 7), 97);
    quad(C, [[a, y + 0.06, d + B], [a + B, y + 0.06, d + B], [a + B, y + 0.06, d], [a, y + 0.06, d]], [0, 1, 0], BOARD.map((v) => v * k)); out.boards++;
  }
  const taken = []; for (let k = 0; k < 40 && taken.length < DECK.stack; k++) {
    const a = a0 + (a1 - a0) * pick(id * 3 + k, 98), d = d0 + (line - d0) * pick(id * 3 + k, 99), what = taken.length % 5, r = what === 0 ? 3.4 : what === 1 ? 3.1 : 1.2, near = (v) => Math.abs(v - (Math.floor(v / G) + 0.5) * G);
    if (core(a, d, r) || d + r > line || !free(a, d, r + 0.6) || taken.some((o) => Math.hypot(o[0] - a, o[1] - d) < o[2] + r + 0.8) || (what < 2 ? near(d) < 1.8 : near(a) < 1.7 && near(d) < 1.7)) continue; taken.push([a, d, r]);
    if (what === 0) box(C, a - 3.03, a + 3.03, y + 0.1, y + 2.7, d - 1.22, d + 1.22, taken.length > 5 ? GREEN : BLUE);                                      // the site's container
    else if (what === 1) for (let j = 0; j < 4; j++) box(C, a - 3, a + 3, y + 0.1, y + 0.32 + 0.1 * (j % 2), d - 0.8 + j * 0.42, d - 0.5 + j * 0.42, RUST);        // steel in bundles
    else if (what === 2) for (let j = 0; j < 3; j++) box(C, a - 1.1 + 0.04 * j, a + 1.1 - 0.05 * j, y + 0.1 + j * 0.42, y + 0.46 + j * 0.42, d - 0.6, d + 0.6 - 0.05 * j, BOARD.map((v) => v * (1 - 0.12 * j)));
    else if (what === 3) { box(C, a - 0.6, a + 0.6, y + 0.12, y + 1.1, d - 0.5, d + 0.5, GREY); box(C, a + 0.7, a + 1.1, y + 0.12, y + 0.7, d - 0.5, d + 0.5, GREY); }  // blocks
    else { box(C, a - 0.55, a + 0.55, y + 0.05, y + 2.2, d - 0.55, d + 0.55, ORANGE); box(C, a - 0.6, a + 0.6, y + 2.2, y + 2.32, d - 0.6, d + 0.6, WHITE); }          // the workers' toilet
  }
  out.piles = taken.length; put(T, C, q.x, 0, q.z, c, s); return out;
}
const put = (T, C, x, y, z, c, s) => { const o = T.pos.length / 3; for (let i = 0; i < C.pos.length; i += 3) { const [a, b, d] = [C.pos[i], C.pos[i + 1], C.pos[i + 2]], [e, f, g] = [C.nor[i], C.nor[i + 1], C.nor[i + 2]]; T.pos.push(x + a * c + d * s, y + b, z - a * s + d * c); T.nor.push(e * c + g * s, f, -e * s + g * c); } T.col.push(...C.col); for (const k of C.idx) T.idx.push(o + k); };

// The mast, standing on the roof (or `foot` m under it), up to where the arm turns
export function mastInto(T, q, roof, foot = 0) {
  const C = newTrim(), h = armAt() + foot, c = [YELLOW, WHITE, RED][q.paint], w = 0.85, n = Math.round(h / 2), Z = 1.6; C.pos.length = 0;
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bar(C, [i * w, 0, Z + k * w], [i * w, h, Z + k * w], 0.09, c);
  for (let j = 0; j < n; j++) { const y = (h * j) / n, y1 = (h * (j + 1)) / n, f = j % 2 ? -1 : 1; for (const [a, b] of [[[-w, -w], [w, -w]], [[w, -w], [w, w]], [[w, w], [-w, w]], [[-w, w], [-w, -w]]]) { const [p, r] = f > 0 ? [a, b] : [b, a]; bar(C, [p[0], y, Z + p[1]], [r[0], y1, Z + r[1]], 0.045, c); } }
  put(T, C, q.x, roof - foot, q.z, Math.cos(q.yaw), Math.sin(q.yaw));
}
export const mastTop = (q, roof) => ({ x: q.x + 1.6 * Math.sin(q.yaw), y: roof + armAt(), z: q.z + 1.6 * Math.cos(q.yaw) });

// The part that turns, about y = 0 at the top of the mast, the arm along +x. Lamps: where the red lights are
export function armShape(paint = 0) {
  const T = newTrim(), c = [YELLOW, WHITE, RED][paint], { arm, back } = CRANE, y = 1.4, H = 1.5, w = 0.7, apex = 7.5, S = 2.5, n = Math.round(arm / S);
  box(T, -1.1, 1.1, 0, y, -1.1, 1.1, GREY); box(T, 1.2, 2.9, 0.1, 2.3, 0.75, 2.3, WHITE); box(T, 2.9, 2.93, 0.9, 2.1, 0.85, 2.2, [0.03, 0.04, 0.05]);
  // the arm: two rails below and one above, zigzagged together
  for (const s of [-w, w]) bar(T, [0, y, s], [arm, y, s], 0.07, c); bar(T, [1, y + H, 0], [arm - 1, y + H, 0], 0.08, c);
  for (let i = 0; i < n; i++) { const x = i * S; for (const s of [-w, w]) { bar(T, [x, y, s], [x + S / 2, y + H, 0], 0.035, c); bar(T, [x + S / 2, y + H, 0], [x + S, y, s], 0.035, c); } bar(T, [x, y, i % 2 ? w : -w], [x + S, y, i % 2 ? -w : w], 0.03, c); }
  // the short side with its blocks of concrete, the tower's head and the ties down from it
  for (const s of [-w, w]) bar(T, [0, y, s], [-back, y, s], 0.1, c); for (let i = 0; i < 4; i++) box(T, -back + i * 0.75, -back + i * 0.75 + 0.66, y - 2.3, y + 0.5, -0.95, 0.95, i % 2 ? RAW : CONCRETE); box(T, -back + 3.6, -back + 6.2, y, y + 1.3, -0.7, 0.7, GREY);
  for (const s of [-w, w]) for (const x of [-0.8, 0.8]) bar(T, [x, y, s], [0, apex, 0], 0.07, c);
  for (const x of [arm * 0.38, arm * 0.8]) bar(T, [0, apex, 0], [x, y + H, 0], 0.05, GREY); bar(T, [0, apex, 0], [-back + 1.4, y + 0.5, 0], 0.05, GREY);
  // the trolley, its rope and hook, and what it is carrying: a bundle of steel
  const X = arm * 0.62; box(T, X - 0.9, X + 0.9, y - 0.35, y - 0.1, -0.6, 0.6, GREY); for (const s of [-0.25, 0.25]) bar(T, [X + s, y - 0.3, 0], [X + s, y - 9, 0], 0.022, GREY); box(T, X - 0.35, X + 0.35, y - 9.7, y - 9, -0.2, 0.2, ORANGE);
  for (const s of [-2.2, 2.2]) bar(T, [X, y - 9.6, 0], [X + s, y - 11.2, 0], 0.02, GREY); box(T, X - 3.2, X + 3.2, y - 11.6, y - 11.2, -0.3, 0.3, [0.2, 0.09, 0.05]);
  return { T, lamps: [[arm - 0.4, y + 0.5, 0], [0, apex + 0.3, 0], [-back + 0.3, y + 1, 0]] };
}
