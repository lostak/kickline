// Trees read from the satellite photo. Most street trees and park trees are not in OpenStreetMap,
// so without this the photo's trees lie flat on the ground. Pure: pixels in, tree spots out.
//
// A pixel block is canopy when it is clearly green (green above red and blue) and dark: sunlit
// lawn is just as green but much brighter. The check uses margins and block averages, so small
// noise in the pixels (Brave randomises canvas reads slightly) cannot flip a block.

export const STEP = 1.5;              // metres between samples
export const MIN_R = 1.6, MAX_R = 5;  // crown radius range, metres

// 0 = not vegetation, 1 = lawn / low green, 2 = tree canopy. r, g, b are 0..255 block means.
export function classify(r, g, b) {
  const exg = 2 * g - r - b;                     // excess green
  if (g < r + 4 || g < b + 2 || exg < 14) return 0;
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  if (luma > 112) return 1;                      // bright green: grass, sports fields
  if (luma < 18) return 0;                       // black: deep shadow or water
  return 2;
}

// Dark grass and treetops are the same green; what tells them apart is how rough they look. A mown lawn is even over any
// 7.5 m of it, crowns are light on one side and dark on the other. And a photo taken in winter shows bare branches over their
// own shadows: brown, and rougher still. Those count as trees only where the map has a park or a wood (woods), since a
// building site or a yard full of cars is rough and brown too.
export const ROUGH = { win: 2, lawn: 4, bare: 9, light: [28, 112], most: 125, warm: 6 };      // cells to each side; how far the brightness strays (0..255) on a lawn at most, under bare trees at least; how light those are, and how much more red than blue
/** How rough the brightness is round each of n x n cells (less than 0: no photo): the spread within ROUGH.win cells, and its mean there. -> { rough, mean } */
export function roughness(L, n, k = ROUGH.win) {
  // (sums over the rows of a window, slid along each row: one cell comes in, one goes out)
  const a = new Float64Array(n), b = new Float64Array(n), c = new Int32Array(n), rough = new Float32Array(n * n), mean = new Float32Array(n * n);
  const row = (j, s) => { if (j >= 0 && j < n) for (let i = 0, o = j * n; i < n; i++, o++) { const v = L[o]; if (v >= 0) { a[i] += s * v; b[i] += s * v * v; c[i] += s; } } };
  for (let j = 0; j < k; j++) row(j, 1);
  for (let j = 0; j < n; j++) {
    row(j + k, 1); row(j - k - 1, -1); let p = 0, q = 0, m = 0; for (let i = 0; i < k; i++) { p += a[i]; q += b[i]; m += c[i]; }
    for (let i = 0, o = j * n; i < n; i++, o++) {
      if (i + k < n) { p += a[i + k]; q += b[i + k]; m += c[i + k]; } if (i > k) { p -= a[i - k - 1]; q -= b[i - k - 1]; m -= c[i - k - 1]; }
      const u = m ? p / m : 0; mean[o] = u; rough[o] = m ? Math.sqrt(Math.max(0, q / m - u * u)) : 0;
    }
  }
  return { rough, mean };
}

/** On a paved square the shade of a house has the green of a treetop, as good as: bluer, though. There only what is this much more green than blue, against its light, is a tree (MACBA's plaza was a forest) */
export const SHADE = 0.36;
export const shady = (r, g, b) => g - b < SHADE * (0.299 * r + 0.587 * g + 0.114 * b);

/**
 * Find tree spots.
 *  pixel(x, z) -> [r, g, b] mean colour of the photo around local point (x, z), or null off the photo
 *  R: half-size of the square to search (metres); blocked(x, z): true where no tree may stand
 *  (park, buildings, roads); max: cap on trees (the nearest are kept).
 *  woods(x, z): the map has a park or a wood there, where bare trees count too. paved(x, z): a square (squares.js).
 * Returns [{ x, z, r }] with r the crown radius in metres.
 */
