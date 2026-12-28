// Loose triangles for the streets' small pieces (sidewalks, curbs, ledges, stairs), written straight into packed arrays: a town has
// tens of thousands of corners, and lists of numbers that are turned into arrays afterwards took twice as long.
const NUL = [0, 0, 0];
export class Soup {
  constructor(room = 3072) { this.n = 0; this.make(room); }
  make(room) {
    const old = this.pos && this; const next = { pos: new Float32Array(room * 3), nor: new Float32Array(room * 3), col: new Float32Array(room * 3), walk: new Float32Array(room * 3), conc: new Float32Array(room) };
    if (old) for (const k in next) next[k].set(this[k]); Object.assign(this, next); this.room = room;
  }
  /** A triangle a, b, c ([x, y, z] each) of one color, facing the side it goes round counterclockwise from. conc: how much of it is poured concrete.
   *  u, v, w: where each corner lies along its street ([across, along, kind]; none: it has no joints) */
  tri(a, b, c, col, conc = 0, u = NUL, v = NUL, w = NUL) {
    if (this.n + 3 > this.room) this.make(this.room * 2);
    const px = c[0] - b[0], py = c[1] - b[1], pz = c[2] - b[2], qx = a[0] - b[0], qy = a[1] - b[1], qz = a[2] - b[2]; let nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    const { pos, nor, col: C, walk } = this; let o = this.n * 3; this.conc[this.n] = this.conc[this.n + 1] = this.conc[this.n + 2] = conc; this.n += 3;
    pos[o] = a[0]; pos[o + 1] = a[1]; pos[o + 2] = a[2]; walk[o] = u[0]; walk[o + 1] = u[1]; walk[o + 2] = u[2]; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; C[o] = col[0]; C[o + 1] = col[1]; C[o + 2] = col[2]; o += 3;
    pos[o] = b[0]; pos[o + 1] = b[1]; pos[o + 2] = b[2]; walk[o] = v[0]; walk[o + 1] = v[1]; walk[o + 2] = v[2]; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; C[o] = col[0]; C[o + 1] = col[1]; C[o + 2] = col[2]; o += 3;
    pos[o] = c[0]; pos[o + 1] = c[1]; pos[o + 2] = c[2]; walk[o] = w[0]; walk[o + 1] = w[1]; walk[o + 2] = w[2]; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; C[o] = col[0]; C[o + 1] = col[1]; C[o + 2] = col[2];
  }
  /** -> the arrays, no longer than they need to be */
  done() { const n = this.n; return { position: [this.pos.slice(0, n * 3), 3], normal: [this.nor.slice(0, n * 3), 3], color: [this.col.slice(0, n * 3), 3], conc: [this.conc.slice(0, n), 1], walk: [this.walk.slice(0, n * 3), 3] }; }
}
