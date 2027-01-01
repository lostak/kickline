// What the map has as a building and is none: a chimney, a gasholder, a tank, a lighthouse, an obelisk, a spire, a big wheel, and the barges
// and houseboats along a quay. With rows of windows the London Eye was a tower block and a barge a cottage in the river. Each gets its own
// shape from its footprint and height, as vertices into the trim (trim.js). Plain numbers: place.js finds them, render.js puts them up.
// tests/structures.accuracy.test.js
import { wallRing } from './facade.js';
import { offsetRing, quad, sweep } from './trim.js';
import { arenaOf, drawArena } from './arena.js';

const PI2 = Math.PI * 2, BRICK = [0.33, 0.13, 0.08], PALE = [0.5, 0.48, 0.44], STEEL = [0.42, 0.44, 0.45], WHITE = [0.78, 0.78, 0.76], RED = [0.5, 0.05, 0.035], DARK = [0.03, 0.035, 0.045], GRANITE = [0.42, 0.36, 0.31];
/** The footprint: its middle, how long and wide it is, the way its long side points, its area and how round it is (1: a circle) */
export function shapeOf(pts) {
  const ring = wallRing(pts); let long = 0, ux = 1, uz = 0, area = 0, cx = 0, cz = 0, round = 0;
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], k = p.x * q.z - q.x * p.z; area += k / 2; cx += (p.x + q.x) * k; cz += (p.z + q.z) * k; round += Math.hypot(q.x - p.x, q.z - p.z); });
  cx /= 6 * area || 1; cz /= 6 * area || 1;
  // the smallest box round it
  let best = Infinity, w = 0, l = 0, mx = cx, mz = cz; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], e = Math.hypot(q.x - p.x, q.z - p.z); if (e < 0.05) return; const tx = (q.x - p.x) / e, tz = (q.z - p.z) / e; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; for (const v of ring) { const a = v.x * tx + v.z * tz, b = -v.x * tz + v.z * tx; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); } const A = (a1 - a0) * (b1 - b0); if (A < best) { best = A; const a = (a0 + a1) / 2, b = (b0 + b1) / 2; mx = a * tx - b * tz; mz = a * tz + b * tx; if (a1 - a0 >= b1 - b0) { l = a1 - a0; w = b1 - b0; ux = tx; uz = tz; } else { l = b1 - b0; w = a1 - a0; ux = -tz; uz = tx; } } });
  return { ring, x: cx, z: cz, mx, mz, long: l, wide: w, ux, uz, area: Math.abs(area), round: (4 * Math.PI * Math.abs(area)) / (round * round || 1) };
}
const ROUND = 0.84;      // (a square is 0.785)

/** What it is by its tags, or null: a building. -> { form, h, material } ; h: as high as the map says, or as such a thing is */
export function structureOf(t, pts) {
  const b = t.building || '', m = t.man_made || '', high = parseFloat(t.height), known = high > 0 ? high : 0;
  if (/^(boat|ship|houseboat)$/.test(b) || (t.floating === 'yes' && b && b !== 'no')) return { form: b === 'houseboat' ? 'houseboat' : 'boat', h: known && known < 30 ? known : b === 'houseboat' ? 3.4 : 4.2 };
  if (t.attraction === 'big_wheel') { const s = shapeOf(pts); return { form: 'wheel', h: known || s.long * 1.03 }; }
  if (!m && (/^(stadium|sports_hall|arena|sports_centre)$/.test(b) || (b && /^(stadium|sports_centre|ice_rink)$/.test(t.leisure || '')))) return arenaOf(t, shapeOf(pts));
  const s = m || /^(chimney|silo|storage_tank|water_tower|gasometer|lighthouse)$/.test(b) ? shapeOf(pts) : null; if (!s) return null;
  const material = t['building:material'] || '', is = (q) => m === q || b === q;
  if (is('chimney')) return s.area < 260 ? { form: 'chimney', h: known || Math.min(60, Math.max(12, s.wide * 7)), material } : null;
  if (m === 'stack') return { form: 'stack', h: known || Math.max(6, s.wide * 1.2), material };
  if (is('gasometer')) return { form: 'gasholder', h: known || Math.min(40, s.wide * 0.9), material };
  if (is('storage_tank') || is('silo') || is('water_tower')) return { form: is('silo') ? 'silo' : is('water_tower') ? 'watertower' : 'tank', h: known || (is('silo') ? Math.max(8, s.wide * 2.2) : is('water_tower') ? Math.max(18, s.wide * 2.4) : Math.min(14, Math.max(2.2, s.wide * 0.8))), material };
  if (is('lighthouse')) return s.area < 400 ? { form: 'lighthouse', h: known || Math.max(10, s.wide * 3.2), material } : null;
  if (m === 'obelisk') return { form: 'obelisk', h: known || Math.max(4, s.wide * 5), material };
  if (/^(tower|mast)$/.test(m) && known > 30 && known > s.long * 9) return { form: 'spire', h: known, material };
  return null;
}
/** Does it stop you? All but the wheel, which you ride under: of that only the feet, as small boxes [[{ x, z }]] */
export function footing(f, pts) {
  if (f.form !== 'wheel') return [pts]; return wheelOf(f, pts).legs.map(([x, , z]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: x + a * 0.9, z: z + b * 0.9 })));
}
/** m: from this height on such a thing is drawn beyond the streets you skate too */
export const LANDMARK = 30;
/** Is a house of the far view at x, z a piece of this thing? (the map's tiles build the London Eye out of a hundred boxes) */
export function standsIn(b, x, z) { const s = b.shape || (b.shape = shapeOf(b.pts)), a = (x - s.mx) * s.ux + (z - s.mz) * s.uz, c = -(x - s.mx) * s.uz + (z - s.mz) * s.ux, wheel = b.form.form === 'wheel'; return Math.abs(a) < s.long / 2 + 3 && Math.abs(c) < (wheel ? Math.max(s.wide / 2, b.form.h * 0.14) : s.wide / 2) + 1.5; }

