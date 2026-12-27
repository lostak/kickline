// Streets that aren't asphalt, by what the map says they are made of: setts of granite (Prague, Lisbon, Oslo), the red
// bricks of Holland and gray concrete blocks laid in a herringbone, slabs of concrete with their joints (Denver, New York).
// Painted in the roadway's shader (render.js asphaltMaterial), which a place without any such street does not pay for.
// Where two streets cross and one is of stone, the bigger one runs on and the smaller one ends at its edge.
export const LAID_AS = { asphalt: 0, slabs: 1, setts: 2, bricks: 3, blocks: 4 };
/** What a street is laid with; pave: localpave.js paveOf (Holland paves with bricks, the others with blocks of concrete) */
export function laidAs(tags, pave = null) {
  const s = String((tags && tags.surface) || '');
  if (/^concrete(:|$)/.test(s)) return LAID_AS.slabs;
  if (/^(sett|unhewn_cobblestone|cobblestone)(:|$)/.test(s)) return LAID_AS.setts;
  if (/^bricks?$/.test(s)) return LAID_AS.bricks;
  return /^paving_stones(:|$)/.test(s) ? (pave === 'tegels' ? LAID_AS.bricks : LAID_AS.blocks) : LAID_AS.asphalt;
}
// no lines are painted on stone, only on asphalt and concrete
export const painted = (kind) => kind <= LAID_AS.slabs;

// Which of two streets goes on where they cross
const CLASS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service'];
const rank = (r) => { const h = String((r.tags && r.tags.highway) || '').replace(/_link$/, ''), k = CLASS.indexOf(h); return k < 0 ? CLASS.length : k; };
// m: how finely the edge is looked for, along and across; how far the smaller street reaches in under the bigger one's; how much less than its
// length a street counts for where it ends, unless another goes on from there within `straight` (sine): at a bend the two leave a wedge open
export const YIELD = { step: 0.25, across: 0.1, seam: 0.12, end: 0.06, straight: 0.004, lower: 0.008 };
// The streets in the order in which one goes on over the other (place[i]: 0 is the biggest), and whether, where street j ends (p, coming from q), another
// bigger than i goes straight on
function rankOf(roads) {
  const order = roads.map((r, i) => i).sort((a, b) => rank(roads[a]) - rank(roads[b]) || roads[b].hw - roads[a].hw || a - b), place = []; order.forEach((i, k) => { place[i] = k; });
  // the ends of the streets, and which way each leaves its end
  const ends = new Map(), key = (p) => `${Math.round(p.x * 10)},${Math.round(p.z * 10)}`, way = (p, q) => { const l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return [(q.x - p.x) / l, (q.z - p.z) / l]; };
  roads.forEach((r, i) => { if (r.pts.length < 2) return; for (const [p, q] of [[r.pts[0], r.pts[1]], [r.pts.at(-1), r.pts.at(-2)]]) { const k = key(p); if (!ends.has(k)) ends.set(k, []); ends.get(k).push({ i, d: way(p, q) }); } });
  const goesOn = (j, p, q, i) => { const d = way(p, q); return (ends.get(key(p)) || []).some((e) => e.i !== j && e.i !== i && place[e.i] < place[i] && roads[e.i].hw > roads[j].hw - 0.05 && e.d[0] * d[0] + e.d[1] * d[1] < 0 && Math.abs(e.d[0] * d[1] - e.d[1] * d[0]) < YIELD.straight); };
  return { place, goesOn, way };
}
/**
 * For every street the stretches [from, to] (m along it) where it is not drawn, because a bigger one covers all of its width; null: none.
 * kinds: laidAs of each. Two streets of asphalt just lie over each other, as ever: nobody sees which is on top.
 */
