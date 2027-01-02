// Geographic helpers: web-mercator tiles, a local metric frame, polygon tools. Pure module.

export const R_EARTH = 6378137;
const D2R = Math.PI / 180;

// Global pixel coordinates at zoom z (256 px tiles).
export function lonToPx(lon, z) { return ((lon + 180) / 360) * 256 * 2 ** z; }
export function latToPx(lat, z) {
  const s = Math.sin(lat * D2R);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z;
}
export function pxToLon(px, z) { return (px / (256 * 2 ** z)) * 360 - 180; }
export function pxToLat(py, z) {
  const n = Math.PI - (2 * Math.PI * py) / (256 * 2 ** z);
  return (180 / Math.PI) * Math.atan(Math.sinh(n));
}
export function metersPerPx(lat, z) { return (2 * Math.PI * R_EARTH * Math.cos(lat * D2R)) / (256 * 2 ** z); }
export function mercX(lon) { return R_EARTH * lon * D2R; }
export function mercY(lat) { return R_EARTH * Math.log(Math.tan(Math.PI / 4 + (lat * D2R) / 2)); }

// Local frame: x = east, z = south (metres), rotated by `rot` radians so a park's long axis lies on x.
export function makeFrame(lat0, lon0, rot = 0) {
  const kx = 111320 * Math.cos(lat0 * D2R), kz = 110540;
  const c = Math.cos(rot), s = Math.sin(rot);
  return {
    lat0, lon0, rot,
    toLocal(lat, lon) {
      const e = (lon - lon0) * kx, n = (lat - lat0) * kz;
      const x = e, z = -n;
      return { x: x * c + z * s, z: -x * s + z * c };
    },
    toGeo(x, z) {
      const ex = x * c - z * s, ez = x * s + z * c;
      return { lat: lat0 - ez / kz, lon: lon0 + ex / kx };
    },
  };
}

// ---------- polygons (arrays of {x,z}) ----------
export function polyArea(p) {
  let a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j].x + p[i].x) * (p[j].z - p[i].z);
  return Math.abs(a / 2);
}
// Mean of a ring's distinct corners. OSM closes a way by repeating its first node; counting that
// node twice pulls the centre towards it (about 4 m off on a 40 m park), so it is skipped.
export function openRing(p) {
  const n = p.length;
  if (n > 1 && p[0].x === p[n - 1].x && p[0].z === p[n - 1].z) return p.slice(0, -1);
  return p;
}
export function centroid(p) {
  const r = openRing(p);
  let x = 0, z = 0;
  for (const q of r) { x += q.x; z += q.z; }
  return { x: x / r.length, z: z / r.length };
}
export function pointInPoly(x, z, p) {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) ins = !ins;
  }
  return ins;
}

