// Draws the moving traffic (drive.js): bodies, glass and wheels as instances like the parked cars, a soft
// shadow under each, and lamps: headlight pools and glows after dark, brake lights day and night.
// Four draw calls for every car together, and two more for the ones near you (carview.js), which have proper bodies.
import * as THREE from '../vendor/three.module.min.js';
import { KINDS, kindOf } from './carkinds.js';
import { BUS } from './bus.js';
import { RIDES } from './cyclists.js';
import { lightHeads, middle, shown } from './headlights.js';

export const soft = (f, N = 32) => {
  const px = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4, v = Math.round(255 * Math.max(0, Math.min(1, f((i + 0.5) / N * 2 - 1, (j + 0.5) / N * 2 - 1)))); px[o] = px[o + 1] = px[o + 2] = v; px[o + 3] = 255; }
  const t = new THREE.DataTexture(px, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
};
export const CLOSE = 16;                     // moving cars near you, at most
export const LIFT = 0.06;                    // the street's surface above the ground (render.js ROAD_LIFT)

// How dark it is under a car, parked or moving (white in the texture darkens): a flat square, 1.3 cars wide and 1.14 long, this far off the street
export const UNDER = { wid: 1.3, len: 1.14, up: 0.025 };      // (a parked one: above LIFT)
export const underCar = () => new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: soft((x, z) => 0.62 * Math.min(1, 1.9 * (1 - Math.abs(x) ** 3)) * Math.min(1, 2.4 * (1 - Math.abs(z) ** 3))), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

