// What climbs the walls: ivy on old brick and stone in the north, bougainvillea in flower on the plaster of the south. It comes out of the ground at a
// root or two, spreads as it goes up, thins out toward its edge, and keeps off the windows and the door, as somebody cuts it back there.
// Pure numbers: which wall of which house, and how thick it grows at any spot of it (`coverAt`), then a net of points over it (`climberNet`); worked out once the
// place stands (render.js putUpAerials), drawn by climberview.js. tests/climbers.accuracy.test.js.
import { FLAG, ROW, ROWS, opening, pick } from './facade.js';
import { hasBands } from './trim.js';

// of the homes: ivy, bougainvillea
const HOW = {
  mixed: [0.03, 0], brick: [0.05, 0], city: [0.2, 0], bayarea: [0.03, 0.04], cascadia: [0.08, 0], dry: [0, 0.1], oldbrick: [0.09, 0], london: [0.09, 0], dutch: [0.08, 0], danish: [0.08, 0], euro: [0.08, 0], nordic: [0.05, 0], paris: [0.05, 0],
  med: [0.03, 0.11], iberia: [0.02, 0.11], luso: [0.02, 0.12], japan: [0.03, 0], asia: [0.03, 0], tropic: [0, 0.1], africa: [0, 0.12], isles: [0, 0.12], bali: [0, 0.14], aus: [0.02, 0.06], nz: [0.04, 0.02],
};
export const shareOf = (climate) => { const [ivy, flowers] = HOW[climate] || HOW.mixed; return { ivy, flowers }; };
export const CLIMB = { cell: 0.36, high: 13, bloom: 6.5, end: 0.35, top: 0.35, off: 0.1, door: 0.45, out: 0.05, thick: 0.15, edge: 0.55, down: 0.4, least: 3.5 };      // m: the net's squares; the highest it gets, and one in flower; kept free at the ends of a wall, under its top, round a window, round a door; how far its edge and its thickest stand off the wall; over how much of the way from its edge it gets thick; into the ground; m2 of wall, at least
const IVY = [[0.07, 0.132, 0.036], [0.088, 0.16, 0.036], [0.056, 0.108, 0.038]], BLOOM = [[[0.62, 0.03, 0.24], 0.45], [[0.5, 0.05, 0.36], 0.72], [[0.72, 0.16, 0.04], 0.9], [[0.68, 0.62, 0.56], 1]];      // (linear) leaves; bougainvillea, and the share up to it: magenta, purple, orange, white

/** What grows on this building: null, or { q, l, tx, tz, y0, high, roots: [{ s, h, w }], holes: [{ s, y, hw, hh }], leaf, bloom, k }. y0: the ground there; sky: which way south is (aerials.js toSatellites): what flowers wants the sun */
export function climberOn(b, look, plan, { climate = 'mixed', busy = false, sky = { x: 0, z: 1 } } = {}) {
  const H = shareOf(climate), u = pick(b.id, 330), kind = u < H.ivy ? 'ivy' : u < H.ivy + H.flowers ? 'bloom' : null;
  if (!kind || busy === true || !(look.style === 'house' || look.style === 'mid') || !['house', 'apartments', 'yes', 'shop'].includes(look.kind) || look.front || look.white || b.far || b.works || b.ridden || b.mural || b.oriels || b.sections || b.h0 > 0 || plan.ring.length > 24 || hasBands(plan, look, b, climate)) return null;
  // the wall: the longer the likelier; with windows, or nobody would cut it. Over shops, one of those with none (`foot`: the ground floor of such a wall is a piece of its own)
  const all = [], low = Math.min(...plan.quads.map((q) => q.y0 - q.v0 * q.floor)); for (const q of plan.quads) { if (q.flags & FLAG.blank || q.row !== look.row || q.v0 > 0.01 || plan.base && q.flags & FLAG.ground) continue; const z = q.y0 - q.v0 * q.floor, foot = plan.base || z - low > 1.5 ? plan.quads.filter((p) => p !== q && p.y0 < z - 0.5 && p.nx === q.nx && p.nz === q.nz && Math.hypot(p.a.x - q.a.x, p.a.z - q.a.z) < 0.01) : null; if (foot && (foot.length !== 1 || foot[0].row === ROW.shop || Math.abs(foot[0].y1 - q.y0) > 0.01 || Math.hypot(foot[0].c.x - q.c.x, foot[0].c.z - q.c.z) > 0.01)) continue; const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z); if (l < 3.2 || l > 40 || (busy && busy(q)) || (kind === 'bloom' && q.nx * sky.x + q.nz * sky.z < -0.2)) continue; all.push({ q, l, foot: foot && foot[0] }); }
  if (!all.length) return null; let at = pick(b.id, 331) * all.reduce((n, a) => n + a.l, 0); const { q, l, foot } = all.find((a) => (at -= a.l) <= 0) || all[all.length - 1];
  const tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, y0 = foot ? foot.y0 - foot.v0 * foot.floor : q.y0 - q.v0 * q.floor, wall = q.y1 - y0 - CLIMB.top, holes = []; if (wall < 2.2) return null;
  for (const p of foot ? [foot, q] : [q]) {
    const z = p.y0 - p.v0 * p.floor - y0, o = opening(p.row, p.bay, p.floor); if (p.flags & FLAG.blank) continue;
    for (let k = Math.ceil(p.u0 - 0.5 - 1e-6); k + 0.5 <= p.u1 + 1e-6; k++) for (let f = 0, s = (k + 0.5 - p.u0) * p.bay; f < Math.ceil(p.v1 - 0.01); f++) {
      const door = !f && z < 0.1 && p.flags & (FLAG.door | FLAG.back) && k === p.door; holes.push(door ? { s, y: p.floor / 2, hw: Math.min(p.bay / 2, 0.95) + CLIMB.door, hh: p.floor / 2 + CLIMB.door, door } : { s, y: z + (f + 0.5) * p.floor, hw: o.hw * (ROWS[p.row].shut ? 1.95 : 1) + CLIMB.off, hh: o.hh + CLIMB.off });
    }
  }
  const n = l > 7 && pick(b.id, 332) < 0.55 ? 2 : 1, high = Math.min(kind === 'bloom' ? CLIMB.bloom : CLIMB.high, wall), roots = [];
  for (let i = 0; i < n; i++) {
    const r = (j) => pick(b.id * 3 + i, j); let s = i ? (roots[0].s < l / 2 ? 1 : 0) * (l - 1.4) + 0.7 : 0.7 + r(333) * (l - 1.4); const door = holes.find((d) => d.door && Math.abs(d.s - s) < d.hw + 0.3); if (door) s = door.s < l / 2 ? Math.min(l - 0.5, door.s + door.hw + 0.35) : Math.max(0.5, door.s - door.hw - 0.35);
    const h = high * (0.55 + 0.45 * r(334)); roots.push({ s, h, w: Math.min(5.5, h * (0.42 + 0.3 * r(335))) });
  }
  const c = { q, l, tx, tz, y0, high, roots, holes, leaf: IVY[Math.floor(pick(b.id, 336) * IVY.length)], bloom: kind === 'bloom' ? BLOOM.find((e) => pick(b.id, 337) < e[1])[0] : null, k: pick(b.id, 338) };
  return areaOf(c) < CLIMB.least ? null : c;      // (nothing but a tuft between two windows: there was no room for it)
}
/** How much wall it covers, m2 */
export function areaOf(c, d = 0.4) { let n = 0; for (let s = d / 2; s < c.l; s += d) for (let y = d / 2; y < c.high; y += d) if (coverAt(c, s, y) > 0) n++; return n * d * d; }

