// Reads single tiles out of one big PMTiles file on a web server (version 3 of the format), by asking for the few bytes they lie in.
// Pure but for fetch and the browser's own gunzip; tests/pmtiles.accuracy.test.js builds a small file and reads it back.
const HEAD = 127, FIRST = 16384;

/** The number of a tile in the file: they lie along a Hilbert curve, all of a zoom after all of the one before */
export function tileNumber(z, x, y) {
  let n = 0; for (let k = 0; k < z; k++) n += 4 ** k;
  for (let s = 2 ** (z - 1); s >= 1; s /= 2) { const rx = Math.floor(x / s) % 2, ry = Math.floor(y / s) % 2; n += s * s * ((3 * rx) ^ ry); if (!ry) { if (rx) { x = s - 1 - (x % s); y = s - 1 - (y % s); } [x, y] = [y, x]; } }
  return n;
}
/** What the first 127 bytes say: where the directories and the tiles lie, how they are packed (2: gzip, 1: not at all) and the zooms there are */
export function readHead(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), at = (o) => Number(v.getBigUint64(o, true));
  if (bytes.length < HEAD || String.fromCharCode(...bytes.subarray(0, 7)) !== 'PMTiles' || bytes[7] !== 3) throw new Error('not a PMTiles file');
  return { root: [at(8), at(16)], leaves: at(40), tiles: at(56), packed: bytes[97], tilePacked: bytes[98], min: bytes[100], max: bytes[101] };
}
/** A directory: [{ id, run, at, len }], ids rising. run 0: not a tile but a further directory */
export function readDirectory(b) {
  let p = 0; const num = () => { let v = 0, m = 1, c; do { c = b[p++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; }, n = num(), out = []; let id = 0;
  for (let i = 0; i < n; i++) out.push({ id: (id += num()), run: 0, at: 0, len: 0 });
  for (const e of out) e.run = num(); for (const e of out) e.len = num(); out.forEach((e, i) => { const o = num(); e.at = o === 0 && i ? out[i - 1].at + out[i - 1].len : o - 1; });
  return out;
}
/** The entry that holds tile `id`, or what directory to look in, or null */
export function findEntry(dir, id) {
  let a = 0, b = dir.length - 1; while (a <= b) { const m = (a + b) >> 1; if (dir[m].id <= id) a = m + 1; else b = m - 1; }
  const e = dir[b]; return e && (e.run === 0 || id < e.id + e.run) ? e : null;
}
export async function gunzip(bytes) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }

/** One file. get(url, from, length) → its bytes; what was read of the directories is kept for the next tile */
export class TileFile {
  constructor(url, get) { this.url = url; this.get = get; this.head = null; this.dirs = new Map(); }
  open() { return this.opening || (this.opening = this.begin().catch((e) => { this.opening = null; throw e; })); }          // (several tiles asked for at once read it once)
  async begin() {
    if (this.head) return this.head; const b = await this.get(this.url, 0, FIRST), h = readHead(b), [at, len] = h.root;
    this.dirs.set('root', readDirectory(await this.unpack(at + len <= b.length ? b.subarray(at, at + len) : await this.get(this.url, at, len), h.packed))); return (this.head = h);
  }
  unpack(b, how) { if (how === 2) return gunzip(b); if (how === 1) return b; throw new Error('packed in a way browsers can\'t read'); }
  /** The tile's bytes, unpacked, or null where the file has none */
  async tile(z, x, y) {
    const h = await this.open(), id = tileNumber(z, x, y); let dir = this.dirs.get('root'); if (z < h.min || z > h.max) return null;
    for (let deep = 0; deep < 4; deep++) {
      const e = findEntry(dir, id); if (!e) return null; if (e.run) return this.unpack(await this.get(this.url, h.tiles + e.at, e.len), h.tilePacked);
      const key = e.at; if (!this.dirs.has(key)) this.dirs.set(key, this.get(this.url, h.leaves + e.at, e.len).then((b) => this.unpack(b, h.packed)).then(readDirectory, (x) => { this.dirs.delete(key); throw x; })); dir = await this.dirs.get(key);
    }
    return null;
  }
}
