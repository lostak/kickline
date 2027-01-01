// The trains of trains.js, drawn: cars of steel with a band of color, doors and a lit window for everybody inside, lamps ahead
// and tail lights behind, and the poles and wires over the line. Three draws for all trains together.
import * as THREE from '../vendor/three.module.min.js';
import { TRAIN, along, carsAt } from './trains.js';
import { Shape } from './matsuri.js';

export const meshOf = (S, mat, name) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(S.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(S.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(S.C, 3)); g.setIndex(S.I); const m = new THREE.Mesh(g, mat); m.name = name; return m; };
/** One car, its middle at 0 on the rails, along z: what it is made of, and its windows */
export function carShape(band = '#d8572a', T = TRAIN) {
  const S = new Shape(), glass = new Shape(), L = T.len / 2, W = T.wide / 2, f = T.floor, top = T.tall, steel = '#c9ccce', pale = '#e4e2da', dark = '#26282b', door = '#b4b8bb', y0 = f + 0.82, y1 = f + 1.72;
  S.box(-W + 0.25, W - 0.25, 0.42, f, -L + 0.4, L - 0.4, '#3a3c3f', { top: false, bottom: true }); for (const z of [-L + 2.6, L - 2.6]) for (const d of [-1.05, 1.05]) for (const x of [-0.78, 0.78]) S.box(x - 0.07, x + 0.07, 0, 0.84, z + d - 0.42, z + d + 0.42, '#55585c');
  // the sides in strips from the floor up, then the roof in a curve
  const prof = [[W, f - 0.12], [W, y0 - 0.16], [W, y0 - 0.02], [W, y1 + 0.06], [W, y1 + 0.3], [W - 0.12, top - 0.24], [W - 0.5, top - 0.07], [0, top]], cols = [steel, band, pale, pale, band, '#9fa3a6', '#8e9295'];
  for (const s of [1, -1]) for (let i = 1; i < prof.length; i++) { const [a, ya] = prof[i - 1], [b, yb] = prof[i], q = [[s * a, ya, s * L], [s * a, ya, -s * L], [s * b, yb, -s * L], [s * b, yb, s * L]]; S.face(q, cols[i - 1]); }
  S.box(-0.7, 0.7, top - 0.06, top + 0.24, -3.2, 3.2, '#a9adb0'); for (const z of [-L + 4.4, L - 4.4]) S.box(-0.5, 0.5, top - 0.06, top + 0.14, z - 0.7, z + 0.7, '#7d8184');
  const pane = (s, a, b, lo = y0 + 0.02, hi = y1) => glass.face([[s * (W + 0.012), lo, s > 0 ? b : a], [s * (W + 0.012), lo, s > 0 ? a : b], [s * (W + 0.012), hi, s > 0 ? a : b], [s * (W + 0.012), hi, s > 0 ? b : a]], [1, 0.93, 0.78]);
  const doors = [-7.1, -2.37, 2.37, 7.1]; for (const s of [1, -1]) { for (const z of doors) { S.face([[s * (W + 0.008), f - 0.08, z + s * 0.68], [s * (W + 0.008), f - 0.08, z - s * 0.68], [s * (W + 0.008), y1 + 0.22, z - s * 0.68], [s * (W + 0.008), y1 + 0.22, z + s * 0.68]], door); S.face([[s * (W + 0.01), f - 0.08, z + s * 0.02], [s * (W + 0.01), f - 0.08, z - s * 0.02], [s * (W + 0.01), y1 + 0.22, z - s * 0.02], [s * (W + 0.01), y1 + 0.22, z + s * 0.02]], dark); pane(s, z - 0.55, z - 0.1, y0 - 0.1); pane(s, z + 0.1, z + 0.55, y0 - 0.1); } for (const z of [-4.73, 0, 4.73]) { pane(s, z - 1.42, z - 0.05); pane(s, z + 0.05, z + 1.42); } }
  for (const e of [1, -1]) { const z = e * L, v = (x, y, o = 0) => [e * x, y, z + e * o], q = (x0, x1, a, b, c, o, to = S) => to.face([v(x0, a, o), v(x1, a, o), v(x1, b, o), v(x0, b, o)], c); S.face([v(-W, f - 0.12), v(W, f - 0.12), v(W, y1 + 0.3), v(W - 0.12, top - 0.24), v(W - 0.5, top - 0.07), v(-W + 0.5, top - 0.07), v(-W + 0.12, top - 0.24), v(-W, y1 + 0.3)], pale); q(-W + 0.16, W - 0.16, y0 - 0.08, top - 0.36, '#14161a', 0.02); q(-W, W, f + 0.3, f + 0.52, band, 0.015); q(-0.55, 0.55, top - 0.66, top - 0.42, [1, 0.62, 0.2], 0.03, glass); q(-W + 0.3, W - 0.3, 0.45, f - 0.12, dark, -0.1); }
  return { solid: S, lit: glass };
}
const LAMPS_AT = [[-0.95, 1.5], [0.95, 1.5]];
/** lines: trains.js railLine. Returns { root, tick(t, dark 0..1) } */
export function drawTrains(lines, { low = false, from = 0, to = Infinity } = {}) {
  const root = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }), glow = new THREE.MeshBasicMaterial({ vertexColors: true }), car = carShape(), n = lines.length * 2 * TRAIN.cars; root.name = 'trains';
  const inst = (S, mat, name, k) => { const q = new THREE.InstancedMesh(meshOf(S, mat, name).geometry, mat, k); q.name = name; q.frustumCulled = false; q.count = 0; root.add(q); return q; }, body = inst(car.solid, steel, 'trainCars', n), glass = inst(car.lit, glow, 'trainWindows', n); body.castShadow = !low;
  const L = TRAIN.len / 2 + 0.05, eye = new Shape(), tail = new Shape(); for (const [x, y] of LAMPS_AT) { eye.face([[x - 0.16, y - 0.1, L], [x + 0.16, y - 0.1, L], [x + 0.16, y + 0.1, L], [x - 0.16, y + 0.1, L]], [1.6, 1.5, 1.3]); tail.face([[x + 0.14, y - 0.08, -L], [x - 0.14, y - 0.08, -L], [x - 0.14, y + 0.08, -L], [x + 0.14, y + 0.08, -L]], [1.3, 0.05, 0.03]); }
  const bright = new THREE.MeshBasicMaterial({ vertexColors: true }), eyes = inst(eye, bright, 'trainLamps', lines.length * 2), tails = inst(tail, bright, 'trainTails', lines.length * 2);
  // poles on both sides with an arm over each track, and the wire under it
  const mast = new Shape(), W = TRAIN.track + 2.05; for (const s of [-1, 1]) mast.box(s * W - 0.1, s * W + 0.1, -0.6, 6.1, -0.1, 0.1, '#6f7477'); mast.box(-W, W, 5.55, 5.72, -0.07, 0.07, '#6f7477'); mast.box(-W, W, 5.95, 6.03, -0.04, 0.04, '#6f7477');
  const at = [], wires = []; for (const q of lines) { const a = Math.max(0, from), b = Math.min(q.len, to), step = 34; for (let s = a + 9; s < b; s += step) { const p = along(q, s); if (!q.mast || q.mast(p.x, p.z)) at.push(p); } for (const o of [-TRAIN.track, TRAIN.track]) for (const [y, sag] of [[4.95, 0], [5.55, 0.42]]) for (let s = a; s < b - 1; s += step / 4) { const u = (v) => { const p = along(q, v), k = ((((v - a - 9) % step) + step) % step) / step; return [p.x + p.dz * o, p.y + y - 4 * sag * k * (1 - k), p.z - p.dx * o]; }; wires.push(...u(s), ...u(Math.min(b, s + step / 4))); } }
  const masts = inst(mast, steel, 'trainMasts', Math.max(1, at.length)), m = new THREE.Matrix4(), r = new THREE.Matrix4(); at.forEach((p, i) => masts.setMatrixAt(i, m.makeRotationY(Math.atan2(p.dx, p.dz)).setPosition(p.x, p.y, p.z))); masts.count = at.length; masts.frustumCulled = true; masts.computeBoundingSphere();
  const wire = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)), new THREE.LineBasicMaterial({ color: 0x1c1e20 })); wire.name = 'trainWires'; root.add(wire);
  const tick = (t, dark = 0) => {
    let i = 0, a = 0, b = 0; for (const q of lines) for (const way of [0, 1]) for (const c of carsAt(q, t, way)) { r.makeRotationY(c.yaw).setPosition(c.x, c.y, c.z); body.setMatrixAt(i, r); glass.setMatrixAt(i++, r); if (c.nose > 0) eyes.setMatrixAt(a++, r); if (c.nose < 0) tails.setMatrixAt(b++, r); }
    for (const [o, k] of [[body, i], [glass, i], [eyes, a], [tails, b]]) { o.count = k; o.visible = k > 0; if (k) o.instanceMatrix.needsUpdate = true; } glow.color.setScalar(0.1 + 0.8 * dark); bright.color.setScalar(0.5 + 0.9 * dark);
  };
  tick(0); return { root, tick, lines };
}
