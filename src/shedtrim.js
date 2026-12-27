// What a warehouse has on its walls. They were the barest things in town: sheets of steel and a strip of windows. Now steel
// at the corners, a painted band under the windows, pipes from the roof, a canopy and yellow guards where the lorries back
// in, a side door for people, vents, and a caged ladder up to the roof. As plain numbers, like all trim (trim.js), so
// tests/shedtrim.accuracy.test.js can check that nothing hangs over a window or a gate; it is drawn with the rest of it.
import { FLAG, ROW, gateAt, opening, pick } from './facade.js';
import { behindWorks, quad as put } from './trim.js';

// a face, whichever way round its corners were given: seen from its back it would be lit from there
function quad(T, p, n, c) {
  const [a, b, d] = p, u = b.map((v, i) => v - a[i]), v = d.map((q, i) => q - a[i]), k = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  put(T, k < 0 ? [p[1], p[0], p[3], p[2]] : p, n, c);
}

export const SHED = {
  corner: 0.17, band: 0.55, pipe: 0.055, every: 4,           // m; a pipe every so many bays
  door: { half: 0.5, h: 2.15 }, canopy: { out: 1.05, over: 0.3, thick: 0.12 }, guard: { half: 0.08, out: 0.13, h: 1.05 },
  vent: { half: 0.45, h: 0.62, share: 0.14 }, ladder: { half: 0.23, out: 0.2, step: 0.36, cage: 0.62, from: 2.5, least: 5.5 },
};
// the firm's color: band, side door and the edge of the canopy
export const FIRMS = [[0.11, 0.21, 0.42], [0.45, 0.10, 0.08], [0.10, 0.30, 0.20], [0.55, 0.30, 0.05], [0.16, 0.17, 0.19], [0.62, 0.60, 0.54], [0.08, 0.33, 0.38]];
const STEEL = [0.42, 0.43, 0.44], DARK = [0.07, 0.075, 0.08], YELLOW = [0.72, 0.52, 0.03], UNDER = [0.66, 0.66, 0.64];      // (UNDER: sheet metal painted light; only light from the ground gets there, so a dark one was a black hole)
// how high above its foot the bottom of the strip of windows is, and the top of a gate (as facade.js draws them)
export const windowFoot = (plan) => (plan.floors - 1) * plan.floor + plan.floor * 0.72 - opening(ROW.industrial, 3, plan.floor).hh;
export const gateSize = (bay, floor) => ({ half: Math.min(bay * 0.42, 1.7), top: 2 * Math.min(floor * 0.45, 1.7) });

