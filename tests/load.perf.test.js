// Load time (perf, Dec 18 2026). Measured live at Coleman (NYC): 75 s from link to skating, because the
// buildings query waited up to 40 s on busy Overpass mirrors and terrain, LiDAR, imagery and the tile
// neighbourhood only started after it, one by one. These pin the fix: downloads overlap, the big
// query has a deadline (and finishes into the cache in the background), a stalled mirror is hedged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overpass, loadAround, parkFeaturesQuery } from '../src/geodata.js';
import '../src/tracings.js';
import { loadPlace } from '../src/place.js';
import { makeFrame } from '../src/geo.js';
import { encodeRGB, terrariumRGB } from './pngenc.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// a request that never answers, but notices being cancelled
const hang = (opts, log) => new Promise((_, rej) => { if (opts.signal) opts.signal.addEventListener('abort', () => { log && log.push('aborted'); rej(new Error('aborted')); }); });
async function withFetch(handler, fn) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => { const c = { url: String(url), t: performance.now(), opts }; calls.push(c); return handler(String(url), opts, calls.length - 1); };
  try { return await fn(calls); } finally { globalThis.fetch = real; }
}
const queryOf = (opts) => decodeURIComponent(String(opts.body).slice(5));

test('hedged Overpass: a stalled mirror gets company after the hedge delay, the first answer wins, the straggler is cancelled', async () => {
  const log = [];
  await withFetch((url, opts, n) => (n === 0 ? hang(opts, log) : sleep(5).then(() => json({ elements: [{ type: 'node', id: 1 }] }))), async (calls) => {
    const t0 = performance.now();
    const j = await overpass('[out:json];node(1);out; /*hedge-1*/', null, 15000, { hedge: 60 });
    const took = performance.now() - t0;
    assert.deepEqual(j.elements, [{ type: 'node', id: 1 }]);
    assert.equal(calls.length, 2, 'exactly one extra mirror asked');
    assert.ok(calls[1].t - calls[0].t >= 55, `second mirror asked after the hedge delay (${(calls[1].t - calls[0].t).toFixed(0)} ms)`);
    assert.ok(took < 400, `answered in ${took.toFixed(0)} ms, not the 15 s timeout`);
    assert.notEqual(new URL(calls[0].url).host, new URL(calls[1].url).host, 'a different mirror');
    await sleep(5);
    assert.deepEqual(log, ['aborted'], 'the stalled request was cancelled');
  });
});

test('hedged Overpass: a mirror that fails fast hands over at once, without waiting out the hedge', async () => {
  await withFetch((url, opts, n) => (n === 0 ? json({}, 429) : json({ elements: [] })), async (calls) => {
    await overpass('[out:json];node(2);out; /*hedge-2*/', null, 15000, { hedge: 5000 });
    assert.equal(calls.length, 2);
    assert.ok(calls[1].t - calls[0].t < 100, 'no 5 s wait after a 429');
  });
});

test('hedged Overpass: every mirror failing rejects (callers fall back), it never hangs', async () => {
  await withFetch(() => json({}, 504), async (calls) => {
    await assert.rejects(overpass('[out:json];node(3);out; /*hedge-3*/', null, 15000, { hedge: 50 }), /504/);
    assert.equal(calls.length, 3, 'all three mirrors tried');
  });
});

