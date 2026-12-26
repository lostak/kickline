// The strip between the two halves of a wide street has a bare curb along each half, and both just
// stopped where a side street comes through. Here the two ends are joined by a round nose.
export const NOSE = { WIDE: [0.45, 8], ALONG: 3.6, BULGE: 2.2, W: 0.3 };      // m: how far apart the two curbs may be, how far one may reach past the other, how far a nose sticks out, how thick it is

/**
 * ends: { x, z: middle of the curb's end; dx, dz: the way on past it; nx, nz: the way away from its own street; road }.
 * clear(p): not on any street. Gives the pairs with their line, from one end round to the other: [{ a, b, line: [{ x, z }] }].
 */
export function medianNoses(ends, clear) {
  const pairs = [], done = new Set(), out = [];
  for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
    const a = ends[i], b = ends[j], x = b.x - a.x, z = b.z - a.z; if (a.road === b.road || Math.abs(x) > 9 || Math.abs(z) > 9) continue;
    if (a.dx * b.dx + a.dz * b.dz < 0.8) continue;                                  // they end the same way
    const wa = x * a.nx + z * a.nz, wb = -(x * b.nx + z * b.nz); if (Math.min(wa, wb) < NOSE.WIDE[0] || Math.max(wa, wb) > NOSE.WIDE[1]) continue;      // each lies behind the other's back
    if (Math.abs(x * a.dx + z * a.dz) > NOSE.ALONG) continue;
    pairs.push([Math.sqrt(x * x + z * z), i, j]);
  }
  pairs.sort((p, q) => p[0] - q[0]);
  for (const [d, i, j] of pairs) {
    if (done.has(i) || done.has(j)) continue;
    const a = ends[i], b = ends[j], mx = a.dx + b.dx, mz = a.dz + b.dz, m = Math.sqrt(mx * mx + mz * mz);
    // as round as there is room for, flat at the least
    for (const share of [1, 0.6, 0.3, 0]) {
      const h = Math.min(d / 2, NOSE.BULGE) * share, n = h ? 2 * Math.max(2, Math.min(5, Math.ceil(d * 0.8))) : 1, line = [];
      for (let k = 0; k <= n; k++) { const t = Math.PI * k / n, s = (1 - Math.cos(t)) / 2, o = h * Math.sin(t); line.push({ x: a.x + (b.x - a.x) * s + mx / m * o, z: a.z + (b.z - a.z) * s + mz / m * o }); }
      if (!line.every((p, k) => k === 0 || k === n || clear(p)) || !clear({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })) continue;
      done.add(i); done.add(j); out.push({ a, b, line }); break;
    }
  }
  return out;
}

/** The nose's curb as solid quads, W thick, their ends square to the line so no gap opens on the round. */
export function noseQuads(line, w = NOSE.W) {
  const n = line.length - 1, side = line.map((p, k) => {
    const a = line[Math.max(0, k - 1)], b = line[Math.min(n, k + 1)], x = b.x - a.x, z = b.z - a.z, l = Math.sqrt(x * x + z * z) || 1;
    return { x: -z / l * w / 2, z: x / l * w / 2 };
  }), quads = [];
  for (let k = 0; k < n; k++) { const p = line[k], q = line[k + 1], s = side[k], t = side[k + 1]; quads.push([{ x: p.x - s.x, z: p.z - s.z }, { x: q.x - t.x, z: q.z - t.z }, { x: q.x + t.x, z: q.z + t.z }, { x: p.x + s.x, z: p.z + s.z }]); }
  return quads;
}

/**
 * The tip of the strip past a nose is asphalt, up to where the two streets meet. onRoad(p, by): p is on a street, at least `by` m in from its edge.
 * Found as water would: cells of CELL m from the nose on, stopped by the streets and by the curb. Gives quads (their edges reach a little under the
 * streets and the curb), none where it runs out into the open (a green that goes on is a green).
 */
