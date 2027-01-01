// What the ground between Kickline City's streets and buildings is: lawns, brick courtyards, car parks and
// the concrete paths around them. It used to be one bare brown floor. The plan is a small picture of the
// city from above, one channel per kind of ground, which render.js samples in the shader: no extra
// geometry and no extra draw. Flat everywhere, so nothing about the riding changes.
// Pure (tested in tests/lots.accuracy.test.js).
import { GRIT } from './noise.js';
import { SIDEWALK_W } from './streets.js';

export const PARCEL = 24, PATH = 1.5;       // parcels line up with the world's grid, a path runs around each
export const APRON = 1.9;                    // concrete along every wall
export const SPOT_EDGE = 3;                  // and around every park
export const STALL = { w: 2.7, d: 5.2, line: 0.1 };
export const KINDS = ['lawn', 'lot', 'court'];      // channel 0, 1, 2; none of them = concrete slabs
const WELL = 0.8;                            // half the square of earth a tree stands in where it's paved

const hash = (i, j) => { let h = Math.imul(i + 911, 374761393) ^ Math.imul(j + 577, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// the parcels: what each square of the grid is. Trees make it green or a courtyard; an empty one next to
// buildings can be their car park.
export function parcels({ size, trees = [], buildings = [], spots = [], roads = [] }) {
  const n = Math.ceil((size + 6) / PARCEL), count = new Map(), key = (x, z) => `${Math.floor(x / PARCEL)}:${Math.floor(z / PARCEL)}`;
  for (const t of trees) count.set(key(t.x, t.z), (count.get(key(t.x, t.z)) || 0) + 1);
  const cut = [...spots.map(({ bounds: b }) => b), ...roadRects(roads, SIDEWALK_W)];
  const out = [];
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const x0 = i * PARCEL, z0 = j * PARCEL, x1 = x0 + PARCEL, z1 = z0 + PARCEL, t = count.get(`${i}:${j}`) || 0, r = hash(i, j);
    const hits = (b) => b[0] < x1 && b[1] > x0 && b[2] < z1 && b[3] > z0;
    // (a car park needs its whole square: half of one, cut by a street, has nowhere to drive)
    const whole = !cut.some(hits), by = buildings.some((b) => hits([b.x - b.sx / 2 - 12, b.x + b.sx / 2 + 12, b.z - b.sz / 2 - 12, b.z + b.sz / 2 + 12]));
    const kind = t ? (r < 0.72 ? 'lawn' : 'court') : whole && by && r < 0.6 ? 'lot' : r < 0.8 ? 'lawn' : 'court';
    out.push({ i, j, x0, z0, x1, z1, kind, trees: t });
  }
  return out;
}

function roadRects(roads, more) {
  const out = [];
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], k = r.hw + more;
    out.push([Math.min(a.x, b.x) - k, Math.max(a.x, b.x) + k, Math.min(a.z, b.z) - k, Math.max(a.z, b.z) + k]);
  }
  return out;
}

// the strip from a building's face to the sidewalk in front of it: nobody has to cross a lawn to a shop door
export const FRONT = 8;
function fronts(buildings, roads) {
  const out = [];
  for (const [x0, x1, z0, z1] of roadRects(roads, SIDEWALK_W)) for (const b of buildings) {
    const bx0 = b.x - b.sx / 2, bx1 = b.x + b.sx / 2, bz0 = b.z - b.sz / 2, bz1 = b.z + b.sz / 2;
    if (x1 - x0 > z1 - z0) {
      if (bx0 < x0 || bx1 > x1) continue;
      if (bz0 >= z1 && bz0 - z1 < FRONT) out.push([bx0 - APRON, bx1 + APRON, z1, bz0]);
      if (bz1 <= z0 && z0 - bz1 < FRONT) out.push([bx0 - APRON, bx1 + APRON, bz1, z0]);
    } else {
      if (bz0 < z0 || bz1 > z1) continue;
      if (bx0 >= x1 && bx0 - x1 < FRONT) out.push([x1, bx0, bz0 - APRON, bz1 + APRON]);
      if (bx1 <= x0 && x0 - bx1 < FRONT) out.push([bx1, x0, bz0 - APRON, bz1 + APRON]);
    }
  }
  return out;
}

