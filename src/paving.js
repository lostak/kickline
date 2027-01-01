// Where a real town is paved from the curb to the walls. The aerial photo is a blur of shadows between the sidewalk
// we lay and the front of a building; in a built-up street that strip is sidewalk too, right up to the shop door.
// This finds those strips (and the slivers between a street and a mapped footpath beside it) and draws them into a
// small mask the ground's shader reads (render.js, groundDetail). Houses behind a front yard keep their grass, and so does everything the map
// says nothing about. No DOM, no three (tests/paving.accuracy.test.js).
import { makeBlocker } from './canopy.js';
import { SIDEWALK_W } from './streets.js';

export const PAVE = {
  piece: 3,          // a street is gone along in steps of this many metres
  reach: 9,          // how far from the curb a wall may stand for the ground up to it to be paved
  shop: 16,          // ... and how far a shop: nobody walks to one over bare earth
  yard: 4.7,         // a house further back than this has a front yard (gardens.js)
  under: 0.7,        // the paving goes in under the wall this far: no seam at its foot
  gap: 4,            // an alley of this many steps between two paved fronts is paved as well
  urban: 0.35,       // a side of a street with this share of it built up is a town street: its slivers are paved too
  sliver: 6,         // how far from the curb a mapped footpath may run to be part of the sidewalk
  strip: 0.9,        // a strip as narrow as this between the sidewalk and a mapped footpath beside it is paved on any street: nobody leaves a board's width of dirt there
};
const under = 0.4;   // and in under the street's edge

/**
 * roads: [{ pts, hw }], buildings: [{ pts, h0?, house?, shop? }] (house: it may have a yard; shop: it has a shop front), poly: the park, paths: footpaths (paths.js),
 * R: how far out. Returns convex quads, each four { x, z }.
 */
export function pavingPlan({ roads = [], buildings = [], poly = null, paths = [], R = 400 } = {}) {
  const near = buildings.filter((b) => !b.far && !(b.h0 > 0) && b.pts.length > 2);
  const wall = makeBlocker({ polys: near.filter((b) => !b.house).map((b) => b.pts) }), home = makeBlocker({ polys: near.filter((b) => b.house).map((b) => b.pts) }), shop = makeBlocker({ polys: near.filter((b) => b.shop && !b.house).map((b) => b.pts) });
  const segs = (list, pad) => list.flatMap((r, ri) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: pad(r), ri })));
  const street = makeBlocker({ segs: segs(roads, (r) => r.hw) }), park = makeBlocker({ polys: [poly] }), path = makeBlocker({ segs: segs(paths.filter((p) => !p.soft), (p) => p.hw) });
  // what a look from the curb meets first: how far off, and what
  const look = (x, z, nx, nz) => {
    let seen = 0, first = 0;
    for (let d = 0.5; d <= PAVE.shop; d += 0.5) {
      const px = x + nx * d, pz = z + nz * d;
      if (d > PAVE.reach) { if (shop(px, pz)) return { d, wall: true, far: true }; if (wall(px, pz)) return { d: seen, first, back: d }; if (home(px, pz) || park(px, pz) || street(px, pz)) break; continue; }
      if (wall(px, pz)) return { d, wall: true };
      if (home(px, pz)) return d <= PAVE.yard ? { d, wall: true } : { d: seen, first };
      if (park(px, pz) || street(px, pz)) return { d: seen, first };
      if (d <= PAVE.sliver && path(px, pz)) { seen = d; first = first || d; }
    }
    return { d: seen, first };
  };
  const quads = [];
  for (const r of roads) for (const side of [-1, 1]) {
    // the whole side at once, corner to corner, so an alley is seen between its neighbours
    const P = [];
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 0.5) continue;
      const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, nx = -dz * side, nz = dx * side, n = Math.max(1, Math.round(l / PAVE.piece));
      for (let k = 0; k < n; k++) {
        const s0 = (k / n) * l, s1 = ((k + 1) / n) * l, m = (s0 + s1) / 2, x = a.x + dx * m + nx * r.hw, z = a.z + dz * m + nz * r.hw;
        if (Math.hypot(x, z) > R || street(x + nx * 0.4, z + nz * 0.4)) { P.push(null); continue; }
        P.push({ a, dx, dz, nx, nz, s0, s1, ...look(x, z, nx, nz) });
      }
    }
    if (P.some((p) => p && p.far)) for (const p of P) if (p && p.back && !p.first) { p.wall = true; p.d = p.back; }      // (and the houses in one row with those shops)
    const open = P.filter(Boolean), built = open.filter((p) => p.wall).length; if (!built && !open.some((p) => p.first)) continue;
    const town = built > 0 && built >= open.length * PAVE.urban;
    let last = -1;
    P.forEach((p, i) => { if (p && p.wall) { if (last >= 0 && i - last - 1 <= PAVE.gap) for (let k = last + 1; k < i; k++) if (P[k]) P[k].to = Math.min(P[last].d, p.d); last = i; } });
    // on to the corner: the last house stands back from the side street as well, and the corner between the two is sidewalk
    // (all of the way or none of it: a bigger lot on the corner keeps its lawn, without a patch of concrete in its middle)
    for (let i = 0, k; i < P.length; i = k) {
      k = i + 1; if (!P[i] || P[i].wall) continue; while (P[k] && !P[k].wall) k++;
      const a = P[i - 1], b = P[k], d = a && !b ? a.d : b && !a ? b.d : 0; if (d && k - i <= PAVE.gap) for (let q = i; q < k; q++) P[q].to = P[q].to || d;
    }
    const strip = (p) => !!p && p.first > 0 && p.first <= SIDEWALK_W + PAVE.strip;
    P.forEach((p, i) => {
      if (!p) return;
      // (a wall that isn't square to the street: as far as it goes at the deeper of the ends)
      const beside = strip(p) || (strip(P[i - 1]) && !P[i + 1]) || (strip(P[i + 1]) && !P[i - 1]);      // (or the last bit, up to the corner)
      let to = p.wall ? p.d + PAVE.under : Math.max(p.to || 0, beside ? (p.first || SIDEWALK_W + PAVE.strip) + 0.3 : 0, town ? Math.max(p.d, SIDEWALK_W * 0.5) : 0); if (!to) return;
      if (p.wall) for (const q of [P[i - 1], P[i + 1]]) if (q && q.wall && q.d > p.d && q.d - p.d < 2) to = Math.max(to, (p.d + q.d) / 2 + PAVE.under);
      const at = (s, o) => ({ x: p.a.x + p.dx * s + p.nx * (r.hw + o), z: p.a.z + p.dz * s + p.nz * (r.hw + o) }), e = 0.15;
      quads.push([at(p.s0 - e, -under), at(p.s1 + e, -under), at(p.s1 + e, to), at(p.s0 - e, to)]);
    });
  }
  return quads;
}

