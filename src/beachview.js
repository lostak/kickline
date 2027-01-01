// What stands on the sand (beach.js): parasols, towels, low chairs, cool boxes, boards, sand castles and the lifeguards' towers, built like everything
// else people put out (dressview.js). Fetched only where there is a beach. +z looks to the sea.
import { alsoDraw } from './dressview.js';

const BEACHY = [[0.55, 0.035, 0.03], [0.02, 0.17, 0.36], [0.68, 0.42, 0.02], [0.02, 0.3, 0.26], [0.62, 0.16, 0.03], [0.6, 0.1, 0.2], [0.1, 0.34, 0.08]];      // parasols, towels, chairs
const WOOD = [0.3, 0.19, 0.1], shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k], pick = (list, k) => list[Math.floor((((k % 1) + 1) % 1) * list.length)];
// the top half of a ball
const dome = (P, x, y, z, r, col) => { const n = 8, V = [], F = []; [[1, 0], [0.92, 0.38], [0.7, 0.71], [0.38, 0.92]].forEach(([k, h]) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; V.push([[x + Math.cos(a) * k * r, y + h * r, z + Math.sin(a) * k * r], [Math.cos(a) * k, h, Math.sin(a) * k], i % 4 < 2 ? col : [0.75, 0.74, 0.7]]); } }); for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; F.push([a, a + n, b], [b, a + n, b + n]); } V.push([[x, y + r, z], [0, 1, 0], col]); for (let i = 0; i < n; i++) F.push([3 * n + i, 4 * n, 3 * n + (i + 1) % n]); P.skin(V, F); };
export const BEACH_DRAW = {
  parasol(P, k) {
    const a = pick(BEACHY, k * 7.7), b = k * 11 % 1 < 0.7 ? [0.78, 0.76, 0.7] : pick(BEACHY, k * 7.7 + 0.34), lean = 0.12, n = 8, top = 2.16, R = 1.08, eave = 1.78, cx = lean * 1.9; P.strut([0, 0, 0], [cx, top, 0], 0.045, [0.6, 0.58, 0.54]);
    const at = (i) => { const t = (i / n) * 6.2832; return [cx + Math.cos(t) * R, eave - Math.cos(t) * R * lean, Math.sin(t) * R]; };
    for (let i = 0; i < n; i++) { const A = at(i), B = at(i + 1), m = ((i + 0.5) / n) * 6.2832, col = i % 2 ? a : b, N = [Math.cos(m) * 0.33 + lean, 0.94, Math.sin(m) * 0.33], tip = [cx, top, 0], drop = (p) => [p[0], p[1] - 0.13, p[2]]; P.face([B, A, tip], N, col); P.face([A, B, tip], N.map((v) => -v), shade(col, 0.55)); P.face([drop(B), drop(A), A, B], [Math.cos(m), 0, Math.sin(m)], shade(col, 0.9)); P.face([drop(A), drop(B), B, A], [-Math.cos(m), 0, -Math.sin(m)], shade(col, 0.55)); }
  },
  towel(P, k) { const a = pick(BEACHY, k * 5.3), b = k * 17 % 1 < 0.5 ? [0.74, 0.72, 0.66] : pick(BEACHY, k * 5.3 + 0.5), n = 1 + Math.floor((k * 29) % 1 * 3) * 2; P.box(0, 0, 0, 0.92, 0.025, 1.85, a); for (let i = 0; i < n; i++) P.box(0, 0.002, (i - (n - 1) / 2) * (1.5 / n), 0.921, 0.025, 0.5 / n, b); if (k * 41 % 1 < 0.3) P.box(0.1, 0.02, -0.7, 0.34, 0.2, 0.2, pick(BEACHY, k * 23)); },
  beachchair(P, k) {
    const c = pick(BEACHY, k * 9.1), w = 0.27; for (const s of [-1, 1]) { P.box(s * w, 0, 0.2, 0.03, 0.44, 0.03, WOOD); P.box(s * w, 0, -0.24, 0.03, 0.44, 0.03, WOOD); P.box(s * w, 0.41, -0.02, 0.03, 0.03, 0.5, WOOD); P.box(s * w, 0.6, -0.06, 0.05, 0.025, 0.44, WOOD); P.box(s * w, 0.44, 0.14, 0.025, 0.16, 0.025, WOOD); }
    P.box(0, 0.415, -0.02, 0.5, 0.02, 0.46, c, { under: true }); for (const d of [1, -1]) P.face([[-0.25 * d, 0.42, -0.22], [0.25 * d, 0.42, -0.22], [0.25 * d, 0.98, -0.44], [-0.25 * d, 0.98, -0.44]], [0, 0.36 * d, 0.93 * d], d > 0 ? c : shade(c, 0.7));
  },
  coolbox(P, k) { const c = pick(BEACHY, k * 3.7); P.box(0, 0, 0, 0.5, 0.28, 0.32, c); P.box(0, 0.28, 0, 0.52, 0.07, 0.34, [0.76, 0.75, 0.72]); if (k < 0.4) dome(P, 0.5, 0.04, 0.25, 0.14, pick(BEACHY, k * 31)); },
  surfboard(P, k) {
    const a = pick([[0.78, 0.76, 0.7], [0.7, 0.5, 0.12], [0.1, 0.4, 0.5], [0.72, 0.68, 0.5]], k * 5), b = pick(BEACHY, k * 19), W = [[0, 0.17], [0.3, 0.235], [0.9, 0.262], [1.35, 0.23], [1.68, 0.14], [1.86, 0.03]]; for (const s of [1, -1]) for (let i = 0; i + 1 < W.length; i++) { const [y, w] = W[i], [Y, V] = W[i + 1], z = (q) => q * 0.1 + s * 0.022; P.face([[-w * s, y, z(y)], [w * s, y, z(y)], [V * s, Y, z(Y)], [-V * s, Y, z(Y)]], [0, -0.1 * s, s], a); P.face([[-0.05 * s, y, z(y) + s * 0.003], [0.05 * s, y, z(y) + s * 0.003], [Math.min(V, 0.05) * s, Y, z(Y) + s * 0.003], [-Math.min(V, 0.05) * s, Y, z(Y) + s * 0.003]], [0, -0.1 * s, s], b); }
  },
  sandcastle(P, k) { const c = [0.5, 0.39, 0.24]; P.drum(0, 0, 0, 0.44, 0.12, c, 10, 0.36); P.drum(0, 0.12, 0, 0.15, 0.2, c, 8, 0.12); for (let i = 0; i < 4; i++) { const a = i * 1.571 + k; P.drum(Math.cos(a) * 0.27, 0.11, Math.sin(a) * 0.27, 0.09, 0.15, c, 7, 0.07); } P.box(0, 0.32, 0, 0.012, 0.2, 0.012, WOOD); P.box(0.05, 0.45, 0, 0.1, 0.06, 0.006, pick(BEACHY, k * 7)); P.drum(0.6, 0, 0.1, 0.09, 0.16, pick(BEACHY, k * 13), 8, 0.11); },
  guardtower(P, k) {      // a hut on legs with a deck round it, a ramp at the back, and a rescue board on the rail
    const wall = pick([[0.16, 0.45, 0.52], [0.66, 0.64, 0.58], [0.62, 0.42, 0.06]], k * 3.3), red = [0.5, 0.03, 0.02], white = [0.72, 0.7, 0.66], deck = [0.3, 0.2, 0.11], y = 1.42; for (const a of [-1.15, 1.15]) for (const b of [-1.15, 1.15]) P.box(a, 0, b, 0.14, y, 0.14, WOOD); P.box(0, 0.7, 1.15, 2.3, 0.08, 0.05, WOOD); P.box(0, 0.7, -1.15, 2.3, 0.08, 0.05, WOOD);
    P.box(0, y, 0, 2.6, 0.1, 2.6, deck, { under: true }); const f = y + 0.1; P.box(0, f, -0.3, 1.8, 0.85, 1.7, wall); for (const s of [-1, 1]) { P.box(s * 0.86, f + 0.85, 0.5, 0.08, 1.05, 0.08, wall); P.box(s * 0.86, f + 0.85, -1.1, 0.08, 1.05, 0.08, wall); } P.box(0, f + 0.85, -0.3, 1.62, 1.0, 1.52, [0.02, 0.035, 0.045]); P.box(0, f + 1.86, -0.25, 2.3, 0.09, 2.3, white, { under: true, tilt: 0.1 }); P.box(0, f + 0.3, 0.57, 0.5, 0.24, 0.02, red); P.box(0, f + 0.36, 0.575, 0.34, 0.07, 0.022, white); P.box(0, f + 0.27, 0.575, 0.07, 0.25, 0.022, white);
    for (const s of [-1, 1]) { for (const b of [-1.25, 0, 1.25]) P.box(s * 1.25, f, b, 0.06, 0.95, 0.06, white); P.box(s * 1.25, f + 0.92, 0, 0.07, 0.06, 2.56, white); P.box(s * 1.25, f + 0.45, 0, 0.05, 0.05, 2.5, white); } P.box(0, f + 0.92, 1.25, 2.5, 0.06, 0.07, white); P.box(0, f + 0.45, 1.25, 2.5, 0.05, 0.05, white);
    const n = 7; for (let i = 0; i < n; i++) P.box(0, 0, -1.3 - (i + 0.5) * 0.36, 0.9, (y + 0.06) * (1 - (i + 1) / (n + 0.5)) + 0.02, 0.36, deck); P.box(1.0, f + 1.9, -1.2, 0.05, 1.3, 0.05, white); P.box(1.3, f + 2.75, -1.2, 0.58, 0.38, 0.012, red, {}); P.box(1.3, f + 2.75, -1.2, 0.585, 0.19, 0.016, [0.75, 0.5, 0.03]); P.box(-1.31, f + 0.28, 0.1, 0.05, 0.42, 1.9, red);
  },
};
alsoDraw(BEACH_DRAW);
