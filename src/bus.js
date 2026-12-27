// City buses: which of the moving things is one, where they stop, and their shape as plain numbers. drive.js drives them,
// trafficview.js draws them, dressing.js puts the stops on the sidewalk. Pure (tests/bus.accuracy.test.js).
import { pxToLon, pxToLat } from './geo.js';
import { pick } from './facade.js';

export const BUS = { len: 11.2, wid: 2.5, h: 3.05, lamp: [0.82, 1.05], every: 12, first: 5, room: 2.75, dwell: 6, most: 3 };   // meters; one in `every` cars, from number `first`; room: the lane it needs; dwell: s at a stop; most: drawn at once
// Everybody in a session numbers the cars the same way, so the number alone says it is a bus
export const isBus = (i) => i % BUS.every === BUS.first;
export const busLook = (temper) => ({ kind: 'bus', bus: true, len: BUS.len, wid: BUS.wid, h: BUS.h, suv: false, colour: '#ffffff', temper: 0.72 + 0.12 * temper });
// may a bus go down this street? (drive.js: `room` is what its lane has between the parked cars and the middle)
export const busStreet = (arc) => arc.major && arc.room >= BUS.room;

// The bus stops the map knows (the tiles' `poi` layer, like the shops): [{ x, z, name }], each once
export function stopsFromTiles(tiles, frame, R = 420) {
  const out = [];
  for (const t of tiles || []) {
    const L = t.layers && t.layers.poi; if (!L) continue; const E = L.extent;
    for (const f of L.features) {
      if (f.props.class !== 'bus' || !/^(bus_stop|bus|)$/.test(f.props.subclass || '')) continue; const p = f.type === 1 && f.rings[0] && f.rings[0][0]; if (!p || p[0] < 0 || p[1] < 0 || p[0] >= E || p[1] >= E) continue;
      const q = frame.toLocal(pxToLat((t.y + p[1] / E) * 256, t.z), pxToLon((t.x + p[0] / E) * 256, t.z)); if (Math.hypot(q.x, q.z) < R && !out.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 1)) out.push({ x: q.x, z: q.z, name: typeof f.props.name === 'string' ? f.props.name : '' });
    }
  }
  return out;
}
// the app's city has none on a map: one on each side every `apart` meters of its bigger streets
export function madeUpStops(roads, apart = 105) {
  const out = []; roads.forEach((r, k) => { if (!/^(primary|secondary|tertiary)$/.test(r.tags.highway)) return; let s = 0; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l; for (const side of [1, -1]) for (let d = apart * (0.35 + 0.2 * side + 0.3 * pick(k, 51)) - (s % apart); d < l; d += apart) if (d > 0) out.push({ x: a.x + dx * d - dz * side * (r.hw + 1), z: a.z + dz * d + dx * side * (r.hw + 1), name: '' }); s += l; } });
  return out;
}

// At a pole ({ x, z, yaw, left }, dressing.js): `out` points from the street to the walls, `go` the way the buses there drive
export const poleWay = (p) => { const ox = Math.sin(p.yaw), oz = Math.cos(p.yaw), k = p.left ? -1 : 1; return { ox, oz, gx: oz * k, gz: -ox * k }; };
// Does this parked car stand where the bus stops? (`poles`: the bus stops)
export const inBay = (c, poles) => poles.some((p) => { const ex = c.x - p.x, ez = c.z - p.z; if (Math.abs(ex) > 20 || Math.abs(ez) > 20) return false; const w = poleWay(p), a = ex * w.gx + ez * w.gz, b = -(ex * w.ox + ez * w.oz); return b > 0 && b < 3 && a > -BUS.len + 0.5 - c.len / 2 && a < 1.5 + c.len / 2; });
// Where people wait at a pole: under the shelter, if it has one, and by the curb. free(x, z): nothing stands there
export function waitSpots(p, free = () => true) {
  const w = poleWay(p), at = (back, out) => ({ x: p.x - w.gx * back + w.ox * out, z: p.z - w.gz * back + w.oz * out }), S = p.shelter == null ? [[1, 0.4], [2, 0.42]] : [[p.shelter - 0.95, 1.74], [1.2, 0.4], [p.shelter + 0.75, 1.74]];
  return S.map(([b, o]) => at(b, o)).filter((q) => free(q.x, q.z));
}
// A bus's doors (0: the front one, 1: the middle one), `out` meters from its side
export const doorAt = (b, k, out, left = false) => { const f = k ? 0 : b.len / 2 - 1.1, s = (left ? -1 : 1) * (b.wid / 2 + out); return { x: b.x + b.dx * f - b.dz * s, z: b.z + b.dz * f + b.dx * s }; };

