// The banks of rivers, docks and the sea. The ground is a grid of squares 5 or 10 m wide away from the park, and a bank is a
// slope a few meters wide that crosses it at any angle: drawn on that grid it had teeth like a saw, with water standing in the
// gaps. The tiles a bank comes through are cut finer instead, and the points beside its foot and its top edge step onto them,
// so both are lines that run on from tile to tile.
export const SQUARES = 4;          // along a tile's side

/** Where the point at x, z goes: the nearest place on the foot of the bank (depth 0) or its top (depth -lap) if that is less than half a square away, or null */
export function onShore(depth, lap, res, x, z) {
  const d0 = depth(x, z), want = d0 > -lap / 2 ? 0 : -lap; if (Math.abs(d0 - want) >= res / 2) return null;
  let X = x, Z = z, d = d0 - want;
  for (let k = 0; k < 4 && Math.abs(d) > 0.02; k++) {
    const e = 0.4, gx = (depth(X + e, Z) - depth(X - e, Z)) / (2 * e), gz = (depth(X, Z + e) - depth(X, Z - e)) / (2 * e), g2 = gx * gx + gz * gz; if (g2 < 0.2) return null;      // (between two shores: no one way to go)
    X -= d * gx / g2; Z -= d * gz / g2; d = depth(X, Z) - want;
  }
  return Math.abs(d) < 0.15 && Math.abs(X - x) <= res * 0.55 && Math.abs(Z - z) <= res * 0.55 ? [X, Z] : null;
}

/** Does a bank come through the tile at x0, z0 (T wide)? */
export function hasBank(depth, lap, T, x0, z0) {
  const n = SQUARES, res = T / n; let lo = Infinity, hi = -Infinity;
  for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) { const d = depth(x0 + a * res, z0 + b * res); if (d < lo) lo = d; if (d > hi) hi = d; }
  return hi > -lap - res / 2 && lo < res / 2;
}

const area = (pos, a, b, c) => (pos[b * 3 + 2] - pos[a * 3 + 2]) * (pos[c * 3] - pos[a * 3]) - (pos[b * 3] - pos[a * 3]) * (pos[c * 3 + 2] - pos[a * 3 + 2]);      // (seen from above)

/**
 * The banks as triangles. tiles: a map from `i,j` to { bank, kept, res } (bank: cut here; kept: a finely cut one that stays as it
 * is), height(x, z) the ground there with the water in it, edge(x, z) its height on the line between two tiles, as both draw it.
 * Returns { pos, idx, at } with `at` telling where each point came from on the grid.
 */
export function bankMesh({ tiles, T, depth, lap, height, edge }) {
  const n = SQUARES, res = T / n, m = n + 1, pos = [], idx = [], at = [];
  const stays = (i, j) => { const t = tiles.get(i + ',' + j); return !t || !t.bank; };
  for (const [key, t] of tiles) {
    if (!t.bank) continue; const [i, j] = key.split(',').map(Number), base = pos.length / 3;
    for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) {
      const x = i * T + a * res, z = j * T + b * res, da = a === 0 ? -1 : a === n ? 1 : 0, db = b === 0 ? -1 : b === n ? 1 : 0;
      // (a point another kind of tile has too stays where it is)
      const fixed = (da && stays(i + da, j)) || (db && stays(i, j + db)) || (da && db && stays(i + da, j + db)), to = fixed ? null : onShore(depth, lap, res, x, z);
      if (to) pos.push(to[0], height(to[0], to[1]), to[1]); else pos.push(x, (da || db) && fixed ? edge(x, z) : height(x, z), z);
      at.push(x, z);
    }
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const p = base + a * m + b, y = (q) => pos[q * 3 + 1], cuts = [[p, p + 1, p + m, p + 1, p + m + 1, p + m], [p, p + 1, p + m + 1, p, p + m + 1, p + m]];
      const flat = (c) => Math.min(area(pos, c[0], c[1], c[2]), area(pos, c[3], c[4], c[5])), one = Math.abs(y(p) - y(p + m + 1)) < Math.abs(y(p + 1) - y(p + m)) ? 1 : 0;      // (cut along the bank, not over it, unless that turns a triangle over)
      idx.push(...cuts[flat(cuts[one]) < 0 && flat(cuts[1 - one]) > flat(cuts[one]) ? 1 - one : one]);
    }
  }
  return { pos, idx, at };
}