export function findTrees(o) { const g = searchTrees(o); for (let r; ; ) if ((r = g.next()).done) return r.value; }
/** The same, a piece at a time: it can stop at every yield to let a frame through (half a million places on a phone are a second's work) */
export function* searchTrees({ pixel, R, blocked = () => false, woods = null, paved = null, max = 2000, step = STEP }) {
  const N = Math.floor((2 * R) / step), x0 = -R + step / 2;
  const at = (i, j) => [x0 + i * step, x0 + j * step];
  const raw = new Uint8Array(N * N), kind = new Uint8Array(N * N), light = new Float32Array(N * N).fill(-1);      // kind: 2 green like a treetop, 3 warm like a branch
  for (let j = 0; j < N; j++) { yield; for (let i = 0; i < N; i++) {
    const c = pixel(x0 + i * step, x0 + j * step), k = j * N + i; if (!c) continue;
    light[k] = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; let v = classify(c[0], c[1], c[2]); if (v === 2 && paved && shady(c[0], c[1], c[2]) && paved(x0 + i * step, x0 + j * step)) v = 0; kind[k] = v || (c[0] - c[2] > ROUGH.warm && light[k] < ROUGH.most ? 3 : 0);
  } }
  yield;
  const { rough, mean } = roughness(light, N), W = ROUGH.win, row = new Uint8Array(N * N), even = new Uint8Array(N * N);      // even: a smooth patch here or a window's half away
  for (let j = 0; j < N; j++) for (let i = 0, k = j * N; i < N; i++, k++) row[k] = rough[k] < ROUGH.lawn || (i >= W && rough[k - W] < ROUGH.lawn) || (i + W < N && rough[k + W] < ROUGH.lawn) ? 1 : 0;
  for (let j = 0; j < N; j++) for (let i = 0, k = j * N; i < N; i++, k++) even[k] = row[k] || (j >= W && row[k - W * N]) || (j + W < N && row[k + W * N]) ? 1 : 0;
  for (let j = 0; j < N; j++) { yield; for (let i = 0; i < N; i++) {
    const k = j * N + i; if (kind[k] < 2 || even[k] || (kind[k] === 3 && (!woods || rough[k] <= ROUGH.bare || mean[k] <= ROUGH.light[0] || mean[k] >= ROUGH.light[1]))) continue;
    // (an even patch next to it is enough for a lawn, or for earth: along its edge the path or the trees beside it are in the window)
    const x = x0 + i * step, z = x0 + j * step; if ((kind[k] === 2 || woods(x, z)) && !blocked(x, z)) raw[k] = 1;
  } }
  // keep canopy cells with at least 5 of their 9-cell neighbourhood canopy: drops specks and the
  // ragged fringe (never adds a cell, so blocked ground stays blocked)
  const can = new Uint8Array(N * N);
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    let n = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) n += raw[(j + b) * N + i + a];
    if (n >= 5 && raw[j * N + i]) can[j * N + i] = 1;
  }
  yield;
  // distance (in cells) to the nearest non-canopy cell: a crown is as wide as its patch allows
  const BIG = 1e4, d = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) d[k] = can[k] ? BIG : 0;
  const D2 = Math.SQRT2;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i; if (!d[k]) continue;
    let v = d[k];
    if (i > 0) v = Math.min(v, d[k - 1] + 1);
    if (j > 0) { v = Math.min(v, d[k - N] + 1); if (i > 0) v = Math.min(v, d[k - N - 1] + D2); if (i < N - 1) v = Math.min(v, d[k - N + 1] + D2); }
    d[k] = v;
  }
  for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) {
    const k = j * N + i; if (!d[k]) continue;
    let v = d[k];
    if (i < N - 1) v = Math.min(v, d[k + 1] + 1);
    if (j < N - 1) { v = Math.min(v, d[k + N] + 1); if (i < N - 1) v = Math.min(v, d[k + N + 1] + D2); if (i > 0) v = Math.min(v, d[k + N - 1] + D2); }
    d[k] = v;
  }
  yield;
  // biggest crowns first (patch centres), then fill in; no two crowns overlap much. Equal sizes go
  // in scan order, which spaces a row of street trees evenly, as they are planted.
  let much = 0; for (let k = 0; k < N * N; k++) much += can[k];
  const cells = new Float64Array(much), last = N * N - 1; let c = 0;      // (one number each, size first: tens of thousands of them are sorted)
  for (let k = 0; k <= last; k++) if (can[k]) cells[c++] = Math.round(d[k] * 4) * (last + 1) + last - k;
  cells.sort();
  const trees = [], HC = 8, hash = new Map();
  const near = (x, z, r) => {
    const gx = Math.floor(x / HC), gz = Math.floor(z / HC);
    for (let u = gx - 1; u <= gx + 1; u++) for (let v = gz - 1; v <= gz + 1; v++) {
      for (const t of hash.get(u * 65536 + v) || []) if (Math.hypot(t.x - x, t.z - z) < Math.max(t.r, r) + Math.min(t.r, r) * 0.55) return true;
    }
    return false;
  };
  for (let n = much - 1; n >= 0; n--) {
    if (n % 500 === 0) yield;
    const k = last - cells[n] % (last + 1);
    const i = k % N, j = (k - i) / N;
    const [x, z] = at(i, j);
    const r = Math.max(MIN_R, Math.min(MAX_R, d[k] * step + 0.4));
    if (near(x, z, r)) continue;
    const t = { x, z, r };
    trees.push(t);
    const hk = Math.floor(x / HC) * 65536 + Math.floor(z / HC);
    if (!hash.has(hk)) hash.set(hk, []);
    hash.get(hk).push(t);
  }
  // (more than there is room for: the woods nearest to you, not the first ones found)
  return trees.length > max ? trees.sort((a, b) => a.x * a.x + a.z * a.z - b.x * b.x - b.z * b.z).slice(0, max) : trees;
}

