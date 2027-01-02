// Which walls have a painting on them, and where on the wall it goes. A bare side wall that somebody can see: never the
// building's own front, never one with a neighbor against it, and well apart from each other. The choice is written on
// the building (b.mural), so whoever plans its walls (facade.js planWalls: the renderer, the street dressing, the front
// yards) leaves the same wall without windows. The paintings are muralart.js. Pure (tests/murals.accuracy.test.js).
import { buildingLook, neighbours, streetSide, wallRing, pick } from './facade.js';
import { ART, COLS, ROWS_OF, MW, MH } from './murallist.js';

export const MURAL = { long: [7.5, 27], high: [5.4, 26], shape: [0.8, 2.7], gap: 38, clear: 5, seen: 34, foot: 0.3, head: 0.95, out: 0.03, give: 1.16, apart: 170 };
const inside = (x, z, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };

/** Chooses walls and writes them on their buildings: b.mural = { i: which wall of its ring, art }. max: how many; reach: m from the middle. */
export function chooseMurals(buildings, { roads = [], climate = 'mixed', max = 12, reach = Infinity, shy = 1 } = {}) {
  const mine = buildings.filter((b) => !b.far), against = neighbours(mine), street = streetSide(roads), found = [];
  const boxes = mine.map((b) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of b.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } return { b, x0, x1, z0, z1 }; });
  const C = 32, grid = new Map(); for (const q of boxes) for (let i = Math.floor(q.x0 / C); i <= Math.floor(q.x1 / C); i++) for (let j = Math.floor(q.z0 / C); j <= Math.floor(q.z1 / C); j++) { const k = i * 65536 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
  const built = (x, z, own) => (grid.get(Math.floor(x / C) * 65536 + Math.floor(z / C)) || []).some((q) => q.b !== own && x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && inside(x, z, q.b.pts));
  const segs = roads.flatMap((r) => r.pts.slice(1).map((q, i) => [r.pts[i], q, r.hw || 3]));
  const onRoad = (x, z, segs) => segs.some(([p, q, hw]) => { if (x < Math.min(p.x, q.x) - hw || x > Math.max(p.x, q.x) + hw || z < Math.min(p.z, q.z) - hw || z > Math.max(p.z, q.z) + hw) return false; const dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p.x + dx * t - x, p.z + dz * t - z) < hw; });
  for (const b of mine) {
    delete b.mural; if (b.h0 > 0 || b.h < MURAL.high[0] || b.h > MURAL.high[1] || (b.shops && b.shops.length) || pick(b.id, 61) > shy) continue;
    const ring = wallRing(b.pts), n = ring.length; if (n < 4 || n > 10) continue; const look = buildingLook(b, climate); if (look.pitched || look.mansard || look.kind === 'house' || look.kind === 'garage') continue;
    const blank = against(b), E = ring.map((a, i) => { const c = ring[(i + 1) % n], dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz) || 1, e = { i, a, c, l, tx: dx / l, tz: dz / l, nx: -dz / l, nz: dx / l }, m = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 }; return Object.assign(e, { m, shut: !!blank(m, e), front: !!(street && street(m, e)) }); });
    // the front stays a front: the longest wall on a street, or the longest there is
    const open = E.filter((e) => !e.shut), fronts = open.filter((e) => e.front), face = (fronts.length ? fronts : open).reduce((p, e) => (!p || e.l > p.l ? e : p), null); if (!face || open.length < 2) continue;
    let best = null;
    for (const e of open) {
      const high = b.h - MURAL.head + 0.3; if (e === face || e.l < MURAL.long[0] || e.l > MURAL.long[1] || e.l / high < MURAL.shape[0] || e.l / high > MURAL.shape[1] || Math.hypot(e.m.x, e.m.z) > reach) continue;
      const at = (s, d) => [e.m.x + e.tx * e.l * s + e.nx * d, e.m.z + e.tz * e.l * s + e.nz * d];
      // (nothing before it; and no second building drawn into the same wall, as maps have them)
      if ([-0.48, -0.25, 0, 0.25, 0.48].some((s) => [-0.5, 0.15, 0.6, 1.8, 3.4, MURAL.clear].some((d) => built(...at(s, d), b)))) continue;
      // how far off is the nearest street you see it from, straight ahead or to either side
      const R = MURAL.seen * (1 + e.l * 0.9 / 8), by = segs.filter(([p, q, hw]) => Math.min(p.x, q.x) - hw < e.m.x + R && Math.max(p.x, q.x) + hw > e.m.x - R && Math.min(p.z, q.z) - hw < e.m.z + R && Math.max(p.z, q.z) + hw > e.m.z - R);
      let see = Infinity; for (const s of [0, -0.9, 0.9]) for (let d = 2; d < Math.min(see, MURAL.seen); d += 2) { const [x, z] = at(s * (d / 8), d); if (built(x, z, b)) break; if (onRoad(x, z, by)) see = d; }
      if (see > MURAL.seen) continue; const v = see + 26 * pick(b.id, 62); if (!best || v < best.v) best = { v, e };
    }
    if (best) found.push({ b, ...best });
  }
  found.sort((p, q) => p.v - q.v || p.b.id - q.b.id); const took = [];
  for (const f of found) { if (took.length >= max) break; if (took.some((o) => Math.hypot(o.e.m.x - f.e.m.x, o.e.m.z - f.e.m.z) < MURAL.gap)) continue; f.b.mural = { i: f.e.i, art: -1 }; took.push(f); }
  // each the painting that suits the shape of its wall best, of those used least so far; going round the town, so the same one is never near
  const used = ART.map(() => 0), town = took.length ? Math.floor(pick(took[0].b.id, 63) * ART.length) : 0;
  took.sort((p, q) => Math.atan2(p.e.m.z, p.e.m.x) - Math.atan2(q.e.m.z, q.e.m.x) || p.b.id - q.b.id).forEach((f, k) => {
    const S = shapeOf(f.e.l, f.b.h + 0.4 - MURAL.head - MURAL.foot); let best = 0, least = Infinity;
    ART.forEach((_, i) => { const v = fitOf(i, S).cut * 60 + used[i] * 8 + (took.some((o) => o.b.mural.art === i && Math.hypot(o.e.m.x - f.e.m.x, o.e.m.z - f.e.m.z) < MURAL.apart) ? 25 : 0) + ((i * 5 + k * 7 + town) % ART.length) * 0.6; if (v < least) { least = v; best = i; } }); used[best]++; f.b.mural.art = best;
  });
  return took.map((f) => f.b);
}

