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
  // (a loop for each filter: which one it is, and whether there is a row above or a pixel to the left, was asked again for every byte)
  for (let y = 0; y < H; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride, top = dst - stride;
    if (f === 0 || (f === 2 && !y)) { px.set(raw.subarray(src, src + stride), dst); continue; }
    if (f === 2) { for (let x = 0; x < stride; x++) px[dst + x] = raw[src + x] + px[top + x]; continue; }
    if (f === 1 || (f === 4 && !y)) { px.set(raw.subarray(src, src + ch), dst); for (let x = ch; x < stride; x++) px[dst + x] = raw[src + x] + px[dst + x - ch]; continue; }
    if (f === 3) { for (let x = 0; x < stride; x++) px[dst + x] = raw[src + x] + (((x >= ch ? px[dst + x - ch] : 0) + (y ? px[top + x] : 0)) >> 1); continue; }
    if (f !== 4) { px.set(raw.subarray(src, src + stride), dst); continue; }
    for (let x = 0; x < ch; x++) px[dst + x] = raw[src + x] + px[top + x];
    for (let x = ch; x < stride; x++) {
      const a = px[dst + x - ch], up = px[top + x], c = px[top + x - ch], da = up - c, db = a - c, pa = da < 0 ? -da : da, pb = db < 0 ? -db : db, dc = da + db, pc = dc < 0 ? -dc : dc;
      px[dst + x] = raw[src + x] + (pa <= pb && pa <= pc ? a : pb <= pc ? up : c);
    }
  }
  if (ctype === 6) return { width: W, height: H, rgba: px };
  const rgba = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const s = i * ch, d = i * 4;
    if (ctype === 2) { rgba[d] = px[s]; rgba[d + 1] = px[s + 1]; rgba[d + 2] = px[s + 2]; rgba[d + 3] = 255; }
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
  // (the least and the most of three by three: of three in each row first, then of three rows. The height itself may be among them, that
  // changes nothing: it is never more than tol from itself)
  const out = Float32Array.from(vals), nb = [], n = w * h, los = new Float32Array(n), his = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0, k = y * w; x < w; x++, k++) {
    const v = vals[k], a = x ? vals[k - 1] : v, b = x < w - 1 ? vals[k + 1] : v;
    let lo = v, hi = v; if (a < lo) lo = a; else if (a > hi) hi = a; if (b < lo) lo = b; else if (b > hi) hi = b; los[k] = lo; his[k] = hi;
  }
  let fixed = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, v = vals[k], a = y ? k - w : k, b = y < h - 1 ? k + w : k;
    let lo = los[k], hi = his[k]; if (los[a] < lo) lo = los[a]; if (los[b] < lo) lo = los[b]; if (his[a] > hi) hi = his[a]; if (his[b] > hi) hi = his[b];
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
