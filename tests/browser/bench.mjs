// Frame-cost bench: how long High really takes, and on what. Not part of the test run (numbers depend on
// the machine); run it on a real GPU before and after a change that touches drawing.
//   node tests/browser/bench.mjs                      parks and quality below, on this machine's GPU
//   PARKS=coleman,titan-mega QUALITY=high,low SIZE=1280x720 DPR=1 PARTS=1 OUT=bench.json ROOT=../other-tree
// Each park is opened from its link, skating is held still, and scene.render() is called by hand from
// fixed viewpoints round the start: `gpu` is the graphics card's own time (timer queries, median), `cpu`
// the time to submit the frame. Where the card has no timer (software drawing in the cloud) `gpu` is the
// wall time to a finished picture. PARTS=1 also draws each frame with one thing switched off at a time.
//   VS=../old,.,../third PARKS=coleman ROUNDS=40       which tree is faster? A card changes its speed from second to
// second, so separate runs can't tell. This opens every tree at once and draws them in turn, a few frames each,
// round after round; each round is compared with the first tree's frames right beside it.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const E = process.env, ROOT = E.ROOT ? resolve(E.ROOT) + '/' : fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(E.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const PARKS = (E.PARKS || 'coleman,stoner,macba,titan-mega').split(','), QUALITY = (E.QUALITY || 'high,medium,low').split(',');
const [W, H] = (E.SIZE || '1280x720').split('x').map(Number), DPR = Number(E.DPR) || 1, FRAMES = Number(E.FRAMES) || 24;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const serve = async (ROOT) => {
  const srv = createServer(async (q, r) => {
    const path = q.url.split('?')[0];
    if (path === '/src/net/config.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end("export const SUPABASE_URL = ''; export const SUPABASE_ANON_KEY = ''; export const GOOGLE_AUTH = false; export const online = () => false;"); }
    let p = normalize(join(ROOT, decodeURIComponent(path)));
    if (!p.startsWith(normalize(ROOT))) { r.writeHead(403); return r.end(); }
    if (/[\\/]$/.test(p)) p += 'index.html';
    try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
    catch { r.writeHead(404); r.end(); }
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  srv.origin = `http://127.0.0.1:${srv.address().port}`; return srv;
};
const srv = await serve(ROOT), origin = srv.origin;

const soft = !!E.SOFT;
const browser = await chromium.launch({
  ...(E.CHANNEL ? { channel: E.CHANNEL } : {}), headless: !E.HEADED,
  ...(E.HTTPS_PROXY ? { proxy: { server: E.HTTPS_PROXY, bypass: '127.0.0.1' } } : {}),
  args: soft ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--ignore-gpu-blocklist', '--enable-gpu', ...(E.ANGLE ? [`--use-angle=${E.ANGLE}`] : [])],
});

// everything below runs in the page
async function measure({ frames, parts, seconds }) {
  const K = window.__kickline, S = K.scene, R = S.renderer, gl = R.getContext();
  const T = gl.getExtension('EXT_disjoint_timer_query_webgl2'), px = new Uint8Array(4);
  const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
  const r2 = (n) => Math.round(n * 100) / 100;
  const tick = () => new Promise((ok) => setTimeout(ok, 0));
  const one = async () => {
    const q = T && gl.createQuery();
    if (q) gl.beginQuery(T.TIME_ELAPSED_EXT, q);
    const t0 = performance.now(); S.render(); const cpu = performance.now() - t0;
    if (q) gl.endQuery(T.TIME_ELAPSED_EXT);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const wall = performance.now() - t0;
    if (!q) { await tick(); return { cpu, gpu: wall }; }
    for (let i = 0; i < 400 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); i++) await tick();
    const bad = gl.getParameter(T.GPU_DISJOINT_EXT), ns = gl.getQueryParameter(q, gl.QUERY_RESULT); gl.deleteQuery(q);
    return { cpu, gpu: bad ? null : ns / 1e6 };
  };
  // four looks: from the start, over each shoulder and back at the start, at riding height
  const p = K.s.pos, yaw = K.s.yaw || 0, cam = S.camera, views = [0, 1, 2, 3].map((k) => yaw + k * Math.PI / 2);
  const look = (a) => {
    const x = p.x - Math.sin(a) * 5, z = p.z - Math.cos(a) * 5;
    cam.position.set(x, Math.max(p.y, K.world.height(x, z)) + 2.1, z); cam.lookAt(p.x + Math.sin(a) * 6, p.y + 1, p.z + Math.cos(a) * 6); cam.updateMatrixWorld();
  };
  const run = async (n) => {
    const per = [];
    for (const a of views) {
      look(a); for (let i = 0; i < 2; i++) await one();
      const g = []; for (let i = 0; i < n; i++) { const o = await one(); if (o.gpu != null) g.push(o); }
      per.push({ gpu: med(g.map((o) => o.gpu)), cpu: med(g.map((o) => o.cpu)) });
    }
    return per;
  };
  const avg = (per, k) => r2(per.reduce((s, o) => s + o[k], 0) / per.length);
  const info = R.info; info.autoReset = false; look(views[0]); S.render(); info.reset(); S.render();
  const draws = info.render.calls, tris = info.render.triangles; info.autoReset = true;
  const base = await run(frames);
  const out = { gpu: avg(base, 'gpu'), cpu: avg(base, 'cpu'), worst: r2(Math.max(...base.map((o) => o.gpu))), draws, tris, programs: info.programs.length, buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight], timer: !!T };
  if (parts) {
    out.parts = {};
    // each switch: turn off, measure, turn back on, measure again (the machine drifts)
    const each = async (name, off, on) => {
      const a = await run(Math.ceil(frames / 3)); off(); const b = await run(Math.ceil(frames / 3)); on(); const c = await run(Math.ceil(frames / 3));
      out.parts[name] = r2((avg(a, 'gpu') + avg(c, 'gpu')) / 2 - avg(b, 'gpu'));
    };
    const post = S.post;
    if (post) {
      await each('post', () => { S.post = null; }, () => { S.post = post; });
      await each('msaa 4 to 0', () => { post.main.samples = 0; post.main.dispose(); }, () => { post.main.samples = 4; post.main.dispose(); });
      await each('msaa 4 to 2', () => { post.main.samples = 2; post.main.dispose(); }, () => { post.main.samples = 4; post.main.dispose(); });
    }
    const env = S.scene.environment;
    if (env) await each('sky reflections', () => { S.scene.environment = null; }, () => { S.scene.environment = env; });
    if (R.shadowMap.enabled) await each('shadows', () => { S.sun.castShadow = false; }, () => { S.sun.castShadow = true; });
    await each('sky', () => { S.sky.visible = false; }, () => { S.sky.visible = true; });
    // things in the level, grouped by what they are drawn with
    const groups = new Map();
    for (const top of S.scene.children) top.traverse((o) => {
      if (!o.isMesh && !o.isPoints && !o.isSprite || !o.visible) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const k = top !== S.L ? 'riders' : o === S.groundMesh ? 'ground' : m.name || o.name || `${o.isInstancedMesh ? 'inst' : 'mesh'} ${m.type.replace('Mesh', '').replace('Material', '')} ${m.map ? 'map ' : ''}${(m.customProgramCacheKey && m.customProgramCacheKey().slice(0, 24).replace(/\s+/g, ' ')) || ''}`;
      if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o);
    });
    for (const [k, list] of groups) await each(`${k} x${list.length}`, () => list.forEach((o) => { o.visible = false; }), () => list.forEach((o) => { o.visible = true; }));
  }
  const D = gl.getExtension('WEBGL_debug_renderer_info'); out.card = D ? gl.getParameter(D.UNMASKED_RENDERER_WEBGL) : '?';
  return out;
}

