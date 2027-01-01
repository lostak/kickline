// Life on the beach (Venice, Bondi, Prado, and wherever else a park lies by one): parasols with towels and low chairs turned to the sea, cool boxes,
// boards stuck in the sand, a sand castle, and every so often a lifeguard's tower. Where the sand is comes from the map's tiles, where the sea is from
// the water field (water.js). On a warm dry day it is full, in spring and autumn half so, in winter and after dark only the towers stand there.
// Things are items as on the streets (dressing.js): dressview.js draws them, hangout.js seats people on the chairs. Pure: no DOM, no three (tests/beach.accuracy.test.js).
export const BEACH = { reach: 240, cell: 7.2, dry: 5, full: 45, thin: 0.16, far: 130, most: 130, edge: 2.2, tower: { gap: 150, from: 14, to: 42, most: 5 }, warm: [15, 25], hours: [9, 19] };      // m: from the middle of the park; a camp to a square of this size; from the water at least; as many as there is room for up to here, and this share of them beyond; none beyond; at most; kept to the sand's edge; the towers: apart, from the water; °C: nobody, everybody; o'clock
const dice = (i, j, k = 0) => { let h = Math.imul((i | 0) + 4099, 374761393) ^ Math.imul((j | 0) + 911, 668265263) ^ Math.imul(k + 17, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2654435761); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const inside = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
const ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How warm an ordinary day is there by the sea, °C: by the latitude, warmest some weeks after the longest day */
export function seaside(lat, date) {
  const day = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 1)) / 864e5, a = Math.abs(lat), summer = Math.cos(((day - (lat < 0 ? 31 : 213)) / 365.25) * Math.PI * 2), swing = Math.max(0, Math.min(10, (a - 8) * 0.27)); return 31 - Math.max(0, a - 15) * 0.42 + swing * summer;
}
/** How full the beach is, 0..1. temp: °C if the weather is known, or as it usually is; hour: the sun's own (12: it stands highest), or null by day; rain 0..1 */
export function crowd({ lat = 34, date = new Date(), temp = null, hour = null, rain = 0, dark = false } = {}) {
  const t = Number.isFinite(temp) ? temp : seaside(lat, date), by = hour === null ? 1 : ease(BEACH.hours[0] - 1, BEACH.hours[0] + 1.5, hour) * (1 - ease(BEACH.hours[1] - 1.5, BEACH.hours[1], hour)); return dark || rain > 0.15 ? 0 : ease(BEACH.warm[0], BEACH.warm[1], t) * by;
}
/** The way to the sea from here: the angle a thing is turned (0: +z), or null where the water is not to be told */
export function seaward(x, z, depth, e = 6) { const dx = depth(x + e, z) - depth(x - e, z), dz = depth(x, z + e) - depth(x, z - e); return Math.hypot(dx, dz) < 0.5 ? null : Math.atan2(dx, dz); }

/**
 * Everything that could stand on the sand: [{ t, x, z, yaw, k, when }]; when: how full the beach has to be before it is there (0: always).
 * beaches: outlines (surround.js beachesFromTiles); depth(x, z): m from the shore, more than 0 in the water; free(x, z, r): nothing of the street, the park, a court or a path within r
 */
