// Load time (perf, Dec 18 2026). The load budget smoke showed a park link's downloads waiting behind
// ~1 s of game start-up on a phone (modules, scene, shaders). warmPlace starts them at the top of
// main.js instead. These pin that the early downloads are the ones the real load uses (no waste, no
// double downloads) and that cancelling still works.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prefetch, terrainTilesNear, terrainTileRange, TERRAIN_URL } from '../src/geodata.js';
import { loadBaked, packPlace } from '../src/baked.js';
import '../src/tracings.js';
import { warmPlace } from '../src/place.js';
import { makeFrame } from '../src/geo.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withFetch(handler, fn) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => { const c = { url: String(url), t: performance.now(), opts }; calls.push(c); return handler(String(url), opts, calls.length - 1); };
  try { return await fn(calls); } finally { globalThis.fetch = real; }
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
const doc = (key) => packPlace({ key, lat: 1, lon: 2, radius: 400, park: null, around: [{ type: 'node', id: 5, lat: 1, lon: 2, tags: { amenity: 'bench' } }], date: '2026-12-18' });

test('loadBaked: callers while a download is in flight share it; a cancelled caller stops waiting, the others still get the data', async () => {
  await withFetch(async (url) => { await sleep(30); return json(doc('share-a')); }, async (calls) => {
    const ctl = new AbortController();
    const a = loadBaked('share-a'), b = loadBaked('share-a', { signal: ctl.signal }), c = loadBaked('share-a');
    ctl.abort();
    await assert.rejects(b, /aborted/);
    const [da, dc] = await Promise.all([a, c]);
    assert.equal(calls.length, 1, 'one download for three callers');
    assert.equal(da.around.length, 1);
    assert.equal(da, dc, 'the same unpacked place');
    // settled: the next load asks again (the browser's HTTP cache answers it on the live site)
    await loadBaked('share-a');
    assert.equal(calls.length, 2);
    await assert.rejects(loadBaked('share-a', { signal: AbortSignal.abort() }), /aborted/);
    assert.equal(calls.length, 2, 'an already-cancelled load never downloads');
  });
});

test('loadBaked: a missing or broken bake still gives null to every caller', async () => {
  await withFetch(async (url) => (url.includes('gone') ? new Response('', { status: 404 }) : new Response('{not json')), async () => {
    assert.deepEqual(await Promise.all([loadBaked('gone'), loadBaked('gone')]), [null, null]);
    assert.equal(await loadBaked('junk-bake'), null);
  });
});

test('prefetch: a URL fetched ahead is not fetched ahead again; a failed one can be retried', async () => {
  await withFetch(async (url) => (url.includes('bad') ? Promise.reject(new Error('net')) : new Response('x')), async (calls) => {
    const urls = ['https://example.test/pf/1', 'https://example.test/pf/2'];
    assert.equal(prefetch(urls, null, 'high'), 2);
    assert.equal(prefetch([...urls, 'https://example.test/pf/3'], null, 'low'), 1, 'only the new one');
    assert.deepEqual(calls.map((c) => c.url.slice(-1)), ['1', '2', '3']);
    assert.equal(calls[0].opts.priority, 'high');
    prefetch(['https://example.test/pf/bad'], null);
    await sleep(5);
    assert.equal(prefetch(['https://example.test/pf/bad'], null), 1, 'failed: fetched again next time');
  });
});

test('terrainTilesNear covers every terrain tile the real load reads, for a park centred anywhere within the slack', () => {
  const r = rng(7);
  for (let i = 0; i < 400; i++) {
    const lat = -60 + r() * 120, lon = -180 + r() * 360, R = [220, 290][i % 2], slack = 80;
    const near = new Set(terrainTilesNear(lat, lon, R, slack));
    const d = r() * slack, a = r() * Math.PI * 2, c = makeFrame(lat, lon, 0).toGeo(Math.cos(a) * d, Math.sin(a) * d);
    const { z, tx0, tx1, ty0, ty1 } = terrainTileRange(makeFrame(c.lat, c.lon, 0), R);   // loadTerrain uses frameGuess, unturned
    for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) {
      const u = TERRAIN_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y);
      assert.ok(near.has(u), `tile ${z}/${x}/${y} warmed at ${lat.toFixed(3)},${lon.toFixed(3)}`);
    }
    assert.ok(near.size <= 9, `a handful of tiles, not a city (${near.size})`);
  }
});

test('warmPlace: bake first, then coarse photo + terrain at high priority, then the sharp photo at low', async () => {
  await withFetch(async (url) => (url.includes('data/places/') ? json(doc('warm-b')) : new Response('x')), async (calls) => {
    const n = warmPlace({ id: null, lat: 34.03898, lon: -118.45399 }, { bake: 'warm-b', radius: 200 });
    assert.ok(calls[0].url.endsWith('data/places/warm-b.json'), 'the bake is asked for first');
    const pr = calls.slice(1).map((c) => (c.url.includes('elevation') ? 'terrain' : c.opts.priority));
    assert.equal(n, calls.length - 1, 'returns how many tiles it started');
    const firstLow = pr.indexOf('low');
    assert.ok(firstLow > 0 && pr.slice(0, firstLow).every((p) => p === 'high' || p === 'terrain'), 'high-priority tiles go out before the sharp ones');
    assert.ok(pr.includes('terrain') && pr.includes('high') && pr.filter((p) => p === 'low').length >= 4);
    // the real load right after asks for none of these again
    const before = calls.length;
    assert.equal(warmPlace({ id: null, lat: 34.03898, lon: -118.45399 }, { radius: 200 }), 0);
    assert.equal(calls.length, before);
  });
  await withFetch(async () => json(doc('warm-c')), async (calls) => {
    assert.equal(warmPlace({ id: null }, { bake: 'warm-c' }), 0, 'no pin: only the bake');
    assert.equal(calls.length, 1);
  });
});

