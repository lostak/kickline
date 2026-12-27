// The banks of rivers and docks (shorebank.js): their foot and top are lines, whatever way they cross the grid, and nothing gapes between tiles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SQUARES, bankMesh, hasBank, onShore } from '../src/shorebank.js';
import { LAP } from '../src/water.js';

const T = 10, res = T / SQUARES, N = 8;
const smooth = (t) => t * t * (3 - 2 * t), land = (depth, high = 3) => (x, z) => { const d = depth(x, z); return d <= -LAP ? high : high * (1 - smooth(Math.min(1, (d + LAP) / LAP))); };
const straight = (turn, off = 1.3) => (x, z) => x * Math.cos(turn) + z * Math.sin(turn) - off, round = (x, z) => 31 - Math.hypot(x - 3, z + 2);
const field = (depth, kept = () => false, coarse = 10) => { const m = new Map(); for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) { const k = kept(i, j); m.set(i + ',' + j, { kept: k, bank: !k && hasBank(depth, LAP, T, i * T, j * T), res: k ? res : coarse }); } return m; };
const build = (depth, kept, coarse) => { const tiles = field(depth, kept, coarse), height = land(depth); return { tiles, height, ...bankMesh({ tiles, T, depth, lap: LAP, height, edge: height }) }; };

test('a tile is cut anew when a bank comes through it, not for water or land alone', () => {
  const d = straight(0, 0); assert.equal(hasBank(d, LAP, T, -5, 0), true); assert.equal(hasBank(d, LAP, T, -30, 0), false); assert.equal(hasBank(d, LAP, T, 20, 0), false); assert.equal(hasBank(d, LAP, T, -10, 0), true);
});

test('points beside the foot or the top edge step onto it, by less than half a square and a bit; the others stay', () => {
  const d = straight(0.6, 0); let foot = 0, top = 0;
  for (let x = -20; x <= 20; x += res) for (let z = -20; z <= 20; z += res) {
    const q = onShore(d, LAP, res, x, z), v = d(x, z); if (!q) { assert.ok(Math.min(Math.abs(v), Math.abs(v + LAP)) >= res / 2 - 1e-9); continue; }
    assert.ok(Math.hypot(q[0] - x, q[1] - z) <= res / 2 + 0.01); const w = d(...q); if (Math.abs(w) < 0.03) foot++; else { assert.ok(Math.abs(w + LAP) < 0.03, `${w}`); top++; }
  }
  assert.ok(foot > 10 && top > 10);
});

test('the water\'s edge is a line, not a saw: along the shore the drawn bank stands no more than a hand above the water', () => {
  for (const depth of [0, 0.3, Math.PI / 4, 1.1, 2.5].map((a) => straight(a)).concat(round)) {
    const { pos, idx } = build(depth); assert.ok(idx.length > 100); let worst = 0, lines = 0;
    // every side of a triangle that crosses the shore: how high it is there
    for (let k = 0; k < idx.length; k += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      const p = idx[k + a] * 3, q = idx[k + b] * 3, da = depth(pos[p], pos[p + 2]), db = depth(pos[q], pos[q + 2]); if (Math.max(Math.abs(pos[p]), Math.abs(pos[q]), Math.abs(pos[p + 2]), Math.abs(pos[q + 2])) > (N - 1) * T) continue;
      if (Math.abs(da) < 0.16 && Math.abs(db) < 0.16) lines++; if (da * db >= 0) continue; const t = da / (da - db); worst = Math.max(worst, pos[p + 1] + (pos[q + 1] - pos[p + 1]) * t);
    }
    assert.ok(worst < 0.12, `${worst.toFixed(2)} m of water up the bank`); assert.ok(lines > 20, 'sides of triangles run along the shore');
  }
});

test('no triangle is turned over, and together they cover their tiles', () => {
  for (const depth of [0.2, 0.7, 1.3].map((a) => straight(a)).concat(round)) {
    const { pos, idx, tiles } = build(depth); let sum = 0;
    for (let k = 0; k < idx.length; k += 3) { const [a, b, c] = [0, 1, 2].map((q) => idx[k + q] * 3), s = ((pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2])) / 2; assert.ok(s > -1e-6, `turned over: ${s}`); sum += s; }
    const want = [...tiles.values()].filter((t) => t.bank).length * T * T; assert.ok(Math.abs(sum - want) < want * 0.02, `${sum} of ${want} m²`);
  }
});

test('neighbors agree on every point they share; beside another kind of tile nothing moves', () => {
  const depth = straight(0.5), kept = (i, j) => i === 1 && j === -2 || i === -1 && j === 1, { pos, at, tiles } = build(depth, kept), seen = new Map(); let shared = 0;
  for (let k = 0; k < at.length / 2; k++) {
    const key = at[k * 2] + ',' + at[k * 2 + 1], p = pos.slice(k * 3, k * 3 + 3); if (seen.has(key)) { shared++; assert.deepEqual(p, seen.get(key)); } else seen.set(key, p);
    for (const [i, j] of [[1, -2], [-1, 1]]) if (at[k * 2] >= i * T && at[k * 2] <= (i + 1) * T && at[k * 2 + 1] >= j * T && at[k * 2 + 1] <= (j + 1) * T) assert.deepEqual([p[0], p[2]], [at[k * 2], at[k * 2 + 1]]);
  }
  assert.ok(shared > 30); assert.equal(tiles.get('1,-2').bank, false);
});
