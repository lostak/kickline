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

/**
 * Find tree spots.
 *  pixel(x, z) -> [r, g, b] mean colour of the photo around local point (x, z), or null off the photo
 *  R: half-size of the square to search (metres); blocked(x, z): true where no tree may stand
 *  (park, buildings, roads); max: cap on trees (biggest crowns are kept).
 * Returns [{ x, z, r }] with r the crown radius in metres.
 */
export function findTrees({ pixel, R, blocked = () => false, max = 2000, step = STEP }) {
  const N = Math.floor((2 * R) / step), x0 = -R + step / 2;
  const at = (i, j) => [x0 + i * step, x0 + j * step];
  const raw = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = x0 + i * step, z = x0 + j * step, c = pixel(x, z);
    if (!c) continue;
    if (classify(c[0], c[1], c[2]) === 2 && !blocked(x, z)) raw[j * N + i] = 1;
  }
  // keep canopy cells with at least 5 of their 9-cell neighbourhood canopy: drops specks and the
  // ragged fringe (never adds a cell, so blocked ground stays blocked)
  const can = new Uint8Array(N * N);
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    let n = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) n += raw[(j + b) * N + i + a];
    if (n >= 5 && raw[j * N + i]) can[j * N + i] = 1;
  }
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
  for (let n = much - 1; n >= 0 && trees.length < max; n--) {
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
  return trees;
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