/**
 * The quads as a square picture of the ground, n x n over [-R, R], one byte a point: 128 at a quad's edge, more inside and less out
 * (127 to a pixel). Read with smoothing between the points it gives straight, sharp edges from few of them.
 * px: one begun earlier, to go on with.
 */
export function pavingMask(quads, R, n = 1024, px = new Uint8Array(n * n)) {
  const k = n / (R * 2), clamp = (v) => Math.max(0, Math.min(n - 1, v));
  for (const q of quads) {
    let area = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; area += a.x * b.z - b.x * a.z; }
    const sg = area >= 0 ? 1 : -1, E = q.map((a, i) => { const b = q[(i + 1) % 4], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [-(b.z - a.z) / l * sg, (b.x - a.x) / l * sg, a.x, a.z]; });
    const X = q.map((p) => (p.x + R) * k - 0.5), Z = q.map((p) => (p.z + R) * k - 0.5);
    if (Math.max(...X) < 0 || Math.max(...Z) < 0 || Math.min(...X) > n - 1 || Math.min(...Z) > n - 1) continue;
    const x0 = clamp(Math.floor(Math.min(...X) - 1)), x1 = clamp(Math.ceil(Math.max(...X) + 1)), z0 = clamp(Math.floor(Math.min(...Z) - 1)), z1 = clamp(Math.ceil(Math.max(...Z) + 1));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const x = (i + 0.5) / k - R, z = (j + 0.5) / k - R; let d = Infinity;
      for (const [nx, nz, ax, az] of E) d = Math.min(d, (x - ax) * nx + (z - az) * nz);
      const v = Math.max(0, Math.min(255, Math.round(128 + d * k * 127))), o = j * n + i; if (v > px[o]) px[o] = v;
    }
  }
  return px;
}

/**
 * The ground under the streets. Its mesh is coarse, and where the land bends it cut up through the asphalt in patches (0.3 m in Denver): so it is cut finer
 * there, as fine as the bend asks for, and lies a little lower under the road, where nobody sees it. (What you roll on is the true height, not the mesh.)
 * The rest of the land follows its own rise and fall too, less closely: on a hillside a park's footpaths were under the grass, and a rider in it to the knees.
 */
