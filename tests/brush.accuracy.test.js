// The painter's thread (src/brush.js, painter.js): what it sends is what the page would have painted itself, each picture is handed out once, and where there is no such thread, or it
// fails, or is late, everything is painted as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import { JOBS, LEAF_PX, leafLevels, paintTwigs, skinPixels, wallTexels, TWIG_PX } from '../src/paints.js';
import { ORDER, LATE, beginPainting, painting, painted } from '../src/brush.js';
import { wallTexture } from '../src/facade.js';
import { skinTexture } from '../src/leafskin.js';
import { leafTexture, warmLeaves } from '../src/leaves.js';
import { twigTexture } from '../src/bare.js';

test('nobody there, or it falls over, or it takes too long: nobody waits for it', () => {
  assert.equal(beginPainting(() => { throw new Error('no workers'); }), false); assert.equal(painting(), false); assert.equal(painted('wall'), null);
  const W = { posted: null, ended: 0, postMessage(q) { this.posted = q; }, terminate() { this.ended++; } }; assert.equal(beginPainting(() => W, 1000), true); assert.deepEqual(W.posted, ORDER); assert.equal(painting(2000), true); assert.equal(painting(1000 + LATE), false); assert.equal(beginPainting(() => assert.fail('one is enough'), 2000), true);
  W.onerror({ preventDefault() {} }); assert.equal(W.ended, 1); assert.equal(painting(2000), false);
});
test('the painter knows every picture, needs nothing of the page, and its pictures are the ones the page would paint', async () => {
  assert.deepEqual(ORDER, Object.keys(JOBS)); for (const f of ['paints', 'painter', 'rng']) assert.ok(!/three|document|window/.test(readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8').replace(/^\s*\/\/.*$|\/\*\*.*\*\//gm, '').match(/from '[^']+'|document\.|window\./g)?.join() || ''), f);
  // (the real painter.js, on a real thread)
  const url = new URL('../src/painter.js', import.meta.url).href, T = new Worker(`const { parentPort } = require('node:worker_threads'); globalThis.self = { postMessage: (m, t) => parentPort.postMessage(m, t) }; import(${JSON.stringify(url)}).then(() => parentPort.on('message', (data) => self.onmessage({ data })));`, { eval: true });
  const W = { postMessage: (q) => T.postMessage(q), terminate: () => T.terminate() }; let all; const done = new Promise((ok) => { all = ok; }); let n = 0; T.on('message', (data) => { W.onmessage({ data }); if (++n === ORDER.length) all(); }); T.on('error', (e) => assert.fail(e));
  assert.equal(beginPainting(() => W), true); assert.equal(painting(), true); assert.equal(warmLeaves(3), false, 'not painted twice while it is at it'); await done; assert.equal(painting(), false);
  const same = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return false; return true; }, L = leafLevels(), B = leafLevels(paintTwigs(), TWIG_PX);
  assert.ok(same(wallTexture().image.data, wallTexels())); assert.ok(same(skinTexture().image.data, skinPixels())); const t = leafTexture(), b = twigTexture();
  assert.equal(t.mipmaps.length, L.length); assert.equal(t.image.width, LEAF_PX * 2); assert.ok(t.mipmaps.every((m, i) => same(m.data, L[i].data) && m.width === L[i].width && m.height === L[i].height)); assert.ok(b.mipmaps.every((m, i) => same(m.data, B[i].data)));
  for (const name of ORDER) assert.equal(painted(name), null, `${name} was handed out once`);
});
