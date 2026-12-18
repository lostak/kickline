// Decode a PNG's pixels straight from its bytes (no canvas). Some browsers (Brave, privacy modes) add
// noise to canvas reads, and one flipped bit in an elevation tile is a 256 m spike. Pure module.

async function inflate(bytes) {
  const ds = new DecompressionStream('deflate');
  const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}

// -> { width, height, rgba: Uint8Array } for 8-bit greyscale, RGB, RGBA, grey+alpha and palette PNGs
export async function decodePNG(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (dv.getUint32(0) !== 0x89504e47) throw new Error('png: bad signature');
  let pos = 8, W = 0, H = 0, depth = 0, ctype = 0, inter = 0, pal = null, trns = null;
  const idat = [];
  while (pos < b.length) {
    const len = dv.getUint32(pos), type = String.fromCharCode(...b.subarray(pos + 4, pos + 8)), d = b.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { W = dv.getUint32(pos + 8); H = dv.getUint32(pos + 12); depth = d[8]; ctype = d[9]; inter = d[12]; }
    else if (type === 'PLTE') pal = d;
    else if (type === 'tRNS') trns = d;
    else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  if (depth !== 8 || inter) throw new Error('png: unsupported format');
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ctype];
  if (!ch) throw new Error('png: colour type ' + ctype);
  const total = idat.reduce((n, a) => n + a.length, 0), z = new Uint8Array(total);
  let o = 0; for (const a of idat) { z.set(a, o); o += a.length; }
  const raw = await inflate(z);
  const stride = W * ch, px = new Uint8Array(H * stride);
  for (let y = 0; y < H; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[dst + x - ch] : 0, up = y ? px[dst - stride + x] : 0, c = x >= ch && y ? px[dst - stride + x - ch] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      px[dst + x] = v & 255;
    }
  }
  const rgba = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const s = i * ch, d = i * 4;
    if (ctype === 2 || ctype === 6) { rgba[d] = px[s]; rgba[d + 1] = px[s + 1]; rgba[d + 2] = px[s + 2]; rgba[d + 3] = ctype === 6 ? px[s + 3] : 255; }
    else if (ctype === 3) { const k = px[s] * 3; rgba[d] = pal[k]; rgba[d + 1] = pal[k + 1]; rgba[d + 2] = pal[k + 2]; rgba[d + 3] = trns && px[s] < trns.length ? trns[px[s]] : 255; }
    else { rgba[d] = rgba[d + 1] = rgba[d + 2] = px[s]; rgba[d + 3] = ctype === 4 ? px[s + 1] : 255; }
  }
  return { width: W, height: H, rgba };
}

// Replace any height more than `tol` metres off the median of its 8 neighbours (bit-flip spikes) with that median.
// Fast path (load time, Dec 18 2026: this sorted 8 numbers for each of ~600k heights, 170 ms on a
// phone-speed CPU): the median lies between the neighbours' min and max, so a height with
// max - tol <= v <= min + tol is within tol of it whatever it is: no sort needed. Same output.
export function despike(vals, w, h, tol = 60) {
  const out = Float32Array.from(vals), nb = [];
  let fixed = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = vals[y * w + x];
    let lo = Infinity, hi = -Infinity;
    for (let dy = -1; dy <= 1; dy++) {
      const yy = y + dy; if (yy < 0 || yy >= h) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx; if ((!dx && !dy) || xx < 0 || xx >= w) continue;
        const n = vals[yy * w + xx]; if (n < lo) lo = n; if (n > hi) hi = n;
      }
    }
    if (v >= hi - tol && v <= lo + tol) continue;
    nb.length = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h) nb.push(vals[yy * w + xx]);
    }
    nb.sort((a, b) => a - b);
    const m = nb[nb.length >> 1];
    if (Math.abs(vals[y * w + x] - m) > tol) { out[y * w + x] = m; fixed++; }
  }
  vals.set(out);
  return fixed;
}
