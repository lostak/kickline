// tiff.js beyond the three original fixtures: both byte orders, the floating-point predictor (3) with Deflate
// and LZW, tiles that overhang the image, multi-strip files, and the formats it must refuse. Fixtures are a
// 13 x 9 float32 ramp written by tifffile (tests/fixtures/tiff/make.py), checked bit-exact.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readTiffFloat32, lzw } from '../src/tiff.js';

const W = 13, H = 9;
const want = (x, y) => Math.fround(1500 + 0.25 * x - 0.5 * y + 0.001 * x * y);
const load = (f) => { const b = readFileSync(new URL(`./fixtures/tiff/${f}.tif`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

for (const f of ['p3-le-deflate', 'p3-le-lzw', 'p3-le-tiled', 'p1-be-lzw', 'p1-be-strips', 'p3-be-deflate']) {
  test(`tiff ${f}: every cell bit-exact`, async () => {
    const v = await readTiffFloat32(load(f), W, H);
    assert.ok(v, 'decoded');
    assert.equal(v.length, W * H);
    const bad = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (v[y * W + x] !== want(x, y)) bad.push(`${x},${y}: ${v[y * W + x]} != ${want(x, y)}`);
    assert.deepEqual(bad.slice(0, 3), []);
    assert.equal(v[0], 1500);
    assert.equal(v[W * H - 1], Math.fround(1500 + 3 - 4 + 0.096));
  });
}

test('tiff: refuses what it cannot read (int16 samples, zstd, not a TIFF, BigTIFF)', async () => {
  assert.equal(await readTiffFloat32(load('i16'), W, H), null);
  assert.equal(await readTiffFloat32(load('f32-zstd'), W, H), null);
  assert.equal(await readTiffFloat32(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]).buffer), null);
  const big = new Uint8Array(load('p3-le-deflate')); big[2] = 43;      // BigTIFF magic
  assert.equal(await readTiffFloat32(big.buffer), null);
});

// Pack 9-bit codes MSB-first, as TIFF LZW writes them.
function pack9(codes) {
  const bits = codes.map((c) => c.toString(2).padStart(9, '0')).join('');
  const out = new Uint8Array(Math.ceil(bits.length / 8));
  for (let i = 0; i < bits.length; i++) if (bits[i] === '1') out[i >> 3] |= 0x80 >> (i & 7);
  return out;
}

test('lzw: literal codes, a code defined by the previous step (KwKwK), clear and end-of-information', () => {
  // CLEAR, 'A', 258 (not in the table yet: previous + its own first byte = "AA"), EOI
  assert.deepEqual([...lzw(pack9([256, 65, 258, 257]))], [65, 65, 65]);
  // 'A', 'B' defines 258 = "AB", which is then used
  assert.deepEqual([...lzw(pack9([256, 65, 66, 258, 257]))], [65, 66, 65, 66]);
  // a clear in the middle resets the table: 258 after it is KwKwK again, from the new previous code
  assert.deepEqual([...lzw(pack9([256, 67, 256, 68, 258, 257]))], [67, 68, 68, 68]);
  // running out of input ends the stream like EOI
  assert.deepEqual([...lzw(pack9([256, 70, 71]))], [70, 71]);
  // an undefined code with no previous code stops instead of inventing data
  assert.deepEqual([...lzw(pack9([256, 300, 65, 257]))], []);
});
