// Fogline Heights: a made-up town on a steep hill over a bay, for bombing hills. It is laid out here as the map of a real
// place would come in (streets, buildings, steps, walls, trees, the shape of the land), so everything that dresses a real
// neighborhood dresses this one, with no network at all. Straight avenues fall 58 m in seven blocks to the water, level at
// every cross street, so at speed each one throws you; one street winds down between the houses; there is a skate park on
// a terrace halfway. The same on every device. Pure, but for the pictures of the ground (paintTown, paintFar: drawn on a canvas).
// tests/hilltown.accuracy.test.js.
import { makeFrame } from './geo.js';
import { rng } from './daily.js';
import { assembleLevel } from './place.js';
import { SIDEWALK_W } from './streets.js';
import { waterField, floodWorld } from './water.js';
import { drawBay } from './bayview.js';

export const TOWN = {
  id: 'fogline', name: 'Fogline Heights', kind: 'Hill town', lat: 37.7931, lon: -122.4376, radius: 300,
  blurb: 'A steep town over a bay: seven blocks of downhill, a winding street, a skate park on the terrace and the water at the bottom.',
  avenues: [-231, -169, -107, -45, 45, 107, 169, 231], main: 45,          // x of each; the widest, and the one you start on
  streets: [-245, -175, -105, -35, 35, 105, 175, 215],                    // z of each cross street, from the top
  names: { avenues: ['Drizzle Street', 'Haar Street', 'Pigeon Street', 'Lantern Street', 'Fogline Avenue', 'Halyard Street', 'Gull Street', 'Last Street'], streets: ['Top Street', 'First Street', 'Second Street', 'Third Street', 'Fourth Street', 'Fifth Street', 'Sixth Street', 'Front Street'], wind: 'The Ribbon' },
  heights: [44, 32, 17.5, 2, 0, -12, -23.5, -26],                       // m above the terrace, level across each
  level: 6.5, bend: 4,          // m either side of a cross street's middle that are level; m over which the slope sets in
  shore: 232, water: -27.4,
  wind: { x: -76, z0: -168, z1: -112, wide: 5, turns: 2.5 },
  park: { x: 32, z: 25 },       // half the size of the skate park on the terrace
  square: { x: 19, z0: 182, z1: 207 },       // the open block above the waterfront
  far: 1300, over: 640,         // how far out there is something to see; where the land across the bay begins
};
const W = { main: 10, avenue: 8, street: 8, front: 11, wind: 4.4 }, D2 = SIDEWALK_W;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// How far down a block you are, 0 to 1, u metres into its slope of L: it sets in and lets off over `bend` metres
function fall(u, L, w = TOWN.bend) { if (u <= 0) return 0; if (u >= L) return 1; const all = L - w; return (u < w ? (u * u) / (2 * w) : u > L - w ? all - ((L - u) * (L - u)) / (2 * w) : u - w / 2) / all; }
/** The land, m above the terrace. x to the right looking down the hill from behind it, z down the hill */
export function landAt(x, z) {
  const { streets: S, heights: H, level: f } = TOWN; let y;
  if (z <= S[0]) y = H[0] + 2.5 * smooth(0, 40, S[0] - f - z);
  else if (z >= S.at(-1)) y = H.at(-1) - 1.6 * smooth(6, 26, z - S.at(-1));
  else { let i = 0; while (z > S[i + 1]) i++; y = H[i] + (H[i + 1] - H[i]) * fall(z - S[i] - f, S[i + 1] - S[i] - 2 * f); }
  // the hill's shoulders fall off to the sides, but not down at the water
  return y - 7 * smooth(60, 300, Math.abs(x)) * (1 - smooth(110, 200, z)) + 1.2 * Math.sin(x / 47) * (1 - smooth(60, 150, z)) * smooth(50, 80, Math.abs(x));
}