// a body of turned steps: [radius, height, color] from the foot to the top, with smooth sides
function turned(T, x, z, steps, n = 24, turn = 0) {
  for (let k = 1; k < steps.length; k++) {
    const [r0, y0] = steps[k - 1], [r1, y1, col] = steps[k], dy = y1 - y0, dr = r1 - r0, l = Math.hypot(dy, dr) || 1, o = T.pos.length / 3;
    for (let i = 0; i <= n; i++) { const a = turn + (i / n) * PI2, c = Math.cos(a), s = Math.sin(a); for (const [r, y] of [[r0, y0], [r1, y1]]) { T.pos.push(x + c * r, y, z + s * r); T.nor.push((c * dy) / l, -dr / l, (s * dy) / l); T.col.push(col[0], col[1], col[2]); } }
    for (let i = 0; i < n; i++) { const a = o + i * 2; T.idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
}
// a bar from a to b, w thick, four sides
export function bar(T, a, b, w, col) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, t = d.map((v) => v / l), u0 = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], n = (v) => { const k = Math.hypot(...v) || 1; return v.map((c) => c / k); }, u = n(cross(t, u0)), v = cross(t, u), h = w / 2;
  for (const [p, q] of [[u, v], [v, u.map((c) => -c)], [u.map((c) => -c), v.map((c) => -c)], [v.map((c) => -c), u]]) { const at = (e, s) => e.map((c, i) => c + p[i] * h + q[i] * h * s); quad(T, [at(a, -1), at(b, -1), at(b, 1), at(a, 1)], p, col); }
}
const cap = (T, x, z, r, y, col, n = 24) => { const o = T.pos.length / 3; T.pos.push(x, y, z); T.nor.push(0, 1, 0); T.col.push(...col); for (let i = 0; i <= n; i++) { const a = (i / n) * PI2; T.pos.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); T.nor.push(0, 1, 0); T.col.push(...col); if (i) T.idx.push(o, o + i + 1, o + i); } };