// The concrete floor of a park has a straight edge: a corner of the ground's mesh carries how far it lies from that edge (POURED
// well inside, 0 well outside, half of it on the edge), and the shader cuts it there (render.js kPoured). In or out alone gave teeth
// as wide as the mesh.
export const POURED = 0.6, EDGE_REACH = 8;
/** Is there concrete here? In the park's outline and in none of its beds; `pad`: so far into a bed still counts as concrete */
export function poured(poly, beds = [], pad = 0) {
  const edge = (B, x, z) => { let d = Infinity; for (let i = 0, j = B.length - 1; i < B.length; j = i++) d = Math.min(d, toSegment(B[j], B[i], x, z)); return d; };
  return (x, z) => pointInPoly(x, z, poly) && !beds.some((B) => pointInPoly(x, z, B) && (!pad || edge(B, x, z) > pad));
}
const toSegment = (a, b, x, z) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - t * dx, z - a.z - t * dz); };
/** tile(x0, z0, T) -> (x, z) -> 0..POURED for the points of that square; with no poly, 0 everywhere. beds: what is not poured inside it */
export function pouredFloor(poly, beds = []) {
  if (beds.length) { const all = pouredFloor(poly), holes = beds.map((b) => pouredFloor(b)); return (x0, z0, T = 0) => { const f = all(x0, z0, T), h = holes.map((q) => q(x0, z0, T)); return (x, z) => { let v = f(x, z); for (const q of h) v = Math.min(v, POURED - q(x, z)); return v; }; }; }
  if (!poly || poly.length < 3) return () => () => 0;
  const sides = poly.map((a, i) => { const b = poly[(i + 1) % poly.length], dx = b.x - a.x, dz = b.z - a.z; return { a, dx, dz, l2: dx * dx + dz * dz || 1 }; });
  const far = (s, x, z) => { const t = Math.max(0, Math.min(1, ((x - s.a.x) * s.dx + (z - s.a.z) * s.dz) / s.l2)); return Math.hypot(x - s.a.x - t * s.dx, z - s.a.z - t * s.dz); };
  return (x0, z0, T = 0) => {
    const cx = x0 + T / 2, cz = z0 + T / 2, near = sides.filter((s) => far(s, cx, cz) < EDGE_REACH + T * 0.71);
    if (!near.length) { const all = pointInPoly(cx, cz, poly) ? POURED : 0; return () => all; }
    return (x, z) => { let d = EDGE_REACH; for (const s of near) d = Math.min(d, far(s, x, z)); return POURED * (0.5 + (pointInPoly(x, z, poly) ? 0.5 : -0.5) * d / EDGE_REACH); };
  };
}
export function convexHull(pts) {
  const p = pts.slice().sort((a, b) => a.x - b.x || a.z - b.z);
  if (p.length < 3) return p;
  const cr = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// Minimum-area enclosing rectangle: angle of its long side and its size.
export function minAreaRect(pts) {
  const h = convexHull(pts);
  let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length];
    const ang = Math.atan2(b.z - a.z, b.x - a.x);
    const c = Math.cos(ang), s = Math.sin(ang);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of h) { const u = q.x * c + q.z * s, v = -q.x * s + q.z * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); z0 = Math.min(z0, v); z1 = Math.max(z1, v); }
    const area = (x1 - x0) * (z1 - z0);
    if (!best || area < best.area) best = { area, ang, w: x1 - x0, d: z1 - z0 };
  }
  if (!best) return { ang: 0, w: 0, d: 0, area: 0 };
  if (best.d > best.w) { best = { ...best, ang: best.ang + Math.PI / 2, w: best.d, d: best.w }; }
  return best;
}
// The old fit, kept as one candidate: an axis-aligned rectangle centred on the vertex mean, shrunk from the
// bounding box until it fits, then grown side by side. Fine for convex footprints; for a concave one (an L) the
// vertex mean can sit outside the shape and the result does not fit, so inscribedRect checks it before use.
export function centredRect(p) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const q of p) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
  const c = centroid(p);
  const fits = (hw, hd) => {
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const pts = [[c.x - hw + 2 * hw * t, c.z - hd], [c.x - hw + 2 * hw * t, c.z + hd], [c.x - hw, c.z - hd + 2 * hd * t], [c.x + hw, c.z - hd + 2 * hd * t]];
      for (const [x, z] of pts) if (!pointInPoly(x, z, p)) return false;
    }
    return true;
  };
  let k = 1;
  const hw0 = (x1 - x0) / 2, hd0 = (z1 - z0) / 2;
  while (k > 0.05 && !fits(hw0 * k, hd0 * k)) k -= 0.04;
  // then grow each side independently a little
  let hw = hw0 * k, hd = hd0 * k;
  for (let i = 0; i < 20; i++) { if (fits(hw * 1.03, hd)) hw *= 1.03; if (fits(hw, hd * 1.03)) hd *= 1.03; }
  return { cx: c.x, cz: c.z, w: hw * 2, d: hd * 2 };
}

// Does polygon edge a→b pass through the open box (x0, x1) × (z0, z1)? Touching a corner or running along a
// side doesn't count. Liang–Barsky clip to the closed box: if the clipped piece has any point strictly inside
// the box, its midpoint is one (a chord of a convex box is either all on one side or inside apart from its ends).
function segCutsBox(a, b, x0, z0, x1, z1) {
  const dx = b.x - a.x, dz = b.z - a.z;
  let t0 = 0, t1 = 1;
  const clip = (pp, q) => {
    if (pp === 0) return q >= 0;
    const r = q / pp;
    if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
    return true;
  };
  if (!clip(-dx, a.x - x0) || !clip(dx, x1 - a.x) || !clip(-dz, a.z - z0) || !clip(dz, z1 - a.z) || t1 <= t0) return false;
  const tm = (t0 + t1) / 2, mx = a.x + dx * tm, mz = a.z + dz * tm;
  const ex = (x1 - x0) * 1e-9, ez = (z1 - z0) * 1e-9;
  return mx > x0 + ex && mx < x1 - ex && mz > z0 + ez && mz < z1 - ez;
}

