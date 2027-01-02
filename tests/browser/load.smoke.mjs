// Load-time budget (perf, Dec 18 2026): opens a featured park on a phone profile (Pixel viewport,
// CPU slowed 4x) from a link, fully offline, and fails if the game got slower to load. Two runs:
//   baked: the park's map data comes from data/places/<id>.json (how featured parks load live)
//   cold:  no bake, OpenStreetMap answers from Overpass after a fixed delay (any other park)
// Every outside host is served from generated fixtures by a local HTTPS server that Chromium is
// pointed at (host-resolver rules + a trusted throwaway certificate), with a modelled phone link, so the
// timeline depends only on our own code. No request interception: that would switch off the HTTP cache,
// and warming the cache ahead of the loaders is part of what's measured. Budgets are in units of a CPU calibration loop run in the same throttled
// page, so a slower machine (hosted CI) gets proportionally more time and a slower game still fails.
// GPU work isn't budgeted: software GL here is nothing like a phone GPU.
// What is measured is the site as a release puts it up: packed (scripts/web.mjs), which is what everybody gets.
// Run: node tests/browser/load.smoke.mjs   (LOAD_REPORT=1 prints the timeline; LOAD_SRC=1 the modules as they are written, LOAD_PROF=1 with them a profile by function)
import { createServer } from 'node:http';
import { createServer as createHttps } from 'node:https';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createHash, X509Certificate } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { encodeRGB, terrariumRGB } from '../pngenc.js';
import { packPlace } from '../../src/baked.js';
import { makeFrame } from '../../src/geo.js';
import { featured } from '../../src/featured.js';
import { webPack } from '../../scripts/web.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }

// Budgets, in calibration units (one unit = the calibration loop's time in the throttled page; ~135 ms
// on the dev container at 4x). Measured Dec 18 on the dev container (3 runs each), then ~1.5x headroom.
//   boot: link opened -> loading screen (modules parsed, game built)
//   load: loading screen -> level data ready (downloads, decoding, assembling the level)
//   play: loading screen -> first frame of skating, less the time spent on software GL: waiting in WebGL calls
//         and for the shaders to compile (printed as `gl`). That part doesn't go by the CPU's speed: the same
//         build measured 14 to 21 units on hosted runners, and 15 here every time (Dec 23 2026). What it
//         stands for is held by numbers that are the same everywhere: PROGRAMS compiled before you skate
//   setLevel: building the 3D scene; longest: the longest main-thread stall while loading
// Dec 18 dev container (after #108): baked boot 2.9 / load 5.7 / play 12.7 / setLevel 2.3 / longest 3.6;
// cold boot 2.8 / load 10.3 / play 18.3 / setLevel 2.3 / longest 3.5. Before #106, baked load was 14
// and longest 7.5 (a 1 s start-up stall the downloads waited behind). longest now includes the shader
// compile in Scene3D.prepare (one block here: software GL has no parallel compile).
export const BUDGET = {
  baked: { boot: 5, load: 9, play: 18, setLevel: 4, longest: 5.5 },
  cold: { boot: 5, load: 16, play: 24, setLevel: 4, longest: 5.5 },
};
export const PROGRAMS = 35;           // shader programs compiled behind the loading screen (High: 30 for the scene, 4 small ones for its last passes: glow, its blur, the god rays, the picture; and one for trees without leaves, in the months when they have none there: bare.js)
export const OVERPASS_DELAY = 600;   // ms per Overpass answer in the cold run
// a phone's connection: one shared 12 Mbit/s link with 60 ms round trips; tiles take the link one after
// another at their real-world sizes (Esri JPEG ~25 KB, Terrarium PNG ~110 KB, vector tile ~60 KB)
const RTT = 60, LINK_BPS = (Number(process.env.LINK_MBPS) || 12) * 1e6 / 8, SIZE = { imagery: 25e3, terrain: 110e3, vector: 60e3 };
let linkFree = 0;
const viaLink = async (bytes) => { const now = Date.now(), start = Math.max(now, linkFree); linkFree = start + (bytes / LINK_BPS) * 1000; await wait(linkFree - now + RTT); };