// Mean colour around (x, z) from RGBA pixels of a photo, given uv(x, z) -> [u, v] (v up). The answer is one
// array, filled anew each time: a photo is asked half a million times.
export function pixelReader(data, W, H, uv, half = 1) {
  const out = [0, 0, 0];
  return (x, z) => {
    const [u, v] = uv(x, z);
    const px = Math.round(u * W), py = Math.round((1 - v) * H);
    if (px < half || py < half || px >= W - half || py >= H - half) return null;
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = py - half; y <= py + half; y++) for (let xx = px - half; xx <= px + half; xx++) {
      const o = (y * W + xx) * 4; r += data[o]; g += data[o + 1]; b += data[o + 2]; n++;
    }
    out[0] = r / n; out[1] = g / n; out[2] = b / n; return out;
  };
}

// Fast "is anything here" test for many polygons (buildings, the park) and padded segments
// (roads with their sidewalks), through an 8 m bucket grid.
export function makeBlocker({ polys = [], segs = [], cell = 8 }) {
  const grid = new Map();
  const add = (x0, z0, x1, z1, item) => {
    for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++)
      for (let gz = Math.floor(z0 / cell); gz <= Math.floor(z1 / cell); gz++) {
        const k = gx * 65536 + gz;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(item);
      }
  };
  for (const p of polys) {
    if (!p || p.length < 3) continue;
    const xs = p.map((q) => q.x), zs = p.map((q) => q.z);
    add(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), { p });
  }
  for (const s of segs) {
    add(Math.min(s.a.x, s.b.x) - s.pad, Math.min(s.a.z, s.b.z) - s.pad, Math.max(s.a.x, s.b.x) + s.pad, Math.max(s.a.z, s.b.z) + s.pad, { s });
  }
  let at = NaN, list = null;          // (asked for a point and then the one beside it: mostly the same square)
  return (x, z) => {
    const k = Math.floor(x / cell) * 65536 + Math.floor(z / cell); if (k !== at) { at = k; list = grid.get(k) || null; }
    if (list) for (const it of list) {
      if (it.p) { if (inPoly(x, z, it.p)) return true; continue; }
      const { a, b, pad } = it.s, abx = b.x - a.x, abz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz || 1))), dx = x - a.x - abx * t, dz = z - a.z - abz * t;
      if (pad > 0 && dx * dx + dz * dz < pad * pad) return true;
    }
    return false;
  };
}

function inPoly(x, z, p) {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) ins = !ins;
  }
  return ins;
}
