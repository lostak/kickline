// Water in real places: sea, rivers, docks, lakes and pools from the same vector tiles as the skyline
// (surround.js; OpenMapTiles 'water' layer = OpenStreetMap). It used to be a still photo of water draped on
// bumpy ground, which you could skate across.
//
// No extra geometry or draw calls: the map's water is turned once into a small top-down picture of how
// far each spot is from the shore (the water field), and the ground's own shader draws moving, sky
// reflecting water wherever that says so, tinted by the real colour of the water in the photo. The
// ground under it is levelled, and the same field tells the game when somebody rides in.
import * as THREE from '../vendor/three.module.min.js';
import { lonToPx, latToPx, pxToLon, pxToLat, pointInPoly } from './geo.js';
import { skyUniforms } from './skyfog.js';
import { MIRROR_GLSL } from './mirror.js';
import { TRACE, TRACE_GLSL, heightAt } from './watertrace.js';
import { Waves } from './waves.js';
import { STIR_PARS, stirUniforms } from './stir.js';

export const SHORE = 16;            // m each side of the shoreline that the field resolves
export const LAP = 4;               // m of bank that slopes down to the water
// how open the water is: 0 a pool, 1 the sea (wave size, surf, colour)
export const KINDS = { swimming_pool: 0, pond: 0.2, lake: 0.35, dock: 0.45, canal: 0.45, river: 0.6, ocean: 1 };

export const HARBOUR_PIERS = 12;
const samePt = (a, b) => a[0] === b[0] && a[1] === b[1];

// Vector tiles -> water polygons in the level's frame, plus the piers standing in it. Seasonal water (dry
// river beds, 'intermittent') and anything underground is left as the photo shows it. Each polygon keeps
// its rings (even-odd: islands stay land) and, per edge, whether it is a real shore or just the tile's cut.
export function waterFromTiles(tiles, frame) {
  const polys = [], piers = [], pierLines = [];
  for (const t of tiles || []) {
    const loc = (E) => ([x, y]) => frame.toLocal(pxToLat((t.y + y / E) * 256, t.z), pxToLon((t.x + x / E) * 256, t.z));
    const W = t.layers && t.layers.water;
    if (W) for (const f of W.features) {
      if (f.type !== 3 || f.props.intermittent || f.props.brunnel === 'tunnel') continue;
      const E = W.extent, to = loc(E), rings = [];
      for (const r0 of f.rings) {
        const r = r0.length > 1 && samePt(r0[0], r0[r0.length - 1]) ? r0.slice(0, -1) : r0;
        if (r.length < 3) continue;
        const cut = r.map((a, i) => { const b = r[(i + 1) % r.length]; return (a[0] <= 0 && b[0] <= 0) || (a[0] >= E && b[0] >= E) || (a[1] <= 0 && b[1] <= 0) || (a[1] >= E && b[1] >= E); });
        rings.push({ pts: r.map(to), cut });
      }
      if (rings.length) polys.push({ rings, kind: KINDS[f.props.class] ?? 0.35 });
    }
    const T = t.layers && t.layers.transportation;
    if (T) for (const f of T.features) {
      if (f.props.class !== 'pier') continue;
      const to = loc(T.extent);
      for (const r of f.rings) { if (f.type === 3 && r.length > 3) piers.push(r.map(to)); else if (f.type === 2 && r.length > 1) pierLines.push(r.map(to)); }
    }
  }
  // a harbour (piers all round) is sheltered: the tide's there, the surf isn't
  if (piers.length + pierLines.length > HARBOUR_PIERS) for (const p of polys) p.kind = Math.min(p.kind, KINDS.river);
  return { polys, piers, pierLines };
}

