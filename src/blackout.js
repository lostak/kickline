// The city with its power off, drawn: every street lamp and every window is dark but the lamps that are awake (dynamo.js) and
// what stands round them. render.js holds it while the light is 'dark'. It costs nothing while the power is on, and nothing
// more while it is off: the lamps' light field is the same texture, only filled in a lamp at a time.
import * as THREE from '../vendor/three.module.min.js';
import { DYNAMO, headOf } from './dynamo.js';
import { LAMPS, addLamp, emptyField, lampHalos, setLightField } from './nightlight.js';

/** The light field with only the lamps that are awake in it, their lit heads and the glow round them */
export class Dark {
  // o: { lamps, half, base(x, z), height(x, z), head: { geometry, material }, matrix(l) }
  constructor(root, o) {
    this.o = o; this.root = new THREE.Group(); this.root.name = 'dark'; root.add(this.root); this.shown = [];
    this.heads = new THREE.InstancedMesh(o.head.geometry, o.head.material.clone(), o.lamps.length); this.heads.material.emissiveIntensity = 2.2; this.heads.frustumCulled = false;
    this.halos = lampHalos(o.lamps.map((l) => ({ ...headOf(l), y: o.top(l) }))); this.halos.visible = true; this.halos.material.opacity = 1; this.halos.frustumCulled = false; this.where = this.halos.geometry.attributes.position.array.slice();
    this.root.add(this.heads, this.halos); this.blank();
  }
  blank() { this.shown = []; this.field = emptyField({ half: this.o.half, base: this.o.base }); setLightField(this.field); this.heads.count = 0; this.halos.geometry.setDrawRange(0, 0); LAMPS.dark.value = 1; LAMPS.k.value = 1; }
  // on: the lamps that are awake, in the order they woke
  show(on) {
    if (on.length < this.shown.length || this.shown.some((i, k) => on[k] !== i)) this.blank(); if (on.length === this.shown.length) return;
    const P = this.halos.geometry.attributes.position;
    for (let k = this.shown.length; k < on.length; k++) { const i = on[k], l = this.o.lamps[i]; addLamp(this.field, l, DYNAMO.block); this.heads.setMatrixAt(k, this.o.matrix(l)); P.array.set(this.where.subarray(i * 3, i * 3 + 3), k * 3); this.shown.push(i); }
    this.heads.count = on.length; this.heads.instanceMatrix.needsUpdate = true; P.needsUpdate = true; this.halos.geometry.setDrawRange(0, on.length); LAMPS.tex.value.needsUpdate = true;
  }
  dispose() { this.root.parent && this.root.parent.remove(this.root); this.halos.geometry.dispose(); this.halos.material.dispose(); this.heads.material.dispose(); this.heads.dispose(); LAMPS.dark.value = 0; setLightField(null); }
}
