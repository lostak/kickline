import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLARE, Sight, makeGlare, open, wayTo } from '../src/glare.js';
import * as THREE from '../vendor/three.module.min.js';

const flat = () => 0, sun = [0, Math.sin(0.15), Math.cos(0.15)], eye = { x: 0, y: 1.7, z: 0 };
const block = (x0, x1, z0, z1, h) => (x, z) => (x > x0 && x < x1 && z > z0 && z < z1 ? h : 0);
const see = (height, s = sun) => { const S = new Sight(); S.look(height, eye, s, 0.016); return S; };

test('open sky shows, a wall in the way hides it, a wall it goes over does not', () => {
  assert.equal(open(flat, 0, 1.7, 0, ...sun), 1);
  const up = (d) => 1.7 + Math.tan(0.15) * d;
  assert.equal(open(block(-5, 5, 40, 52, up(52) + 1), 0, 1.7, 0, ...sun), 0); assert.equal(open(block(-5, 5, 40, 52, up(40) - 1), 0, 1.7, 0, ...sun), 1);
  assert.equal(open(flat, 0, 1.7, 0, 0, -0.1, 1), 0, 'below the ground there is no sky');
});

test('it looks in a ring round the sun, all as far from it', () => {
  const all = Array.from({ length: GLARE.WAYS }, (_, i) => wayTo(sun, i)); for (const d of all) assert.ok(Math.abs(Math.hypot(d[0] - sun[0], d[1] - sun[1], d[2] - sun[2]) - GLARE.OFF) < 1e-9);
  assert.ok(wayTo(sun, GLARE.WAYS / 4)[1] > sun[1], 'a quarter round is up'); assert.deepEqual(wayTo(sun, GLARE.WAYS), sun);
  // the picture's right, as three's camera has it when it looks at the sun
  const c = new THREE.PerspectiveCamera(); c.lookAt(...sun); c.updateMatrixWorld(true); const right = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), w = wayTo(sun, 0); assert.ok((w[0] - sun[0]) * right.x + (w[2] - sun[2]) * right.z > GLARE.OFF * 0.99);
});

test('no glow from behind a building; from an edge only on the open side', () => {
  assert.ok(see(flat).all > 0.99); assert.equal(see(block(-30, 30, 20, 60, 60)).all, 0);
  const s = see(block(0, 60, 20, 60, 60)), c = new THREE.PerspectiveCamera(); c.lookAt(...sun); c.updateMatrixWorld(true); const right = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0);
  const open_ = right.x > 0 ? GLARE.WAYS / 2 : 0, shut = right.x > 0 ? 0 : GLARE.WAYS / 2; assert.equal(s.ways[open_], 1); assert.equal(s.ways[shut], 0);
});

test('it takes one direction a frame and fades, never jumps', () => {
  const S = new Sight(); let n = 0; S.look((x, z) => (n++, 0), eye, sun, 0.016); const whole = n; n = 0; S.look((x, z) => (n++, 0), eye, sun, 0.016); assert.ok(n < whole / 8);
  let last = S.all; for (let i = 0; i < 200; i++) { const a = S.look(() => 99, eye, sun, 1 / 60); assert.ok(a <= last + 1e-9 && last - a < 0.09, `${last} to ${a}`); last = a; } assert.ok(last < 0.02);
});

test('drawn over the sun, facing you, and not at all when it is hidden or behind you', () => {
  const g = makeGlare(), c = new THREE.PerspectiveCamera(60, 2, 0.1, 500), d = new THREE.Vector3(...sun), hue = new THREE.Color(1, 0.8, 0.5); c.position.set(3, 2, 1); c.lookAt(3 + d.x, 2 + d.y, 1 + d.z); c.updateMatrixWorld(true);
  assert.equal(g.at(c, d, hue, 1, see(flat)), true); const p = g.mesh.position.clone().project(c); assert.ok(Math.abs(p.x) < 1e-3 && Math.abs(p.y) < 1e-3);
  assert.equal(g.at(c, d, hue, 1, see(block(-30, 30, 20, 60, 60))), false); assert.equal(g.mesh.visible, false); assert.equal(g.at(c, d, hue, 0, see(flat)), false);
  c.lookAt(3 - d.x, 2 - d.y, 1 - d.z); c.updateMatrixWorld(true); assert.equal(g.at(c, d, hue, 1, see(flat)), false); g.dispose();
});

test('High keeps its real rays: this is for what has none', () => {
  const r = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'); assert.match(r, /!\(this\.post && this\.post\.rays\) \? rayLight/);
});
