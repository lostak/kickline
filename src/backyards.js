// Back yards: behind a house that has open ground there, a board fence round a piece of it with a way in beside the
// house, and what people keep out the back: a shed in the corner, a table, washing on a line. Fences are solid, never
// cross a street, a path or anything that stands there already, and always leave a gate open: nobody gets shut in.
// The same map gives the same yards to everyone. Pure (tests/backyards.accuracy.test.js); dressview.js draws them.
import { buildingLook, planWalls, neighbours, streetSide, pick } from './facade.js';
import { KIT, CLEAR, corners, streetNear } from './dressing.js';
import { LANE } from './people.js';
import { makeBlocker } from './canopy.js';

// share: of the houses with room; deep: how far back, the first that fits; gate: the way in; piece: the longest run of
// fence in one; slope: how much the ground may rise along a piece; side: from the back wall's corner in to the fence
export const BACK = { share: 0.62, deep: [10.5, 8, 6], wall: 5, wide: 13, gate: 1.4, piece: 3.6, slope: 0.3, side: 0.12, near: 0.55 };
export const FENCED = { brick: 1, mixed: 1, city: 0.8, oldbrick: 0.8, dutch: 0.8, danish: 0.7, london: 0.7, euro: 0.5, paris: 0.3, dry: 0.9, bayarea: 1, cascadia: 1, nordic: 0.35, tropic: 0.6, africa: 0.7, isles: 0.6, bali: 0.6, med: 0.4, iberia: 0.4, luso: 0.4, asia: 0.4, japan: 0.4, aus: 1, nz: 1 };   // by kind of place, of BACK.share

