// Grass you can see the blades of, on every lawn near you: in Kickline City by its plan (lots.js), in a real or made place wherever
// its picture from above is green and nothing is built. One bunch of blades, drawn over and over (instanced) in squares round the
// camera; close by there are many, farther off fewer and wider ones, sorted so that the ones that go are always the same, and at
// the edge they sink into the ground's own color. They bend in the wind and away from your wheels, and a low sun shines through them.
// What grows where is decided here in plain numbers (tests/grass.accuracy.test.js); the blades themselves are the shader's work.
import * as THREE from '../vendor/three.module.min.js';
import { rng } from './daily.js';
import { classify } from './canopy.js';
import { corners as outline } from './dressing.js';
import { NOISE2, withNoise } from './noise.js';
import { SNOWY } from './snow.js';
import { DAYLIT_GLSL, SUMMER_GLSL, STRAW_GLSL, STRAW, wintry } from './daylit.js';
import { afterSun, lightThrough } from './sss.js';
import { plainShadows } from './penumbra.js';

export const GRASS = {
  PATCH: 2,                                       // m: one square of it (small ones: blades that are too far off are not even looked at)
  high: { blades: 644, reach: 24, full: 3.2 },      // blades in a square; m: where the last ones are, up to where all of them stand
  medium: { blades: 444, reach: 15, full: 2.8 },
  low: { blades: 267, reach: 11, full: 2.5 },
  THIN: 1.7,                                      // how fast they thin out: (full / distance) to this power
  TALL: [0.05, 0.135], WIDE: 0.0085, MAX_WIDE: 3.6,   // m, m (half a blade), times wider at most where they are few
  LAYERS: [1, 0.8, 0.62, 0.48, 0.36, 0.26, 0.17, 0.1],       // a square is drawn with all its blades, or only the first so many of them
  PLAIN: 2,                                       // from this layer on a blade is one triangle, not three: nobody sees it bend from there
  MASK: 1024, HEIGHT: 256,
};
const corners = (layer) => (layer < GRASS.PLAIN ? 9 : 3), PATCHES = 420, THROUGH = afterSun(lightThrough({ thin: '0.9', tint: 'vec3(1.25, 1.35, 0.5)' }));

/** The share of the blades that stand d metres off (0..1) */
export function standing(d, q) { return d <= q.full ? 1 : d >= q.reach ? 0 : (q.full / d) ** GRASS.THIN * Math.min(1, (q.reach - d) / (q.reach * 0.2)); }
/** Which layer a square needs whose nearest corner is d metres off: the fewest blades that are enough */
export function layerOf(d, q) { const s = standing(d, q); let k = 0; while (k < GRASS.LAYERS.length - 1 && GRASS.LAYERS[k + 1] >= s) k++; return k; }

/** Which squares there are any grass in. at(x, z): 0..1; half: how far the map goes. A Set of "i:j", i the square's x / PATCH */
export function grassy(at, half) {
  const P = GRASS.PATCH, n = Math.ceil(half / P), out = new Set();
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { let any = false; for (let a = 0.25; a < P && !any; a += 0.5) for (let b = 0.25; b < P; b += 0.5) if (at((i * P) + a, (j * P) + b) > 0.5) { any = true; break; } if (any) out.add(i * 4096 + j); }
  return out;
}
/** The squares to draw: { layer: [[x, z], ...] }, from the eye at (x, y, z) looking along (dx, dz) (a unit vector) with half the view `half` wide (radians) */
export function squares(squaresWith, eye, dir, half, q, out = GRASS.LAYERS.map(() => [])) {
  const P = GRASS.PATCH, n = Math.ceil(q.reach / P) + 1, ci = Math.floor(eye.x / P), cj = Math.floor(eye.z / P), R = P * Math.SQRT1_2; for (const l of out) l.length = 0;
  for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
    if (!squaresWith.has(i * 4096 + j)) continue;
    const x = (i + 0.5) * P - eye.x, z = (j + 0.5) * P - eye.z, d = Math.hypot(x, z); if (d - R >= q.reach) continue;
    // (in view: the square as a circle against the two edges of the view, from above; looking steeply down, all round)
    if (d > R && half < 1.5) { const along = (x * dir.x + z * dir.z) / d; if (Math.acos(Math.max(-1, Math.min(1, along))) - Math.asin(Math.min(1, R / d)) > half) continue; }
    out[layerOf(Math.max(0, d - R), q)].push([i * P, j * P]);
  }
  return out;
}

