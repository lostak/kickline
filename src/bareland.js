// The land without what stands on it. Over most of the world the height tiles come from radar and photos taken from above (SRTM, EU-DEM, ArcticDEM): they
// measured the roofs and the treetops, 30 m across, with some meters of noise. Komazawa in flat Tokyo stood on a mound seven meters high, the
// trees of its park. So where the tiles are of that kind: bumps no wider than a wood or a block come off, the rest is smoothed, the more the flatter
// the country is. North America, England, Norway, Austria, New Zealand are measured to the ground: left as they are. Pure (tests/bareland.accuracy.test.js).

export const BARE = {
  wide: 72,              // m: a bump narrower than twice this is something that stands there ...
  high: 11, soft: 7,     // ... if it is no higher than this (m); beyond it is a hill, coming back over so many more
  flat: 14, hilly: 55,   // m from low to high within a few hundred meters: flat country, hill country
  blur: [46, 13],        // m: how far it is smoothed in the one and in the other
  grid: 8,               // m it is worked out in
};
// Where the tiles hold the ground itself (the sources of elevation-tiles-prod, read off the tiles on Jan 1 2027): [south, north, west, east]
const GROUND = [[24, 50.5, -128, -52], [51, 72, -170, -129.9], [18.5, 22.6, -161, -154], [14.5, 32.8, -118, -86.6], [49.8, 55.7, -6.4, 1.9], [57.8, 71.3, 4.4, 11.9], [63.5, 71.3, 11.9, 31.2], [46.9, 48.8, 12.6, 17.1], [46.6, 47.5, 9.6, 12.6], [-47.5, -34, 166, 179]];
/** Do the height tiles show roofs and trees here? */
export const seenFromAbove = (lat, lon) => !GROUND.some(([s, n, w, e]) => lat >= s && lat <= n && lon >= w && lon <= e);

// the least (or with s = -1 the greatest) within r cells, along rows then columns: a square as wide as 2r + 1
function least(v, n, r, s = 1) {
  const t = new Float32Array(n * n), o = new Float32Array(n * n), q = new Int32Array(n), go = (from, to, at) => { for (let j = 0; j < n; j++) { let a = 0, b = 0; for (let i = 0; i < n + r; i++) { if (i < n) { const x = from[at(i, j)] * s; while (b > a && from[at(q[b - 1], j)] * s >= x) b--; q[b++] = i; } const c = i - r; if (c < 0) continue; while (q[a] < c - r) a++; to[at(c, j)] = from[at(q[a], j)]; } } };
  go(v, t, (i, j) => j * n + i); go(t, o, (i, j) => i * n + j); return o;
}
// three box blurs: as good as a bell sigma cells wide
function blur(v, n, sigma) {
  const r = Math.max(0, Math.round(sigma)); if (!r) return v; let a = v, b = new Float32Array(n * n); const go = (from, to, at) => { for (let j = 0; j < n; j++) { const V = (i) => from[at(i < 0 ? 0 : i >= n ? n - 1 : i, j)]; let s = 0; for (let i = -r; i <= r; i++) s += V(i); for (let i = 0; i < n; i++) { to[at(i, j)] = s / (2 * r + 1); s += V(i + r + 1) - V(i - r); } } };
  for (let k = 0; k < 3; k++) { const c = new Float32Array(n * n); go(a, b, (i, j) => j * n + i); go(b, c, (i, j) => i * n + j); a = c; } return a;
}
/** How much it goes up and down, m, the odd spike left out */
export function reliefOf(v) { const s = Float32Array.from(v).sort(); return s[Math.floor(s.length * 0.97)] - s[Math.floor(s.length * 0.03)]; }

/** heights (n x n, `step` m apart, changed in place) to the land under what stands on it */
export function bareLand(heights, n, step) {
  const size = (n - 1) * step, m = Math.max(3, Math.round(size / BARE.grid) + 1), g = size / (m - 1), look = (v, N, d, x, z) => { const u = Math.min(N - 1.0001, Math.max(0, x / d)), w = Math.min(N - 1.0001, Math.max(0, z / d)), i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, k = j * N + i; return (v[k] * (1 - a) + v[k + 1] * a) * (1 - b) + (v[k + N] * (1 - a) + v[k + N + 1] * a) * b; };
  // (beyond the edge it goes on as at the edge: pad by mirroring, or everything near the rim sinks to the lowest there)
  const pad = Math.ceil((BARE.wide * 2) / g), M = m + 2 * pad, V = new Float32Array(M * M), fold = (i) => { const p = 2 * (m - 1); i = ((i % p) + p) % p; return i < m ? i : p - i; }; const at = new Float32Array(m * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) at[j * m + i] = look(heights, n, step, i * g, j * g); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) V[j * M + i] = at[fold(j - pad) * m + fold(i - pad)];
  const S = blur(V, M, 16 / g / 1.2), r = Math.round(BARE.wide / g), low = least(least(S, M, r), M, r, -1), T = blur(low, M, r / 3);
  // what stands out of the land under it, and how much of that is a hill
  const G = new Float32Array(M * M); for (let k = 0; k < G.length; k++) { const up = Math.max(0, S[k] - T[k]), t = Math.min(1, Math.max(0, (up - BARE.high) / BARE.soft)); G[k] = S[k] - up * (1 - t * t * (3 - 2 * t)); }
  const t = Math.min(1, Math.max(0, (reliefOf(at) - BARE.flat) / (BARE.hilly - BARE.flat))), B = blur(G, M, (BARE.blur[0] + (BARE.blur[1] - BARE.blur[0]) * t) / g / 1.2);
  const out = new Float32Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) out[j * m + i] = B[(j + pad) * M + i + pad];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) heights[j * n + i] = look(out, m, g, i * step, j * step); return heights;
}