// ...and out to where it ends: the hill goes on up behind the town, and there is another shore across the bay
const wave = (x, z) => Math.sin(x / 83 + 1.3) * Math.sin(z / 71) + 0.5 * Math.sin(x / 37 - z / 53);
export function farAt(x, z) {
  const T = TOWN, r = Math.hypot(x, z), y = landAt(x, z), out = smooth(T.radius, T.radius + 160, r); if (!out) return y;
  if (z > (T.shore + T.over) / 2) { const d = z - T.over - 30 * Math.sin(x / 140); return T.water - 1.5 + (95 + 45 * Math.sin(x / 190 + 0.8) + 14 * wave(x, z)) * smooth(0, 330, d); }
  if (z > T.shore) return Math.min(y, T.water);
  return y + out * (7 * wave(x, z) * smooth(200, 60, z) + 62 * smooth(-300, -760, z) + 26 * smooth(420, 900, Math.abs(x)) * smooth(190, -150, z));
}
/** The bay itself, as the shapes water.js takes. The near shore is straight by the town and wanders beyond it */
export function bayShape() {
  const T = TOWN, near = [], far = [], E = T.far + 100;
  for (let x = -E; x <= E; x += 40) { near.push({ x, z: T.shore + (Math.abs(x) > 330 ? 26 * Math.sin((Math.abs(x) - 330) / 95) : 0) }); far.push({ x, z: T.over + 30 * Math.sin(x / 140) }); }
  const pts = [...near, ...far.reverse()]; return { polys: [{ rings: [{ pts, cut: false }], kind: 0.6 }] };
}

const PASTEL = ['#e9dcc3', '#c9d8dc', '#e3b9a4', '#f0ead9', '#b9cbb4', '#d8c4dc', '#f1d9a0', '#a9bfd1', '#e8cfc8', '#d5dfc4', '#8fa9b8', '#c98f7a', '#f4f1e8', '#b6a3c4', '#dcb878'];
export const rect = (x0, x1, z0, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];