// soft noise over the wall, -1..1
const wave = (s, y, k) => (Math.sin(s * 1.7 + k * 40) + Math.sin(y * 2.1 + s * 0.9 + k * 91) + Math.sin(s * 3.7 - y * 2.9 + k * 17) * 0.7) / 2.7;
/** How thick it grows s along the wall and y over the ground, about in meters from its edge: above 0 there are leaves, below there is wall */
export function coverAt(c, s, y) {
  let d = -9; for (const r of c.roots) {
    // narrow at the foot, widest at two thirds of its height, round at the top
    const t = y / r.h, half = r.w * (t < 0.66 ? 0.16 + 0.84 * Math.sqrt(Math.max(0, t) / 0.66) : Math.sqrt(Math.max(0, 1 - ((t - 0.66) / 0.34) ** 2))); d = Math.max(d, Math.min(half - Math.abs(s - r.s), (r.h - y) * 0.9));
  }
  d += 0.42 * wave(s, y, c.k); d = Math.min(d, s - CLIMB.end, c.l - CLIMB.end - s, c.high - y);
  for (const h of c.holes) { const a = Math.abs(s - h.s) - h.hw, e = Math.abs(y - h.y) - h.hh, o = a > 0 && e > 0 ? Math.hypot(a, e) : Math.max(a, e); if (o < d) d = o; }
  return d;
}

/** The net over it, added to N { pos, nor, uv, cov, col, bloom, idx }: squares of CLIMB.cell where anything grows, its points lifted off the wall by how thick it is there. Returns how many triangles */
export function climberNet(N, c) {
  const { q } = c, nx = Math.max(2, Math.ceil(c.l / CLIMB.cell)), ny = Math.max(2, Math.ceil((c.high + CLIMB.down) / CLIMB.cell)), ds = c.l / nx, dy = (c.high + CLIMB.down) / ny, D = [], id = new Map(), was = N.idx.length;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const y = j * dy - CLIMB.down; D.push(coverAt(c, i * ds, Math.max(0.02, y))); }
  const at = (i, j) => D[j * (nx + 1) + i], lift = (d) => CLIMB.out + CLIMB.thick * Math.min(1, Math.max(0, d) / CLIMB.edge);
  const point = (i, j) => {
    const k = j * (nx + 1) + i; if (id.has(k)) return id.get(k); const d = at(i, j), s = i * ds, y = j * dy - CLIMB.down, o = lift(d), v = N.pos.length / 3;
    N.pos.push(q.a.x + c.tx * s + q.nx * o, c.y0 + y, q.a.z + c.tz * s + q.nz * o);
    const gs = (lift(at(Math.min(nx, i + 1), j)) - lift(at(Math.max(0, i - 1), j))) / (2 * ds), gy = (lift(at(i, Math.min(ny, j + 1))) - lift(at(i, Math.max(0, j - 1)))) / (2 * dy), m = [q.nx - c.tx * gs, -gy + 0.15, q.nz - c.tz * gs], l = Math.hypot(...m);
    N.nor.push(m[0] / l, m[1] / l, m[2] / l); N.uv.push(s + c.k * 7, y + c.k * 3); N.cov.push(Math.max(-1, Math.min(1, d))); N.col.push(...c.leaf); N.bloom.push(...(c.bloom || [-1, 0, 0])); id.set(k, v); return v;
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (Math.max(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)) > -0.12) { const [a, b, e, f] = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)]; N.idx.push(a, b, e, a, e, f); }
  return (N.idx.length - was) / 3;
}
export const newNet = () => ({ pos: [], nor: [], uv: [], cov: [], col: [], bloom: [], idx: [] });
