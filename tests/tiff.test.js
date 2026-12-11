import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readTiffFloat32 } from '../src/tiff.js';

for (const f of ['raw', 'lzw', 'deflate']) {
  test(`reads a ${f} float32 tiff`, async () => {
    const b = readFileSync(new URL(`./fixtures/${f}.tif`, import.meta.url));
    const v = await readTiffFloat32(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), 37, 23);
    assert.ok(v, 'decoded');
    assert.equal(v.length, 37 * 23);
    assert.equal(v[0], 1500.5);
    assert.equal(v[5 * 37 + 7], -3.75);
    assert.equal(v[22 * 37 + 36], 1500.5 + (37 * 23 - 1) * 0.25);
  });
}