// Is the axis-aligned box [x0, x1] × [z0, z1] inside the polygon? Its centre is inside and no edge passes
// through it, so the whole box is on the inside (its sides may touch the outline).
export function rectInPoly(x0, z0, x1, z1, p) {
  if (!(x1 > x0 && z1 > z0) || !pointInPoly((x0 + x1) / 2, (z0 + z1) / 2, p)) return false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (segCutsBox(p[j], p[i], x0, z0, x1, z1)) return false;
  return true;
}

// Largest axis-aligned rectangle (in the current frame) inside the polygon, convex or not (an L, a U, a notch).
// 1. Grid search: grid lines through every vertex plus `n` even steps each way; a cell is usable when its centre
//    is inside and no edge crosses it; the largest block of usable cells is found row by row (largest rectangle
//    under a histogram, with uneven column widths). 2. The old centred fit is a second candidate when it fits.
// 3. Each side of the best candidate is pushed out as far as it still fits (binary search on rectInPoly), then
//    pulled in by a hair so its corners are strictly inside. Convex footprints get the same or a larger rectangle
//    than the old centred fit; every result fits. Cost ~O(n² + n·V) per call (V vertices).
export function inscribedRect(p, n = 48) {
  let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
  for (const q of p) { bx0 = Math.min(bx0, q.x); bx1 = Math.max(bx1, q.x); bz0 = Math.min(bz0, q.z); bz1 = Math.max(bz1, q.z); }
  const span = Math.max(bx1 - bx0, bz1 - bz0);
  if (!(p.length >= 3 && span > 0 && bx1 > bx0 && bz1 > bz0)) return centredRect(p);
  const tol = span * 1e-9;
  const lines = (lo, hi, key) => {
    const v = p.map((q) => q[key]);
    for (let i = 0; i <= n; i++) v.push(lo + ((hi - lo) * i) / n);
    v.sort((a, b) => a - b);
    const out = [v[0]];
    for (const x of v) if (x - out[out.length - 1] > tol) out.push(x);
    return out;
  };
  const xs = lines(bx0, bx1, 'x'), zs = lines(bz0, bz1, 'z');
  const nx = xs.length - 1, nz = zs.length - 1;
  const ok = new Uint8Array(nx * nz);
  // cell centres inside: one scanline per row (crossings left of the centre are odd ⇔ inside, as pointInPoly)
  for (let j = 0; j < nz; j++) {
    const zc = (zs[j] + zs[j + 1]) / 2, cuts = [];
    for (let i = 0, k = p.length - 1; i < p.length; k = i++) {
      const a = p[i], b = p[k];
      if ((a.z > zc) !== (b.z > zc)) cuts.push(((b.x - a.x) * (zc - a.z)) / (b.z - a.z) + a.x);
    }
    cuts.sort((a, b) => a - b);
    let c = 0;
    for (let i = 0; i < nx; i++) {
      const xc = (xs[i] + xs[i + 1]) / 2;
      while (c < cuts.length && cuts[c] <= xc) c++;
      ok[j * nx + i] = (cuts.length - c) & 1;
    }
  }
  // cells an edge passes through are not usable
  const cell = (arr, v) => { let lo = 0, hi = arr.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= v) lo = m; else hi = m - 1; } return lo; };
  for (let i = 0, k = p.length - 1; i < p.length; k = i++) {
    const a = p[k], b = p[i];
    if (a.x === b.x && a.z === b.z) continue;
    const i0 = cell(xs, Math.min(a.x, b.x)), i1 = cell(xs, Math.max(a.x, b.x));
    const j0 = cell(zs, Math.min(a.z, b.z)), j1 = cell(zs, Math.max(a.z, b.z));
    for (let jj = j0; jj <= j1; jj++) for (let ii = i0; ii <= i1; ii++) {
      const q = jj * nx + ii;
      if (ok[q] && segCutsBox(a, b, xs[ii], zs[jj], xs[ii + 1], zs[jj + 1])) ok[q] = 0;
    }
  }
  // largest block of usable cells: for each row, columns are bars as tall as their run of usable cells
  const start = new Int32Array(nx).fill(-1);
  let best = null;
  const st = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) start[i] = ok[j * nx + i] ? (start[i] < 0 ? j : start[i]) : -1;
    const h = (i) => (i < nx && start[i] >= 0 ? zs[j + 1] - zs[start[i]] : 0);
    st.length = 0;
    for (let i = 0; i <= nx; i++) {
      const hi = i < nx ? h(i) : -1;
      while (st.length && h(st[st.length - 1]) >= hi) {
        const top = st.pop();
        if (start[top] < 0) continue;
        const l = st.length ? st[st.length - 1] + 1 : 0;
        const area = h(top) * (xs[i] - xs[l]);
        if (!best || area > best.area) best = { area, x0: xs[l], x1: xs[i], z0: zs[start[top]], z1: zs[j + 1] };
      }
      st.push(i);
    }
  }
  const cands = [];
  if (best) cands.push(best);
  const old = centredRect(p);
  const o = { x0: old.cx - old.w / 2, x1: old.cx + old.w / 2, z0: old.cz - old.d / 2, z1: old.cz + old.d / 2 };
  if (rectInPoly(o.x0, o.z0, o.x1, o.z1, p)) cands.push(o);
  if (!cands.length) return old;
  // push each side out as far as it still fits
  const grow = (r) => {
    for (let round = 0; round < 2; round++) {
      for (const [key, lim] of [['x0', bx0], ['x1', bx1], ['z0', bz0], ['z1', bz1]]) {
        let lo = r[key], hi = lim;
        if (Math.abs(hi - lo) <= tol) continue;
        const fits = (v) => { const t = { ...r, [key]: v }; return rectInPoly(t.x0, t.z0, t.x1, t.z1, p); };
        if (fits(hi)) { r[key] = hi; continue; }
        for (let it = 0; it < 24; it++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; }
        r[key] = lo;
      }
    }
    r.area = (r.x1 - r.x0) * (r.z1 - r.z0);
    return r;
  };
  const r = cands.map((c) => grow({ ...c })).reduce((a, b) => (b.area > a.area ? b : a));
  // a hair inside the outline so every corner tests as inside
  const ex = Math.min(span * 1e-6, (r.x1 - r.x0) / 4), ez = Math.min(span * 1e-6, (r.z1 - r.z0) / 4);
  return { cx: (r.x0 + r.x1) / 2, cz: (r.z0 + r.z1) / 2, w: r.x1 - r.x0 - 2 * ex, d: r.z1 - r.z0 - 2 * ez };
}

