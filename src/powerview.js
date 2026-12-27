// Draws the power poles and wires of powerlines.js: the poles as plain shapes for the town's trim, the wires as one mesh of
// ribbons that always face you and are never thinner than a pixel; what is missing to a pixel they give up in strength,
// so a far wire fades instead of crawling.
import * as THREE from '../vendor/three.module.min.js';
import { quad } from './trim.js';
import { POLE, WIRES, sagOf, hang } from './powerlines.js';

const TIMBER = [0.115, 0.082, 0.055], BEAM = [0.16, 0.125, 0.09], STONE = [0.33, 0.325, 0.31], STEEL = [0.27, 0.275, 0.28], CAN = [0.27, 0.29, 0.29], POT = [0.30, 0.13, 0.07];
/** One pole's shapes into T (trim.js), its foot at height y; turned so that its lamp arm points along (ax, az); arm: { h, out } of the lamp on it; low: fewer sides, no braces */
export function poleShape(T, p, y, arm = null, low = false) {
  const WOOD = p.stone ? STONE : TIMBER, PALE = p.stone ? STEEL : BEAM, { ax, az } = p, at = (u, v, h) => [p.x + ax * u - az * v, y + h, p.z + az * u + ax * v], dir = (u, v, h) => [ax * u - az * v, h, az * u + ax * v];
  const round = (u0, v0, y0, y1, r0, r1, n, col, lid) => {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, m = (a + b) / 2, P = (q, r, h) => at(u0 + Math.cos(q) * r, v0 + Math.sin(q) * r, h); quad(T, [P(a, r0, y0), P(a, r1, y1), P(b, r1, y1), P(b, r0, y0)], dir(Math.cos(m), Math.sin(m), 0), col); if (lid && i % 2 === 0) quad(T, [at(u0, v0, y1), P(b + 6.2832 / n, r1, y1), P(b, r1, y1), P(a, r1, y1)], [0, 1, 0], col); }
  };
  const bar = (u0, u1, v, h0, h1, w, t, col) => {      // a beam out from the pole, h0 high at u0 and h1 at u1
    for (const s of [1, -1]) quad(T, [at(u0, v + s * w, h0 - t), at(u1, v + s * w, h1 - t), at(u1, v + s * w, h1 + t), at(u0, v + s * w, h0 + t)], dir(0, s, 0), col);
    for (const s of [1, -1]) quad(T, [at(u0, v - w, h0 + s * t), at(u1, v - w, h1 + s * t), at(u1, v + w, h1 + s * t), at(u0, v + w, h0 + s * t)], [0, s, 0], col); for (const [u, h, s] of [[u0, h0, -1], [u1, h1, 1]]) quad(T, [at(u, v - w, h - t), at(u, v + w, h - t), at(u, v + w, h + t), at(u, v - w, h + t)], dir(s, 0, 0), col);
  };
  round(0, 0, -0.2, POLE.h, POLE.r[0], POLE.r[1], low ? 5 : 8, WOOD, !low); bar(-POLE.wide, POLE.wide, 0.17, POLE.arm, POLE.arm, 0.055, 0.065, PALE);
  if (!low) for (const s of [1, -1]) bar(s * 0.08, s * 0.62, 0.15, POLE.arm - 0.62, POLE.arm - 0.06, 0.02, 0.025, PALE);
  for (const w of WIRES.slice(0, 3)) round(w.u, 0.17, POLE.arm + 0.06, w.y, 0.05, 0.035, low ? 3 : 5, POT, !low);
  if (p.can) { round(0, -0.42, 8.0, 8.95, 0.23, 0.23, low ? 6 : 8, CAN, true); if (!low) for (const u of [-0.09, 0.09]) round(u, -0.42, 8.95, 9.15, 0.03, 0.02, 4, POT, false); }
  if (arm) bar(0.05, arm.out, 0, arm.h - 0.42, arm.h, 0.03, 0.035, CAN);
}
export const ROOM = 4.6;      // m a wire keeps over the ground; over a hilltop where it can't, there is none
/** Every wire as { a, b (ends), sag, r }. foot(pole): the ground under it; ground(b): under a house; land(x, z): anywhere */
export function wiresOf({ poles, spans, drops }, foot, ground, land = () => -Infinity) {
  const Y = poles.map(foot), tip = (k, w, s = 1) => ({ x: poles[k].x + poles[k].ax * w.u * s - poles[k].az * (w.y > 9 ? 0.17 : 0), y: Y[k] + w.y, z: poles[k].z + poles[k].az * w.u * s + poles[k].ax * (w.y > 9 ? 0.17 : 0) }), out = [];
  for (const [a, b] of spans) {
    const A = poles[a], B = poles[b], l = Math.hypot(B.x - A.x, B.z - A.z), dx = B.x - A.x, dz = B.z - A.z, side = (A.ax * dz - A.az * dx) * (B.ax * dz - B.az * dx) < 0 ? -1 : 1;      // (no wire crosses another on the way)
    const low = WIRES[4], sag = sagOf(l) * 1.3; if (hang(tip(a, low), tip(b, low, side), sag, 12).some((p) => p.y - land(p.x, p.z) < ROOM)) continue;
    for (const w of WIRES) out.push({ a: tip(a, w), b: tip(b, w, side), sag: w === low ? sag : sagOf(l), r: w.r });
  }
  for (const d of drops) { const a = tip(d.p, WIRES[3]), b = { x: d.x, y: ground(d.b) + d.h, z: d.z }; out.push({ a, b, sag: 0.02 * Math.hypot(a.x - b.x, a.z - b.z), r: 0.013 }); }
  return out;
}
export function wireGeometry(wires, n = 6) {
  const N = wires.length * (n + 1) * 2, pos = new Float32Array(N * 3), dir = new Float32Array(N * 3), side = new Float32Array(N * 2), idx = []; let i = 0;
  for (const w of wires) {
    const P = hang(w.a, w.b, w.sag, n); P.forEach((p, k) => {
      const a = P[Math.max(0, k - 1)], b = P[Math.min(n, k + 1)], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
      for (const s of [-1, 1]) { pos.set([p.x, p.y, p.z], i * 3); dir.set([(b.x - a.x) / l, (b.y - a.y) / l, (b.z - a.z) / l], i * 3); side.set([s, w.r], i * 2); i++; } if (k < n) idx.push(i - 2, i - 1, i, i, i - 1, i + 1);
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3)); g.setAttribute('aWire', new THREE.BufferAttribute(side, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
export function wireMesh(wires, n = 6) {
  const uH = { value: 720 }, size = new THREE.Vector2(), mat = new THREE.MeshBasicMaterial({ color: 0x0b0b0d, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWireH = uH;
    sh.vertexShader = 'attribute vec3 aDir; attribute vec2 aWire; uniform float uWireH; varying float vWire;\n' + sh.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
      vec3 wT = normalize(mat3(modelViewMatrix) * aDir), wN = cross(wT, mvPosition.xyz); float wL = length(wN), px = max(0.05, -mvPosition.z) * 2.0 / (projectionMatrix[1][1] * uWireH), w = max(aWire.y, 0.62 * px);
      vWire = min(1.0, aWire.y / w * 1.25); mvPosition.xyz += (wL > 1e-5 ? wN / wL : vec3(0.0)) * w * aWire.x; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'varying float vWire;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= vWire;');
  };
  mat.customProgramCacheKey = () => 'wire';
  const m = new THREE.Mesh(wireGeometry(wires, n), mat); m.name = 'wires'; m.renderOrder = 5; m.matrixAutoUpdate = false;
  m.onBeforeRender = (R) => { const t = R.getRenderTarget(); uH.value = t ? t.height : R.getDrawingBufferSize(size).y; }; return m;
}