// The water field over [-half, half]²: depth(x, z) = metres from the shore (+ in the water, - on land,
// capped at SHORE), level(x, z) = height of the water there. dry: { polys, segs: [{ a, b, pad }] } always
// stays land (the park, buildings, streets). base: the terrain; roam: how far out it is real. Null if
// there is no water around.
export function waterField({ polys, piers = [], pierLines = [] }, { half, N = 512, base = () => 0, roam = half, dry = {} }) {
  if (!polys.length) return null;
  const cell = (2 * half) / N, X = (i) => (i + 0.5) * cell - half, I = (x) => (x + half) / cell - 0.5;
  const inW = new Uint8Array(N * N), dist = new Float32Array(N * N).fill(SHORE), kind = new Float32Array(N * N), sd = new Float32Array(N * N);
  // which cells are water, polygon by polygon (even-odd)
  for (const p of polys) {
    const rows = new Map();
    for (const { pts } of p.rings) for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]; if (a.z === b.z) continue;
      const lo = Math.min(a.z, b.z), hi = Math.max(a.z, b.z);
      for (let j = Math.max(0, Math.ceil(I(lo))), e = Math.min(N - 1, Math.ceil(I(hi)) - 1); j <= e; j++) {
        const x = a.x + ((X(j) - a.z) / (b.z - a.z)) * (b.x - a.x);
        if (rows.has(j)) rows.get(j).push(x); else rows.set(j, [x]);
      }
    }
    for (const [j, xs] of rows) {
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil(I(xs[k]))), e = Math.min(N - 1, Math.floor(I(xs[k + 1]))); i <= e; i++) { inW[j * N + i] = 1; kind[j * N + i] = Math.max(kind[j * N + i], p.kind); }
    }
  }
  if (!inW.some((v) => v)) return null;
  const at = (x, z) => { const i = Math.round(I(x)), j = Math.round(I(z)); return i < 0 || j < 0 || i >= N || j >= N ? -1 : inW[j * N + i]; };
  // every cell within `reach` of a segment
  const near = (a, b, reach, f) => {
    const ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez || 1, r2 = reach * reach;
    const i0 = Math.max(0, Math.ceil(I(Math.min(a.x, b.x) - reach))), i1 = Math.min(N - 1, Math.floor(I(Math.max(a.x, b.x) + reach)));
    const j0 = Math.max(0, Math.ceil(I(Math.min(a.z, b.z) - reach))), j1 = Math.min(N - 1, Math.floor(I(Math.max(a.z, b.z) + reach)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = X(i) - a.x, pz = X(j) - a.z; let t = (px * ex + pz * ez) / l2; t = t > 0 ? (t < 1 ? t : 1) : 0;
      const dx = px - ex * t, dz = pz - ez * t, d2 = dx * dx + dz * dz; if (d2 < r2) f(j * N + i, Math.sqrt(d2));
    }
  };
  for (const p of polys) for (const { pts, cut } of p.rings) for (let i = 0; i < pts.length; i++) {
    if (cut[i]) continue;
    const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b.x - a.x, b.z - a.z); if (!L) continue;
    // a line between two waters (a river cut in two on the map) isn't a shore
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, nx = ((b.z - a.z) / L) * cell * 1.2, nz = (-(b.x - a.x) / L) * cell * 1.2;
    if (at(mx + nx, mz + nz) === 1 && at(mx - nx, mz - nz) === 1) continue;
    near(a, b, SHORE, (o, d) => { if (d < dist[o]) { dist[o] = d; if (!inW[o]) kind[o] = p.kind; } });
  }
  for (let o = 0; o < sd.length; o++) sd[o] = inW[o] ? dist[o] : -dist[o];
  // piers, streets, buildings and the park stand in or over it
  const carveSeg = (a, b, pad) => near(a, b, pad + SHORE, (o, d) => { sd[o] = Math.min(sd[o], d - pad); });
  const carvePoly = (pts, pad = 0) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    if (x1 < -half || x0 > half || z1 < -half || z0 > half) return;
    // only bother where there is water about
    if (!pts.some((p, i) => wetAlong(p, pts[(i + 1) % pts.length]))) return;
    for (let i = 0; i < pts.length; i++) carveSeg(pts[i], pts[(i + 1) % pts.length], pad);
    for (let j = Math.max(0, Math.ceil(I(z0))); j <= Math.min(N - 1, Math.floor(I(z1))); j++) for (let i = Math.max(0, Math.ceil(I(x0))); i <= Math.min(N - 1, Math.floor(I(x1))); i++) {
      if (sd[j * N + i] > -SHORE && pointInPoly(X(i), X(j), pts)) sd[j * N + i] = Math.min(sd[j * N + i], -pad - 0.5);
    }
  };
  for (const p of piers) carvePoly(p);
  for (const l of pierLines) for (let i = 1; i < l.length; i++) carveSeg(l[i - 1], l[i], 1.5);
  for (const s of dry.segs || []) if (wetAlong(s.a, s.b)) carveSeg(s.a, s.b, s.pad);
  for (const p of dry.polys || []) carvePoly(p, 1);
  // is there water within reach anywhere along a line (a bridge-less street can start and end far from the river)
  function wetAlong(a, b) {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / SHORE));
    for (let k = 0; k <= n; k++) if (sd[idxOf({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n })] > -SHORE + 0.01) return true;
    return false;
  }
  function idxOf(p) { const i = Math.max(0, Math.min(N - 1, Math.round(I(p.x)))), j = Math.max(0, Math.min(N - 1, Math.round(I(p.z)))); return j * N + i; }

  // each body of water is level: the low side of its banks (the ground data under water is a guess, or
  // the sea bed). Bodies are flood-filled; LAP metres of bank share the number so it can slope down.
  const body = new Int32Array(N * N), banks = [null], stack = [];
  for (let o0 = 0; o0 < sd.length; o0++) {
    if (body[o0] || sd[o0] <= 0) continue;
    const id = banks.length, hs = [], mine = []; banks.push(null);
    body[o0] = id; stack.push(o0);
    while (stack.length) {
      const o = stack.pop(), i = o % N, j = (o - i) / N, x = X(i), z = X(j), real = Math.hypot(x, z) < roam;
      if (real && (o & 3) === 0) mine.push(base(x, z));
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + u, b = j + v; if (a < 0 || b < 0 || a >= N || b >= N) continue;
        const q = b * N + a;
        if (sd[q] > 0) { if (!body[q]) { body[q] = id; stack.push(q); } } else if (Math.hypot(X(a), X(b)) < roam) hs.push(base(X(a) + u * 2, X(b) + v * 2));
      }
    }
    const use = hs.length > 3 ? hs : mine;
    if (use.length) { use.sort((p, q) => p - q); banks[id] = use[Math.floor(use.length * 0.2)] - 0.35; }
  }
  for (let k = Math.ceil((LAP + cell) / cell); k > 0; k--) {
    const add = [];
    for (let o = 0; o < body.length; o++) if (!body[o] && sd[o] > -LAP - cell) {
      const i = o % N, q = (i && body[o - 1]) || (i < N - 1 && body[o + 1]) || (o >= N && body[o - N]) || (o < N * N - N && body[o + N]);
      if (q) add.push(o, q);
    }
    if (!add.length) break;
    for (let k2 = 0; k2 < add.length; k2 += 2) body[add[k2]] = add[k2 + 1];
  }
  const px = new Uint8Array(N * N * 2);
  for (let o = 0; o < sd.length; o++) { px[o * 2] = Math.round((Math.max(-1, Math.min(1, sd[o] / SHORE)) * 0.5 + 0.5) * 255); px[o * 2 + 1] = Math.round(kind[o] * 255); }
  const depth = (x, z) => {
    const u = Math.max(0, Math.min(N - 1.001, I(x))), v = Math.max(0, Math.min(N - 1.001, I(z))), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * N + i;
    return (sd[o] * (1 - a) + sd[o + 1] * a) * (1 - b) + (sd[o + N] * (1 - a) + sd[o + N + 1] * a) * b;
  };
  const level = (x, z) => { const l = banks[body[idxOf({ x, z })]]; return l == null ? null : l; };
  let wet = 0; for (let o = 0; o < sd.length; o++) if (sd[o] > 0) wet++;
  return { px, N, half, depth, level, share: wet / sd.length, bodies: banks.length - 1 };
}