/** The town as map elements in metres: { roads, buildings, steps, walls, trees, paths } */
export function townPlan() {
  const T = TOWN, r = rng(9041), inside = (x, z, m = 14) => Math.hypot(x, z) < T.radius - m, roads = [], buildings = [], steps = [], walls = [], trees = [], paths = [];
  const clip = (fix, a, b) => { const h = Math.sqrt(Math.max(0, (T.radius - 4) ** 2 - fix * fix)); return [Math.max(a, -h), Math.min(b, h)]; };
  for (const x of T.avenues) { const [a, b] = clip(x, T.streets[0], T.streets.at(-1)); const zs = [a, ...T.streets.filter((z) => z > a + 1 && z < b - 1), b]; roads.push({ pts: zs.map((z) => ({ x, z })), width: x === T.main ? W.main : W.avenue, name: T.names.avenues[T.avenues.indexOf(x)], tags: { highway: x === T.main ? 'tertiary' : 'residential' } }); }
  T.streets.forEach((z, k) => { const [a, b] = clip(z, -T.radius, T.radius), xs = [a, ...T.avenues.filter((x) => x > a + 1 && x < b - 1), b], front = k === T.streets.length - 1; roads.push({ pts: xs.map((x) => ({ x, z })), width: front ? W.front : W.street, name: T.names.streets[k], tags: { highway: front ? 'secondary' : 'residential' } }); });
  { const { x, z0, z1, wide, turns } = T.wind, n = turns * 20, pts = [{ x, z: T.streets[1] }]; for (let i = 0; i <= n; i++) { const t = i / n; pts.push({ x: x + wide * Math.sin(t * turns * Math.PI * 2) * Math.min(1, t * 10, (1 - t) * 10), z: z0 + (z1 - z0) * t }); } pts.push({ x, z: T.streets[2] }); roads.push({ pts, width: W.wind, name: T.names.wind, tags: { highway: 'living_street', oneway: 'yes' } }); }

  // Rows of houses down both sides of every avenue, a shop or a taller block on the corners
  const half = (x) => (x === T.main ? W.main : W.avenue) / 2;
  for (const ax of T.avenues) for (const side of [-1, 1]) for (let k = 0; k < T.streets.length - 1; k++) {
    if (Math.abs(ax) === 45 && Math.sign(ax) !== side && k === 3) continue;                     // (the park's own block)
    const z0 = T.streets[k] + W.street / 2 + D2 + 0.4, z1 = T.streets[k + 1] - (k === T.streets.length - 2 ? W.front : W.street) / 2 - D2 - 0.4; let z = z0;
    while (z1 - z > 5.5) {
      const corner = z === z0 || z1 - z < 15, tall = r() < 0.16, big = corner && (k >= 4 || r() < 0.4); let w = big ? 11 + 3 * r() : 6.8 + 2.4 * r(); if (z1 - z - w < 6) w = z1 - z;
      const back = big ? 0.05 : 1.5 + 0.5 * r(), deep = big ? 14 : 11.5 + 2 * r(), x0 = ax + side * (half(ax) + D2 + back), x1 = x0 + side * deep, h = big ? 10 + 3.2 * Math.floor(r() * 3) : tall ? 12.6 : 8.4 + 1.9 * r();
      const c = PASTEL[Math.floor(r() * PASTEL.length)], flat = r() < 0.55 || big;
      if (inside(x1, z) && inside(x1, z + w) && inside(x0, z) && inside(x0, z + w)) buildings.push({ pts: rect(Math.min(x0, x1), Math.max(x0, x1), z, z + w - 0.02), h: +h.toFixed(1), tags: { building: big ? (k >= 4 || r() < 0.7 ? 'retail' : 'apartments') : tall ? 'apartments' : 'house', 'building:colour': c, 'roof:shape': flat ? 'flat' : 'gabled' } });
      z += w;
    }
  }
  // Steps down the middle of the wide blocks, with a low wall either side of them and a garden along it
  for (let k = 0; k < T.streets.length - 2; k++) if (k !== 3) {
    const z0 = T.streets[k] + 7.4, z1 = T.streets[k + 1] - 7.4; steps.push({ pts: [{ x: 0, z: z0 }, { x: 0, z: (z0 + z1) / 2 }, { x: 0, z: z1 }], width: 3 }); paths.push({ hw: 1.5, steps: true, pts: [{ x: 0, z: z0 - 2 }, { x: 0, z: z1 + 2 }] });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = z0 + 3 + ((z1 - z0 - 6) * i) / 3 + 1.5, b = z0 + 3 + ((z1 - z0 - 6) * (i + 1)) / 3 - 1.5; walls.push({ pts: [{ x: s * 3.4, z: a }, { x: s * 3.4, z: b }], h: 0.5 }); }
    for (const s of [-1, 1]) for (let z = z0 + 5; z < z1 - 3; z += 9 + 3 * r()) trees.push({ x: s * (7.5 + 3 * r()), z, sp: r() < 0.3 ? 'pine' : 'broad' });
  }
  // The square above the water: ledges to grind down it and across it, a rail in the middle, trees at the sides
  const Q = T.square; for (const s of [-1, 1]) { walls.push({ pts: [{ x: s * 6, z: Q.z0 + 5 }, { x: s * 6, z: Q.z1 - 6 }], h: 0.45 }, { pts: [{ x: s * 9.5, z: Q.z0 + 8 }, { x: s * 15, z: Q.z0 + 8 }], h: 0.5 }, { pts: [{ x: s * 9.5, z: Q.z1 - 8 }, { x: s * 15, z: Q.z1 - 8 }], h: 0.35 }); for (let z = Q.z0 + 5; z < Q.z1 - 2; z += 7) trees.push({ x: s * (Q.x - 1.4), z, sp: 'broad' }); }
  // Trees along the streets that run across, clear of the corners; palms along the water, and the wood at the top
  for (const [k, z] of T.streets.entries()) for (let x = -280; x < 281; x += k === T.streets.length - 1 ? 15 : 13) {
    if (T.avenues.some((a) => Math.abs(a - x) < 13) || Math.abs(x) < 6 || Math.abs(x - T.wind.x) < 9 || !inside(x, z)) continue; const front = k === T.streets.length - 1;
    if (front) trees.push({ x, z: z + W.front / 2 + 1.1, sp: 'palm' }); else if (r() < 0.6) trees.push({ x, z: z + (r() < 0.5 ? -1 : 1) * (W.street / 2 + 1.2), sp: 'broad' });
  }
  for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 300, z = T.streets[0] - 14 - 30 * r(); if (inside(x, z, 6)) trees.push({ x, z, sp: r() < 0.55 ? 'pine' : 'broad' }); }
  // the promenade by the water, with a rail along it that leaves the foot of every avenue open
  paths.push({ hw: 3.4, pts: [{ x: -182, z: 227.3 }, { x: 182, z: 227.3 }] });
  const rails = [{ pts: [{ x: 0, z: Q.z0 + 7 }, { x: 0, z: Q.z1 - 8 }] }]; for (let i = 0; i < T.avenues.length - 1; i++) { const a = Math.max(-176, T.avenues[i] + 9), b = Math.min(176, T.avenues[i + 1] - 9); if (b - a > 20) for (let x = a; x < b - 8; x += (b - a) / 2) rails.push({ pts: [{ x: x + 2, z: 230.4 }, { x: x + (b - a) / 2 - 2, z: 230.4 }] }); }
  return { roads, buildings, steps, walls, trees, paths, rails };
}

