import { test } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { decodePNG, despike } from '../src/png.js';

function crc32(buf) { let c, crc = ~0; for (const b of buf) { c = (crc ^ b) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return ~crc >>> 0; }
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(type, 4, 'ascii'); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length); return out;
}
function png(w, h, ctype, ch, rows, filters) {
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = ctype;
  const raw = Buffer.concat(rows.map((r, y) => {
    const f = filters[y % filters.length], line = Buffer.from(r), enc = Buffer.alloc(line.length);
    const prev = y ? Buffer.from(rows[y - 1]) : Buffer.alloc(line.length);
    for (let x = 0; x < line.length; x++) {
      const a = x >= ch ? line[x - ch] : 0, b = prev[x], c = x >= ch ? prev[x - ch] : 0;
      let p = 0; if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      enc[x] = (line[x] - p) & 255;
    }
    return Buffer.concat([Buffer.from([f]), enc]);
  }));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('png: decodes RGB with every filter type, exact bytes', async () => {
  const w = 7, h = 10, rows = [];
  for (let y = 0; y < h; y++) { const r = []; for (let x = 0; x < w; x++) r.push((x * 37 + y * 11) & 255, (x * y * 5) & 255, (200 - x * 9 + y) & 255); rows.push(r); }
  const { width, height, rgba } = await decodePNG(png(w, h, 2, 3, rows, [0, 1, 2, 3, 4]));
  assert.equal(width, w); assert.equal(height, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4;
    assert.deepEqual([...rgba.subarray(k, k + 4)], [...rows[y].slice(x * 3, x * 3 + 3), 255]);
  }
});

test('png: RGBA too', async () => {
  const rows = [[1, 2, 3, 4, 5, 6, 7, 8], [9, 10, 11, 12, 13, 14, 15, 16]];
  const { rgba } = await decodePNG(png(2, 2, 6, 4, rows, [4, 3]));
  assert.deepEqual([...rgba], rows.flat());
});

test('despike: a 256 m bit-flip spike is removed, real slopes stay', () => {
  const w = 6, h = 6, v = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) v[y * w + x] = 1600 + x * 8;   // a steady hill
  v[2 * w + 3] += 256;
  const n = despike(v, w, h);
  assert.equal(n, 1);
  assert.ok(Math.abs(v[2 * w + 3] - (1600 + 24)) <= 8);
  assert.equal(v[0], 1600); assert.equal(v[w - 1], 1640);
});
