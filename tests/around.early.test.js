// Load time (perf, Dec 18 2026): the neighbourhood query used to wait for the park lookup (two Overpass
// round trips one after the other, each 1-10 s on a busy day). It now starts around the pin at the
// same time, a little wider, and is used when the park turns out to be within that margin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/tracings.js';
import { loadPlace, PIN_SLACK, RADIUS } from '../src/place.js';
import { makeFrame } from '../src/geo.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withFetch(handler, fn) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => { const c = { url: String(url), t: performance.now(), opts }; calls.push(c); return handler(String(url), opts, c); };
  try { return await fn(calls); } finally { globalThis.fetch = real; }
}
const queryOf = (opts) => decodeURIComponent(String(opts.body).slice(5));
const centreOf = (q) => { const m = /building"\]\(around:([\d.]+),([-\d.]+),([-\d.]+)\)/.exec(q); return { r: Number(m[1]), lat: Number(m[2]), lon: Number(m[3]) }; };

function scene(LAT, LON, dx, dz, id) {
  const f0 = makeFrame(LAT, LON, 0), g = (x, z) => f0.toGeo(dx + x, dz + z);
  const park = { type: 'way', id, tags: { leisure: 'skatepark', name: 'Early Bowl' }, geometry: [g(-20, -12), g(20, -12), g(20, 12), g(-20, 12), g(-20, -12)] };
  const box = (x0, z0, x1, z1) => [g(x0, z0), g(x1, z0), g(x1, z1), g(x0, z1), g(x0, z0)];
  const bld = [
    { type: 'way', id: id * 10 + 1, tags: { building: 'yes', height: '9' }, geometry: box(40, -10, 60, 10) },
    { type: 'way', id: id * 10 + 2, tags: { building: 'yes' }, geometry: box(-80, 30, -60, 50) },
    { type: 'way', id: id * 10 + 3, tags: { building: 'yes' }, geometry: box(560, 0, 580, 20) },     // beyond the level: filtered out
  ];
  return { park, bld };
}

test('the neighbourhood query starts with the park lookup, around the pin and wider by the slack, and the level gets the same buildings', async () => {
  const LAT = 47.61, LON = -122.33, { park, bld } = scene(LAT, LON, 30, -20, 8181);
  const TRIP = 800; let q1Done = null;      // (long, so that a slow machine building the level is never mistaken for a second trip)
  const run = (id) => withFetch(async (url, opts) => {
    if (!url.includes('/api/interpreter')) return new Response('', { status: 404 });
    const q = queryOf(opts);
    if (q.includes('out geom tags;')) { await sleep(TRIP); q1Done = performance.now(); return json({ elements: [park] }); }
    if (q.includes('out geom tags 9000')) { await sleep(TRIP); return json({ elements: bld }); }
    return json({ elements: [] });
  }, async (calls) => {
    const t0 = performance.now();
    const lv = await loadPlace({ id, name: 'x', lat: LAT, lon: LON }, { radius: 200 });
    return { lv, calls, took: performance.now() - t0 };
  });
  const { lv, calls, took } = await run('way/8181');
  const big = calls.filter((c) => c.url.includes('/api/interpreter') && queryOf(c.opts).includes('out geom tags 9000'));
  assert.equal(big.length, 1, 'one neighbourhood query');
  assert.ok(big[0].t < q1Done - TRIP * 0.8, 'asked while the lookup was still out');
  const at = centreOf(queryOf(big[0].opts));
  assert.deepEqual([at.lat, at.lon], [LAT, LON], 'around the pin');
  assert.equal(at.r, Math.round(200 * 1.15 + PIN_SLACK), 'wider by the slack');
  assert.ok(took < TRIP * 2, `about one round trip, not two (${took.toFixed(0)} ms)`);
  const ids = lv.buildings.map((b) => b.id).sort();
  assert.equal(lv.osmId, 'way/8181');
  assert.equal(lv.partial, false);
  assert.ok(lv.buildings.length === 2, `the two nearby buildings, not the far one (${lv.buildings.length})`);
  assert.ok(!ids.includes(81813));
});

test('a park further from the pin than the slack gets its own neighbourhood query around the park, and the early one is cancelled', async () => {
  const LAT = 47.62, LON = -122.34, { park, bld } = scene(LAT, LON, 260, 0, 8282);
  const aborted = [];
  await withFetch(async (url, opts, c) => {
    if (!url.includes('/api/interpreter')) return new Response('', { status: 404 });
    const q = queryOf(opts);
    if (q.includes('out geom tags;')) { await sleep(60); return json({ elements: [park] }); }
    if (q.includes('out geom tags 9000')) {
      return new Promise((ok, no) => {
        const t = setTimeout(() => ok(json({ elements: bld })), 120);
        opts.signal && opts.signal.addEventListener('abort', () => { clearTimeout(t); aborted.push(centreOf(q)); no(new Error('aborted')); });
      });
    }
    return json({ elements: [] });
  }, async (calls) => {
    const lv = await loadPlace({ id: null, name: 'x', lat: LAT, lon: LON }, { radius: 200 });
    const big = calls.filter((c) => c.url.includes('/api/interpreter') && queryOf(c.opts).includes('out geom tags 9000')).map((c) => centreOf(queryOf(c.opts)));
    assert.equal(big.length, 2);
    assert.deepEqual([big[0].lat, big[0].lon], [LAT, LON], 'first around the pin');
    assert.ok(Math.abs(big[1].lat - lv.lat) < 1e-6 && Math.abs(big[1].lon - lv.lon) < 1e-6, 'then around the park');
    assert.ok(Math.abs(big[1].r - 230) < 1e-6, 'the usual radius');
    assert.equal(aborted.length, 1, 'the early query was cancelled');
    assert.equal(lv.partial, false);
  });
});

test('cancelling the load cancels the early neighbourhood query too', async () => {
  const LAT = 47.63, LON = -122.35, { park } = scene(LAT, LON, 0, 0, 8383);
  const aborted = [];
  const ctl = new AbortController();
  await withFetch(async (url, opts) => {
    if (!url.includes('/api/interpreter')) return new Response('', { status: 404 });
    const q = queryOf(opts);
    return new Promise((ok, no) => {
      const t = setTimeout(() => ok(json({ elements: q.includes('out geom tags;') ? [park] : [] })), 5000);
      opts.signal && opts.signal.addEventListener('abort', () => { clearTimeout(t); aborted.push(q.includes('9000') ? 'big' : 'other'); no(new Error('aborted')); });
    });
  }, async () => {
    const p = loadPlace({ id: 'way/8383', name: 'x', lat: LAT, lon: LON }, { radius: 200, signal: ctl.signal });
    await sleep(30);
    ctl.abort();
    await assert.rejects(p);
    await sleep(10);
    assert.ok(aborted.includes('big'), `early query cancelled (${aborted})`);
  });
  assert.equal(RADIUS > 200, true);
});
