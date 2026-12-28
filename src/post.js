// Post-processing for High quality: soft bloom (sun glow, lit windows, glowing gear) plus a gentle
// grade (a touch of saturation and a vignette). Core three.js only, no addons: the scene renders
// into an HDR target, bright parts are blurred at a quarter and a sixteenth of the resolution, and one composite
// pass adds them back before tone mapping. Off on Medium and Low, where it would cost frames.
import * as THREE from '../vendor/three.module.min.js';
import { NOTHING } from './airlight.js';
import { RAYS, RAY_FRAG, rayStrength } from './rays.js';
import { SPECK_GLSL } from './speck.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const BRIGHT = `uniform sampler2D tex; uniform float th; varying vec2 vUv; ${SPECK_GLSL}
void main() { vec3 c = sound(texture2D(tex, vUv).rgb); float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor = vec4(c * smoothstep(th, th * 1.8, l), 1.0); }`;

// Five reads: a pixel and two either side of it (a row or a column of nine, two at a time), or with FOUR the four round a
// corner, which makes one pixel of four by four. One shader for both: every one more is a wait before the first picture.
const BLUR = `uniform sampler2D tex; uniform vec2 dir; uniform vec2 far; uniform vec3 w; varying vec2 vUv;
void main() { vec3 s = texture2D(tex, vUv).rgb * w.x;
  s += (texture2D(tex, vUv + dir).rgb + texture2D(tex, vUv - dir).rgb) * w.y;
  s += (texture2D(tex, vUv + far).rgb + texture2D(tex, vUv - far).rgb) * w.z;
  gl_FragColor = vec4(s, 1.0); }`;
export const NINE = { near: 1.3846, far: 3.2308, w: [0.2270, 0.3162, 0.0703] }, FOUR = [0, 0.25, 0.25];

// The scene may be drawn at fewer pixels than the canvas has (Post.scale, from perf.js rungs): nearly all of a
// frame's cost goes with their number. It is brought up to size with a sharpened cubic in five reads (the
// texture unit blends), on colours pressed into 0..1 so a bright sky doesn't bleed over a dark rail, and kept
// within what was read so that no edge rings. Same method as Dirtline's. TENSION 0.5 is Catmull-Rom; more is crisper.
export const UPSCALE = { TENSION: 0.72, MOST: 1.5 };          // MOST: the canvas is at most this much finer than the scene
export const cubicWeights = (f, a = UPSCALE.TENSION) => [-a * f + 2 * a * f * f - a * f ** 3, 1 + (a - 3) * f * f + (2 - a) * f ** 3, a * f + (3 - 2 * a) * f * f + (a - 2) * f ** 3, -a * f * f + a * f ** 3];
const SCENE_AT = `uniform vec3 res; ${SPECK_GLSL}
vec3 press(vec3 c) { c = sound(c); return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 sceneAt(vec2 at) {
  if (res.z > 0.5) return sound(texture2D(tex, at).rgb);             // drawn at the canvas's own size
  vec2 p = at * res.xy, q = floor(p - 0.5) + 0.5, f = p - q; const float a = ${UPSCALE.TENSION.toFixed(3)};
  vec2 w0 = f * (-a + f * (2.0 * a - a * f)), w1 = 1.0 + f * f * (a - 3.0 + (2.0 - a) * f), w2 = f * (a + f * (3.0 - 2.0 * a + (a - 2.0) * f)), w3 = f * f * a * (f - 1.0), w = w1 + w2;
  vec2 t0 = (q - 1.0) / res.xy, t1 = (q + w2 / w) / res.xy, t3 = (q + 2.0) / res.xy;
  vec3 m = press(texture2D(tex, t1).rgb), n = press(texture2D(tex, vec2(t1.x, t0.y)).rgb), s = press(texture2D(tex, vec2(t1.x, t3.y)).rgb), l = press(texture2D(tex, vec2(t0.x, t1.y)).rgb), r = press(texture2D(tex, vec2(t3.x, t1.y)).rgb);
  float wm = w.x * w.y, wn = w.x * w0.y, ws = w.x * w3.y, wl = w0.x * w.y, wr = w3.x * w.y;
  vec3 c = (m * wm + n * wn + s * ws + l * wl + r * wr) / (wm + wn + ws + wl + wr);
  c = clamp(c, min(m, min(min(n, s), min(l, r))), max(m, max(max(n, s), max(l, r))));
  return c / max(1.0 - max(c.r, max(c.g, c.b)), 0.002);
}`;
// A device that can't hold 60 also gets a scene picture of half the bytes (11 bits of red and green, 10 of blue,
// no alpha). Colours are cut off, not rounded, on their way in: the average half step lost is given back here.
export const ROUND = [6, 6, 5].map((bits) => 1 + 0.5 / 2 ** bits * Math.LN2);
export function canPack(renderer) {
  try { const gl = renderer.getContext(); if (!renderer.extensions.has('EXT_color_buffer_float')) return false; return Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES) || []).includes(4); } catch (e) { return false; }
}
const PACKED = { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, internalFormat: 'R11F_G11F_B10F' }, FULL = { format: THREE.RGBAFormat, type: THREE.HalfFloatType, internalFormat: null };

const COMPOSITE = `uniform sampler2D tex; uniform sampler2D b1; uniform sampler2D b2; uniform float strength; uniform float sat; uniform float vig; uniform vec3 gain; uniform sampler2D rays; uniform vec3 rayCol; uniform vec3 airCol; uniform float airLamps;
varying vec2 vUv;
${SCENE_AT}
void main() {
  vec3 c = sceneAt(vUv) * gain; if (strength > 0.0) c += (texture2D(b1, vUv).rgb * 0.6 + texture2D(b2, vUv).rgb * 0.8) * strength;
  if (airLamps > 0.0) c += texture2D(rays, vUv).rgb; else if (rayCol.r + airCol.r > 0.0) { vec2 s = texture2D(rays, vUv).rg; c += s.r * rayCol + s.g * airCol; }      // god rays (rays.js) and the light in the air (airlight.js)
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, sat), 0.0);
  vec2 d = vUv - 0.5; c *= 1.0 - vig * smoothstep(0.35, 0.85, length(d * vec2(1.15, 1.0)));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// can this GPU render into half-float targets? (WebGL2 needs EXT_color_buffer_float or _half_float)