// how a wall's shape compares with a painting's: 1 the same, 2 twice as long for its height
const shapeOf = (w, h) => (w / h) / (MW / MH);
/** A painting on a wall k times as long as it is: drawn out a little if need be, then more of the same color at its ends, then cut.
 *  { cu, cv: cut off each side, and top and bottom, as shares; side: share of the wall at each end that is only color; cut: how much too much is lost } */
export function fitOf(i, k) {
  const { lose, run } = ART[i], give = MURAL.give; k = k > 1 ? Math.max(1, k / give) : Math.min(1, k * give);
  if (k < 1) return { cu: (1 - k) / 2, cv: 0, side: 0, cut: Math.max(0, 1 - k - lose[0]) };
  const up = Math.min(lose[1], 1 - 1 / k), left = k * (1 - up);          // (cut as much as it can stand first: the color at the ends is the last resort)
  if (left <= 1.0001) return { cu: 0, cv: up / 2, side: 0, cut: 0 };
  return run ? { cu: 0, cv: up / 2, side: (1 - 1 / left) / 2, cut: Math.max(0, left - 1.7) * 0.2 } : { cu: 0, cv: (1 - 1 / k) / 2, side: 0, cut: 1 - 1 / k - lose[1] };
}
/** The painting on a planned building's wall: quads, each four points and its part of the sheet: { quads: [{ pts, uv: [u0, v0, u1, v1] }], n, w, h }. plan: planWalls() of it; roof: y; para: m the wall goes on above that. */
export function muralQuad(b, plan, { ground = 0, roof = ground + b.h, para = 0 } = {}) {
  const e = b.mural && plan.edges && plan.edges[b.mural.i]; if (!e) return null;
  const y0 = ground + MURAL.foot, y1 = roof + para - MURAL.head, w = e.l, h = y1 - y0; if (h < 2) return null;
  const f = fitOf(b.mural.art, shapeOf(w, h)), c = b.mural.art % COLS, r = Math.floor(b.mural.art / COLS), px = 1.5, U = (t) => (c * MW + px + t * (MW - 2 * px)) / (MW * COLS), V = (t) => (r * MH + px + t * (MH - 2 * px)) / 1024;
  const o = MURAL.out, P = (t, y) => [e.a.x + (e.c.x - e.a.x) * t + e.nx * o, y, e.a.z + (e.c.z - e.a.z) * t + e.nz * o], v0 = 1 - V(1 - f.cv), v1 = 1 - V(f.cv), quad = (s, t, u0, u1) => ({ pts: [P(s, y0), P(t, y0), P(t, y1), P(s, y1)], uv: [u0, v0, u1, v1] });
  const quads = [quad(f.side, 1 - f.side, U(f.cu), U(1 - f.cu))]; if (f.side > 0) quads.push(quad(0, f.side, U(0), U(0)), quad(1 - f.side, 1, U(1), U(1)));
  return { quads, n: [e.nx, 0, e.nz], w, h };
}
export const SHEET_W = MW * COLS, SHEET_H = 1024;
if (ROWS_OF * MH > SHEET_H) throw new Error('the paintings do not fit their sheet');
