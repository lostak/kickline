// Tag (net/tag.js): an orange arrow over whoever is it, and a ring on the ground as far as they can reach. One material, two draws.
import * as THREE from '../vendor/three.module.min.js';
import { TAG } from './net/tag.js';

export const ORANGE = '#ff8a1f';
export class TagView {
  constructor(scene) { this.scene = scene; this.root = null; }
  build() {
    const mat = new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    this.root = new THREE.Group(); this.root.name = 'tag'; this.ring = new THREE.Mesh(new THREE.RingGeometry(TAG.touch - 0.07, TAG.touch, 48).rotateX(-Math.PI / 2), mat);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 4).rotateX(Math.PI), mat); this.root.add(this.ring, this.arrow); this.scene.add(this.root);
  }
  // pos: where the one who is it stands, ground: how high the ground is there; you: it's you (then no arrow in front of your own camera); null: nobody is
  set(pos, ground = 0, you = false, t = 0) {
    if (!pos) { if (this.root) this.root.visible = false; return; }
    if (!this.root) this.build(); this.root.visible = true; this.ring.position.set(pos.x, Math.max(ground, pos.y) + 0.05, pos.z); this.arrow.visible = !you;
    this.arrow.position.set(pos.x, pos.y + 2.85 + Math.sin(t * 5) * 0.1, pos.z); this.arrow.rotation.y = t * 2;
  }
}