test('sky lighting bake: asking only marks it due; the next frame bakes once however often it was asked', async () => {
  const { Scene3D } = await import('../src/render.js');
  const S = Object.create(Scene3D.prototype);
  let n = 0;
  S.bakeEnvironmentNow = () => { n++; };
  S.bakeEnvironment(); S.bakeEnvironment(); S.bakeEnvironment();   // start-up mood, settings, the park's real sky
  assert.equal(n, 0, 'nothing baked while starting up');
  S.bakeDue();
  assert.equal(n, 1, 'one bake at the first frame');
  S.bakeDue();
  assert.equal(n, 1, 'and none on the frames after');
  S.bakeEnvironment(); S.bakeDue();
  assert.equal(n, 2, 'a new sky (sunset) bakes again');
});

test('real sky: applying the same sky again (settings re-applied on entering a park) bakes and redraws shadows once; a fixed mood in between makes it apply again', async () => {
  const THREE = await import('../vendor/three.module.min.js');
  const { Scene3D } = await import('../src/render.js');
  const { realSky } = await import('../src/sun.js');
  const uniforms = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, cloud: { value: 0 } };
  let bakes = 0, invalid = 0;
  const ctx = {
    sky: { material: { uniforms } }, scene: { fog: new THREE.Fog(0, 1, 2) },
    hemi: new THREE.HemisphereLight(), sun: new THREE.DirectionalLight(), rim: new THREE.DirectionalLight(),
    renderer: { toneMappingExposure: 1 }, expose: Scene3D.prototype.expose, bakeEnvironment() { bakes++; }, shadowCache: { invalidate() { invalid++; } },
    lampGlass: { emissiveIntensity: 0 },
  };
  const noon = realSky(new Date(Date.parse('2026-06-21T19:55:00Z')), 34.04, -118.45, 0);
  Scene3D.prototype.applySky.call(ctx, noon);
  Scene3D.prototype.applySky.call(ctx, { ...noon });
  assert.equal(bakes, 1, 'one bake for the same sky');
  assert.equal(invalid, 1, 'one shadow refresh');
  const later = realSky(new Date(Date.parse('2026-06-22T02:30:00Z')), 34.04, -118.45, 0);
  Scene3D.prototype.applySky.call(ctx, later);
  assert.equal(bakes, 2, 'a different sky bakes');
  Scene3D.prototype.setMood.call(ctx, 'day');      // Settings: real sun off
  assert.equal(bakes, 3);
  Scene3D.prototype.applySky.call(ctx, later);     // and on again: the real sky comes back
  assert.equal(bakes, 4);
  assert.equal(ctx.mood, later.mood);
});

test('prepare: bakes the sky lighting first, then compiles; a driver that never finishes holds the start back at most maxMs', async () => {
  const { Scene3D } = await import('../src/render.js');
  const order = [];
  const mk = (compile) => Object.assign(Object.create(Scene3D.prototype), { envDue: true, bakeEnvironmentNow() { order.push('bake'); }, scene: {}, camera: {}, renderer: { rt: null, getRenderTarget() { return this.rt; }, setRenderTarget(t) { this.rt = t; }, info: { programs: [1, 2, 3] }, compileAsync: () => { order.push('compile'); return compile(); } } });
  const ok = mk(() => Promise.resolve());
  assert.equal(await ok.prepare(), true);
  assert.deepEqual(order, ['bake', 'compile'], 'environment map exists before programs are keyed');
  assert.equal(ok.prepared.programs, 3);
  const stuck = mk(() => new Promise(() => {}));
  const t0 = Date.now();
  assert.equal(await stuck.prepare(60), false);
  assert.ok(Date.now() - t0 < 500, 'gave up after the cap');
  const broken = mk(() => { throw new Error('lost context'); });
  assert.equal(await broken.prepare(60), true, 'a throwing compile never blocks the start');
});

test('prepare: with High\'s last pass on, shaders are built for the picture it draws into, not for the canvas', async () => {
  const { Scene3D } = await import('../src/render.js');
  const main = {}, seen = [], renderer = { rt: null, getRenderTarget() { return this.rt; }, setRenderTarget(t) { this.rt = t; }, info: { programs: [] }, compileAsync() { seen.push(this.rt); return Promise.resolve(); } };
  const sc = Object.assign(Object.create(Scene3D.prototype), { envDue: false, scene: {}, camera: {}, renderer, post: { main, warm() { seen.push('passes'); renderer.rt = main; } } });
  assert.equal(await sc.prepare(), true);
  assert.equal(seen[0], main); assert.equal(seen[1], 'passes'); assert.equal(renderer.rt, null, 'and the canvas is drawn to again');
});
