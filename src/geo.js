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
export function centroid(p) {
  let x = 0, z = 0;
  for (const q of p) { x += q.x; z += q.z; }
  return { x: x / p.length, z: z / p.length };
}
export function pointInPoly(x, z, p) {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) ins = !ins;
  }
  return ins;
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
// Largest centred axis-aligned rectangle (in the current frame) that fits inside the polygon.
export function inscribedRect(p) {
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