// The terrain with the water levelled into it: flat in the water, sloping up over LAP metres of bank.
export function waterBase(base, w) {
  return (x, z) => {
    const h = base ? base(x, z) : 0;
    const d = w.depth(x, z); if (d <= -LAP) return h;
    const l = w.level(x, z); if (l == null) return h;
    const t = Math.min(1, (d + LAP) / LAP), k = t * t * (3 - 2 * t);
    return h + (l - h) * k;
  };
}
// Put the water into a level's world (once).
export function floodWorld(world, w) {
  if (!world || !w || world.water) return false;
  world.base = waterBase(world.base, w); world.water = w.depth;
  return true;
}
// Is somebody in the water: on the ground, more than a board's length in, and not up on something.
export function inWater(world, p, grounded = true) {
  if (!world || !world.water || !grounded || world.water(p.x, p.z) < 1.2) return false;
  return p.y < world.base(p.x, p.z) + 0.3;
}

// ---- drawing ----
const dryTex = new THREE.DataTexture(new Uint8Array(4), 1, 1); dryTex.needsUpdate = true;
export const WATER = {
  field: { value: dryTex }, waves: { value: null }, box: { value: new THREE.Vector4(1, 0.5, 0, 0) },     // half, 1/(2*half), on, time
  // what stands round the shore, for the mirror in it (mirror.js): the ring, where it was seen from, and the light on the land and on the town
  ring: { value: null }, at: { value: new THREE.Vector4() }, land: { value: new THREE.Color() }, town: { value: new THREE.Color() },
  // and the map its rays are followed over (watertrace.js): half, 1 / (2 half), whether there is one; reach: how steep the two patches of waves are
  trace: { value: dryTex }, traceBox: { value: new THREE.Vector4(1, 0.5, 0, 0) }, sun: { value: new THREE.Color() }, lit: { value: new THREE.Color() }, reach: { value: new THREE.Vector2(0.4, 0.4) }, sheet: null,
};
/** m: { px, n, half } or null */
export function setTrace(m) {
  if (WATER.trace.value !== dryTex) WATER.trace.value.dispose(); WATER.trace.value = dryTex; WATER.traceBox.value.set(1, 0.5, 0, 0); if (!m) return;
  const t = new THREE.DataTexture(m.px, m.n, m.n, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; WATER.trace.value = t; let top = 0; for (let k = 3; k < m.px.length; k += 4) if (m.px[k] > top) top = m.px[k]; WATER.traceBox.value.set(m.half, 1 / (2 * m.half), 1, heightAt(top));
}
export function setWaterField(w) {
  if (WATER.field.value !== dryTex) WATER.field.value.dispose();
  setTrace(null); if (!w) { WATER.field.value = dryTex; WATER.box.value.z = 0; WATER.squares = null; return; } WATER.squares = wetSquares(w);
  waveSheet();
  const t = new THREE.DataTexture(w.px, w.N, w.N, THREE.RGFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true;
  WATER.field.value = t; WATER.box.value.set(w.half, 1 / (2 * w.half), 1, WATER.box.value.w);
}

// The waves on it (waves.js): made by the wind out of their real spectrum, thousands of them, each running as fast as its length has it, laid anew as time
// goes on. One picture for every water: a pool gets a little of them, the sea all. (What is stirred up in it is stir.js.)
export const SEA = { size: [31, 7.3], wind: 5, fetch: 9000, toward: [0.8, 0.6], turn: 0.47, SWELL: 2.9, FAR: 140, SLOW: 4, EVERY: 2 };      // turn: how far the short waves are turned on their long ones, rad; SWELL: the open sea has the long ones once more, so much larger; m from which on they are laid anew only every SLOW-th picture, else every EVERY-th
export class WaveSheet {
  constructor() {
    const w = this.waves = new Waves(SEA); w.step(0); this.frame = 0;
    const t = this.tex = new THREE.DataTexture(w.px, w.N, w.N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  }
  /** Before a picture with water in it. t: s; d: m to the nearest of it that you see */
  tick(t, d = 0) { if (this.frame++ % (d > SEA.FAR ? SEA.SLOW : SEA.EVERY)) return false; this.waves.step(t); this.tex.needsUpdate = true; return true; }
}
/** The slope of the water at (x, z) out of the two patches, as the shader puts them together. kind: KINDS */
export function slopeAt(waves, x, z, kind) {
  const { px, N, reach, size } = waves, at = (u, v, o) => { const m = (a) => ((Math.floor(a * N) % N) + N) % N, k = (m(v) * N + m(u)) * 4 + o; return [px[k] / 127.5 - 1, px[k + 1] / 127.5 - 1]; }, c = Math.cos(SEA.turn), s = Math.sin(SEA.turn);
  const a = at(x / size[0], z / size[0], 0), b = at((c * x + s * z) / size[1], (-s * x + c * z) / size[1], 2), k = rough(kind); return [(a[0] * reach[0] + (c * b[0] - s * b[1]) * reach[1]) * k, (a[1] * reach[0] + (s * b[0] + c * b[1]) * reach[1]) * k];
}
/** How much of the wind's waves a water has: a pool hardly any, a dock is sheltered, the sea has them all */
export const rough = (kind) => 0.16 + 0.84 * Math.sqrt(kind);
export const waveSheet = () => { if (!WATER.sheet) { WATER.sheet = new WaveSheet(); WATER.waves.value = WATER.sheet.tex; WATER.reach.value.set(...WATER.sheet.waves.reach); } return WATER.sheet; };

/** Coarse squares of water, `step` m each: [x, z, x, z...], to tell whether any of it is in the picture */
export function wetSquares(w, step = 24) { const out = [], n = Math.ceil(2 * w.half / step); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -w.half + (i + 0.5) * step, z = -w.half + (j + 0.5) * step; if (w.depth(x, z) > -step * 0.7) out.push(x, z); } return new Float32Array(out); }
/** m to the nearest of them ahead of you, Infinity if none is. (x, z): you; (dx, dz): the way you look, level; wide: cosine of half of what you see */
export function wetAhead(sq, x, z, dx, dz, wide, step = 24) { let best = Infinity; for (let i = 0; i < sq.length; i += 2) { const u = sq[i] - x, v = sq[i + 1] - z, d = Math.hypot(u, v); if (d < best && (d < step || u * dx + v * dz > d * wide - step)) best = d; } return Math.max(0, best - step * 0.7); }

const { sin: SI, cos: CO } = Math, g5 = (v) => v.toFixed(5), ROT = `mat2(${g5(CO(SEA.turn))}, ${g5(-SI(SEA.turn))}, ${g5(SI(SEA.turn))}, ${g5(CO(SEA.turn))})`;
const HEAD = 'uniform sampler2D uWater;\nuniform sampler2D uWaves;\nuniform vec4 uWaterBox;\nuniform vec2 uReach;\nfloat kW = 0.0, kFoam = 0.0, kFar = 0.0;\nvec3 kWn = vec3(0.0, 1.0, 0.0);\nvec2 kWf = vec2(-1.0);\n#define K_WATER\n// the bed of the water, where none of the ground\'s own color is seen: nothing of it needs to be worked out\nbool kUnder(vec3 wp) { if (uWaterBox.z < 0.5) return false; kWf = textureLod(uWater, clamp((wp.xz + uWaterBox.x) * uWaterBox.y, 0.001, 0.999), 0.0).rg; return kWf.x > ' + (0.5 + 3 / (SHORE * 2)).toFixed(4) + '; }\n' + STIR_PARS + MIRROR_GLSL + '\n#ifdef USE_ENVMAP\n' + TRACE_GLSL + '\n#endif\n';
const COLOUR = `#include <map_fragment>
{ if (uWaterBox.z > 0.5) {
    vec2 kf = kWf.x < 0.0 ? textureLod(uWater, clamp((vWp.xz + uWaterBox.x) * uWaterBox.y, 0.001, 0.999), 0.0).rg : kWf;
    float ks = (kf.r - 0.5) * ${(SHORE * 2).toFixed(1)}, kk = kf.g, kT = uWaterBox.w;
    if (ks > -5.0) {
      vec2 p = vWp.xz;
      float open = smoothstep(0.7, 1.0, kk);                                  // the sea
      float run = open * (0.7 * sin(kT * 0.55 + p.x * 0.05) + 0.5 * sin(kT * 0.31 + p.y * 0.07));   // the surf's edge runs up and down the sand
      kW = smoothstep(-0.2, 0.35, ks + run);
      diffuseColor.rgb *= 1.0 - 0.32 * open * smoothstep(-4.5, -0.5, ks) * (1.0 - kW);              // wet sand
      if (kW > 0.0) {
        float d = distance(vWp, cameraPosition); kFar = smoothstep(25.0, 420.0, d);
        // the long waves, the short ones turned on them, and out at sea the long ones once more, larger still (a wave three times as long runs faster)
        const mat2 kRot = ${ROT}; vec4 a = texture2D(uWaves, p * ${g5(1 / SEA.size[0])}) - 0.5, b = texture2D(uWaves, kRot * p * ${g5(1 / SEA.size[1])}) - 0.5, c = texture2D(uWaves, p.yx * ${g5(1 / SEA.size[0] / SEA.SWELL)} + kT * vec2(-0.008, 0.011)) - 0.5;
        vec2 n = 2.0 * ((a.rg + c.gr * open) * uReach.x + (b.ba * kRot) * uReach.y) * (0.16 + 0.84 * sqrt(kk)) * mix(1.0, 0.6, kFar);
        vec3 kSt = kStir(p); n += kSt.xy;                                    // (and what goes through it: stir.js)
        kWn = normalize(vec3(-n.x, 1.0, -n.y));
#ifdef USE_MAP
        vec3 real = texture2D(map, vMapUv, 5.5).rgb;                          // the water's own colour in the photo, without its frozen waves
#else
        vec3 real = vec3(0.03, 0.08, 0.1);
#endif
        vec3 deep = kk < 0.1 ? vec3(0.04, 0.42, 0.5) : mix(vec3(0.05, 0.075, 0.06), vec3(0.01, 0.065, 0.085), open);
        vec3 body = mix(real, deep, mix(0.35, 0.75, smoothstep(0.0, 13.0, ks)));
        body *= 0.92 + 0.3 * c.r + 0.2 * a.r;
        if (open > 0.0) {
          // breakers rolling in: lines of lace that follow the shore, plus the wash at the very edge
          float wob = c.r * 9.0 + a.r * 3.0, ph = ks * 0.52 + kT * 0.62 + wob;
          float line = pow(0.5 + 0.5 * sin(ph), 7.0) * (1.0 - smoothstep(7.0, 13.5, ks + wob * 0.5));
          kFoam = open * clamp((line + 0.9 * (1.0 - smoothstep(0.0, 2.4, ks + run))) * smoothstep(0.35, 0.95, 1.15 - 2.4 * abs(a.g) - 2.2 * abs(b.b)), 0.0, 1.0);
        } else kFoam = 0.35 * smoothstep(0.1, 0.3, kk) * (1.0 - smoothstep(0.0, 0.5, ks)) * (1.0 - 4.0 * abs(b.b));
        kFoam = max(kFoam, 0.6 * kSt.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(body, vec3(0.86, 0.9, 0.92), kFoam), kW);
      }
    }
  } }`;
const ROUGH = `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, mix(0.1, 0.32, kFar) + 0.5 * kFoam, kW);`;
const NORMAL = `#include <normal_fragment_maps>
if (kW > 0.0) normal = normalize(mix(normal, (viewMatrix * vec4(kWn, 0.0)).xyz, kW));`;
const LIGHT = `#include <lights_fragment_end>
if (kW > 0.0) {
  vec3 kV = normalize(cameraPosition - vWp), kR = reflect(-kV, kWn);
  float kF = 0.02 + 0.98 * pow(1.0 - max(dot(kV, kWn), 0.0), 5.0);
  float kUp = sqrt(kR.y * kR.y + 0.008) + 0.04 * kFar, kSun = dot(kR, uSkySunDir);      // (far off you see the sides of the waves that face you: they mirror higher up)
  vec3 kSky = kSkyAt(kUp, kSun);
  float kNigh = 0.0; vec4 kMet = vec4(0.0);
#ifdef USE_ENVMAP
  // what stands round it is met by the ray itself; the ring has only what is beyond that
  if (uTraceBox.z > 0.0) { float kD = distance(vWp, cameraPosition); kNigh = 1.0 - smoothstep(${TRACE.SEEN.map((v) => v.toFixed(1)).join(', ')}, kD); if (kNigh > 0.0 && kF > 0.028) { kMet = kTrace(vWp, normalize(vec3(kR.x, max(kR.y, 0.02) + 0.05 * kFar, kR.z)), uSkySunDir); kMet.a *= kNigh; } }
#endif
  // the hills and the houses over there, paler the farther they are, with an edge the ripples blur
  if (kMet.a < 1.0) { vec3 kLine = kSkyline(vWp, kR.xz); float kHid = (1.0 - smoothstep(-0.1, 0.1, kUp - kLine.x)) * (1.0 - kNigh * smoothstep(${(1 / TRACE.FADE[1]).toFixed(5)}, ${(1 / TRACE.FADE[0]).toFixed(5)}, kLine.y));
  if (kHid > 0.0 && kLine.x > 0.002) kSky = mix(kSky, mix(kSkyAt(0.03, kSun), mix(uRingLand, uRingTown, kLine.z), exp(-0.00045 / max(kLine.y, 1e-5))), kHid * smoothstep(0.0, 0.04, kLine.x)); }
#ifdef USE_ENVMAP
  kSky = mix(kSky, kMet.rgb, kMet.a);
#endif
  reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, kSky * kF * mix(1.0, 0.62, kFar) * (1.0 - kFoam), kW);
}`;
// Teach a ground material to draw water (nothing happens until setWaterField has some).
export function withWater(mat) {
  const own = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey : null, prev = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'water|' + (own ? own.call(mat) : prev.toString());
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    sh.uniforms.uWater = WATER.field; sh.uniforms.uWaves = WATER.waves; sh.uniforms.uWaterBox = WATER.box; sh.uniforms.uRing = WATER.ring; sh.uniforms.uRingAt = WATER.at; sh.uniforms.uRingLand = WATER.land; sh.uniforms.uRingTown = WATER.town; sh.uniforms.uTrace = WATER.trace; sh.uniforms.uTraceBox = WATER.traceBox; sh.uniforms.uTraceSun = WATER.sun; sh.uniforms.uTraceLit = WATER.lit; sh.uniforms.uReach = WATER.reach; stirUniforms(sh);
    if (!/varying vec3 vWp;/.test(sh.vertexShader)) {
      sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vWp;\n' + sh.fragmentShader;
    }
    // the water goes in after everything else that colours the ground, so it covers grass and grit
    let f = sh.fragmentShader;
    f = f.replace('#include <color_fragment>', COLOUR.replace('#include <map_fragment>', '#include <color_fragment>'));
    f = f.replace('#include <roughnessmap_fragment>', ROUGH).replace('#include <normal_fragment_maps>', NORMAL).replace('#include <lights_fragment_end>', LIGHT);
    sh.fragmentShader = HEAD + f; skyUniforms(sh);
  };
  return mat;
}