// Where buses go and which lanes stop where: marks each arc of a road net `bus` (wide enough, and it can go on from there or
// off the map without squeezing down a side street), and gives it `stops: [s]`, the place along it where the front door is at the pole.
// poles: [{ x, z }]. left: they drive on the left there
export function busLines(net, poles, at) {
  for (const a of net.arcs) { a.stops = []; a.bus = busStreet(a); }
  for (let again = true; again;) { again = false; for (const a of net.arcs) if (a.bus && !a.to.edge && !a.to.out.some((b) => b.bus && b !== a.rev)) { a.bus = false; again = true; } }
  for (const p of poles) {
    let best = null;
    for (const a of net.arcs) { if (!a.bus) continue; const T = a.lane; for (let s = BUS.len + 1; s < T.len - 1; s += 1) { const q = at(T, s), ex = p.x - q.x, ez = p.z - q.z, d = Math.hypot(ex, ez), side = -ex * q.dz + ez * q.dx; if (d < 7 && Math.abs(ex * q.dx + ez * q.dz) < 1 && (net.left ? side < 0 : side > 0) && (!best || d < best.d)) best = { d, a, s }; } }
    if (best) { const s = Math.min(best.a.lane.len - 0.5, best.s + 1); if (!best.a.stops.some((o) => Math.abs(o - s) < 20)) best.a.stops.push(s); }
  }
  return net.arcs.reduce((n, a) => n + a.stops.length, 0);
}