// Deterministic 32-bit hash of a string (park ids → layout seeds).
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Height grid sampled bilinearly; grid covers [x0, x0+w] × [z0, z0+d] in local metres.
export function makeGrid(values, cols, rows, x0, z0, w, d) {
  const sx = (cols - 1) / w, sz = (rows - 1) / d;
  return {
    values, cols, rows, x0, z0, w, d,
    sample(x, z) {
      let u = (x - x0) * sx, v = (z - z0) * sz;
      if (u < 0) u = 0; if (v < 0) v = 0; if (u > cols - 1) u = cols - 1; if (v > rows - 1) v = rows - 1;
      const i = Math.min(cols - 2, Math.floor(u)), j = Math.min(rows - 2, Math.floor(v));
      const fu = u - i, fv = v - j, k = j * cols + i;
      const a = values[k], b = values[k + 1], c = values[k + cols], e = values[k + cols + 1];
      return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + e * fu) * fv;
    },
  };
}

// Terrarium-encoded elevation from RGB.
export const terrarium = (r, g, b) => r * 256 + g + b / 256 - 32768;

// Smooth a grid in place (box blur, n passes) to calm LiDAR noise.
export function blurGrid(values, cols, rows, passes = 1) {
  const tmp = new Float32Array(values.length);
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      let s = 0, n = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= cols || b >= rows) continue;
        const v = values[b * cols + a]; if (!Number.isFinite(v)) continue;
        s += v; n++;
      }
      tmp[j * cols + i] = n ? s / n : values[j * cols + i];
    }
    values.set(tmp);
  }
  return values;
}
