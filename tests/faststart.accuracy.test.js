// A faster way into a park (Dec 28 2026): what is only getting ready for later gives way to the map (spare.js), height tiles
// fetched ahead are used as they are, and the street's furniture is put out while the photo is still on its way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spare, PATIENCE, PAUSE } from '../src/spare.js';
import '../src/tracings.js';
import { layOf, assembleLevel, loadPlace } from '../src/place.js';
import { prefetch, takeTile, loadTerrain, terrainTilesNear } from '../src/geodata.js';
import { makeFrame } from '../src/geo.js';
import { encodeRGB, terrariumRGB } from './pngenc.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withFetch(handler, fn) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => { calls.push(String(url)); return handler(String(url), opts); };
  try { return await fn(calls); } finally { globalThis.fetch = real; }
}

test('spare work goes one piece at a time, in order, and whatever came in meanwhile goes first', async () => {
  const seen = [];
  for (const n of [1, 2, 3]) spare(() => { seen.push(n); setTimeout(() => seen.push('map' + n)); });      // (each piece finds something arriving while it runs)
  assert.deepEqual(seen, [], 'nothing at once');
  while (seen.length < 6) await sleep(5);
  assert.deepEqual(seen, [1, 'map1', 2, 'map2', 3, 'map3']);
  let late = 0; spare(() => { late++; }); while (!late) await sleep(5);      // (and the line opens again once it was empty)
});

test('in a browser spare work waits for a quiet moment, but not for ever; a piece that fails holds nobody up', async () => {
  const asked = []; globalThis.requestIdleCallback = (f, o) => { asked.push(o); setTimeout(f); };
  try {
    const fresh = await import('../src/spare.js?idle'), seen = [];
    fresh.spare(() => { seen.push('a'); }); fresh.spare(() => { seen.push('b'); });
    while (seen.length < 2) await sleep(2);
    assert.ok(asked.length >= 2 && asked.every((o) => o.timeout === PATIENCE)); assert.ok(PATIENCE > PAUSE && PATIENCE <= 150);
  } finally { delete globalThis.requestIdleCallback; }
  const src = readFileSync(new URL('../src/spare.js', import.meta.url), 'utf8'); assert.match(src, /next\(\); f\(\);/, 'the next piece is asked for before this one runs');
});

test('where a park lies is known from its outline alone, exactly as the finished level has it', () => {
  const f0 = makeFrame(51.5, -0.11, 0.4), at = (x, z) => { const g = f0.toGeo(x, z); return { lat: g.lat, lon: g.lon }; };
  for (const ring of [[at(-30, -12), at(30, -14), at(34, 15), at(-28, 11)], [at(0, 0), at(3, 0), at(3, 3)], []]) {
    const a = layOf({ lat: 51.5, lon: -0.11, ring }), b = assembleLevel({ id: 'way/1', name: 'x', lat: 51.5, lon: -0.11, ring, parkTags: {}, around: [], terrain: null, lidar: null, radius: 120 });
    assert.deepEqual(a.poly, b.poly); assert.equal(a.frame.rot, b.frame.rot); assert.equal(a.frame.lat0, b.frame.lat0); assert.equal(a.frame.lon0, b.frame.lon0); assert.equal(a.real, ring.length === 4);
  }
});

const HILL = encodeRGB(256, 256, (x, y) => terrariumRGB(100 + x * 0.5 + y * 0.25));
test('height tiles fetched ahead are read once and give the same ground as fetching them when needed', async () => {
  const frame = makeFrame(47.1, 8.3, 0), urls = terrainTilesNear(47.1, 8.3, 200);
  await withFetch(async () => new Response(HILL), async (calls) => {
    const plain = await loadTerrain(frame, 200), n = calls.length; assert.ok(n >= 1);
    prefetch(urls, null, 'high', true); const held = await loadTerrain(frame, 200);
    assert.equal(calls.length, n + urls.length, 'nothing is downloaded a second time');
    for (const [x, z] of [[0, 0], [-150, 80], [120, -190]]) { assert.ok(plain.sample(x, z) > 100); assert.equal(held.sample(x, z), plain.sample(x, z)); }
    assert.equal(takeTile(urls[0]), null, 'whoever asked took it');
    await loadTerrain(frame, 200); assert.equal(calls.length, n * 2 + urls.length, 'the next one asks the browser again');
  });
});

test('a height tile whose early download failed is fetched again', async () => {
  const frame = makeFrame(46.2, 9.1, 0), urls = terrainTilesNear(46.2, 9.1, 200); let down = true;
  await withFetch(async () => { if (down) return new Response('busy', { status: 503 }); return new Response(HILL); }, async () => {
    prefetch(urls, null, 'high', true); await sleep(5); down = false;
    const t = await loadTerrain(frame, 200); assert.ok(t.sample(0, 0) > 100 && t.sample(0, 0) < 300);
  });
});

