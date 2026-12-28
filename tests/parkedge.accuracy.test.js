import test from 'node:test';
import assert from 'node:assert/strict';
import { pouredFloor, pointInPoly, POURED, EDGE_REACH } from '../src/geo.js';

// a park turned against the mesh, the case that showed teeth
const park = [[-40, -20], [30, -35], [45, 10], [20, 14], [16, 32], [-30, 25]].map(([x, z]) => ({ x, z }));
const T = 10, floor = pouredFloor(park);
const at = (x, z) => floor(Math.floor(x / T) * T, Math.floor(z / T) * T, T)(x, z);

test('the share says inside or outside exactly as the outline does, and is half on the outline', () => {
  for (let x = -60; x < 60; x += 1.7) for (let z = -50; z < 50; z += 1.3) assert.equal(at(x, z) > POURED / 2, pointInPoly(x, z, park), `${x} ${z}`);
  park.forEach((a, i) => { const b = park[(i + 1) % park.length]; for (const t of [0.2, 0.5, 0.8]) assert.ok(Math.abs(at(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) - POURED / 2) < 1e-6); });
});

test('neighboring squares agree along their common side', () => {
  for (let i = -6; i < 6; i++) for (let j = -6; j < 6; j++) for (let k = 0; k <= T; k += 2.5) {
    assert.ok(Math.abs(floor(i * T, j * T, T)((i + 1) * T, j * T + k) - floor((i + 1) * T, j * T, T)((i + 1) * T, j * T + k)) < 1e-9);
  }
});

test('drawn over a mesh of 2.5 m the edge stays within 8 cm of the outline, where in-or-out alone was off by over a meter', () => {
  const R = 2.5, drawn = (f, x, z) => {      // what the graphics card makes of it: straight between the corners of a triangle
    const i = Math.floor(x / R), j = Math.floor(z / R), u = x / R - i, v = z / R - j, g = (a, b) => f((i + a) * R, (j + b) * R);
    return u + v < 1 ? g(0, 0) * (1 - u - v) + g(1, 0) * u + g(0, 1) * v : g(1, 1) * (u + v - 1) + g(0, 1) * (1 - u) + g(1, 0) * (1 - v);
  };
  const off = (f) => { let most = 0; park.forEach((a, i) => {
    const b = park[(i + 1) % park.length], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
    for (let s = 6; s < l - 6; s += 0.31) { const x = a.x + (b.x - a.x) * s / l, z = a.z + (b.z - a.z) * s / l; for (let d = 0; d < 3; d += 0.02) for (const w of [-d, d]) if (d > most && (drawn(f, x + nx * w, z + nz * w) > POURED / 2) !== pointInPoly(x + nx * w, z + nz * w, park)) most = d; }
  }); return most; };
  assert.ok(off(at) < 0.08, `off by ${off(at)}`);
  assert.ok(off((x, z) => (pointInPoly(x, z, park) ? POURED : 0)) > 0.8);
});

test('no park, no concrete; far from the edge nothing is worked out', () => {
  assert.equal(pouredFloor(null)(0, 0, T)(1, 1), 0);
  assert.equal(floor(-10, -5, T)(3, 3), POURED); assert.equal(floor(200, 200, T)(203, 203), 0); assert.ok(EDGE_REACH > 3.6);      // (more than a mesh square's diagonal)
});