test('loadAround with a deadline: a slow neighbourhood query is not waited for, the park features still arrive, the late answer is cached for next time', async () => {
  const c = { lat: 40.71, lon: -73.99 };
  const feat = { type: 'way', id: 77, tags: { skatepark: 'quarter_pipe' }, geometry: [] };
  const bld = { type: 'way', id: 88, tags: { building: 'yes' }, geometry: [] };
  await withFetch(async (url, opts) => {
    const q = queryOf(opts);
    if (q.includes('out geom tags 500')) return json({ elements: [feat] });
    if (q.includes('out geom tags 9000')) { await sleep(400); return json({ elements: [bld, feat] }); }
    return json({}, 400);
  }, async () => {
    const t0 = performance.now();
    const first = await loadAround(c, 460, null, () => {}, { deadline: 120 });
    const took = performance.now() - t0;
    assert.ok(took < 300, `returned at the deadline (${took.toFixed(0)} ms), not after the 400 ms query`);
    assert.deepEqual(first.map((e) => e.id), [77], 'park features kept');
    assert.equal(first.partial, true);
    await sleep(450);                                  // the big query lands in the background...
    const t1 = performance.now();
    const again = await loadAround(c, 460, null, () => {}, { deadline: 120 });
    assert.ok(performance.now() - t1 < 60, 'next visit answers from the cache');
    assert.deepEqual(again.map((e) => e.id).sort(), [77, 88], 'buildings and features, deduplicated');
    assert.equal(again.partial, false);
  });
  assert.ok(parkFeaturesQuery(c).includes('around:150,40.71,-73.99'));
});

test('loadPlace overlaps its downloads: terrain is requested while the neighbourhood query is still out', async () => {
  const LAT = 52.38, LON = 4.9, f0 = makeFrame(LAT, LON, 0);
  const g = (x, z) => f0.toGeo(x, z);
  const park = { type: 'way', id: 5151, tags: { leisure: 'skatepark' }, geometry: [g(-20, -12), g(20, -12), g(20, 12), g(-20, 12), g(-20, -12)] };
  const tile = encodeRGB(256, 256, () => terrariumRGB(2));
  let aroundDone = null;
  await withFetch(async (url, opts) => {
    if (url.includes('/api/interpreter')) {
      const q = queryOf(opts);
      if (q.includes('out geom tags;')) return json({ elements: [park] });
      if (q.includes('out geom tags 9000')) { await sleep(250); aroundDone = performance.now(); return json({ elements: [] }); }
      return json({ elements: [] });
    }
    if (url.includes('terrarium/15/')) return new Response(tile);
    return new Response('', { status: 404 });
  }, async (calls) => {
    const t0 = performance.now();
    const lv = await loadPlace({ id: null, name: 'Overlap', lat: LAT, lon: LON }, { radius: 200 });
    const total = performance.now() - t0;
    const terr = calls.filter((c) => c.url.includes('terrarium/15/'));
    assert.ok(terr.length > 0);
    assert.ok(terr[0].t < aroundDone, 'terrain asked for before the neighbourhood answered');
    assert.equal(lv.level, 2);
    assert.ok(total < 250 + 200, `total ${total.toFixed(0)} ms ≈ the slowest download, not the sum`);
  });
});

test('loadPlace never waits past the deadline for the neighbourhood', async () => {
  const stuck = [];
  const LAT = 52.39, LON = 4.91, f0 = makeFrame(LAT, LON, 0);
  const g = (x, z) => f0.toGeo(x, z);
  const park = { type: 'way', id: 5252, tags: { leisure: 'skatepark' }, geometry: [g(-20, -12), g(20, -12), g(20, 12), g(-20, 12), g(-20, -12)] };
  await withFetch(async (url, opts) => {
    if (url.includes('/api/interpreter')) {
      const q = queryOf(opts);
      if (q.includes('out geom tags;')) return json({ elements: [park] });
      if (q.includes('out geom tags 500')) return json({ elements: [] });
      if (stuck.released) return json({}, 504);
      return new Promise((_, rej) => stuck.push(rej));   // the big query never comes back (until released)
    }
    return new Response('', { status: 404 });
  }, async () => {
    const t0 = performance.now();
    const lv = await loadPlace({ id: null, name: 'Busy', lat: LAT, lon: LON }, { radius: 200, deadline: 150 });
    assert.ok(performance.now() - t0 < 600, 'level built without the stuck query');
    assert.equal(lv.partial, true);
    assert.equal(lv.osmId, 'way/5252');
    stuck.released = true;                           // let the background query end (still on the stub) so the test exits
    for (const rej of stuck) rej(new Error('released'));
    await sleep(20);
  });
});
