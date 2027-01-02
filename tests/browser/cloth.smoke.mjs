// Real cloth in the real game (src/cloth.js): you start in the plain clothes (one program, as before), the other one is built on the side, then every
// rider has it: you, somebody else, and the one in the Locker. On the picture: folds where there were none, and deeper ones at the knee when it bends.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`, T = { timeout: 300000, polling: 50 };
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });

try {
  for (const quality of ['high', 'low']) {
    const errors = [], page = await browser.newPage({ viewport: { width: 560, height: 420 } }); page.setDefaultTimeout(300000); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket/.test(m.text())) errors.push(m.text().slice(0, 900)); });
    await page.addInitScript((quality) => {
      localStorage.setItem('kickline.settings', JSON.stringify({ quality, appQ: 4, autoRes: false, coached: true, traffic: false, sound: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}');
      // (which kind the rider wore in every frame until it changed)
      window.__wore = []; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { f(t); const K = window.__kickline, R = K && K.scene && K.scene.figure; if (R && !K.scene.opening) { const w = R.matte.customProgramCacheKey(); if (window.__wore.at(-1) !== w) window.__wore.push(w); } });
    }, quality);
    const k = (f, a) => page.evaluate(f, a), until = (f, a) => page.waitForFunction(f, a, T);
    await page.goto(`${origin}/index.html?app=android#harbor-plaza`, { timeout: 180000 }); await until(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s.grounded); await until(() => window.__kickline.scene.weaving && window.__wore.length);
    
    // (Low on a browser that builds no programs on the side: not worth a stopped frame, so the plain ones stay)
    if (quality === 'low' && !(await k(() => window.__kickline.scene.renderer.extensions.has('KHR_parallel_shader_compile')))) { await page.waitForTimeout(3000); assert.deepEqual(await k(() => window.__wore), ['lamps|skin']); assert.deepEqual(errors, []); await page.close(); continue; }
    await until(() => window.__wore.length === 2); const wore = await k(() => window.__wore); assert.match(wore[0], /skin/, 'the plain ones first'); assert.match(wore[1], /cloth/);
    const seen = await k(async () => {
      const K = window.__kickline, V = K.scene, R = V.renderer, THREE = await import('/vendor/three.module.min.js'), { buildSkater } = await import('/src/render.js'); await new Promise((ok) => setTimeout(ok, 300));
      const S = new THREE.Scene(); S.background = new THREE.Color('#8899aa'); S.add(new THREE.HemisphereLight('#ffffff', '#777777', 1.2)); const sun = new THREE.DirectionalLight('#ffffff', 2.5); sun.position.set(2, 5, 3); S.add(sun);
      const sk = buildSkater({ hoodie: 0x9a9aa0 }), gl = R.getContext(), N = 240, t = new THREE.WebGLRenderTarget(N, N), px = new Uint8Array(N * N * 4), cam = new THREE.PerspectiveCamera(14, 1, 0.1, 20); S.add(sk.root); const started = sk.matte.customProgramCacheKey();
      // how uneven the light is from one pixel to the next, in a window of the picture round a point of the rider
      const look = (at, from, half) => { cam.position.copy(at).add(from); cam.lookAt(at); cam.fov = Math.atan(half / from.length()) * 2 * 57.3; cam.updateProjectionMatrix(); const was = R.getRenderTarget(); R.setRenderTarget(t); R.render(S, cam); R.readRenderTargetPixels(t, 0, 0, N, N, px); R.setRenderTarget(was); let sum = 0, n = 0; for (let y = 60; y < 180; y++) for (let x = 60; x < 180; x++) { const i = (y * N + x) * 4, l = px[i] + px[i + 1] + px[i + 2], d = Math.abs(l - px[i + N * 24] - px[i + N * 24 + 1] - px[i + N * 24 + 2]); sum += d / (l + 30); n++; } return sum / n; };
      const L = sk.parts.legs[0], V3 = THREE.Vector3, knee = () => { sk.root.updateMatrixWorld(true); return L.knee.getWorldPosition(new V3()); }, chest = new V3(0.15, 1.15, 0), front = new V3(1.6, 0.1, 0.3), behind = new V3(-1.6, 0.1, -0.7), Z = new V3(0, 0, 1);
      const torso = look(chest, front, 0.16); L.knee.quaternion.identity(); const straight = look(knee(), behind, 0.09); L.knee.quaternion.setFromAxisAngle(Z, -0.9); const bent = look(knee(), behind, 0.09);
      const err = gl.getError(); R.properties.get(V.figure.matte); return { started, torso, straight, bent, err, mine: V.figure.root.userData.rider.meshes.map((m) => [].concat(m.material).map((q) => q.customProgramCacheKey().split('|').at(-1)).join()).filter((q) => /skin|cloth/.test(q)) };
    });
    console.log(quality, JSON.stringify(seen)); assert.equal(seen.started, 'cloth', 'whoever comes later has it at once'); assert.ok(seen.mine.length >= 4 && seen.mine.every((q) => q === 'cloth'), seen.mine.join()); assert.equal(seen.err, 0); assert.ok(seen.bent > 2.5 * seen.straight, 'the knee folds when it bends'); assert.ok(seen.torso > 0.03, 'and the hoodie is no plain color');
    if (process.env.CLOTH_SHOT) await page.screenshot({ path: `${process.env.CLOTH_SHOT}-${quality}.png` });
    assert.deepEqual(errors, []); await page.close();
  }
  console.log('cloth smoke: plain at the start, real cloth on everyone soon after, folds that follow the knee');
} finally { await browser.close(); srv.close(); }
