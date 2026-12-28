// Post pass cost (perf, Dec 18 2026): GPU timer queries on the desktop's Intel iGPU showed the
// MSAA depth resolve of the scene target cost ~2.3 ms a frame. Only the colour is ever read back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { Post, canPost, canPack, UPSCALE, ROUND, NINE, FOUR, cubicWeights } from '../src/post.js';
const GPU = { extensions: { has: (n) => n === 'EXT_color_buffer_float' } };

test('the scene target keeps 4x MSAA and HDR colour but never resolves depth or stencil', () => {
  const p = new Post(GPU);
  assert.equal(p.main.samples, 4, 'anti-aliasing stays');
  assert.equal(p.main.texture.type, THREE.HalfFloatType, 'HDR for the bloom threshold');
  assert.equal(p.main.resolveDepthBuffer, false);
  assert.equal(p.main.resolveStencilBuffer, false);
  for (const t of [p.a1, p.c1, p.a2, p.c2]) assert.equal(t.depthBuffer, false, 'blur targets need no depth');
  p.dispose();
});

test('nothing reads the scene depth after the scene pass', () => {
  const src = readFileSync(new URL('../src/post.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /main\.depthTexture/);
  // every pass after the scene samples main.texture (colour) only
  const reads = src.match(/this\.main\.\w+/g).filter((s) => !/setSize|resolve|samples|dispose/.test(s));
  assert.deepEqual([...new Set(reads)], ['this.main.texture']);
});

test('one frame: scene into the MSAA target, then two quarter and three sixteenth-res passes after the bright one, and the composite', () => {
  const p = new Post(GPU), calls = [];
  p.r = {
    getDrawingBufferSize: (v) => v.set(1024, 768),
    setRenderTarget: (t) => calls.push(t === null ? 'screen' : t === p.main ? 'main' : `${t.width}x${t.height}`),
    render: () => {},
  };
  p.render(new THREE.Scene(), new THREE.PerspectiveCamera());
  assert.deepEqual(calls, ['main', '256x192', '256x192', '256x192', '64x48', '64x48', '64x48', 'screen']);
  assert.deepEqual([p.main.width, p.main.height], [1024, 768]);
  p.dispose();
});

test('no float colour-buffer extension: no post pass (else the picture is black, Android WebView)', () => {
  assert.equal(canPost({ extensions: { has: () => false } }), false);
  assert.equal(canPost({ extensions: { has: (n) => n === 'EXT_color_buffer_half_float' } }), true);
  assert.equal(canPost({}), false);
  assert.throws(() => new Post({ extensions: { has: () => false } }), /float colour buffers/);
});

// the JS twin of sceneAt in one direction: five reads fold into these four weights
test('the upscale is exact on flat colour and at pixel centres, even-handed, and crisper than a plain stretch', () => {
  for (let f = 0; f <= 1; f += 0.05) {
    const w = cubicWeights(f), m = cubicWeights(1 - f);
    assert.ok(Math.abs(w.reduce((a, b) => a + b) - 1) < 1e-9, 'weights add up to one'); w.forEach((v, i) => assert.ok(Math.abs(v - m[3 - i]) < 1e-9, 'same from both sides'));
  }
  assert.deepEqual(cubicWeights(0).map((v) => Math.abs(+v.toFixed(9))), [0, 1, 0, 0]);
  // a hard edge drawn at 1/1.5 of the size: how much of the way from dark to light the middle pixel step covers
  const src = (i) => (i < 8 ? 0.1 : 0.9), up = (x) => { const p = x / 1.5, q = Math.floor(p - 0.5), w = cubicWeights(p - 0.5 - q); const v = w.reduce((s, k, i) => s + k * src(q - 1 + i), 0); return Math.min(0.9, Math.max(0.1, v)); };
  const lin = (x) => { const p = x / 1.5 - 0.5, q = Math.floor(p), f = p - q; return src(q) * (1 - f) + src(q + 1) * f; };
  const steep = (g) => { let m = 0; for (let x = 6; x < 18; x += 0.25) m = Math.max(m, g(x + 0.5) - g(x - 0.5)); return m; };
  assert.ok(steep(up) > steep(lin) * 1.05, `${steep(up)} against ${steep(lin)}`);
});

test('colours cut off by the small format come back at their average', () => {
  // the mean loss of truncating a mantissa of `bits`, over values spread evenly in brightness steps (log)
  [6, 6, 5].forEach((bits, k) => { let a = 0, b = 0; for (let i = 0; i < 20000; i++) { const v = 2 ** (-6 + 8 * i / 20000), e = 2 ** Math.floor(Math.log2(v)), t = Math.floor(v / e * 2 ** bits) / 2 ** bits * e; a += Math.log(v); b += Math.log(t * ROUND[k]); } assert.ok(Math.abs(a - b) / 20000 < 0.0007, `channel ${k}: ${(a - b) / 20000}`); });
});

const packGPU = (samples = [4, 2]) => ({ extensions: { has: (n) => n === 'EXT_color_buffer_float' }, getContext: () => ({ RENDERBUFFER: 1, SAMPLES: 2, R11F_G11F_B10F: 3, getInternalformatParameter: () => Int32Array.from(samples) }) });
test('the small format is used only where the card can smooth edges in it, and full quality puts the big one back', () => {
  assert.equal(canPack(packGPU()), true); assert.equal(canPack(packGPU([])), false); assert.equal(canPack(GPU), false);
  const p = new Post(packGPU()); p.setSamples(2, true);
  assert.equal(p.main.samples, 2); assert.equal(p.main.texture.internalFormat, 'R11F_G11F_B10F'); assert.deepEqual(p.comp.uniforms.gain.value.toArray(), ROUND);
  p.setSamples(4); assert.equal(p.main.texture.type, THREE.HalfFloatType); assert.equal(p.main.texture.format, THREE.RGBAFormat); assert.deepEqual(p.comp.uniforms.gain.value.toArray(), [1, 1, 1]);
  p.dispose();
});

test('a scene drawn smaller goes up to the canvas in the last pass; without the glow its six passes are skipped', () => {
  const p = new Post(GPU), calls = []; p.setMood('dusk');
  p.r = { ...GPU, getDrawingBufferSize: (v) => v.set(1200, 900), setRenderTarget: (t) => calls.push(t === null ? 'screen' : `${t.width}x${t.height}`), render: () => {} };
  p.use({ scale: 1 / 1.5, bloom: false }); p.render(new THREE.Scene(), new THREE.PerspectiveCamera());
  const u = p.comp.uniforms;
  assert.deepEqual(calls, ['800x600', 'screen']); assert.deepEqual(u.res.value.toArray(), [800, 600, 0]); assert.equal(u.strength.value, 0); assert.ok(u.sat.value > 1, "High keeps its colours without the glow");
  p.use({}); calls.length = 0; p.render(new THREE.Scene(), new THREE.PerspectiveCamera());
  assert.equal(calls.length, 8); assert.deepEqual(u.res.value.toArray(), [1200, 900, 1]); assert.ok(u.strength.value > 0);
  p.use({ grade: false, bloom: false }); assert.deepEqual([u.sat.value, u.vig.value, u.strength.value], [1, 0, 0], 'Medium and Low: the plain picture');
  p.dispose();
});

test('the scene follows what the device can hold: pixels drawn, canvas, edge samples, glow', async () => {
  const { Scene3D } = await import('../src/render.js');
  let pr = 2; const got = {}, sc = { prCap: 2, canvasAA: false, settings: { quality: 'high' }, renderer: { getPixelRatio: () => pr, setPixelRatio: (v) => { pr = v; } }, fitPost: Scene3D.prototype.fitPost, tunePost: Scene3D.prototype.tunePost, wantsPost: Scene3D.prototype.wantsPost,
    post: { setSamples: (n, small) => Object.assign(got, { n, small }), use: (o) => Object.assign(got, o), dispose() {} } };
  const set = (r) => Scene3D.prototype.setRung.call(sc, r), drawn = () => +(pr * got.scale).toFixed(3);
  set(null); assert.deepEqual([pr, drawn(), got.n, got.small, got.bloom], [2, 2, 4, false, true]);
  set({ pr: 1, msaa: 4, bloom: true }); assert.deepEqual([pr, drawn(), got.small], [UPSCALE.MOST, 1, false]);
  set({ pr: 0.6, msaa: 2, bloom: false }); assert.deepEqual([+pr.toFixed(3), drawn(), got.n, got.small, got.bloom, got.grade], [0.9, 0.6, 2, true, false, true]);
  set({ pr: 9, msaa: 4, bloom: true }); assert.equal(drawn(), 2, 'never sharper than the setting allows');
  sc.settings.quality = 'medium'; set({ pr: 1, msaa: 0, bloom: false }); assert.equal(got.grade, false); assert.equal(got.n, 4, 'Medium in a session that began on High still has smooth edges');
  sc.canvasAA = true; set({ pr: 0.8, msaa: 0, bloom: false }); assert.equal(sc.post, null); assert.equal(pr, 0.8);
});

test('nobody asks for the shadow type three took out: it is swapped on the first frame and every shader is built again', () => {
  for (const f of ['render.js', 'garage.js']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /THREE\.PCFSoftShadowMap/, f);
});

// How the glow falls off beside a bright window: at any place on the picture it only ever gets weaker with distance.
// (It was blurred at an eighth two pixels at a time, which skips pixels: the glow came out as squares.)
test('the glow round a bright window is smooth: weaker with every step away from it, wherever it is', () => {
  const W = [[0, NINE.w[0]], [NINE.near, NINE.w[1]], [NINE.far, NINE.w[2]]]; assert.ok(Math.abs(NINE.w[0] + 2 * NINE.w[1] + 2 * NINE.w[2] - 1) < 1e-3); assert.equal(FOUR[0] + 2 * FOUR[1] + 2 * FOUR[2], 1);
  // each pass reads whole pixels of what it reads from: the row, the column, and four by four into one between them
  const p = new Post(GPU), seen = []; p.r = { ...GPU, getDrawingBufferSize: (v) => v.set(1600, 800), setRenderTarget() {}, render() { const u = p.quad.material.uniforms; if (u.far) { const f = u.tex.value === p.a1.texture || u.tex.value === p.c1.texture ? [400, 200] : [100, 50]; seen.push([...u.dir.value.toArray().map((v, i) => +(v * f[i]).toFixed(4)), ...u.far.value.toArray().map((v, i) => +(v * f[i]).toFixed(4))]); } } };
  p.render(new THREE.Scene(), new THREE.PerspectiveCamera()); assert.deepEqual(seen, [[NINE.near, 0, NINE.far, 0], [0, NINE.near, 0, NINE.far], [1, 1, 1, -1], [NINE.near, 0, NINE.far, 0], [0, NINE.near, 0, NINE.far]]); p.dispose();
  const at = (A, x) => { const p = x - 0.5, i = Math.floor(p), f = p - i, g = (k) => A[Math.max(0, Math.min(A.length - 1, k))]; return g(i) * (1 - f) + g(i + 1) * f; };
  const blur = (A, n, step, scale) => [...Array(n)].map((_, i) => { const x = (i + 0.5) * scale; return W.reduce((a, [o, w]) => a + w * (o ? at(A, x + o * step * scale) + at(A, x - o * step * scale) : at(A, x)), 0); });
  const falls = (B, scale) => { const S = [...Array(1200)].map((_, i) => at(B, (i / 4 + 0.5) / scale)), top = S.indexOf(Math.max(...S)); let worst = 0; for (let i = top + 1; i < S.length; i++) worst = Math.max(worst, S[i] - S[i - 1]); for (let i = top - 1; i >= 0; i--) worst = Math.max(worst, S[i] - S[i + 1]); return worst / S[top]; };
  let old = 0;
  for (let k = 0; k < 8; k++) {
    const A = Array(320).fill(0); for (let i = 0; i < 3; i++) A[150 + k + i] = 1; const a1 = blur(A, 320, 1, 1);          // a quarter: 3 pixels of light
    const d = [...Array(80)].map((_, i) => (at(a1, (i + 0.5) * 4 - 1) + at(a1, (i + 0.5) * 4 + 1)) / 2), a2 = blur(d, 80, 1, 1);
    assert.ok(falls(a2, 4) < 1e-6, `at ${k}: it gets stronger again by ${falls(a2, 4)}`); assert.ok(Math.abs(a2.reduce((p, v) => p + v, 0) * 4 - 3) < 0.02, 'as much light as there was');
    old = Math.max(old, falls(blur(a1, 160, 2, 2), 2));
  }
  assert.ok(old > 0.02, `the way it was: ${old}`);
});