export function planBeach(beaches, { depth, free = () => true, reach = BEACH.reach, most = BEACH.most } = {}) {
  if (!beaches || !beaches.length || !depth) return []; const B = beaches.map((P) => ({ P, x0: Math.min(...P.map((p) => p.x)), x1: Math.max(...P.map((p) => p.x)), z0: Math.min(...P.map((p) => p.z)), z1: Math.max(...P.map((p) => p.z)) }));
  const on = (x, z) => B.some((b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && inside(x, z, b.P)), sand = (x, z, r) => on(x, z) && on(x + r, z) && on(x - r, z) && on(x, z + r) && on(x, z - r), C = BEACH.cell, n = Math.ceil(reach / C), T = BEACH.tower, out = [], towers = [], camps = [];
  const spots = []; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = (i + 0.5 + (dice(i, j, 1) - 0.5) * 0.34) * C, z = (j + 0.5 + (dice(i, j, 2) - 0.5) * 0.34) * C; if (Math.hypot(x, z) > reach || !sand(x, z, BEACH.edge)) continue; const d = -depth(x, z); if (d < BEACH.dry || d > BEACH.far) continue; const yaw = seaward(x, z, depth); if (yaw !== null) spots.push({ i, j, x, z, d, yaw }); }
  for (const s of [...spots].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))) { if (towers.length >= T.most) break; if (s.d < T.from || s.d > T.to || !free(s.x, s.z, 3.4) || towers.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < T.gap)) continue; towers.push({ t: 'guardtower', x: s.x, z: s.z, yaw: s.yaw, k: dice(s.i, s.j, 3), when: 0 }); }
  for (const s of spots) {
    const room = s.d <= BEACH.full ? 0.72 : BEACH.thin, a = dice(s.i, s.j, 4) / room; if (a >= 1 || towers.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 7.5) || !free(s.x, s.z, 2.6)) continue; camps.push({ ...s, when: a });
  }
  camps.sort((a, b) => a.when - b.when).splice(most); camps.forEach((s, i) => { s.when = 0.05 + 0.94 * (i / camps.length); });      // (too many: here and there one less, not the far end of the beach)
  for (const s of camps) {
    const yaw = s.yaw + (dice(s.i, s.j, 5) - 0.5) * 0.7, c = Math.cos(yaw), q = Math.sin(yaw), put = (t, a, b, turn, k) => out.push({ t, x: s.x + a * c + b * q, z: s.z - a * q + b * c, yaw: yaw + turn, k: dice(s.i, s.j, k), when: s.when }), what = dice(s.i, s.j, 6), d = (k) => dice(s.i, s.j, k);
    put('parasol', 0, -0.5, d(7) * 6, 8);
    if (what < 0.62) put('beachchair', -0.66, 0.1, (d(9) - 0.5) * 0.3, 10); else put('towel', -0.95, 0.15, (d(9) - 0.5) * 0.24, 10);
    if (what > 0.3) put(what < 0.5 ? 'beachchair' : 'towel', what < 0.5 ? 0.66 : 0.95, 0.1, (d(11) - 0.5) * 0.3, 12);
    if (d(13) < 0.55) put('coolbox', 0.1, -1.05, (d(14) - 0.5) * 0.8, 15); if (d(16) < 0.14) put('surfboard', 2.05, -0.5, (d(17) - 0.5) * 0.8, 18); else if (d(16) > 0.9) put('sandcastle', (d(19) - 0.5) * 2, 2, d(20) * 6, 21);
  }
  return [...towers, ...out];
}
/** free(x, z, r) of a real place: not on its streets and paths, in the park or a house, under a tree, on a court, or where something stands. block: canopy.js makeBlocker */
export function roomOn(block, { roads = [], paths = [], poly = null, buildings = [], trees = [], dressing = [], furniture = null, onLane = () => false } = {}) {
  const line = (L, pad, loop = false) => L.slice(loop ? 0 : 1).map((b, i) => ({ a: loop ? L[(i || L.length) - 1] : L[i], b, pad })), dot = (p, pad) => ({ a: p, b: p, pad }), polys = [poly, ...buildings.map((b) => b.pts)].filter((p) => p && p.length > 2);
  const hit = block({ polys, segs: [...roads.flatMap((r) => line(r.pts, (r.hw || 3) + 1.6)), ...paths.flatMap((p) => line(p.pts, (p.hw || 1.2) + 0.7)), ...(poly ? line(poly, 1.5, true) : []), ...trees.map((t) => dot(t, 1)), ...dressing.map((q) => dot(q, 1.4)), ...Object.values(furniture || {}).filter(Array.isArray).flat().filter((q) => q && Number.isFinite(q.x)).map((q) => dot(q, 1)) ] });
  return (x, z, r) => { if (hit(x, z) || onLane(x, z)) return false; for (let k = 0; k < 8; k++) { const a = k * 0.7854, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (hit(X, Z) || onLane(X, Z)) return false; } return true; };
}
/** What of it is there when the beach is that full */
export const beachNow = (plan, full) => plan.filter((q) => q.when <= 0 || q.when < full);
