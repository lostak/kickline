// Minimal GeoTIFF reader for single-band float32 rasters (uncompressed, LZW or Deflate; strips or tiles;
// predictor 1, 2 or 3). Enough for elevation services; returns null for anything else.

export async function readTiffFloat32(buf, expectW, expectH) {
  const dv = new DataView(buf);
  const le = dv.getUint16(0) === 0x4949;
  if (!le && dv.getUint16(0) !== 0x4d4d) return null;
  const u16 = (o) => dv.getUint16(o, le), u32 = (o) => dv.getUint32(o, le);
  if (u16(2) !== 42) return null;
  const ifd = u32(4), n = u16(ifd), tags = {};
  const SIZES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 11: 4, 12: 8, 16: 8 };
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12, tag = u16(e), type = u16(e + 2), count = u32(e + 4);
    const size = (SIZES[type] || 1) * count;
    const off = size <= 4 ? e + 8 : u32(e + 8);
    const vals = [];
    for (let k = 0; k < Math.min(count, 1e6); k++) vals.push(type === 3 ? u16(off + k * 2) : type === 4 ? u32(off + k * 4) : dv.getUint8(off + k));
    tags[tag] = vals;
  }
  const W = tags[256][0], H = tags[257][0];
  const bps = (tags[258] || [32])[0], fmt = (tags[339] || [1])[0], spp = (tags[277] || [1])[0];
  const comp = (tags[259] || [1])[0], pred = (tags[317] || [1])[0];
  if (bps !== 32 || fmt !== 3 || spp !== 1) return null;
  if (expectW && (W !== expectW || H !== expectH)) { /* accept whatever size came back */ }
  const tiled = !!tags[322];
  const bw = tiled ? tags[322][0] : W, bh = tiled ? tags[323][0] : (tags[278] || [H])[0];
  const offs = tiled ? tags[324] : tags[273], counts = tiled ? tags[325] : tags[279];
  const out = new Float32Array(W * H);
  const across = Math.ceil(W / bw);
  for (let b = 0; b < offs.length; b++) {
    let bytes = new Uint8Array(buf, offs[b], counts[b]);
    if (comp === 5) bytes = lzw(bytes);
    else if (comp === 8 || comp === 32946) bytes = await inflate(bytes);
    else if (comp !== 1) return null;
    const rowsHere = tiled ? bh : Math.min(bh, H - b * bh);
    const block = unpredict(bytes, bw, rowsHere, pred, le);
    const bx = tiled ? (b % across) * bw : 0, by = tiled ? Math.floor(b / across) * bh : b * bh;
    for (let y = 0; y < rowsHere; y++) {
      const gy = by + y; if (gy >= H) break;
      for (let x = 0; x < bw; x++) { const gx = bx + x; if (gx < W) out[gy * W + gx] = block[y * bw + x]; }
    }
  }
  return out;
}

const HOST_LE = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;

function unpredict(bytes, w, h, pred, le) {
  const need = w * h * 4;
  const b = new Uint8Array(need); b.set(bytes.subarray(0, need));
  if (pred === 3) {
    // floating-point predictor: byte-wise horizontal differencing over byte planes. The planes are
    // most-significant first whatever the file's byte order, so the bytes go out in this machine's order.
    const out = new Uint8Array(need);
    for (let y = 0; y < h; y++) {
      const row = b.subarray(y * w * 4, (y + 1) * w * 4);
      for (let i = 1; i < row.length; i++) row[i] = (row[i] + row[i - 1]) & 255;
      for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) {
        // planes are stored most-significant first
        out[(y * w + x) * 4 + (HOST_LE ? 3 - k : k)] = row[k * w + x];
      }
    }
    return new Float32Array(out.buffer);
  }
  const dv = new DataView(b.buffer);
  const f = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) f[i] = dv.getFloat32(i * 4, le);
  if (pred === 2) for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) f[y * w + x] += f[y * w + x - 1];
  return f;
}

async function inflate(bytes) {
  const ds = new DecompressionStream('deflate');
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// TIFF-flavoured LZW (MSB-first codes, early change).
export function lzw(input) {
  const out = [];
  let dict = [], bitPos = 0, codeLen = 9, prev = null;
  const reset = () => { dict = []; for (let i = 0; i < 256; i++) dict.push([i]); dict.push(null, null); codeLen = 9; };
  const read = () => {
    let v = 0;
    for (let i = 0; i < codeLen; i++) {
      const byte = input[(bitPos >> 3)];
      if (byte === undefined) return 257;
      v = (v << 1) | ((byte >> (7 - (bitPos & 7))) & 1); bitPos++;
    }
    return v;
  };
  reset();
  for (;;) {
    const code = read();
    if (code === 257) break;
    if (code === 256) { reset(); prev = null; continue; }
    let entry;
    if (code < dict.length && dict[code]) entry = dict[code];
    else if (prev) entry = prev.concat(prev[0]);
    else break;
    for (const v of entry) out.push(v);
    if (prev) dict.push(prev.concat(entry[0]));
    prev = entry;
    if (dict.length + 1 >= (1 << codeLen) && codeLen < 12) codeLen++;
  }
  return new Uint8Array(out);
}
