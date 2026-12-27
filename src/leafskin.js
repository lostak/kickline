// The skin of a treetop seen from a few steps away: leaves, laid over one another. A treetop is a plain round shape until
// you stand under it (leaves.js), and soft noise alone made it look like a camouflage net. This is one square of leaves that
// repeats: red how light each leaf is (dark down between them), green which way it is turned, blue the same for needles.
// Plain numbers, painted once (tests/leafskin.accuracy.test.js); render.js foliageMaterial lays it over the crown.
import * as THREE from '../vendor/three.module.min.js';

export const SKIN = { px: 256, m: 1.15, leaves: 620, long: [15, 23], needles: 1500 };      // pixels across; m across on a tree of the usual size; how many leaves, and half as long as they are, in pixels

export function skinPixels(N = SKIN.px) {
  let s = 20261227; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, k = N / 256, px = new Uint8Array(N * N * 4), L = new Float32Array(N * N).fill(0.05), G = new Float32Array(N * N).fill(0.5), P = new Float32Array(N * N).fill(0.08);
  // one leaf or needle: middle, half its length and width, the way it points; paint(a, b) with a from stalk (-1) to tip (1), b across
  const stroke = (cx, cy, l, w, ang, paint) => {
    const X = Math.floor(cx), Y = Math.floor(cy), c = Math.cos(ang), n = Math.sin(ang), rx = Math.ceil(Math.abs(c) * l + Math.abs(n) * w), ry = Math.ceil(Math.abs(n) * l + Math.abs(c) * w);
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const a = (x * c + y * n) / l, b = (y * c - x * n) / w; if (Math.abs(a) < 1 && Math.abs(b) < 1) paint(a, b, ((Y + y) & (N - 1)) * N + ((X + x) & (N - 1))); }
  };
  for (let i = 0; i < SKIN.leaves; i++) {
    // (the later ones lie on top, out in the light)
    const t = i / SKIN.leaves, l = (SKIN.long[0] + (SKIN.long[1] - SKIN.long[0]) * rnd()) * k, shade = (0.16 + 0.72 * t) * (0.82 + 0.36 * rnd()), turn = rnd(), fold = rnd() < 0.5 ? 1 : -1;
    stroke(rnd() * N, rnd() * N, l, l * (0.42 + 0.12 * rnd()), -Math.PI / 2 + (rnd() - 0.5) * 3.4, (a, b, o) => {
      const e = 1 - a * a, edge = e * Math.sqrt(1 / Math.sqrt(e)) * (1 - 0.28 * a), q = Math.abs(b) / (edge || 1e-6); if (q >= 1) return;
      L[o] = shade * (q > 0.86 ? 0.72 : 1) * (1 + 0.13 * Math.sign(b) * fold) * (q < 0.09 ? 1.18 : 1); G[o] = 0.5 + (turn - 0.5) * 0.9 + 0.1 * Math.sign(b);
    });
  }
  for (let i = 0; i < SKIN.needles; i++) { const t = i / SKIN.needles, l = (9 + 8 * rnd()) * k, shade = (0.14 + 0.72 * t) * (0.8 + 0.4 * rnd()); stroke(rnd() * N, rnd() * N, l, 1.5 * k, -Math.PI / 2 + (rnd() - 0.5) * 2.2, (a, b, o) => { P[o] = shade; }); }
  // half as light as can be on the whole, as the noise is: a tree doesn't change its shade as you come nearer
  const mean = (A) => { let q = 0; for (let i = 0; i < A.length; i++) q += A[i]; return q / A.length; }, kl = 0.5 / mean(L), kp = 0.5 / mean(P);
  for (let i = 0; i < N * N; i++) { px[i * 4] = Math.min(255, L[i] * kl * 255); px[i * 4 + 1] = Math.max(0, Math.min(255, G[i] * 255)); px[i * 4 + 2] = Math.min(255, P[i] * kp * 255); px[i * 4 + 3] = 255; }
  return px;
}
let tex = null;
export function skinTexture() {
  if (tex) return tex; tex = new THREE.DataTexture(skinPixels(), SKIN.px, SKIN.px, THREE.RGBAFormat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true; return tex;
}
// p: on the crown (crown space, -1 to 1), l: the same point with the tree's own place in it (vLeaf, 4.6 to the crown's half-width of about 2.6 m); wob: noise, so
// that where it goes from one side's picture to the next there is no straight seam
// (a little sharper than it comes, and with more between light and dark: a few steps off the leaves had run together into felt)
export const SHARP = 0.6, CONTRAST = 1.7;
export const SKIN_GLSL = `uniform sampler2D uSkin; uniform float uNeedles;
vec2 kSkinAt(vec3 p, vec3 l, float wob) {
  vec3 a = abs(p) + vec3(wob - 0.5, 0.0, 0.0), X = dFdx(l), Y = dFdy(l); vec2 q = a.y > max(a.x, a.z) ? l.xz : a.x > a.z ? l.zy : l.xy;
  // (how small a copy: worked out here, for the picture's own steps jump where one side goes over into the next)
  vec3 t = textureLod(uSkin, q * ${(2.6 / 4.6 / SKIN.m).toFixed(4)}, 0.5 * log2(max(max(dot(X, X), dot(Y, Y)), 1e-9)) + ${Math.log2((2.6 / 4.6 / SKIN.m) * SKIN.px * SHARP).toFixed(3)}).rgb;
  return vec2(clamp(0.5 + (mix(t.r, t.b, uNeedles) - 0.5) * ${CONTRAST.toFixed(2)}, 0.0, 1.0), t.g);
}
`;
