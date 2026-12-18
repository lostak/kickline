// Load time (perf, Dec 18 2026): a cold load of a non-baked park waited 9.3 s on one USGS 3DEP
// raster. Good rasters are kept in Cache Storage, so a park you've skated before skips that wait.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFrame } from '../src/geo.js';
import { loadLidar } from '../src/geodata.js';

function fakeCaches() {
  const store = new Map();
  return {
    store,
    async open() {
      return {
        match: async (k) => (store.has(String(k)) ? new Response(store.get(String(k)).slice(0)) : undefined),
        put: async (k, r) => { store.set(String(k), await r.arrayBuffer()); },
      };
    },
  };
}
async function withEnv(server, fn) {
  const realFetch = globalThis.fetch, realSelf = globalThis.self, calls = [];
  const c = fakeCaches();
  globalThis.self = { caches: c }; globalThis.caches = c;
  globalThis.fetch = async (url) => { calls.push(String(url)); return server(String(url)); };
  try { return await fn(calls, c); } finally { globalThis.fetch = realFetch; globalThis.self = realSelf; delete globalThis.caches; }
}
const raster = (value) => (url) => {
  const [W, H] = url.match(/size=(\d+),(\d+)/).slice(1).map(Number);
  if (!url.endsWith('format=bsq')) return new Response('', { status: 500 });
  const f = new Float32Array(W * H + 7);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) f[j * W + i] = value(i, j);
  return new Response(f.buffer);
};
const settle = () => new Promise((r) => setTimeout(r, 10));

test('second visit: the same raster comes from Cache Storage, no request, identical heights', async () => {
  const frame = makeFrame(41.83647, -87.73191, 0.3), box = { x0: -20, x1: 25, z0: -15, z1: 18 };
  await withEnv(raster((i, j) => 180 + 0.02 * i - 0.01 * j), async (calls, c) => {
    const a = await loadLidar(frame, box, null);
    await settle();
    assert.equal(calls.length, 1); assert.equal(c.store.size, 1, 'kept');
    const b = await loadLidar(frame, box, null);
    assert.equal(calls.length, 1, 'no second request');
    assert.deepEqual([b.cols, b.rows, b.x0, b.z0], [a.cols, a.rows, a.x0, a.z0]);
    for (const [x, z] of [[0, 0], [-15, 10], [20, -12], [3.3, 7.7]]) assert.equal(b.sample(x, z), a.sample(x, z));
  });
});

test('a mostly-empty raster is not kept, so the next visit asks again', async () => {
  const frame = makeFrame(41.8, -87.7, 0), box = { x0: -10, x1: 10, z0: -10, z1: 10 };
  await withEnv(raster((i) => (i % 2 ? -3.4e38 : 200)), async (calls, c) => {
    assert.equal(await loadLidar(frame, box, null), null);
    await settle();
    assert.equal(c.store.size, 0);
    await loadLidar(frame, box, null);
    assert.equal(calls.length, 2);
  });
});

test('a different park (another box) does not reuse the raster', async () => {
  const frame = makeFrame(41.8, -87.7, 0);
  await withEnv(raster(() => 190), async (calls) => {
    await loadLidar(frame, { x0: -10, x1: 10, z0: -10, z1: 10 }, null); await settle();
    await loadLidar(frame, { x0: -10, x1: 12, z0: -10, z1: 10 }, null);
    assert.equal(calls.length, 2);
  });
});
