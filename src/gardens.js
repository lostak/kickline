// Front doors and front yards: a stoop up to the door where the street is close, and where a house stands back, a porch
// across the front of it, a path to it between hedges, low walls or a picket fence along the sidewalk. Which, depends on where in the world it is
// (region.js). Stoops and walls are solid and grind like any ledge; nothing narrows the sidewalk. The same map gives
// the same yards to everyone. Pure (tests/gardens.accuracy.test.js); dressview.js draws them, dressing.js makes them solid.
import { buildingLook, planWalls, floorOf, wallRing, neighbours, streetSide, pick, FLAG, ROW, STOOP_H } from './facade.js';
import { MANSARD } from './trim.js';
import { terraceOf } from './downunder.js';
import { PIER, craftOf, stoneOf } from './craftsman.js';
import { KIT, CLEAR, PORCH, corners, streetNear } from './dressing.js';
import { LANE } from './people.js';
import { SIDEWALK_W } from './streets.js';
import { makeBlocker } from './canopy.js';
import { coverOf } from './rooftiles.js';

// wide: porches run along the whole front; lace: those with a fringe of cast iron under the roof (downunder.js);
// stoop: share of the doors near the street that have one; porch: of the houses with room for one; the rest: what stands along a front yard, as [kind, share up to]
export const YARDS = {
  brick: { stoop: 0.8, porch: 0.6, line: [['picket', 0.2], ['hedge', 0.45], ['gwall', 0.6]] },
  city: { stoop: 0.8, porch: 0.4, line: [['hedge', 0.35], ['gwall', 0.65]] },
  mixed: { stoop: 0.45, porch: 0.45, line: [['picket', 0.3], ['hedge', 0.6], ['gwall', 0.7]] },
  oldbrick: { stoop: 0.5, line: [['gwall', 0.5], ['hedge', 0.85]] }, dutch: { stoop: 0.4, line: [['gwall', 0.4], ['hedge', 0.85]] }, danish: { stoop: 0.35, line: [['hedge', 0.55], ['gwall', 0.75]] }, london: { stoop: 0.55, line: [['gwall', 0.55], ['hedge', 0.8]] },
  euro: { stoop: 0.3, line: [['hedge', 0.4], ['gwall', 0.6], ['picket', 0.7]] }, paris: { stoop: 0.2, line: [['gwall', 0.6], ['hedge', 0.75]] },
  med: { stoop: 0.2, line: [['gwall', 0.6], ['hedge', 0.75]] }, iberia: { stoop: 0.1, line: [['gwall', 0.65], ['hedge', 0.8]] }, luso: { stoop: 0.2, line: [['gwall', 0.6], ['hedge', 0.75]] },
  bayarea: { stoop: 0.75, porch: 0.15, line: [['gwall', 0.3], ['hedge', 0.55]] },
  cascadia: { stoop: 0.6, porch: 0.75, wide: true, line: [['gwall', 0.3], ['hedge', 0.55], ['picket', 0.68]] },
  dry: { stoop: 0.3, porch: 0.4, line: [['gwall', 0.4], ['hedge', 0.6]] },
  nordic: { stoop: 0.4, porch: 0.3, line: [['hedge', 0.35], ['picket', 0.7]] },
  tropic: { stoop: 0.3, porch: 0.35, line: [['muro', 0.62], ['gwall', 0.82], ['hedge', 0.9]] }, africa: { stoop: 0.15, porch: 0.4, line: [['muro', 0.55], ['gwall', 0.8], ['hedge', 0.88]] }, isles: { stoop: 0.25, porch: 0.7, line: [['muro', 0.3], ['gwall', 0.8], ['hedge', 0.88]] },
  aus: { stoop: 0.25, porch: 0.7, wide: true, lace: 0.6, line: [['gwall', 0.36], ['picket', 0.6], ['hedge', 0.82]] }, nz: { stoop: 0.35, porch: 0.65, wide: true, lace: 0.35, line: [['picket', 0.36], ['hedge', 0.7], ['gwall', 0.8]] },
  bali: { stoop: 0.1, porch: 0.6, line: [['bwall', 0.92]], shrine: 0.85 },
  asia: { stoop: 0.1, line: [['gwall', 0.55], ['hedge', 0.8]] }, japan: { stoop: 0.1, line: [['gwall', 0.6], ['hedge', 0.85]], walls: [['aircon', 0.34], ['pots', 0.72]] },
};
const BACK = 0.3;                  // from the back of the sidewalk to what stands there
const PIECE = 4, GATE = 0.8;       // the longest piece, and half the way through to the door
// What stands by the way out at the back: bins on wheels at a house, a dumpster or a pile of pallets and crates at everything else; share of the doors, m from the door's middle to it, from the wall
export const REAR = { bins: 0.6, dumpster: 0.55, pallets: 0.85, door: 0.98, wall: 0.16, most: 90 };
export const BED = { share: 0.6, least: 1.8, most: 5.2 };      // of the walls of houses; m
const REACH = 4;                   // m a wall higher than you goes on beyond the house, to meet the neighbor's halfway
export const LEVEL = { over: 0.4, under: 0.62, most: 5 };      // a porch where the ground slopes: m the ground may stand over the foot of the house, and lie under it; the most steps
// How many steps there are down from a porch whose corners stand at the heights G, at a house with its foot at y; 0: it is too steep for one
export function stepsDown(q, G, y, g) {
  if (Math.max(...G) - y > LEVEL.over || y - Math.min(...G) > LEVEL.under) return 0; const c = Math.cos(q.yaw), s = Math.sin(q.yaw), rise = STOOP_H / 3; let n = 2;
  for (; n <= LEVEL.most; n++) { const z = KIT.porch.d / 2 + (n - 2) * PORCH.tread + 0.15, a = q.door || 0, at = g(q.x + a * c + z * s, q.z - a * s + z * c); if (y + STOOP_H - n * rise - at < rise + 0.1) return n; } return 0;
}
const DEEP = [4.7, 14];            // how far a house with a front yard stands from its curb

