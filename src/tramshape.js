// A tram as it is built: an end with a rounded nose and a raked windscreen, and the parts between, low over the street, glass
// almost from end to end, a door in every other part, and bellows where they bend. trainview.js draws them (fetched with it);
// each city's in its own color. tests/trams.accuracy.test.js.
import { KINDS } from './trains.js';
import { Shape } from './matsuri.js';

/** The color the trams of a city wear, and the one of their belt (by where it is: generic, no operator's marks) */
const CITY = [[52.2, 52.8, 12.9, 13.9, '#f2c21a', '#2a2b2d'], [44.6, 45.1, -0.9, -0.3, '#d9dde0', '#5b6a78'], [45.2, 45.8, -123.1, -122.2, '#e9edf0', '#1f5fa8'], [59.7, 60.05, 10.4, 11.1, '#a9cfe6', '#2f5f93'], [49.9, 50.25, 14.1, 14.8, '#b9242c', '#ece6d4'], [60, 60.4, 24.5, 25.4, '#1f8a4c', '#f0e6b4'], [51.8, 52, 4.1, 4.7, '#f0f1ec', '#2f9a4b'], [37.6, 37.9, -122.6, -122.2, '#c9ced1', '#b5372f'], [-38.1, -37.6, 144.6, 145.4, '#f1f1ec', '#6fae3c'], [47.2, 47.5, 8.3, 8.8, '#f4f5f2', '#1e56a5']];
const ANY = [['#eceae2', '#b5372f'], ['#e9edf0', '#2b6f8f'], ['#f0ead6', '#2e7d5b']];
export function tramPaint(lat = 0, lon = 0) { const q = CITY.find(([a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d); return q ? [q[4], q[5]] : ANY[Math.abs(Math.round(lat * 7 + lon * 3)) % ANY.length]; }

const SIDE = (W, f, top) => [[W - 0.03, f - 0.18], [W, f + 0.3], [W, f + 0.66], [W - 0.01, 2.44], [W - 0.03, 2.72], [W - 0.14, 2.98], [W - 0.42, 3.14], [0, top]];
/** One part, its middle at 0 on the rails, along z; an end has its nose at +z. { solid, lit: the windows } */
export function tramShape(role = 'mid', [body, belt] = ANY[0], T = KINDS.tram) {
  const S = new Shape(), G = new Shape(), L = T.len / 2, W = T.wide / 2, f = T.floor, top = 3.2, dark = '#17191c', roof = '#a7abad', P = SIDE(W, f, top), skin = [belt, body, dark, body, body, roof, roof], end = role === 'end', z1 = end ? L - 1.75 : L, GLASS = [1, 0.95, 0.84];
  const out = (to, q, c, n) => { const u = q[1].map((v, i) => v - q[0][i]), w = q[2].map((v, i) => v - q[0][i]), k = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2]; to.face(k < 0 ? [q[0], q[3], q[2], q[1]] : q, c); };
  for (const s of [1, -1]) for (let i = 1; i < P.length; i++) { const [a, ya] = P[i - 1], [b, yb] = P[i]; out(S, [[s * a, ya, z1], [s * a, ya, -L], [s * b, yb, -L], [s * b, yb, z1]], skin[i - 1], [s, i > 4 ? 1 : 0, 0]); }
  // the glass in the dark band: panes with a post between, a door with two leaves to the floor
  const pane = (s, a, b, lo, hi) => out(G, [[s * (W + 0.008), lo, a], [s * (W + 0.008), lo, b], [s * (W - 0.002), hi, b], [s * (W - 0.002), hi, a]], GLASS, [s, 0, 0]), leaf = (s, a, b) => { out(S, [[s * (W + 0.012), f - 0.02, a], [s * (W + 0.012), f - 0.02, b], [s * (W + 0.004), 2.5, b], [s * (W + 0.004), 2.5, a]], belt, [s, 0, 0]); out(G, [[s * (W + 0.018), f + 0.24, a + 0.1], [s * (W + 0.018), f + 0.24, b - 0.1], [s * (W + 0.01), 2.38, b - 0.1], [s * (W + 0.01), 2.38, a + 0.1]], GLASS, [s, 0, 0]); };
  const door = end ? -0.55 : 0, from = -L + 0.16, to = z1 - 0.06; for (const s of [1, -1]) { leaf(s, door - 0.68, door - 0.01); leaf(s, door + 0.01, door + 0.68); for (const [a, b] of [[from, door - 0.76], [door + 0.76, to]]) { const n = Math.max(1, Math.round((b - a) / 1.15)), w = (b - a) / n; for (let i = 0; i < n; i++) if (w > 0.3) pane(s, a + i * w + 0.03, a + (i + 1) * w - 0.03, f + 0.74, 2.38); } }
  if (end) {
    // the nose: the side's outline carried round to the middle, leaning back from the belt up
    const A = [0, 0.3, 0.62, 0.95, 1.24, Math.PI / 2], front = (y) => L - 0.06 * Math.max(0, f + 0.3 - y) - 0.98 * Math.max(0, (y - 1.02) / 2.2) ** 1.25, at = ([x, y], a) => [x * Math.cos(a) ** 0.62, y, z1 + (front(y) - z1) * Math.sin(a) ** 0.8];
    for (const s of [1, -1]) for (let i = 1; i < P.length; i++) for (let k = 1; k < A.length; k++) { const q = [at(P[i - 1], A[k - 1]), at(P[i - 1], A[k]), at(P[i], A[k]), at(P[i], A[k - 1])].map(([x, y, z]) => [s * x, y, z]); out(S, q, i === 3 || (i === 4 && k > 2) ? dark : skin[i - 1], [s * Math.cos(A[k] - 0.15), i > 5 ? 1.5 : 0.15, Math.sin(A[k] - 0.15) + 0.05]); }
    // the line it runs on, over the windscreen, and two lamps in the belt
    const y = 2.62, z = front(y) + 0.015; out(G, [[-0.52, y - 0.1, z + 0.035], [0.52, y - 0.1, z + 0.035], [0.52, y + 0.1, z - 0.05], [-0.52, y + 0.1, z - 0.05]], [1.5, 1.05, 0.35], [0, 0, 1]);
  } else S.face([[W - 0.03, f - 0.18, L], [W, 2.7, L], [-W, 2.7, L], [-W + 0.03, f - 0.18, L]], dark);
  S.face([[-W + 0.03, f - 0.18, -L], [-W, 2.7, -L], [W, 2.7, -L], [W - 0.03, f - 0.18, -L]], dark);
  // the bellows to the next part (half each), wheels behind the skirt, what sits on the roof
  for (const e of end ? [-1] : [1, -1]) { const a = e * L, b = e * (L + T.gap / 2 + 0.05); S.box(-W + 0.14, W - 0.14, f + 0.05, 2.9, Math.min(a, b), Math.max(a, b), '#2b2d30'); }
  S.box(-W + 0.2, W - 0.2, 0.12, f - 0.1, -L + 0.3, (end ? L - 0.9 : L - 0.3), '#232527', { top: false, bottom: true }); if (!end || true) for (const z of [-0.9, 0.9]) for (const x of [-0.72, 0.72]) S.box(x - 0.06, x + 0.06, 0, 0.52, z - 0.28, z + 0.28, '#55585c');
  S.box(-0.72, 0.72, top - 0.1, top + 0.2, -L + 0.7, end ? L - 2.6 : L - 0.7, '#8b9093'); if (role === 'mid') S.box(-0.5, 0.5, top + 0.2, top + 0.26, -1.1, 1.1, '#6d7275');
  return { solid: S, lit: G };
}
