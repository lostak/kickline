// What makes a skyline: not every tall building is glass. Offices mostly are, homes mostly are not: those are stone,
// brick or concrete with a window at a time, and the old ones end in steps with a copper or slate pyramid on top.
// After dark the tall ones carry red lights for aircraft, old tops stand in floodlight and some new ones wear a line of
// light round the roof. Pure (tests/skyline.accuracy.test.js); skylights.js draws the lights.

/** How much further you see in the app's city than the moods' haze lets you: its towers stand 300 to 500 m away, where clear air takes next to nothing of their color */
export const CITY_AIR = 1.65;

/** Share of the towers (45 m and up) with a glass front, by what the map says they are */
export const GLASS = { office: 0.72, hotel: 0.5, apartments: 0.25, residential: 0.25, yes: 0.45, city: 0.55 };
export const glassOdds = (kind, climate) => (climate === 'city' ? GLASS.city : GLASS[kind] ?? GLASS.yes);
/** What the others are built of: limestone, buff and brown brick, pale concrete */
export const MASONRY = ['#cfc4ae', '#bfb29a', '#d8d0c0', '#a98d72', '#b8a68c', '#8f6a55', '#c4bfb4', '#9c7a62'];
/** Colors of the pyramids (linear): copper gone green, slate, bronze */
export const PEAKS = [[0.17, 0.33, 0.27], [0.085, 0.095, 0.115], [0.17, 0.33, 0.27], [0.21, 0.15, 0.08]];
export const PEAK = { share: 0.6, rise: [0.75, 1.5] };        // of the stone towers with steps, how many end in one; its height in widths

/** The pyramid on a stone tower's top step (crown: [x, y, z, sx, h, sz]), or null. p: its four fixed random numbers */
export function peakOn(crown, p) {
  if (p[0] >= PEAK.share) return null; const [x, y, z, sx, h, sz] = crown, w = Math.min(sx, sz);
  return { x, z, y: y + h / 2, sx, sz, h: w * (PEAK.rise[0] + (PEAK.rise[1] - PEAK.rise[0]) * p[1]), col: PEAKS[Math.floor(p[2] * PEAKS.length)] };
}
/** Its four sides, each { p: [three points], n: normal }, corners in the order that faces out */
export function peakSides(q) {
  const X = q.sx / 2, Z = q.sz / 2, c = [[-X, -Z], [-X, Z], [X, Z], [X, -Z]], tip = [q.x, q.y + q.h, q.z];
  return c.map(([a, b], i) => {
    const [d, e] = c[(i + 1) % 4], mx = (a + d) / 2, mz = (b + e) / 2, out = Math.hypot(mx, mz), l = Math.hypot(q.h, out);
    return { p: [[q.x + a, q.y, q.z + b], [q.x + d, q.y, q.z + e], tip], n: [(mx / out) * (q.h / l), out / l, (mz / out) * (q.h / l)] };
  });
}

/** Red lights for aircraft: from 61 m (200 ft) up, the highest point flashes, 30 times a minute; from 107 m (350 ft) two corners of the main roof burn steadily as well */
export const AIR = { from: 61, corners: 107, beat: 2, on: 0.45, size: 0.9 };
/** tops: [{ x, z, h: height over the street, tip: y of the highest point, roof: y of the main roof, ring: its corners }] → [{ x, y, z, flash: 0 steady, else its place in the beat, 0..1 }] */
export function airLamps(tops) {
  const out = [];
  for (const t of tops) {
    if (!(t.h >= AIR.from)) continue; out.push({ x: t.x, y: t.tip + 0.6, z: t.z, flash: 0.02 + 0.96 * (Math.abs(t.x * 0.137 + t.z * 0.311) % 1) });
    if (t.h < AIR.corners || !t.ring || t.ring.length < 3) continue;
    // the two corners furthest apart
    let best = 0, pair = null; for (let i = 0; i < t.ring.length; i++) for (let j = i + 1; j < t.ring.length; j++) { const d = Math.hypot(t.ring[i].x - t.ring[j].x, t.ring[i].z - t.ring[j].z); if (d > best) { best = d; pair = [t.ring[i], t.ring[j]]; } }
    for (const c of pair) out.push({ x: c.x + (t.x - c.x) * 0.04, y: t.roof + 1.6, z: c.z + (t.z - c.z) * 0.04, flash: 0 });
  }
  return out;
}
/** How bright a lamp is at time t (s), 0..1: a flash swells and dies like a bulb's */
export function lampAt(flash, t) {
  if (!flash) return 0.75; const k = (t / AIR.beat + flash) % 1; return k > AIR.on ? 0 : Math.sin((k / AIR.on) * Math.PI);
}

/** Lines of light round the roof of new towers: color, and how often */
export const RIM = { share: 0.34, from: 80, h: 0.9, out: 0.12, cols: [[1, 0.93, 0.8], [0.45, 0.75, 1], [1, 0.8, 0.5], [0.5, 0.95, 0.9]] };
export const FLOOD = { share: 0.75, out: 0.25, foot: [0.62, 0.43, 0.23], head: [0.1, 0.065, 0.032] };      // floodlight on the steps of old ones: at the foot of a wall and at its head
/** Quads of light, [{ p: four points, c: [color of each] }], for crown = [x, y, z, sx, h, sz]; ring: its outline, if it is no box */
export function rimQuads(crown, col, ring = null) { const [x, y, z, sx, h, sz] = crown, top = y + h / 2 + 0.8; if (ring) { const P = ring.map((p) => { const l = Math.hypot(p.x - x, p.z - z) || 1, k = 1 + (RIM.out * 1.5) / l; return [x + (p.x - x) * k, z + (p.z - z) * k]; }); return P.map(([u, v], i) => { const [s, t] = P[(i + 1) % P.length]; return { p: [[u, top - RIM.h, v], [s, top - RIM.h, t], [s, top, t], [u, top, v]], c: [col, col, col, col] }; }); }
  return band(x, z, sx + RIM.out * 2, sz + RIM.out * 2, top - RIM.h, top, col, col); }
export function floodQuads(crown) { const [x, y, z, sx, h, sz] = crown; return band(x, z, sx + FLOOD.out * 2, sz + FLOOD.out * 2, y - h / 2, y + h / 2 + 0.8, FLOOD.foot, FLOOD.head); }
function band(x, z, sx, sz, lo, hi, a, b) {
  const X = sx / 2, Z = sz / 2, c = [[-X, -Z], [-X, Z], [X, Z], [X, -Z]];
  return c.map(([u, v], i) => { const [s, t] = c[(i + 1) % 4]; return { p: [[x + u, lo, z + v], [x + s, lo, z + t], [x + s, hi, z + t], [x + u, hi, z + v]], c: [a, a, b, b] }; });
}

/** How tall the made-up houses past the edge of a place are: u 0..1 -> m, as the houses there, without the few that tower over them; nothing known: low ones */
export function farHeights(buildings) {
  const H = (buildings || []).map((b) => b.h).filter((h) => h > 2).sort((a, b) => a - b), n = H.length; if (n < 8) return (u) => 4 + 4 * u;
  return (u) => { const q = Math.min(1, Math.max(0, u)) * 0.92 * (n - 1), i = Math.floor(q); return H[i] + (H[Math.min(n - 1, i + 1)] - H[i]) * (q - i); };
}