// open a park in a tree and hold it still (null: it didn't open)
async function open(origin, park, quality) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, ...(E.PHONE ? { hasTouch: true, isMobile: true } : {}), ignoreHTTPSErrors: !!E.HTTPS_PROXY });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load|net::/.test(m.text())) console.error('console:', m.text().slice(0, 300)); });
  await page.addInitScript(({ quality }) => {
    localStorage.setItem('kickline.settings', JSON.stringify({ units: 'kmh', quality, steer: 1, fov: 72, beacons: true, sound: false, autoRes: false, realSun: false, traffic: true, fpsCapV: 2, fpsCap: 'auto' }));
    localStorage.setItem('kickline.seen2', JSON.stringify({ v: true }));
    const raf = window.requestAnimationFrame.bind(window); let held = [];
    window.__hold = false; window.requestAnimationFrame = (f) => (window.__hold ? held.push(f) : raf((t) => (window.__hold ? held.push(f) : f(t))));
  }, { quality });
  await page.goto(`${origin}/${E.APP ? `?app=android${E.APP === '1' ? '' : E.APP}` : ''}#${park}`);
  const ok = await page.waitForFunction(() => { const K = window.__kickline; return K && K.g.view === 'play' && K.level && (!K.level.geo || K.level.geo.settled); }, null, { timeout: 180000, polling: 500 }).then(() => true, () => false);
  if (!ok) { console.error(`${park}: did not open`); await ctx.close(); return null; }
  await page.waitForTimeout(Number(E.SETTLE) || 6000);
  await page.evaluate(() => { window.__hold = true; });
  return { ctx, page };
}