// ---------- fixtures: a believable city block around the featured park ----------
const SPOT = featured('stoner');
const fr = makeFrame(SPOT.lat, SPOT.lon, 0);
const geo = (x, z) => { const g = fr.toGeo(x, z); return { lat: g.lat, lon: g.lon }; };
const ringXZ = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]].map(([x, z]) => geo(x, z));
let nid = 1000;
const park = { type: 'way', id: 4242, tags: { leisure: 'skatepark', name: SPOT.name }, geometry: ringXZ(-25, -18, 25, 18) };
const around = [park];
// mapped equipment inside the park
for (const [x, z, kind] of [[-15, -8, 'quarter_pipe'], [12, -6, 'bank'], [0, 8, 'ledge'], [-8, 10, 'rail'], [15, 9, 'manual_pad']]) {
  around.push({ type: 'way', id: nid++, tags: { skatepark: kind }, geometry: ringXZ(x - 3, z - 1.5, x + 3, z + 1.5) });
}
// street grid every 90 m, residential with a tertiary through the middle, sidewalks tagged
for (let k = -2; k <= 2; k++) {
  const c = k * 90 + 45, hw = k === 0 ? 'tertiary' : 'residential';
  around.push({ type: 'way', id: nid++, tags: { highway: hw, name: `Street ${k}`, sidewalk: 'both' }, geometry: [geo(-260, c), geo(260, c)] });
  around.push({ type: 'way', id: nid++, tags: { highway: hw, name: `Avenue ${k}`, sidewalk: 'both' }, geometry: [geo(c, -260), geo(c, 260)] });
}
// houses and small blocks on every lot, clear of the park and the streets
for (let x = -235; x <= 235; x += 26) for (let z = -235; z <= 235; z += 26) {
  if (Math.abs(x) < 50 && Math.abs(z) < 40) continue;
  const mx = ((x % 90) + 90 + 45) % 90, mz = ((z % 90) + 90 + 45) % 90;
  if (mx < 14 || mx > 76 || mz < 14 || mz > 76) continue;
  const big = (x * 7 + z * 13) % 5 === 0;
  around.push({ type: 'way', id: nid++, tags: big ? { building: 'apartments', 'building:levels': '4' } : { building: 'house' }, geometry: ringXZ(x - 6, z - 5, x + 6, z + 5) });
}
for (let x = -200; x <= 200; x += 17) around.push({ type: 'node', id: nid++, lat: geo(x, 58).lat, lon: geo(x, 58).lon, tags: { natural: 'tree' } });
const features = around.filter((e) => e.tags.skatepark || e.tags.leisure);
const BAKE = JSON.stringify(packPlace({ key: 'stoner', lat: SPOT.lat, lon: SPOT.lon, radius: 400, park, around, date: '2026-12-18' }));

