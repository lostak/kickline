// Post pass cost (perf, Dec 18 2026): GPU timer queries on the desktop's Intel iGPU showed the
// MSAA depth resolve of the scene target cost ~2.3 ms a frame. Only the colour is ever read back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { Post, canPost } from '../src/post.js';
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

test('one frame: scene into the MSAA target, then five quarter/eighth-res passes and the composite', () => {
  const p = new Post(GPU), calls = [];
  p.r = {
    getDrawingBufferSize: (v) => v.set(1024, 768),
    setRenderTarget: (t) => calls.push(t === null ? 'screen' : t === p.main ? 'main' : `${t.width}x${t.height}`),
    render: () => {},
  };
  p.render(new THREE.Scene(), new THREE.PerspectiveCamera());
  assert.deepEqual(calls, ['main', '256x192', '256x192', '256x192', '128x96', '128x96', 'screen']);
  assert.deepEqual([p.main.width, p.main.height], [1024, 768]);
  p.dispose();
});

test('no float colour-buffer extension: no post pass (else the picture is black, Android WebView)', () => {
  assert.equal(canPost({ extensions: { has: () => false } }), false);
  assert.equal(canPost({ extensions: { has: (n) => n === 'EXT_color_buffer_half_float' } }), true);
  assert.equal(canPost({}), false);
  assert.throws(() => new Post({ extensions: { has: () => false } }), /float colour buffers/);
});