export function yields(roads, kinds) {
  if (!kinds.some(Boolean)) return roads.map(() => null);
  const box = roads.map((r) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of r.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } return [x0 - r.hw, x1 + r.hw, z0 - r.hw, z1 + r.hw]; });
  const { place, goesOn, way } = rankOf(roads);
  return roads.map((r, i) => {
    const B = box[i], over = []; let stone = !!kinds[i];
    roads.forEach((q, j) => { if (place[j] >= place[i]) return; const D = box[j]; if (D[0] > B[1] || D[1] < B[0] || D[2] > B[3] || D[3] < B[2]) return; over.push(j); if (kinds[j]) stone = true; });
    if (!stone || !over.length) return null;
    const out = []; let s0 = 0;
    for (let k = 1; k < r.pts.length; k++) {
      const a = r.pts[k - 1], b = r.pts[k], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1e-6) continue; const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
      const near = [];
      for (const j of over) { const q = roads[j]; for (let m = 1; m < q.pts.length; m++) {
        const c = q.pts[m - 1], d = q.pts[m], pad = q.hw + r.hw; if (Math.max(c.x, d.x) + pad < Math.min(a.x, b.x) || Math.min(c.x, d.x) - pad > Math.max(a.x, b.x) || Math.max(c.z, d.z) + pad < Math.min(a.z, b.z) || Math.min(c.z, d.z) - pad > Math.max(a.z, b.z)) continue;
        const L = Math.hypot(d.x - c.x, d.z - c.z); if (L > 1e-6) near.push({ x: c.x, z: c.z, dx: (d.x - c.x) / L, dz: (d.z - c.z) / L, L, w: q.hw - YIELD.seam, stone: kinds[j] || kinds[i], turn: m > 1 ? way(q.pts[m - 2], c) : null, u0: m > 1 || goesOn(j, c, d, i) ? -0.01 : YIELD.end, u1: L + (m < q.pts.length - 1 || goesOn(j, d, c, i) ? 0.01 : -YIELD.end) });
      } }
      if (near.some((e) => e.stone)) {
        let hit = false; const under = (x, z) => near.some((e) => { const u = (x - e.x) * e.dx + (z - e.z) * e.dz, v = Math.abs((x - e.x) * e.dz - (z - e.z) * e.dx); const y = (v < e.w && u > e.u0 && u < e.u1) || (e.turn && u <= 0 && Math.hypot(u, v) < e.w && (x - e.x) * e.turn[0] + (z - e.z) * e.turn[1] >= 0);       // (or on the outside of its own bend)
          if (y && e.stone) hit = true; return y; });
        const n = Math.max(1, Math.round(l / YIELD.step)), W = r.hw, m = Math.ceil(2 * W / YIELD.across), row = (at) => { const x = a.x + dx * at, z = a.z + dz * at; for (const o of [-W, W, 0]) if (!under(x - dz * o, z + dx * o)) return false; for (let o = 1; o < m; o++) { const v = W * (2 * o / m - 1); if (!under(x - dz * v, z + dx * v)) return false; } return true; }; let before = null;
        for (let t = 0; t < n; t++) {
          hit = false; if (before === null) before = row(t * l / n); const now = before && row((t + 0.5) * l / n), next = row((t + 1) * l / n), whole = before && now && next && hit; before = next; if (!whole) continue;
          const from = s0 + t * l / n, to = from + l / n, last = out[out.length - 1]; if (last && from - last[1] < 1e-6) last[1] = to; else out.push([from, to]);
        }
      }
      s0 += l;
    }
    return out.length ? out : null;
  });
}
// The street's line with points where it stops and goes on: pts, and for each piece whether it is left out
export function cutLine(line, spans) {
  if (!spans) return { pts: line, skip: null };
  const pts = [line[0]], skip = []; let s = 0; const ends = spans.flat();
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.z - a.z), stops = [...ends.filter((e) => e > s + 0.01 && e < s + l - 0.01).map((e) => e - s), l]; let at = 0;
    for (const e of stops) { const mid = s + (at + e) / 2; pts.push(e === l ? b : { x: a.x + (b.x - a.x) * e / l, z: a.z + (b.z - a.z) * e / l }); skip.push(spans.some((q) => mid > q[0] && mid < q[1])); at = e; }
    s += l;
  }
  return { pts, skip };
}

// How far each point of a street's line has its edges to the side, for a street 1 m wide each way: mitred at a bend, held back where it is sharp
export const sideways = (line) => line.map((p, i) => {
  const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; let k = 1;
  if (i > 0 && i < line.length - 1) { const x = p.x - a.x, z = p.z - a.z, m = Math.hypot(x, z) || 1; k = Math.min(1.6, 1 / Math.max(0.3, Math.abs((-z / m) * nx + (x / m) * nz))); }
  return [nx * k, nz * k];
});
/**
 * What of the bigger streets lies over each one where the two are not laid with the same: { q: four corners, x0, x1, z0, z1 }[], or null. lines:
 * { pts, skip } (cutLine) as they are drawn. A little less than the street itself, so the smaller one reaches in under its edge.
 */
