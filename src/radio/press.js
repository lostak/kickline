// Cuts what the mixer makes into pieces that can be laid end to end: each holds `over` samples of the next one besides, so
// that there is something to read on where two meet, whatever rate the phone plays at. Goes from one song into the next by
// the timetable. Pure. tests/radio.accuracy.test.js.
import { RATE } from './dsp.js';
import { songHead } from './compose.js';
export const PIECE = { long: 2, over: 64 };
export class Press {
  constructor(mixer, layers) { this.make = mixer; this.layers = layers; this.key = null; }
  tune({ id, n, into }) { this.id = id; this.n = n; this.mix = this.make(id, n).from(into); this.left = Math.round((songHead(id, n).long - into) * RATE); this.rest = null; }
  // k samples on, over the end of a song if need be
  run(k) { const out = this.layers.flatMap(() => [new Float32Array(k), new Float32Array(k)]); for (let at = 0; at < k;) { if (this.left <= 0) { const n = this.n + 1; this.tune({ id: this.id, n, into: 0 }); } const m = Math.min(k - at, this.left, RATE), q = this.mix.next(m); this.layers.forEach((l, j) => { out[j * 2].set(q[l][0], at); out[j * 2 + 1].set(q[l][1], at); }); at += m; this.left -= m; } return out; }
  /** { tune: { id, n, into } } starts it somewhere else; always the next piece: { piece, tag, sides: [beat L, R, body L, R, top L, R] } */
  ask({ tag, tune, piece }) { if (tune) this.tune(tune); else if (!this.mix) return null; const n = PIECE.long * RATE, o = PIECE.over, rest = this.rest, fresh = this.run(rest ? n : n + o), sides = fresh.map((f, j) => { if (!rest) return f; const a = new Float32Array(n + o); a.set(rest[j]); a.set(f, o); return a; }); this.rest = sides.map((s) => s.slice(n)); return { tag, piece, sides }; }
}
