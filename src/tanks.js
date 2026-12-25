// The wooden water tanks on New York's roofs: which buildings carry one, where it stands, and its shape as plain
// numbers (tests/tanks.accuracy.test.js). City pressure lifts water about six floors, so anything taller has its own
// tank up top; the tallest towers keep theirs behind walls.
import { pick } from './facade.js';

export const TANK = { r: 1.8, h: 3.7, lift: 2.7, low: 18, high: 75, share: 0.7, close: 130, reach: 520, most: 260 };   // meters as built; floors that have one; how many of them; how near the middle of a park they get their hoops and ladders; how far out, and how many, are drawn past the park
export const isTankTown = (lat, lon) => lat > 40.57 && lat < 40.91 && lon > -74.04 && lon < -73.75;
// (x, z) is inside the ring and at least r meters from its edges
export function clear(ring, x, z, r) {
  let inside = false; for (let i = 0, n = ring.length; i < n; i++) {
    const a = ring[i], c = ring[(i + 1) % n], dx = c.x - a.x, dz = c.z - a.z, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l));
    if ((a.z > z) !== (c.z > z) && x < (dx * (z - a.z)) / dz + a.x) inside = !inside; if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < r) return false;
  }
  return inside;
}
// b: { id, h, kind }, ring: its outline [{ x, z }]; roof: how high it is. -> { x, y, z, s (size), yaw, tone } or null
export function tankOn(b, ring, roof) {
  const tall = b.h - (b.h0 || 0); if (b.h < TANK.low || b.h > TANK.high || tall < 9 || pick(b.id, 41) > TANK.share || /^(church|cathedral|temple|mosque|stadium|parking|garage|hangar|industrial|school|house|detached|terrace)$/.test(b.kind || '')) return null;
  const s = 0.78 + 0.4 * pick(b.id, 42), need = TANK.r * s + 0.9, n = ring.length; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, long = 0, yaw = 0;
  for (let i = 0; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n], l = Math.hypot(q.x - p.x, q.z - p.z); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); if (l > long) { long = l; yaw = Math.atan2(q.x - p.x, q.z - p.z); } }
  if (x1 - x0 < need * 2 || z1 - z0 < need * 2) return null;
  for (let k = 0; k < 10; k++) { const x = x0 + pick(b.id * 5 + k, 43) * (x1 - x0), z = z0 + pick(b.id * 5 + k, 44) * (z1 - z0); if (clear(ring, x, z, need)) return { x, y: roof, z, s, yaw, tone: pick(b.id, 45), r: TANK.r * s, h: (TANK.lift + TANK.h * 1.3) * s }; }
  return null;
}

// The shape, standing on y = 0. far: the outline only, for past the park
export function tankShape(far = false) {
  const T = { pos: [], nor: [], col: [], idx: [] }, { r, h, lift } = TANK, N = far ? 8 : 16, wood = [0.33, 0.235, 0.16], dark = [0.05, 0.05, 0.055], steel = [0.12, 0.115, 0.115], top = [0.2, 0.17, 0.145];
  const face = (p, n, c) => { const o = T.pos.length / 3; for (const q of p) { T.pos.push(...q); T.nor.push(...n); T.col.push(...c); } for (let i = 2; i < p.length; i++) T.idx.push(o, o + i - 1, o + i); };
  const ang = (i) => (i / N) * Math.PI * 2, at = (i, q, y) => [Math.sin(ang(i)) * q, y, Math.cos(ang(i)) * q], out = (i, up = 0) => { const k = Math.hypot(1, up); return [Math.sin(ang(i + 0.5)) / k, up / k, Math.cos(ang(i + 0.5)) / k]; };
  const ring = (q0, y0, q1, y1, c, up = 0) => { for (let i = 0; i < N; i++) face([at(i, q0, y0), at(i + 1, q0, y0), at(i + 1, q1, y1), at(i, q1, y1)], out(i, up), typeof c === 'function' ? c(i) : c); };
  // staves, each its own weathered shade, a little wider at the foot; iron hoops closer together lower down, where the water pushes harder
  ring(r, lift, r * 0.95, lift + h, (i) => { const k = 0.82 + 0.36 * pick(i, 46); return wood.map((v) => v * k); });
  if (!far) for (const f of [0.05, 0.17, 0.31, 0.48, 0.7, 0.93]) { const y = lift + h * f, q = r * (1 - 0.05 * f) + 0.025; ring(q, y - 0.035, q, y + 0.035, dark); }
  // the cone on top, out past the staves, and the underside of its edge
  const eave = lift + h - 0.06, tip = lift + h * 1.3; for (let i = 0; i < N; i++) { const k = 0.85 + 0.3 * pick(i, 47); face([at(i, r * 1.08, eave), at(i + 1, r * 1.08, eave), [0, tip, 0]], out(i, r / (tip - eave)), top.map((v) => v * k)); if (!far) face([at(i + 1, r * 1.08, eave), at(i, r * 1.08, eave), at(i, r * 0.9, eave), at(i + 1, r * 0.9, eave)], [0, -1, 0], top.map((v) => v * 0.6)); }
  // what it stands on: beams under the staves, four legs, a cross on every side
  const box = (x, y, z, sx, sy, sz, c) => { for (const [n, u, v] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) { const S = [sx / 2, sy / 2, sz / 2], q = (a, b) => [0, 1, 2].map((k) => [x, y, z][k] + (n[k] + u[k] * a + v[k] * b) * S[k]); face([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], n, c); } };
  const w = r * 0.72; box(0, lift - 0.1, 0, r * 2, 0.2, r * 2, wood.map((v) => v * 0.6)); if (!far) for (const k of [-1, 1]) box(k * w, lift - 0.32, 0, 0.16, 0.24, r * 2.1, steel);
  const bar = (a, b, wide) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], flat = Math.hypot(d[0], d[2]) || 1, s = wide / 2, n = [-d[2] / flat, 0, d[0] / flat]; face([[a[0], a[1] - s, a[2]], [b[0], b[1] - s, b[2]], [b[0], b[1] + s, b[2]], [a[0], a[1] + s, a[2]]], n, steel); };
  for (const a of [-1, 1]) for (const c of [-1, 1]) box(a * w, (lift - 0.2) / 2, c * w, 0.18, lift - 0.2, 0.18, steel);
  for (const [a, c] of [[[-w, -w], [w, -w]], [[w, -w], [w, w]], [[w, w], [-w, w]], [[-w, w], [-w, -w]]]) { bar([a[0], 0.15, a[1]], [c[0], lift - 0.35, c[1]], 0.1); bar([a[0], lift - 0.35, a[1]], [c[0], 0.15, c[1]], 0.1); }
  // the pipe down the middle, and a ladder up one side
  box(0, (lift - 0.2) / 2, 0, 0.3, lift - 0.2, 0.3, top); if (far) return T;
  for (const k of [-0.2, 0.2]) box(k, (lift + h) / 2, r + 0.12, 0.05, lift + h, 0.05, dark); for (let y = 0.4; y < lift + h; y += 0.42) face([[-0.2, y - 0.025, r + 0.12], [0.2, y - 0.025, r + 0.12], [0.2, y + 0.025, r + 0.12], [-0.2, y + 0.025, r + 0.12]], [0, 0, 1], dark);
  return T;
}
