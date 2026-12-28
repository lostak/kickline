// Draws the aerials and dishes (aerials.js) round you: thin things you can't make out from across a square, so only the near ones, three draws for a whole town.
import * as THREE from '../vendor/three.module.min.js';
import { aerialShape, dishShape } from './aerials.js';

export const SEEN = { step: 6, aerials: { low: 45, medium: 60, high: 75 }, dishes: { low: 80, medium: 120, high: 150 }, most: { low: 60, medium: 140, high: 260 }, fade: 0.2 };      // m: walked before looking again, and how far each is drawn; at most so many of each; the last part of the way over which they shrink to nothing
const BEHIND = 0.13;      // m: what holds a dish ends this far behind its middle, or it comes through the bowl
/** The ones to draw from (x, z), nearest first: [{ q, k }], k: 0..1 how big */
export function near(list, x, z, reach, most) {
  const out = []; for (const q of list) { const d = Math.hypot(q.x - x, q.z - z); if (d < reach) out.push({ q, d, k: Math.min(1, (reach - d) / (reach * SEEN.fade)) }); }
  return out.sort((a, b) => a.d - b.d).slice(0, most);
}
export class Aerials {
  /** list: { aerials, dishes }; up: how steeply the dishes look, radians; geometry: makes one of a shape (render.js trimGeometry) */
  constructor({ aerials, dishes }, up, material, geometry, quality = 'high') {
    const q = SEEN.aerials[quality] ? quality : 'high', most = SEEN.most[q]; this.aerials = aerials; this.dishes = dishes; this.reach = [SEEN.aerials[q], SEEN.dishes[q]]; this.at = null; this.group = new THREE.Group(); this.group.name = 'aerials';
    const mesh = (g, n, name) => { const m = new THREE.InstancedMesh(g, material, Math.max(1, n)); m.name = name; m.frustumCulled = false; m.receiveShadow = true; m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; this.group.add(m); return m; };
    this.most = [Math.min(most, aerials.length), Math.min(most, dishes.length)];
    this.heads = mesh(geometry(aerialShape()), this.most[0], 'aerialHeads'); this.bowls = mesh(geometry(dishShape()), this.most[1], 'dishBowls'); const rod = new THREE.BoxGeometry(1, 1, 1); rod.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(1), 3)); this.rods = mesh(rod, this.most[0] + this.most[1], 'aerialRods');
    // (an offset dish hangs steeper than it looks: some 22 degrees)
    this.tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.max(0.05, up - 0.38));
  }
  update(x, z) {
    if (this.at && Math.hypot(x - this.at[0], z - this.at[1]) < SEEN.step) return false; this.at = [x, z];
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), G = c.clone().setRGB(0.36, 0.37, 0.38); let rods = 0;
    const rod = (px, py, pz, yaw, w, h, d) => { this.rods.setMatrixAt(rods, m.compose(p.set(px, py, pz), q.setFromAxisAngle(Y, yaw), s.set(w, h, d))); this.rods.setColorAt(rods++, G); };
    const A = near(this.aerials, x, z, this.reach[0], this.most[0]), D = near(this.dishes, x, z, this.reach[1], this.most[1]);
    A.forEach(({ q: a, k }, i) => { this.heads.setMatrixAt(i, m.compose(p.set(a.x, a.y + a.h * k - 0.06, a.z), q.setFromAxisAngle(Y, a.yaw), s.setScalar(k))); this.heads.setColorAt(i, c.setRGB(1, 1, 1)); rod(a.x, a.y + (a.h * k) / 2, a.z, a.yaw, 0.035, a.h * k, 0.035); });
    D.forEach(({ q: a, k }, i) => {
      this.bowls.setMatrixAt(i, m.compose(p.set(a.x, a.y, a.z), q.setFromAxisAngle(Y, a.yaw).multiply(this.tilt), s.setScalar(a.r * k))); this.bowls.setColorAt(i, c.setRGB(...a.col));
      if (a.arm) rod(a.arm.x + (a.arm.nx * (a.arm.l - BEHIND * 0.6)) / 2, a.y - 0.03, a.arm.z + (a.arm.nz * (a.arm.l - BEHIND * 0.6)) / 2, Math.atan2(a.arm.nx, a.arm.nz), 0.045 * k, 0.045 * k, a.arm.l - BEHIND * 0.6); else rod(a.x - Math.sin(a.yaw) * BEHIND, a.y - a.post / 2, a.z - Math.cos(a.yaw) * BEHIND, a.yaw, 0.05 * k, a.post, 0.05 * k);
    });
    this.heads.count = A.length; this.bowls.count = D.length; this.rods.count = rods; for (const o of [this.heads, this.bowls, this.rods]) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; }
    return true;
  }
}
