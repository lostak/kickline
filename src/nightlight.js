// Streets at night. Until now the lamp heads glowed but lit nothing: a real park after dark (which is
// when half the world's parks are, seen from any one time zone) was a black screen with bright dots.
//
// All the light a neighbourhood's lamps throw is added up once, when the level is built, into one small
// top-down picture of the ground (the light field). Every lit material then looks its own spot up in it:
// one texture read a pixel however many hundred lamps there are, on any quality, and nothing at all by
// day (the shader skips it while the lamps are off). Ground, curbs, walls, cars, trees and riders all
// pick up the same pools of light, and lose it above the lamp heads.
import { SHADE_HEAD, shadeUniforms } from './cloudshade.js';
import { withTops } from './suntops.js';
import { withSnow } from './snow.js';
import { HEADS, HEADS_BODY, HEADS_HEAD } from './headlights.js';
import * as THREE from '../vendor/three.module.min.js';
import { ARM } from './dynamo.js';
import { BOUNCE_GLSL, SHADY_GLSL } from './bounce.js';
import { pointInPoly } from './geo.js';
import { WET_HEAD, WET_BODY, wetUniforms } from './rain.js';

export { ARM };
export const WARM = [1.0, 0.71, 0.42], WHITE = [0.86, 0.93, 1.0];     // street lamps; park floodlights
const SHOP = [1.0, 0.8, 0.55];

// Light on level ground `d` m from the foot of a lamp `h` m up: 1 right below, falling the way a real
// street lamp does (its optics throw wide, so softer than a bare bulb), and exactly 0 from REACH*h on.
export const REACH = 3.4;
export function pool(d, h) {
  const q = d / h;
  if (q >= REACH) return 0;
  const e = 1 - (q / REACH) ** 2;
  return e * e / Math.pow(1 + q * q, 1.15);
}

// the same pool against squared distance over the reach (0..1), as a table: a field adds up millions of these
const PN = 1024, POOL = Float32Array.from({ length: PN + 2 }, (_, i) => pool(Math.sqrt(i / PN) * REACH, 1));

// Where a shopfront spills light on the pavement: points along the walls of street-level shops, a step
// outside the wall. buildings: [{ pts, kind }]
export function shopGlow(buildings, step = 5) {
  const out = [];
  for (const b of buildings || []) {
    if (b.kind !== 'shop' || b.pts.length < 3) continue;
    for (let i = 0; i < b.pts.length; i++) {
      const a = b.pts[i], c = b.pts[(i + 1) % b.pts.length], L = Math.hypot(c.x - a.x, c.z - a.z);
      if (L < 3) continue;
      const nx = (c.z - a.z) / L, nz = -(c.x - a.x) / L, n = Math.max(1, Math.round(L / step));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t;
        const s = pointInPoly(x + nx * 0.4, z + nz * 0.4, b.pts) ? -1 : 1;
        out.push({ x: x + nx * s * 1.1, z: z + nz * s * 1.1, h: 2.4, k: 0.3, col: SHOP });
      }
    }
  }
  return out;
}

/** The same from the shop windows as they are planned (facade.js), also those under flats and offices: a light every 3 m, over the sidewalk. A shop has lamps of its own
    color. fronts: [{ a, c, nx, nz, lobby }], a and c the ends of a stretch of glass, n the way it looks */
export const FRONT = { step: 3, out: 1.4, h: 2.4, k: 0.44, lobby: 0.6 };
const LIGHTS = [[1.0, 0.8, 0.55], [1.0, 0.74, 0.45], [1.0, 0.9, 0.74], [0.95, 0.95, 0.9]];
export function frontGlow(fronts) {
  const out = []; for (const f of fronts) {
    const L = Math.hypot(f.c.x - f.a.x, f.c.z - f.a.z), n = Math.round(L / FRONT.step); if (L < 1.2) continue; const col = LIGHTS[Math.abs(Math.floor(f.a.x * 1.7 + f.a.z * 2.3)) % LIGHTS.length];
    for (let i = 0; i < Math.max(1, n); i++) { const t = (i + 0.5) / Math.max(1, n); out.push({ x: f.a.x + (f.c.x - f.a.x) * t + f.nx * FRONT.out, z: f.a.z + (f.c.z - f.a.z) * t + f.nz * FRONT.out, h: FRONT.h, k: FRONT.k * Math.min(1, L / FRONT.step) * (f.lobby ? FRONT.lobby : 1), col }); }
  }
  return out;
}

