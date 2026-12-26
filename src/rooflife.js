// What people have put on their flat roofs, besides the machines (trim.js roofGear): rows of solar panels that look south,
// skylights over a workshop, a wooden deck with a railing, planters and a parasol. One of them to a roof at most, by the
// building's number, so it is the same for everyone; and only on the roofs near enough to look down on. lifeOn says what
// and where (pure numbers), drawLife adds its corners to a batch, drawGlow those of what shines after dark. render.js does it a few roofs a frame once you are in: 20 ms
// that the start of the city can't spare.
import { pick, ROW } from './facade.js';
import { quad, block, clearOf } from './trim.js';

export const LIFE = { tile: 90, near: 40, reach: 170, city: 270, least: 62, high: [4.5, 46], edge: 1.0, apart: 0.5 };      // m: a mesh covers this much (render.js); every bar and board is drawn this near (from the edge of its mesh), else drawFar's few faces; from the middle of the place; m2 of roof; how high a building; kept free along the wall, and round a machine
export const PANEL = { w: 1.05, l: 1.7, gap: 0.05, tilt: 0.42, foot: 0.22, aisle: 1.0 };              // m; tilt: radians (24 degrees)
export const SKYLIGHT = { w: 2.6, d: 1.5, curb: 0.28, rise: 0.55, step: 3.5 };
export const DECK = { rail: 1.02, lift: 0.14, plank: 0.3 };
export const STRING = { on: 0.7, mid: 2.46, end: 2.2, sag: 0.16, steps: 6, bulbs: 5 };                // lights on a string over a deck: on so many of them; from the parasol's tip down to the four corner posts, above the boards; how far it hangs
export const LIT = { on: 0.65, warm: [1, 0.66, 0.33], cool: [0.6, 0.72, 0.8], bulb: [1, 0.42, 0.1], spill: 0.9, least: 0.15, far: 150 };              // skylights with a lamp on under them; m: how far their light falls on the roof; drawn once the windows glow this much, and this near (m, from the edge of its mesh)

const share = (b, look) => (look.style === 'industrial' || look.row === ROW.factory ? [0.3, 0.72, 0.72] : look.kind === 'office' || look.kind === 'civic' ? [0.36, 0.46, 0.6] : [0.18, 0.3, 0.62]);      // solar, then skylights, then decks: each up to its number
export const areaOf = (ring) => Math.abs(ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p.x * q.z - q.x * p.z; }, 0)) / 2;