test('the same street furniture, yards and shops whether the photo or the map tiles come first', async () => {
  const doc = readFileSync(new URL('../data/places/burnside.json', import.meta.url), 'utf8'), D = JSON.parse(doc), lat = D.lat, lon = D.lon;
  const ground = encodeRGB(256, 256, () => terrariumRGB(12)), real = { Image: globalThis.Image, document: globalThis.document };
  const run = async (photo, tiles) => {
    const order = [], g = () => new Proxy({}, { get: (t, k) => (k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : t[k] ?? (() => {})), set: (t, k, v) => { t[k] = v; return true; } });
    globalThis.Image = class { set src(u) { if (u) setTimeout(() => { if (order.at(-1) !== 'photo') order.push('photo'); this.width = this.height = this.naturalWidth = this.naturalHeight = 256; this.onload && this.onload(); }, photo); } };
    globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: g }) };
    return withFetch(async (u) => {
      if (u.includes('data/places/')) return new Response(doc);
      if (u.includes('.pbf')) { await sleep(tiles); order.push('tiles'); return new Response(new Uint8Array(0)); }
      if (u.endsWith('/planet')) return new Response(JSON.stringify({ tiles: ['https://tiles.test/{z}/{x}/{y}.pbf'] }));
      if (u.includes('terrarium')) return new Response(ground);
      return new Response('', { status: 404 });
    }, async () => { const lv = await loadPlace({ id: null, name: 'B', lat, lon }, { radius: 300, surroundR: 600, bake: 'burnside', treesAfter: new Promise(() => {}) }); return { lv, order: [...order] }; });
  };
  try {
    const a = await run(400, 0), b = await run(0, 150);
    assert.equal(a.order[0], 'tiles'); assert.equal(b.order[0], 'photo');
    assert.ok(a.lv.imagery && b.lv.imagery, 'both have their photo'); assert.ok(a.lv.dressing.length > 50, `${a.lv.dressing.length} things in the streets`);
    assert.deepEqual(a.lv.dressing, b.lv.dressing); assert.deepEqual(a.lv.signs, b.lv.signs); assert.equal(a.lv.trees.length, b.lv.trees.length);
    assert.equal(a.lv.world.features?.length, b.lv.world.features?.length);
  } finally { Object.assign(globalThis, real); for (const k in real) if (real[k] === undefined) delete globalThis[k]; }
});

test('the locker and the far landmarks are not part of the start: nothing the page starts with imports them', async () => {
  const fs = await import('node:fs'), path = await import('node:path');
  const seen = new Set(), walk = (f) => { if (seen.has(f)) return; seen.add(f);
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/^\s*(?:import|export)\b[^'"\n;]*?(?:from\s*)?['"](\.[^'"]+\.js)['"]/gm)) walk(path.resolve(path.dirname(f), m[1])); };
  walk(path.resolve('src/main.js'));
  assert.ok(seen.size > 150, `${seen.size} files at the start`);
  for (const n of ['garage.js', 'landmarks.js', 'landmarkview.js']) assert.ok(!seen.has(path.resolve('src', n)), n);
  assert.ok(seen.has(path.resolve('src/physics.js')) && seen.has(path.resolve('src/progress.js')));
});

test('a real town goes up in turns of its own: far houses, streets, bridges, sidewalks, all before the first picture and before the shaders are made', async () => {
  const { Scene3D } = await import('../src/render.js'), src = (await import('node:fs')).readFileSync('src/render.js', 'utf8'), set = src.slice(src.indexOf('\n  setLevel(level) {'), src.indexOf('\n  updateSky('));
  for (const f of ['buildRoads', 'buildBridges', 'buildRailways', 'buildStreetBits', 'buildSurround']) assert.equal(set.split(`this.${f}(level.geo`).length, 2, f); assert.match(set, /this\.townSteps = \[\.\.\.must, \.\.\.\(this\.townSteps \|\| \[\]\)\]; this\.townMust = must\.length;/); assert.ok(set.indexOf('this.townMust = 0') < set.indexOf('this.townMust = must'));
  const must = set.slice(set.indexOf('const must = ['), set.indexOf('.filter(Boolean)')); for (const f of ['dress', 'this.buildSurround', 'this.buildRoads', 'this.buildBridges', 'this.buildRailways', 'this.buildRails()', 'this.buildStreetBits']) assert.ok(must.includes(f), f);
  const draw = src.match(/if \(this\.townDue \|\| this\.townMust > 0\) do this\.raiseTown\(\); while \(this\.townMust > 0 && this\.townSteps\.length\);/); assert.ok(draw, 'whoever draws first finds them all');
  const made = () => { const log = [], step = (n) => () => log.push(n), L = { children: [] }; return { log, L, townSteps: [step('far'), step('streets'), step('bridges'), step('walks'), step('bins'), step('benches')], townMust: 4, townDue: true, raiseTown: Scene3D.prototype.raiseTown, prepare: Scene3D.prototype.prepare, bakeDue: step('light'), layPaving: async () => {}, renderer: { getRenderTarget: () => null, setRenderTarget() {}, compileAsync: async () => log.push('shaders'), info: { programs: [] } } }; };
  const S = made(); let turns = 0, over = false; (function turn() { if (!over) { turns++; setTimeout(turn); } })(); assert.equal(await S.prepare(500), true); over = true;
  assert.deepEqual(S.log, ['far', 'streets', 'bridges', 'walks', 'light', 'shaders']); assert.equal(S.townSteps.length, 2, 'the bins and benches can wait'); assert.equal(S.townMust, 0); assert.equal(S.townDue, false); assert.ok(turns >= 4, `${turns} turns for others in between`);
  const G = made(), p = G.prepare(500); G.L = { children: [] }; G.townSteps = [() => G.log.push('the next place')]; assert.equal(await p, false); assert.deepEqual(G.log, ['far'], 'gone elsewhere meanwhile: the rest of it is not built into that one');
});