const sourceOf = (l) => ({ x: l.x + (l.ax || 0) * (l.arm || ARM), z: l.z + (l.az || 0) * (l.arm || ARM), h: l.h, k: l.k || (l.flood ? 0.62 : 1), col: l.col || (l.flood ? WHITE : WARM) });
// one light's pool, added up into the field. -> the cells it reached
function shine(acc, N, half, cell, s) {
  const R = REACH * s.h;
  const i0 = Math.max(1, Math.floor((s.x - R + half) / cell)), i1 = Math.min(N - 2, Math.ceil((s.x + R + half) / cell));
  const j0 = Math.max(1, Math.floor((s.z - R + half) / cell)), j1 = Math.min(N - 2, Math.ceil((s.z + R + half) / cell));
  const kr = s.k * s.col[0], kg = s.k * s.col[1], kb = s.k * s.col[2], R2 = R * R, toT = PN / R2;
  for (let j = j0; j <= j1; j++) {
    const dz = (j + 0.5) * cell - half - s.z;
    for (let i = i0, o = (j * N + i0) * 3; i <= i1; i++, o += 3) {
      const dx = (i + 0.5) * cell - half - s.x, d2 = dx * dx + dz * dz;
      if (d2 >= R2) continue;
      const t = d2 * toT, n = t | 0, e = POOL[n] + (POOL[n + 1] - POOL[n]) * (t - n);
      acc[o] += e * kr; acc[o + 1] += e * kg; acc[o + 2] += e * kb;
    }
  }
  return [i0, i1, j0, j1];
}
const byte = (v) => Math.round(255 * Math.sqrt(Math.min(1, v)));

// The light field: N x N RGBA bytes over [-half, half]². RGB = the square root of the light (so dim
// edges of a pool don't band), A = height of the ground there (y0 + A/255 * span), so the shader knows how
// far above it a pixel is on a hillside. The border is black: outside the field there is no lamp light.
/** How far the field goes and how fine it is: half as it is for the place itself, more where lamps stand beyond its edge (then in more, equal steps) */
export const fieldFor = (half, beyond = []) => { const far = beyond.reduce((m, l) => Math.max(m, Math.abs(l.x) + 24, Math.abs(l.z) + 24), half); return { half: far, N: far > half ? Math.min(768, Math.ceil(512 * far / half / 64) * 64) : 512 }; };
export function lightField({ lamps = [], buildings = [], fronts = [], half, N = 512, base = () => 0 }) {
  const px = new Uint8Array(N * N * 4), acc = new Float32Array(N * N * 3), cell = (2 * half) / N;
  for (const s of lamps.map(sourceOf).concat(shopGlow(buildings), frontGlow(fronts))) shine(acc, N, half, cell, s);
  // ground heights on a coarse grid (terrain is smooth), spread over the field
  const G = 33, gh = new Float32Array(G * G);
  let y0 = Infinity, y1 = -Infinity;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const y = base((i / (G - 1)) * 2 * half - half, (j / (G - 1)) * 2 * half - half) || 0;
    gh[j * G + i] = y; y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const span = Math.max(1, y1 - y0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = j * N + i, gx = (i / (N - 1)) * (G - 1), gz = (j / (N - 1)) * (G - 1);
    const a = Math.min(G - 2, gx | 0), b = Math.min(G - 2, gz | 0), u = gx - a, v = gz - b, p = b * G + a;
    const y = (gh[p] * (1 - u) + gh[p + 1] * u) * (1 - v) + (gh[p + G] * (1 - u) + gh[p + G + 1] * u) * v;
    if (acc[o * 3] > 0) for (let c = 0; c < 3; c++) px[o * 4 + c] = byte(acc[o * 3 + c]);
    px[o * 4 + 3] = Math.round((255 * (y - y0)) / span);
  }
  return { px, N, half, y0, span };
}

// The same field of a level place with the power off (blackout.js): black, and a lamp at a time added to it. There A says how
// much of its power a spot has back, which is what its windows go by, since the ground is as high everywhere.
export function emptyField({ half, N = 512, y0 = 0 }) { return { px: new Uint8Array(N * N * 4), acc: new Float32Array(N * N * 3), N, half, y0, span: 0 }; }
export function addLamp(f, l, block) {
  const { N, half, px, acc } = f, cell = (2 * half) / N, s = sourceOf(l), [i0, i1, j0, j1] = shine(acc, N, half, cell, s);
  for (let j = j0; j <= j1; j++) for (let i = i0, o = j * N + i0; i <= i1; i++, o++) for (let c = 0; c < 3; c++) px[o * 4 + c] = byte(acc[o * 3 + c]);
  const r = Math.ceil(block / cell), ci = Math.floor((s.x + half) / cell), cj = Math.floor((s.z + half) / cell);
  for (let j = Math.max(1, cj - r); j <= Math.min(N - 2, cj + r); j++) for (let i = Math.max(1, ci - r); i <= Math.min(N - 2, ci + r); i++) {
    const v = Math.round(255 * Math.max(0, 1 - Math.hypot(i - ci, j - cj) / r)), o = (j * N + i) * 4 + 3; if (v > px[o]) px[o] = v;
  }
}

