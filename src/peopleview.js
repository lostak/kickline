// Draws the people on the sidewalks (people.js): one instanced mesh for everybody, walking in the vertex
// shader (hips, knees and arms swing with the ground they cover, so feet don't slide), each with their own
// clothes, hair, skin and height, and one more for the soft shadows under them. Two draw calls.
import * as THREE from '../vendor/three.module.min.js';
import { THIGH, SHIN, SWING, KNEE, EVEN, CARRY, HEEL_IN, TOE_OFF } from './people.js';

const ANKLE = 0.07, HIP = THIGH + SHIN + 0.05, SHOULDER = 1.42;      // m, for somebody 1.75 tall
// slots: whose colour a vertex takes; parts: what it hangs from
const SKIN = 0, TOP = 1, LEGS = 2, HAIR = 3, SHOE = 4;
const BODY = 0, THIGH_L = 1, THIGH_R = 2, SHIN_L = 3, SHIN_R = 4, ARM_L = 5, ARM_R = 6;

export function personGeometry(low = false) {
  const n = low ? 5 : 8, pos = [], nor = [], slot = [], part = [];
  const add = (g, sl, pt) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(m.getX(i), m.getY(i), m.getZ(i)); slot.push(sl); part.push(pt); } g.dispose(); };
  // a limb from y0 (top) to y1, radii r0 to r1
  const limb = (x, z, y0, y1, r0, r1) => new THREE.CylinderGeometry(r0, r1, y0 - y1, n, 1, low).translate(x, (y0 + y1) / 2, z);
  for (const s of [0, 1]) {
    const x = s ? -0.095 : 0.095, ax = s ? -0.225 : 0.225;
    add(limb(x * 0.92, 0, HIP - 0.01, HIP - THIGH - 0.02, 0.092, 0.066), LEGS, THIGH_L + s);
    add(limb(x, 0, HIP - THIGH + 0.02, 0.07, 0.066, 0.05), LEGS, SHIN_L + s);
    add(new THREE.BoxGeometry(0.095, 0.085, 0.26).translate(x, 0.043, 0.055), SHOE, SHIN_L + s);
    add(new THREE.SphereGeometry(0.058, n, low ? 2 : 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(ax * 0.92, SHOULDER - 0.012, 0), TOP, ARM_L + s);
    add(limb(ax * 0.92, 0, SHOULDER - 0.01, 1.0, 0.058, 0.044), TOP, ARM_L + s);
    add(limb(ax * 0.92, 0.01, 1.01, 0.8, 0.034, 0.03), SKIN, ARM_L + s);
  }
  add(new THREE.CylinderGeometry(1, 0.86, 0.2, low ? 6 : 10).scale(0.158, 1, 0.113).translate(0, 0.9, 0), LEGS, BODY);
  const torso = [[0.875, 0.182, 0.13], [1.06, 0.15, 0.105], [1.26, 0.19, 0.12], [1.42, 0.2, 0.11], [1.49, 0.07, 0.065]], T = low ? 6 : 10;
  const tg = new THREE.CylinderGeometry(1, 1, 1, T, torso.length - 1, true), p = tg.attributes.position;
  for (let i = 0; i < p.count; i++) { const r = torso[torso.length - 1 - Math.floor(i / (T + 1))]; p.setXYZ(i, p.getX(i) * r[1], r[0], p.getZ(i) * r[2]); }
  tg.computeVertexNormals(); add(tg, TOP, BODY);
  add(limb(0, 0, 1.56, 1.45, 0.05, 0.055), SKIN, BODY);
  add(new THREE.SphereGeometry(0.105, low ? 6 : 10, low ? 5 : 8).scale(0.92, 1.18, 1).translate(0, 1.645, 0.012), SKIN, BODY);
  add(new THREE.SphereGeometry(0.12, low ? 6 : 10, low ? 3 : 5, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.95, 1.12, 1.04).rotateX(-0.42).translate(0, 1.662, -0.014), HAIR, BODY);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aSlot', new THREE.Float32BufferAttribute(slot, 1)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return g;
}

