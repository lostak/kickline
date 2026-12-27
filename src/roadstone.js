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
export const YIELD = { step: 0.25, seam: 0.12 };      // m: how finely the edge is looked for, and how far the smaller street reaches in under the bigger one's
/**
 * For every street the stretches [from, to] (m along it) where it is not drawn, because a bigger one covers all of its width; null: none.
 * kinds: laidAs of each. Two streets of asphalt just lie over each other, as ever: nobody sees which is on top.
 */
export function yields(roads, kinds) {
  if (!kinds.some(Boolean)) return roads.map(() => null);
  const box = roads.map((r) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of r.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } return [x0 - r.hw, x1 + r.hw, z0 - r.hw, z1 + r.hw]; });
  const order = roads.map((r, i) => i).sort((a, b) => rank(roads[a]) - rank(roads[b]) || roads[b].hw - roads[a].hw || a - b), place = []; order.forEach((i, k) => { place[i] = k; });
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
        const L = Math.hypot(d.x - c.x, d.z - c.z); if (L > 1e-6) near.push({ x: c.x, z: c.z, dx: (d.x - c.x) / L, dz: (d.z - c.z) / L, L, w: q.hw - YIELD.seam, stone: kinds[j] || kinds[i], from: m > 1, to: m < q.pts.length - 1 });
      } }
      if (near.length) {
        let hit = false; const under = (x, z) => near.some((e) => { const u = (x - e.x) * e.dx + (z - e.z) * e.dz, v = Math.abs((x - e.x) * e.dz - (z - e.z) * e.dx); const y = (v < e.w && u > -0.05 && u < e.L + 0.05) || (e.from && u <= 0 && Math.hypot(u, v) < e.w) || (e.to && u >= e.L && Math.hypot(u - e.L, v) < e.w); if (y && e.stone) hit = true; return y; });
        const n = Math.max(1, Math.round(l / YIELD.step)), W = r.hw;
        for (let t = 0; t < n; t++) {
          const at = (t + 0.5) * l / n, x = a.x + dx * at, z = a.z + dz * at; hit = false;
          if (![0, 1, -1, 0.5, -0.5].every((o) => under(x - dz * W * o, z + dx * W * o)) || !hit) continue;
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

// Stones, m: across the street, along it. Setts lie in rows across; a brick is laid at 45 degrees to the street
export const STONE = { sett: [0.17, 0.115], brick: 0.1, slab: [3.4, 4.6] };
// the granite by region: most of the stones, and some of another kind among them
const GRANITE = { calcada: ['0.150, 0.152, 0.158', '0.225, 0.220, 0.210'], copen: ['0.235, 0.232, 0.228', '0.300, 0.215, 0.180'], prague: ['0.200, 0.203, 0.212', '0.270, 0.235, 0.205'], berlin: ['0.180, 0.182, 0.190', '0.260, 0.240, 0.210'], '': ['0.225, 0.224, 0.222', '0.285, 0.250, 0.215'] };
const f = (v) => v.toFixed(4);
/** The shader text, after CURB_GLSL and the noise. kRoadway(asphalt, kind, q: m across and along the street, p: where on the ground) */
export const roadGLSL = (pave = null) => { const G = GRANITE[pave] || GRANITE['']; return `
vec3 kRoadway(vec3 c, float kind, vec2 q, vec2 p) {
  if (kind < 0.5) return c;
  float px = kWide(p), wear = 0.86 + 0.26 * (kN(p * 0.6) * 0.6 + kN(p * 0.13) * 0.4), track = smoothstep(0.7, 0.0, abs(abs(q.x) - 1.6));
  if (kind < 1.5) {
    // poured slabs, no two alike, a dark line of tar in each joint; oil down the middle of the lane
    vec2 s = vec2(${f(STONE.slab[0])}, ${f(STONE.slab[1])}), i = floor(q / s + vec2(0.5, 0.0)); float n = kH(i + 21.0);
    c = kPoured(vec3(0.40, 0.392, 0.372), p) * (0.90 + 0.16 * n) * (0.94 + 0.08 * wear) * (1.0 - 0.07 * track);
    float j = max(kLine(kEvery(q.x + s.x * 0.5, s.x), 0.022, kCurbPx(q.x)), kLine(kEvery(q.y, s.y), 0.022, kCurbPx(q.y)));
    return c * (1.0 - 0.62 * j);
  }
  if (kind < 2.5) {
    vec2 s = vec2(${f(STONE.sett[0])}, ${f(STONE.sett[1])}), g = q / s; float r = floor(g.y); g.x += 0.5 * mod(r, 2.0) + 0.22 * kH(vec2(r, 4.0)); vec2 i = vec2(floor(g.x), r), e = fract(g) - 0.5; float n = kH(i + 5.0), m = kH(i + 9.0), see = 1.0 - smoothstep(0.3, 0.85, px / s.y);
    // a worn top, lighter where it stands highest, round toward the sand between
    vec2 d = (0.5 - abs(e)) * s; float edge = min(d.x, d.y), top = smoothstep(0.004, 0.042, edge) * (1.0 - 0.10 * dot(e, e) * 4.0), joint = (1.0 - smoothstep(0.003 - px * 0.5, 0.010 + px * 0.5, edge)) * 0.8;
    vec3 a = mix(vec3(${G[0]}), vec3(${G[1]}), step(0.74, m)) * (0.78 + 0.46 * n) * (0.72 + 0.34 * top), sand = vec3(0.085, 0.078, 0.066);
    return mix(mix(vec3(${G[0]}), vec3(${G[1]}), 0.26) * (0.70 + 0.20 * kN(p * 1.3)), mix(a, sand, joint), see) * wear * (1.0 + 0.10 * track);
  }
  // a herringbone of blocks, two to one, laid askew to the street
  float b = ${f(STONE.brick)}; vec2 g = vec2(q.x + q.y, q.y - q.x) * 0.70711 / b, i = floor(g), e = fract(g); float m = mod(i.x - i.y, 4.0), edge;
  if (m < 0.5) edge = min(e.x, min(e.y, 1.0 - e.y)); else if (m < 1.5) { edge = min(1.0 - e.x, min(e.y, 1.0 - e.y)); i.x -= 1.0; }
  else if (m < 2.5) { edge = min(1.0 - e.y, min(e.x, 1.0 - e.x)); i.y -= 1.0; } else edge = min(e.y, min(e.x, 1.0 - e.x));
  float n = kH(i + 5.0), k = kH(i + 13.0), see = 1.0 - smoothstep(0.3, 0.85, px / b), joint = clamp((0.003 - edge * b) / px + 0.5, 0.0, 1.0) * min(1.0, 0.006 / px);
  vec3 a = kind < 3.5 ? mix(vec3(0.205, 0.121, 0.098), k < 0.35 ? vec3(0.145, 0.098, 0.092) : vec3(0.255, 0.172, 0.136), k < 0.35 || k > 0.7 ? see : 0.0) : mix(vec3(0.335, 0.328, 0.312), vec3(0.285, 0.284, 0.282), step(0.6, k) * see);
  return a * mix(1.0, 0.86 + 0.28 * n, see) * (1.0 - 0.55 * joint) * wear * (1.0 - 0.06 * track);
}
`; };
