// Wave function collapse (src/wfc.js): every side fits, a seed always gives the same grid, and what is asked for is kept to.
import test from 'node:test';
import assert from 'node:assert/strict';
import { collapse, turns } from '../src/wfc.js';

const PIPES = [...turns({ k: 'line', sides: ['p', ' ', 'p', ' '], weight: 4 }, 2), ...turns({ k: 'bend', sides: ['p', 'p', ' ', ' '], weight: 4 }), ...turns({ k: 'none', sides: [' ', ' ', ' ', ' '], weight: 2 }, 1)];
const fitsAll = (cells, w, h, T) => { for (let c = 0; c < w * h; c++) { const x = c % w, y = (c / w) | 0; if (x + 1 < w && T[cells[c]].sides[1] !== T[cells[c + 1]].sides[3]) return false; if (y + 1 < h && T[cells[c]].sides[2] !== T[cells[c + w]].sides[0]) return false; } return true; };
test('quarter turns go round clockwise and share the weight', () => {
  const t = turns({ sides: ['a', 'b', 'c', 'd'], weight: 8 }); assert.deepEqual(t.map((q) => q.sides.join('')), ['abcd', 'dabc', 'cdab', 'bcda']); assert.deepEqual(t.map((q) => q.weight), [2, 2, 2, 2]);
});
test('every side fits its neighbor, for a hundred seeds, and nothing leads off where it may not', () => {
  const w = 12, h = 9, only = (x, y, t) => !(y === 0 && t.sides[0] === 'p') && !(x === w - 1 && t.sides[1] === 'p') && !(y === h - 1 && t.sides[2] === 'p') && !(x === 0 && t.sides[3] === 'p');
  for (let seed = 1; seed <= 100; seed++) { const q = collapse({ w, h, tiles: PIPES, seed, only }); assert.ok(q, `seed ${seed}`); assert.ok(fitsAll(q.cells, w, h, PIPES)); for (let c = 0; c < w * h; c++) assert.ok(only(c % w, (c / w) | 0, PIPES[q.cells[c]])); }
});
test('the same seed gives the same grid, another another; weights count', () => {
  const o = { w: 14, h: 14, tiles: PIPES }; assert.deepEqual(collapse({ ...o, seed: 5 }), collapse({ ...o, seed: 5 })); assert.notDeepEqual(collapse({ ...o, seed: 5 }).cells, collapse({ ...o, seed: 6 }).cells);
  const share = (T) => { let n = 0; for (let s = 1; s < 20; s++) for (const c of collapse({ w: 10, h: 10, tiles: T, seed: s }).cells) n += T[c].k === 'none'; return n; }; assert.ok(share(PIPES.map((t) => ({ ...t, weight: t.k === 'none' ? 20 : t.weight }))) > 1.5 * share(PIPES));
});
test('what can not be is said at once, and a finished grid can be turned down', () => {
  assert.equal(collapse({ w: 3, h: 3, tiles: [{ sides: ['a', 'x', 'b', 'x'] }], seed: 1 }), null); let n = 0; const q = collapse({ w: 6, h: 6, tiles: PIPES, seed: 2, good: () => ++n === 3 }); assert.equal(n, 3); assert.ok(q.tries >= 3); assert.equal(collapse({ w: 6, h: 6, tiles: PIPES, seed: 2, tries: 4, good: () => false }), null);
});
