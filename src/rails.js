// Railways on real maps: the tracks next to (and through) a neighbourhood. OpenStreetMap railway=rail /
// light_rail / tram ways (tunnels left out; bridges belong to bridges.js, which draws the deck).
//   rail, light rail: a raised ballast bed (gravel, sleepers every 0.6 m) with two steel rails per track
//   tram: two rails set flush in the street
// Visual only: the bed is low (BED_H) and nothing here is solid, so a rider rolls across a level crossing.

export const GAUGE = 1.435;          // standard gauge, rail centre to rail centre (m)
export const TRACK_GAP = 4.0;        // centre to centre of neighbouring tracks
export const BED_H = 0.12;           // top of the ballast above the ground
export const BED_SHOULDER = 0.7;     // the bed's sloped edge, outside the sleepers
export const RAIL_H = 0.17;          // steel above the bed top
export const RAIL_W = 0.072;         // head width
export const TRAM_LIFT = 0.072;      // flush in the asphalt: just above the road surface (ROAD_LIFT 0.06)
export const SLEEPER = 0.6;          // sleeper spacing along the track (the bed texture repeats this)

export function railKind(t) {
  if (!t || !t.railway) return null;
  if (t.tunnel && t.tunnel !== 'no') return null;
  if (t.bridge && t.bridge !== 'no') return null;           // bridges.js
  if (t.railway === 'tram') return 'tram';
  if (t.railway === 'rail' || t.railway === 'light_rail' || t.railway === 'narrow_gauge') return 'rail';
  return null;
}
export function trackCount(t) {
  const n = parseInt(t && t.tracks, 10);
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 6) : 1;
}

// the rail lines near the park, in local metres: { kind, pts, tracks, id }
export function railLines({ around = [], local, radius = 400 }) {
  const out = [];
  for (const el of around) {
    if (el.type !== 'way' || !el.tags) continue;
    const kind = railKind(el.tags);
    if (!kind) continue;
    const pts = local(el);
    if (!pts || pts.length < 2) continue;
    // keep the runs near the park (a main line can be kilometres long): each kept segment has an end in reach
    const near = (p) => Math.hypot(p.x, p.z) <= radius + 80;
    let run = [];
    const flush = () => { if (run.length >= 2) out.push({ kind, pts: run, tracks: kind === 'tram' ? 1 : trackCount(el.tags), id: el.id }); run = []; };
    for (let i = 1; i < pts.length; i++) {
      if (near(pts[i - 1]) || near(pts[i])) { if (!run.length) run.push(pts[i - 1]); run.push(pts[i]); }
      else flush();
    }
    flush();
  }
  return out;
}

// points every `step` metres along a line, with the distance along it
function resample(pts, step) {
  const out = [{ x: pts[0].x, z: pts[0].z, s: 0 }];
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.z - a.z);
    if (L < 1e-6) continue;
    const n = Math.max(1, Math.ceil(L / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n, s: s + L * k / n });
    s += L;
  }
  return out;
}
// unit normal (to the left) at each point, mitred at bends (capped like the roads)
function normals(line) {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    let nx = -dz / l, nz = dx / l, k = 1;
    if (i > 0 && i < line.length - 1) {
      const d0x = p.x - a.x, d0z = p.z - a.z, l0 = Math.hypot(d0x, d0z) || 1;
      const c = Math.abs((-d0z / l0) * nx + (d0x / l0) * nz);
      k = Math.min(1.6, 1 / Math.max(0.3, c));
    }
    return [nx * k, nz * k];
  });
}
// where the bed meets a street it stays flat on the road (a level crossing), else it is raised
export function crossingTest(roads = []) {
  const segs = [];
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) segs.push({ a: r.pts[i - 1], b: r.pts[i], hw: r.hw || 3 });
  const CELL = 24, grid = new Map();
  segs.forEach((g, i) => {
    const x0 = Math.floor((Math.min(g.a.x, g.b.x) - g.hw) / CELL), x1 = Math.floor((Math.max(g.a.x, g.b.x) + g.hw) / CELL);
    const z0 = Math.floor((Math.min(g.a.z, g.b.z) - g.hw) / CELL), z1 = Math.floor((Math.max(g.a.z, g.b.z) + g.hw) / CELL);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x + ',' + z; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  });
  return (x, z, pad = 0.5) => {
    const c = grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
    if (!c) return false;
    for (const i of c) {
      const g = segs[i], dx = g.b.x - g.a.x, dz = g.b.z - g.a.z, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - g.a.x) * dx + (z - g.a.z) * dz) / L2));
      if (Math.hypot(g.a.x + dx * t - x, g.a.z + dz * t - z) <= g.hw + pad) return true;
    }
    return false;
  };
}