export const GORE = { REACH: 24, WIDE: 9, CELL: 0.3, LONG: 2.4 };
export function goreQuads({ a, b, line }, onRoad) {
  const mx = a.dx + b.dx, mz = a.dz + b.dz, m = Math.sqrt(mx * mx + mz * mz), d = { x: mx / m, z: mz / m }, t = { x: -d.z, z: d.x }, C = GORE.CELL;
  const o = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, back = (e) => ({ x: e.x - e.dx * 3, z: e.z - e.dz * 3 }), wall = [back(a), ...line, back(b)];
  const at = (i, j) => ({ x: o.x + t.x * i * C + d.x * j * C, z: o.z + t.z * i * C + d.z * j * C });
  // 0: open, 1: a street's edge and 3: the curb's outer half (closed, but paved a little way under), 2: closed
  const turn = Math.sign((line.at(-1).x - line[0].x) * d.z - (line.at(-1).z - line[0].z) * d.x) || 1;
  const shut = (p) => {
    if (onRoad(p, 0)) return 1;
    for (let k = 1; k < wall.length; k++) { const u = wall[k - 1], v = wall[k], x = v.x - u.x, z = v.z - u.z, s = Math.max(0, Math.min(1, ((p.x - u.x) * x + (p.z - u.z) * z) / (x * x + z * z || 1))), gx = p.x - u.x - x * s, gz = p.z - u.z - z * s; if (gx * gx + gz * gz < 0.0225) return (x * gz - z * gx) * turn > 0 ? 3 : 2; }
    return 0;
  };
  const wide = Math.ceil(GORE.WIDE / C), far = Math.ceil(GORE.REACH / C), W = 2 * wide + 1, near = -Math.ceil(4 / C), seen = new Uint8Array(W * (far - near + 1)), rows = new Map(), todo = [];
  const key = (i, j) => (j - near) * W + i + wide;
  for (let k = 1; k < line.length; k++) { const u = line[k - 1], v = line[k], x = (u.x + v.x) / 2 + d.x * 0.4 - o.x, z = (u.z + v.z) / 2 + d.z * 0.4 - o.z; todo.push([Math.round((x * t.x + z * t.z) / C), Math.round((x * d.x + z * d.z) / C)]); }
  while (todo.length) {
    const [i, j, along] = todo.pop(); if (Math.abs(i) > wide || j > far || j < near) return [];      // out in the open
    if (seen[key(i, j)]) continue; const no = shut(at(i, j)); if (along && !no) continue; seen[key(i, j)] = 1; if (no === 2) continue;
    if (!rows.has(i)) rows.set(i, []); rows.get(i).push(j); if (no !== 1) for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) todo.push([i + x, j + y, no === 3]);      // (along the curb only the sliver between it and the street)
  }
  const quads = [], most = Math.round(GORE.LONG / C);
  for (const [i, js] of rows) {
    js.sort((p, q) => p - q);
    for (let k = 0, from = 0; k < js.length; k++) if (js[k + 1] !== js[k] + 1 || k - from >= most) {
      const g = 0.55, e = js[k + 1] === js[k] + 1 ? 0.5 : g, s = from && js[from - 1] === js[from] - 1 ? 0.5 : g;
      quads.push([at(i - g, js[from] - s), at(i - g, js[k] + e), at(i + g, js[k] + e), at(i + g, js[from] - s)]); from = k + 1;
    }
  }
  return quads;
}

/**
 * Two halves of a street that lie so close that there is no room for a curb between them left a slit of bare ground: asphalt too.
 * roads: { pts, hw, gutter }. roadAt(p, ri): the index of another street that p is on, or -1. Gives
 * { quads: a step of STEP m each, their sides a little under both streets, lines: [[from, to]] down its middle, for the line between the two halves }.
 */
export const SLIT = { MOST: 1.45, STEP: 2, UNDER: 0.12 };
export function slitQuads(roads, roadAt, ok = () => true) {
  const out = [], lines = [];
  roads.forEach((r, ri) => {
    let s0 = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], x = b.x - a.x, z = b.z - a.z, l = Math.sqrt(x * x + z * z); if (l < 0.5) { s0 += l; continue; }
      const dx = x / l, dz = z / l, n = Math.ceil(l / SLIT.STEP);
      for (const side of [-1, 1]) {
        const nx = -dz * side, nz = dx * side, curb = r.gutter && (side < 0 ? r.gutter.left : r.gutter.right); let was = null;
        for (let k = 0; k <= n; k++) {
          const s = l * k / n, p = { x: a.x + dx * s + nx * r.hw, z: a.z + dz * s + nz * r.hw }, at = (o) => ({ x: p.x + nx * o, z: p.z + nz * o });
          let wide = -1;      // -1: no slit here, 0: a street comes through, else how wide it is (no street is so narrow that it would be over again at SLIT.MOST)
          if (roadAt(at(0.04), ri) >= 0) wide = 0;
          else if (roadAt(at(SLIT.MOST), ri) >= 0 && ok(p) && !(curb && curb.some((q) => s0 + s > q[0] - 0.01 && s0 + s < q[1] + 0.01))) for (let o = 0.14; o <= SLIT.MOST; o += 0.1) { const j = roadAt(at(o), ri); if (j >= 0) { if (j > ri) wide = o; break; } }
          const now = { at, wide }, o = Math.max(wide, was ? was.wide : -1);
          if (was && o > 0 && was.wide >= 0 && wide >= 0) out.push([was.at(-SLIT.UNDER), now.at(-SLIT.UNDER), now.at((wide || o) + SLIT.UNDER), was.at((was.wide || o) + SLIT.UNDER)]);
          if (was && was.wide > 0 && wide > 0) lines.push([was.at(was.wide / 2), now.at(wide / 2)]);
          was = now;
        }
      }
      s0 += l;
    }
  });
  return { quads: out, lines };
}
