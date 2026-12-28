// A square of the aerial photo on a weak connection (geodata.js sureTile): asked for twice, then the right part of the coarser one
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { sureTile, UP, AGAIN, FIRST, LAST } from '../src/geodata.js';
const run = async (z, x, y, comes, opts = {}) => { const asked = [], drawn = [], waits = []; const up = await sureTile(z, x, y, async (a, b, c) => { asked.push([a, b, c].join('/')); if (!comes(a, asked.length)) throw new Error('lost'); return `${a}/${b}/${c}`; }, (...d) => drawn.push(d), { wait: async (ms) => waits.push(ms), ...opts }); return { up, asked, drawn, waits }; };
test('one that comes is asked for once and drawn whole; one that is lost once is asked for again', async () => {
  let r = await run(17, 70001, 44003, () => true); assert.deepEqual(r, { up: 0, asked: ['17/70001/44003'], drawn: [['17/70001/44003', 0, 0, 256]], waits: [] });
  r = await run(17, 70001, 44003, (z, n) => n === 2); assert.equal(r.up, 0); assert.equal(r.asked.length, 2); assert.deepEqual(r.waits, [AGAIN]); assert.equal(r.drawn.length, 1);
});
test('one that never comes is the part of the coarser square over it, the exact quarter, sixteenth or sixty-fourth', async () => {
  for (const up of [1, 2, 3]) for (const [x, y] of [[70001, 44003], [70006, 44004], [70007, 44007]]) {
    const r = await run(17, x, y, (z) => z === 17 - up), n = 2 ** up, [img, sx, sy, s] = r.drawn[0], [, X, Y] = img.split('/').map(Number); assert.equal(r.up, up); assert.equal(r.drawn.length, 1); assert.equal(s, 256 / n);
    assert.equal(X * n + sx / s, x); assert.equal(Y * n + sy / s, y);      // (the same place on earth)
  }
});
test('with nothing to be had it gives up, and a park that was left asks no more', async () => {
  const r = await run(17, 5, 5, () => false); assert.equal(r.up, null); assert.equal(r.asked.length, 2 + UP); assert.equal(r.drawn.length, 0);
  assert.equal((await run(1, 1, 1, () => false)).asked.length, 3); const s = { aborted: true }, a = await run(17, 5, 5, () => true, { signal: s }); assert.equal(a.up, null); assert.equal(a.asked.length, 0);
});
test('a dead line never holds a park up: at most LAST ms in all, and what took long to fail is not asked for at that size again', async () => {
  let clock = 0; const asked = []; const up = await sureTile(17, 9, 9, async (z, x, y, ms) => { asked.push([z, ms]); clock += ms; throw new Error('timeout'); }, () => {}, { now: () => clock, wait: async (ms) => { clock += ms; } });
  assert.equal(up, null); assert.ok(clock <= LAST + 1, `${clock} ms`); assert.deepEqual(asked, [[17, FIRST], [16, LAST - FIRST]]);
});
test('a map tile lost once is asked for again', async () => {
  const { fetchSurroundTiles } = await import('../src/surround.js'), { makeFrame } = await import('../src/geo.js'), was = globalThis.fetch, seen = new Map(); let lost = 0;
  globalThis.fetch = async (u) => { u = String(u); if (!/\.pbf/.test(u)) return { ok: true, json: async () => ({ tiles: ['https://x/{z}/{x}/{y}.pbf'] }) }; const n = (seen.get(u) || 0) + 1; seen.set(u, n); if (n === 1 && seen.size % 2) { lost++; throw new Error('lost'); } return { ok: true, arrayBuffer: async () => new ArrayBuffer(0) }; };
  try { const T = await fetchSurroundTiles(makeFrame(52.4, 4.9), 600); assert.ok(lost > 0); assert.equal(T.length, seen.size); assert.equal([...seen.values()].reduce((a, b) => a + b, 0), seen.size + lost); } finally { globalThis.fetch = was; }
});
