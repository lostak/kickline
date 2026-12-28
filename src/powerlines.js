// Power poles and their wires. Along a side street of houses in North America, and any side street in Japan, Korea, Latin America, Africa and South Asia, the street lamps hang on wooden poles, with
// the wires going from one to the next, over the crossings to the next street, and down to the houses. streetLamps()
// has already found the spots (and world.js made them solid), so this only says which of them are such poles and what
// hangs between: the same on every device, nothing new to bump into. Pure (tests/powerlines.accuracy.test.js);
// powerview.js draws them.
import { makeBlocker } from './canopy.js';
import { pick } from './facade.js';

export const POLE = { h: 10.4, r: [0.17, 0.11], arm: 9.75, wide: 1.05, cable: 7.7 };      // m: how high; foot and top radius; the crossarm's height and half its length; the thick telephone cable's height
export const WIRES = [{ u: -0.95, y: 9.98, r: 0.011 }, { u: 0.25, y: 9.98, r: 0.011 }, { u: 0.95, y: 9.98, r: 0.011 }, { u: 0.14, y: 8.75, r: 0.014 }, { u: 0.16, y: 7.7, r: 0.03 }];      // u: m along the crossarm, y above the ground, r: half as thick
const SPAN = 74, LINK = 46, DROP = 24, HOUSE = 10.5, STREETS = 0.8, REGIONS = /^(mixed|brick|city|dry|bayarea|cascadia)$/, BLOCK = 26;      // (BLOCK: where they hang along any side street, its houses are lower than this)
/** The parts of the world where the wires hang along any side street, on poles of concrete: share of the poles with a transformer */
export const EVERY = { asia: 0.5, japan: 0.5, tropic: 0.3, africa: 0.2, isles: 0.3, bali: 0.3, aus: 0.18, nz: 0.18 }, WOODEN = new Set(['aus', 'nz']);      // (and the two where those poles are of wood)
export const sagOf = (l) => 0.55 * (l / 34) ** 2;      // m a wire hangs through between two poles l apart
const middle = (b) => { let x = 0, z = 0; for (const p of b.pts) { x += p.x; z += p.z; } return { x: x / b.pts.length, z: z / b.pts.length }; };
// the nearest spot on a building's outline
function wallSpot(b, x, z) {
  let best = null; b.pts.forEach((p, i) => {
    const q = b.pts[(i + 1) % b.pts.length], dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0.12, Math.min(0.88, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1))), X = p.x + dx * t, Z = p.z + dz * t, d = Math.hypot(X - x, Z - z);
    if (!best || d < best.d) best = { x: X, z: Z, d };
  }); return best;
}
const standing = (buildings) => buildings.filter((b) => !b.far && !(b.h0 > 0) && b.pts.length > 2).map((b) => ({ b, ...middle(b) }));
/** Which lamps hang on a power pole. lamps: streetLamps' (each knows its road `r` and how far along it stands, `s`). Returns [{ i (of the lamp), x, z, ax, az, line: its road, can: a transformer hangs on it, stone: of concrete, not wood }], in order along each street */
export function powerPoles({ lamps = [], buildings = [], roads = [], climate = 'mixed', region = 'na' }) {
  const poles = [], lines = new Map(); const every = EVERY[climate], asia = !!every; if (!asia && (region !== 'na' || !REGIONS.test(climate))) return poles;
  lamps.forEach((l, i) => { if (l.r == null || l.major || l.flood) return; if (!lines.has(l.r)) lines.set(l.r, []); lines.get(l.r).push({ i, ...l }); });
  const C = 32, grid = new Map(), key = (x, z) => Math.floor(x / C) * 65536 + Math.floor(z / C); if (lines.size) for (const q of standing(buildings)) { const k = key(q.x, q.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
  const homely = (l) => { let home = false; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get(key(l.x + i * C, l.z + j * C)) || []) { if (Math.hypot(q.x - l.x, q.z - l.z) >= C) continue; if (q.b.h > (asia ? BLOCK : 16)) return false; if (q.b.h <= (asia ? BLOCK : HOUSE)) home = true; } return home; };
  for (const [r, L] of lines) {
    const id = (roads[r] && roads[r].id) || r; if (L.length < 2 || (!asia && pick(id, 61) >= STREETS) || L.filter(homely).length < L.length * 0.6) continue;
    L.sort((a, b) => a.s - b.s).forEach((l, k) => poles.push({ i: l.i, x: l.x, z: l.z, ax: l.ax, az: l.az, can: pick(id * 7 + k, 62) < (every || 0.24), line: r, ...(asia && !WOODEN.has(climate) && { stone: true }) }));
  }
  return poles;
}
/** What hangs between them (more work, so it is done once you are in): { poles, spans: [[pole, pole]], drops: [{ p: pole, x, z, h, b }] to a wall, h m up its building b } */
export function powerLines(geo, poles = powerPoles(geo)) {
  const spans = [], drops = [], ends = []; if (!poles.length) return { poles, spans, drops };
  const near = standing(geo.buildings || []), high = makeBlocker({ polys: near.filter((q) => q.b.h > 6).map((q) => q.b.pts) });
  const clear = (a, b, from = 0.04, to = 0.96) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4) + 1; for (let k = 0; k <= n; k++) { const t = from + (to - from) * k / n; if (high(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false; } return true; };
  poles.forEach((p, k) => {
    const was = poles[k - 1]; if (!was || was.line !== p.line) { if (was) ends.push(k - 1); ends.push(k); return; }
    if (Math.hypot(p.x - was.x, p.z - was.z) < SPAN && clear(was, p)) spans.push([k - 1, k]);
  }); ends.push(poles.length - 1);
  // over a crossing to the next street's poles
  const tied = new Set(spans.map(([a, b]) => a * 65536 + b));
  for (const e of ends) {
    let best = -1, at = LINK; poles.forEach((q, k) => { const d = q.line === poles[e].line ? Infinity : Math.hypot(q.x - poles[e].x, q.z - poles[e].z); if (d < at) { at = d; best = k; } });
    const a = Math.min(e, best), b = Math.max(e, best); if (best < 0 || tied.has(a * 65536 + b) || !clear(poles[a], poles[b])) continue; tied.add(a * 65536 + b); spans.push([a, b]);
  }
  // down to the houses: each from the pole nearest to it, at most three to a pole
  const load = poles.map(() => 0);
  for (const { b } of near) {
    if (b.h > HOUSE || b.h < 2.6) continue; let best = null;
    poles.forEach((p, k) => { if (Math.abs(p.x - b.pts[0].x) > 60 || Math.abs(p.z - b.pts[0].z) > 60 || load[k] > 2) return; const q = wallSpot(b, p.x, p.z); if (q.d < DROP && (!best || q.d < best.q.d)) best = { q, k }; });
    if (!best || !clear(poles[best.k], best.q, 0.04, 0.9)) continue; load[best.k]++; drops.push({ p: best.k, x: best.q.x, z: best.q.z, h: b.h - 0.35, b });
  }
  return { poles, spans, drops };
}
/** Points along a wire from a to b ({ x, y, z }), n pieces, hanging `sag` m through in the middle */
export const hang = (a, b, sag, n = 6) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - 4 * sag * t * (1 - t), z: a.z + (b.z - a.z) * t }; });

