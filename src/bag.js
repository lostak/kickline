// A long list of numbers for a big mesh, written straight into the kind of memory the graphics card takes. A plain array of a few million numbers
// is copied again each time it grows and once more at the end, and what is left lying about has to be cleaned up: a busy park took a fifth of its
// building time for that. It answers to push, length and slice as an array does, so whoever draws into one need not know which it was given.
export class Bag {
  constructor(Kind = Float32Array, room = 4096) { this.a = new Kind(room); this.n = 0; }
  get length() { return this.n; }
  set length(n) { if (n > this.n) throw new RangeError('a bag only grows by pushing'); this.n = n; }
  push() {
    const k = arguments.length, n = this.n; if (n + k > this.a.length) this.grow(n + k);
    const a = this.a; for (let i = 0; i < k; i++) a[n + i] = arguments[i]; return (this.n = n + k);
  }
  grow(least) { const was = this.a, a = this.a = new was.constructor(Math.max(least, was.length * 2)); a.set(was); }
  slice(from, to) { return this.a.subarray(0, this.n).slice(from, to); }
}
/** makes room for k more numbers and tells where they go: write them there with cells(). (pushing them costs several times as much) */
export const more = (q, k) => { const n = q.length; if (q instanceof Bag) { if (n + k > q.a.length) q.grow(n + k); q.n = n + k; } return n; };
/** the numbers in a list of either kind, to read or to write over (not to be kept: the next push may move them) */
export const cells = (q) => (q instanceof Bag ? q.a : q);
/** a typed array of its own with what is in a list of either kind */
export const packed = (q, Kind) => new Kind(q instanceof Bag ? q.a.subarray(0, q.n) : q);
/** the corners of triangles, in half the memory where there are few enough of them (as three.js does for a plain array) */
export const corners = (q, verts) => packed(q, verts > 65535 ? Uint32Array : Uint16Array);
/** what walls, trim and roofs are gathered in when a whole park is built (facade.js newWalls, trim.js newTrim, render.js newRoofs are the same in plain arrays) */
// quads, room for so many faces to begin with
export const bigWalls = (quads = 2048) => { const v = quads * 4, b = (Kind, k) => new Bag(Kind, k); return { pos: b(Float32Array, v * 3), uv: b(Float32Array, v * 2), nor: b(Int8Array, v * 4), a: b(Uint8Array, v * 4), b: b(Uint8Array, v * 4), c: b(Uint8Array, v * 4), idx: b(Uint32Array, quads * 6) }; };
export const bigTrim = (quads = 1024) => ({ pos: new Bag(Float32Array, quads * 12), nor: new Bag(Float32Array, quads * 12), col: new Bag(Float32Array, quads * 12), idx: new Bag(Uint32Array, quads * 6) });
export const bigRoofs = () => ({ pos: new Bag(), uv: new Bag(), col: new Bag(), lay: new Bag() });