// { px: RGBA bytes, n, half, cell }: how much of each cell is lawn, car park, courtyard
export function cityLots({ size, roads = [], buildings = [], spots = [], pockets = [], trees = [] }, { cell = 0.5 } = {}) {
  const list = parcels({ size, trees, buildings, spots: [...spots, ...pockets], roads });
  const n = Math.ceil((size + 6) * 2 / cell / 4) * 4, half = n * cell / 2, px = new Uint8Array(n * n * 4), all = new Uint32Array(px.buffer);
  // a rectangle of one kind over whatever was there; edge cells keep the part it doesn't cover
  const paint = (x0, x1, z0, z1, ch) => {
    const a0 = (x0 + half) / cell, a1 = (x1 + half) / cell, b0 = (z0 + half) / cell, b1 = (z1 + half) / cell;
    // (the cells it covers whole, a row at a stroke: nearly all of them)
    const i0 = Math.max(0, Math.ceil(a0)), i1 = Math.min(n, Math.floor(a1)), full = ch < 0 ? 0 : 255 << (ch * 8);
    for (let j = Math.max(0, Math.floor(b0)); j < Math.min(n, Math.ceil(b1)); j++) {
      const cz = Math.min(j + 1, b1) - Math.max(j, b0), whole = cz === 1 && i1 > i0; if (whole) all.fill(full, j * n + i0, j * n + i1);
      for (let i = Math.max(0, Math.floor(a0)); i < Math.min(n, Math.ceil(a1)); i++) {
        if (whole && i === i0) { i = i1 - 1; continue; }
        const c = cz * (Math.min(i + 1, a1) - Math.max(i, a0)), o = (j * n + i) * 4;
        for (let k = 0; k < 3; k++) px[o + k] = Math.round(px[o + k] * (1 - c) + (k === ch ? 255 * c : 0));
      }
    }
  };
  const at = new Map(list.map((p) => [`${p.i}:${p.j}`, p]));
  for (const p of list) {
    // two car parks side by side are one
    const m = (di, dj) => { const o = at.get(`${p.i + di}:${p.j + dj}`); return p.kind === 'lot' && o && o.kind === 'lot' ? 0 : PATH / 2; };
    paint(p.x0 + m(-1, 0), p.x1 - m(1, 0), p.z0 + m(0, -1), p.z1 - m(0, 1), KINDS.indexOf(p.kind));
  }
  for (const b of buildings) paint(b.x - b.sx / 2 - APRON, b.x + b.sx / 2 + APRON, b.z - b.sz / 2 - APRON, b.z + b.sz / 2 + APRON, -1);
  for (const q of fronts(buildings, roads)) paint(...q, -1);
  for (const { bounds: b } of spots) paint(b[0] - SPOT_EDGE, b[1] + SPOT_EDGE, b[2] - SPOT_EDGE, b[3] + SPOT_EDGE, -1);
  for (const { bounds: b } of pockets) paint(b[0] - 0.6, b[1] + 0.6, b[2] - 0.6, b[3] + 0.6, -1);
  for (const q of roadRects(roads, SIDEWALK_W)) paint(...q, -1);
  // bare(x0, x1, z0, z1): no lawn there after all
  const plan = { px, n, half, cell, parcels: list, bare: (...q) => paint(...q, -1) };
  for (const t of trees) if (kindAt(plan, t.x, t.z) !== 'lawn') paint(t.x - WELL, t.x + WELL, t.z - WELL, t.z + WELL, 0);
  return plan;
}

