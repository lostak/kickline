// Draws the lights on a skyline (skyline.js): the red ones for aircraft as points, the floodlight and the lines of light as
// one mesh of quads that only add light. Two draws after dark, none by day.
import * as THREE from '../vendor/three.module.min.js';
import { AIR } from './skyline.js';

export function skyLights(lamps, quads) {
  const out = [], glow = { value: 0 }, time = { value: 0 }, px = { value: 400 };
  if (lamps.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap((l) => [l.x, l.y, l.z]), 3)); g.setAttribute('aFlash', new THREE.Float32BufferAttribute(lamps.map((l) => l.flash), 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uGlow: glow, uT: time, uPx: px }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      // (never smaller than a few pixels: a lamp is seen by its light, from much further than its size would show)
      vertexShader: `attribute float aFlash; uniform float uT, uPx, uGlow; varying float vOn;
        void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; float d = max(1.0, -p.z);
          float k = fract(uT / ${AIR.beat.toFixed(1)} + aFlash), on = aFlash > 0.0 ? (k > ${AIR.on.toFixed(3)} ? 0.0 : sin(k / ${AIR.on.toFixed(3)} * 3.14159)) : 0.75;
          vOn = on * uGlow * (0.45 + 0.55 / (1.0 + d / 500.0)); gl_PointSize = clamp(${(AIR.size * 6).toFixed(1)} * uPx * projectionMatrix[1][1] / d, uPx * 0.02, uPx * 0.16) * (on > 0.0 ? 1.0 : 0.0); }`,
      fragmentShader: `varying float vOn; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0 || vOn < 0.01) discard; float halo = (1.0 - r) * (1.0 - r), core = smoothstep(0.32, 0.12, r);
          gl_FragColor = vec4((vec3(1.0, 0.05, 0.02) * halo * 0.7 + vec3(2.2, 0.5, 0.3) * core) * vOn, 1.0); }`,
    });
    const P = new THREE.Points(g, m); P.name = 'airLamps'; out.push(P);
  }
  if (quads.length) {
    const pos = [], col = [], idx = []; for (const q of quads) { const o = pos.length / 3; for (const p of q.p) pos.push(...p); for (const c of q.c) col.push(...c); for (let i = 2; i < q.p.length; i++) idx.push(o, o + i - 1, o + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const M = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); M.name = 'towerLight'; out.push(M);
  }
  for (const o of out) { o.visible = false; o.userData.live = true; o.renderOrder = 2; o.castShadow = o.receiveShadow = false; }
  // k: 0 by day .. 1 at night
  return { all: out, set(k, t, h) { for (const o of out) { o.visible = k > 0.03; if (o.isMesh) o.material.color.setScalar(k); } glow.value = k; time.value = t % (AIR.beat * 500); px.value = h; } };
}
