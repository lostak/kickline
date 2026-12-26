// The shapes of the clouds, painted once: they drift, but never change, and working their five layers of noise out for
// every bit of sky in every frame cost more than a street of houses. Painted some moments after you are in (render.js
// hearths) and again when they have drifted out of the picture; until then, and if it can't be, the sky works them out.
import * as THREE from '../vendor/three.module.min.js';
import { NOISE2, noiseTexture } from './noise.js';

// the sky is laid out flat over you (uv), EDGE of it to the horizon on every side
export const DRIFT = [0.004, 0.002], EDGE = 0.9 / 0.12, ROOM = 1.5, HALF = EDGE + ROOM;      // DRIFT: a second, along both ways; ROOM: how far they may drift before they are painted again
export const SIZE = { low: 1024, medium: 1024, high: 2048 };
const FBM = 'float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * kN(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }';
// (needs kN, noise.js; uCloudsAt: the middle of what is painted, and 1 when it is)
export const CLOUD_GLSL = `uniform sampler2D uClouds; uniform vec3 uCloudsAt; ${FBM}
        float kClouds(vec2 uv) { if (uCloudsAt.z > 0.0) return textureLod(uClouds, (uv - uCloudsAt.xy) / ${(2 * HALF).toFixed(4)} + 0.5, 0.0).r; return fbm(uv); }`;

/** Do they have to be painted (again)? at: uCloudsAt, time: the sky's clock */
export const due = (at, time) => !at.z || Math.abs(time * DRIFT[0] - at.x) > ROOM || Math.abs(time * DRIFT[1] - at.y) > ROOM;

export class Clouds {
  constructor(size) {
    this.target = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.mat = new THREE.ShaderMaterial({ uniforms: { uKNoise: { value: noiseTexture() }, at: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vQ; uniform vec2 at; ${NOISE2} ${FBM} void main() { gl_FragColor = vec4(fbm(at + vQ * ${HALF.toFixed(4)}), 0.0, 0.0, 1.0); }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
  }
  // u: the sky's uniforms. Its shader is built beside the game first, where the device can
  paint(renderer, u) {
    if (!this.ready) { if (this.ready === undefined) { this.ready = false; const was = renderer.getRenderTarget(); renderer.setRenderTarget(this.target); const p = renderer.compileAsync ? renderer.compileAsync(this.scene, this.cam) : Promise.resolve(); renderer.setRenderTarget(was); p.then(() => { this.ready = true; }); } return; }
    const x = u.time.value * DRIFT[0], y = u.time.value * DRIFT[1], was = renderer.getRenderTarget(); this.mat.uniforms.at.value.set(x, y);
    renderer.setRenderTarget(this.target); renderer.render(this.scene, this.cam); renderer.setRenderTarget(was); u.uClouds.value = this.target.texture; u.uCloudsAt.value.set(x, y, 1);
  }
  dispose() { this.target.dispose(); this.mat.dispose(); this.quad.geometry.dispose(); }
}
