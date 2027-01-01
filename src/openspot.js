// Where a plaza goes when the map has only a pin for the skatepark (Jan 1 2027). It used to be laid right on the pin,
// and where that is beside a house or on a street you started on a roof, or in the traffic. Now it takes the nearest open
// ground, a little smaller where a whole one has no room (between two streets under a bridge). Pure: place.js asks.
export const SPOT = { far: 46, cell: 2, step: 2, fine: 0.02, room: 1.5, road: 0.6, mind: 400, sizes: [[1, 1, 0], [0.9, 0.72, 14], [0.75, 0.57, 24]] };      // m; fine: this much of it under a house or a street can stay; mind: m it would go to be rid of all of it; sizes: of its length and its width, and the m it would rather go than be that small

const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
const segD2 = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l)); return (a.x + dx * t - x) ** 2 + (a.z + dz * t - z) ** 2; };

// w x d: how big it is; houses: rings; roads: { pts, hw }. -> { x, z, w, d (its size along x and z), share (of it that is taken, there) }
export function openSpot(w, d, houses, roads = []) {
  const S = SPOT, half = S.far + Math.max(w, d) / 2 + S.room + S.cell, n = Math.ceil((2 * half) / S.cell), A = new Float32Array((n + 1) * (n + 1)), at = (i) => -half + (i + 0.5) * S.cell, cell = new Float32Array(n * n);
  const span = (lo, hi) => [Math.max(0, Math.floor((lo + half) / S.cell) - 1), Math.min(n - 1, Math.ceil((hi + half) / S.cell))];
  const over = (p, pad, hit, v) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const q of p) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); } const [i0, i1] = span(x0 - pad, x1 + pad), [k0, k1] = span(z0 - pad, z1 + pad); for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) if (cell[k * n + i] < v && hit(at(i), at(k))) cell[k * n + i] = v; };
  for (const p of houses) if (p.length > 2) over(p, 0, (x, z) => inPoly(x, z, p), 1);
  for (const r of roads) for (let j = 1; j < r.pts.length; j++) over([r.pts[j - 1], r.pts[j]], r.hw, (x, z) => segD2(x, z, r.pts[j - 1], r.pts[j]) < r.hw * r.hw, S.road);
  for (let k = 0; k < n; k++) for (let i = 0, row = 0; i < n; i++) { row += cell[k * n + i]; A[(k + 1) * (n + 1) + i + 1] = A[k * (n + 1) + i + 1] + row; }
  const taken = (x, z, a, b) => { const i0 = Math.round((x - a / 2 + half) / S.cell), i1 = Math.round((x + a / 2 + half) / S.cell), k0 = Math.round((z - b / 2 + half) / S.cell), k1 = Math.round((z + b / 2 + half) / S.cell), N = n + 1; return (A[k1 * N + i1] - A[k0 * N + i1] - A[k1 * N + i0] + A[k0 * N + i0]) / ((i1 - i0) * (k1 - k0)); };
  const here = taken(0, 0, w, d); if (here <= S.fine) return { x: 0, z: 0, w, d, share: here };
  let best = null, m = Math.floor(S.far / S.step);
  for (let k = -m; k <= m; k++) for (let i = -m; i <= m; i++) { const x = i * S.step, z = k * S.step, far = Math.hypot(x, z); if (far > S.far || (best && far >= best.cost)) continue; for (const [kw, kd, less] of S.sizes) for (const turned of [false, true]) { const a = turned ? d * kd : w * kw, b = turned ? w * kw : d * kd, share = taken(x, z, a + 2 * S.room, b + 2 * S.room), cost = share * S.mind + far + less + (turned ? 1 : 0); if (!best || cost < best.cost) best = { x, z, w: a, d: b, cost }; } }
  return { x: best.x, z: best.z, w: best.w, d: best.d, share: taken(best.x, best.z, best.w, best.d) };
}