/** T: the trim it goes into; lite: only what shows from across the street. -> what was hung, for the tests: { gates, doors, pipes, vents, ladder } as [quad's index, m along it] */
export function shedTrim(T, plan, look, b, { ground = 0, roof = ground + b.h, lite = false } = {}) {
  const did = { gates: [], doors: [], pipes: [], vents: [], ladder: null, band: false }; if (look.style !== 'industrial' || !plan.floors || b.far) return did;
  const firm = FIRMS[Math.floor(pick(b.id, 71) * FIRMS.length)], F = plan.floor, foot = windowFoot(plan), S = SHED, walls = plan.quads.filter((q) => q.row === ROW.industrial && q.flags & FLAG.ground && !q.paint && !behindWorks(b, q));
  walls.forEach((q, at) => {
    const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, N = [q.nx, 0, q.nz], blank = q.flags & FLAG.blank; if (l < 1.2) return;
    const P = (s, y, o) => [q.a.x + tx * s + q.nx * o, ground + y, q.a.z + tz * s + q.nz * o], face = (s0, s1, y0, y1, o, c) => quad(T, [P(s0, y0, o), P(s1, y0, o), P(s1, y1, o), P(s0, y1, o)], N, c);
    // a box standing out from the wall: its face, and what you see of its sides (up: from below it shows its underside, else its top)
    const box = (s0, s1, y0, y1, o, c, under = false, side = c) => { face(s0, s1, y0, y1, lite ? 0.05 : o, c); if (lite) return; for (const [s, k] of [[s0, -1], [s1, 1]]) quad(T, [P(s, y0, 0), P(s, y0, o), P(s, y1, o), P(s, y1, 0)], [tx * k, 0, tz * k], side); const y = under ? y0 : y1; quad(T, [P(s0, y, 0), P(s1, y, 0), P(s1, y, o), P(s0, y, o)], [0, under ? -1 : 1, 0], side); };
    const h = roof - ground, B = q.bay, G = gateSize(B, F), k0 = Math.ceil(q.u0 - 0.5 - 1e-6), mid = (k) => (k + 0.5 - q.u0) * B, whole = (k) => mid(k) - B / 2 > -0.01 && mid(k) + B / 2 < l + 0.01;
    // steel round the corners, and the band
    if (!blank) { face(0, S.corner, 0, h, 0.03, STEEL); face(l - S.corner, l, 0, h, 0.03, STEEL); }
    if (foot > G.top + S.band + 0.5 && !blank) { face(S.corner, l - S.corner, foot - S.band - 0.18, foot - 0.18, 0.025, firm); did.band = true; }
    if (blank) return;
    const gate = (k) => gateAt(q, k), cells = []; for (let k = k0; k + 0.5 <= q.u1 + 1e-6; k++) cells.push(k);
    // gates next to each other share a canopy
    for (let i = 0; i < cells.length; i++) if (gate(cells[i]) && whole(cells[i])) {
      let j = i; while (j + 1 < cells.length && gate(cells[j + 1]) && whole(cells[j + 1])) j++;
      const s0 = Math.max(0.05, mid(cells[i]) - G.half - 0.3), s1 = Math.min(l - 0.05, mid(cells[j]) + G.half + 0.3), y = G.top + S.canopy.over, C = S.canopy;
      quad(T, [P(s0, y, 0), P(s0, y, C.out), P(s1, y, C.out), P(s1, y, 0)], [0, -1, 0], UNDER); quad(T, [P(s0, y + C.thick + 0.12, 0), P(s1, y + C.thick + 0.12, 0), P(s1, y + C.thick, C.out), P(s0, y + C.thick, C.out)], [0, 1, 0], STEEL);
      face(s0, s1, y, y + C.thick, C.out, firm); for (const [s, k] of [[s0, -1], [s1, 1]]) quad(T, [P(s, y, 0), P(s, y, C.out), P(s, y + C.thick, C.out), P(s, y + C.thick + 0.12, 0)], [tx * k, 0, tz * k], firm);
      for (let k = i; k <= j; k++) { did.gates.push([at, mid(cells[k])]); for (const e of [-1, 1]) { const s = mid(cells[k]) + e * (G.half + S.guard.half + 0.01); if (s > S.guard.half && s < l - S.guard.half) box(s - S.guard.half, s + S.guard.half, 0, S.guard.h, S.guard.out, YELLOW); } }
      i = j;
    }
    // the side door, beside the gates (or in the middle of the front, where there are none)
    const g = cells.findIndex(gate), d = q.street === false ? -1 : g >= 0 ? [cells.findLastIndex(gate) + 1, g - 1].find((i) => i >= 0 && i < cells.length && whole(cells[i]) && !gate(cells[i])) ?? -1 : -1;
    if (d >= 0) { const s = mid(cells[d]), D = S.door; face(s - D.half - 0.09, s + D.half + 0.09, 0, D.h + 0.09, 0.03, STEEL); face(s - D.half, s + D.half, 0.02, D.h, 0.045, firm); face(s - 0.2, s + 0.2, 1.35, 1.85, 0.055, DARK); face(s + D.half - 0.16, s + D.half - 0.06, 1.0, 1.05, 0.08, STEEL); box(s - 0.13, s + 0.13, D.h + 0.28, D.h + 0.42, 0.22, DARK, true, [0.75, 0.7, 0.55]); did.doors.push([at, s]); }
    // pipes between the bays, from a box at the top
    const piped = (k) => ((k + b.id) % S.every + S.every) % S.every === 0;
    for (let k = Math.ceil(q.u0 + 0.2); k < q.u1 - 0.2; k++) if (piped(k)) { const s = (k - q.u0) * B, w = S.pipe; if (s < 0.4 || s > l - 0.4) continue; box(s - w, s + w, 0.12, h - 0.62, 0.12, STEEL); box(s - 0.13, s + 0.13, h - 0.62, h - 0.34, 0.2, STEEL); did.pipes.push([at, s]); }
    if (lite) return;
    // vents, halfway up a bay with nothing below
    const v0 = (G.top + foot - S.band) / 2 - S.vent.h / 2 - 0.1; if (foot - S.band - G.top > S.vent.h + 0.6) cells.forEach((k, i) => { if (gate(k) || i === d || !whole(k) || pick(b.id * 13 + k * 7 + at, 72) > S.vent.share) return; const s = mid(k), V = S.vent; box(s - V.half, s + V.half, v0, v0 + V.h, 0.1, DARK, false, STEEL); for (let n = 0; n < 4; n++) face(s - V.half + 0.04, s + V.half - 0.04, v0 + 0.06 + n * 0.14, v0 + 0.14 + n * 0.14, 0.115, STEEL); did.vents.push([at, s]); });
    // the ladder, in its cage: between two bays with nothing in them, as far along the wall as there are any
    const L = S.ladder, busy = (k) => gate(k) || cells.indexOf(k) === d, ends = cells.slice(1).filter((k) => !piped(k) && !busy(k) && !busy(k - 1) && whole(k) && whole(k - 1)), end = ends.length ? mid(ends.at(-1)) - B / 2 : 0;
    if (!did.ladder && end && h > L.least) {
      const top = h + 0.9; for (const e of [-1, 1]) { const s = end + e * L.half; box(s - 0.025, s + 0.025, 0.35, top, L.out, STEEL); }
      for (let y = 0.6; y < h - 0.1; y += L.step) face(end - L.half, end + L.half, y, y + 0.03, L.out - 0.02, STEEL);
      const O = L.out + L.cage, W = L.half + 0.14, hoop = [[-L.half, L.out], [-W, L.out + 0.3], [-L.half * 0.7, O], [L.half * 0.7, O], [W, L.out + 0.3], [L.half, L.out]];
      const strip = (p, r, y0, y1) => { const n = [r[1] - p[1], -(r[0] - p[0])], m = Math.hypot(...n) || 1, o = [-n[0] / m, -n[1] / m], D = [tx * o[0] + q.nx * o[1], 0, tz * o[0] + q.nz * o[1]]; quad(T, [P(end + p[0], y0, p[1]), P(end + r[0], y0, r[1]), P(end + r[0], y1, r[1]), P(end + p[0], y1, p[1])], D, STEEL); };
      for (let y = L.from; y < top; y += 1.5) for (let i = 1; i < hoop.length; i++) strip(hoop[i - 1], hoop[i], y, y + 0.05);
      for (const p of hoop.slice(1, -1)) strip([p[0] - 0.02, p[1]], [p[0] + 0.02, p[1]], L.from, top); did.ladder = [at, end];
    }
  });
  return did;
}