// what stands on this roof: { kind, x, z, tx, tz, w, d, ... } or null. (tx, tz): the way its length runs; w, d: its half length and half depth. taken: [{ x, z, r }]
export function lifeOn(b, look, plan, taken = [], reach = LIFE.reach) {
  if (b.far || b.h < LIFE.high[0] || b.h > LIFE.high[1] || plan.ring.length < 4 || plan.ring.length > 24) return null;
  let mx = 0, mz = 0; for (const p of plan.ring) { mx += p.x / plan.ring.length; mz += p.z / plan.ring.length; } if (mx * mx + mz * mz > reach * reach) return null;
  const u = pick(b.id, 111), S = share(b, look), kind = u < S[0] ? 'solar' : u < S[1] ? 'skylight' : u < S[2] ? 'deck' : null; if (!kind || areaOf(plan.ring) < LIFE.least) return null;
  // square to the longest wall, and turned so that its front (z out of the plane) is the side nearest south, +z
  const e = plan.edges.reduce((a, q) => (q.l > a.l ? q : a)); let tx = e.tx, tz = e.tz; for (let i = 0; i < 3 && tx < 0.7071 - 1e-9; i++) [tx, tz] = [-tz, tx]; if (tx < 0.7) [tx, tz] = [Math.abs(e.tx), 0].map((v, i) => (i ? e.tz * Math.sign(e.tx || 1) : v));
  const sizes = kind === 'solar' ? [[5, 3], [5, 2], [4, 2], [3, 2], [3, 1]].map(([n, rows]) => ({ n, rows, w: (n * (PANEL.w + PANEL.gap)) / 2, d: (rows * PANEL.l * Math.cos(PANEL.tilt) + (rows - 1) * PANEL.aisle) / 2 }))
    : kind === 'skylight' ? [3, 2, 1].map((n) => ({ n, w: ((n - 1) * SKYLIGHT.step + SKYLIGHT.w) / 2, d: SKYLIGHT.d / 2 })) : [[2.9, 2.1], [2.4, 1.8], [2.0, 1.5]].map(([w, d]) => ({ w, d }));
  for (const s of sizes) for (let k = 0; k < 16; k++) {
    const a = pick(b.id * 11 + k, 112), c = pick(b.id * 11 + k, 113), p = plan.ring[Math.floor(a * plan.ring.length)], f = k === 0 ? 0 : 0.15 + 0.6 * c, x = mx + (p.x - mx) * f, z = mz + (p.z - mz) * f, at = (i, j) => [x + tx * s.w * i - tz * s.d * j, z + tz * s.w * i + tx * s.d * j];
    if (![[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]].every(([i, j]) => clearOf(plan, ...at(i, j), LIFE.edge))) continue;
    if (taken.some((q) => { const u = Math.abs((q.x - x) * tx + (q.z - z) * tz) - s.w, v = Math.abs((q.z - z) * tx - (q.x - x) * tz) - s.d; return Math.hypot(Math.max(0, u), Math.max(0, v)) < q.r + LIFE.apart; })) continue;
    return { kind, x, z, tx, tz, ...s, k: pick(b.id, 114), lit: pick(b.id, 115) < (kind === 'deck' ? STRING.on : kind === 'skylight' ? LIT.on : 0) };
  }
  return null;
}

const FRAME = [0.42, 0.43, 0.44], CELL = [0.012, 0.022, 0.055], WHITE = [0.58, 0.57, 0.53], GLASS = [0.16, 0.24, 0.29], WOOD = [0.25, 0.135, 0.07], IRON = [0.05, 0.052, 0.056], SOIL = [0.05, 0.034, 0.024];
const CLOTH = [[0.55, 0.06, 0.04], [0.62, 0.56, 0.44], [0.03, 0.2, 0.24], [0.6, 0.34, 0.04]], GREEN = [[0.05, 0.13, 0.03], [0.09, 0.17, 0.04], [0.03, 0.1, 0.04]];