// the track centres across a line of n tracks (m from the middle)
export const trackOffsets = (n) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * TRACK_GAP);

// One rail line's geometry. ground(x, z) = terrain height, onRoad(x, z) = inside a street.
//   bed: { pos, uv } (u across in tracks: each whole number + 0.5 is a track centre; v along in sleepers)
//   steel: { pos, nrm }
// Triangles wind counter-clockwise seen from above / outside.
export function railGeometry(line, ground, onRoad = () => false, { step = 2.5 } = {}) {
  if (line.deck) onRoad = () => false;               // (a road under a bridge is no level crossing)
  const L = resample(line.pts, step);
  const bed = { pos: [], uv: [] }, steel = { pos: [], nrm: [] };
  if (L.length < 2) return { bed, steel };
  const N = normals(L), tram = line.kind === 'tram';
  const offs = trackOffsets(line.tracks || 1);
  const road = L.map((p) => onRoad(p.x, p.z));
  // the bed top's height at each point: raised, except flat on the road at a level crossing
  const lift = (i) => (tram ? TRAM_LIFT : road[i] ? TRAM_LIFT : BED_H);
  if (line.ground) ground = line.ground;              // on a bridge deck: its top
  if (!tram) {
    const half = (offs.length - 1) / 2 * TRACK_GAP + TRACK_GAP / 2 - 0.35;   // sleepers' outer ends + a little gravel
    // across: shoulder foot, top edge, top edge, shoulder foot
    const across = [-half - BED_SHOULDER, -half, half, half + BED_SHOULDER];
    const rows = L.map((p, i) => across.map((o, j) => {
      const x = p.x + N[i][0] * o, z = p.z + N[i][1] * o;
      const top = j === 1 || j === 2;
      const y = ground(x, z) + (top ? lift(i) : road[i] ? TRAM_LIFT : 0.01);
      return [x, y, z, (o - offs[0]) / TRACK_GAP + 0.5, p.s / SLEEPER];
    }));
    for (let i = 1; i < rows.length; i++) for (let j = 1; j < across.length; j++) {
      const a = rows[i - 1][j - 1], b = rows[i - 1][j], c = rows[i][j], d = rows[i][j - 1];
      for (const v of [a, b, c, a, c, d]) { bed.pos.push(v[0], v[1], v[2]); bed.uv.push(v[3], v[4]); }
    }
  }
  // steel: each rail a head (top) and two sides
  const RH = tram ? 0.004 : RAIL_H, hw = RAIL_W / 2;
  for (const o of offs) for (const side of [-GAUGE / 2, GAUGE / 2]) {
    const c = o + side;
    const P = L.map((p, i) => {
      const x = p.x + N[i][0] * c, z = p.z + N[i][1] * c, y = ground(x, z) + lift(i) + (road[i] && !tram ? 0.004 : RH);
      return { x, z, y, y0: y - RH, nx: N[i][0], nz: N[i][1] };
    });
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i];
      const al = [a.x + a.nx * hw, a.z + a.nz * hw], ar = [a.x - a.nx * hw, a.z - a.nz * hw];
      const bl = [b.x + b.nx * hw, b.z + b.nz * hw], br = [b.x - b.nx * hw, b.z - b.nz * hw];
      // top (normal up), counter-clockwise seen from above
      const top = [[ar[0], a.y, ar[1]], [bl[0], b.y, bl[1]], [br[0], b.y, br[1]], [ar[0], a.y, ar[1]], [al[0], a.y, al[1]], [bl[0], b.y, bl[1]]];
      for (const v of top) { steel.pos.push(...v); steel.nrm.push(0, 1, 0); }
      if (tram) continue;
      // sides facing out (left side normal = +n, right side = -n)
      const nx = (a.nx + b.nx) / 2, nz = (a.nz + b.nz) / 2, nl = Math.hypot(nx, nz) || 1;
      const left = [[al[0], a.y0, al[1]], [bl[0], b.y, bl[1]], [al[0], a.y, al[1]], [al[0], a.y0, al[1]], [bl[0], b.y0, bl[1]], [bl[0], b.y, bl[1]]];
      const right = [[ar[0], a.y0, ar[1]], [ar[0], a.y, ar[1]], [br[0], b.y, br[1]], [ar[0], a.y0, ar[1]], [br[0], b.y, br[1]], [br[0], b.y0, br[1]]];
      for (const v of left) { steel.pos.push(...v); steel.nrm.push(nx / nl, 0, nz / nl); }
      for (const v of right) { steel.pos.push(...v); steel.nrm.push(-nx / nl, 0, -nz / nl); }
    }
  }
  return { bed, steel };
}