// The ground is drawn in squares TILE m wide: one with a ramp on it, or whose middle is in a park, is a park's concrete to
// its edges (render.js buildGround). 0: the town's ground, 1: concrete, 2: with something built on it. Worked out once for a world
export const TILE = 10;
export function groundTiles(w) {
  if (w.groundTiles) return w.groundTiles; const N = Math.ceil(w.size / TILE), out = new Uint8Array(4 * N * N);
  for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
    const x0 = i * TILE, z0 = j * TILE; let k = w.spotAt(x0 + TILE / 2, z0 + TILE / 2) ? 1 : 0;
    if (!w.levelIn || !w.levelIn(x0, z0, x0 + TILE, z0 + TILE)) for (let a = 0; a <= TILE && k < 2; a += 0.5) for (let b = 0; b <= TILE; b += 0.5) if (Math.abs(w.height(x0 + a, z0 + b, true)) > 1e-4) { k = 2; break; }
    out[(j + N) * 2 * N + i + N] = k;
  }
  return (w.groundTiles = { N, at: (i, j) => out[(j + N) * 2 * N + i + N] });
}
// No lawn under that concrete: the grass would grow through it. Done once, when the ground is drawn: starting up shouldn't wait for it
export function clearConcrete(plan, w) {
  if (plan.cleared) return plan; plan.cleared = true; const G = groundTiles(w), L = KINDS.indexOf('lawn'); for (let j = 0; j < plan.n; j++) for (let i = 0; i < plan.n; i++) {
    const o = (j * plan.n + i) * 4; if (!plan.px[o + L]) continue; const a = Math.floor(((i + 0.5) * plan.cell - plan.half) / TILE), b = Math.floor(((j + 0.5) * plan.cell - plan.half) / TILE);
    if (a >= -G.N && a < G.N && b >= -G.N && b < G.N && G.at(a, b)) plan.px[o + L] = 0;
  }
  return noSlivers(plan);
}
// A strip of anything too narrow to be there (between a wall's apron and a path, say) is paved over: all it showed was its two curbs
export const SLIVER = 1.5;      // m
export function noSlivers(plan) {
  const { n, px, cell } = plan, least = (SLIVER / cell - 0.05) * 255, all = new Uint32Array(px.buffer, px.byteOffset, n * n), from = [-1, -1, -1], sum = [0, 0, 0];
  // along the rows, then along the columns; bare concrete, most of it, is passed over a whole cell at a time
  for (const [step, line] of [[1, n], [n, 1]]) for (let j = 0; j < n; j++) {
    let open = 0; for (let i = 0, c = j * line; i <= n; i++, c += step) {
      if (i < n && !open && !all[c]) continue;
      for (let k = 0; k < 3; k++) { const v = i < n ? px[c * 4 + k] : 0; if (v) { if (from[k] < 0) { from[k] = i; sum[k] = 0; open++; } sum[k] += v; } else if (from[k] >= 0) { if (sum[k] < least) for (let q = from[k]; q < i; q++) px[(j * line + q * step) * 4 + k] = 0; from[k] = -1; open--; } }
    }
  }
  return plan;
}

// what you stand on: 'lawn', 'lot', 'court', or 'slab' (concrete)
export function kindAt(plan, x, z) {
  const i = Math.floor((x + plan.half) / plan.cell), j = Math.floor((z + plan.half) / plan.cell);
  if (i < 0 || j < 0 || i >= plan.n || j >= plan.n) return 'slab';
  const o = (j * plan.n + i) * 4;
  for (let k = 0; k < 3; k++) if (plan.px[o + k] > 127) return KINDS[k];
  return 'slab';
}

// The painted bays of the car parks: two rows of eight along a parcel's long sides, nose to the edge. Only
// bays that are all car park (none under a wall's apron) are listed; the shader draws the same lines.
export const BAYS = Math.floor((PARCEL - 2) / STALL.w);
export const BAY0 = (PARCEL - BAYS * STALL.w) / 2;
export function bays(plan) {
  const out = [];
  for (const p of plan.parcels) {
    if (p.kind !== 'lot') continue;
    for (const s of [0, 1]) for (let k = 0; k < BAYS; k++) {
      const x = p.x0 + BAY0 + (k + 0.5) * STALL.w, z = s ? p.z1 - PATH / 2 - STALL.d / 2 : p.z0 + PATH / 2 + STALL.d / 2;
      let ok = true;
      for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) if (kindAt(plan, x + u * (STALL.w / 2 - 0.15), z + v * (STALL.d / 2 - 0.4)) !== 'lot') ok = false;
      if (ok) out.push({ x, z, dx: 0, dz: s ? 1 : -1, parcel: `${p.i}:${p.j}`, k, r: hash(p.i * 31 + k, p.j * 17 + s) });
    }
  }
  return out;
}