/** A big wheel: where its hub is, how big it is, the way it faces and where its feet stand */
export function wheelOf(f, pts) {
  const s = shapeOf(pts), R = Math.min(f.h * 0.485, s.long / 2 || f.h * 0.485), hub = f.h - R - 1.5, nx = -s.uz, nz = s.ux, out = R * 0.42, at = [s.mx, s.mz];
  return { R, hub, x: at[0], z: at[1], ux: s.ux, uz: s.uz, nx, nz, cabins: R > 40 ? 32 : R > 20 ? 24 : 16, legs: [-1, 1].flatMap((e) => [-1, 1].map((q) => [at[0] + nx * out * e * 0.55 + s.ux * q * R * 0.3, 0, at[1] + nz * out * e * 0.55 + s.uz * q * R * 0.3])) };
}
function wheel(T, f, pts, y0, ground, lite) {
  const W = wheelOf(f, pts), { R, x, z, ux, uz, nx, nz } = W, hy = y0 + W.hub, n = lite ? 32 : 64, at = (a, r, o = 0) => [x + ux * Math.cos(a) * r + nx * o, hy + Math.sin(a) * r, z + uz * Math.cos(a) * r + nz * o], g = Math.max(0.25, R * 0.008), half = R * 0.03, rim = R * 0.95;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI2, b = ((i + 1) / n) * PI2; for (const o of [-half, half]) bar(T, at(a, rim, o), at(b, rim, o), g, WHITE); bar(T, at(a, rim * 0.955), at(b, rim * 0.955), g, WHITE);
    for (const o of [-half, half]) bar(T, at(a, rim, o), at(a, rim * 0.955), g * 0.6, WHITE); if (!lite) bar(T, at(a, rim, -half), at(b, rim, half), g * 0.5, WHITE);
  }
  const spokes = lite ? 16 : 32; for (let i = 0; i < spokes; i++) { const a = ((i + 0.5) / spokes) * PI2; bar(T, at(a + 0.05, R * 0.03, i % 2 ? half * 2 : -half * 2), at(a, rim * 0.955), g * 0.3, STEEL); }
  bar(T, [x - nx * half * 3, hy, z - nz * half * 3], [x + nx * half * 3, hy, z + nz * half * 3], R * 0.05, WHITE);
  for (const [lx, , lz] of W.legs) { const side = Math.sign((lx - x) * nx + (lz - z) * nz); bar(T, [lx, ground(lx, lz) - 0.3, lz], [x + nx * half * 2.6 * side, hy, z + nz * half * 2.6 * side], R * 0.028, WHITE); }
  // the cabins outside the rim, level: an egg of glass with a white band
  const cl = Math.max(1, R * 0.058), ch = cl * 0.52;
  for (let i = 0; i < W.cabins; i++) {
    const c = at((i / W.cabins) * PI2, rim + ch * 1.3), m = lite ? 6 : 10, k = 4, o = T.pos.length / 3;
    for (let p = 0; p <= k; p++) for (let q = 0; q <= m; q++) { const v = (p / k) * Math.PI, w = (q / m) * PI2, e = [Math.cos(v), Math.sin(v) * Math.cos(w), Math.sin(v) * Math.sin(w)], N = [nx * e[0] + ux * e[2], e[1], nz * e[0] + uz * e[2]]; T.pos.push(c[0] + nx * e[0] * cl + ux * e[2] * ch, c[1] + e[1] * ch, c[2] + nz * e[0] * cl + uz * e[2] * ch); T.nor.push(...N); T.col.push(...(p === 2 ? WHITE : [0.12, 0.17, 0.2])); }
    for (let p = 0; p < k; p++) for (let q = 0; q < m; q++) { const a = o + p * (m + 1) + q, b = a + m + 1; T.idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
}

// A barge, a ship, a houseboat: the hull from its outline, narrower at the water, a deck, a cabin along the middle with windows
const HULLS = [[0.03, 0.05, 0.1], [0.025, 0.025, 0.03], [0.02, 0.07, 0.05], [0.16, 0.03, 0.025]], CABINS = [[0.62, 0.6, 0.54], [0.3, 0.17, 0.09], [0.5, 0.52, 0.52], [0.16, 0.24, 0.26]];
export const AFLOAT = { deck: 1.15, home: 0.55, down: 1.2, sill: 0.95, pane: 0.75, bay: 1.9 };      // m: how high a deck lies over the water, a houseboat's; how deep the hull is drawn; its windows
function boat(T, f, pts, y0, id) {
  const s = shapeOf(pts), home = f.form === 'houseboat', pick = (k) => { const v = Math.sin((Number(id) || 0) % 9973 * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, hull = HULLS[Math.floor(pick(1) * HULLS.length)], skin = CABINS[Math.floor(pick(2) * CABINS.length)], deck = y0 + (home ? AFLOAT.home : Math.min(AFLOAT.deck, f.h * 0.35)), in_ = Math.min(0.5, s.wide * 0.08);
  sweep(T, s.ring, [[-in_, y0 - AFLOAT.down], [-in_ * 0.4, y0 + 0.02]], home ? [0.2, 0.19, 0.18] : [0.16, 0.03, 0.025]); sweep(T, s.ring, [[-in_ * 0.4, y0 + 0.02], [0, deck], [0.06, deck + 0.02], [0.06, deck + 0.14], [-0.08, deck + 0.14], [-0.08, deck]], home ? [0.3, 0.29, 0.27] : hull);
  const slab = { ring: offsetRing(s.ring, -0.05), y: deck, c: home ? [0.36, 0.33, 0.28] : [0.3, 0.22, 0.15] };
  // the cabin: a box inside the outline, as long and wide as fits at its four corners
  const inside = (x, z) => { let c = false; const r = s.ring; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].z > z !== r[j].z > z && x < ((r[j].x - r[i].x) * (z - r[i].z)) / (r[j].z - r[i].z) + r[i].x) c = !c; return c; }, P = (a, b, y) => [s.mx + s.ux * a - s.uz * b, y, s.mz + s.uz * a + s.ux * b];
  let a0 = -s.long * (home ? 0.44 : 0.36), a1 = s.long * (home ? 0.44 : 0.2), b = s.wide * (home ? 0.42 : 0.34); const fits = (x0, x1, w) => { for (const a of [x0, (x0 + x1) / 2, x1]) for (const q of [-w, w]) { const p = P(a, q * 1.06, 0); if (!inside(p[0], p[2])) return false; } return true; };
  let ok = false; for (let k = 0; k < 9 && !(ok = fits(a0, a1, b)); k++) { a0 *= 0.88; a1 *= 0.88; b *= 0.92; } if (!ok || b < 0.5) return slab;
  const room = (x0, x1, w, y, h, col, glass) => {
    const top = y + h, C = [[x0, -w], [x1, -w], [x1, w], [x0, w]];
    for (let i = 0; i < 4; i++) {
      const p = C[i], q = C[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]), ta = (q[0] - p[0]) / l, tb = (q[1] - p[1]) / l, na = tb, nb = -ta, N = [s.ux * na - s.uz * nb, 0, s.uz * na + s.ux * nb], at = (d, yy, o = 0) => P(p[0] + ta * d + na * o, p[1] + tb * d + nb * o, yy);
      quad(T, [at(0, y), at(l, y), at(l, top), at(0, top)], N, col); if (!glass) continue; const n = Math.floor((l - 0.4) / AFLOAT.bay), y1 = Math.min(y + AFLOAT.sill, top - 0.9), y2 = Math.min(y1 + AFLOAT.pane + 0.2, top - 0.25); if (y2 - y1 < 0.3) continue;
      for (let j = 0; j < n; j++) { const m = l * ((j + 0.5) / n), g = Math.min(0.62, AFLOAT.bay * 0.34); quad(T, [at(m - g - 0.07, y1 - 0.07, 0.015), at(m + g + 0.07, y1 - 0.07, 0.015), at(m + g + 0.07, y2 + 0.07, 0.015), at(m - g - 0.07, y2 + 0.07, 0.015)], N, WHITE); quad(T, [at(m - g, y1, 0.03), at(m + g, y1, 0.03), at(m + g, y2, 0.03), at(m - g, y2, 0.03)], N, DARK); }
    }
    const e = 0.18; quad(T, [P(x0 - e, w + e, top), P(x1 + e, w + e, top), P(x1 + e, -w - e, top), P(x0 - e, -w - e, top)], [0, 1, 0], col.map((v) => v * 0.5 + 0.18)); for (const [p, q, N] of [[[x0 - e, -w - e], [x1 + e, -w - e], [s.uz, 0, -s.ux]], [[x0 - e, w + e], [x1 + e, w + e], [-s.uz, 0, s.ux]], [[x0 - e, -w - e], [x0 - e, w + e], [-s.ux, 0, -s.uz]], [[x1 + e, -w - e], [x1 + e, w + e], [s.ux, 0, s.uz]]]) quad(T, [P(...p, top - 0.14), P(...q, top - 0.14), P(...q, top), P(...p, top)], N, WHITE);
  };
  const h = home ? Math.max(2.3, f.h - AFLOAT.home) : 2.25; room(a0, a1, b, deck, h, skin, true);
  if (!home && s.long > 14) { room(a0 + 0.3, a0 + Math.min(4.2, s.long * 0.16), b * 0.72, deck + h, 2.05, WHITE, true); const m = P(a1 + Math.min(2, s.long * 0.06), 0, deck); bar(T, m, [m[0], deck + Math.min(11, s.long * 0.3), m[2]], 0.16, [0.3, 0.2, 0.1]); }
  return slab;
}

