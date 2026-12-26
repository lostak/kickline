// The ways in from the street in a made town (newtown.js): a walk to every plaza, tower and green, a drive to every shop's parking lot, each straight
// out through a gap between the houses, and the cars that stand in the lot. Chosen once the houses are up, so no house has moved for it. No DOM, no
// three (tests/townways.accuracy.test.js).
import { SIDEWALK_W } from './streets.js';

export const WAY = { walk: 1.2, drive: 2.6, lane: 1.9, aside: 0.7, tight: 0.35, far: 34, park: 14 };      // m: half the width of a walk, a drive and a narrow drive; kept free either side, and beside a narrow drive; the longest; the furthest from a square's middle that one starts to the side
export const LOT = { half: 19, bay: 2.7, long: 5, rows: [{ z: 12.5, face: 1 }, { z: 0.4, face: -1 }], aisle: 6.4, full: 0.55 };      // the parking lot: rows of bays from its middle, the way their cars look, and the lane between them
export const HOME = { hw: 1.3, share: 0.85, deep: 6.5, aside: 0.2, corner: 13, car: 0.34, nose: 3.4 };      // a house's own drive: half its width; how many houses have one; m it goes back beside the house; m kept free; m from where streets meet; how many have a car on them, and how far back from the front wall's line
const FIRST = ['cars', 'plaza', 'tower', 'green'], DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]], dice = (a, b, c) => { let h = Math.imul(a + 419, 374761393) ^ Math.imul(b + 263, 668265263) ^ Math.imul(c + 71, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

/** squares: [{ x, z, kind, big }]; houses: [[x0, x1, z0, z1]]; toRoad, toDitch: m to the nearest one's edge; shut(x, z, m): is it closed ground?; corners: [{ x, z }], where streets meet or bend (no drive comes out there).
 *  Returns { walks: [{ hw, pts, square }], drives: [{ hw, pts, square, dir, v }], gone };
 *  gone: the houses (their numbers) that a lot has no way out past: where every gap is too narrow, one gives way, if may(number) says it can; pts from the square out to the sidewalk (a drive: to the curb) */
export function townWays({ squares, houses: all, toRoad, toDitch, shut = () => false, corners = [] }, may = () => false) {
  const walks = [], drives = [], gone = []; let houses = all, near = all;
  // straight out from (x, z) the way of dir: how far to the street, or 0
  const out = (x, z, [dx, dz], hw, aside = WAY.aside) => {
    const m = hw + aside; let ask = 0;      // (ask: no street before that)
    for (let d = 0; d <= WAY.far; d += 0.5) {
      const px = x + dx * d, pz = z + dz * d; if (d >= ask) { const r = toRoad(px, pz); if (r <= SIDEWALK_W + 0.3) return toRoad(px + dx * 2, pz + dz * 2) < r - 1.8 ? d : 0; ask = d + r - SIDEWALK_W - 0.3; }      // (onto it, not along it)
      if (near.some((h) => px > h[0] - m && px < h[1] + m && pz > h[2] - m && pz < h[3] + m) || shut(px, pz, m) || toDitch(px, pz) < m + 1.4 || walks.some((w) => nearWay(w, px, pz, w.hw + m + 1))) return 0;
    } return 0;
  };
  // every side of a square that has a way out, the shortest first
  const find = (q) => {
    const drive = q.kind === 'cars', half = drive ? LOT.half : q.kind === 'plaza' ? 20 : q.kind === 'tower' ? 16 : 19, ways = []; near = houses.filter((h) => h[0] < q.x + 60 && h[1] > q.x - 60 && h[2] < q.z + 60 && h[3] > q.z - 60);
    DIRS.forEach((dir, k) => {
      const [dx, dz] = dir, sx = dz ? 1 : 0, reach = q.kind === 'tower' && dx ? 18 : half;
      // a green: from the ends of its paths, or a little along its edge from there; a lot: into its lane from the sides, past the shop from the other two; else anywhere along the side, the middle first
      const at = q.kind === 'green' ? [...Array(13).keys()].flatMap((i) => [i - 19, 19 - i]).filter((e) => { const v = 19 * Math.sign(e), x = sx ? v : dx * 19, z = sx ? dz * 19 : v; return !q.big || q.big.what !== 'hoop' || x * z > 0; }) : drive ? (dx ? [6.4, 6, 7, 5.5, 7.5, 5, 8, 17] : dz > 0 ? [...Array(29).keys()].map((i) => i - 14) : [...Array(19).keys()].map((i) => 5 + i / 2)) : [0, 2, -2, 4, -4, 6, -6, 8, -8, 10, -10, 12, -12, 14, -14];
      let best = null; for (const [hw, aside] of drive ? [[WAY.drive, WAY.aside], [WAY.lane, WAY.tight]] : [[WAY.walk, WAY.aside]]) if (!best) for (const v of at) { if (drive && dx && hw > 2 && Math.abs(v - LOT.aisle) > 0.7) continue; const x = q.x + dx * reach + sx * v, z = q.z + dz * reach + (sx ? 0 : v), d = out(x, z, dir, hw, aside), shy = drive && d && corners.some((c) => Math.hypot(c.x - x - dx * (d + 6), c.z - z - dz * (d + 6)) < 11), more = q.kind === 'green' ? 19 - Math.abs(v) : Math.abs(v) * 0.2; if (d && !shy && (!best || d + more < best.d)) best = { x, z, dx, dz, k, v, hw, d: d + more, len: d, from: q.kind === 'green' && Math.abs(v) < 18.9 ? { x: sx ? q.x + 19 * Math.sign(v) : x, z: sx ? z : q.z + 19 * Math.sign(v) } : null }; }
      if (best) ways.push(best);
    });
    return ways.sort((a, b) => a.d - b.d);
  };
  for (const q of [...squares].sort((a, b) => FIRST.indexOf(a.kind) - FIRST.indexOf(b.kind))) {
    const drive = q.kind === 'cars'; let ways = find(q);
    if (drive && !ways.length) {
      let best = null; const left = (i) => all.filter((_, k) => k !== i && !gone.includes(k));
      all.forEach((h, i) => { if (gone.includes(i) || !may(i) || Math.max(Math.abs((h[0] + h[1]) / 2 - q.x), Math.abs((h[2] + h[3]) / 2 - q.z)) > 44) return; houses = left(i); const w = find(q); if (w.length && (!best || w[0].d < best.ways[0].d)) best = { i, ways: w }; });
      if (best) { gone.push(best.i); ways = best.ways; } houses = left(-1);
    }
    // the shortest, and a second one out of another side
    for (const w of ways.slice(0, drive ? 1 : 2)) { const end = w.len + (drive ? SIDEWALK_W + 0.3 : 0.4), one = { hw: w.hw, pts: [...(w.from ? [w.from, { x: w.x, z: w.z }] : [{ x: w.x - w.dx * 0.6, z: w.z - w.dz * 0.6 }]), { x: w.x + w.dx * end, z: w.z + w.dz * end }] }; if (drive) drives.push({ ...one, square: q, dir: w.k, v: w.v }); else walks.push({ ...one, square: q }); }
  }
  return { walks, drives, gone };
}
const between = (a, b, x, z) => { const ex = b.x - a.x, ez = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(x - a.x - ex * t, z - a.z - ez * t); };
/** The drives of the houses, in the gap beside each, from the curb to halfway along the house. gaps: [{ down (does the street run along z?), line, side, w, at, gap, front }], the free ground beside a house: from `at`
 *  along the street, `gap` wide, its street in the middle of `line` and w to the curb, the house's front `front` behind the sidewalk. Returns [{ hw, pts, dir, car }], car: { x, z, dx, dz, roll } or null */
export function homeDrives({ gaps, houses, toRoad, toDitch, corners = [], ways = [], n = 0 }) {
  const out = []; gaps.forEach((g, i) => {
    const roll = dice(i, n, 5); if (roll % 100 >= HOME.share * 100 || g.gap < 2 * (HOME.hw + HOME.aside)) return;
    const c = g.at + g.gap / 2, P = (d) => (g.down ? { x: g.line + g.side * d, z: c } : { x: c, z: g.line + g.side * d }), end = g.w + SIDEWALK_W + g.front + HOME.deep, a = P(end), b = P(g.w), m = HOME.hw + HOME.aside, box = [Math.min(a.x, b.x) - (g.down ? 0 : m), Math.max(a.x, b.x) + (g.down ? 0 : m), Math.min(a.z, b.z) - (g.down ? m : 0), Math.max(a.z, b.z) + (g.down ? m : 0)];
    if (houses.some((h) => h[0] < box[1] && h[1] > box[0] && h[2] < box[3] && h[3] > box[2]) || corners.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < HOME.corner) || Math.abs(toRoad(b.x, b.z)) > 0.05) return;      // (the last: its street goes on past here, and no other one runs there)
    const w = { hw: HOME.hw, pts: [a, b] }; for (let d = g.w; d <= end; d += 1) { const p = P(d); if (toDitch(p.x, p.z) < m + 1 || ways.some((o) => nearWay(o, p.x, p.z, o.hw + m + 0.3))) return; }
    const k = (roll >>> 8) % 1000 / 1000, p = P(g.w + SIDEWALK_W + g.front + HOME.nose), f = (roll >>> 20) % 5 ? g.side : -g.side; out.push({ ...w, car: k < HOME.car ? { ...p, dx: g.down ? f : 0, dz: g.down ? 0 : f, roll } : null });
  });
  return out;
}

export const GARAGE = { share: 0.55, w: 3.7, least: 3.3, d: 5.8, aside: 0.3, h: 2.8, gable: 3.7 };      // at the end of so many drives: how wide at most and at least, how deep, m kept free round it, how high, and with a pitched roof
/** The garages at the ends of the drives: [{ box: [x0, x1, z0, z1], pitched, house }], house: the number in `houses` of the one it goes with. free(x0, x1, z0, z1): may something be built there */
export function garages({ homes, houses, free, n = 0 }) {
  const out = []; homes.forEach((w, i) => {
    const roll = dice(i, n, 9); if (roll % 100 >= GARAGE.share * 100) return; const [a, b] = w.pts, l = Math.hypot(a.x - b.x, a.z - b.z), dx = (a.x - b.x) / l, dz = (a.z - b.z) / l, down = Math.abs(dx) > 0.5;
    for (const wide of [GARAGE.w, GARAGE.least]) {
      const e = GARAGE.d, box = down ? [Math.min(a.x, a.x + dx * e), Math.max(a.x, a.x + dx * e), a.z - wide / 2, a.z + wide / 2] : [a.x - wide / 2, a.x + wide / 2, Math.min(a.z, a.z + dz * e), Math.max(a.z, a.z + dz * e)], m = GARAGE.aside, hit = (q) => q[0] < box[1] + m && q[1] > box[0] - m && q[2] < box[3] + m && q[3] > box[2] - m;
      if (houses.some(hit) || out.some((g) => hit(g.box)) || homes.some((o) => o !== w && nearWay(o, (box[0] + box[1]) / 2, (box[2] + box[3]) / 2, o.hw + e / 2 + 0.4)) || !free(...box)) continue;
      // the house it stands beside: the nearest wall
      let house = -1, near = 4; houses.forEach((q, k) => { const d = Math.hypot(Math.max(q[0] - a.x, 0, a.x - q[1]), Math.max(q[2] - a.z, 0, a.z - q[3])); if (d < near) { near = d; house = k; } }); if (house < 0) return;
      out.push({ box, house, face: { x: b.x, z: b.z }, pitched: (roll >>> 8) % 10 < 5, w: wide }); break;
    }
  });
  return out;
}

/** m from (x, z) to the middle of a way */
export const toWay = (w, x, z) => { let d = Infinity; for (let i = 1; i < w.pts.length; i++) d = Math.min(d, between(w.pts[i - 1], w.pts[i], x, z)); return d; };

/** Is (x, z) nearer than m to the middle of a way? The same answer as toWay(w, x, z) < m, most of them settled by a box round each piece */
export const nearWay = (w, x, z, m) => {
  const P = w.pts; for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i]; if (a.x < b.x ? x < a.x - m || x > b.x + m : x < b.x - m || x > a.x + m) continue; if (a.z < b.z ? z < a.z - m || z > b.z + m : z < b.z - m || z > a.z + m) continue;
    const ex = b.x - a.x, ez = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1))), u = x - a.x - ex * t, v = z - a.z - ez * t; if (u * u + v * v < m * m) return true;
  } return false;
};