export function coversOf(roads, kinds, lines) {
  if (!kinds.some(Boolean)) return roads.map(() => null);
  const { place, goesOn } = rankOf(roads), box = (P) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } return { x0, x1, z0, z1 }; };
  const all = lines.map(({ pts }, j) => { const b = box(pts), w = roads[j].hw * 1.6; return { x0: b.x0 - w, x1: b.x1 + w, z0: b.z0 - w, z1: b.z1 + w }; }), side = new Map(), meet = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
  return roads.map((r, i) => {
    const out = [];
    for (let j = 0; j < roads.length; j++) {
      if (place[j] >= place[i] || kinds[j] === kinds[i] || !meet(all[i], all[j])) continue;
      const { pts, skip } = lines[j], n = pts.length, w = roads[j].hw - YIELD.seam; if (n < 2) continue; if (!side.has(j)) side.set(j, sideways(pts)); const N = side.get(j);
      const back = (p, q, on) => { if (on) return p; const l = Math.hypot(q.x - p.x, q.z - p.z) || 1, t = Math.min(0.5, YIELD.end / l); return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }; };
      for (let k = 1; k < n; k++) {
        if (skip && skip[k - 1]) continue; const a = back(pts[k - 1], pts[k], k > 1 || goesOn(j, pts[0], pts[1], i)), b = back(pts[k], pts[k - 1], k < n - 1 || goesOn(j, pts[n - 1], pts[n - 2], i)), [ax, az] = N[k - 1], [bx, bz] = N[k];
        const q = [{ x: a.x - ax * w, z: a.z - az * w }, { x: a.x + ax * w, z: a.z + az * w }, { x: b.x + bx * w, z: b.z + bz * w }, { x: b.x - bx * w, z: b.z - bz * w }], e = { q, ...box(q) }; if (meet(e, all[i])) out.push(e);
      }
    }
    return out.length ? out : null;
  });
}
/** A flat piece (corners [x, z, ...whatever goes with them]) without what lies in the convex shape q: the pieces that are left, each convex */
export function without(piece, q) {
  let sum = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; sum += a.x * b.z - b.x * a.z; } const turn = Math.sign(sum), out = []; let left = piece; if (!turn) return [piece];
  for (let i = 0; i < q.length && left.length > 2; i++) {
    const a = q[i], b = q[(i + 1) % q.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1e-6) continue; const D = left.map((p) => turn * ((b.x - a.x) * (p[1] - a.z) - (b.z - a.z) * (p[0] - a.x)) / l), into = [], off = [];
    left.forEach((p, k) => { const m = (k + 1) % left.length, c = left[m], d = D[k], e = D[m]; if (d >= 0) into.push(p); if (d <= 0) off.push(p); if ((d > 0 && e < 0) || (d < 0 && e > 0)) { const t = d / (d - e), x = p.map((v, n) => v + (c[n] - v) * t); into.push(x); off.push(x); } });
    if (off.length > 2 && D.some((d) => d < -1e-6)) out.push(off); left = D.some((d) => d > 1e-6) ? into : [];
  }
  return left.length > 2 ? out : [piece];
}