const LIN = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));      // (a photo's 0..255 as linear light)
const LAID = new Set(['path', 'bed', 'stoop', 'porch']);      // of what stands in front yards (gardens.js): slabs and soil no blade comes up through
/** The lawn of a place with a picture from above: 0..255 for n x n cells of a square `half` metres each way. rgba: that picture drawn onto those cells; keep: 0 where something stands or runs; greens: the parks and woods of the map (daylit.js), where winter's brown is a lawn too */
export function lawnMask(rgba, keep, n, greens = null) {
  const raw = new Uint8Array(n * n); for (let k = 0; k < n * n; k++) if (keep[k] && (classify(rgba[k * 4], rgba[k * 4 + 1], rgba[k * 4 + 2]) || (greens && greens[k] && wintry(LIN[rgba[k * 4]], LIN[rgba[k * 4 + 1]], LIN[rgba[k * 4 + 2]]) > 0.5))) raw[k] = 1;
  // a cell is lawn if most of those round it are: no specks of moss, no ragged edges
  const sum = new Uint8Array(n * n), out = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; sum[k] = raw[k - 1] + raw[k] + raw[k + 1]; }
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; if (keep[k]) out[k] = Math.round(((sum[k - n] + sum[k] + sum[k + n]) / 9) * 255); }
  return out;
}
/** The other things on a place's ground, painted black on a canvas of n x n over the same square: roads with their sidewalks, houses, the park, the paths */
export function paintBuilt(g, n, half, { roads = [], buildings = [], poly = null, beds = [], paths = [], laid = [] }) {
  const k = n / (2 * half), X = (v) => (v + half) * k; g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.fillStyle = g.strokeStyle = '#000'; g.lineCap = g.lineJoin = 'round';
  const line = (pts, w) => { if (!pts || pts.length < 2) return; g.lineWidth = w * k; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p.x), X(p.z))); g.stroke(); }, area = (pts, pad) => { if (!pts || pts.length < 3) return; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p.x), X(p.z))); g.closePath(); g.fill(); g.lineWidth = pad * 2 * k; g.stroke(); };
  if (poly) { area(poly, 0.2); for (const b of beds) { g.fillStyle = '#fff'; area(b, 0.2); } g.fillStyle = '#000'; }
  for (const r of roads) if (!r.bridge) line(r.pts, 2 * ((r.hw || 2) + 0.6)); for (const p of paths) line(p.pts, 2 * (p.hw || 1) + 0.3); for (const b of buildings) area(b.pts, 0.35); for (const q of laid) if (LAID.has(q.t)) area(outline(q), 0.2);
}

/** A square's blades: a root in it, how it is turned, how tall, and a number that says which go first. Sorted by that number */
export function bunch(n, seed = 77) {
  const r = rng(seed), root = new Float32Array(n * 5 * 4), blade = new Float32Array(n * 5 * 3), idx = new Uint16Array(n * 9), plain = new Uint16Array(n * 3), nudge = 0.7 / Math.sqrt(n);
  for (let i = 0; i < n; i++) {
    // (each as far from the ones before it as can be, then nudged: no bald spots, no rows, however few of them are drawn)
    const x = (i * 0.7548776662466927 + r() * nudge) % 1, z = (i * 0.5698402909980532 + r() * nudge) % 1, yaw = r() * 6.2832, tall = r();
    for (let v = 0; v < 5; v++) { const o = i * 5 + v; root.set([x, z, i / n, tall], o * 4); blade.set([v === 4 ? 0 : v % 2 ? 1 : -1, v === 4 ? 1 : v < 2 ? 0 : 0.55, yaw], o * 3); }
    const b = i * 5; plain.set([b, b + 1, b + 4], i * 3); idx.set([b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4], i * 9);
  }
  return { root, blade, idx, plain };
}