const f = (v) => (Number.isInteger(v) ? v + '.0' : String(v));
// the shader's side: colour for a spot on the flat ground. Edges are cut sharp halfway between two cells and
// get a concrete curb line; fine grain fades with distance so it never shimmers.
export const LOTS_GLSL = GRIT + `
float kLawn = 0.0;      // (how much of it is grass: snow.js)
uniform sampler2D uLots; uniform vec2 uLotsR;
vec3 kLots(vec3 wp, float dist) {
  vec2 p = wp.xz, uv = (p + uLotsR.x) * uLotsR.y;
  vec3 k = texture2D(uLots, uv).rgb;
  vec2 px = fwidth(p); float fine = sqrt(px.x * px.y) + 0.0005, w = clamp(px.x + px.y, 0.02, 0.5), near = 1.0 - smoothstep(18.0, 80.0, dist), mid = 1.0 - smoothstep(60.0, 220.0, dist);
  vec3 on = smoothstep(vec3(0.5 - w), vec3(0.5 + w), k); kLawn = on.r;
  float big = kN(p * 0.07 + 3.1), m = kN(p * 0.6), g = on.r < 1.0 ? kGrit(p, 55.0, fine) : 0.5;
  // each pixel works out only the kind it stands on (two along an edge)
  vec3 c = vec3(0.0); float rest = 1.0 - on.r - on.g - on.b;
  if (rest > 0.0) {      // slabs, 1.5 m
    vec2 q = abs(fract(p / 1.5) - 0.5);
    vec3 s = vec3(0.40, 0.387, 0.362) * (0.9 + 0.1 * m + 0.08 * big);
    s *= 1.0 + mid * (0.08 * (kH(floor(p / 1.5)) - 0.5) + near * 0.1 * (g - 0.5));
    s *= 1.0 - mid * 0.3 * smoothstep(0.488 - w * 0.6, 0.5, max(q.x, q.y)) / (1.0 + w * 14.0);
    c += s * rest;
  }
  if (on.r > 0.0) {      // grass: mown stripes, clumps, blades, a few dry patches
    vec3 s = mix(vec3(0.115, 0.215, 0.050), vec3(0.165, 0.265, 0.070), 0.55 * m + 0.45 * big);
    s *= 1.0 + 0.09 * smoothstep(-0.2, 0.2, sin(p.x * 2.618)) * mid;
    s = mix(s, vec3(0.26, 0.25, 0.10), 0.45 * smoothstep(0.5, 0.85, 0.7 * big + 0.3 * m));
    if (near > 0.0) {      // (and close up what it is made of: blades, and soil with stones in it where it is worn, splat.js)
      float bare = smoothstep(0.62, 0.84, 0.6 * (1.0 - big) + 0.4 * m); s = mix(s, vec3(0.27, 0.2, 0.125), 0.8 * bare * near);
      s *= kSplat(vec4(1.0 - 0.85 * bare, 0.75 * bare, 0.4 * bare, 0.0), p, near); kRelief *= on.r;
    }
    c += s * on.r;
  }
  if (on.g > 0.0) {      // asphalt with painted bays
    vec3 s = vec3(0.125, 0.125, 0.132) * (0.85 + 0.35 * kN(p * 0.9 + 4.0) + near * 0.35 * (g - 0.5));
    s *= 1.0 - 0.22 * smoothstep(0.6, 0.75, kN(p * 0.13 + 21.0));
    vec2 pc = mod(p, ${f(PARCEL)});
    float zz = min(pc.y, ${f(PARCEL)} - pc.y), bx = (pc.x - ${f(BAY0)}) / ${f(STALL.w)};
    float ln = abs(bx - floor(bx + 0.5)) * ${f(STALL.w)}, row = step(${f(PATH / 2)}, zz) * step(zz, ${f(PATH / 2 + STALL.d)}) * step(-0.05, bx) * step(bx, ${f(BAYS + 0.05)});
    float pw = max(w, 0.02), pt = row * (1.0 - smoothstep(${f(STALL.line / 2)}, ${f(STALL.line / 2)} + pw, ln)) * min(1.0, ${f(STALL.line)} / pw);
    c += mix(s, vec3(0.62, 0.61, 0.57), pt * (0.55 + 0.35 * m)) * on.g;
  }
  if (on.b > 0.0) {      // brick, laid in pairs (basket weave)
    vec3 s = vec3(0.285, 0.165, 0.122) * (0.88 + 0.2 * big + 0.1 * m);
    if (near > 0.0) {
      vec2 bp = p / 0.32, bc = floor(bp), bf = fract(bp); if (mod(bc.x + bc.y, 2.0) > 0.5) bf = bf.yx;
      float mo = max(smoothstep(0.46, 0.5, abs(bf.x - 0.5)), smoothstep(0.42, 0.5, abs(fract(bf.y * 2.0) - 0.5)));
      s *= 1.0 + near * (0.34 * (kH(bc * 2.0 + floor(bf.y * 2.0)) - 0.5) - 0.42 * mo);
    }
    c += s * (1.0 - (1.0 - near) * 0.06) * on.b;
  }
  float t = max(k.r, max(k.g, k.b));
  // the curb around each: a hand's width of pale concrete just outside the edge
  float curb = smoothstep(0.24, 0.30, t) * (1.0 - smoothstep(0.46, 0.5, t)) * mid;
  return mix(c, vec3(0.60, 0.585, 0.55) * (0.92 + 0.1 * m), curb);
}
`;