/** Into the trim T. y0: the ground (or the water) at its foot; ground(x, z); lite: fewer corners. Returns { slabs: [{ ring, y, c }] }, flat tops to lay */
export function drawStructure(T, b, { y0 = 0, ground = () => y0, lite = false } = {}) {
  const f = b.form, H = f.h, top = y0 + H, s = shapeOf(b.pts), low = y0 - 0.6, n = lite ? 12 : 28, r = Math.sqrt(s.area / Math.PI), brick = /brick/.test(f.material || '');
  if (f.form === 'arena') return drawArena(T, b, s, { y0, lite });
  if (f.form === 'wheel') { wheel(T, f, b.pts, y0, ground, lite); return { slabs: [] }; }
  if (f.form === 'boat' || f.form === 'houseboat') return { slabs: [boat(T, f, b.pts, y0, b.id)] };
  const prism = (col, topCol = col) => { sweep(T, s.ring, [[0, low], [0, top]], col); return { slabs: [{ ring: s.ring, y: top, c: topCol }] }; };
  if (f.form === 'chimney') {
    // narrower to the top; a high one has the red and white bands that airplanes see
    const tall = H > 60, col = brick || (!f.material && H < 45) ? BRICK : PALE, r1 = r * (tall ? 0.55 : 0.72), at = (k) => r + (r1 - r) * k, S = [[r * 1.06, low], [r * 1.06, y0 + 1, col]]; S.push([at(0), y0 + 1.1, col]);
    if (tall) { S.push([at(0.66), y0 + H * 0.66, col]); for (let i = 0; i < 6; i++) { const k = 0.66 + ((i + 1) / 6) * 0.34; S.push([at(k), y0 + H * k, i % 2 ? WHITE : RED]); } } else S.push([at(0.93), y0 + H * 0.93, col], [at(0.93) * 1.12, y0 + H * 0.945, col], [at(0.93) * 1.12, top, col]);
    const rt = S[S.length - 1][0]; S.push([rt * 0.74, top, col.map((v) => v * 0.7)], [rt * 0.7, top - Math.min(2, H * 0.1), [0.02, 0.02, 0.02]]); turned(T, s.x, s.z, S, n); cap(T, s.x, s.z, rt * 0.7, top - Math.min(2, H * 0.1), [0.015, 0.015, 0.015], n); return { slabs: [] };
  }
  if (f.form === 'stack') return prism(PALE, [0.05, 0.05, 0.05]);
  if (f.form === 'obelisk') {
    const c = s.wide * 0.33, tip = y0 + H - c * 1.9, base = y0 + Math.min(2.4, H * 0.12), q = Math.atan2(s.uz, s.ux) + Math.PI / 4, k = Math.SQRT2; for (const S of [[[s.wide * 0.5, low], [s.wide * 0.5, base, GRANITE], [c, base, GRANITE], [c * 0.68, tip, GRANITE], [0.01, top, GRANITE]]]) for (let i = 1; i < S.length; i++) for (let e = 0; e < 4; e++) { const a = q + (e / 4) * PI2, d = a + PI2 / 4, [r0, h0] = S[i - 1], [r1, h1, col] = S[i], P = (g, rr, y) => [s.x + Math.cos(g) * rr * k, y, s.z + Math.sin(g) * rr * k], m = a + PI2 / 8, dy = h1 - h0, dr = r1 - r0, l = Math.hypot(dy, dr) || 1; quad(T, [P(a, r0, h0), P(d, r0, h0), P(d, r1, h1), P(a, r1, h1)], [(Math.cos(m) * dy) / l, -dr / l, (Math.sin(m) * dy) / l], col); }
    return { slabs: [] };
  }
  if (f.form === 'spire') { turned(T, s.x, s.z, [[r, low], [r * 0.9, y0 + 4, PALE], [r * 0.34, y0 + H * 0.55, WHITE], [r * 0.16, y0 + H * 0.86, WHITE], [0.06, top, STEEL]], n); return { slabs: [] }; }
  if (f.form === 'lighthouse') {
    const r1 = r * 0.72, lamp = Math.min(3.2, H * 0.16), deck = top - lamp, S = [[r, low]]; for (let i = 0; i < 5; i++) { const k = (i + 1) / 5; S.push([r + (r1 - r) * k, y0 + (deck - y0) * k, i % 2 ? RED : WHITE]); }
    S.push([r1 * 1.35, deck, DARK], [r1 * 1.35, deck + 0.18, DARK], [r1 * 0.72, deck + 0.18, DARK]); turned(T, s.x, s.z, S, n); turned(T, s.x, s.z, [[r1 * 0.72, deck + 0.18], [r1 * 0.72, deck + lamp * 0.62, [0.5, 0.62, 0.66]], [r1 * 0.86, deck + lamp * 0.64, RED], [0.05, top, RED]], n);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI2, d = ((i + 1) / 12) * PI2, P = (g, y) => [s.x + Math.cos(g) * r1 * 1.3, y, s.z + Math.sin(g) * r1 * 1.3]; bar(T, P(a, deck + 0.18), P(a, deck + 1.15), 0.05, DARK); bar(T, P(a, deck + 1.15), P(d, deck + 1.15), 0.06, DARK); } return { slabs: [] };
  }
  // tanks, silos, gasholders: round ones are turned, the others stand as their outline
  if (s.round < ROUND) return prism(brick ? BRICK : STEEL);
  const col = brick || (f.form === 'gasholder' && !f.material) ? BRICK : f.form === 'silo' ? PALE : f.form === 'watertower' ? WHITE : STEEL.map((v) => v * 1.35);
  if (f.form === 'watertower') { const bowl = H * 0.34, neck = top - bowl; turned(T, s.x, s.z, [[r * 0.42, low], [r * 0.3, y0 + H * 0.2, col], [r * 0.3, neck - 1, col], [r, neck + bowl * 0.35, col], [r, top - bowl * 0.22, col], [r * 0.5, top - bowl * 0.04, col], [0.05, top, col]], n); return { slabs: [] }; }
  const rise = f.form === 'gasholder' ? r * 0.28 : r * 0.14, wall = top - rise, lid = f.form === 'gasholder' ? [0.1, 0.13, 0.12] : col.map((v) => v * 0.9), S = [[r, low], [r, wall, col], [r * 1.02, wall, lid], [r * 1.02, wall + 0.15, lid]]; for (let k = 1; k <= 4; k++) { const a = (k / 4) * (Math.PI / 2); S.push([Math.max(0.05, r * Math.cos(a)), wall + 0.15 + (rise - 0.15) * Math.sin(a), lid]); } turned(T, s.x, s.z, S, Math.max(n, lite ? 16 : 40));
  // the brick piers and the tall windows of a gasholder's house; the hoops of a tank, and its ladder
  if (f.form === 'gasholder') { const m = Math.max(12, Math.round((PI2 * r) / 6.5)); for (let i = 0; i < m; i++) { const a = (i / m) * PI2, c = Math.cos(a), e = Math.sin(a); bar(T, [s.x + c * r, low, s.z + e * r], [s.x + c * r, wall, s.z + e * r], 0.9, col.map((v) => v * 0.85)); const g = a + Math.PI / m, gx = Math.cos(g), gz = Math.sin(g), rr = r * Math.cos(Math.PI / 40) + 0.16; for (const k of [0.16, 0.56]) { const P = (o, y) => [s.x + gx * rr - gz * o, y, s.z + gz * rr + gx * o], y1 = y0 + (wall - y0) * k, y2 = y0 + (wall - y0) * (k + 0.28); quad(T, [P(-0.8, y1), P(0.8, y1), P(0.8, y2), P(-0.8, y2)], [gx, 0, gz], DARK); } } sweepHoops(T, s, r, [wall - 0.6, y0 + (wall - y0) * 0.5], col); }
  else { const hoops = []; for (let y = y0 + 1.5; y < wall - 0.4; y += 1.9) hoops.push(y); sweepHoops(T, s, r, lite ? [] : hoops, col); const a = Math.atan2(s.uz, s.ux), c = Math.cos(a), e = Math.sin(a), P = (o, y, d = 0.2) => [s.x + c * (r + d) - e * o, y, s.z + e * (r + d) + c * o]; if (!lite) { for (const o of [-0.22, 0.22]) bar(T, P(o, y0), P(o, wall + 0.6), 0.05, STEEL); for (let y = y0 + 0.3; y < wall + 0.5; y += 0.35) bar(T, P(-0.22, y), P(0.22, y), 0.035, STEEL); } }
  return { slabs: [] };
}
function sweepHoops(T, s, r, ys, col) { for (const y of ys) turned(T, s.x, s.z, [[r, y], [r + 0.07, y + 0.03, col.map((v) => v * 0.8)], [r + 0.07, y + 0.12, col.map((v) => v * 0.8)], [r, y + 0.15, col.map((v) => v * 1.1)]], 40); }