const one = (n, fmt, data, type) => { const t = new THREE.DataTexture(data, n, n, fmt, type); t.unpackAlignment = 1; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
/** Bare ground's height for the blades to stand on, at HEIGHT x HEIGHT points (half floats) */
export const heightTexture = (d) => one(GRASS.HEIGHT, THREE.RedFormat, d, THREE.HalfFloatType);
export const maskTexture = (px, n = GRASS.MASK) => { const t = one(n, THREE.RedFormat, px, THREE.UnsignedByteType); return t; };

export class Grass {
  // mask: { tex, half } its red says lawn; at(x, z): the same in numbers; height: a texture or null (flat, at 0); photo: { tex, uv } or null
  constructor(into, { mask, at, half, height = null, photo = null, quality = 'high', time, shade = null }) {
    this.q = GRASS[quality] || GRASS.high; this.with = grassy(at, half); this.into = into; this.lists = GRASS.LAYERS.map(() => []); this.own = [mask.own ? mask.tex : null, height].filter(Boolean);
    this.foot = { value: new THREE.Vector4(0, -99, 0, 0) }; this.last = null; this.on = true;
    const B = bunch(this.q.blades), root = new THREE.BufferAttribute(B.root, 4), blade = new THREE.BufferAttribute(B.blade, 3), index = new THREE.BufferAttribute(B.idx, 1), plain = new THREE.BufferAttribute(B.plain, 1);
    const uv0 = photo ? photo.uv(0, 0) : [0, 0], ux = photo ? photo.uv(100, 0) : [0, 0], uz = photo ? photo.uv(0, 100) : [0, 0];
    const u = { uLawn: { value: mask.tex }, uLawnR: { value: new THREE.Vector2(mask.half, 1 / (mask.half * 2)) }, uTall: { value: height }, uTallR: { value: new THREE.Vector2(half, 1 / (half * 2)) }, uFull: { value: new THREE.Vector2(this.q.full, this.q.reach) }, uFoot: this.foot, uFolT: time, uSnow: SNOWY, uStraw: STRAW,
      uPhoto: { value: photo ? photo.tex : null }, uPhotoA: { value: new THREE.Vector2(...uv0) }, uPhotoB: { value: new THREE.Vector4((ux[0] - uv0[0]) / 100, (uz[0] - uv0[0]) / 100, (ux[1] - uv0[1]) / 100, (uz[1] - uv0[1]) / 100) } };
    this.mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }); this.mat.userData.foliage = { kind: 'grass' }; this.mat.customProgramCacheKey = () => 'grass' + (photo ? 1 : 0) + (height ? 1 : 0) + (shade ? 1 : 0);
    this.mat.onBeforeCompile = (sh) => { withNoise(sh); Object.assign(sh.uniforms, u, shade); const d = (shade ? '#define G_SHADE\n' : '') + (photo ? '#define G_PHOTO\n' : '') + (height ? '#define G_TALL\n' : ''); sh.vertexShader = d + bladeShader(sh.vertexShader); sh.fragmentShader = plainShadows(sh.fragmentShader).replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vG;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;').replace('#include <lights_fragment_begin>', THROUGH); };
    this.meshes = GRASS.LAYERS.map((k, i) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', blade); g.setAttribute('normal', blade);      // (a normal of its own comes from the shader, but without one three draws flat faces)
      g.setAttribute('aRoot', root); g.setIndex(i < GRASS.PLAIN ? index : plain); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(PATCHES * 2), 2).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; g.setDrawRange(0, Math.ceil(this.q.blades * k) * corners(i));
      const m = new THREE.Mesh(g, this.mat); m.name = 'grass'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.visible = false; m.renderOrder = 4; this.into.add(m); return m;
    });
  }
  /** Which squares to draw, for where the camera is now; feet: where a board or a shoe presses it down, { x, y, z } or null. less: 0..1, fewer on a device that needs the time */
  update(camera, feet = null, less = 1) {
    if (feet) this.foot.value.set(feet.x, feet.y, feet.z, 0.55); else this.foot.value.w = 0;
    const e = camera.matrixWorld.elements, x = e[12], y = e[13], z = e[14], fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz) || 1, L = this.last;
    if (L && Math.abs(L.x - x) + Math.abs(L.z - z) < 0.4 && L.fx * fx + L.fz * fz > 0.9995 * l * L.l && L.on === this.on && L.less === less) return;
    this.last = { x, z, fx, fz, l, on: this.on, less }; const v = Math.tan(camera.fov * Math.PI / 360), wide = Math.atan(v * camera.aspect) + 0.06, down = l < 0.75;
    squares(this.with, { x, y, z }, { x: fx / l, z: fz / l }, down ? 9 : wide / l, this.q, this.lists);
    this.lists.forEach((list, i) => { const m = this.meshes[i], a = m.geometry.attributes.aAt, n = this.on ? Math.min(PATCHES, list.length) : 0; m.visible = n > 0; m.geometry.instanceCount = n; for (let k = 0; k < n; k++) { a.array[k * 2] = list[k][0]; a.array[k * 2 + 1] = list[k][1]; } a.needsUpdate = n > 0; m.geometry.setDrawRange(0, Math.ceil(this.q.blades * GRASS.LAYERS[i] * less) * corners(i)); });
  }
  get blades() { return this.meshes.reduce((a, m, i) => a + (m.visible ? m.geometry.instanceCount * m.geometry.drawRange.count / corners(i) : 0), 0); }
  dispose() { for (const m of this.meshes) { this.into.remove(m); m.geometry.dispose(); } this.mat.dispose(); for (const t of this.own) t.dispose(); }
}

