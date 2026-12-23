// Holes in the elevation data. A few of the world's Terrarium tiles hold no data at all (every pixel -32768 m: whole
// rows of them near 45 degrees north in France), and others have a row or a pit of it. Taken as they come those are
// cliffs hundreds of metres high through a park. The zoom levels above have the same land (within about 2 m wherever both
// are good), so a hole is filled from there. Pure apart from the read it is handed (src/geodata.js loadTerrain). The same
// rules as Dirtline's src/heights.js.

export const HOLE = {
  VOID: -12000,     // m: below any sea floor, so never real
  LOW: -450,        // m: below any dry land (the Dead Sea's shore is at -430) ...
  DRY: -100,        // ... which is a hole when the very next pixel is dry land, and sea when it is not
  RIM: 3,           // pixels round a hole that caught some of it
  OFF: 60,          // m at zoom 14 (twice that a level up): a pixel this far off the level above is part of a hole too
  COARSE: 2.5,      // m at zoom 14: half the tile's good pixels further off than this: a poor stand-in, so all of it goes
  UP: 3,            // how many levels up to look
};
const bad = (v) => !(v > HOLE.LOW && v < 9000);

// does this tile (metres, as read) have holes in it?
export function holed(h, size = 256) {
  for (let i = 0; i < h.length; i++) {
    if (!bad(h[i])) continue;
    if (h[i] < HOLE.VOID || !(h[i] < 9000)) return true;
    const x = i % size;
    if ((x > 0 && h[i - 1] > HOLE.DRY) || (x < size - 1 && h[i + 1] > HOLE.DRY) || (i >= size && h[i - size] > HOLE.DRY) || (i + size < h.length && h[i + size] > HOLE.DRY)) return true;
  }
  return false;
}

// the quarter of the tile above that tile (tx, ty) covers, at this tile's size
export function quarter(parent, tx, ty, size = 256) {
  const o = new Float32Array(size * size), X = new Int32Array(size), F = new Float32Array(size), Y = new Int32Array(size), G = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const at = (off) => Math.min(size - 1.001, Math.max(0, (i + 0.5) / 2 - 0.5 + off * size / 2)), u = at(tx & 1), v = at(ty & 1);
    X[i] = Math.floor(u); F[i] = u - X[i]; Y[i] = Math.floor(v); G[i] = v - Y[i];
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = Y[y] * size + X[x], f = F[x], g = G[y];
    o[y * size + x] = (parent[k] * (1 - f) + parent[k + 1] * f) * (1 - g) + (parent[k + size] * (1 - f) + parent[k + size + 1] * f) * g;
  }
  return o;
}

// Fill h's holes from p (the same land from the level above). Changes h; says what it did: 'all', 'part' or ''.
export function mend(h, p, z = 14, size = 256) {
  const n = h.length, k = 2 ** Math.max(0, 14 - z), off = [];
  for (let i = 0; i < n; i += 7) if (!bad(h[i])) off.push(Math.abs(h[i] - p[i]));
  off.sort((a, b) => a - b);
  if (!off.length || off[off.length >> 1] > HOLE.COARSE * k) { h.set(p); return 'all'; }
  const take = new Uint8Array(n); let some = false;
  for (let i = 0; i < n; i++) if (bad(h[i]) || Math.abs(h[i] - p[i]) > HOLE.OFF * k) {
    const x = i % size, y = (i - x) / size; some = true;
    for (let yy = Math.max(0, y - HOLE.RIM); yy <= Math.min(size - 1, y + HOLE.RIM); yy++) take.fill(1, yy * size + Math.max(0, x - HOLE.RIM), yy * size + Math.min(size - 1, x + HOLE.RIM) + 1);
  }
  if (some) for (let i = 0; i < n; i++) if (take[i]) h[i] = p[i];
  return some ? 'part' : '';
}

const ZXY = /\/(\d+)\/(\d+)\/(\d+)(\.\w+)(?=$|\?)/;
// the tile above, as its URL; null at the top
export function above(url) {
  const m = ZXY.exec(url); if (!m || !(+m[1] > 0)) return null;
  return url.replace(ZXY, `/${m[1] - 1}/${m[2] >> 1}/${m[3] >> 1}${m[4]}`);
}

// A tile's heights without holes: { h, mended }. read(url) -> Float32Array of metres, as they come. check: hold it against
// the level above though it has no holes itself (a tile near it turned out to be one). kept: the tiles above already asked
// for in this load, so four tiles under one ask for it once.
export async function wholeTile(url, read, { check = false, up = HOLE.UP, kept = new Map() } = {}) {
  const h = await read(url); let mended = '';
  if (up > 0 && (check || holed(h))) {
    const u = above(url);
    if (u) {
      let p = kept.get(u);
      if (!p) { p = wholeTile(u, read, { up: up - 1, kept }); kept.set(u, p); }
      const m = ZXY.exec(url);
      try { mended = mend(h, quarter((await p).h, +m[2], +m[3]), +m[1]); } catch (e) { if (e && e.name === 'AbortError') throw e; /* offline: as it came */ }
    }
  }
  return { h, mended };
}
