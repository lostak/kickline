// Post-processing for High quality: soft bloom (sun glow, lit windows, glowing gear) plus a gentle
// grade (a touch of saturation and a vignette). Core three.js only, no addons: the scene renders
// into an HDR target, bright parts are blurred at quarter and eighth resolution, and one composite
// pass adds them back before tone mapping. Off on Medium and Low, where it would cost frames.
import * as THREE from '../vendor/three.module.min.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const BRIGHT = `uniform sampler2D tex; uniform float th; varying vec2 vUv;
void main() { vec3 c = texture2D(tex, vUv).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor = vec4(c * smoothstep(th, th * 1.8, l), 1.0); }`;

const BLUR = `uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
void main() { vec3 s = texture2D(tex, vUv).rgb * 0.2270;
  s += (texture2D(tex, vUv + dir * 1.3846).rgb + texture2D(tex, vUv - dir * 1.3846).rgb) * 0.3162;
  s += (texture2D(tex, vUv + dir * 3.2308).rgb + texture2D(tex, vUv - dir * 3.2308).rgb) * 0.0703;
  gl_FragColor = vec4(s, 1.0); }`;

const COMPOSITE = `uniform sampler2D tex; uniform sampler2D b1; uniform sampler2D b2; uniform float strength; uniform float sat; uniform float vig;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tex, vUv).rgb + (texture2D(b1, vUv).rgb * 0.6 + texture2D(b2, vUv).rgb * 0.8) * strength;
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
    this.blur = mk(BLUR, { tex: { value: null }, dir: { value: new THREE.Vector2() } });
    this.comp = mk(COMPOSITE, { tex: { value: null }, b1: { value: null }, b2: { value: null }, strength: { value: 0.35 }, sat: { value: 1.08 }, vig: { value: 0.22 } }, true);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bright);
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad);
    this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.size = new THREE.Vector2(); this.w = 0; this.h = 0;
  }
  // edge smoothing: 4 samples a pixel, or 2 on a device that needs the time (perf.js rungs)
  setSamples(n) { if (this.main.samples !== n) { this.main.dispose(); this.main.samples = n; } }
  setMood(m) {
    // day: only the sun and hot highlights bloom; dusk: windows and glowing gear do too
    const k = POST_MOODS[m] || POST_MOODS.dusk;
    this.bright.uniforms.th.value = k.th;
    this.comp.uniforms.strength.value = k.strength;
    this.comp.uniforms.sat.value = k.sat;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }
  render(scene, camera) {
    const r = this.r;
    r.getDrawingBufferSize(this.size);
    const w = Math.max(1, this.size.x | 0), h = Math.max(1, this.size.y | 0);
    if (w !== this.w || h !== this.h) {
      this.w = w; this.h = h; this.main.setSize(w, h);
      const w4 = Math.max(1, w >> 2), h4 = Math.max(1, h >> 2), w8 = Math.max(1, w >> 3), h8 = Math.max(1, h >> 3);
      this.a1.setSize(w4, h4); this.c1.setSize(w4, h4); this.a2.setSize(w8, h8); this.c2.setSize(w8, h8);
    }
    r.setRenderTarget(this.main); r.render(scene, camera);
    this.bright.uniforms.tex.value = this.main.texture; this.pass(this.bright, this.a1);
    const bl = this.blur.uniforms;
    bl.tex.value = this.a1.texture; bl.dir.value.set(1 / this.a1.width, 0); this.pass(this.blur, this.c1);
    bl.tex.value = this.c1.texture; bl.dir.value.set(0, 1 / this.a1.height); this.pass(this.blur, this.a1);
    bl.tex.value = this.a1.texture; bl.dir.value.set(2 / this.a2.width, 0); this.pass(this.blur, this.a2);
    bl.tex.value = this.a2.texture; bl.dir.value.set(0, 2 / this.a2.height); this.pass(this.blur, this.c2);
    const cu = this.comp.uniforms; cu.tex.value = this.main.texture; cu.b1.value = this.a1.texture; cu.b2.value = this.c2.texture;
    this.pass(this.comp, null);
  }
  dispose() { for (const t of [this.main, this.a1, this.c1, this.a2, this.c2]) t.dispose(); for (const m of [this.bright, this.blur, this.comp]) m.dispose(); this.quad.geometry.dispose(); }
}