// roof: the height it stands at. Returns how many triangles.
export function drawLife(T, q, roof) {
  const was = T.idx.length, P = (s, o, y) => [q.x + q.tx * s - q.tz * o, roof + y, q.z + q.tz * s + q.tx * o], N = (s, o, y) => { const l = Math.hypot(s, o, y) || 1; return [(q.tx * s - q.tz * o) / l, y / l, (q.tz * s + q.tx * o) / l]; };
  const box = (s, o, w, d, y0, y1, c) => { const m = P(s, o, 0); block(T, m[0], m[2], q.tx, q.tz, w, d, roof + y0, roof + y1, c); };
  if (q.kind === 'solar') {
    const c = Math.cos(PANEL.tilt), h = Math.sin(PANEL.tilt) * PANEL.l, dep = PANEL.l * c, y0 = PANEL.foot, y1 = y0 + h, up = N(0, h, dep);
    for (let r = 0; r < q.rows; r++) {
      const front = q.d - r * (dep + PANEL.aisle), back = front - dep;
      quad(T, [P(-q.w, front, y0), P(q.w, front, y0), P(q.w, back, y1), P(-q.w, back, y1)], up, FRAME); quad(T, [P(q.w, front, y0 - 0.04), P(-q.w, front, y0 - 0.04), P(-q.w, back, y1 - 0.04), P(q.w, back, y1 - 0.04)], up.map((v) => -v), WHITE);
      quad(T, [P(-q.w, front, y0 - 0.04), P(q.w, front, y0 - 0.04), P(q.w, front, y0), P(-q.w, front, y0)], N(0, 1, 0), FRAME); quad(T, [P(q.w, back, y1 - 0.04), P(-q.w, back, y1 - 0.04), P(-q.w, back, y1), P(q.w, back, y1)], N(0, -1, 0), FRAME);
      // a panel is a dark sheet a hair over its frame, in two halves
      for (let i = 0; i < q.n; i++) for (const [u, v] of [[0.03, 0.49], [0.51, 0.97]]) { const s0 = -q.w + PANEL.gap / 2 + i * (PANEL.w + PANEL.gap) + 0.02, s1 = s0 + PANEL.w - 0.04, F = (s, t) => P(s, front - dep * t, y0 + h * t + 0.012), k = 0.85 + 0.4 * ((q.k * 53 * (i + 1 + r * 7)) % 1); quad(T, [F(s0, u), F(s1, u), F(s1, v), F(s0, v)], up, CELL.map((x) => x * k)); }
      for (const s of [-q.w + 0.25, q.w - 0.25]) { box(s, back + 0.08, 0.025, 0.025, 0, y1 - 0.08, FRAME); box(s, front - 0.08, 0.025, 0.025, 0, y0, FRAME); }
    }
  } else if (q.kind === 'skylight') {
    const { w, d, curb, rise, step } = SKYLIGHT, W = w / 2, D = d / 2;
    for (let i = 0; i < q.n; i++) {
      const s = -q.w + W + i * step; box(s, 0, W + 0.07, D + 0.07, 0, curb, WHITE);
      for (const o of [1, -1]) {
        const n = N(0, o * rise, D), E = o > 0 ? [P(s - W, D, curb), P(s + W, D, curb), P(s + W, 0, curb + rise), P(s - W, 0, curb + rise)] : [P(s + W, -D, curb), P(s - W, -D, curb), P(s - W, 0, curb + rise), P(s + W, 0, curb + rise)]; quad(T, E, n, GLASS);
        for (let j = 0; j <= 4; j++) { const x = s - W + 0.03 + (j / 4) * (w - 0.06), F = (a, t) => P(a, o * D * (1 - t), curb + rise * t + 0.015); quad(T, o > 0 ? [F(x - 0.03, 0), F(x + 0.03, 0), F(x + 0.03, 1), F(x - 0.03, 1)] : [F(x + 0.03, 0), F(x - 0.03, 0), F(x - 0.03, 1), F(x + 0.03, 1)], n, FRAME); }
        const g = s + o * W; tri(T, o > 0 ? [P(g, D, curb), P(g, -D, curb), P(g, 0, curb + rise)] : [P(g, -D, curb), P(g, D, curb), P(g, 0, curb + rise)], N(o, 0, 0), GLASS);
      }
      box(s, 0, W, 0.035, curb + rise - 0.02, curb + rise + 0.05, FRAME);
    }
  } else {
    const { rail, lift, plank } = DECK, n = Math.round((2 * q.d) / plank), pd = (2 * q.d) / n; box(0, 0, q.w, q.d, 0, lift, WOOD.map((v) => v * 0.45));
    for (let i = 0; i < n; i++) { const o = -q.d + (i + 0.5) * pd, k = 0.85 + 0.35 * ((q.k * 71 * (i + 1)) % 1); quad(T, [P(-q.w, o + pd / 2 - 0.015, lift + 0.01), P(q.w, o + pd / 2 - 0.015, lift + 0.01), P(q.w, o - pd / 2 + 0.015, lift + 0.01), P(-q.w, o - pd / 2 + 0.015, lift + 0.01)], [0, 1, 0], WOOD.map((v) => v * k)); }
    // a railing on three sides and half of the fourth: that is the way in
    const y = lift + rail, bar = (s0, o0, s1, o1, c = IRON) => { for (const v of [y, lift + rail * 0.55]) box((s0 + s1) / 2, (o0 + o1) / 2, Math.max(0.025, Math.abs(s1 - s0) / 2), Math.max(0.025, Math.abs(o1 - o0) / 2), v - 0.04, v, c); }, e = 0.05, W = q.w - e, D = q.d - e;
    bar(-W, D, W, D); bar(-W, -D, -W, D); bar(W, -D, W, D); bar(-W, -D, 0.2, -D); for (const [s, o] of [[-W, D], [W, D], [-W, -D], [W, -D], [0.2, -D], [0, D], [-W, 0], [W, 0]]) box(s, o, 0.03, 0.03, lift, q.lit && s && o && s !== 0.2 ? lift + STRING.end : y, IRON);
    if (q.lit) for (const line of strings(q)) for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], e = 0.012; quad(T, [P(a[0], a[1], a[2] - e), P(b[0], b[1], b[2] - e), P(b[0], b[1], b[2] + e), P(a[0], a[1], a[2] + e)], N(a[1] - b[1], b[0] - a[0], 0), IRON); }
    // two planters, a table, two stools, and shade
    const [ts, to] = poleOf(q); for (const [i, s] of [-W + 0.55, W - 0.55].entries()) { box(s, D - 0.32, 0.45, 0.2, lift, lift + 0.42, WOOD.map((v) => v * 0.7)); quad(T, [P(s - 0.42, D - 0.15, lift + 0.425), P(s + 0.42, D - 0.15, lift + 0.425), P(s + 0.42, D - 0.49, lift + 0.425), P(s - 0.42, D - 0.49, lift + 0.425)], [0, 1, 0], SOIL); for (let j = 0; j < 3; j++) cone(T, P, N, s - 0.28 + j * 0.28, D - 0.32, 0.2, lift + 0.42, lift + 0.78 + 0.25 * ((q.k * 19 * (j + 1 + i * 3)) % 1), GREEN[(j + i) % 3], 5); }
    box(ts, to, 0.42, 0.42, lift + 0.68, lift + 0.73, WOOD); box(ts, to, 0.03, 0.03, lift, lift + 2.2, IRON); for (const o of [-1, 1]) box(ts + o * 0.85, to, 0.19, 0.19, lift, lift + 0.44, WOOD.map((v) => v * 0.8));
    cone(T, P, N, ts, to, 1.35, lift + 1.95, lift + 2.4, CLOTH[Math.floor(q.k * 97) % CLOTH.length], 8, true);
  }
  return (T.idx.length - was) / 3;
}
// where a deck's parasol stands, and the four strings from its tip to the corner posts: [[s, o, y], ...] each
const poleOf = (q) => [-(q.w - 0.05) * 0.2, -0.1];
export function strings(q) {
  const [ts, to] = poleOf(q), W = q.w - 0.05, D = q.d - 0.05, n = STRING.steps;
  return [[-W, D], [W, D], [W, -D], [-W, -D]].map(([s, o]) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [ts + (s - ts) * t, to + (o - to) * t, DECK.lift + STRING.mid + (STRING.end - STRING.mid) * t - STRING.sag * 4 * t * (1 - t)]; }));
}

