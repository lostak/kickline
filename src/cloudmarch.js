// Clouds with a body: ray marched. A ray for every bit of sky goes up through a deck of clouds DECK.THICK m deep and adds up what is in its way, and
// from each step another goes toward the sun to see how much of its light gets there: so they have lit tops, gray undersides, edges that shine when the
// sun is behind them and gaps you see deeper ones through. Doing that for every dot of sky in every frame takes a big graphics card. But clouds
// change slowly: here the whole sky is marched into one round picture (MAP), a few small tiles a frame, and the sky dome only reads it. When the clouds
// have moved on enough to be seen from another side, or the sun has, the next one is marched the same way and the old one fades into it.
// Where there are clouds is what clouds.js has painted already, so they take over from the flat ones without a jump.
import * as THREE from '../vendor/three.module.min.js';
import { NOISE3, noiseTexture } from './noise.js';
import { DRIFT, HALF } from './clouds.js';

export const DECK = { BASE: 1400, THICK: 850, THIN: 0.011 };            // m: how high the undersides are, how deep the deck; how much light a meter of it stops
export const MAP = { low: 640, medium: 1024, high: 1536 };              // its size
export const MARCH = { TILE: 64, PER: { low: 0.5, medium: 1, high: 1 }, FIRST: 2, LAST: 0.2, TURN: 0.035, COVER: 0.02, FADE: 4 };      // tiles a frame (one every other frame on Low), times FIRST until there are any; how far they drift (uv), how far the sun turns (radians) and how much the cover changes before the next; s of fading
const UV = 0.9, LIFT = 0.12;                                            // the sky laid out flat: uv = xz / (y + LIFT) * UV (render.js)
export const FAR = 0.93;                                                // the rim of what is marched, of the map's half

/** From the sky laid out flat, from where it was marched (q), to the map (-1 to 1): round, with as many dots for a degree at the horizon as overhead */
export function toMap(x, y) { const r = Math.hypot(x, y) / UV, k = 1 / (UV * (1 + Math.sqrt(1 + r * r))); return [x * k, y * k]; }
export function fromMap(x, y) { const k = 2 * UV / (1 - x * x - y * y); return [x * k, y * k]; }
/** How high the sky is (0 to 1) at q */
export function upAt(x, y) { const k = (x * x + y * y) / (UV * UV); return (-LIFT * k + Math.sqrt(1 + k * (1 - LIFT * LIFT))) / (1 + k); }
/** The tiles that have any sky in them, from overhead outward */
export function tilesOf(size, tile = MARCH.TILE) {
  const n = Math.ceil(size / tile), out = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const near = (k) => { const a = k * tile / size * 2 - 1, b = Math.min(1, (k + 1) * tile / size * 2 - 1); return a > 0 ? a : b < 0 ? -b : 0; }, d = Math.hypot(near(i), near(j)); if (d < FAR) out.push([i * tile, j * tile, d]);
  } return out.sort((a, b) => a[2] - b[2]);
}
/** How much cloud there has to be for one, as in the sky's own shader */
export const fromOf = (cloud) => 0.55 - Math.min(cloud, 1) * 0.18;

const F = (v) => v.toFixed(5);
/** For the sky's shader: what was marched, at uv. rgb: r the sun's light that comes out of it, g the sky's; a: how much it hides */
export const VOLUME_GLSL = `uniform sampler2D uVolA; uniform sampler2D uVolB; uniform vec2 uVolAtA; uniform vec2 uVolAtB; uniform vec2 uVolK;
        vec2 kToMap(vec2 q) { float r = length(q) / ${F(UV)}; return q / (${F(UV)} * (1.0 + sqrt(1.0 + r * r))) * 0.5 + 0.5; }
        vec4 kVolume(vec2 uv) { if (uVolK.y <= 0.0) return textureLod(uVolA, kToMap(uv - uVolAtA), 0.0); vec4 b = textureLod(uVolB, kToMap(uv - uVolAtB), 0.0); return uVolK.y >= 1.0 ? b : mix(textureLod(uVolA, kToMap(uv - uVolAtA), 0.0), b, uVolK.y); }`;