// ---- the shape ----
export const LIVERY = [[0.02, 0.16, 0.42], [0.5, 0.03, 0.03], [0.02, 0.24, 0.14], [0.55, 0.26, 0.01], [0.1, 0.1, 0.32], [0.0, 0.26, 0.3]];
const DIGIT = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001010010', 8: '111101111101111', 9: '111101111001111' };
// Standing on y = 0, its front at +z. -> { body, glass }: the glass (and the number on the front) is lit from inside at night.
// line: the number it carries; paint: LIVERY; left: doors on the left, where they drive on the left
export function busShape({ line = 22, paint = LIVERY[0], left = false } = {}) {
  const make = () => ({ pos: [], nor: [], col: [], idx: [] }), body = make(), glass = make(), { len, wid, h } = BUS, W = wid / 2, L = len / 2, side = left ? 1 : -1;       // (x runs to the left of the way it drives)
  // (low: how much darker its lower corners are: a window, with the seats below and the lamps along the ceiling)
  const face = (T, p, n, c, low = 1) => { const o = T.pos.length / 3, foot = low < 1 ? Math.min(...p.map((q) => q[1])) + 0.3 : -9; for (const q of p) { const k = q[1] < foot ? low : 1; T.pos.push(q[0], q[1], q[2]); T.nor.push(n[0], n[1], n[2]); T.col.push(c[0] * k, c[1] * k, c[2] * k); } for (let i = 2; i < p.length; i++) T.idx.push(o, o + i - 1, o + i); };
  const box = (T, x, y, z, sx, sy, sz, c) => { for (const [n, u, v] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) { const S = [sx / 2, sy / 2, sz / 2], C = [x, y, z], q = (a, b) => [0, 1, 2].map((k) => C[k] + (n[k] + u[k] * a + v[k] * b) * S[k]); face(T, [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], n, c); } };
  // the hull: a slice across it, run from back to front; a skirt in the livery, white above, the roof's edges rounded off
  const white = [0.78, 0.78, 0.76], dark = [0.03, 0.032, 0.036], S = [[W - 0.04, 0.32, paint], [W, 0.45, paint], [W, 1.08, white], [W, h - 0.42, white], [W - 0.1, h - 0.2, white], [W - 0.34, h - 0.06, white], [0, h - 0.03, white]];
  // (rounded off: each corner of the slice looks the way between the two faces that meet there, but for the skirt's straight sides)
  const across = S.slice(1).map(([x1, y1], i) => { const [x0, y0] = S[i], l = Math.hypot(x1 - x0, y1 - y0); return [(y1 - y0) / l, (x0 - x1) / l]; }), turn = (i) => { const a = across[Math.max(0, i - 1)], b = across[Math.min(across.length - 1, i)], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return i < 3 ? [1, 0] : i === S.length - 1 ? [0, 1] : [x / l, y / l]; };
  for (let i = 1; i < S.length; i++) { const [x0, y0, c] = S[i - 1], [x1, y1] = S[i], [ax, ay] = turn(i - 1), [bx, by] = turn(i); for (const k of [1, -1]) { const P = [[k * x0, y0, k * L], [k * x0, y0, -k * L], [k * x1, y1, -k * L], [k * x1, y1, k * L]]; face(body, P, [k * ax, ay, 0], c); const o = body.nor.length - 6; for (const j of [0, 3]) body.nor.splice(o + j, 3, k * bx, by, 0); } }
  for (const k of [1, -1]) { const ring = [...S.map(([x, y]) => [x, y]), ...S.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; for (const [y0, y1, c] of [[0.32, 1.08, paint], [1.08, h, white]]) { const P = ring.filter(([, y]) => y >= y0 - 1e-6 && y <= y1 + 1e-6).map(([x, y]) => [x, y, k * L]); face(body, k > 0 ? P : P.reverse(), [0, 0, k], c); } }
  const wall = (T, k, z0, z1, y0, y1, c, out = 0.012, low = 1) => { const x = k * (W + out); face(T, k > 0 ? [[x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]] : [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [k, 0, 0], c, low); };
  const end = (T, k, x0, x1, y0, y1, c, out = 0.012, low = 1) => { const z = k * (L + out); face(T, k > 0 ? [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]] : [[x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]], [0, 0, k], c, low); };
  // windows down both sides with posts between them; doors on the curb side: at the front, and halfway
  const pane = [0.62, 0.66, 0.7], doors = [[L - 1.65, L - 0.4], [-0.75, 0.75]], N = 7, z0 = -L + 0.55, z1 = L - 0.45, w = (z1 - z0) / N;
  const bust = (y) => [[[-0.19, 1.27], [0.19, 1.27], [0.19, y - 0.04], [0.09, y + 0.05], [-0.09, y + 0.05], [-0.19, y - 0.04]], Array.from({ length: 8 }, (_, q) => [Math.cos(q * Math.PI / 4) * 0.095, y + 0.16 + Math.sin(q * Math.PI / 4) * 0.13])];       // shoulders, and a head over them
  // who is in: the backs of the seats, and heads and shoulders over some of them, dark against the light
  const seats = (k, a, b, n) => { for (let j = 0; j < 2; j++) { const z = a + (b - a) * (0.28 + 0.46 * j), f = pick(n * 2 + j, 54), c = [[0.09, 0.09, 0.12], [0.16, 0.07, 0.06], [0.06, 0.1, 0.12], [0.14, 0.12, 0.08]][Math.floor(f * 4)], o = 0.017; wall(glass, k, z - 0.2, z + 0.2, 1.27, 1.52, [0.05, 0.07, 0.13], o); if (pick(n * 2 + j, 55) < 0.5) { const y = 1.5 + 0.12 * f; for (const P of bust(y)) face(glass, P.map(([u, v]) => [k * (W + o + 0.003), v, z - k * u]), [k, 0, 0], c); } } };
  for (const k of [1, -1]) {
    wall(body, k, -L + 0.4, L - 0.3, 1.2, 2.42, dark, 0.006); wall(body, k, -L + 0.1, L - 0.1, 1.08, 1.16, paint, 0.008);
    for (let i = 0; i < N; i++) { const a = z0 + i * w + 0.06, b = z0 + (i + 1) * w - 0.06; if (k === side && doors.some(([p, q]) => a < q && b > p)) continue; wall(glass, k, a, b, 1.26, 2.36, pane.map((v) => v * (0.8 + 0.25 * pick(i + (k > 0 ? 9 : 0), 52))), 0.012, 0.42); seats(k, a, b, i + (k > 0 ? 9 : 0)); }
    if (k === side) for (const [p, q] of doors) { wall(body, k, p - 0.05, q + 0.05, 0.4, 2.46, dark, 0.016); const m = (p + q) / 2; for (const [a, b] of [[p, m - 0.03], [m + 0.03, q]]) wall(glass, k, a + 0.05, b - 0.05, 0.62, 2.36, pane, 0.022, 0.42); }
    // wheels, under dark arches, at the axles drive.js steers by
    for (const z of [len * 0.29, -len * 0.29]) {
      const n = 20, R = 0.48, x = k * (W + 0.02), arc = (r, xx, c, lo) => { const P = []; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2; P.push([xx, Math.max(lo, R + Math.sin(t) * r), z + Math.cos(t) * r]); } face(body, k > 0 ? P.reverse() : P, [k, 0, 0], c); };
      arc(R + 0.13, x, dark, 0.32); arc(R, x + k * 0.01, [0.016, 0.016, 0.018], 0); arc(R * 0.6, x + k * 0.02, [0.42, 0.43, 0.44], 0); arc(R * 0.5, x + k * 0.024, [0.2, 0.205, 0.21], 0); arc(R * 0.24, x + k * 0.03, [0.46, 0.47, 0.48], 0); for (let i = 0; i < n; i++) { const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2, p = (t, xx) => [xx, R + Math.sin(t) * R, z + Math.cos(t) * R], m = (t0 + t1) / 2, x1 = k * (W - 0.32), q = [p(t0, x1), p(t1, x1), p(t1, x), p(t0, x)]; face(body, k > 0 ? q.reverse() : q, [0, Math.sin(m), Math.cos(m)], [0.016, 0.016, 0.018]); }
    }
    box(body, k * (W + 0.17), 2.0, L + 0.12, 0.2, 0.42, 0.1, dark); box(body, k * (W + 0.05), 2.28, L + 0.06, 0.2, 0.05, 0.06, dark);      // mirrors
  }
  // the front: a big windshield, the number over it, lamps and a bumper; the back: a window, a grille, lamps
  end(body, 1, -W + 0.1, W - 0.1, 1.12, 2.86, dark, 0.006); end(glass, 1, -W + 0.18, W - 0.18, 1.2, 2.36, pane, 0.012, 0.35); for (const P of bust(1.62)) face(glass, P.map(([u, v]) => [(left ? -1 : 1) * (W - 0.7) + u * 1.15, v, L + 0.016]), [0, 0, 1], [0.05, 0.06, 0.1]); end(body, -1, -W + 0.35, W - 0.35, 1.5, 2.4, dark, 0.006); end(glass, -1, -W + 0.42, W - 0.42, 1.56, 2.34, pane.map((v) => v * 0.8), 0.012, 0.5);
  for (const k of [1, -1]) { end(body, k, -W + 0.06, W - 0.06, 0.32, 0.55, dark, 0.03); }
  // front lamps: two lenses in a dark cup, amber beside them; behind: red, amber and white one over the other; a plate at both ends, wipers at rest
  const round = (x, y, r, c, out) => face(body, Array.from({ length: 8 }, (_, q) => [x + Math.cos((q + 0.5) * Math.PI / 4) * r, y + Math.sin((q + 0.5) * Math.PI / 4) * r, L + out]), [0, 0, 1], c), rim = [0.36, 0.37, 0.38], lens = [0.8, 0.84, 0.86], cup = [0.035, 0.037, 0.042];
  const at = (k, m, x0, x1, y0, y1, c, out) => end(body, k, Math.min(m * x0, m * x1), Math.max(m * x0, m * x1), y0, y1, c, out);
  for (const m of [1, -1]) {
    at(1, m, W - 0.56, W - 0.08, 0.68, 0.92, cup, 0.012); for (const x of [W - 0.43, W - 0.23]) { round(m * x, 0.8, 0.088, rim, 0.016); round(m * x, 0.8, 0.066, lens, 0.02); } at(1, m, W - 0.115, W - 0.08, 0.7, 0.9, [0.5, 0.2, 0.02], 0.018);
    [[0.98, 1.2, [0.4, 0.02, 0.02]], [0.82, 0.96, [0.5, 0.2, 0.02]], [0.66, 0.8, [0.6, 0.6, 0.58]]].forEach(([y0, y1, c]) => at(-1, m, W - 0.3, W - 0.12, y0, y1, c, 0.018)); at(-1, m, W - 0.33, W - 0.09, 0.63, 1.23, dark, 0.012);
    const x = m * 0.12, X = m * 0.78, y = 1.17, z = L + 0.03, t = 0.02; face(body, m > 0 ? [[x, y - t, z], [X, y + 0.12 - t, z], [X, y + 0.12, z], [x, y, z]] : [[X, y + 0.12 - t, z], [x, y - t, z], [x, y, z], [X, y + 0.12, z]], [0, 0, 1], [0.012, 0.012, 0.014]);
  }
  for (const k of [1, -1]) { end(body, k, -0.26, 0.26, 0.375, 0.495, [0.68, 0.69, 0.7], 0.034); end(body, k, -0.17, 0.17, 0.395, 0.455, [0.2, 0.22, 0.28], 0.038); }
  for (let i = 0; i < 4; i++) end(body, -1, -0.62, 0.62, 0.66 + i * 0.17, 0.74 + i * 0.17, dark);
  const text = String(line), px = 0.052; [...text].forEach((d, i) => { const cx = (i - (text.length - 1) / 2) * px * 4.4; for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (DIGIT[d][r * 3 + c] === '1') { const x = cx + (c - 1) * px, y = 2.74 - r * px; end(glass, 1, x - px * 0.42, x + px * 0.42, y - px * 0.42, y + px * 0.42, [4, 1.9, 0.12], 0.016); } });
  // on the roof
  box(body, 0, h + 0.08, -L * 0.45, 1.5, 0.26, 2.3, [0.6, 0.6, 0.58]); box(body, 0, h + 0.03, L * 0.4, 1.0, 0.14, 0.9, [0.6, 0.6, 0.58]);
  return { body, glass };
}
