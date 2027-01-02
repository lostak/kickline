// No slits in the ground: along every edge between two tiles of a real level's ground, cut finely or coarsely, both sides are one line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hemTile } from '../src/render.js';

const land = (x, z) => 0.8 * Math.sin(x * 0.31) + 0.5 * Math.cos(z * 0.47 + x * 0.1), T = 10;
const tile = (i, j, n) => { const pos = [7, 7, 7]; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = i * T + a * T / (n - 1), z = j * T + b * T / (n - 1); pos.push(x, land(x, z), z); } return pos; };
// the height of a tile's own edge at a place along it: the straight line between its points
const edge = (pos, n, side, t) => { const f = t * (n - 1), b = Math.min(n - 2, Math.floor(f)), y = (q) => pos[(1 + (side === 0 ? q : side === 1 ? (n - 1) * n + q : side === 2 ? q * n : q * n + n - 1)) * 3 + 1]; return y(b) + (y(b + 1) - y(b)) * (f - b); };

test('a fine tile beside a coarser one: one line, to a hundredth of a millimeter; its inside and its corners stay', () => {
  for (const n of [25, 21, 17, 5, 3]) for (const m of [2, 3, 5, 9, 11, 21]) for (let side = 0; side < 4; side++) {
    const [di, dj] = [[-1, 0], [1, 0], [0, -1], [0, 1]][side], mine = tile(3, 4, n), was = [...mine], other = tile(3 + di, 4 + dj, m), theirs = [...other]; hemTile(mine, 1, n, [0, 1, 2, 3].map((k) => (k === side ? m : n))); hemTile(other, 1, m, [0, 1, 2, 3].map((k) => (k === (side ^ 1) ? n : m))); assert.ok([...mine, ...other].every(Number.isFinite), `${n} to ${m}: a point with no height is a hole`);
    let before = 0; for (let k = 0; k <= 200; k++) { const t = k / 200; assert.ok(Math.abs(edge(mine, n, side, t) - edge(other, m, side ^ 1, t)) < 1e-5, `${n} to ${m}, side ${side}`); before = Math.max(before, Math.abs(edge(was, n, side, t) - edge(theirs, m, side ^ 1, t))); }
    if (n !== m) assert.ok(before > 0.001, `there was a slit of ${(before * 100).toFixed(1)} cm`);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const k = (1 + a * n + b) * 3 + 1, on = [a === 0, a === n - 1, b === 0, b === n - 1][side]; if (!on || ((a === 0 || a === n - 1) && (b === 0 || b === n - 1))) assert.equal(mine[k], was[k]); }
  }
});
