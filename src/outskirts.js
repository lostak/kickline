// What lies beyond the edge of the app's city. You can't ride out there, but you see it down every street: the streets
// carry on until the haze takes them, two avenues cross them, and between them stand whole blocks, mid-rises first and
// the towers of the skyline behind. (Before, towers stood in a circle on bare ground and every street ran into one.)
// Pure (tests/outskirts.accuracy.test.js); citylayout.js stands the buildings on it, render.js draws streets and paving.
import { rng } from './daily.js';
import { SIDEWALK_W } from './streets.js';
import { CAR, parkedCars, streetLamps } from './streetscape.js';
import { bays, cityLots, noSlivers } from './lots.js';
import { pick } from './carkinds.js';

// end: how far from the middle the streets go, m; avenue: half as wide; past: from the end of the city's own streets to its middle
export const OUT = { end: 700, avenue: 6, second: 410, deep: 470 };

/**
 * roads: the city's ({ hw, pts }), size: half as wide as the world. Returns { streets, pads, cells }.
 * streets: [{ a: { x, z }, b, hw, curb, line, away }], straight pieces that never lie on each other (curb: with a gutter at its sides, line: down its middle, away: leads out of the city);
 * pads: [{ x0, x1, z0, z1 }] paved blocks between them; cells: the same, as { side, row, along: 'x' | 'z', lo, hi, near, far } for the buildings, near and far from the middle
 */
export function outskirts(roads, size) {
  const ends = { n: [], s: [], w: [], e: [] }; let own = size;
  for (const r of roads) for (const [p, q] of [[r.pts[0], r.pts[1]], [r.pts.at(-1), r.pts.at(-2)]]) {
    const alongX = Math.abs(p.x - q.x) > Math.abs(p.z - q.z), v = alongX ? p.x : p.z; if (Math.abs(v) <= size) continue;
    own = Math.max(own, Math.abs(v)); ends[alongX ? (v < 0 ? 'w' : 'e') : v < 0 ? 'n' : 's'].push({ at: alongX ? p.z : p.x, hw: r.hw });
  }
  const A = OUT.avenue, W = SIDEWALK_W, av = [own + A, OUT.second], streets = [], pads = [], cells = [];
  for (const [side, list] of Object.entries(ends)) {
    list.sort((a, b) => a.at - b.at); const along = side === 'n' || side === 's' ? 'x' : 'z', sign = side === 'n' || side === 'w' ? -1 : 1, P = (t, d) => (along === 'x' ? { x: t, z: d * sign } : { x: d * sign, z: t });
    // out from the city: a street, a crossing, a street...
    const cuts = [own, own + 2 * A, av[1] - A, av[1] + A, OUT.end];
    for (const { at, hw } of list) for (let i = 1; i < cuts.length; i++) streets.push({ a: P(at, cuts[i - 1]), b: P(at, cuts[i]), hw, curb: i % 2 === 0, line: i % 2 === 0, away: true });
    // the avenues, from corner to corner, in pieces between those streets; north and south take the corners
    for (const v of av) { const to = along === 'z' ? v - A : v === av[0] ? av[1] - A : v + A; let t = -to; for (const { at, hw } of [...list, { at: to, hw: 0 }]) { if (at - hw > t) streets.push({ a: P(t, v), b: P(at - hw, v), hw: A, curb: true, line: true }); t = at + hw; } }
    // the blocks: inside the first avenue, between the two, and a strip of paving beyond
    for (const [row, near, far] of [[0, size, own], [1, own + 2 * A, av[1] - A], [2, av[1] + A, OUT.deep]]) {
      const to = along === 'x' ? (row === 0 ? own : far) : row === 0 ? size : near - 2 * A; let lo = -to;
      for (const { at, hw } of [...list, { at: to, hw: 0 }]) { const hi = at - hw; if (hi - lo > 4) { const p = P(lo, near), q = P(hi, far); pads.push({ x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), z0: Math.min(p.z, q.z), z1: Math.max(p.z, q.z) }); cells.push({ side, row, along, sign, lo: lo + W + 1, hi: hi - W - 1, near: near + (row ? W + 1 : 4), far: far - W - 1 }); } lo = at + hw; }
    }
  }
  return { streets, pads, cells };
}

/** Buildings for those blocks: [{ x, z, sx, sz, h }], shoulder to shoulder along the streets with a gap here and there */
export function outerBlocks(cells, seed = 2026) {
  const r = rng(seed), out = [];
  for (const { row, along, sign, lo, hi, near, far } of cells) {
    if (row > 1) continue;
    for (let s = lo; hi - s > 14;) {
      const left = hi - s, w = left < 34 ? left : Math.min(left, 24 + r() * 22), deep = Math.min(far - near, 20 + r() * 18), tall = r(), gap = row ? 18 + r() * 52 : r() < 0.4 ? 4 + r() * 14 : 1.5;
      // the first row's front stands on its avenue, the second's too: a wall of houses either side of it
      const d = row ? near + deep / 2 : far - deep / 2, t = s + w / 2, h = row ? 34 + tall ** 2 * 146 : tall > 0.92 ? 55 + r() * 40 : 9 + tall * tall * 24;
      out.push(along === 'x' ? { x: t, z: d * sign, sx: w, sz: deep, h } : { x: d * sign, z: t, sx: deep, sz: w, h }); s += w + gap;
    }
  }
  return out;
}

