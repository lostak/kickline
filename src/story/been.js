// Where you've been in a town: story mode's map only takes you to those places. A grid of 10 m squares, a bit
// each, kept in the save (`half`: how far the town goes from its middle). Pure (tests/teleport.accuracy.test.js).
export const CELL = 10, HALF = 250;
const SEE = 12;                      // m round you that count as been to

export class Been {
  constructor(text = '', half = HALF) {
    this.half = half; const N = this.n = (half * 2) / CELL;
    this.b = new Uint8Array(Math.ceil((N * N) / 8));
    try { const s = atob(typeof text === 'string' ? text : ''); if (s.length === this.b.length) for (let i = 0; i < s.length; i++) this.b[i] = s.charCodeAt(i); } catch { /* a damaged save: start over */ }
  }
  get empty() { return !this.b.some(Boolean); }
  at(v) { return Math.floor((v + this.half) / CELL); }
  cell(i, j) { const N = this.n; return i >= 0 && j >= 0 && i < N && j < N && !!(this.b[(j * N + i) >> 3] & (1 << ((j * N + i) & 7))); }
  has(x, z) { return this.cell(this.at(x), this.at(z)); }
  // you are at (x, z): the squares round you. True when one of them is new
  mark(x, z) {
    const N = this.n, H = this.half; let fresh = false;
    for (let j = this.at(z - SEE); j <= this.at(z + SEE); j++) for (let i = this.at(x - SEE); i <= this.at(x + SEE); i++) {
      if (i < 0 || j < 0 || i >= N || j >= N || Math.hypot((i + 0.5) * CELL - H - x, (j + 0.5) * CELL - H - z) > SEE || this.cell(i, j)) continue;
      this.b[(j * N + i) >> 3] |= 1 << ((j * N + i) & 7); fresh = true;
    }
    return fresh;
  }
  line(a, b) { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let i = 0; i <= n; i++) this.mark(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); }
  toString() { let s = ''; for (const v of this.b) s += String.fromCharCode(v); return btoa(s); }
}

// A save from before the map remembered: what it does prove. The spots found, the stickers, where you stood, and
// every place a finished mission takes you through.
export function beenFrom(d, book, spots) {
  const b = new Been();
  for (const s of spots) if (d.seen.includes(s.id)) for (let x = s.bounds[0]; x <= s.bounds[1]; x += 5) for (let z = s.bounds[2]; z <= s.bounds[3]; z += 5) b.mark(x, z);
  for (const i of d.stickers) b.mark(...book.stickers[i]);
  if (d.pos) b.mark(d.pos.x, d.pos.z);
  for (const m of [...book.missions, ...book.jobs]) if (d.done[m.id] && !m.town) for (const st of m.stages) {
    const way = [...(st.start ? [[st.start.x, st.start.z]] : []), ...(st.pts || [])]; way.forEach((p, i) => (i ? b.line(way[i - 1], p) : b.mark(p[0], p[1])));
    for (const p of [...(st.items || []), ...(st.to ? [st.to] : [])]) b.mark(p[0], p[1]);
  }
  return b;
}
// A map jump mid-mission is fine unless it would win it for you: races, gates and anything on the clock.
export const canJump = (run) => !run || !(run.st.time || run.st.start || run.st.type === 'gates' || run.st.type === 'race');