// ...and as the elements the map server sends
const GROWS = { pine: { genus: 'Pinus' }, palm: { genus: 'Phoenix' }, broad: { leaf_type: 'broadleaved' } };      // (the leafy ones: what they plant by that bay, habits.js)
export function townElements(plan = townPlan(), frame = makeFrame(TOWN.lat, TOWN.lon, 0)) {
  let id = 7100000; const geo = (p) => frame.toGeo(p.x, p.z), way = (pts, tags) => ({ type: 'way', id: id++, tags, geometry: pts.map(geo) });
  return [
    ...plan.roads.map((q) => way(q.pts, { ...q.tags, width: String(q.width), surface: 'asphalt' })), ...plan.buildings.map((q) => way([...q.pts, q.pts[0]], { ...q.tags, height: String(q.h) })),
    ...plan.steps.map((q) => way(q.pts, { highway: 'steps', width: String(q.width) })), ...plan.walls.map((q) => way(q.pts, { barrier: 'retaining_wall', height: String(q.h) })), ...plan.rails.map((q) => way(q.pts, { barrier: 'handrail' })),
    ...plan.trees.map((q) => ({ type: 'node', id: id++, tags: { natural: 'tree', ...GROWS[q.sp] }, ...geo(q) })),
  ];
}

// Past the edge you can ride to: more rows of houses along the same avenues and streets, and a downtown to one side
export function farTown(R = TOWN.far) {
  const T = TOWN, r = rng(515), out = [], trees = []; let id = 7300000;
  const add = (x0, x1, z0, z1, h, colour) => out.push({ pts: rect(x0, x1, z0, z1), h: +h.toFixed(1), h0: 0, id: id++, own: true, colour });
  const zs = [...Array(6)].map((_, i) => -245 - 70 * (6 - i)).concat(T.streets.slice(0, -1));
  for (let ax = -789; ax <= 789; ax += 62) for (let k = 0; k < zs.length; k++) for (const side of [-1, 1]) {
    const z0 = zs[k] + 6.4, z1 = (k + 1 < zs.length ? zs[k + 1] : 215) - 6.4, town = ax > 300 && ax < 720 && z0 > -330 && z0 < 170;
    let z = z0; while (z1 - z > 7) {
      const mid = Math.hypot(ax - 500, z + 60), high = town ? Math.max(0, 1 - mid / 230) : 0; let w = town ? 20 + 12 * r() : 15 + 9 * r(); if (z1 - z - w < 8) w = z1 - z;
      const deep = town ? 20 : 12.5, x0 = ax + side * 7, x1 = x0 + side * deep, h = town ? 14 + 20 * r() + high * high * (60 + 95 * r()) : 7.5 + 4 * r();
      const near = Math.min(...[x0, x1].flatMap((x) => [z, z + w].map((q) => Math.hypot(x, q)))), top = Math.max(...[x0, x1].flatMap((x) => [z, z + w].map((q) => Math.hypot(x, q))));
      if (near > T.radius + 8 && top < R - 20 && r() < 0.93) add(Math.min(x0, x1), Math.max(x0, x1), z, z + w - 0.05, h, town && h > 30 ? ['#8fa3ad', '#b9ab98', '#77828b', '#c4bba9', '#9a8574'][Math.floor(r() * 5)] : PASTEL[Math.floor(r() * PASTEL.length)]);
      z += w;
    }
  }
  for (let i = 0; i < 900 && trees.length < 420; i++) { const a = r() * Math.PI * 2, d = T.radius + 12 + (R - T.radius - 40) * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > T.over + 60 || z < -700 || (z < T.shore - 30 && Math.abs((((x + 789) % 62) + 62) % 62 - 31) < 5)) trees.push({ x, z, k: 0.9 + 0.9 * r() }); }
  return { buildings: out, trees };
}

