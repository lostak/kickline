// The light your wheels make, and which of a city's lamps are awake: the rules of the night the power went off (story Chapter
// Twelve, src/story/chapter12.js). The only thing that wakes a lamp is somebody rolling under it on dynamo wheels, which shine
// as brightly as you roll. Pure (tests/blackout.accuracy.test.js); blackout.js draws it.
export const ARM = 1.78;             // m from the pole to the lamp head, over the road (render.js lampGeometry)
// m/s that shines at full; s to get there, and to fade; how bright it must be to wake a lamp; m from under its head; m round a lamp that has its windows back; m between two frames that are still rolling and not being put somewhere else
export const DYNAMO = { full: 5.5, up: 0.7, down: 1.5, wakes: 0.6, reach: 8, out: 0.14, block: 46, hop: 14 };

/** The light your wheels make: 0 standing, 1 at a good push */
export class Dynamo {
  constructor() { this.k = 0; }
  tick(dt, speed) { const want = Math.max(0, Math.min(1, (speed - 0.8) / (DYNAMO.full - 0.8))); this.k += (want - this.k) * (1 - Math.exp(-dt / (want > this.k ? DYNAMO.up : DYNAMO.down))); return this.k; }
  get hot() { return this.k >= DYNAMO.wakes; }
  get out() { return this.k < DYNAMO.out; }
}
/** Where a lamp's light comes from: its head hangs out over the road */
export const headOf = (l) => ({ x: l.x + (l.ax || 0) * ARM, z: l.z + (l.az || 0) * ARM });

/** Which of a city's lamps are awake. lamps: as citystreets.js has them; the save keeps it as text */
export class Grid {
  constructor(lamps, text = '') { this.lamps = lamps; this.heads = lamps.map(headOf); this.on = []; this.has = new Uint8Array(lamps.length); this.read(text); }
  read(text) { [...String(text || '')].forEach((c, k) => { const v = parseInt(c, 16); for (let b = 0; b < 4; b++) if (v >> b & 1) this.wake(k * 4 + b); }); }
  toString() { let t = ''; for (let k = 0; k * 4 < this.has.length; k++) { let v = 0; for (let b = 0; b < 4; b++) if (this.has[k * 4 + b]) v |= 1 << b; t += v.toString(16); } return t.replace(/0+$/, ''); }
  wake(i) { if (!(i < this.has.length) || this.has[i]) return false; this.has[i] = 1; this.on.push(i); return true; }
  /** The sleeping ones you are under */
  under(p, r = DYNAMO.reach, from = p) {
    // (`from`: where the wheels were a frame ago. A phone that draws a frame a second rolls right by a lamp between two of them)
    const L = [], ux = p.x - from.x, uz = p.z - from.z, l2 = ux * ux + uz * uz, far = l2 > DYNAMO.hop ** 2 || !(l2 > 0);
    this.heads.forEach((h, i) => { if (this.has[i]) return; const t = far ? 1 : Math.max(0, Math.min(1, ((h.x - from.x) * ux + (h.z - from.z) * uz) / l2)), dx = h.x - from.x - ux * t, dz = h.z - from.z - uz * t; if (dx * dx + dz * dz < r * r) L.push(i); });
    return L;
  }
  /** The lamp at a place (a mission names them by where they stand) */
  at(x, z) { let best = -1, d = 9; this.lamps.forEach((l, i) => { const q = (l.x - x) ** 2 + (l.z - z) ** 2; if (q < d) { d = q; best = i; } }); return best; }
  /** All of them in the order you pass them along a way [[x, z], ...]; the ones off it come on last, nearest first */
  order(way) {
    const S = []; let run = 0; for (let i = 1; i < way.length; i++) { const [ax, az] = way[i - 1], [bx, bz] = way[i], l = Math.hypot(bx - ax, bz - az); S.push([ax, az, (bx - ax) / l, (bz - az) / l, l, run]); run += l; }
    return this.heads.map((h, i) => { let d = Infinity, s = 0; for (const [ax, az, ux, uz, l, r] of S) { const t = Math.max(0, Math.min(l, (h.x - ax) * ux + (h.z - az) * uz)), q = Math.hypot(h.x - ax - ux * t, h.z - az - uz * t); if (q < d - 1e-6) { d = q; s = r + t; } } return [i, d < 12 ? s : run + d]; }).sort((a, b) => a[1] - b[1]).map((q) => q[0]);
  }
  off() { this.on = []; this.has.fill(0); }
}