// VS: in the page, `n` frames of one of four looks; returns their median [gpu, cpu]
async function burst({ view, n }) {
  const K = window.__kickline, S = K.scene, gl = S.renderer.getContext(), T = gl.getExtension('EXT_disjoint_timer_query_webgl2'), px = new Uint8Array(4);
  const p = K.s.pos, a = (K.s.yaw || 0) + view * Math.PI / 2, x = p.x - Math.sin(a) * 5, z = p.z - Math.cos(a) * 5;
  const next = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = ok; c.port2.postMessage(0); });
  const out = [];
  for (let i = 0; i <= n; i++) {
    S.camera.position.set(x, Math.max(p.y, K.world.height(x, z)) + 2.1, z); S.camera.lookAt(p.x + Math.sin(a) * 6, p.y + 1, p.z + Math.cos(a) * 6); S.camera.updateMatrixWorld();
    const q = T && gl.createQuery(); if (q) gl.beginQuery(T.TIME_ELAPSED_EXT, q);
    const t0 = performance.now(); S.render(); const cpu = performance.now() - t0; if (q) gl.endQuery(T.TIME_ELAPSED_EXT);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); let gpu = performance.now() - t0;
    if (q) { for (const end = performance.now() + 500; performance.now() < end && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE);) await next(); gpu = gl.getParameter(T.GPU_DISJOINT_EXT) ? null : gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); }
    if (i && gpu != null) out.push([gpu, cpu]);          // the first frame of a burst wakes the card up
  }
  const med = (k) => out.map((o) => o[k]).sort((a, b) => a - b)[out.length >> 1];
  return out.length ? [med(0), med(1)] : null;
}

async function versus(trees) {
  const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1], q = (a, f) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
  const servers = []; for (const t of trees) servers.push(await serve(resolve(t) + '/'));
  for (const park of PARKS) {
    const pages = []; for (const s of servers) pages.push(await open(s.origin, park, QUALITY[0]));
    if (pages.every(Boolean)) {
      const got = trees.map(() => ({ gpu: [], cpu: [], ratio: [], cpuRatio: [] }));
      for (let r = 0; r < (Number(E.ROUNDS) || 40); r++) {
        const order = trees.map((_, i) => (r & 1 ? trees.length - 1 - i : i)), at = [];      // there and back, so a drift hits all alike
        for (const i of order) at[i] = await pages[i].page.evaluate(burst, { view: r % 4, n: 5 });
        if (at.some((v) => !v)) continue;
        at.forEach(([g, c], i) => { got[i].gpu.push(g); got[i].cpu.push(c); got[i].ratio.push(g / at[0][0]); got[i].cpuRatio.push(c / at[0][1]); });
      }
      trees.forEach((t, i) => console.log(`${park.padEnd(12)} ${t.padEnd(28)} gpu ${med(got[i].gpu).toFixed(2).padStart(7)} ms  ${(med(got[i].ratio) * 100).toFixed(0).padStart(4)}% of the first (middle half ${(q(got[i].ratio, 0.25) * 100).toFixed(0)}-${(q(got[i].ratio, 0.75) * 100).toFixed(0)}%)  cpu ${med(got[i].cpu).toFixed(2)} ms ${(med(got[i].cpuRatio) * 100).toFixed(0)}%  rounds ${got[i].gpu.length}`));
    }
    for (const p of pages) if (p) await p.ctx.close();
  }
  servers.forEach((s) => s.close());
}

const results = [];
try {
  if (E.VS) await versus(E.VS.split(','));
  else for (const park of PARKS) for (const quality of QUALITY) {
    const got = await open(origin, park, quality); if (!got) continue;
    const { ctx, page } = got;
    if (E.SHOTS) await page.evaluate(() => window.__kickline.scene.snapshot()).then((u) => writeFile(join(E.SHOTS, `${park}-${quality}.jpg`), Buffer.from(u.split(',')[1], 'base64')));
    const r = { park, quality, ...await page.evaluate(measure, { frames: FRAMES, parts: !!E.PARTS && quality === QUALITY[0] }) };
    results.push(r);
    console.log(`${park.padEnd(12)} ${quality.padEnd(7)} gpu ${String(r.gpu).padStart(7)} ms  worst ${String(r.worst).padStart(7)}  cpu ${String(r.cpu).padStart(6)}  draws ${r.draws}  tris ${(r.tris / 1000).toFixed(0)}k  programs ${r.programs}  ${r.buffer.join('x')}${r.timer ? '' : ' (wall time)'}`);
    if (r.parts) for (const [k, v] of Object.entries(r.parts).sort((a, b) => b[1] - a[1])) console.log(`    ${String(v).padStart(7)} ms  ${k}`);
    await ctx.close();
  }
  if (results.length) console.log('card:', results[0].card);
  if (E.OUT) await writeFile(E.OUT, JSON.stringify(results, null, 1));
} finally { await browser.close(); srv.close(); }