// ---- the pictures of the ground: what an air photo would be in a real place ----
export const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
export function sheet(half, n, canvas) {
  const cv = canvas(n, n), g = cv.getContext('2d'), k = n / (2 * half), at = (v) => (v + half) * k;
  const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](at(p.x), at(p.z))); g.closePath(); g.fill(); };
  const line = (pts, w, stroke) => { g.strokeStyle = stroke; g.lineWidth = w * k; g.lineJoin = 'round'; g.lineCap = 'butt'; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](at(p.x), at(p.z))); g.stroke(); };
  const blobs = (count, r0, r1, cols, seed, ok = () => true) => { for (let i = 0; i < count; i++) { const x = (hash(i, seed) - 0.5) * 2 * half, z = (hash(i, seed + 7) - 0.5) * 2 * half; if (!ok(x, z)) continue; g.fillStyle = cols[i % cols.length]; g.beginPath(); g.ellipse(at(x), at(z), (r0 + (r1 - r0) * hash(i, seed + 3)) * k, (r0 + (r1 - r0) * hash(i, seed + 5)) * k, hash(i, 1) * 3, 0, 7); g.fill(); } };
  return { cv, g, k, at, poly, line, blobs, imagery: { canvas: cv, uv: (x, z) => [(x + half) / (2 * half), 1 - (z + half) / (2 * half)], mpp: 1 / k, zoom: 19, made: true } };
}
const beds = (S, n, w, cols) => { for (let i = 0; i < n; i++) { S.g.fillStyle = cols[i % cols.length]; S.g.beginPath(); S.g.arc(S.at(w.x + (hash(i, 53) - 0.5) * 19), S.at(w.z0 + hash(i, 59) * (w.z1 - w.z0)), (0.16 + 0.26 * hash(i, 61)) * S.k, 0, 7); S.g.fill(); } };
export function paintTown(plan, canvas, n = 2048) {
  const T = TOWN, half = T.radius + 12, S = sheet(half, n, canvas), { g, at, k, poly, line } = S;
  g.fillStyle = '#64753f'; g.fillRect(0, 0, n, n);
  S.blobs(2600, 1, 6, ['rgba(86,104,52,.5)', 'rgba(118,126,70,.35)', 'rgba(70,92,46,.45)', 'rgba(134,128,82,.25)'], 11);
  S.blobs(500, 2, 6, ['rgba(42,62,32,.6)', 'rgba(56,72,36,.5)'], 31, (x, z) => z < T.streets[0] - 10);
  // behind the houses: patios, decks and beds, each house its own
  for (const b of plan.buildings) { const [p, , q] = b.pts, right = T.avenues.some((a) => a < p.x && p.x - a < 12), x = right ? q.x : p.x - 5, h = hash(p.x, p.z); if (h < 0.6) poly(rect(x, x + 5, p.z + 0.5, q.z - 0.5), ['#a19786', '#8d7355', '#8a8d84', '#6d5f45'][Math.floor(h * 6.6)]); }
  poly(rect(-half, half, 209, T.shore + 4), '#a7a296'); for (let x = -half; x < half; x += 3) line([{ x, z: 222 }, { x, z: T.shore }], 0.06, 'rgba(60,58,52,.35)');
  poly(rect(-T.park.x - 3, T.park.x + 3, -T.park.z - 3, T.park.z + 3), '#a5a198');
  poly(rect(-T.square.x, T.square.x, T.square.z0 - 1, T.square.z1 + 1), '#aaa294'); for (let v = -T.square.x; v <= T.square.x; v += 3.8) line([{ x: v, z: T.square.z0 - 1 }, { x: v, z: T.square.z1 + 1 }], 0.18, 'rgba(120,72,56,.6)'); for (let v = T.square.z0; v < T.square.z1; v += 3.8) line([{ x: -T.square.x, z: v }, { x: T.square.x, z: v }], 0.18, 'rgba(120,72,56,.6)');
  for (const q of plan.steps) line(q.pts, 3.6, '#9c9689');
  // flower beds in the bends of the winding street
  { const w = T.wind; beds(S, 5200, w, ['#c2577f', '#7a59a8', '#d98a3a', '#4f7a3a', '#e3c04a', '#3f6b34']); }
  for (const q of plan.roads) line(q.pts, q.width + 2 * D2, '#9d998f'); for (const q of plan.roads) line(q.pts, q.width, '#4b4b4e');
  // the roofs: shingles on the pitched ones, felt, gravel and a skylight or two on the flat
  for (const b of plan.buildings) {
    const [p, , q] = b.pts, h = hash(p.z, p.x), flat = b.tags['roof:shape'] === 'flat';
    poly(b.pts, flat ? ['#b9b4a8', '#8c8a85', '#a59f92', '#76777a', '#c6c2b8'][Math.floor(h * 5)] : ['#6b5a4c', '#5b5f63', '#7a4f42', '#54504b', '#80705c'][Math.floor(h * 5)]);
    if (flat) { g.strokeStyle = 'rgba(40,40,40,.35)'; g.lineWidth = 0.5 * k; g.strokeRect(at(p.x + 0.5), at(p.z + 0.5), (q.x - p.x - 1) * k, (q.z - p.z - 1) * k); if (h > 0.4) { g.fillStyle = '#cfd8dc'; g.fillRect(at(p.x + 2 + 5 * h), at(p.z + 2), 1.4 * k, 1.8 * k); } }
    else for (let z = p.z; z < q.z; z += 0.45) line([{ x: p.x, z }, { x: q.x, z }], 0.12, 'rgba(20,16,12,.22)');
  }
  return S.imagery;
}
export function paintFar(far, canvas, R = TOWN.far, n = 1024) {
  const T = TOWN, S = sheet(R + 4, n, canvas), { g, poly, line } = S;
  g.fillStyle = '#66733f'; g.fillRect(0, 0, n, n);
  S.blobs(2400, 5, 30, ['rgba(96,100,54,.4)', 'rgba(128,118,74,.35)', 'rgba(60,78,40,.45)', 'rgba(82,92,48,.4)'], 5);
  S.blobs(700, 6, 22, ['rgba(40,58,32,.7)', 'rgba(50,66,36,.6)'], 77, (x, z) => z > T.over + 50 || z < -690);
  poly([{ x: -820, z: -665 }, { x: 820, z: -665 }, { x: 820, z: T.shore }, { x: -820, z: T.shore }], 'rgba(122,120,100,.75)');
  for (let x = -789; x <= 789; x += 62) line([{ x, z: -665 }, { x, z: 222 }], 8, '#5a5a5c'); for (let i = 0; i < 6; i++) line([{ x: -820, z: -245 - 70 * (6 - i) }, { x: 820, z: -245 - 70 * (6 - i) }], 8, '#5a5a5c'); for (const z of T.streets) line([{ x: -820, z }, { x: 820, z }], 8, '#5a5a5c');
  for (const b of far.buildings) poly(b.pts, b.h > 30 ? '#8b8983' : hash(b.id, 3) < 0.5 ? '#86796a' : '#a29c90');
  line(bayShape().polys[0].rings[0].pts, 9, '#a89f84');
  return S.imagery;
}

