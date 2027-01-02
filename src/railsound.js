// What you hear of a railway: the train rolling by, the knock of its wheels over the joints, the bell of a crossing near you,
// and in North America the horn before each crossing: two long, one short, one long. Says what to play; sound.js plays it.
// Pure. tests/trainlines.accuracy.test.js.
import { KINDS, TRAIN, along, nearCar, noseAt, paceAt, waysOf } from './trains.js';
export const HEAR = { roll: 16, knock: 55, bell: 95, horn: 420, blow: 13, every: 0.44 };
/** [after s, for s] */
export const HORN = [[0, 2.1], [2.7, 2.1], [5.4, 0.7], [6.7, 2.9]];
// how far from the line, and where along it
const offLine = (l, x, z) => { let best = { d: Infinity, s: 0 }; for (let i = 1; i < l.pts.length; i++) { const a = l.pts[i - 1], b = l.pts[i], vx = b.x - a.x, vz = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1))), d = Math.hypot(a.x + vx * k - x, a.z + vz * k - z); if (d < best.d) best = { d, s: l.at[i - 1] + k * (l.at[i] - l.at[i - 1]) }; } return best; };
export class RailEar {
  constructor() { this.cars = new Map(); this.was = new Map(); this.rung = -1; this.gong = -1; }
  /** at: trainlines.js gateAt of each crossing. Returns { roll 0..1, knocks: [volume], bell: volume or 0, horn: volume or 0, where: what comes from where, { roll, knock, bell, horn, gong: { x, z, and how fast it goes, vx, vz } } } */
  step({ lines = [], crossings = [], at = [], t = 0, x = 0, z = 0, horns = false }) {
    const out = { roll: 0, knocks: [], bell: 0, horn: 0, gong: 0, where: {} }; let train = Infinity;
    lines.forEach((l, i) => {
      const T = l.T || TRAIN, tram = T === KINDS.tram, c = nearCar(l, t, x, z), d = c.d; if (d < train) { train = d; out.where.roll = c; } if (d < 400) out.roll = Math.max(out.roll, (T === KINDS.freight ? 1 : tram ? 0.1 + 0.4 * (Math.max(...waysOf(l).map((w) => paceAt(l, t, w))) / T.speed) : 0.8) / (1 + (d / HEAR.roll) ** 1.6));
      // the joint nearest to you: two knocks as each end of a car goes over it
      if (d > HEAR.knock) return; if (!l.ear || Math.hypot(l.ear.x - x, l.ear.z - z) > 6) { let b = Infinity, s = 0; l.pts.forEach((p, k) => { const e = Math.hypot(p.x - x, p.z - z); if (e < b) { b = e; s = l.at[k]; } }); l.ear = { x, z, s }; }
      // a tram rings for whoever is on its track ahead of it
      if (tram && Math.hypot(l.ear.x - x, l.ear.z - z) < 20) { const q = offLine(l, x, z); if (q.d < 1.9) for (const way of waysOf(l)) { const n = noseAt(l, t, way), to = n === null ? Infinity : (way ? l.len - q.s : q.s) - n; if (to > 0 && to < 42 && paceAt(l, t, way) > 1) { const k = Math.floor(t / 1.3); if (k !== this.gong) { this.gong = k; out.gong = 0.16 * (1 - to / 60); out.where.gong = c; } } } }
      for (const way of waysOf(l)) { const n = noseAt(l, t, way), id = `${i}:${way}`; if (n === null) { this.cars.delete(id); continue; } const into = n - (way ? l.len - l.ear.s : l.ear.s), c = Math.floor((into / (T.len + T.gap)) * 1 + 0.2), had = this.cars.get(id); this.cars.set(id, c); if (had !== undefined && c === had + 1 && c > 0 && c <= T.cars) { out.knocks.push((tram ? 0.1 : 0.24) / (1 + (d / 12) ** 1.4)); out.where.knock = along(l, l.ear.s); } }
    });
    crossings.forEach((c, i) => {
      const g = at[i], d = Math.hypot(c.x - x, c.z - z), had = this.was.get(i); this.was.set(i, g.in); if (g.flash && d < HEAR.bell) { const v = 0.085 * (1 - d / HEAR.bell) ** 1.5; if (v > out.bell) { out.bell = v; out.where.bell = c; } }
      if (horns && had > HEAR.blow && g.in <= HEAR.blow && g.in > HEAR.blow - 2 && d < HEAR.horn) { const v = 0.16 * (1 - d / HEAR.horn); if (v > out.horn) { out.horn = v; out.where.horn = train < 900 ? out.where.roll : c; } }      // (it is the train that blows it)
    });
    const beat = Math.floor(t / HEAR.every); if (beat === this.rung) out.bell = 0; else this.rung = beat; return out;
  }
}