const FRAG = `varying vec2 vQ; uniform vec2 at; uniform sampler2D cover; uniform vec2 coverAt; uniform vec3 sun; uniform float from; uniform float steps; ${NOISE3}
float body(vec3 p, bool fine) {                                         // p: m, y above the undersides, xz with the clouds
  float a = p.y / ${F(DECK.THICK)}; if (a <= 0.0 || a >= 1.0) return 0.0;
  float d = textureLod(cover, (p.xz * ${F(UV / DECK.BASE)} - coverAt) / ${F(2 * HALF)} + 0.5, 0.0).r, c = smoothstep(from, from + 0.3, d);
  if (c <= 0.0) return 0.0;
  float h = a / (0.22 + 0.78 * c); if (h >= 1.0) return 0.0;             // more of it stands higher
  float s = c * smoothstep(0.0, 0.16, h) * (1.0 - h * h) * 1.5;
  float n = kN3(p / 230.0) * 0.6 + kN3(p / 97.0 + 31.0) * 0.4; if (fine) n = n * 0.72 + 0.28 * kN3(p / 41.0 + 7.0);
  return clamp((s - (1.0 - n) * (0.55 + 0.35 * h)) * 2.4, 0.0, 1.0);     // eaten into from outside, tops more than undersides
}
void main() {
  float rr = dot(vQ, vQ); gl_FragColor = vec4(0.0); if (rr > ${F(FAR * FAR)}) return;
  vec2 q = vQ * ${F(2 * UV)} / (1.0 - rr), lean = q * ${F(1 / UV)};      // m to the side for each m up
  float ds = ${F(DECK.THICK)} / steps * sqrt(1.0 + dot(lean, lean)), through = 1.0, lit = 0.0, sky = 0.0, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 toSun = normalize(vec3(sun.x, max(sun.y, 0.1), sun.z));
  for (float i = 0.0; i < steps; i += 1.0) {
    float y = (i + j) / steps * ${F(DECK.THICK)}; vec3 p = vec3((lean * (${F(DECK.BASE)} + y) + at * ${F(DECK.BASE / UV)}), y).xzy;
    float d = body(p, true); if (d <= 0.0) continue;
    float deep = 0.0, l = 45.0, was = 0.0; for (int k = 0; k < 5; k++) { deep += body(p + toSun * (was + l * 0.5), false) * l; was += l; l *= 1.75; }
    deep *= ${F(DECK.THIN)}; float a = 1.0 - exp(-d * ${F(DECK.THIN)} * ds), got = through * a;
    lit += got * (0.62 * exp(-deep) + 0.38 * exp(-deep * 0.22)) * (1.0 - 0.45 * exp(-d * 5.0));      // (light that has bounced about in it goes deeper than what comes straight)
    sky += got * (0.35 + 0.65 * p.y / ${F(DECK.THICK)}); through *= 1.0 - a; if (through < 0.02) { through = 0.0; break; }
  }
  gl_FragColor = vec4(lit, sky, 0.0, 1.0 - through);
}`;

export class CloudMarch {
  constructor(tier) {
    this.size = MAP[tier] || MAP.low; this.per = MARCH.PER[tier] || 1; this.tier = tier; this.tiles = tilesOf(this.size);
    const t = () => { const r = new THREE.WebGLRenderTarget(this.size, this.size, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); r.scissorTest = true; return r; };
    this.maps = [t(), t()]; this.shown = -1; this.next = -1; this.step = 0; this.of = null; this.owed = 0;
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uKNoise: { value: noiseTexture() }, at: { value: new THREE.Vector2() }, cover: { value: null }, coverAt: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector3() }, from: { value: 0.5 }, steps: { value: tier === 'high' ? 40 : 28 } },
      vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAG });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
  }
  /** Is another one needed? */
  due(u) {
    const o = this.of; if (!o) return true; const t = u.time.value;
    return Math.abs(t * DRIFT[0] - o.x) > MARCH.LAST || Math.abs(t * DRIFT[1] - o.y) > MARCH.LAST || o.sun.angleTo(u.sunDir.value) > MARCH.TURN || Math.abs(fromOf(u.cloud.value) - o.from) > MARCH.COVER;
  }
  /** Once a frame. u: the sky's uniforms, with the flat clouds painted */
  tend(renderer, u, dt) {
    const K = u.uVolK.value; if (this.shown >= 0) { K.x = Math.min(1, K.x + dt / MARCH.FADE); K.y += Math.sign(this.shown - K.y) * Math.min(Math.abs(this.shown - K.y), dt / MARCH.FADE); }
    if (!this.ready) { if (this.ready === undefined) { this.ready = false; const was = renderer.getRenderTarget(); renderer.setRenderTarget(this.maps[0]); const p = renderer.compileAsync ? renderer.compileAsync(this.scene, this.cam) : Promise.resolve(); renderer.setRenderTarget(was); p.then(() => { this.ready = true; }); } return false; }
    if (this.next < 0) {
      if (!this.due(u) || (this.shown >= 0 && K.y !== this.shown)) return false;      // (one still fades in: its other half is in use)
      const x = u.time.value * DRIFT[0], y = u.time.value * DRIFT[1], m = this.mat.uniforms; this.next = this.shown === 0 ? 1 : 0; this.step = 0;
      this.of = { x, y, sun: u.sunDir.value.clone(), from: fromOf(u.cloud.value) }; m.at.value.set(x, y); m.sun.value.copy(this.of.sun); m.from.value = this.of.from;
      m.cover.value = u.uClouds.value; m.coverAt.value.set(u.uCloudsAt.value.x, u.uCloudsAt.value.y);
    }
    const t = this.maps[this.next], was = renderer.getRenderTarget(), clear = renderer.autoClear, n = Math.floor(this.owed += this.per * (this.shown < 0 ? MARCH.FIRST : 1)); this.owed -= n; renderer.autoClear = false;
    for (let i = 0; i < n && this.step < this.tiles.length; i++) { const q = this.tiles[this.step++]; t.scissor.set(q[0], q[1], MARCH.TILE, MARCH.TILE); renderer.setRenderTarget(t); renderer.render(this.scene, this.cam); }
    renderer.setRenderTarget(was); renderer.autoClear = clear;
    if (this.step >= this.tiles.length) {
      const b = this.next === 1; u[b ? 'uVolB' : 'uVolA'].value = t.texture; u[b ? 'uVolAtB' : 'uVolAtA'].value.set(this.of.x, this.of.y); if (this.shown < 0) K.set(0, this.next); this.shown = this.next; this.next = -1;
    }
    return true;
  }
  dispose() { for (const t of this.maps) t.dispose(); this.mat.dispose(); this.quad.geometry.dispose(); }
}