// Stones, m: across the street, along it. Setts lie in rows across; a brick is laid at 45 degrees to the street
export const STONE = { sett: [0.17, 0.115], brick: 0.1, slab: [3.4, 4.6] };
// the granite by region: most of the stones, and some of another kind among them
const GRANITE = { calcada: ['0.150, 0.152, 0.158', '0.225, 0.220, 0.210'], copen: ['0.235, 0.232, 0.228', '0.300, 0.215, 0.180'], prague: ['0.200, 0.203, 0.212', '0.270, 0.235, 0.205'], berlin: ['0.180, 0.182, 0.190', '0.260, 0.240, 0.210'], '': ['0.225, 0.224, 0.222', '0.285, 0.250, 0.215'] };
const f = (v) => v.toFixed(4);
/** The shader text, after CURB_GLSL and the noise. kRoadway(kind, q: m across and along the street, p: where on the ground) */
export const roadGLSL = (pave = null) => { const G = GRANITE[pave] || GRANITE['']; return `
vec3 kRoadway(float kind, vec2 q, vec2 p) {
  float px = kWide(p), wear = 0.86 + 0.26 * (kN(p * 0.6) * 0.6 + kN(p * 0.13) * 0.4), track = smoothstep(0.7, 0.0, abs(abs(q.x) - 1.6));
  if (kind < 1.5) {
    // poured slabs, no two alike, a dark line of tar in each joint; oil down the middle of the lane
    vec2 s = vec2(${f(STONE.slab[0])}, ${f(STONE.slab[1])}), i = floor(q / s + vec2(0.5, 0.0)); float n = kH(i + 21.0);
    vec3 c = kPoured(vec3(0.40, 0.392, 0.372), p) * (0.90 + 0.16 * n) * (0.94 + 0.08 * wear) * (1.0 - 0.07 * track);
    float j = max(kLine(kEvery(q.x + s.x * 0.5, s.x), 0.022, kCurbPx(q.x)), kLine(kEvery(q.y, s.y), 0.022, kCurbPx(q.y)));
    return c * (1.0 - 0.62 * j);
  }
  if (kind < 2.5) {
    vec2 s = vec2(${f(STONE.sett[0])}, ${f(STONE.sett[1])}); float see = 1.0 - smoothstep(0.3, 0.85, px / s.y); vec3 all = mix(vec3(${G[0]}), vec3(${G[1]}), 0.26) * (0.79 + 0.20 * kN(p * 1.3)) * wear * (1.0 + 0.10 * track); if (see <= 0.0) return all;      // (far off, no stone is wider than a pixel)
    vec2 g = q / s; float r = floor(g.y); g.x += 0.5 * mod(r, 2.0) + 0.22 * kH(vec2(r, 4.0)); vec2 i = vec2(floor(g.x), r), e = fract(g) - 0.5; float n = kH(i + 5.0), m = kH(i + 9.0);
    // a worn top, lighter where it stands highest, round toward the sand between
    vec2 d = (0.5 - abs(e)) * s; float edge = min(d.x, d.y), top = smoothstep(0.004, 0.042, edge) * (1.0 - 0.10 * dot(e, e) * 4.0), joint = (1.0 - smoothstep(0.003 - px * 0.5, 0.010 + px * 0.5, edge)) * 0.8;
    vec3 a = mix(vec3(${G[0]}), vec3(${G[1]}), step(0.74, m)) * (0.78 + 0.46 * n) * (0.72 + 0.34 * top), sand = vec3(0.085, 0.078, 0.066);
    return mix(all, mix(a, sand, joint) * wear * (1.0 + 0.10 * track), see);
  }
  // a herringbone of blocks, two to one, laid askew to the street
  float b = ${f(STONE.brick)}, see = 1.0 - smoothstep(0.3, 0.85, px / b); vec3 mean = kind < 3.5 ? vec3(0.97, 1.06, 1.10) : vec3(0.94, 0.95, 0.96), all = (kind < 3.5 ? vec3(0.205, 0.121, 0.098) : vec3(0.335, 0.328, 0.312)) * wear * (1.0 - 0.06 * track); if (see <= 0.0) return all * mean * 0.96;      // (far off: the mean of all bricks)
  vec2 g = vec2(q.x + q.y, q.y - q.x) * 0.70711 / b, i = floor(g), e = fract(g); float m = mod(i.x - i.y, 4.0), edge;
  if (m < 0.5) edge = min(e.x, min(e.y, 1.0 - e.y)); else if (m < 1.5) { edge = min(1.0 - e.x, min(e.y, 1.0 - e.y)); i.x -= 1.0; }
  else if (m < 2.5) { edge = min(1.0 - e.y, min(e.x, 1.0 - e.x)); i.y -= 1.0; } else edge = min(e.y, min(e.x, 1.0 - e.x));
  float n = kH(i + 5.0), k = kH(i + 13.0), joint = clamp((0.003 - edge * b) / px + 0.5, 0.0, 1.0) * min(1.0, 0.006 / px);
  vec3 a = kind < 3.5 ? (k < 0.35 ? vec3(0.71, 0.81, 0.94) : k > 0.7 ? vec3(1.24, 1.42, 1.39) : vec3(1.0)) : k > 0.6 ? vec3(0.85, 0.87, 0.90) : vec3(1.0);
  return all * mix(mean, a * (0.86 + 0.28 * n), see) * (1.0 - 0.55 * joint);
}
`; };