/** As gardens.js frontYards; taken: everything standing or lying there already, front yards and flower beds too. */
export function backYards({ buildings = [], roads = [], ok = () => true, keep = [], taken = [], paths = [], climate = 'mixed', base = null, reach = 200, max = 36 } = {}) {
  const out = [], near = streetNear(roads), street = streetSide(roads), near2 = buildings.filter((b) => !b.far), against = neighbours(near2), g = base || (() => 0), share = BACK.share * (FENCED[climate] ?? 1);
  const onPath = paths.length ? makeBlocker({ segs: paths.flatMap((w) => w.pts.slice(1).map((b, i) => ({ a: w.pts[i], b, pad: w.hw + 0.2 }))) }) : () => false;
  const spots = new Map(), C = 4, K = (i, j) => i * 65536 + j, note = ([x, z, r]) => { const k = K(Math.floor(x / C), Math.floor(z / C)); if (!spots.has(k)) spots.set(k, []); spots.get(k).push([x, z, r]); };
  const discs = (q) => { const S = KIT[q.t], w = q.w || S.w, d = q.d || S.d, n = Math.max(1, Math.round(w / (q.t === 'fence' ? 0.25 : 0.6))), m = Math.max(1, Math.round(d / 0.6)), c = Math.cos(q.yaw), s = Math.sin(q.yaw), L = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = ((i + 0.5) / n - 0.5) * w, b = ((j + 0.5) / m - 0.5) * d; L.push([q.x + a * c + b * s, q.z - a * s + b * c, Math.max(0.05, Math.min(0.3, w / 2, d / 2))]); } return L; };
  for (const q of keep) note([q.x, q.z, q.r || 0.4]); for (const q of taken) for (const e of discs(q)) note(e);
  const free = (L, more = 0.04) => L.every(([x, z, r]) => { const i = Math.floor(x / C), j = Math.floor(z / C); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = spots.get(K(i + a, j + b)); if (L) for (const q of L) { const u = q[0] - x, v = q[1] - z, m = q[2] + r + more; if (u * u + v * v < m * m) return false; } } return true; });
  const open = (x, z) => { if (!ok(x, z) || onPath(x, z)) return false; const e = near(x, z); return !(e && e.d - e.r.hw < LANE + CLEAR + 1); };
  const list = near2.map((b) => { let x = 0, z = 0; for (const p of b.pts) { x += p.x / b.pts.length; z += p.z / b.pts.length; } return { b, x, z, d: Math.hypot(x, z) }; }).filter((q) => q.d < reach && q.b.h > 2.5 && !(q.b.h0 > 0)).sort((p, q) => p.d - q.d || p.b.id - q.b.id);
  let yards = 0;
  for (const { b, x, z } of list) {
    if (yards >= max) break; if (pick(b.id, 101) > share) continue;
    const look = buildingLook(b, climate); if (look.style !== 'house') continue; const road = near(x, z); if (!road) continue;
    const plan = planWalls(b, look, { blank: against(b), street }), l0 = Math.hypot(road.x - x, road.z - z) || 1, sx = (road.x - x) / l0, sz = (road.z - z) / l0;
    const e = plan.edges.filter((q) => q.l >= BACK.wall && q.nx * sx + q.nz * sz < -0.8).sort((p, q) => q.l - p.l)[0]; if (!e) continue;
    const W = Math.min(e.l - 2 * BACK.side, BACK.wide), mid = e.l / 2, at = (u, v) => ({ x: e.a.x + e.tx * (mid + u) + e.nx * v, z: e.a.z + e.tz * (mid + u) + e.nz * v }), yaw = Math.atan2(e.nx, e.nz), first = pick(b.id, 102) < 0.5 ? -1 : 1;
    // the way in: beside the house, onto ground that is open and stays so (nobody's fence goes there later), out to the front of the house
    const door = (s) => { const L = []; for (let v = BACK.near + BACK.gate / 2; v > -e.l; v -= 0.5) { const p = at(s * (e.l / 2 + 0.75), v); L.push([p.x, p.z, 0.42]); const q = near(p.x, p.z); if (v < 0 && q && q.d - q.r.hw < LANE + CLEAR + 1) break; if (!ok(p.x, p.z)) return null; } return free(L, 0) ? L : null; };
    const way = door(first) ? first : door(-first) ? -first : 0; if (!way) continue; const lane = door(way);
    for (const D of BACK.deep) {
      // the open ground: a look every metre, and on all of the edge
      let fits = true; for (let u = -W / 2; fits && u <= W / 2 + 1e-6; u += W / Math.ceil(W)) for (let v = BACK.near; fits && v <= D + 1e-6; v += (D - BACK.near) / Math.ceil(D)) { const p = at(u, v); fits = open(p.x, p.z); } if (!fits) continue;
      const L = [], run = (u0, v0, u1, v1) => { const l = Math.hypot(u1 - u0, v1 - v0), n = Math.ceil(l / BACK.piece - 1e-6); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = at(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t); L.push({ t: 'fence', x: p.x, z: p.z, yaw: u0 === u1 ? yaw + (u0 > 0 ? 1 : -1) * Math.PI / 2 : yaw, w: l / n, k: pick(b.id, 103) }); } };
      const H = KIT.fence.d / 2; for (const s of [-1, 1]) run(s * (W / 2 - H), s === way ? BACK.near + BACK.gate : BACK.near, s * (W / 2 - H), D); run(-W / 2, D, W / 2, D);
      if (L.some((q) => { const c = Math.cos(q.yaw) * q.w / 2, s = -Math.sin(q.yaw) * q.w / 2; return Math.abs(g(q.x + c, q.z + s) - g(q.x - c, q.z - s)) > BACK.slope || !discs(q).every(([u, v]) => ok(u, v)) || !corners(q).every((c) => ok(c.x, c.z)) || !free(discs(q), 0.2); })) continue;
      for (const q of L) for (const v of discs(q)) note(v); for (const v of lane) note(v); { const p = at(way * (W / 2 - 0.7), BACK.near + BACK.gate / 2); note([p.x, p.z, 0.55]); } out.push(...L); yards++;
      // in the yard: only what stands free, and level
      const put = (t, u, v, turn, more = {}) => { const p = at(u, v), q = { t, x: p.x, z: p.z, yaw: yaw + turn, k: pick(b.id, 104 + t.length), ...more }, P = corners(q), h = P.map((c) => g(c.x, c.z)); if (Math.max(...h) - Math.min(...h) > 0.25 || !free(discs(q), 0.22)) return; for (const w of discs(q)) note(w); out.push(q); };
      const S = KIT.shed, far = D - 0.35; if (D > 7 && W > 6 && pick(b.id, 105) < 0.6) put('shed', -way * (W / 2 - 0.4 - S.w / 2), far - S.d / 2, Math.PI);
      if (pick(b.id, 106) < 0.5) put('cafe', way * W * 0.12, 2.6, pick(b.id, 107) * 3);
      else if (W > 5.4) put('wash', 0, D * 0.55, 0);
      break;
    }
  }
  return out;
}
