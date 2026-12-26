// Smoke from chimneys: rises, leans with the wind and thins out; the graphics card works out the same sum as puffAt().
import test from 'node:test';
import assert from 'node:assert/strict';
import { SMOKE, fires, burning, puffAt, PUFF_GLSL, ChimneySmoke } from '../src/chimsmoke.js';

const stacks = Array.from({ length: 400 }, (_, i) => ({ x: (i % 20) * 13.7 - 130, y: 8 + (i % 3), z: Math.floor(i / 20) * 17.3 - 160 }));
const down = (p) => p.x * SMOKE.wind[0] + p.z * SMOKE.wind[1];

test('a puff starts at the pot, small, and rises, leans downwind, grows and is gone at the end', () => {
  for (const own of [0, 0.13, 0.42, 0.69]) {
    const t0 = (1 - ((own * 7) % 1)) * SMOKE.life; let was = null;      // puff 0 leaves the pot at t0
    for (let g = 0; g < 0.999; g += 0.02) {
      const p = puffAt(own, 0, t0 + g * SMOKE.life + 1e-6); if (g === 0) assert.ok(Math.hypot(p.x, p.y, p.z) < 0.01 && p.r < 0.2 && p.a < 0.01, JSON.stringify(p));
      if (was) { assert.ok(p.y > was.y && p.r > was.r, `${own} ${g}`); assert.ok(Math.hypot(p.x - was.x, p.z - was.z) < 0.6, 'never jumps'); if (g > 0.15) assert.ok(p.a <= was.a); } was = p;
    }
    assert.ok(was.a < 0.01, `faded before it starts again: ${was.a}`); assert.ok(Math.abs(was.y - SMOKE.rise) < 0.2 && down(was) > 5 && down(was) < 10, JSON.stringify(was));
  }
  assert.ok(Math.abs(Math.hypot(...SMOKE.wind) - 1) < 0.01);
});

test('the shader works out the same place, size and strength', () => {
  const js = PUFF_GLSL.replace(/vec3 at = aAt \+ vec3\((.*)\);/, 'const at = [$1];').replace(/float (\w+) =/g, 'const $1 =').replace('sway = sin', 'sway = sin').replace(/aPuff\.x/g, 'own').replace(/aPuff\.y/g, 'k').replace('vA =', 'const vA =');
  const run = new Function('own', 'k', 'uT', 'fract', 'sin', 'pow', 'min', js + '; return { x: at[0], y: at[1], z: at[2], r, a: vA };');
  for (let i = 0; i < 200; i++) {
    const own = (i * 0.0131) % 0.7, k = i % SMOKE.puffs, t = i * 1.37, a = puffAt(own, k, t), b = run(own, k, t, (v) => v - Math.floor(v), Math.sin, Math.pow, Math.min);
    for (const q of ['x', 'y', 'z', 'r', 'a']) assert.ok(Math.abs(a[q] - b[q]) < 1e-6, `${q}: ${a[q]} vs ${b[q]}`);
  }
});

test('more fires in the evening than by day, always the same houses, and fewer on Low', () => {
  const H = fires(stacks.slice(0, 100)), n = (m) => burning(H, m); assert.ok(H.length > 55 && H.length < 85, String(H.length));
  assert.ok(n('day') > 15 && n('day') < n('golden') && n('golden') < n('dusk') && n('night') < n('dusk'), `${n('day')} ${n('golden')} ${n('dusk')} ${n('night')}`);
  assert.equal(n('dusk'), H.length); assert.deepEqual(fires(stacks.slice(0, 100).reverse()), H);
  assert.equal(fires(stacks, 'low').length, SMOKE.most.low); assert.equal(fires(stacks, 'high').length, SMOKE.most.high); assert.ok(SMOKE.most.low < SMOKE.most.medium);
  assert.ok(H[0].y >= 8.3, 'from the top of the pots'); assert.deepEqual(fires([]), []);
});

test('one draw for the whole town, with as many puffs as fires burn', () => {
  const H = fires(stacks.slice(0, 100)), v = new ChimneySmoke(H, { value: 0 }), light = { color: { r: 1, g: 1, b: 1 }, intensity: 1 };
  v.light(light, light, 'day'); assert.equal(v.mesh.geometry.instanceCount, burning(H, 'day') * SMOKE.puffs); v.light(light, light, 'dusk'); assert.equal(v.mesh.geometry.instanceCount, H.length * SMOKE.puffs);
  const s = v.mesh.geometry.boundingSphere; for (const q of H) for (let k = 0; k < SMOKE.puffs; k++) { const p = puffAt(q.own, k, 3.3); assert.ok(Math.hypot(q.x + p.x - s.center.x, q.y + p.y - s.center.y, q.z + p.z - s.center.z) + p.r < s.radius); }
  assert.ok(v.mesh.material.depthWrite === false && v.mesh.material.transparent); v.dispose();
});
