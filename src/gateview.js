// Level crossings as they look: on both sides of the track a post with the crossed boards and two red lamps that flash by
// turns, and a striped barrier that comes down over the half of the street that drives up to it (trainlines.js gatesOf,
// gateAt). Four draws for all of them. tests/trainlines.accuracy.test.js.
import * as THREE from '../vendor/three.module.min.js';
import { Shape } from './matsuri.js';
import { meshOf } from './trainview.js';

const PIVOT = 1.08, UP = 1.46, LAMP = { y: 2.35, x: 0.34, r: 0.15 };
/** The post with everything that stands still; x: toward the street */
export function postShape(na = true) {
  const S = new Shape(), gray = '#b9bdbf', black = '#17181a', white = '#eeeeea', red = '#c02a22', y = LAMP.y; S.box(-0.25, 0.25, 0, 0.1, -0.25, 0.25, '#8d8f90'); S.box(-0.06, 0.06, 0, 3.55, -0.06, 0.06, gray); S.box(-0.24, 0.1, 0.72, 1.3, -0.2, 0.2, '#9da1a3'); S.box(-0.5, 0.5, y - 0.03, y + 0.03, -0.03, 0.03, black);
  for (const x of [-LAMP.x, LAMP.x]) S.box(x - 0.23, x + 0.23, y - 0.23, y + 0.23, -0.05, 0.05, black);
  // (the two boards: each a strip turned 45 degrees, red at its ends outside North America)
  const c = Math.SQRT1_2, w = 0.11, L = 0.62, Y = 3.25; for (const s of [1, -1]) for (const f of [1, -1]) { const z = f * (s > 0 ? 0.085 : 0.075), strip = (a, b, color) => { const p = (u, v) => [s * u * c - v * c * s, Y + u * c + v * c, z], q = [p(a, -w), p(b, -w), p(b, w), p(a, w)]; S.face(f * s > 0 ? q : q.reverse(), color); }; if (na) strip(-L, L, white); else { strip(-L * 0.62, L * 0.62, white); strip(-L, -L * 0.62, red); strip(L * 0.62, L, red); } }
  return S;
}
/** The barrier, 1 m of it standing for its whole length, and what weighs it down at the other end */
export function armShape() { const S = new Shape(), n = 8; for (let i = 0; i < n; i++) S.box(i / n, (i + 1) / n, -0.06, 0.06, -0.025, 0.025, i % 2 ? '#f2f2ee' : '#c9291f', { bottom: true }); S.box(-0.16, 0, -0.14, 0.14, -0.09, 0.09, '#4b4e50', { bottom: true }); return S; }
const lampShape = (x) => { const S = new Shape(), n = 10, c = [2.2, 0.07, 0.04]; for (const f of [1, -1]) for (let i = 1; i < n - 1; i++) { const p = (k) => { const t = (k / n) * Math.PI * 2 * f; return [x + LAMP.r * Math.cos(t), LAMP.y + LAMP.r * Math.sin(t), f * 0.06]; }; S.face([p(0), p(i), p(i + 1), p(i + 1)], c); } return S; };
/** gates: [[gatesOf a crossing], ...]; y(x, z): the ground. Returns { root, tick(t, [gateAt of each crossing]) } */
export function drawGates(gates, y, { na = true } = {}) {
  const root = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 }), red = new THREE.MeshBasicMaterial({ vertexColors: true }), all = gates.flatMap((g, i) => g.map((q) => ({ ...q, i, y: y(q.x, q.z), yaw: Math.atan2(-q.iz, q.ix) }))), n = Math.max(1, all.length); root.name = 'gates';
  const inst = (S, mat, name) => { const o = new THREE.InstancedMesh(meshOf(S, mat, name).geometry, mat, n); o.name = name; o.frustumCulled = false; o.count = all.length; o.visible = all.length > 0; root.add(o); return o; }, post = inst(postShape(na), paint, 'gatePosts'), arm = inst(armShape(), paint, 'gateArms'), lamps = [inst(lampShape(-LAMP.x), red, 'gateLampsA'), inst(lampShape(LAMP.x), red, 'gateLampsB')];
  const base = all.map((q) => new THREE.Matrix4().makeRotationY(q.yaw).setPosition(q.x, q.y, q.z)), m = new THREE.Matrix4(), e = new THREE.Euler(), v = new THREE.Vector3(0, PIVOT, 0.13), q0 = new THREE.Quaternion(), s = new THREE.Vector3(); base.forEach((b, i) => post.setMatrixAt(i, b)); let was = '';
  const tick = (t, at) => {
    const now = at.map((a) => a.down.toFixed(3)).join(); if (now !== was) { was = now; all.forEach((q, i) => { q0.setFromEuler(e.set(0, 0, UP * (1 - at[q.i].down))); arm.setMatrixAt(i, m.compose(v, q0, s.set(q.len, 1, 1)).premultiply(base[i])); }); arm.instanceMatrix.needsUpdate = true; }
    const on = Math.floor(t * 1.8) % 2; lamps.forEach((o, k) => { let c = 0; if (k === on) all.forEach((q, i) => { if (at[q.i].flash) o.setMatrixAt(c++, base[i]); }); o.count = c; o.visible = c > 0; if (c) o.instanceMatrix.needsUpdate = true; });
  };
  tick(0, gates.map(() => ({ flash: false, down: 0 }))); return { root, tick };
}