export const UNDER_ROAD = 0.1, ROAD_BEND = 0.03, LAND_BEND = { near: 0.08, lite: 0.12 };
// is this within `pad` m of the edge of a road?
export const alongRoads = (roads = [], pad = 5) => makeBlocker({ segs: roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + pad }))) });
export function roadbed(roads = [], base = null, half = 0) {      // (half: m from the middle to the edge of the tiles: heights STEP apart are kept within it, for tiles share their edges, and the mesh asks for most of them again)
  const seg = (pad) => roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + (r.bare ? Math.min(0, pad) : pad) })));      // (bare: stairs, without sidewalks)
  const on = makeBlocker({ segs: seg(-0.3) }), by = makeBlocker({ segs: seg(5) }), under = makeBlocker({ segs: seg(1.5) });
  const any = (x0, z0, T) => by(x0 + T / 2, z0 + T / 2) || by(x0 + 0.5, z0 + 0.5) || by(x0 + T - 0.5, z0 + 0.5) || by(x0 + 0.5, z0 + T - 0.5) || by(x0 + T - 0.5, z0 + T - 0.5);
  const STEP = 2.5, W = half ? Math.round((2 * half) / STEP) + 1 : 0, kept = new Float64Array(W * W).fill(NaN), H = new Float64Array(25);
  const at = (x, z) => {
    const i = (x + half) / STEP, j = (z + half) / STEP; if (!(i >= 0 && j >= 0 && i < W && j < W) || i % 1 || j % 1) return base(x, z);
    const k = i * W + j, h = kept[k]; return h === h ? h : (kept[k] = base(x, z));
  };
  // the triangle size a tile needs: `res`, halved until no edge or diagonal under a street or its sidewalks is further than ROAD_BEND from the land at its middle, and
  // none anywhere else further than `land`
  const res = (x0, z0, T, want, land = LAND_BEND.near) => {
    if (!base) return want; const q = T / 4; let bend = 0, free = 0;       // at a spacing of 2q (T / 2); it goes with the square of the spacing
    for (let i = 0, k = 0; i < 5; i++) for (let j = 0; j < 5; j++, k++) H[k] = at(x0 + i * q, z0 + j * q);
    let road = null;
    for (let i = 0, k = 0; i < 5; i++) for (let j = 0; j < 5; j++, k++) {
      const h = H[k], x = i > 0 && i < 4, z = j > 0 && j < 4; let d = x ? Math.abs(h - (H[k - 5] + H[k + 5]) / 2) : 0;
      if (z) { const e = Math.abs(h - (H[k - 1] + H[k + 1]) / 2); if (e > d) d = e; if (x) { const f = Math.abs(h - (H[k - 4] + H[k + 4]) / 2); if (f > d) d = f; } }
      if (d > free) free = d; if (d > bend && d > ROAD_BEND / 16 && (road ??= any(x0, z0, T)) && under(x0 + i * q, z0 + j * q)) bend = d;
    }
    let r = want; while (r > 1.25 && (bend * (r / (T / 2)) ** 2 > ROAD_BEND || free * (r / (T / 2)) ** 2 > land)) r /= 2;
    return r;
  };
  return { on, any, res, at };
}

/**
 * A long slab of sidewalk is flat from corner to corner; over a rise in the land its middle was under the grass. So where the land bends more than SLAB_BEND
 * under one it is laid in pieces no longer than SLAB. q: { pts: four corners, h, hs (a height for each corner), kind }. Returns the pieces, or [q].
 */
export const SLAB = 2.5, SLAB_BEND = 0.012;
export function followLand(q, base) {
  const P = q.pts; if (P.length !== 4) return [q];
  const len = (a, b) => Math.hypot(b.x - a.x, b.z - a.z), turn = len(P[0], P[1]) + len(P[2], P[3]) < len(P[1], P[2]) + len(P[3], P[0]) ? 1 : 0, id = [0, 1, 2, 3].map((i) => (i + turn) % 4), [a, b, c, d] = id.map((i) => P[i]);
  const l = Math.max(len(a, b), len(d, c)), n = Math.ceil(l / SLAB); if (n < 2) return [q];
  const on = (p, r, t) => ({ x: p.x + (r.x - p.x) * t, z: p.z + (r.z - p.z) * t }), ya = base(a.x, a.z), yb = base(b.x, b.z), yc = base(c.x, c.z), yd = base(d.x, d.z); let bend = 0;
  for (let i = 1; i < n; i++) { const t = i / n, p = on(a, b, t), r = on(d, c, t); bend = Math.max(bend, Math.abs(base(p.x, p.z) - ya - (yb - ya) * t), Math.abs(base(r.x, r.z) - yd - (yc - yd) * t)); }
  if (bend < SLAB_BEND) return [q];
  const H = q.hs ? id.map((i) => q.hs[i]) : null, out = [];
  for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, piece = { ...q, pts: [on(a, b, t), on(a, b, u), on(d, c, u), on(d, c, t)] }; if (H) piece.hs = [H[0] + (H[1] - H[0]) * t, H[0] + (H[1] - H[0]) * u, H[3] + (H[2] - H[3]) * u, H[3] + (H[2] - H[3]) * t]; out.push(piece); }
  return out;
}