export function canPost(renderer) {
  const e = renderer && renderer.extensions;
  if (!e || !e.has) return false;
  return !!(e.has('EXT_color_buffer_float') || e.has('EXT_color_buffer_half_float'));
}

// bloom threshold / strength / saturation per mood (golden: the low sun and warm highlights bloom)
export const POST_MOODS = {
  day: { th: 4.5, strength: 0.16, sat: 1.08 },
  golden: { th: 2.2, strength: 0.3, sat: 1.14 },
  dusk: { th: 1.1, strength: 0.45, sat: 1.12 },
  night: { th: 0.9, strength: 0.55, sat: 1.1 },
  dark: { th: 0.9, strength: 0.55, sat: 1.06 },
};

export class Post {
  constructor(renderer) {
    this.r = renderer;
    // half-float targets can only be drawn into with a float colour-buffer extension; without one the
    // framebuffer is incomplete and the whole picture comes out black (seen on Android WebView/ANGLE).
    // Throwing here leaves the scene without bloom instead (render.js catches it).
    if (!canPost(renderer)) throw new Error('no float colour buffers');
    const opt = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    // only the colour is read after the scene pass: resolving the MSAA depth too cost ~2.3 ms a
    // frame on an Intel iGPU (measured with GPU timer queries) and changed no pixel
    this.main.resolveDepthBuffer = false; this.main.resolveStencilBuffer = false;
    this.a1 = new THREE.WebGLRenderTarget(1, 1, opt); this.c1 = new THREE.WebGLRenderTarget(1, 1, opt);
    this.a2 = new THREE.WebGLRenderTarget(1, 1, opt); this.c2 = new THREE.WebGLRenderTarget(1, 1, opt);
    const mk = (fs, u, tm = false) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: tm });
    this.bright = mk(BRIGHT, { tex: { value: null }, th: { value: 1.6 } });
    this.blur = mk(BLUR, { tex: { value: null }, dir: { value: new THREE.Vector2() }, far: { value: new THREE.Vector2() }, w: { value: new THREE.Vector3() } });
    this.comp = mk(COMPOSITE, { tex: { value: null }, b1: { value: null }, b2: { value: null }, strength: { value: 0.35 }, sat: { value: 1.08 }, vig: { value: 0.22 }, res: { value: new THREE.Vector3(1, 1, 1) }, gain: { value: new THREE.Vector3(1, 1, 1) }, rays: { value: null }, rayCol: { value: new THREE.Vector3() }, airCol: { value: new THREE.Vector3() }, airLamps: { value: 0 } }, true);
    this.ray = mk(RAY_FRAG, { tex: { value: null }, sun: { value: new THREE.Vector2() }, aspect: { value: 1 }, on: { value: 1 }, uAirTex: { value: NOTHING }, uAirLamps: { value: NOTHING }, uAirBox: { value: new THREE.Vector4(1, 0, 0, 0) }, uAirLampBox: { value: new THREE.Vector4(1, 0, 0, 0) }, uAirK: { value: new THREE.Vector3() }, uAirSun: { value: new THREE.Vector3(0, 1, 0) }, uAirEye: { value: new THREE.Vector3() }, uAirAhead: { value: new THREE.Vector3() }, uAirView: { value: new THREE.Matrix4() } }); this.s1 = new THREE.WebGLRenderTarget(1, 1, opt); this.s8 = new THREE.WebGLRenderTarget(1, 1, opt); this.c8 = new THREE.WebGLRenderTarget(1, 1, opt);
    // what the rays come from, told by render.js: which way, how strong, what color
    this.sun = { dir: new THREE.Vector3(0, 1, 0), k: 0, color: new THREE.Color(1, 1, 1) }; this.rays = true; this.v = new THREE.Vector3();
    this.air = { tex: null, half: 1, k: 0, color: new THREE.Color(1, 1, 1), lamps: 0, lampTex: null, lampBox: null };      // the light in the air: what it goes by, how strong the sun's is and in what color, and the lamps' (render.js lightAir)
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bright);
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad);
    this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.size = new THREE.Vector2(); this.w = 0; this.h = 0;
    this.scale = 1; this.bloom = true; this.grade = true; this.mood = null;
  }
  // edge smoothing: 4 samples a pixel, or 2 on a device that needs the time (perf.js rungs), and then packed too
  setSamples(n, packed = false) {
    const m = this.main; packed = packed && canPack(this.r);
    if (m.samples === n && !!this.packed === packed) return;
    m.dispose(); m.samples = n; this.packed = packed;
    Object.assign(m.texture, packed ? PACKED : FULL);
    this.comp.uniforms.gain.value.set(...(packed ? ROUND : [1, 1, 1]));
  }
  // bloom: the glow passes. grade: High's own colours; off = the plain picture (Medium, Low) with its edges smoothed here
  use({ scale = 1, bloom = true, grade = true, rays = bloom } = {}) { this.scale = scale; this.bloom = bloom; this.grade = grade; this.rays = rays; this.setMood(this.mood); }
  setMood(m) {
    // day: only the sun and hot highlights bloom; dusk: windows and glowing gear do too
    this.mood = m;
    const k = POST_MOODS[m] || POST_MOODS.dusk, u = this.comp.uniforms;
    this.bright.uniforms.th.value = k.th;
    u.strength.value = this.bloom ? k.strength : 0;
    u.sat.value = this.grade ? k.sat : 1; u.vig.value = this.grade ? 0.22 : 0;
  }
  // the passes' own shaders, one at a time (swap.js), or all ahead of the first frame
  makers() { return [this.bright, this.blur, this.ray, this.comp].map((m) => () => { const R = this.r, was = R.getRenderTarget(); this.quad.material = m; R.setRenderTarget(m === this.comp ? null : this.a1); try { R.compile(this.qs, this.qc); } finally { R.setRenderTarget(was); } return m; }); }
  warm() { for (const f of this.makers()) f(); }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }
  render(scene, camera) {
    const r = this.r;
    r.getDrawingBufferSize(this.size);
    const w = Math.max(1, Math.round(this.size.x * this.scale)), h = Math.max(1, Math.round(this.size.y * this.scale));
    this.comp.uniforms.res.value.set(w, h, w === this.size.x && h === this.size.y ? 1 : 0);
    if (w !== this.w || h !== this.h) {
      this.w = w; this.h = h; this.main.setSize(w, h);
      const w4 = Math.max(1, w >> 2), h4 = Math.max(1, h >> 2), w16 = Math.max(1, w >> 4), h16 = Math.max(1, h >> 4);
      this.a1.setSize(w4, h4); this.c1.setSize(w4, h4); this.a2.setSize(w16, h16); this.c2.setSize(w16, h16); this.s1.setSize(w4, h4); this.s8.setSize(Math.max(1, w >> 3), Math.max(1, h >> 3)); this.c8.setSize(Math.max(1, w >> 3), Math.max(1, h >> 3));
    }
    r.setRenderTarget(this.main); r.render(scene, camera);
    if (this.bloom) this.glow();
    this.stream(camera, w / h);
    const cu = this.comp.uniforms; cu.tex.value = this.main.texture; cu.b1.value = this.a1.texture; cu.b2.value = this.a2.texture;
    this.pass(this.comp, null);
  }
  // the god rays, if the sun is ahead: walked at a quarter of the size, then each pixel with its neighbors
  stream(camera, aspect) {
    const s = this.sun, u = this.comp.uniforms, p = this.v; let k = 0;
    if (this.rays && s.k > 0) { const e = camera.matrixWorld.elements, ahead = -(e[8] * s.dir.x + e[9] * s.dir.y + e[10] * s.dir.z); if (ahead > 0) { p.copy(s.dir).multiplyScalar(1000).add(camera.position).project(camera); p.x = p.x / 2 + 0.5; p.y = p.y / 2 + 0.5; k = rayStrength(p.x, p.y, ahead, s.k); } }
    this.rayNow = k; const A = this.air, day = this.rays && A.tex && !(A.lamps > 0) ? A.k : 0, night = this.rays && A.tex && A.lampTex ? A.lamps : 0; if (night > 0) k = 0; u.airLamps.value = night > 0 ? 1 : 0; if (k < 0.01) { k = 0; u.rayCol.value.set(0, 0, 0); } if (!(day > 0)) u.airCol.value.set(0, 0, 0);
    if (!k && !(day > 0) && !(night > 0)) { u.rays.value = null; return; }
    const q = this.ray.uniforms; q.on.value = k > 0 ? 1 : 0; q.uAirK.value.set(day > 0 ? 1 : 0, night, day > 0 || night > 0 ? 1 : 0);
    if (q.uAirK.value.z) { q.uAirTex.value = A.tex; q.uAirBox.value.set(A.half, 0.5 / A.half, 0, 0); q.uAirSun.value.copy(s.dir); q.uAirEye.value.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(q.uAirAhead.value); q.uAirView.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); if (night > 0) { q.uAirLamps.value = A.lampTex; q.uAirLampBox.value.copy(A.lampBox); } }
    this.ray.uniforms.tex.value = this.main.texture; this.ray.uniforms.sun.value.set(p.x, p.y); this.ray.uniforms.aspect.value = aspect; // (the air alone is soft: an eighth of the size will do, a quarter of the work)
    const to = k ? this.s1 : this.s8, by = k ? this.c1 : this.c8; this.pass(this.ray, to); this.spread(to, by, 1, 0); this.spread(by, to, 0, 1);
    u.rays.value = to.texture; if (k) u.rayCol.value.set(s.color.r, s.color.g, s.color.b).multiplyScalar(k * RAYS.GAIN); if (day > 0) u.airCol.value.set(A.color.r, A.color.g, A.color.b).multiplyScalar(day);
  }
  spread(from, to, x, y, w = NINE.w) {
    const u = this.blur.uniforms, px = x / from.width, py = y / from.height, box = w === FOUR; u.tex.value = from.texture; u.w.value.set(...w);
    u.dir.value.set(px, py).multiplyScalar(box ? 1 : NINE.near); u.far.value.set(px, box ? -py : py).multiplyScalar(box ? 1 : NINE.far); this.pass(this.blur, to);
  }
  glow() {
    this.bright.uniforms.tex.value = this.main.texture; this.pass(this.bright, this.a1);
    this.spread(this.a1, this.c1, 1, 0); this.spread(this.c1, this.a1, 0, 1);
    // the wide glow at a sixteenth, a pixel at a time: at an eighth, two pixels at a time, a bright window's came out in squares
    this.spread(this.a1, this.a2, 1, 1, FOUR);
    this.spread(this.a2, this.c2, 1, 0); this.spread(this.c2, this.a2, 0, 1);
  }
  dispose() { for (const t of [this.main, this.a1, this.c1, this.a2, this.c2, this.s1, this.s8, this.c8]) t.dispose(); for (const m of [this.bright, this.blur, this.ray, this.comp]) m.dispose(); this.quad.geometry.dispose(); }
}