// Shared by every material (one object, so a change reaches them all): k = how lit the lamps are.
const black = new THREE.DataTexture(new Uint8Array(4), 1, 1); black.needsUpdate = true;
export const LAMPS = { tex: { value: black }, k: { value: 0 }, box: { value: new THREE.Vector4(1, 0, 1, 0) },   // box: half, 1/(2*half), y0, span
  beam: { value: new THREE.Vector4(0, 0, 0, 0) }, dir: { value: new THREE.Vector2(0, 1) }, dark: { value: 0 }, sun: { value: new THREE.Color(0, 0, 0) } };   // the light on your board: where, how bright, which way; whether the power is off
export const LAMP_POWER = 1.0;       // light right under a lamp, in the renderer's units

// By day, with no lamp lit, the same texture holds the sunlight that bounces off streets and walls (bounce.js): one of the two is up at a time
const lampSide = { tex: black, box: new THREE.Vector4(1, 0, 0, 1) }, sunSide = { tex: null, box: new THREE.Vector4(1, 0, 0, 0) };
const sideUp = () => { const s = sunSide.tex && !(LAMPS.k.value > 0) && !LAMPS.dark.value ? sunSide : lampSide; LAMPS.tex.value = s.tex; LAMPS.box.value.copy(s.box); return s === sunSide; };
/** Once a frame: r, g, b: the sun's light, 0 when it doesn't shine. True while the bounced light is up */
export function sunBounce(r, g, b) { const on = sideUp(); LAMPS.sun.value.setRGB(on ? r : 0, on ? g : 0, on ? b : 0); return on; }
/** The lamps' own picture, whichever of the two is up */
export const lampLight = () => lampSide;
export function setBounce(f) {
  const was = sunSide.tex; if (!f) { sunSide.tex = null; if (was) was.dispose(); sunBounce(0, 0, 0); return; }
  if (was && was.image.width === f.n) { was.image.data.set(f.px); was.needsUpdate = true; } else { const t = new THREE.DataTexture(f.px, f.n, f.n, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; sunSide.tex = t; if (was) was.dispose(); }
  sunSide.box.set(f.half, 1 / (2 * f.half), 0, 0); sideUp();
}
export function setLightField(f) {
  if (lampSide.tex !== black) lampSide.tex.dispose();
  if (!f) { lampSide.tex = black; lampSide.box.set(1, 0, 0, 1); sideUp(); return; }
  const t = new THREE.DataTexture(f.px, f.N, f.N, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  lampSide.tex = t; lampSide.box.set(f.half, 1 / (2 * f.half), f.y0, f.span); sideUp();
}

export const SHINE = 17;                    // m ahead that the light on your board reaches
const f1 = (v) => v.toFixed(1);
const HEAD = 'uniform sampler2D uLampTex;\nuniform float uLampK;\nuniform vec4 uLampBox;\nuniform vec4 uBeam;\nuniform vec2 uBeamDir;\nuniform vec3 uSunB;\n' + HEADS_HEAD;
const BODY = (wet) => `#include <lights_fragment_end>
#if defined( USE_SHADOWMAP ) || ! defined( KGROUND )
${SHADY_GLSL}
#else
const float kShady = 0.0;      // (level ground gets the least of it: Low goes without)
#endif
if (uLampK > 0.0 || kShady > 0.0${wet ? ' || uWet.x > 0.0' : ''}) {
  vec3 kLw = cameraPosition - vViewPosition * mat3(viewMatrix);            // where this pixel is in the world
  vec3 kLm = normal * mat3(viewMatrix); float kLn = kLm.y;                                // faces up, sideways or down
  if (uLampK > 0.0) {
    vec2 kLuv = (kLw.xz + uLampBox.x) * uLampBox.y;
    if (kLuv.x > 0.0 && kLuv.x < 1.0 && kLuv.y > 0.0 && kLuv.y < 1.0) {
      vec4 kLs = texture2D(uLampTex, kLuv);
      float kLup = kLw.y - (uLampBox.z + kLs.a * uLampBox.w);              // height above the ground
      float kLf = kLn > 0.0 ? mix(0.42, 1.0, kLn) : mix(0.42, 0.08, -kLn);
      reflectedLight.directDiffuse += diffuseColor.rgb * kLs.rgb * kLs.rgb * (uLampK * kLf * (1.0 - smoothstep(4.0, 8.5, kLup)));
    }
    if (uBeam.w > 0.0) {                                                     // dynamo wheels: a fan of light ahead of the board
      vec3 kBd = kLw - uBeam.xyz; float kBa = dot(kBd.xz, uBeamDir), kBs = abs(dot(kBd.xz, vec2(-uBeamDir.y, uBeamDir.x))), kBw = 0.7 + max(kBa, 0.0) * 0.5;
      reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.9, 0.68) * (uBeam.w * smoothstep(-1.4, 0.8, kBa) * (1.0 - smoothstep(kBw * 0.35, kBw, kBs)) * (1.0 - smoothstep(${f1(SHINE * 0.35)}, ${f1(SHINE)}, kBa)) / (1.0 + 0.012 * kBa * kBa) * (1.0 - smoothstep(0.8, 3.2, kBd.y)) * (kLn > 0.0 ? 1.0 : 0.6));
    }
    ${HEADS_BODY}
  } else if (kShady > 0.0) {
    ${BOUNCE_GLSL}
  }
  ${wet ? WET_BODY : ''}
}`;
// Adds the light field to a lit material (once), on top of any shader changes it already has.
export function withLamps(mat) {
  if (!mat || !(mat.isMeshStandardMaterial || (mat.userData.foliage && mat.isMeshLambertMaterial)) || mat.userData.lamps) return mat;
  mat.userData.lamps = true;
  const prev = mat.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey : null;
  const sig = own ? null : 'lamps|' + prev.toString() + JSON.stringify(mat.userData.kBase || null);
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r); withTops(sh); withSnow(sh, mat.userData.snow);
    sh.uniforms.uLampTex = LAMPS.tex; sh.uniforms.uLampK = LAMPS.k; sh.uniforms.uLampBox = LAMPS.box; sh.uniforms.uBeam = LAMPS.beam; sh.uniforms.uBeamDir = LAMPS.dir; sh.uniforms.uSunB = LAMPS.sun; shadeUniforms(sh); sh.uniforms.uHeadTex = HEADS.tex; sh.uniforms.uHeadBox = HEADS.box; sh.uniforms.uHeadY = HEADS.y0; sh.uniforms.uHeadLit = HEADS.lit;
    const wet = !!mat.isMeshStandardMaterial; if (wet) wetUniforms(sh);              // (leaves only get darker with the sky: rain.js)
    sh.fragmentShader = (sh.fragmentShader.includes('uKAO') ? '#define KGROUND\n' : '') + SHADE_HEAD + HEAD + (wet ? WET_HEAD : '') + sh.fragmentShader.replace('#include <lights_fragment_end>', BODY(wet));
  };
  mat.customProgramCacheKey = () => (own ? 'lamps|' + own.call(mat) : sig);
  return mat;
}
export function lampAll(root) {
  if (root && root.traverse) root.traverse((o) => { if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) withLamps(m); });
}

// The glow round each lamp head: one additive Points draw for all of them.
let halo = null;
function haloTex() {
  if (halo) return halo;
  const N = 64, px = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const r = Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2), f = Math.max(0, 1 - r);
    const v = Math.min(1, 0.55 * f ** 5 + 0.22 * f * f + (r < 0.07 ? 0.5 : 0)), o = (j * N + i) * 4;
    px[o] = px[o + 1] = px[o + 2] = Math.round(255 * v); px[o + 3] = 255;
  }
  halo = new THREE.DataTexture(px, N, N); halo.magFilter = halo.minFilter = THREE.LinearFilter; halo.needsUpdate = true;
  return halo;
}
export function lampHalos(heads) {
  if (!heads.length) return null;
  const pos = [], col = [];
  for (const h of heads) { pos.push(h.x, h.y, h.z); col.push(...(h.flood ? WHITE : WARM)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map: haloTex(), size: 5.5, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));   // (fog would tint the sprite's black corners)
  m.name = 'lampHalos'; m.visible = false; m.renderOrder = 3;
  return m;
}
