// The wheels of the few cars right beside you, as they are when you crouch next to one: a tire with grooves and a wall that bulges, a rim with a lip, twin
// spokes that stand out over a brake disc, a hub with its nuts. Drawn over the plain wheel (carview.js) with the car trim's own material, which tells rubber
// from bare metal by color, so it takes no program of its own and nothing has to be hidden.
import * as THREE from '../vendor/three.module.min.js';
import { Maker } from './closeup.js';

/** CARS: how many, by the picture's quality; REACH: m to the middle of the car; SIDES: corners round the tire */
export const WHEELS = { CARS: { low: 0, medium: 1, high: 4 }, REACH: 9, SIDES: 36, SPOKES: 5, NUTS: 5, FACE: 0.875, OUT: 0.9 };      // FACE: where the plain wheel ends, m from the middle of the car; OUT: where this one does
const C = (hex) => new THREE.Color(hex).toArray(), TIRE = C('#131313'), RIM = C('#a3a6ab'), DISC = C('#85878a'), DARK = C('#08080a'), CAP = C('#1b1c1e');

let made = null;
/** One wheel, looked at along x: its radius is 1 (y and z), x is meters from the middle of a car to its outside */
export function wheelShape() {
  if (made) return made; const M = new Maker(2600, 2600), n = WHEELS.SIDES, F = WHEELS.FACE, groove = (x) => [[1.012, x - 0.007], [0.97, x], [1.012, x + 0.007]], open = (k) => { M.i -= k * 3; M.v -= k + 1; };      // (open: without the lid a turned thing ends in, which comes last)
  // tread and wall: two grooves, a shoulder, a bulge, down to the bead
  M.color(TIRE).lathe(0, 0, 0, [[0.985, 0.69], ...groove(0.745), ...groove(0.8), [1.012, F - 0.022], [0.99, F - 0.001], [0.935, F + 0.016], [0.86, F + 0.023], [0.745, F + 0.014]], n, 'x'); open(n);
  // the rim's lip, and in behind it
  M.color(RIM).lathe(0, 0, 0, [[0.752, F + 0.002], [0.735, F + 0.0235], [0.7, F + 0.022], [0.675, F + 0.003]], n, 'x'); open(n);
  M.color(DARK).lathe(0, 0, 0, [[0.69, F + 0.002], [0.68, F + 0.003]], n, 'x'); M.color(DISC).lathe(0, 0, 0, [[0.52, F + 0.004], [0.5, F + 0.009]], 24, 'x');
  // spokes in pairs: a flat back, sides that lean, wider at the rim
  M.color(RIM); for (let i = 0; i < WHEELS.SPOKES; i++) for (const s of [-1, 1]) {
    const a = i / WHEELS.SPOKES * 6.2832 + 0.3, at = (r, off, x) => { const c = Math.cos(a), k = Math.sin(a); return [x, r * k + off * c, r * c - off * k]; }, ends = [[0.12, 0.045, 0.034, F + 0.019], [0.42, 0.075, 0.036, F + 0.016], [0.7, 0.15, 0.05, F + 0.019]];
    const row = (dy, x, low) => ends.map(([r, mid, w, top]) => at(r, s * mid + dy * (low ? w * 1.35 : w), low ? F + 0.004 : top)), L = [row(-1, 0, true), row(-1), row(1), row(1, 0, true)], side = (k) => [0.35, k * Math.cos(a), -k * Math.sin(a)];
    for (const [p, q, nor] of [[L[0], L[1], side(-1)], [L[1], L[2], [1, 0, 0]], [L[2], L[3], side(1)]]) { const v = M.v; for (let e = 0; e < 3; e++) { M.vert(...p[e], ...nor); M.vert(...q[e], ...nor); } for (let e = 0; e < 2; e++) M.quad(v + e * 2, v + e * 2 + 1, v + e * 2 + 3, v + e * 2 + 2); }
  }
  M.color(RIM).lathe(0, 0, 0, [[0.215, F + 0.004], [0.205, F + 0.02], [0.18, F + 0.0225], [0.085, F + 0.0225]], 16, 'x'); M.color(CAP).lathe(0, 0, 0, [[0.078, F + 0.022], [0.07, F + 0.0245]], 10, 'x');
  M.color(DISC); for (let i = 0; i < WHEELS.NUTS; i++) { const a = i / WHEELS.NUTS * 6.2832 + 0.93; M.lathe(0, Math.sin(a) * 0.137, Math.cos(a) * 0.137, [[0.026, F + 0.021], [0.021, F + 0.0248]], 6, 'x'); }
  if (M.short) throw new Error('carwheel: no room'); const g = new THREE.BufferGeometry(), cut = (A, k) => new THREE.BufferAttribute(A.slice(0, k * 3), 3);
  g.setAttribute('position', cut(M.pos, M.v)); g.setAttribute('normal', cut(M.nor, M.v)); g.setAttribute('color', cut(M.col, M.v)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(M.idx.subarray(0, M.i)), 1)); return (made = g);
}

const T = new THREE.Matrix4();
/** The four wheels of a car: car: its matrix (it blows a car of size 1 up to its own); K: { r, h } of its kind, z: the axles, in meters of a car wid x K.h x len; written into out from the i-th on */
export function placeWheels(out, i, car, K, z, wid, len) {
  for (const s of [1, -1]) for (const c of [z, -z]) {
    T.set(s / wid, 0, 0, 0, 0, K.r / K.h, 0, K.r / K.h, 0, 0, s * K.r / len, c / len, 0, 0, 0, 1).premultiply(car).toArray(out, i++ * 16);      // (the other side's: the same wheel, turned half round)
  }
  return i;
}