const bladeShader = (v) => `attribute vec4 aRoot; attribute vec2 aAt; varying vec3 vG; uniform float uFolT; uniform vec3 uSnow; uniform sampler2D uLawn; uniform vec2 uLawnR; uniform vec2 uFull; uniform vec4 uFoot;
#ifdef G_TALL
uniform sampler2D uTall; uniform vec2 uTallR;
#endif
#ifdef G_PHOTO
uniform sampler2D uPhoto; uniform vec2 uPhotoA; uniform vec4 uPhotoB;${DAYLIT_GLSL}${SUMMER_GLSL}${STRAW_GLSL}#endif
#ifdef G_SHADE
uniform sampler2D uKAO; uniform vec3 uKAOr, uKSun;
#endif
${NOISE2}
` + v.replace('#include <beginnormal_vertex>', `
    vec2 gp = aAt + aRoot.xy * ${GRASS.PATCH.toFixed(1)}; float gd = distance(gp, cameraPosition.xz), side = position.x, up = position.y;
    // (how many of them stand this far off; the ones left are wider, so the lawn is as full)
    float stand = gd <= uFull.x ? 1.0 : pow(uFull.x / gd, ${GRASS.THIN.toFixed(2)}) * clamp((uFull.y - gd) / (uFull.y * 0.2), 0.0, 1.0), lawn = texture2D(uLawn, (gp + uLawnR.x) * uLawnR.y).r;
    float grow = lawn > 0.55 ? smoothstep(0.0, 0.12, stand - aRoot.z) * smoothstep(0.55, 0.8, lawn) : 0.0;
    // (a blade that isn't there costs next to nothing)
    float gn = 0.0, big = 0.0, rough = 0.0; if (grow > 0.0) { gn = kN(gp * 0.6); big = kN(gp * 0.07 + 3.1); rough = smoothstep(0.55, 0.95, kN(gp * 0.23 + 40.0)); grow *= 1.0 - uSnow.x * smoothstep(0.1, 0.5, 1.0 - 0.9 * fract(aRoot.w * 3.7)); } float gy = position.z + gn * 2.0, s = sin(gy), c = cos(gy);
    float tall = mix(${GRASS.TALL[0]}, ${GRASS.TALL[1]}, aRoot.w * 0.7 + 0.3 * gn) * (1.0 + 0.7 * rough) * grow;
    vec3 objectNormal = normalize(vec3(-s * 0.35 + c * side * 0.25, 1.0, c * 0.35 + s * side * 0.25));`)
  .replace('#include <begin_vertex>', `
    vec3 transformed = vec3(gp.x, -999.0, gp.y); vG = vec3(0.0); if (grow > 0.0) {
    float gust = kN(gp * 0.09 + vec2(uFolT * 0.5, uFolT * 0.31)), sway = (0.25 + 0.55 * gust) * sin(uFolT * 2.3 + gp.x * 0.7 + gp.y * 0.5 + aRoot.w * 4.0) * 0.35 + (gust - 0.35) * 0.5;
    vec2 lean = vec2(-s, c) * (0.25 + 0.45 * aRoot.w) + vec2(0.8, 0.45) * sway; float gh = 0.0;
    #ifdef G_TALL
      gh = texture2D(uTall, (gp + uTallR.x) * uTallR.y).r;
    #endif
    vec2 away = gp - uFoot.xz; float press = uFoot.w > 0.0 ? (1.0 - smoothstep(uFoot.w * 0.35, uFoot.w, length(away))) * step(abs(uFoot.y - gh), 0.5) : 0.0; lean = mix(lean, normalize(away + 1e-4) * 1.6, press); tall *= 1.0 - 0.45 * press;
    float wide = ${GRASS.WIDE} * min(${GRASS.MAX_WIDE.toFixed(1)}, inversesqrt(max(stand, 0.02))) * (up < 0.1 ? 1.0 : 0.8) * step(0.0001, grow);
    transformed = vec3(gp.x + c * side * wide + lean.x * tall * up * up, gh - 0.012 + tall * up * (1.0 - 0.18 * dot(lean, lean) * up), gp.y + s * side * wide + lean.y * tall * up * up);
    #ifdef G_PHOTO
      vec3 gc = textureLod(uPhoto, uPhotoA + vec2(dot(uPhotoB.xy, gp), dot(uPhotoB.zw, gp)), 2.0).rgb; gc = kSummer(kDaylit(gc), 1.0); float gl = dot(gc, vec3(0.3, 0.59, 0.11)); gc = kLush(mix(vec3(0.078, 0.094, 0.05) + gc * 0.5, gc, smoothstep(0.012, 0.085, gl)));
    #else
      vec3 gc = mix(vec3(0.115, 0.215, 0.050), vec3(0.165, 0.265, 0.070), 0.55 * gn + 0.45 * big);
    #endif
    // dark down between them, light at the tips; some are yellower, a few are straw
    vG = gc * mix(0.62, 1.32, up) * (0.82 + 0.36 * aRoot.w); vG = mix(vG, vG * vec3(1.35, 1.12, 0.6), step(0.86, fract(aRoot.w * 7.31)) * 0.8); vG = mix(gc, vG, smoothstep(0.0, 0.5, stand));
    #ifdef G_PHOTO
      vG = kStraw(vG);
    #endif
    #ifdef G_SHADE
      { vec2 kl = textureLod(uKAO, (gp + uKAOr.x) * uKAOr.y, 0.0).rg; vG *= mix(1.0, kl.r, uKAOr.z) * mix(vec3(1.0), uKSun, (1.0 - kl.g) * uKAOr.z); }
    #endif
    }`);