const f = (x) => x.toFixed(4);
export const HEAD = `
attribute float aSlot, aPart; attribute vec4 aWalk; attribute vec3 aSkin, aTop, aLegs, aHair;
varying vec3 vWear;
vec2 spin(vec2 q, float a) { float c = cos(a), s = sin(a); return vec2(q.x * c + q.y * s, q.y * c - q.x * s); }   // (y, z), a > 0 swings the bottom forward
void limbs(inout vec3 q, inout vec3 m) {
  if (aPart < 0.5) return;
  float right = mod(aPart, 2.0) < 0.5 ? 1.0 : 0.0, ph = aWalk.x + right * 3.14159265, amp = aWalk.y;
  if (aPart > 4.5) {
    float a = -${f(SWING * 0.8)} * amp * sin(ph) + aWalk.z * 2.1;                       // arms swing against the legs; up when startled
    q.yz = spin(q.yz - vec2(${f(SHOULDER)}, 0.0), a) + vec2(${f(SHOULDER)}, 0.0); m.yz = spin(m.yz, a); return;
  }
  float hip = ${f(SWING / Math.asin(EVEN))} * amp * asin(${f(EVEN)} * sin(ph)) + ${f(CARRY)} * amp * pow(max(0.0, cos(ph)), 2.0), knee = ${f(KNEE)} * amp * pow(max(0.0, cos(ph)), 1.5);
  if (aSlot > 3.5) {                                                                      // the shoe turns at the ankle: flat on the ground, not stiff on the shin
    float tip = amp * (${f(HEEL_IN)} * smoothstep(0.7, 1.0, sin(ph)) - ${f(TOE_OFF)} * smoothstep(0.6, 1.0, -sin(ph))) - (hip - knee);
    q.yz = spin(q.yz - vec2(${f(ANKLE)}, 0.0), tip) + vec2(${f(ANKLE)}, 0.0); m.yz = spin(m.yz, tip);
  }
  if (aPart > 2.5) { q.yz = spin(q.yz - vec2(${f(HIP - THIGH)}, 0.0), -knee) + vec2(${f(HIP - THIGH)}, 0.0); m.yz = spin(m.yz, -knee); }
  q.yz = spin(q.yz - vec2(${f(HIP)}, 0.0), hip) + vec2(${f(HIP)}, 0.0); m.yz = spin(m.yz, hip);
}
`;

export const FAR = 35, HOP = 0.15;              // m
export class PeopleView {
  constructor({ max, low = false }) {
    this.max = max; this.root = new THREE.Group(); this.root.name = 'people';
    const g = personGeometry(low), inst = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.walk = inst(4); g.setAttribute('aWalk', this.walk);
    this.wear = {}; for (const [k, a] of [['skin', 'aSkin'], ['top', 'aTop'], ['legs', 'aLegs'], ['hair', 'aHair']]) { this.wear[k] = inst(3); g.setAttribute(a, this.wear[k]); }
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + HEAD)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); vec3 walked = vec3(position); limbs(walked, objectNormal);\n  vWear = aSlot < 0.5 ? aSkin : aSlot < 1.5 ? aTop : aSlot < 2.5 ? aLegs : aSlot < 3.5 ? aHair : vec3(0.05);')
        .replace('#include <begin_vertex>', 'vec3 transformed = walked;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWear;').replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vWear;');
    };
    mat.customProgramCacheKey = () => 'people';
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.count = 0;
    const N = 32, px = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const r = Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2), v = Math.round(255 * 0.5 * Math.max(0, 1 - r) ** 1.2), o = (j * N + i) * 4; px[o] = px[o + 1] = px[o + 2] = v; px[o + 3] = 255; }
    const tex = new THREE.DataTexture(px, N, N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, alphaMap: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), max);
    this.shade.frustumCulled = false; this.shade.renderOrder = 4; this.shade.count = 0;
    for (const m of [this.mesh, this.shade]) m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.root.add(this.mesh, this.shade); this.m = new THREE.Matrix4(); this.c = new THREE.Color(); this.who = []; this.feet = [];
  }
  // from: where it is seen from. Somebody far off gets the ground under their feet looked up every HOP metres, not every frame
  update(folk, height, from = null) {
    const n = Math.min(this.max, folk.length), { m, c } = this; let dressed = false;
    for (let i = 0; i < n; i++) {
      const w = folk[i], s = w.scale, y = this.ground(i, w, height, from), bob = 0.022 * w.amp * Math.cos(w.phase * 2);     // (tallest with the legs together)
      m.set(w.dz * s, 0, w.dx * s, w.x, 0, s, 0, y + bob - 0.02 * w.amp, -w.dx * s, 0, w.dz * s, w.z, 0, 0, 0, 1);
      this.mesh.setMatrixAt(i, m);
      m.set(0.75, 0, 0, w.x, 0, 1, 0, y + 0.02, 0, 0, 0.75, w.z, 0, 0, 0, 1); this.shade.setMatrixAt(i, m);
      this.walk.setXYZW(i, w.phase, w.amp, w.alarm, 0);
      if (this.who[i] !== w) { this.who[i] = w; dressed = true; for (const k in this.wear) { c.setStyle(w.look[k]); this.wear[k].setXYZ(i, c.r, c.g, c.b); } }
    }
    this.mesh.count = this.shade.count = n; this.mesh.instanceMatrix.needsUpdate = this.shade.instanceMatrix.needsUpdate = this.walk.needsUpdate = true;
    if (dressed) for (const k in this.wear) this.wear[k].needsUpdate = true;
  }
  ground(i, w, height, from) {
    const l = this.feet[i] || (this.feet[i] = { w: null, x: 0, z: 0, y: 0 });
    if (from && l.w === w && (w.x - from.x) ** 2 + (w.z - from.z) ** 2 > FAR * FAR && Math.abs(w.x - l.x) + Math.abs(w.z - l.z) < HOP) return l.y;
    l.w = w; l.x = w.x; l.z = w.z; return (l.y = height(w.x, w.z));
  }
}