// what of it shines after dark, as light to add to the picture (black = none): the panes of a skylight and the roof round it,
// the bulbs over a deck and the boards under them. Returns how many triangles.
export function drawGlow(T, q, roof) {
  if (!q.lit) return 0; const was = T.idx.length, P = (s, o, y) => [q.x + q.tx * s - q.tz * o, roof + y, q.z + q.tz * s + q.tx * o], up = [0, 1, 0];
  // a sheet that fades: [corner, brightness] each
  const sheet = (p, c, n = up) => { const at = T.pos.length / 3; quad(T, p.map((v) => v[0]), n, c); p.forEach((v, i) => { for (let j = 0; j < 3; j++) T.col[(at + i) * 3 + j] = c[j] * v[1]; }); };
  if (q.kind === 'skylight') {
    const { w, d, curb, rise, step } = SKYLIGHT, W = w / 2, D = d / 2, c = q.k < 0.7 ? LIT.warm : LIT.cool, e = LIT.spill;
    for (let i = 0; i < q.n; i++) {
      const s = -q.w + W + i * step, k = 0.75 + 0.35 * ((q.k * 37 * (i + 1)) % 1);
      for (const o of [1, -1]) {
        for (let j = 0; j < 4; j++) { const a = s - W + 0.03 + (j / 4) * (w - 0.06) + 0.035, b = a + (w - 0.06) / 4 - 0.07, [l, r] = o > 0 ? [a, b] : [b, a], F = (x, t) => P(x, o * D * (1 - t), curb + rise * t + 0.012); sheet([[F(l, 0.04), 0.95 * k], [F(r, 0.04), 0.95 * k], [F(r, 0.94), 0.55 * k], [F(l, 0.94), 0.55 * k]], c); }
        const g = s + o * W * 1.004; tri(T, o > 0 ? [P(g, D * 0.92, curb + 0.02), P(g, -D * 0.92, curb + 0.02), P(g, 0, curb + rise * 0.92)] : [P(g, -D * 0.92, curb + 0.02), P(g, D * 0.92, curb + 0.02), P(g, 0, curb + rise * 0.92)], up, c.map((v) => v * 0.7 * k));
      }
      // on the roof round it: four strips, bright at the curb, nothing at the far side
      const A = [[-W - 0.08, D + 0.08], [W + 0.08, D + 0.08], [W + 0.08, -D - 0.08], [-W - 0.08, -D - 0.08]], far = ([a, b]) => P(a + Math.sign(a) * e, b + Math.sign(b) * e, 0.03);
      for (let j = 0; j < 4; j++) { const a = A[j], b = A[(j + 1) % 4]; sheet([[far(a), 0], [far(b), 0], [P(...b, 0.03), 0.13 * k], [P(...a, 0.03), 0.13 * k]], c); }
    }
  } else {
    const c = LIT.warm, W = q.w - 0.12, D = q.d - 0.12, y = DECK.lift + 0.03;
    for (const line of strings(q)) for (let i = 1; i <= STRING.bulbs; i++) {
      const u = (i / (STRING.bulbs + 0.6)) * (line.length - 1), j = Math.floor(u), f = u - j, [a, b] = [line[j], line[j + 1]], [s, o, h] = a.map((v, m) => v + (b[m] - v) * f), r = 0.055, m = h - 0.07;
      for (const [a, b] of [[r, 0], [0, r]]) quad(T, [P(s - a, o - b, m), P(s, o, m - r * 1.3), P(s + a, o + b, m), P(s, o, m + r * 1.3)], up, LIT.bulb);      // (two sheets crossed, seen from both sides)
    }
    const A = [[-W, D], [0, D], [W, D], [W, 0], [W, -D], [0, -D], [-W, -D], [-W, 0]]; for (let j = 0; j < 8; j++) { const a = A[j], b = A[(j + 1) % 8], L = (p) => (p[0] && p[1] ? 0.07 : 0.12), o = T.pos.length / 3; tri(T, [P(...a, y), P(...b, y), P(0, 0, y)], up, c); [L(a), L(b), 0.2].forEach((k, i) => { for (let m = 0; m < 3; m++) T.col[(o + i) * 3 + m] = c[m] * k; }); }
  }
  return (T.idx.length - was) / 3;
}
// the same from far off: a sheet for each row of panels, the glass on its curb, a floor with a parasol
export function drawFar(T, q, roof) {
  const was = T.idx.length, P = (s, o, y) => [q.x + q.tx * s - q.tz * o, roof + y, q.z + q.tz * s + q.tx * o], N = (s, o, y) => { const l = Math.hypot(s, o, y) || 1; return [(q.tx * s - q.tz * o) / l, y / l, (q.tz * s + q.tx * o) / l]; };
  if (q.kind === 'solar') {
    const h = Math.sin(PANEL.tilt) * PANEL.l, dep = PANEL.l * Math.cos(PANEL.tilt), y0 = PANEL.foot, y1 = y0 + h, up = N(0, h, dep), c = CELL.map((v, i) => v * 0.9 + FRAME[i] * 0.1);
    for (let r = 0; r < q.rows; r++) { const f = q.d - r * (dep + PANEL.aisle), b = f - dep; quad(T, [P(-q.w, f, y0), P(q.w, f, y0), P(q.w, b, y1), P(-q.w, b, y1)], up, c); quad(T, [P(q.w, f, y0), P(-q.w, f, y0), P(-q.w, b, y1), P(q.w, b, y1)], up.map((v) => -v), WHITE); }
  } else if (q.kind === 'skylight') {
    const { w, d, curb, rise, step } = SKYLIGHT, W = w / 2, D = d / 2, c = GLASS.map((v, i) => v * 0.85 + FRAME[i] * 0.15);
    for (let i = 0; i < q.n; i++) { const s = -q.w + W + i * step, m = P(s, 0, 0); block(T, m[0], m[2], q.tx, q.tz, W + 0.07, D + 0.07, roof, roof + curb, WHITE); for (const o of [1, -1]) { quad(T, o > 0 ? [P(s - W, D, curb), P(s + W, D, curb), P(s + W, 0, curb + rise), P(s - W, 0, curb + rise)] : [P(s + W, -D, curb), P(s - W, -D, curb), P(s - W, 0, curb + rise), P(s + W, 0, curb + rise)], N(0, o * rise, D), c); const g = s + o * W; tri(T, o > 0 ? [P(g, D, curb), P(g, -D, curb), P(g, 0, curb + rise)] : [P(g, -D, curb), P(g, D, curb), P(g, 0, curb + rise)], N(o, 0, 0), GLASS); } }
  } else {
    const [ts, to] = poleOf(q), m = P(0, 0, 0), y = DECK.lift + DECK.rail; block(T, m[0], m[2], q.tx, q.tz, q.w, q.d, roof, roof + DECK.lift, WOOD); cone(T, P, N, ts, to, 1.35, DECK.lift + 1.95, DECK.lift + 2.4, CLOTH[Math.floor(q.k * 97) % CLOTH.length], 8, true);
    const W = q.w - 0.05, D = q.d - 0.05; for (const [a, b] of [[[-W, D], [W, D]], [[W, D], [W, -D]], [[-W, -D], [-W, D]]]) quad(T, [P(...a, y - 0.05), P(...b, y - 0.05), P(...b, y), P(...a, y)], N(a[1] === b[1] ? 0 : Math.sign(a[0]), a[1] === b[1] ? 1 : 0, 0), IRON);
  }
  return (T.idx.length - was) / 3;
}
function tri(T, p, n, c) { const o = T.pos.length / 3; for (const q of p) { T.pos.push(...q); T.nor.push(...n); T.col.push(...c); } T.idx.push(o, o + 1, o + 2); }
// striped: every other cloth panel is pale; and it has an underside
function cone(T, P, N, s, o, r, y0, y1, c, n, striped = false) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, m = (a + b) / 2, h = y1 - y0, A = P(s + Math.cos(a) * r, o + Math.sin(a) * r, y0), B = P(s + Math.cos(b) * r, o + Math.sin(b) * r, y0), C = P(s, o, y1), v = N(Math.cos(m) * h, Math.sin(m) * h, r), k = striped ? 1 : 0.8 + 0.3 * (i % 2), col = striped && i % 2 ? [0.6, 0.57, 0.5] : c.map((q) => q * k);
    tri(T, [B, A, C], v, col); if (striped) tri(T, [A, B, C], v.map((q) => -q), col.map((q) => q * 0.6));
  }
}
