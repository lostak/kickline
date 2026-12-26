// The edge of a pool (poolrim.js): the ground follows the curve, has no hole or fold, and the wall starts at the coping.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moveRim, rimPoints, rimSdf } from '../src/poolrim.js';
import { flatPatches } from '../src/citylayout.js';
import { bowl, poolHeight, poolShape, featureHeight } from '../src/world.js';

const KINDS = ['kidney', 'clover', 'keyhole', 'deathbox', 'round'];
const land = () => 0;
function square(pools, x0, z0, res, n, K) {
  const h = (x, z) => Math.min(0, ...pools.map((f) => featureHeight(f, x, z) ?? 0)), d = { pos: [], nor: [], uv: [], wood: [], idx: [] };
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = x0 + a * res, z = z0 + b * res; d.pos.push(x, h(x, z), z); d.nor.push(0, 1, 0); d.uv.push(0, 0); d.wood.push(h(x, z) < 0 ? 0 : 1); }
  const R = rimPoints(pools, x0, z0, n, res); if (R) moveRim(d, 0, R, h, land, [[d.uv, 2, (x, z) => [x, z]], [d.wood, 1, (x, z) => [h(x, z) < 0 ? 0 : 1]]]);
  flatPatches(d, 0, n, K, R); return { d, R, h };
}
function* squares(pools, res, n, K) {
  const T = (n - 1) * res;
  for (let x0 = -10; x0 < 10; x0 += T) for (let z0 = -10; z0 < 10; z0 += T) yield { x0, z0, ...square(pools, x0, z0, res, n, K) };
}

test('every pool, on every fineness of ground: each piece belongs to the deck or to the wall, and they cover the ground once', () => {
  for (const kind of KINDS) for (const [res, n, K] of [[0.25, 41, 10], [10 / 24, 25, 4], [0.5, 21, 4], [0.625, 17, 4]]) {
    const pools = [poolShape(kind, 0.13, -0.21, 6)]; let area = 0, met = 0;
    for (const { d, R } of squares(pools, res, n, K)) {
      const P = d.pos; if (R) met++;
      for (let t = 0; t < d.idx.length; t += 3) {
        const v = [0, 1, 2].map((k) => d.idx[t + k] * 3), [a, b, c] = v, up = ((P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2])) / 2;
        assert.ok(up > -2e-3, `${kind} ${res}: folded over by ${up}`); area += up;
        const s = v.map((q) => rimSdf(pools, P[q], P[q + 2]));
        assert.ok(!(Math.min(...s) < -0.06 && Math.max(...s) > 0.03), `${kind} ${res}: a triangle from the deck into the pool, ${s}`);
        // the deck stays level up to the coping, in its own material
        if (Math.max(...s) > 0.03) assert.ok(v.every((q) => P[q + 1] === 0 && d.nor[q + 1] === 1 && d.wood[q / 3] === 1), `${kind} ${res}: the deck dips`);
        else if (Math.min(...s) < -0.06) assert.ok(v.every((q) => d.wood[q / 3] === 0), 'the wall is the pool\'s');
      }
    }
    assert.ok(met >= 1); assert.ok(Math.abs(area - 400) < 0.5, `${kind} ${res}: ${area} of 400 m2`);
  }
});

test('squares side by side move the points they share to the same place', () => {
  const pools = [poolShape('kidney', 0.4, 0.3, 7), bowl(-8.2, 7.7, 1, 2, 1.6)], at = new Map(); let shared = 0;
  for (const { d, x0, z0 } of squares(pools, 0.25, 41, 10)) for (let a = 0; a < 41; a++) for (let b = 0; b < 41; b++) {
    if (a % 40 && b % 40) continue;
    const key = `${(x0 + a * 0.25).toFixed(2)},${(z0 + b * 0.25).toFixed(2)}`, q = (a * 41 + b) * 3, p = [d.pos[q], d.pos[q + 1], d.pos[q + 2]];
    if (at.has(key)) { at.get(key).forEach((v, k) => assert.ok(Math.abs(v - p[k]) < 1e-9, key)); shared++; } else at.set(key, p);
  }
  assert.ok(shared > 100);
});

test('the wall is straight under the coping and the whole ring of it faces into the pool', () => {
  for (const kind of KINDS) {
    const pools = [poolShape(kind, 0.13, -0.21, 6)]; let n = 0;
    for (const { d, R } of squares(pools, 0.25, 41, 10)) if (R) for (const [p, q] of R.wall) {
      const [x, y, z] = d.pos.slice(q * 3, q * 3 + 3), low = d.pos.slice(q * 3 + 3, q * 3 + 6), [nx, ny, nz] = d.nor.slice(q * 3, q * 3 + 3); n++;
      assert.ok(Math.abs(rimSdf(pools, x, z)) < 0.02 && y === 0 && p < 41 * 41); assert.ok(low[1] < -0.06, `${kind}: ${low[1]}`);
      assert.ok(rimSdf(pools, x + nx * 0.2, z + nz * 0.2) < 0 && ny < 0.62, `${kind}: faces ${nx.toFixed(2)}, ${ny.toFixed(2)}, ${nz.toFixed(2)}`);
    }
    assert.ok(n > 60);
  }
});

test('no step runs down the wall where the straight part under the coping begins', () => {
  for (const kind of KINDS) {
    const f = poolShape(kind, 0, 0, 7); let worst = 0;
    for (let x = f.bx0; x < f.bx1; x += 0.05) for (let z = f.bz0; z < f.bz1; z += 0.05) {
      const e = -rimSdf([f], x, z); if (e < 0.3) continue;
      const y = poolHeight(f, x, z); for (const [dx, dz] of [[0.05, 0], [0, 0.05]]) worst = Math.max(worst, Math.abs(poolHeight(f, x + dx, z + dz) - y));
    }
    assert.ok(worst < 0.14, `${kind}: ${(worst * 100).toFixed(1)} cm within 5 cm`);
  }
});
