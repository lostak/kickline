// GPU memory (perf, Dec 18 2026): the aerial photo under a real park is up to 4096² RGBA (~85 MB on the GPU
// with mipmaps). Ground and roofs, and the far ring and its roofs, used to upload it twice each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Scene3D } from '../src/render.js';

const fakeCanvas = (w = 4096, h = 4096) => ({ width: w, height: h, nodeName: 'CANVAS' });

test('one texture per imagery canvas, whoever asks for it', () => {
  const sc = {};
  const a = fakeCanvas(), b = fakeCanvas(1536, 1536);
  const ground = Scene3D.prototype.imageryTex.call(sc, a, 8);
  const roofs = Scene3D.prototype.imageryTex.call(sc, a);
  const ring = Scene3D.prototype.imageryTex.call(sc, b, 4);
  const ringRoofs = Scene3D.prototype.imageryTex.call(sc, b, 4);
  assert.equal(ground, roofs);
  assert.equal(ring, ringRoofs);
  assert.notEqual(ground, ring);
  assert.equal(ground.anisotropy, 8, 'keeps the sharpest filtering asked for');
  assert.equal(ground.colorSpace, 'srgb');
  assert.equal(sc.texCache.size, 2);
});

test('no other code path uploads the imagery canvas on its own', () => {
  const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  const direct = src.match(/new THREE\.CanvasTexture\([^)]*imagery[^)]*\)/g) || [];
  assert.deepEqual(direct, [], 'use this.imageryTex(canvas) so ground and roofs share one upload');
});
