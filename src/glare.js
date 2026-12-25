// The sun's glow and its beams for Low and Medium, which draw no second pass over the picture (post.js: bloom and god rays, High).
// One soft disc where the sun is, laid over what stands in front of it. Its light comes only from where there is sky beside the sun:
// a dozen directions round it are looked at, one a frame, by walking through the world's heights, and the beams fan out from the
// open ones: between two houses, over a roof, never through a wall. Behind a building there is nothing, and nothing is drawn.
// Pure but for makeGlare. tests/glare.accuracy.test.js.
import * as THREE from '../vendor/three.module.min.js';

export const GLARE = { WAYS: 12, OFF: 0.045, REACH: 240, SIZE: 0.62, GAIN: 0.42, EASE: 5 };      // directions; how far from the sun they look (radians); how far they walk (m); the disc's half width (tangent); brightness; how fast it follows (1/s)
/** Does the sky show in direction (x, y, z) from (px, py, pz)? height(x, z): the ground with what stands on it */
export function open(height, px, py, pz, x, y, z, reach = GLARE.REACH) {
  if (y <= 0) return 0; const flat = Math.sqrt(x * x + z * z) || 1e-6; for (let d = 1.5; d < reach; d += 1 + d * 0.055) { const h = py + (y / flat) * d; if (h > py + 90) break; if (height(px + (x / flat) * d, pz + (z / flat) * d) > h) return 0; } return 1;
}
/** The direction number i of the ring round the sun s; the last one is the sun itself */
export function wayTo(s, i, out = [0, 0, 0]) {
  const flat = Math.hypot(s[0], s[2]) || 1e-6, rx = -s[2] / flat, rz = s[0] / flat, ux = -s[1] * s[0] / flat, uy = flat, uz = -s[1] * s[2] / flat; if (i >= GLARE.WAYS) return [...s];      // (to its right, and up)
  const a = i / GLARE.WAYS * 2 * Math.PI, c = Math.cos(a) * GLARE.OFF, q = Math.sin(a) * GLARE.OFF; for (const [k, v] of [s[0] + rx * c + ux * q, s[1] + uy * q, s[2] + rz * c + uz * q].entries()) out[k] = v; return out;
}
/** What the eye has seen of it so far: look(...) once a frame takes the next direction; ways: 0 shut .. 1 open, eased; all: how much of the sun's glow there is */
export class Sight {
  constructor() { this.now = new Float32Array(GLARE.WAYS + 1); this.ways = new Float32Array(GLARE.WAYS + 1); this.at = 0; this.fresh = true; }
  look(height, p, s, dt) {
    const n = GLARE.WAYS + 1; for (let k = this.fresh ? n : 1; k > 0; k--) { const d = wayTo(s, this.at); this.now[this.at] = open(height, p.x, p.y, p.z, d[0], d[1], d[2]); this.at = (this.at + 1) % n; }
    const e = this.fresh ? 1 : 1 - Math.exp(-dt * GLARE.EASE); this.fresh = false; for (let i = 0; i < n; i++) this.ways[i] += (this.now[i] - this.ways[i]) * e; return this.all;
  }
  get all() { let s = 0; for (let i = 0; i < GLARE.WAYS; i++) s += this.ways[i]; return 0.6 * s / GLARE.WAYS + 0.4 * this.ways[GLARE.WAYS]; }
}

/** The disc: { mesh, at(camera, sun dir, color, strength, sight) } */
export function makeGlare() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { hue: { value: new THREE.Color(1, 0.8, 0.5) }, ways: { value: new Float32Array(GLARE.WAYS) }, k: { value: 0 }, core: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 hue; uniform float ways[${GLARE.WAYS}]; uniform float k, core; varying vec2 vQ;
      void main() {
        float r = length(vQ); if (r >= 1.0) discard; float a = fract(atan(vQ.y, vQ.x) / 6.2831853 + 1.0) * ${GLARE.WAYS}.0, f = fract(a); int i = int(a) % ${GLARE.WAYS}; float w = mix(ways[i], ways[(i + 1) % ${GLARE.WAYS}], f * f * (3.0 - 2.0 * f));
        // beams: narrow, uneven, only where the sky is open; round the sun itself an even glow
        float beam = 0.72 + 0.28 * sin(a * 5.3 + 1.7) * sin(a * 2.9 + 0.6), fade = (1.0 - r) * (1.0 - r);
        float v = k * fade * (w * beam * exp(-r * 3.2) * 0.62 + core * exp(-r * 13.0) * 0.9);
        gl_FragColor = vec4(hue * v, 1.0);
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); mesh.name = 'glare'; mesh.frustumCulled = false; mesh.renderOrder = 999; mesh.visible = false;
  return { mesh, at(camera, dir, color, k, sight) {
    const e = camera.matrixWorld.elements, ahead = -(e[8] * dir.x + e[9] * dir.y + e[10] * dir.z), all = sight.all; mesh.visible = k * all > 0.01 && ahead > 0.25; if (!mesh.visible) return false;
    mesh.position.copy(dir).multiplyScalar(50).add(camera.position); mesh.quaternion.copy(camera.quaternion); mesh.scale.setScalar(50 * GLARE.SIZE); const u = mat.uniforms; u.hue.value.copy(color); u.k.value = k * GLARE.GAIN * Math.min(1, (ahead - 0.25) * 4); u.core.value = sight.ways[GLARE.WAYS]; for (let i = 0; i < GLARE.WAYS; i++) u.ways.value[i] = sight.ways[i]; return true;
  }, dispose() { mesh.geometry.dispose(); mat.dispose(); } };
}