/**
 * What stands along the streets that lead out, as far as you can tell it from the edge: { cars, lamps, trees } (streetscape.js, as in the city itself).
 * Not solid: nobody gets there. LIFE.reach: m from the middle, cars, lamps and trees: at most so many, bays: and in the car parks
 */
export const LIFE = { reach: 392, cars: 28, bays: 12, lamps: 36, trees: 40, apart: 13 };
export function outerLife(roads, { streets }, size) {
  const out = (q) => Math.max(Math.abs(q.x), Math.abs(q.z)), at = (x, z) => out({ x, z }) > size + 4 && out({ x, z }) < LIFE.reach;
  // the ends of the city's own streets, and those that go on from them
  const own = roads.flatMap((r) => [[r.pts[1], r.pts[0]], [r.pts.at(-2), r.pts.at(-1)]].filter(([, e]) => out(e) > size).map(([a, b]) => { const k = out(a) >= size ? 0 : (size - out(a)) / (out(b) - out(a)); return { a: { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }, b, hw: r.hw }; }));
  const on = streets.filter((s) => s.away && s.curb && out(s.a) < LIFE.reach), ways = [...own, ...on].map((s, i) => ({ id: 5000 + i, hw: s.hw, pts: [s.a, s.b], tags: { highway: 'secondary' }, walk: { left: true, right: true } }));
  const thin = (list, n) => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]));      // (some from every street, not all from the first)
  const cars = thin(parkedCars(ways, [], { mix: 'cab', max: 999, ok: at }), LIFE.cars), lamps = thin(streetLamps(ways, [], { max: 999, ok: at }), LIFE.lamps), trees = [], r = rng(61);
  for (const w of ways) {
    const [a, b] = w.pts, l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, off = w.hw + SIDEWALK_W - 0.5;
    for (const side of [-1, 1]) for (let s = 5; s < l - 5; s += LIFE.apart) {
      const p = { x: a.x + dx * s - dz * side * off, z: a.z + dz * s + dx * side * off, r: 1.25 + r() * 0.35 }; if (r() < 0.45 || !at(p.x, p.z) || lamps.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 4)) continue; trees.push(p);
    }
  }
  return { cars, lamps, trees: thin(trees, LIFE.trees) };
}

/** Sidewalks along every street out there: rectangles, on the pads' edges. roads: the city's own, which run on to the first avenue */
export function outerWalks({ streets, pads }, roads = []) {
  const W = SIDEWALK_W, R = [...streets, ...roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, hw: r.hw })))].map(({ a, b, hw }) => { const k = Math.abs(a.x - b.x) > Math.abs(a.z - b.z) ? [0, hw] : [hw, 0]; return [Math.min(a.x, b.x) - k[0], Math.max(a.x, b.x) + k[0], Math.min(a.z, b.z) - k[1], Math.max(a.z, b.z) + k[1]]; });
  const on = (x, z) => R.some((q) => x > q[0] && x < q[1] && z > q[2] && z < q[3]), out = [];
  for (const { x0, x1, z0, z1 } of pads) {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, l = { x0, x1, z0, z1 };      // (the ones along z go between the ones along x)
    if (on(x, z0 - 0.5)) { out.push({ ...l, z1: z0 + W }); l.z0 += W; } if (on(x, z1 + 0.5)) { out.push({ ...l, z0: z1 - W }); l.z1 -= W; }
    if (on(x0 - 0.5, z)) out.push({ ...l, x1: x0 + W }); if (on(x1 + 0.5, z)) out.push({ ...l, x0: x1 - W });
  }
  return out;
}
/** What the ground inside is, as in the city itself (lots.js): lawns, courtyards and car parks round the buildings. 1.5 m a cell: nobody stands on it */
export const outerLots = ({ streets }, buildings, roads = []) => noSlivers(cityLots({ size: OUT.deep, buildings, roads: [...roads, ...streets.map((s) => ({ hw: s.hw, pts: [s.a, s.b] }))] }, { cell: 1.5 }));
/** A few cars in those car parks, on every side alike, the ones you see first: as in the city's (citystreets.js). ground: outerLots */
export function outerParked(ground, size) {
  const far = (b) => Math.max(Math.abs(b.x), Math.abs(b.z)), all = bays(ground).filter((b) => b.r < 0.34 && far(b) > size + 4 && far(b) < LIFE.reach).sort((a, b) => far(a) - far(b)), sides = [[], [], [], []], out = [];
  for (const b of all) sides[Math.abs(b.x) > Math.abs(b.z) ? (b.x < 0 ? 0 : 1) : b.z < 0 ? 2 : 3].push(b);
  for (let i = 0; out.length < Math.min(LIFE.bays, all.length); i++) for (const s of sides) if (s[i] && out.length < LIFE.bays) out.push(s[i]);
  return out.map((b) => { const kind = pick('na', b.r / 0.34, (b.r * 9973) % 1); return { x: b.x, z: b.z, dx: b.dx, dz: b.dz, len: kind.kind === 'sedan' ? 4.3 : 4.7, wid: CAR.wid, ...kind, lot: true }; });
}
