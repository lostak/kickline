// Broken pixels (src/speck.js): a few pixels of the scene give out 0 / 0 and 1 / 0. The finished picture with its glow and sunbeams has to look
// like the one without them but for those few; before the guard they came out as black boxes. Run: npm run test:browser
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const srv = createServer(async (q, r) => {
  const p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (q.url === '/blank') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html><title>speck</title>'); }
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': extname(p) === '.js' ? 'text/javascript' : 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
try {
  const page = await browser.newPage(); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/blank`, { timeout: 180000 });
  const got = await page.evaluate(async () => {
    const THREE = await import('/vendor/three.module.min.js'), { Post } = await import('/src/post.js'), W = 640, H = 360, out = {};
    const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, W / H, 0.1, 100); scene.background = new THREE.Color(1.4, 1.2, 1); scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2));
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), new THREE.MeshStandardMaterial({ color: 0x8899aa })); wall.position.z = -5; scene.add(wall);
    // the broken ones: small squares whose shader divides by a zero the compiler can't see
    const bad = new THREE.Group(); for (const [x, y, top] of [[-1.2, 0.5, 0], [0.7, -0.4, 0], [1.6, 0.8, 1]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), new THREE.ShaderMaterial({ uniforms: { z: { value: 0 }, top: { value: top } }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float z, top; void main() { gl_FragColor = vec4(vec3(top / z), 1.0); }' })); m.position.set(x, y, -4.9); bad.add(m); }
    // and a lit surface that gives one out by itself: the light on it is no number
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshStandardMaterial({ color: 0xffffff })); lit.material.onBeforeCompile = (s) => { s.uniforms.z = { value: 0 }; s.fragmentShader = 'uniform float z;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = vec3(z / z);\n#include <opaque_fragment>'); }; lit.position.set(0, 1, -4.9); scene.add(bad, lit);
    const post = new Post(renderer), px = () => { const gl = renderer.getContext(), a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    post.setMood('night'); post.sun = { dir: new THREE.Vector3(0.1, 0.2, -1).normalize(), k: 1, color: new THREE.Color(1, 0.9, 0.7) };
    for (const [name, scale] of [['own', 1], ['up', 0.7]]) {
      post.use({ scale }); const draw = (on) => { bad.visible = lit.visible = on; post.render(scene, cam); return px(); }, a = draw(false), b = draw(true); let off = 0, black = 0;
      for (let i = 0; i < a.length; i += 4) { if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) off++; if (b[i] + b[i + 1] + b[i + 2] < 6) black++; }
      out[name] = { off, black, ray: post.rayNow, mean: a.reduce((s, v) => s + v, 0) / a.length };
    }
    return out;
  });
  console.log('broken pixels', JSON.stringify(got)); assert.deepEqual(errors, []);
  for (const [name, g] of Object.entries(got)) { assert.ok(g.mean > 60 && g.ray > 0.3, `${name}: a bright picture with sunbeams`); assert.ok(g.off < 4000, `${name}: ${g.off} pixels of 230,400 differ (the lit square and a small glow round what was without end; 70,000 to 104,000 without the guard)`); assert.ok(g.black < 1300, `${name}: ${g.black} black`); }
  console.log('speck smoke ok');
} finally { await browser.close(); srv.close(); }
