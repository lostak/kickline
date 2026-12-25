// The rings of a race (net/race.js): the next one bright with a post of light you see over a wall, the one after it faint.
import * as THREE from '../vendor/three.module.min.js';

const R = 2.6;
export class RaceView {
  constructor(scene) { this.scene = scene; this.root = null; this.sig = ''; }
  build() {
    const mat = (o) => new THREE.MeshBasicMaterial({ color: '#c8ff2e', transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), ring = new THREE.TorusGeometry(R, 0.1, 6, 40), post = new THREE.CylinderGeometry(0.16, 0.16, 40, 6, 1, true).translate(0, 20, 0);
    this.root = new THREE.Group(); this.root.name = 'race'; this.rings = [0.95, 0.3].map((o) => new THREE.Mesh(ring, mat(o))); this.post = new THREE.Mesh(post, mat(0.28)); this.root.add(...this.rings, this.post); this.scene.add(this.root);
  }
  // route, and how many rings are behind you; null: no race
  set(route, n, height) {
    const sig = route ? `${n}|${route.join()}` : ''; if (sig === this.sig) return; this.sig = sig;
    if (!route || n >= route.length - 1) { if (this.root) this.root.visible = false; return; }
    if (!this.root) this.build(); this.root.visible = true;
    this.rings.forEach((m, i) => { const p = route[n + 1 + i]; m.visible = !!p; if (!p) return; const from = route[n + i]; m.position.set(p[0], height(p[0], p[1]) + 1.7, p[1]); m.rotation.set(0, Math.atan2(p[0] - from[0], p[1] - from[1]), 0); });
    this.post.position.set(route[n + 1][0], height(...route[n + 1]), route[n + 1][1]);
  }
}
// Which way to turn for a point: 0 straight on, + to the right, in radians. fx, fz: the way the camera looks
export function turnTo(at, fx, fz, to) { const dx = to[0] - at.x, dz = to[1] - at.z; return Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz); }