/** Birds on the wires: a row of them here and there, close together, most looking the same way. wires: powerview.js wiresOf's.
 *  Returns rows: [{ x, z (their middle), birds: [{ x, y, z, yaw, nod }] }] */
export const PERCH = { rows: 0.09, each: [4, 9], gap: 0.17, show: 2, reach: 75 };      // share of the long thin wires that have a row; birds in one; m between two; how many rows are drawn at once; m
export function perchRows(wires) {
  const rows = []; wires.forEach((w, i) => {
    const l = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z), id = Math.round(w.a.x * 7 + w.a.z * 13) * 31 + i; if (l < 22 || w.r > 0.02 || w.a.y < w.b.y - 6 || pick(id, 71) >= PERCH.rows) return;
    const n = Math.round(PERCH.each[0] + pick(id, 72) * (PERCH.each[1] - PERCH.each[0])), way = pick(id, 73) < 0.5 ? 1 : -1, birds = []; let s = l * (0.2 + 0.45 * pick(id, 74));
    for (let k = 0; k < n && s < l - 2; k++) { const t = s / l, turn = pick(id + k * 17, 75) < 0.82 ? way : -way; birds.push({ x: w.a.x + (w.b.x - w.a.x) * t, y: w.a.y + (w.b.y - w.a.y) * t - 4 * w.sag * t * (1 - t) + w.r, z: w.a.z + (w.b.z - w.a.z) * t, yaw: Math.atan2(turn * (w.b.z - w.a.z), -turn * (w.b.x - w.a.x)) + 0.5 * (pick(id + k * 17, 76) - 0.5), nod: pick(id + k * 17, 77) < 0.2 ? 0.35 : 0 }); s += PERCH.gap * (1 + 2.2 * pick(id + k * 17, 78) ** 3); }
    const m = birds[birds.length >> 1]; rows.push({ x: m.x, z: m.z, birds });
  }); return rows;
}