/** The bays of a lot: [{ x, z, face }], z+ or z- the way the car looks; none across its drive or in its shop's door */
export function bays(q, drives = []) {
  const d = drives.find((o) => o.square === q), out = [];
  for (const [r, row] of LOT.rows.entries()) for (let i = 0, v = -17 + LOT.bay / 2; v < 17; v += LOT.bay, i++) if (!(d && d.dir % 2 === 0 && (d.dir === 2 ? row.z > LOT.aisle : row.z < LOT.aisle) && Math.abs(v - d.v) < d.hw + LOT.bay / 2 - 0.1)) out.push({ x: q.x + v, z: q.z + row.z, face: row.face, i, r });
  return out;
}
/** Who is parked there: [{ x, z, dx, dz, roll }], some nose in, some backed in; roll: a whole number that says which car (streetscape.js carHere) */
export const lotCars = (q, drives, n = 0) => bays(q, drives).flatMap((b) => { const h = dice(q.i + n * 17, q.j * 40 + b.i, b.r); return h % 100 < LOT.full * 100 ? [{ x: b.x + ((h >>> 9) % 21 - 10) / 90, z: b.z + ((h >>> 14) % 21 - 10) / 60, dx: 0, dz: (h >>> 20) % 9 === 0 ? -b.face : b.face, roll: h }] : []; });