/** The whole place, in the shape loadPlace gives a real one. canvas(w, h): makes a drawing surface (null: no pictures). far: how far out */
export function buildTown({ canvas = null, far = TOWN.far, pixels = 2048 } = {}) {
  const T = TOWN, plan = townPlan(), frame = makeFrame(T.lat, T.lon, 0), geo = (p) => frame.toGeo(p.x, p.z), { x, z } = T.park;
  const lvl = assembleLevel({ id: T.id, name: T.name, lat: T.lat, lon: T.lon, ring: rect(-x, x, -z, z).map(geo), parkTags: { leisure: 'pitch', sport: 'skateboard', name: T.name, lit: 'yes' }, around: townElements(plan, frame), terrain: { sample: landAt, cut: true }, lidar: null, radius: T.radius });
  const { world, spot } = lvl, level = landAt(0, 0);
  const water = waterField(bayShape(), { half: far, N: far > 1000 ? 1024 : 640, base: world.base, roam: T.radius, dry: { polys: lvl.buildings.filter((b) => b.pts[2].z > 150).map((b) => b.pts) } });
  if (water) floodWorld(world, water);
  world.far = (u, v) => farAt(u, v) - level;
  const dressing = lvl.dress([], plan.paths);
  // you start at the top of the widest avenue, and the line is the way down it
  const m = T.main, S = T.streets; spot.start = { x: m - 1.8, z: S[0] + 5.6, yaw: 0, speed: 0 }; spot.gates = [...S.slice(1, -1).map((q) => [m - 2, q + 9]), [m, S.at(-1) - 1]]; spot.kind = T.kind; spot.blurb = T.blurb;
  const trees = lvl.trees.map((p) => ({ x: p.x, z: p.z, r: 2.4, sp: p.sp, h: p.h, habit: p.habit, fixed: p.fixed })), out = farTown(far);
  return {
    ...lvl, trees, signs: [], dressing, name: T.name, notes: [T.blurb], imagery: canvas ? paintTown(plan, canvas, pixels) : null, later: null, surroundP: null, steps: plan.steps, drawView: (into, world, geo, o) => drawBay(into, world, { sea: o.sea, steps: geo.steps || [] }),
    surround: { R: far, buildings: out.buildings, trees: out.trees, imagery: canvas ? paintFar(out, canvas, far) : null, water, paths: plan.paths.map((q) => ({ ...q, soft: false, bike: false })) },
  };
}