export class TrafficView {
  constructor({ body, dark, paint, trim, max, bus = null }) {
    this.max = max; this.root = new THREE.Group(); this.root.name = 'traffic';
    const inst = (geo, mat, n, order) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.renderOrder = order; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(m); return m; };
    this.body = inst(body, paint, max, 0); this.dark = inst(dark, trim, max, 0); this.body.receiveShadow = true;
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.shade = inst(flat, underCar(), max, 4);
    const glow = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false });
    this.beam = inst(flat, glow(soft((x, z) => { /* brightest at the bumper */ const u = (1 - z) / 2, w = 0.35 + 0.65 * u; return 0.75 * (1 - u) ** 1.3 * Math.min(1, u * 7) * Math.max(0, 1 - (x / w) ** 2); })), max, 5);
    this.lamps = inst(new THREE.PlaneGeometry(1, 1), glow(soft((x, y) => { const p = (c) => Math.max(0, 1 - Math.hypot((x - c) * 2.4, y)); return Math.max(p(-0.6), p(0.6)) ** 2 * 1.3; })), max * 2, 6);
    // buses: a body and its windows, which are lit after dark (bus.js)
    this.bus = bus && { body: inst(bus.body, bus.paint, BUS.most, 0), glass: inst(bus.glass, bus.pane, BUS.most, 0) }; if (bus) { this.bus.body.receiveShadow = true; this.bus.body.visible = this.bus.glass.visible = false; }
    this.X = new THREE.Vector3(); this.Y = new THREE.Vector3(); this.Z = new THREE.Vector3(); this.c = new THREE.Color(); this.names = [];
    this.heads = []; this.fans = new Float32Array(max * 16); this.night = 0;      // the lamps that burn, and the plain patches of light as they'd lie
  }
  // one instance of a car's part: up and ahead of the car's middle along its own axes (X, Y, Z), and its size
  put(mesh, i, q, up, ahead, sx, sy, sz) {
    const { X, Y, Z } = this, a = mesh.instanceMatrix.array; let o = i * 16;
    a[o++] = X.x * sx; a[o++] = X.y * sx; a[o++] = X.z * sx; a[o++] = 0; a[o++] = Y.x * sy; a[o++] = Y.y * sy; a[o++] = Y.z * sy; a[o++] = 0; a[o++] = Z.x * sz; a[o++] = Z.y * sz; a[o++] = Z.z * sz; a[o++] = 0;
    a[o++] = q.x + Y.x * up + Z.x * ahead; a[o++] = q.y + Y.y * up + Z.y * ahead; a[o++] = q.z + Y.z * up + Z.z * ahead; a[o] = 1;
  }
  // The proper bodies, once they are made: `kit` for the cars within kit.reach metres. Every car is in both sets of
  // instances there, and the shader leaves out the one that is not for that distance.
  wear({ body, dark, paint, trim, reach }) {
    const inst = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, CLOSE); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(m); return m; };
    this.close = { body: inst(body, paint), dark: inst(dark, trim), reach, names: [] }; return [this.close.body, this.close.dark];
  }
  // Right before each picture, with the camera where it takes it from: in a replay the cars stand still and only the
  // camera moves, and a car that is new to its circle has no other body. How far out the plain ones are hidden.
  near(eye) {
    const C = this.close, n = this.body.count, A = this.body.instanceMatrix.array, r2 = (C.reach + 1) ** 2; let k = 0;
    for (let i = 0, o = 0; i < n && k < CLOSE; i++, o += 16) {
      if (!A[o + 5] || (A[o + 12] - eye.x) ** 2 + (A[o + 14] - eye.z) ** 2 > r2) continue;      // (no height: a bus, which has a body of its own)
      const from = A.subarray(o, o + 16), colour = this.names[i]; C.body.instanceMatrix.array.set(from, k * 16); C.dark.instanceMatrix.array.set(from, k * 16);
      if (C.names[k] !== colour) { C.names[k] = colour; C.body.setColorAt(k, this.c.setStyle(colour)); C.body.instanceColor.needsUpdate = true; } k++;
    }
    for (const m of [C.body, C.dark]) { m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true; }
    // (more cars than fit: none of them hides, rather than leave one out)
    return k < CLOSE ? C.reach : 0;
  }
  // Right before each picture too: what the headlights near you light (headlights.js). The cars past that map keep a plain
  // patch of light on the street, the ones at its rim some of both.
  lightUp(eye, way) {
    const [cx, cz] = middle(eye.x, eye.z, way.x, way.z), B = this.beam, A = B.instanceMatrix.array; let k = 0;
    const n = lightHeads(this.heads, cx, cz, eye.y, this.night); if (this.night <= 0.02) return n;
    for (const h of this.heads) { const s = 1 - shown(h.x + h.dx * 5, h.z + h.dz * 5, cx, cz); if (s <= 0) continue; for (let o = 0; o < 16; o++) A[k * 16 + o] = this.fans[h.i * 16 + o]; B.setColorAt(k++, this.c.setRGB(s, s, s)); }
    B.count = k; B.visible = k > 0; B.instanceMatrix.needsUpdate = true; if (B.instanceColor) B.instanceColor.needsUpdate = true; return n;
  }
  // height(x, z): the street there. night: 0 by day .. 1 after dark
  update(cars, height, night = 0) {
    // (bikes come after the cars, and have a body of their own: bikeview.js; here only how high they are)
    let n = 0; while (n < this.max && n < cars.length && !cars[n].bike) n++; const { X, Y, Z, c, heads } = this; let L = 0, B = 0; this.night = night; heads.length = 0;
    for (let i = 0; i < n; i++) {
      const q = cars[i], w = q.len * 0.29, f = height(q.x + q.dx * w, q.z + q.dz * w, q), b = height(q.x - q.dx * w, q.z - q.dz * w, q), g = Math.max(0.001, q.grow);
      q.y = (f + b) / 2 + LIFT;
      Z.set(q.dx * 2 * w, f - b, q.dz * 2 * w).normalize(); X.set(q.dz, 0, -q.dx); Y.crossVectors(Z, X);
      const own = q.bus && this.bus && B < BUS.most, k = own || q.moped ? 0 : g; if (q.moped) q.rise = Z.y;                // (a bus leaves its place among the cars empty, and so does a scooter: scooterview.js)
      this.put(this.body, i, q, 0, 0, q.wid * k, q.h * k, q.len * k); this.put(this.dark, i, q, 0, 0, q.wid * k, q.h * k, q.len * k); if (own) { this.put(this.bus.body, B, q, 0, 0, g, g, g); this.put(this.bus.glass, B++, q, 0, 0, g, g, g); }
      if (this.names[i] !== q.colour) { this.names[i] = q.colour; this.body.setColorAt(i, c.setStyle(q.colour)); this.body.instanceColor.needsUpdate = true; }
      this.put(this.shade, i, q, UNDER.up, 0, q.wid * UNDER.wid * g, 1, q.len * UNDER.len * g);
      if (night > 0.02) { this.put(this.beam, i, q, 0.05, q.len / 2 + 4.6, q.parked ? 0 : q.moped ? 2.6 : 4.4, 1, q.parked ? 0 : 9.4); if (!q.parked) heads.push({ x: q.x + Z.x * q.len / 2, y: q.y + Z.y * q.len / 2, z: q.z + Z.z * q.len / 2, dx: q.dx, dz: q.dz, k: g, i }); }
      if (q.moped) continue; const lamp = q.bus ? BUS.lamp : KINDS[q.kind || kindOf(q)].lamp, white = 0.95 * night * g, red = (q.brake ? 1 : 0.4 * night) * g;
      if (white > 0.02) { this.put(this.lamps, L, q, lamp[0], q.len / 2 + 0.05, q.wid * 1.25, 0.62, 1); this.lamps.setColorAt(L++, c.setRGB(white, white * 0.95, white * 0.82)); }
      if (red > 0.02) { this.put(this.lamps, L, q, lamp[1], -q.len / 2 - 0.05, q.wid * 1.2, 0.5, 1); this.lamps.setColorAt(L++, c.setRGB(red, red * 0.09, red * 0.05)); }
    }
    for (let i = n, end = Math.min(cars.length, n + RIDES.most); i < end; i++) {
      const q = cars[i]; if (!q.bike) continue; const w = q.len * 0.29, f = height(q.x + q.dx * w, q.z + q.dz * w, q), b = height(q.x - q.dx * w, q.z - q.dz * w, q); q.y = (f + b) / 2 + LIFT;
      q.rise = (f - b) / Math.hypot(2 * w, f - b);
    }
    this.body.count = this.dark.count = this.shade.count = n; this.lamps.count = L; this.beam.count = n; this.beam.visible = night > 0.02; this.lamps.visible = L > 0;
    if (this.bus) { for (const m of [this.bus.body, this.bus.glass]) { m.count = B; m.visible = B > 0; m.instanceMatrix.needsUpdate = true; } this.bus.glass.material.color.setRGB(0.13 + 0.72 * night, 0.18 + 0.52 * night, 0.24 + 0.22 * night); }
    this.beam.material.color.setRGB(0.55 * night, 0.52 * night, 0.44 * night);
    for (const q of [this.body, this.dark, this.shade]) q.instanceMatrix.needsUpdate = true;
    if (night > 0.02) { this.fans.set(this.beam.instanceMatrix.array.subarray(0, n * 16)); this.beam.instanceMatrix.needsUpdate = true; } if (L) this.lamps.instanceMatrix.needsUpdate = true;
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
  }
}
