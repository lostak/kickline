// "Race": rings around the park you are in, everyone from one line, first one through them all wins. The leader's
// phone works out the way round once and sends it with the round, so everybody rides the same rings even if their maps
// loaded a little differently. Pure (tests/race.accuracy.test.js).
export const RACE = { gates: 8, r: 4, reach: 62, least: 10, wait: 45000 };   // rings; metres that count as through one; how far out they stand; and apart; ms the others get after the first is home
const CELL = 1.5, STEP = 0.3, MAX_GATES = 16, FAR = 5000;
const round1 = (v) => Math.round(v * 10) / 10;

// The ground a board or a pair of feet gets to from (x, z) without climbing: squares of CELL m, with how far each is.
export function reachFrom(height, x0, z0, half) {
  const n = Math.ceil(half / CELL), W = n * 2 + 1, H = new Float32Array(W * W).fill(NaN), D = new Float32Array(W * W).fill(Infinity), at = (i, j) => (j + n) * W + i + n;
  const h = (i, j) => { const k = at(i, j); if (Number.isNaN(H[k])) H[k] = height(x0 + i * CELL, z0 + j * CELL); return H[k]; };
  // (a step more than STEP m up or down in one square, or between two of them, is a wall or a drop)
  const open = (i, j, a, b) => { const p = h(i, j), q = h(a, b), m = height(x0 + (i + a) / 2 * CELL, z0 + (j + b) / 2 * CELL); return Math.abs(q - m) < STEP && Math.abs(m - p) < STEP; };
  const queue = [[0, 0]]; D[at(0, 0)] = 0;
  for (let k = 0; k < queue.length; k++) { const [i, j] = queue[k], d = D[at(i, j)]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (Math.abs(u) > n || Math.abs(v) > n || D[at(u, v)] < Infinity || !open(i, j, u, v)) continue; D[at(u, v)] = d + CELL; queue.push([u, v]); } }
  // room: flat squares all round it, so a ring doesn't stand in a wall or halfway down a ramp
  const room = (i, j, k) => { for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) if (Math.abs(i + a) > n || Math.abs(j + b) > n || D[at(i + a, j + b)] === Infinity || Math.abs(h(i + a, j + b) - h(i, j)) > 0.35) return false; return true; };
  return { squares: queue, room, dist: (i, j) => (Math.abs(i) > n || Math.abs(j) > n ? Infinity : D[at(i, j)]), x: (i) => x0 + i * CELL, z: (j) => z0 + j * CELL };
}
// -> [[x, z]...]: where everyone starts, the rings in order, and home again. null: no room for one here.
// rnd: 0..1 numbers, another way round each time
export function planRace(world, start, opts = {}) {
  // (you may be up on a roof or a ramp's deck: then from the ground nearest to you that will do)
  for (const d of [0, 12, 24, 40, 60]) for (let k = 0; k < (d ? 8 : 1); k++) { const a = k * Math.PI / 4, r = planFrom(world, { x: start.x + Math.sin(a) * d, z: start.z + Math.cos(a) * d }, opts); if (r) return r; }
  return null;
}
function planFrom(world, start, { gates = RACE.gates, reach = RACE.reach, rnd = Math.random } = {}) {
  const lim = (v) => Math.min(reach + 12, Math.max(6, (world.size || 1e4) - Math.abs(v) - 4)), half = Math.max(lim(start.x), lim(start.z)), edge = (world.size || 1e4) - 4;
  if (Math.abs(start.x) > edge - 6 || Math.abs(start.z) > edge - 6) return null;
  const G = reachFrom((x, z) => (Math.abs(x) > edge || Math.abs(z) > edge ? 1e6 : world.height(x, z)), start.x, start.z, half);
  const flat = G.squares.filter(([i, j]) => G.room(i, j, 1)); if (flat.length < 60) return null;
  // the line: the nearest square to you with room for a row of riders
  const line = G.squares.find(([i, j]) => G.room(i, j, 2)) || flat[0], hx = G.x(line[0]), hz = G.z(line[1]);
  const far = flat.map(([i, j]) => Math.hypot(G.x(i) - hx, G.z(j) - hz)).sort((a, b) => a - b), R = Math.min(reach, far[Math.floor(far.length * 0.8)]);
  // a loop beside you: its middle is R/2 off, any way round, each ring on the free ground nearest to where it would be
  let best = null;
  for (let go = 0; go < 12; go++) {
    const a0 = rnd() * Math.PI * 2, way = rnd() < 0.5 ? 1 : -1, r = R * (0.45 + 0.15 * rnd()), cx = hx + Math.cos(a0) * r, cz = hz + Math.sin(a0) * r, out = [[hx, hz]];
    for (let k = 1; k < gates; k++) {
      const a = a0 + Math.PI + way * k / gates * Math.PI * 2, q = r * (0.8 + 0.4 * rnd()), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; let hit = null, d = Infinity;
      for (const [i, j] of flat) { const u = G.x(i), v = G.z(j), e = (u - x) ** 2 + (v - z) ** 2; if (e < d && !out.some((p) => Math.hypot(p[0] - u, p[1] - v) < RACE.least)) { d = e; hit = [u, v]; } }
      if (!hit) break; if (d < 400) out.push(hit);
    }
    out.push([hx, hz]); if (!best || out.length > best.length) best = out; if (best.length === gates + 1) break;
  }
  return best.length < 5 ? null : best.map((p) => p.map(round1));
}
// home again at the end, or down a hill (downhill.js)?
export const isLoop = (route) => Math.hypot(route[0][0] - route.at(-1)[0], route[0][1] - route.at(-1)[1]) < 1;
// a way round off the wire, checked; null if it isn't one
export function cleanRoute(r) {
  if (!Array.isArray(r) || r.length < 3 || r.length > MAX_GATES + 1) return null;
  const out = r.map((p) => (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) < FAR && Math.abs(p[1]) < FAR ? [round1(p[0]), round1(p[1])] : null));
  return out.every(Boolean) ? out : null;
}
// Through the next ring? The line from where you were to where you are counts, so nobody is too fast for one. n: rings behind you
export function through(route, n, was, now) {
  const g = route[n + 1]; if (!g) return false; const dx = now.x - was.x, dz = now.z - was.z, l = dx * dx + dz * dz, t = l && l < 400 ? Math.max(0, Math.min(1, ((g[0] - was.x) * dx + (g[1] - was.z) * dz) / l)) : 1;
  return Math.hypot(was.x + dx * t - g[0], was.z + dz * t - g[1]) <= RACE.r;
}
// How far somebody is as one number, bigger is better: more rings first, then sooner through the last one.
const FULL = 1e7;
export const raceScore = (n, ms) => (n > 0 ? n * FULL + FULL - 1 - Math.max(0, Math.min(FULL - 1, Math.round(ms))) : 0);
export const raceRead = (v) => (v > 0 ? { n: Math.floor(v / FULL), ms: FULL - 1 - (v % FULL) } : { n: 0, ms: 0 });
export const raceTime = (ms) => { const t = Math.floor(ms / 100), m = Math.floor(t / 600); return `${m}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`; };
// what somebody sent, checked against this race: no more rings than there are, no sooner than a board can go
export function cleanScore(v, route) { const { n, ms } = raceRead(Number(v) || 0); return route && n > 0 && n < route.length && ms >= 0 ? raceScore(n, ms) : 0; }
// Where rider k of a party stands on the line: rows of four behind it, facing the first ring
export function slot(route, k) {
  const [h, g] = route, yaw = Math.atan2(g[0] - h[0], g[1] - h[1]), s = ((k % 4) - 1.5) * 1.1, b = 0.4 + Math.floor(k / 4) * 1.6;
  return { x: h[0] + Math.cos(yaw) * s - Math.sin(yaw) * b, z: h[1] - Math.sin(yaw) * s - Math.cos(yaw) * b, yaw };
}