// The nearest place on a line: its piece i (from point i - 1 to i) and how far along it, t. Asked for every
// sleeper and rail in turn along a long line, so the pieces are kept in boxes of 12 and a box that is
// further off than the best so far is passed over.
export function nearestOn(L, block = 12) {
  const boxes = [];
  for (let s = 1; s < L.length; s += block) {
    const e = Math.min(L.length - 1, s + block - 1), b = [s, e, Infinity, -Infinity, Infinity, -Infinity];
    for (let i = s - 1; i <= e; i++) { b[2] = Math.min(b[2], L[i].x); b[3] = Math.max(b[3], L[i].x); b[4] = Math.min(b[4], L[i].z); b[5] = Math.max(b[5], L[i].z); }
    boxes.push(b);
  }
  const out = { i: 1, t: 0, d2: Infinity };
  return (x, z) => {
    out.i = 1; out.t = 0; out.d2 = Infinity;
    for (const [s, e, x0, x1, z0, z1] of boxes) {
      const ox = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, oz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0;
      if (ox * ox + oz * oz > out.d2) continue;
      for (let i = s; i <= e; i++) {
        const a = L[i - 1], b = L[i], dx = b.x - a.x, dz = b.z - a.z;
        let t = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1); t = t > 0 ? (t < 1 ? t : 1) : 0;
        const ex = a.x + dx * t - x, ez = a.z + dz * t - z, d2 = ex * ex + ez * ez;
        if (d2 < out.d2) { out.d2 = d2; out.i = i; out.t = t; }
      }
    }
    return out;
  };
}

// Railway bridges (bridges.js decks of kind 'rail', approach ramps too) carry the same ballast and rails
// on their deck: each comes with its own ground = the deck's top under that point.
export function deckRails(decks = []) {
  const out = [];
  for (const d of decks) {
    if (d.kind !== 'rail' || !d.line || d.line.length < 2 || !d.at) continue;
    const L = d.line;
    const near = nearestOn(L), top = (x, z) => { const q = near(x, z); return d.at(d.s[q.i - 1] + q.t * (d.s[q.i] - d.s[q.i - 1])).top; };
    out.push({ kind: 'rail', tracks: Math.max(1, Math.min(6, Math.round(d.hw / 2.4))), pts: L, ground: top, deck: true });
  }
  return out;
}

// the bed's texture: gravel with a sleeper across the middle of each track (wood in North America,
// concrete elsewhere). 128 px across one track's TRACK_GAP, 64 px along one SLEEPER.
export function bedPixels(region = 'world', W = 128, H = 64, seed = 7) {
  const px = new Uint8ClampedArray(W * H * 4);
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const wood = region === 'na';
  const sl = wood ? [86, 66, 50] : [172, 168, 160];      // (concrete stays lighter than any gravel)
  const halfLen = 2.6 / 2 / TRACK_GAP, halfW = 0.24 / 2 / SLEEPER;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x + 0.5) / W - 0.5, v = (y + 0.5) / H - 0.5, i = (y * W + x) * 4;
    const g = 0.75 + rnd() * 0.5;
    let c = [118 * g, 112 * g, 104 * g];                       // ballast
    if (Math.abs(u) < halfLen && Math.abs(v) < halfW) { const k = 0.92 + rnd() * 0.12; c = sl.map((q) => q * k); }
    px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255;
  }
  return { px, W, H };
}