// a "satellite" tile: grey city with green and roof-coloured blotches (cheap to make, real to decode)
const photo = encodeRGB(256, 256, (x, y) => { const n = ((x * 73856093) ^ (y * 19349663)) >>> 0; const g = ((x >> 4) + (y >> 4)) % 3; return g === 0 ? [60 + (n & 15), 92 + (n & 31), 52] : g === 1 ? [128 + (n & 15), 126, 120] : [150, 96 + (n & 15), 80]; });
const terrain = encodeRGB(256, 256, (x, y) => terrariumRGB(30 + x * 0.02 + y * 0.01));
// response headers as the real hosts send them: CORS everywhere; Esri and OpenFreeMap say how long to
// cache, Terrarium (S3) only has Last-Modified (the browser caches it heuristically)
const CORS = { 'access-control-allow-origin': '*' };
const ESRI = { ...CORS, 'cache-control': 'max-age=86400' }, S3 = { ...CORS, 'last-modified': 'Mon, 01 May 2017 00:00:00 GMT' }, OFM = { ...CORS, 'cache-control': 'max-age=31536000' };
const TILEJSON = JSON.stringify({ tiles: ['https://tiles.openfreemap.org/planet/1/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14 });

// ---------- server + browser ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const OFFLINE_CONFIG = "export const SUPABASE_URL = ''; export const SUPABASE_ANON_KEY = ''; export const GOOGLE_AUTH = false; export const online = () => false;";
let mode = 'baked';
/** The pack of a tree of the code, with nobody to talk to */
async function packed(root) {
  const code = mkdtempSync(join(tmpdir(), 'kl-code-')); for (const d of ['src', 'vendor', 'index.html']) cpSync(join(root, d), join(code, d), { recursive: true }); writeFileSync(join(code, 'src/net/config.js'), OFFLINE_CONFIG);
  const site = mkdtempSync(join(tmpdir(), 'kl-site-')); await webPack(site, { root: code }); rmSync(code, { recursive: true, force: true }); process.on('exit', () => rmSync(site, { recursive: true, force: true })); return site;
}
const HERE = { root: ROOT, site: process.env.LOAD_SRC ? '' : await packed(ROOT) }; let of = HERE;
const seen = {};
const srv = createServer(async (q, r) => {
  const path = q.url.split('?')[0];
  if (path === '/src/net/config.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(OFFLINE_CONFIG); }
  if (path.startsWith('/data/places/')) {
    seen.baked++;
    if (mode === 'baked' && path === '/data/places/stoner.json') { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'max-age=600' }); return r.end(BAKE); }
    r.writeHead(404); return r.end();
  }
  const { root, site } = of; let p = normalize(join(root, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(root)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  if (site) p = [join(site, p.slice(root.length)), p].find((f) => { try { return statSync(f).isFile(); } catch { return false; } }) || p;
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// the outside world: one HTTPS server answering for every host the game talks to
const HOSTS = ['server.arcgisonline.com', 's3.amazonaws.com', 'tiles.openfreemap.org', 'overpass-api.de', 'overpass.kumi.systems', 'maps.mail.ru', 'elevation.nationalmap.gov', 'nominatim.openstreetmap.org', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const certDir = mkdtempSync(join(tmpdir(), 'kl-load-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=kickline-load-test', '-keyout', join(certDir, 'k.pem'), '-out', join(certDir, 'c.pem'), '-addext', 'subjectAltName=' + HOSTS.map((h) => 'DNS:' + h).join(',')], { stdio: 'ignore' });
const key = readFileSync(join(certDir, 'k.pem')), cert = readFileSync(join(certDir, 'c.pem'));
rmSync(certDir, { recursive: true, force: true });
const spki = createHash('sha256').update(new X509Certificate(cert).publicKey.export({ type: 'spki', format: 'der' })).digest('base64');
const body = (q) => new Promise((ok) => { const b = []; q.on('data', (c) => b.push(c)); q.on('end', () => ok(Buffer.concat(b).toString())); });
const world = createHttps({ key, cert }, async (q, r) => {
  const host = (q.headers.host || '').split(':')[0], u = q.url;
  const send = (status, headers, b = '') => { r.writeHead(status, { ...CORS, ...headers }); r.end(b); };
  if (q.method === 'OPTIONS') return send(204, { 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST' });
  if (u.includes('/api/interpreter')) {
    seen.overpass++;
    if (mode === 'baked') return send(503, {});
    const qs = decodeURIComponent((await body(q)).replace(/^data=/, '').replace(/\+/g, ' '));
    const els = /out geom tags (9000|3000)/.test(qs) ? around : /out geom tags 500/.test(qs) ? features : [park];
    await wait(OVERPASS_DELAY);
    return send(200, { 'content-type': 'application/json' }, JSON.stringify({ elements: els }));
  }
  if (host === 'server.arcgisonline.com') { seen.imagery++; await viaLink(SIZE.imagery); return send(200, { 'content-type': 'image/png', ...ESRI }, photo); }
  if (host === 's3.amazonaws.com' && u.includes('elevation-tiles-prod')) { seen.terrain++; await viaLink(SIZE.terrain); return send(200, { 'content-type': 'image/png', ...S3 }, terrain); }
  if (host === 'tiles.openfreemap.org' && u === '/planet') return send(200, { 'content-type': 'application/json', 'cache-control': 'max-age=3600' }, TILEJSON);
  if (host === 'tiles.openfreemap.org') { seen.vector++; await viaLink(SIZE.vector); return send(200, { 'content-type': 'application/x-protobuf', ...OFM }, Buffer.alloc(0)); }
  if (!/nationalmap|nominatim|fonts\./.test(host)) seen.other.push(host + u.slice(0, 40));
  return send(404, {});
});
await new Promise((ok) => world.listen(0, '127.0.0.1', ok));
const worldPort = world.address().port;
const PHONE = { viewport: { width: 412, height: 923 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' };

async function run(browser, which) {
  mode = which; linkFree = 0;
  Object.assign(seen, { overpass: 0, imagery: 0, terrain: 0, vector: 0, baked: 0, other: [] });
  const ctx = await browser.newContext(PHONE);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  if (process.env.LOAD_DEBUG) page.on('requestfailed', (q) => console.log('failed', q.url().slice(0, 90), q.failure() && q.failure().errorText));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(() => {
    localStorage.setItem('kickline.tutorialDone', '1');
    const T0 = performance.now(), lt = (window.__lt = { marks: {}, long: [], setLevel: 0, gl: [], prep: null });
    // the time the page sits waiting in WebGL calls is this machine's software GL, which no phone has (only
    // the calls that wait for an answer: the rest just queue up, and there are thousands)
    const GL = WebGL2RenderingContext.prototype;
    for (const name of ['getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'getUniformBlockIndex', 'getParameter', 'getError', 'checkFramebufferStatus', 'readPixels', 'finish', 'clientWaitSync']) {
      const f = GL[name];
      GL[name] = function (...a) { const t = performance.now(), r = f.apply(this, a), ms = performance.now() - t; if (ms > 0 && !lt.marks.firstFrame) lt.gl.push([t - T0, ms]); return r; };
    }
    const mark = (k) => { if (!(k in lt.marks)) lt.marks[k] = performance.now() - T0; };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) lt.long.push([e.startTime - T0, e.duration]); }).observe({ type: 'longtask', buffered: true });
    const iv = setInterval(() => {
      const k = window.__kickline; if (!k || !k.scene) return; clearInterval(iv);
      mark('game');
      const S = k.scene, sl = S.setLevel.bind(S), rd = S.render.bind(S);
      const be = S.bakeEnvironment.bind(S); lt.bakeAsks = []; lt.bakesAt = [];
      const bn = S.bakeEnvironmentNow.bind(S); S.bakeEnvironmentNow = () => { lt.bakesAt.push(performance.now() - T0); return bn(); };
      S.bakeEnvironment = () => { lt.bakeAsks.push([Math.round(performance.now() - T0), (new Error().stack || '').split('\n').slice(2, 5).map((x) => x.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '')).join(' < ')]); return be(); };
      const pr = S.prepare.bind(S); S.prepare = async (...a) => { const t = performance.now(), r = await pr(...a); if (!lt.prep) lt.prep = [t - T0, performance.now() - T0]; return r; };
      S.setLevel = (...a) => { const t = performance.now(); mark('data'); const r = sl(...a); lt.setLevel = performance.now() - t; return r; };
      S.render = (...a) => { const r = rd(...a); if (k.g.view === 'play' && k.level && !lt.marks.firstFrame) { mark('firstFrame'); lt.treesAtFirst = (k.level.geo.trees || []).length; lt.progsAtFirst = (S.renderer.info.programs || []).length; } return r; };
    }, 2);
    // watch the loading text from the moment the parser creates it (the game's module runs before
    // DOMContentLoaded, so waiting for that event misses the first steps)
    const watch = (el) => new MutationObserver(() => { mark('loading'); lt.steps.push([Math.round(performance.now() - T0), el.textContent]); }).observe(el, { childList: true, characterData: true, subtree: true });
    lt.steps = [];
    const finder = new MutationObserver(() => { const el = document.getElementById('lStep'); if (el) { finder.disconnect(); watch(el); } });
    finder.observe(document, { childList: true, subtree: true });
  });
  // LOAD_PROF=1: print where the main thread spent the load (CPU profile, self and inclusive ms)
  if (process.env.LOAD_PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  await page.goto(`${origin}/#stoner`, { timeout: 180000 });
  await page.waitForFunction(() => window.__lt && window.__lt.marks.firstFrame, null, { timeout: 300000, polling: 50 });
  const treesAtStart = await page.evaluate(() => window.__lt.treesAtFirst);
  // the trees read from the photo follow the first frame (place.js treesAfter)
  const treesLater = await page.waitForFunction((n) => (window.__kickline.level.geo.trees || []).length > n && window.__kickline.level.geo.trees.length, treesAtStart, { timeout: 45000, polling: 100 }).then((h) => h.jsonValue()).catch(() => treesAtStart);
  if (process.env.LOAD_PROF) { const { profile } = await cdp.send('Profiler.stop'); printProfile(profile, mode); (await import('node:fs')).writeFileSync(`/tmp/load-${mode}.cpuprofile`, JSON.stringify(profile)); }
  // calibration: a fixed JS workload (arrays, maths, objects: what a level build does) in the same page
  const unit = await page.evaluate(() => {
    const once = () => {
      const t = performance.now(); let acc = 0; const a = new Float32Array(200000);
      for (let r = 0; r < 6; r++) { for (let i = 0; i < a.length; i++) a[i] = Math.sin(i * 0.001 + r) * Math.sqrt(i + r); const o = []; for (let i = 0; i < 20000; i++) o.push({ x: a[i], z: a[i + 1], k: 'p' + (i & 63) }); o.sort((p, q) => p.x - q.x); acc += o[100].x; }
      return [performance.now() - t, acc];
    };
    const ts = []; for (let i = 0; i < 5; i++) ts.push(once()[0]);
    return ts.sort((p, q) => p - q)[2];
  });
  const r = await page.evaluate(() => {
    const k = window.__kickline, lv = k.level, lt = window.__lt;
    const from = lt.marks.loading || 0, to = lt.marks.firstFrame;
    // long tasks between the loading screen and the first frame; the first frame itself is GPU-bound here
    const longest = Math.max(0, ...lt.long.filter(([s, d]) => s >= from && s + d <= to).map(([, d]) => d));
    // what the first frame itself compiled (whatever turns up later, like the photo's trees, isn't its cost)
    const progs = (k.scene.renderer.info.programs || []).slice(0, lt.progsAtFirst).map((pr) => (pr.name || '?') + ' :: ' + String(pr.cacheKey).slice(0, 70).replace(/\s+/g, ' '));
    const bakesBefore = lt.bakesAt.filter((t) => t <= to).length, startupBakes = lt.bakesAt.filter((t) => t < (lt.marks.data || 0)).length;
    return { gl: lt.gl, prep: lt.prep, bakesBefore, startupBakes, bakeAsks: lt.bakeAsks, prepared: k.scene.prepared, progs, bakes: k.scene.envBakes || 0, long: lt.long.map(([s, d]) => [Math.round(s), Math.round(d)]), steps: lt.steps.filter((x, i, a) => i === 0 || x[1].replace(/\d+%/, '') !== a[i - 1][1].replace(/\d+%/, '')), marks: lt.marks, setLevel: lt.setLevel, longest, view: k.g.view, buildings: (lv.geo.buildings || []).length, roads: (lv.geo.roads || []).length, features: lv.world ? lv.world.features.length : 0, zoom: lv.geo.imagery && lv.geo.imagery.zoom, name: lv.spot.name };
  });
  await ctx.close();
  const m = r.marks, pre = r.prep || [m.firstFrame, m.firstFrame];
  // GL waits before and after the shaders' own wait, which counts whole
  const gl = pre[1] - pre[0] + r.gl.filter(([t]) => t >= m.loading && t <= m.firstFrame && (t < pre[0] || t > pre[1])).reduce((n, [, ms]) => n + ms, 0);
  return { mode, unit, treesAtStart, treesLater, seen: { ...seen }, errors, ...r, boot: m.loading, load: m.data - m.loading, play: m.firstFrame - m.loading - gl, gl, whole: m.firstFrame - m.loading };
}

function printProfile(profile, mode) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n])), parent = new Map(), self = new Map(), total = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const name = (f) => `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`;
  profile.samples.forEach((id, i) => {
    const d = (profile.timeDeltas[i + 1] || 0) / 1000, k = name(byId.get(id).callFrame);
    self.set(k, (self.get(k) || 0) + d);
    const seen = new Set(); for (let cur = id; cur; cur = parent.get(cur)) { const kk = name(byId.get(cur).callFrame); if (!seen.has(kk)) { seen.add(kk); total.set(kk, (total.get(kk) || 0) + d); } }
  });
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v.toFixed(0).padStart(6)} ${k}`).join('\n');
  console.log(`--- ${mode} self ms\n${top(self, 20)}\n--- ${mode} inclusive ms\n${top(total, 40)}`);
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  // every outside host goes to the fake world; anything else doesn't resolve (and is reported)
  `--host-resolver-rules=${HOSTS.map((h) => `MAP ${h} 127.0.0.1:${worldPort}`).join(', ')}, MAP *.supabase.co ~NOTFOUND, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`,
  `--ignore-certificate-errors-spki-list=${spki}`, '--no-proxy-server'],
  // and never through a proxy from the environment (it would resolve the hosts itself)
  env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !/proxy/i.test(k))) });
const results = [], FAST = 120;
try {
  for (const mode of ['baked', 'cold']) {
    // (a machine faster than FAST ms a unit: what waits for a frame or a timer does not shrink with it, 919 ms were "9.1 units" there)
    const timed = async () => { const x = await run(browser, mode); x.unit = Math.max(FAST, x.unit); return x; }; let res = await timed();
    // a shared CI runner's CPU drifts between the calibration loop and the load (seen: the same build
    // at 5.4 and 10.2 units): over budget, measure again; a real slowdown fails every time
    const over = (x) => Object.keys(BUDGET[mode]).some((k) => x[k] / x.unit > BUDGET[mode][k]);
    // (twice more at most: a crowded runner stays slow for a minute. Only the timings are taken from those: every other check stays on the first)
    for (let more = 0; more < 2 && over(res); more++) {
      console.log(`${mode}: over budget, measuring again`);
      const again = await timed(), best = { ...res };
      for (const k of Object.keys(BUDGET[mode])) best[k] = Math.min(res[k] / res.unit, again[k] / again.unit) * res.unit;
      res = best;
    }
    // still over: is it this code or this machine? (the units of one build are 4.4 on one of GitHub's machines and 9.2 on another.) The last release is asked the
    // same, turn about with this one, on this very machine. LOAD_BASE: its tree
    let was = null;
    if (over(res) && process.env.LOAD_BASE) {
      const root = normalize(process.env.LOAD_BASE + '/'), B0 = { root, site: await packed(root) }, units = (x) => Object.fromEntries(Object.keys(BUDGET[mode]).map((k) => [k, x[k] / x.unit])), least = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, Math.min(a[k], b[k])]));
      let now = null; for (let i = 0; i < 2; i++) { of = B0; const a = units(await timed()); was = was ? least(was, a) : a; of = HERE; const b = units(await timed()); now = now ? least(now, b) : b; }
      console.log(`${mode}: on this machine, this code and the last release:\n  ` + Object.keys(now).map((k) => `${k} ${now[k].toFixed(1)} to ${was[k].toFixed(1)} units`).join('\n  ')); res = { ...res }; for (const k of Object.keys(now)) res[k] = Math.min(res[k], now[k] * res.unit);
    }
    results.push(res);
    const u = res.unit, B = BUDGET[mode];
    const line = (k) => `${k} ${Math.round(res[k])} ms = ${(res[k] / u).toFixed(1)} units (budget ${B[k]})`;
    const KEYS = Object.keys(B);
    console.log(`${mode}: calibration unit ${u.toFixed(0)} ms\n  ` + KEYS.map(line).join('\n  ') + `\n  (software GL ${Math.round(res.gl)} ms, first frame after ${Math.round(res.whole)} ms)`);
    if (process.env.LOAD_REPORT) console.log(JSON.stringify({ ...res, gl: Math.round(res.gl) }, null, 1));
    assert.ok(res.prepared.programs <= PROGRAMS, `${mode}: ${res.prepared.programs} shader programs before the first frame (at most ${PROGRAMS})`);
    assert.deepEqual(res.errors, [], `${mode}: no page errors`);
    assert.deepEqual(res.seen.other, [], `${mode}: no unmocked hosts`);
    assert.equal(res.view, 'play', `${mode}: skating`);
    assert.equal(res.name, SPOT.name);
    assert.ok(res.buildings >= 80, `${mode}: the neighbourhood's buildings are in (${res.buildings})`);
    assert.ok(res.roads >= 8, `${mode}: streets are in (${res.roads})`);
    assert.ok(res.seen.imagery > 0 && res.seen.terrain > 0, `${mode}: photo and terrain were fetched`);
    assert.equal(res.seen.imagery, 46, `${mode}: every photo tile downloaded once (warmed tiles come from the cache)`);
    // shaders compiled behind the loading screen: the first frame adds only shadow-depth (and post) ones. (one more of those in the months with bare trees: theirs is cut out twig by twig; and one for the shadows at the foot of ledges, shadowcache.js solidShadow)
    assert.ok(res.prepared && res.prepared.ok, `${mode}: shaders prepared before the first frame (${JSON.stringify(res.prepared)})`);
    assert.ok(res.progs.length - res.prepared.programs <= 10, `${mode}: first frame compiled ${res.progs.length - res.prepared.programs} more programs`);
    assert.ok(res.treesLater > res.treesAtStart, `${mode}: photo-read trees arrive after the first frame (${res.treesAtStart} -> ${res.treesLater})`);
    // one bake for the park's sky; a second only if the real sky moved on while loading (slow CI)
    assert.equal(res.startupBakes, 0, `${mode}: no sky lighting bake while the game starts up`);
    assert.ok(res.bakesBefore >= 1 && res.bakesBefore <= 2, `${mode}: ${res.bakesBefore} sky bakes before the first frame (${JSON.stringify(res.bakeAsks)})`);
    if (mode === 'baked') assert.equal(res.seen.overpass, 0, 'baked park: Overpass never asked');
    else assert.ok(res.seen.overpass >= 2, 'cold park: answered by Overpass');
    for (const k of KEYS) assert.ok(res[k] / u <= B[k] || (was && res[k] / u <= was[k] * 1.1), `${mode}: ${line(k)} is over budget${was ? `, and the last release takes ${was[k].toFixed(1)}` : ''}`);
  }
  // (no baked-vs-cold timing comparison: on a CPU-bound machine (hosted CI) the cold path's Overpass
  // waits hide behind decoding and building, so the gap isn't stable; the baked run asserts it never
  // asks Overpass at all, which is the point of the bake)
  console.log('load budget ok');
} finally {
  await browser.close();
  srv.close(); world.close();
}