export const LEAST = [2.4, 0.4];      // a front fence, hedge or low wall stands only when this much of it can: m, and of the length of the front
export const LONE = 4;      // m: ... and this much when all of it is on one side of the garden path
/** As dressStreets; paths: mapped footpaths (paths.js), kept free: a yard ends where one runs past the house; taken: what already stands there ({ t, x, z, yaw }). Marks a building with a stoop (`b.stoop`), so its door is drawn at the top of it. slabs: how many back doors get one, the nearest first; fronts: how many houses past `max` still get their porch or stoop. */
export function frontYards({ buildings = [], roads = [], cuts = null, ok = () => true, keep = [], taken = [], paths = [], climate = 'mixed', base = null, reach = 200, max = 160, walks = 140, beds = 110, slabs = 90, fronts = 45 } = {}) {
  const out = [], near = streetNear(roads), street = streetSide(roads), against = neighbours(buildings.filter((b) => !b.far)), Y = YARDS[climate] || YARDS.mixed, g = base || (() => 0);
  const onPath = paths.length ? makeBlocker({ segs: paths.flatMap((w) => w.pts.slice(1).map((b, i) => ({ a: w.pts[i], b, pad: w.hw + 0.15 }))) }) : () => false;
  const spots = new Map(), C = 4, K = (i, j) => i * 65536 + j, note = (x, z, r) => { const k = K(Math.floor(x / C), Math.floor(z / C)); if (!spots.has(k)) spots.set(k, []); spots.get(k).push([x, z, r]); };
  // everything standing about, as rows of small discs
  const discs = (q) => { const S = KIT[q.t], w = q.w || S.w, d = q.d || S.d, n = Math.max(1, Math.round(w / 0.6)), m = Math.max(1, Math.round(d / 0.6)), c = Math.cos(q.yaw), s = Math.sin(q.yaw), L = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = ((i + 0.5) / n - 0.5) * w, b = ((j + 0.5) / m - 0.5) * d; L.push([q.x + a * c + b * s, q.z - a * s + b * c, Math.hypot(w / n, d / m) / 2]); } return L; };
  for (const q of keep) note(q.x, q.z, q.r || 0.4); for (const q of taken) for (const e of discs(q)) note(...e);
  const free = (L) => L.every(([x, z, r]) => { const i = Math.floor(x / C), j = Math.floor(z / C); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = spots.get(K(i + a, j + b)); if (L) for (const q of L) { const u = q[0] - x, v = q[1] - z, m = q[2] + r + 0.1; if (u * u + v * v < m * m) return false; } } return true; });
  const clear = (q) => {
    const P = corners(q), L = discs(q);
    for (const p of [...P, ...L.map(([x, z]) => ({ x, z }))]) { if (!ok(p.x, p.z) || onPath(p.x, p.z)) return false; const e = near(p.x, p.z); if (e && e.d - e.r.hw < LANE + CLEAR) return false; }
    return free(L) ? L : null;
  };
  const list = buildings.map((b) => { let x = 0, z = 0; for (const p of b.pts) { x += p.x / b.pts.length; z += p.z / b.pts.length; } return { b, d: Math.hypot(x, z) }; }).filter((q) => q.d < reach && !q.b.far && q.b.h > 2.5 && !(q.b.h0 > 0)).sort((p, q) => p.d - q.d || p.b.id - q.b.id);
  // how much room there is beside a house along its street, on either side of it: [m before it, m after]
  let rows = null; const beside = (b, e, s0, s1) => {
    if (!rows) { rows = new Map(); for (const { b: q } of list) { let x = 0, z = 0; for (const p of q.pts) { x += p.x / q.pts.length; z += p.z / q.pts.length; } const m = near(x, z); if (!m) continue; const k = m.ri * 2 + (m.side > 0 ? 1 : 0), S = q.pts.map((p) => m.s + (p.x - m.x) * m.dx + (p.z - m.z) * m.dz); if (!rows.has(k)) rows.set(k, []); rows.get(k).push([q, Math.min(...S), Math.max(...S)]); } }
    let lo = 2 * REACH, hi = 2 * REACH; for (const [q, a, c] of rows.get(e.ri * 2 + (e.side > 0 ? 1 : 0)) || []) if (q !== b) { if (c <= e.s + s0 + 0.5) lo = Math.min(lo, e.s + s0 - c); else if (a >= e.s + s1 - 0.5) hi = Math.min(hi, a - e.s - s1); } return [Math.max(0.05, lo / 2), Math.max(0.05, hi / 2)];
  };
  const planted = [], pads = [], behind = []; let only = 0, more = 0, sides = 0;      // (sides: walls round a corner and gates, not counted either; only: houses past `max` that get no more than a path to the door, `walks` of them)
  for (const { b } of list) {
    const full = out.length - only - sides >= max, front = !full || more < fronts; if (full && only >= walks) break;
    const look = buildingLook(b, climate); if (look.kind === 'garage') continue; const plain = look.kind === 'office' || look.style === 'industrial' || look.style === 'tower'; if (plain && !slabs) continue;
    const at0 = base ? floorOf(b, look, wallRing(b.pts), b.h - (look.mansard ? MANSARD : 0), street, base) : 0, plan = planWalls(b, look, { blank: against(b), street, level: base ? (x, z) => base(x, z) - at0 : null }); if (look.style === 'house' && !full && !plain) planted.push({ b, plan });
    // a slab outside the way out at the back, unless it is paved there
    const rear = !full && pads.length < slabs && plan.quads.find((q) => q.flags & FLAG.back && q.flags & FLAG.ground && !(q.flags & FLAG.blank));
    if (rear) {
      const l = Math.hypot(rear.c.x - rear.a.x, rear.c.z - rear.a.z), s = (rear.door + 0.5 - rear.u0) * rear.bay / l, D = 0.58, q = { t: 'path', x: rear.a.x + (rear.c.x - rear.a.x) * s + rear.nx * D, z: rear.a.z + (rear.c.z - rear.a.z) * s + rear.nz * D, yaw: Math.atan2(rear.nx, rear.nz), d: 1.1, k: pick(b.id, 93) * 0.5, rear: true };
      if (corners(q).every((p) => Math.abs(g(p.x, p.z) - g(q.x, q.z)) < 0.06)) { const L = clear(q); if (L) { for (const v of L) note(...v); pads.push(q); } }
      // and beside it, on the side that has the room, what is taken out there
      const u = pick(b.id, 94), what = look.style === 'house' ? (u < REAR.bins ? 'bins' : '') : u < REAR.dumpster ? 'dumpster' : u < REAR.pallets ? 'pallets' : '';
      if (what && !b.part && behind.length < REAR.most) for (const e of pick(b.id, 95) < 0.5 ? [1, -1] : [-1, 1]) {
        const S = KIT[what], m = s * l + e * (REAR.door + S.w / 2), o = REAR.wall + S.d / 2; if (m - S.w / 2 < 0.3 || m + S.w / 2 > l - 0.3) continue;
        const v = { t: what, x: rear.a.x + (rear.c.x - rear.a.x) * m / l + rear.nx * o, z: rear.a.z + (rear.c.z - rear.a.z) * m / l + rear.nz * o, yaw: Math.atan2(rear.nx, rear.nz), k: pick(b.id, 96), back: `r${b.id}` };
        if (!corners(v).every((p) => Math.abs(g(p.x, p.z) - g(v.x, v.z)) < 0.08)) continue; const L = clear(v); if (!L) continue; for (const d of L) note(...d); behind.push(v); break;
      }
    }
    if (plain) continue;
    const w = plan.quads.find((q) => { if (!(q.flags & FLAG.door)) return false; const m = (q.door + 0.5 - q.u0) * q.bay, l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z); return m > 1.2 && m < l - 1.2; }); if (!w) continue;
    const l = Math.hypot(w.c.x - w.a.x, w.c.z - w.a.z), tx = (w.c.x - w.a.x) / l, tz = (w.c.z - w.a.z) / l, m = (w.door + 0.5 - w.u0) * w.bay, dx = w.a.x + tx * m, dz = w.a.z + tz * m, e = near(dx, dz), yaw = Math.atan2(w.nx, w.nz); if (!e) continue;
    const back = e.d - e.r.hw; if (back > DEEP[1]) continue;
    // the ground at the door has to be where the walls start, or the steps wouldn't meet it
    let foot = Infinity; for (const p of plan.ring) foot = Math.min(foot, g(p.x, p.z)); let out_ = 0;
    // a porch as wide as the house has room for, the steps at the door; its roof goes under the floor above
    const pw = Y.wide ? Math.min(l - 0.3, 9.5) : Math.min(l - 0.3, 3.3 + 3.2 * pick(b.id, 66)), top = Math.min(plan.floor, b.h) - 0.05;
    if (front && look.style === 'house' && pick(b.id, 67) < (Y.porch || 0) && !(Y.lace && terraceOf(plan, look, b, climate)) && pw >= 3 && top >= STOOP_H + PORCH.room && back - SIDEWALK_W > KIT.porch.d + 0.7) {
      const at = Math.max(pw / 2 + 0.15, Math.min(l - pw / 2 - 0.15, m)), D = KIT.porch.d / 2 + 0.01, q = { t: 'porch', x: w.a.x + tx * at + w.nx * D, z: w.a.z + tz * at + w.nz * D, yaw, w: pw, door: (m - at) * (tx * w.nz - tz * w.nx), top, k: pick(b.id, 62), col: [look.col.r, look.col.g, look.col.b], ...(Y.wide && { iron: coverOf(b, climate).kind === 'metal' ? coverOf(b, climate).col : [0.2, 0.21, 0.2], lace: pick(b.id, 68) < Y.lace }), ...(craftOf(b, look, climate) && Math.abs(m - at) < pw / 2 - PORCH.steps / 2 - PIER.w - 0.05 && { craft: stoneOf(b.id) }) };
      const G = corners(q).map((p) => g(p.x, p.z)), flat = G.every((v) => Math.abs(v - foot) < 0.12), steps = flat ? 2 : plan.base ? 0 : stepsDown(q, G, at0, g), out2 = KIT.porch.d + (steps - 2) * PORCH.tread, fits = steps && back - SIDEWALK_W > out2 + 0.7;
      if (!flat && fits) Object.assign(q, { y: at0, drop: Math.max(0, at0 - Math.min(...G, g(q.x + w.nx * (out2 - D) + tx * (m - at), q.z + w.nz * (out2 - D) + tz * (m - at)))), steps });      // (level on its slope, with as many steps as it takes)
      const L = Math.abs(q.door) < pw / 2 - PORCH.steps / 2 - 0.1 && fits && clear(q); if (L) { for (const v of L) note(...v); out.push(q); b.stoop = b.porch = true; out_ = out2; }
    }
    if (front && !out_ && pick(b.id, 61) < Y.stoop && plan.floor > STOOP_H + 2.45 && Math.abs(g(dx + w.nx, dz + w.nz) - foot) < 0.1) {
      const q = { t: 'stoop', x: dx + w.nx * (KIT.stoop.d / 2 + 0.01), z: dz + w.nz * (KIT.stoop.d / 2 + 0.01), yaw, w: look.style === 'house' ? 2 : 2.7, k: pick(b.id, 62), col: [look.col.r, look.col.g, look.col.b] }, L = clear(q);
      if (L) { for (const v of L) note(...v); out.push(q); b.stoop = true; out_ = KIT.stoop.d; }
    }
    if (full && out_) { more++; only++; out.at(-1).more = true; }
    // a front yard: only where the house looks at its street
    const ox = -e.dz * e.side, oz = e.dx * e.side; if (back < DEEP[0] || w.nx * ox + w.nz * oz > -0.93 || !(e.r.walk && (e.side > 0 ? e.r.walk.right : e.r.walk.left))) continue;
    const kind = (Y.line.find(([, s]) => pick(b.id, 63) < s) || [null])[0], yard = (() => { for (let t = 0.2; t < back - SIDEWALK_W; t += 0.2) if (onPath(dx + w.nx * t, dz + w.nz * t)) return t; return back - SIDEWALK_W; })(), from = yard - out_ - 0.05; let laid = [];      // (yard: how deep it is; laid: where the path is, noted once the wall or hedge stands right beside it)
    if (from > 0.8) { const D = out_ + from / 2 + 0.02, q = { t: 'path', x: dx + w.nx * D, z: dz + w.nz * D, yaw, d: from, k: pick(b.id, 64), ...(full ? { plain: true } : {}) }, L = clear({ ...q, d: Math.max(0.4, from - 0.6) }); if (L) { laid = L; out.push(q); if (full) only++; } }
    if (full || !kind || yard < 2.2) { for (const v of laid) note(...v); continue; }
    const along = (p) => (p.x - e.x) * e.dx + (p.z - e.z) * e.dz, s = [along(w.a), along(w.c)].sort((a, c) => a - c), S = KIT[kind], D = e.d - yard + BACK + S.d / 2, turn = Math.atan2(ox, oz);
    const mid = ((w.nx * e.dx + w.nz * e.dz) * (e.d - D)) / -(w.nx * ox + w.nz * oz);      // (where the path crosses the line, m along from the door: a house may stand at an angle to its street)
    const post = kind === 'bwall' ? KIT.bgate.w : 0;      // (a gate in two halves, one on each side of the path: the wall begins beside them)
    if (post) {
      const both = [-1, 1].map((side) => [side, mid + side * (GATE + post / 2)]).map(([side, at]) => ({ t: 'bgate', x: e.x + e.dx * at + ox * D, z: e.z + e.dz * at + oz * D, yaw: turn + Math.PI, k: pick(b.id, 65), s: side * e.side })), L = both.map((q) => { const v = near(q.x, q.z); return v && Math.abs(v.d - D) < 0.5 && Math.abs(g(q.x, q.z) - foot) < 0.4 && clear(q); });
      if (L.every(Boolean)) { out.push(...both); laid.push(...L.flat()); }
    }
    if (post && pick(b.id, 71) < 0.6) { const at = mid + GATE + 0.15, o = D + KIT.bgate.d / 2 + 0.16, q = { t: 'offering', x: e.x + e.dx * at + ox * o, z: e.z + e.dz * at + oz * o, yaw: turn + Math.PI, k: pick(b.id, 72) }, L = clear(q); if (L) out.push(q); }
    // a wall higher than you has gates of iron, at the path and at the drive, and reaches to the neighbor's
    const tall = kind === 'muro', more_ = tall ? beside(b, e, s[0], s[1]) : [0.4, 0.4], ends = [s[0] - more_[0], s[1] + more_[1]], paint = [look.col.r, look.col.g, look.col.b];
    const drives = (cuts && cuts[e.ri] || []).filter(([c0, c1, sd]) => sd === e.side && c1 + 0.6 > e.s + ends[0] && c0 - 0.6 < e.s + ends[1]).map(([c0, c1]) => [c0 - 0.6 - e.s, c1 + 0.6 - e.s]);
    let way = [mid - GATE - post, mid + GATE + post]; if (tall) for (let i = drives.length - 1; i >= 0; i--) if (drives[i][0] < way[1] + 0.4 && drives[i][1] > way[0] - 0.4) { way = [Math.min(way[0], drives[i][0]), Math.max(way[1], drives[i][1])]; drives.splice(i, 1); }      // (path and drive side by side: one gate)
    if (tall) for (const [a, c] of [way, ...drives]) {
      const at = (a + c) / 2, q = { t: 'portao', x: e.x + e.dx * at + ox * D, z: e.z + e.dz * at + oz * D, yaw: turn + Math.PI, w: c - a - 0.012, k: pick(b.id, 73), col: paint }; if (corners(q).some((p) => Math.abs(g(p.x, p.z) - g(q.x, q.z)) > 0.25)) continue;
      const L = clear(q); if (L) { out.push(q); sides++; laid.push(...L); }
    }
    const stands = [Infinity, -Infinity], runs = []; for (let [a, c] of [[ends[0], way[0]], [way[1], ends[1]]]) { for (const [d0, d1] of drives.slice().sort((p, q) => p[0] - q[0])) if (d1 > a && d0 < c) { runs.push([a, d0]); a = d1; } runs.push([a, c]); }      // (nothing across a drive)
    const first = out.length, noted = laid.length;
    for (const [a, c] of runs) {
      if (c - a < (tall ? 0.4 : 1)) continue; const n = Math.ceil((c - a) / PIECE), W = (c - a) / n;
      for (let i = 0; i < n; i++) {
        const at = a + (i + 0.5) * W, q = { t: kind, x: e.x + e.dx * at + ox * D, z: e.z + e.dz * at + oz * D, yaw: turn + Math.PI, w: W - 0.012, k: pick(b.id, 65), col: paint };
        // (the street may bend away from under it, and the ground may drop)
        if (corners(q).some((p) => { const v = near(p.x, p.z); return !v || Math.abs(v.d - v.r.hw - (D - e.r.hw)) > 0.7; }) || Math.abs(g(q.x + e.dx * W / 2, q.z + e.dz * W / 2) + g(q.x - e.dx * W / 2, q.z - e.dz * W / 2) - 2 * g(q.x, q.z)) > 0.12) continue;
        const L = clear(q); if (!L) continue; stands[0] = Math.min(stands[0], at - W / 2); stands[1] = Math.max(stands[1], at + W / 2); laid.push(...(tall ? L.filter((v) => { const o = along({ x: v[0], z: v[1] }); return o - v[2] > ends[0] + 0.5 && o + v[2] < ends[1] - 0.5; }) : L)); out.push(q);      // (the ends of a high wall stay free for the neighbor's to join on; noted when all of it stands: its pieces touch each other)
      }
    }
    // (trees, poles and drives leave some fronts with a piece or two that closes nothing off: rather none than that)
    if (!tall) { const up = out.slice(first), whole = runs.reduce((v, [a, c]) => v + Math.max(0, c - a), 0), stand = up.reduce((v, q) => v + q.w, 0); if (up.length && (stand < LEAST[0] || stand < whole * LEAST[1] || (stand < LONE && (stands[0] > mid || stands[1] < mid)))) { out.length = first; laid.length = noted; } }
    // and it turns the corner, back to the front of the house (between two walled yards: once)
    if (tall && stands[0] < stands[1]) for (const end of [0, 1]) {
      const at = stands[end] + (end ? -0.1 : 0.1), from = D + S.d / 2, L_ = e.d - from; if (L_ < 1 || (end ? at < way[1] : at > way[0])) continue;
      const n = Math.ceil(L_ / PIECE), W = L_ / n; for (let i = 0; i < n; i++) {
        const o = from + (i + 0.5) * W, q = { t: kind, x: e.x + e.dx * at + ox * o, z: e.z + e.dz * at + oz * o, yaw: turn + (end ? 1 : -1) * Math.PI / 2, w: W - 0.012, k: pick(b.id, 65), col: paint, side: true }, h = [-1, 0, 1].map((k) => g(q.x + ox * k * W / 2, q.z + oz * k * W / 2));
        if (Math.abs(h[0] + h[2] - 2 * h[1]) > 0.12) break; const L = clear(q); if (!L) break; out.push(q); sides++; laid.push(...L.filter((v) => (v[0] - e.x) * ox + (v[1] - e.z) * oz > D + 1.1));      // (at the line itself the neighbor's wall may join on)
      }
    }
    for (const v of laid) note(...v);
    // the shrine of the house, in a corner of the yard behind the wall
    if (pick(b.id, 68) < (Y.shrine || 0)) for (const end of pick(b.id, 69) < 0.5 ? [0, 1] : [1, 0]) {
      const S = KIT.shrine, at = end ? s[1] - S.w / 2 : s[0] + S.w / 2, deep = D + S.d / 2 + 0.56, q = { t: 'shrine', x: e.x + e.dx * at + ox * deep, z: e.z + e.dz * at + oz * deep, yaw: turn + Math.PI, k: pick(b.id, 65) };
      if (Math.abs(at - mid) < GATE + S.w || deep + S.d / 2 > e.d - 0.5 || Math.max(...corners(q).map((p) => g(p.x, p.z))) - Math.min(...corners(q).map((p) => g(p.x, p.z))) > 0.15) continue; const L = clear(q); if (!L) continue; for (const v of L) note(...v); out.push(q); break;
    }
  }
  // Flower beds and low shrubs along the walls of the houses, whichever side they are on: under the windows, not before a door
  // or where something stands already, and not on a slope that would lift one end of them off the ground
  out.push(...pads, ...behind); let n = 0;
  const alongside = (t, b, e, i, doors) => {
    const S = KIT[t], D = S.d / 2 + 0.05; for (const f of pick(b.id, 110 + i) < 0.5 ? [0.2, 0.75, 0.5] : [0.8, 0.3, 0.5]) {
      const at = Math.max(S.w / 2 + 0.3, Math.min(e.l - S.w / 2 - 0.3, e.l * f)); if (doors.some((d) => Math.abs(d - at) < S.w / 2 + 0.75)) continue;
      const q = { t, x: e.a.x + e.tx * at + e.nx * D, z: e.a.z + e.tz * at + e.nz * D, yaw: Math.atan2(e.nx, e.nz), k: pick(b.id, 90 + i * 3) }, C = corners(q).map((p) => g(p.x, p.z)); if (Math.max(...C) - Math.min(...C) > 0.12) continue;
      const L = clear(q); if (!L) continue; for (const v of L) note(...v); out.push(q); return true;
    } return false;
  };
  // (not in front of a shop window, nor round a supermarket)
  const onShops = (b, plan, e) => buildingLook(b, climate).big || plan.quads.some((q) => q.row === ROW.shop && Math.abs(q.nx - e.nx) + Math.abs(q.nz - e.nz) < 0.01 && Math.abs((q.a.x - e.a.x) * e.nx + (q.a.z - e.a.z) * e.nz) < 0.05);
  for (const { b, plan } of planted) for (const [i, e] of plan.edges.entries()) {
    if (n >= beds) return out;
    const k = pick(b.id, 70 + i); if (k > BED.share || e.l < BED.least + 0.8 || onShops(b, plan, e)) continue;
    const doors = plan.quads.filter((q) => q.flags & (FLAG.door | FLAG.back) && q.flags & FLAG.ground && Math.abs((q.a.x - e.a.x) * e.nx + (q.a.z - e.a.z) * e.nz) < 0.05).map((q) => (q.a.x - e.a.x) * e.tx + (q.a.z - e.a.z) * e.tz + (q.door + 0.5 - q.u0) * q.bay);
    // one bed on a short wall, two with a gap between them on a long one
    // (in Japan there is hardly room for a bed: plants in pots, or an air conditioner)
    const small = Y.walls && (Y.walls.find(([, s]) => pick(b.id, 100 + i) < s) || [null])[0]; if (small) { if (alongside(small, b, e, i, doors)) n++; continue; }
    const long = e.l - 0.8, m = long > 8 ? 2 : 1, W = Math.min(BED.most, (long - (m - 1) * 1.2) / m) * (0.7 + 0.3 * pick(b.id, 80 + i));
    for (let j = 0; j < m && n < beds; j++) {
      const at = e.l * (j + 0.5) / m; if (doors.some((d) => Math.abs(d - at) < W / 2 + 1.1)) continue;
      const D = KIT.bed.d / 2 + 0.04, q = { t: 'bed', x: e.a.x + e.tx * at + e.nx * D, z: e.a.z + e.tz * at + e.nz * D, yaw: Math.atan2(e.nx, e.nz), w: W, k: pick(b.id, 90 + i * 3 + j) };
      const C = corners(q).map((p) => g(p.x, p.z)); if (Math.max(...C) - Math.min(...C) > 0.35 || W < BED.least) continue;
      if (!corners(q).every((p, h, P) => [0, 0.25, 0.5, 0.75].every((f) => ok(p.x + (P[(h + 1) % 4].x - p.x) * f, p.z + (P[(h + 1) % 4].z - p.z) * f)))) continue;      // (nor into the corner of the house next door)
      const L = clear(q); if (!L) continue; for (const v of L) note(...v); out.push(q); n++;
    }
  }
  return out;
}
