// The town of the day: a new one every day, the same for everybody, offline too. A grid of streets, squares and concrete ditches
// put together by wave function collapse (wfc.js): every tile says what comes out of each of its sides, and only what fits goes
// next to it, so a street always leads on and a ditch always comes to a bridge where a street crosses it. Then it goes the way
// of Dry Fork (drytown.js): map elements in, a neighborhood out. The number of the day is in the name of the place (town-24),
// so a friend who joins gets the same town, whatever day it is where they are.
// Pure, but for the pictures of the ground. tests/newtown.accuracy.test.js.
import { makeFrame } from './geo.js';
import { rng, EPOCH } from './daily.js';
import { assembleLevel } from './place.js';
import { SIDEWALK_W } from './streets.js';
import { wash, washWide, box, wedge } from './world.js';
import { hash, rect, sheet } from './hilltown.js';
import { collapse, turns } from './wfc.js';
import { farWoods, fieldsOf } from './farwoods.js';
import { bigThing, townGreens, onIt } from './towngreens.js';
import { townWays, homeDrives, garages, GARAGE, lotCars, bays, nearWay, LOT } from './townways.js';

export const NEW = { n: 13, cell: 46, radius: 298, park: { x: 21, z: 17 }, street: 8, avenue: 13, ditch: { half: 2.6, R: 3.2, D: 4.6 }, far: 1300 };
/** Which town it is on a day (UTC, so that it changes for everybody at once), counted like the daily session */
export const townOfDay = (t = Date.now()) => Math.max(1, Math.floor((t - EPOCH) / 86400000) + 1);
export const townId = (n) => 'town-' + n, townNumber = (id) => { const m = /^town-(\d{1,6})$/.exec(id || ''); return m && +m[1] > 0 ? +m[1] : 0; };

// what comes out of a side: b nothing, r a street, a the avenue, d a ditch. Sides go north (z-), east (x+), south, west
const one = (kind, sides, weight, of = 4) => turns({ kind, sides: [...sides], weight }, of);
export const TILES = [
  ...one('street', 'rbrb', 13, 2), ...one('corner', 'rrbb', 5), ...one('tee', 'rrbr', 6), ...one('cross', 'rrrr', 2, 1), ...one('end', 'rbbb', 0.5),
  ...one('avenue', 'abab', 5, 1), ...one('avenue', 'arab', 4, 1), ...one('avenue', 'abar', 4, 1), ...one('avenue', 'arar', 3, 1), ...one('span', 'adad', 2, 1),
  ...one('ditch', 'dbdb', 6, 2), ...one('bend', 'ddbb', 5), ...one('pool', 'dbbb', 0.35), ...one('bridge', 'drdr', 5, 2),
  ...one('green', 'bbbb', 2.5, 1), ...one('plaza', 'bbbb', 2.2, 1), ...one('tower', 'bbbb', 1.4, 1), ...one('cars', 'bbbb', 0.8, 1), ...one('park', 'bbrb', 1, 1),
];
const OPEN = new Set(['green', 'plaza', 'tower', 'cars']), DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0], road = (s) => s === 'r' || s === 'a';

// where in America it might be: its colors, its trees, its weather
const LOOKS = [
  { id: 'coast', lat: 33.74, lon: -118.1, ground: '#7d8450', house: ['#e9dcc3', '#d9c2a3', '#f0ead9', '#c9d8dc', '#e3b9a4', '#d8c9a8', '#b9cbb4'], shop: ['#e4d6bd', '#c98f6e', '#d8cbb2', '#b8ab98'], gable: 0.45, trees: ['Washingtonia', 'Jacaranda', 'Platanus'], rows: ['Jacaranda', 'Platanus', 'Ficus', 'Pyrus', 'Eucalyptus', 'Fraxinus'] },
  { id: 'river', lat: 41.6, lon: -90.57, ground: '#647a3e', house: ['#e8e4d8', '#c9cfc4', '#b9654d', '#d8d2c0', '#9fb0b8', '#e2d3b0', '#a4826a'], shop: ['#a5513f', '#b8674a', '#8f4a3c', '#c2a27e'], gable: 0.85, trees: ['Acer', 'Quercus', 'Ulmus'], rows: ['Acer', 'Quercus', 'Ulmus', 'Gleditsia', 'Fraxinus', 'Malus'] },
  { id: 'north', lat: 45.53, lon: -122.66, ground: '#5a7a42', house: ['#8fa3a0', '#d8dccf', '#b7a58b', '#6f8590', '#c7b9a4', '#a9b89c', '#e6e0d2'], shop: ['#96584a', '#7d7f7c', '#b59a7a', '#6d7b80'], gable: 0.75, trees: ['Pseudotsuga', 'Acer', 'Betula'], avenue: 'Platanus', rows: ['Acer', 'Betula', 'Platanus', 'Prunus', 'Carpinus', 'Quercus'] },
  { id: 'east', lat: 42.35, lon: -72.6, ground: '#5f7a40', house: ['#f0efe8', '#dfe3e0', '#b9c6c9', '#e8dcb8', '#a8443a', '#c8cdbd', '#7f8f98'], shop: ['#9b4b3c', '#a96450', '#c9b79a', '#84463b'], gable: 0.9, trees: ['Acer', 'Quercus', 'Pinus'], rows: ['Acer', 'Quercus', 'Ulmus', 'Betula', 'Ginkgo', 'Tilia'] },
  { id: 'plains', lat: 32.78, lon: -97.3, ground: '#8a8650', house: ['#d9c7a5', '#c7a383', '#e8dcc2', '#b98d70', '#d2cdbb', '#a9a58e'], shop: ['#b07a55', '#c8a988', '#a3604a', '#d7c6a6'], gable: 0.6, trees: ['Quercus', 'Ulmus', 'Prosopis'], rows: ['Quercus virginiana', 'Ulmus', 'Lagerstroemia', 'Quercus', 'Fraxinus', 'Prosopis'] },
];
const FIRST = ['Copper', 'Maple', 'Harlow', 'Juniper', 'Amber', 'Cedar', 'Willow', 'Granite', 'Marlow', 'Heron', 'Alder', 'Clover', 'Ember', 'Laurel', 'Prairie', 'Quarry', 'Rowan', 'Sable', 'Timber', 'Winslow', 'Bristol', 'Linden', 'Orchard', 'Falcon'], LAST = ['Bend', 'Falls', 'Crossing', 'Grove', 'Springs', 'Hollow', 'Landing', 'Park', 'Ridge', 'Station', 'Mills', 'Point', 'Field'];
const STREETS = ['Ash', 'Birch', 'Cherry', 'Dogwood', 'Elder', 'Fir', 'Garnet', 'Hazel', 'Iris', 'Jasper', 'Kestrel', 'Larch', 'Mercer', 'Nolan', 'Olive', 'Poplar', 'Quince', 'Rosewood', 'Sumac', 'Tanager', 'Upland', 'Vine', 'Walnut', 'Yarrow'];

const mid = (i) => (i - (NEW.n - 1) / 2) * NEW.cell;
/** The tiles of town number n: { cells, at(i, j), column (of the avenue), chains (the ditches, tile by tile), lost (streets that lead nowhere) } */
export function townGrid(n) {
  const N = NEW.n, half = (N - 1) / 2, r = rng(n * 48611 + 17), column = r() < 0.5 ? 2 + Math.floor(r() * 3) : N - 3 - Math.floor(r() * 3), wet = [2 + Math.floor(r() * (N - 4)), r() < 0.5 ? 2 : N - 3], reach = (NEW.radius - 34) / NEW.cell;
  const has = (t, s) => t.sides.includes(s), out = (i, j) => Math.hypot(i - half, j - half) > reach;
  const only = (i, j, t) => {
    if (i === half && j === half) return t.kind === 'park'; if (t.kind === 'park') return false;
    if ((i === column) !== has(t, 'a')) return false;
    if (has(t, 'd') && (out(i, j) || i === 0 || j === 0 || i === N - 1 || j === N - 1 || Math.max(Math.abs(i - half), Math.abs(j - half)) < 2)) return false;      // (the ditches stay inside, and leave the park its ground)
    if (i === wet[0] && j === wet[1] && !out(i, j) && i !== column) return has(t, 'd');
    return true;
  };
  let last = null;
  const read = (cells) => {
    const at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? null : TILES[cells[j * N + i]]), seen = new Set(), go = (i0, j0, ok) => { const l = [], st = [[i0, j0]]; while (st.length) { const [i, j] = st.pop(), t = at(i, j); if (!t || seen.has(j * N + i)) continue; seen.add(j * N + i); l.push([i, j]); t.sides.forEach((s, d) => { if (ok(s)) st.push([i + DX[d], j + DZ[d]]); }); } return l; };
    const mine = new Set(go(half, half, road).map(([i, j]) => j * N + i)); let all = 0; const lost = new Set(); for (let c = 0; c < N * N; c++) if (TILES[cells[c]].sides.some(road)) { all++; if (!mine.has(c)) lost.add(c); }
    // the ditches: from an end along to the other, or round
    const chains = [], done = new Set(), isD = (i, j) => { const t = at(i, j); return t && has(t, 'd'); };
    for (const ends of [true, false]) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (!isD(i, j) || done.has(j * N + i) || (ends && at(i, j).kind !== 'pool')) continue; const c = []; let a = i, b = j;
      for (;;) { done.add(b * N + a); c.push([a, b]); const t = at(a, b), d = t.sides.findIndex((s, k) => s === 'd' && isD(a + DX[k], b + DZ[k]) && !done.has((b + DZ[k]) * N + a + DX[k])); if (d < 0) break; a += DX[d]; b += DZ[d]; }
      const [e, f] = c[0], closed = c.length > 3 && at(...c.at(-1)).sides.some((s, k) => s === 'd' && c.at(-1)[0] + DX[k] === e && c.at(-1)[1] + DZ[k] === f); chains.push({ cells: c, closed });
    }
    return { cells, at, column, chains, lost, all, half, r: null };
  };
  const good = (cells) => { const g = read(cells), count = (k) => cells.reduce((s, t) => s + (TILES[t].kind === k), 0), long = Math.max(0, ...g.chains.map((c) => c.cells.length)), wetAll = g.chains.reduce((s, c) => s + c.cells.length, 0); last = g; return g.lost.size <= 0.12 * g.all && g.all > 70 && long >= 8 && wetAll <= 34 && count('bridge') + count('span') >= 2 && count('plaza') >= 4 && count('green') >= 4; };
  for (let k = 0; k < 40; k++) { const q = collapse({ w: N, h: N, tiles: TILES, seed: n * 131 + k * 7331, only, good, tries: 40 }); if (q) return { ...last, tries: k * 40 + q.tries }; }
  return last;
}

/** A ditch's middle line through its tiles: straight across, a quarter round in a bend */
function ditchLine({ cells, closed }, at) {
  const H = NEW.cell / 2, D = NEW.ditch.D, out = [], add = (x, z) => { const q = out.at(-1); if (!q || Math.hypot(q.x - x, q.z - z) > 0.5) out.push({ x, z, D }); }, way = (p, q) => DX.findIndex((_, k) => q && q[0] - p[0] === DX[k] && q[1] - p[1] === DZ[k]);
  cells.forEach((c, i) => {
    const x = mid(c[0]), z = mid(c[1]), from = way(c, cells[i - 1] || (closed ? cells.at(-1) : null)), to = way(c, cells[i + 1] || (closed ? cells[0] : null)), P = (d, t) => (d < 0 ? [x, z] : [x + DX[d] * H * t, z + DZ[d] * H * t]);
    if (from >= 0 && to >= 0 && from % 2 !== to % 2) { const cx = x + (DX[from] + DX[to]) * H, cz = z + (DZ[from] + DZ[to]) * H; for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI / 2, u = Math.cos(a), v = Math.sin(a); add(cx - DX[to] * H * u - DX[from] * H * v, cz - DZ[to] * H * u - DZ[from] * H * v); } }
    else { const a = P(from, from < 0 ? 0 : 1), b = P(to, to < 0 ? 0 : 1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / 6)); for (let q = 0; q <= k; q++) add(a[0] + (b[0] - a[0]) * q / k, a[1] + (b[1] - a[1]) * q / k); }
  });
  if (closed) add(out[0].x, out[0].z); return out;
}

/** A race along the longest ditch of a town (net/race.js route): under its bridges and round its bends, one way or the other, home again where it goes round. rnd: 0..1 numbers */
export const RUN = { apart: 21, most: 15, ends: 5 };      // m from ring to ring, at most so many, and m it keeps from the ditch's ends
export function ditchRace(plan, rnd = Math.random) {
  const long = (l) => l.reduce((n, p, i) => n + (i ? Math.hypot(p.x - l[i - 1].x, p.z - l[i - 1].z) : 0), 0), one = (v) => Math.round(v * 10) / 10; let line = plan.ditches.map((d) => d.line).sort((a, b) => long(b) - long(a))[0]; if (rnd() < 0.5) line = [...line].reverse();
  const L = long(line), loop = Math.hypot(line[0].x - line.at(-1).x, line[0].z - line.at(-1).z) < 1, room = loop ? L : L - 2 * RUN.ends, n = Math.min(RUN.most, Math.round(room / RUN.apart)); if (n < 4) return null;
  const at = (d) => { d = loop ? ((d % L) + L) % L : d; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (d <= l) return [one(a.x + (b.x - a.x) * d / l), one(a.z + (b.z - a.z) * d / l)]; d -= l; } return [one(line.at(-1).x), one(line.at(-1).z)]; };
  const all = loop && n * RUN.apart > L - RUN.apart, step = all ? L / n : Math.min(room / n, RUN.apart * 1.2), d0 = loop ? rnd() * L : RUN.ends + rnd() * (room - n * step); return Array.from({ length: n + 1 }, (_, i) => at(d0 + (all && i === n ? 0 : i * step)));
}

const plans = new Map();
// Where a street turns a corner it bends: two runs that end in the same place, with no third one there, are one street with a round corner in it
export const BEND = { r: 9, steps: 4 };      // m from the middle of the round to the middle of the street; pieces it is made of
export function bendStreets(roads) {
  const key = (p) => `${Math.round(p.x * 10)},${Math.round(p.z * 10)}`, at = new Map(); for (const q of roads) for (const p of q.pts) at.set(key(p), [...(at.get(key(p)) || []), q]);
  const left = new Set(roads), out = [], turns = (p, q) => { const l = at.get(key(p)); if (l.length !== 2) return null; const o = l[0] === q ? l[1] : l[0]; return o !== q && left.has(o) && o.width === q.width && [o.pts[0], o.pts.at(-1)].some((e) => key(e) === key(p)) ? o : null; };
  for (const q of roads) {
    if (!left.has(q)) continue; left.delete(q); let pts = [...q.pts];
    for (const head of [false, true]) { if (head) pts.reverse(); for (let last = q, o; (o = turns(pts.at(-1), last)); last = o) { left.delete(o); const more = key(o.pts[0]) === key(pts.at(-1)) ? o.pts : [...o.pts].reverse(); pts = [...pts, ...more.slice(1)]; } if (head) pts.reverse(); }
    const round = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], p = pts[i], b = pts[i + 1], la = Math.hypot(a.x - p.x, a.z - p.z), lb = Math.hypot(b.x - p.x, b.z - p.z), u = { x: (a.x - p.x) / la, z: (a.z - p.z) / la }, v = { x: (b.x - p.x) / lb, z: (b.z - p.z) / lb }; if (Math.abs(u.x * v.x + u.z * v.z) > 0.5) { round.push(p); continue; }
      const R = Math.min(BEND.r, la * 0.48, lb * 0.48), c = { x: p.x + (u.x + v.x) * R, z: p.z + (u.z + v.z) * R }; for (let k = 0; k <= BEND.steps; k++) { const t = k / BEND.steps * Math.PI / 2; round.push({ x: c.x - v.x * R * Math.cos(t) - u.x * R * Math.sin(t), z: c.z - v.z * R * Math.cos(t) - u.z * R * Math.sin(t) }); }
    }
    round.push(pts.at(-1)); out.push({ ...q, pts: round });
  }
  return out;
}

/** Town number n as map elements in meters, and what there is to skate in its squares */
export function townPlan(n) {
  if (plans.has(n)) return plans.get(n);
  const grid = townGrid(n), { at, column, chains, lost } = grid, N = NEW.n, C = NEW.cell, H = C / 2, R = NEW.radius, r = rng(n * 7 + 1009), pick = (l) => l[Math.floor(r() * l.length)], look = LOOKS[Math.floor(rng(n * 31 + 5)() * LOOKS.length)];
  const name = `${pick(FIRST)} ${pick(LAST)}`, names = [...STREETS]; for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const roads = [], bridges = [], buildings = [], walls = [], trees = [], paths = [], boxes = [], rails = [], ramps = [], squares = [], here = (i, j) => { const t = at(i, j); return t && !lost.has(j * N + i) ? t : null; };
  const ditches = chains.map((c) => wash(ditchLine(c, at), { half: NEW.ditch.half, R: NEW.ditch.R })), wide = washWide(ditches[0], NEW.ditch.D), gap = wide + 1.6;
  const toDitch = (x, z) => { let d = Infinity; for (const w of ditches) if (w.near(x - 14, z - 14, 28)) d = Math.min(d, w.at(x, z).d - wide); return d; };
  // the streets: every straight run of them in one piece, as far as the town goes, with a gap where a ditch goes under
  for (const down of [false, true]) for (let k = 0; k < N; k++) {
    const line = mid(k), end = Math.sqrt(Math.max(0, (R - 4) ** 2 - line * line)), ave = down && k === column, label = ave ? 'Main Street' : names[(down ? k + 11 : k) % names.length] + (down ? ' Avenue' : ' Street'), width = ave ? NEW.avenue : NEW.street, tags = { highway: ave ? 'secondary' : 'residential' };
    const P = (v) => (down ? { x: line, z: v } : { x: v, z: line }); let run = null;
    const close = () => { if (run && run.b - run.a > 9) roads.push({ pts: [...new Set([run.a, ...run.at.filter((v) => v > run.a + 1 && v < run.b - 1), run.b])].map(P), width, name: label, tags }); run = null; }, open = (a, b) => { a = Math.max(-end, a); b = Math.min(end, b); if (b - a < 0.5) return; if (run && Math.abs(run.b - a) < 0.01) run.b = b; else { close(); run = { a, b, at: [] }; } };
    for (let q = 0; q < N; q++) {
      const [i, j] = down ? [k, q] : [q, k], t = here(i, j), m = mid(q); if (!t) { close(); continue; } const [s0, s1] = down ? [t.sides[0], t.sides[2]] : [t.sides[3], t.sides[1]], across = down ? [t.sides[1], t.sides[3]] : [t.sides[0], t.sides[2]];
      if (t.kind === 'park') { if (down && road(s1)) { close(); open(NEW.park.z + 3, m + H); } else close(); continue; }
      if (road(s0) && road(s1) && across.includes('d')) { open(m - H, m - gap); close(); if (Math.abs(m) + gap < end) bridges.push({ pts: [P(m - gap), P(m + gap)], width: width + 4, name: label, tags: { ...tags, bridge: 'yes' } }); open(m + gap, m + H); continue; }
      if (road(s0)) open(m - H, m); else close(); if (run && across.some(road)) run.at.push(m); if (road(s1)) { open(m, m + H); if (across.some(road)) run && run.at.push(m); } else close();
    }
    close();
  }
  const segs = [...roads, ...bridges].flatMap((q) => q.pts.slice(1).map((b, i) => ({ a: q.pts[i], b, w: q.width / 2, main: q.width >= NEW.avenue, bridge: bridges.includes(q) }))), taken = [];
  // (every street runs along x or z, so how far it is to one is how far it is to a box)
  const lines = segs.map((q) => [Math.min(q.a.x, q.b.x), Math.max(q.a.x, q.b.x), Math.min(q.a.z, q.b.z), Math.max(q.a.z, q.b.z), q.w]);
  const toRoad = (x, z) => { let d = Infinity; for (const q of lines) { const u = x < q[0] ? q[0] - x : x > q[1] ? x - q[1] : 0, v = z < q[2] ? q[2] - z : z > q[3] ? z - q[3] : 0, e = (u === 0 ? v : v === 0 ? u : Math.sqrt(u * u + v * v)) - q[4]; if (e < d) d = e; } return d; };
  const inPark = (x, z, m) => Math.abs(x) < NEW.park.x + m && Math.abs(z) < NEW.park.z + m;
  const free = (x0, x1, z0, z1, m) => {
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) if (Math.hypot(x, z) > R - 14) return false;
    if (x1 > -NEW.park.x - 6 && x0 < NEW.park.x + 6 && z1 > -NEW.park.z - 6 && z0 < NEW.park.z + 6) return false; if (taken.some((q) => x0 < q[1] + m && x1 > q[0] - m && z0 < q[3] + m && z1 > q[2] - m)) return false;
    for (let x = x0; ; x = Math.min(x1, x + 4)) { for (let z = z0; ; z = Math.min(z1, z + 4)) { if (toDitch(x, z) < 3 || toRoad(x, z) < SIDEWALK_W + 0.05) return false; if (z === z1) break; } if (x === x1) break; } return true;
  };
  const put = (x0, x1, z0, z1, h, kind, c, m = 0, more = {}) => { if (!free(x0, x1, z0, z1, m)) return false; taken.push([x0, x1, z0, z1]); buildings.push({ pts: rect(x0, x1, z0, z1), h: +h.toFixed(1), tags: { building: kind, 'building:colour': c, 'roof:shape': 'flat', ...more } }); return true; };
  // the squares first: what stands in the open blocks
  const works = Math.floor(r() * 4);      // (one side of town is where the work is)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const t = at(i, j), x = mid(i), z = mid(j), kind = lost.has(j * N + i) ? 'green' : t.kind; if (!OPEN.has(kind) || Math.hypot(x, z) > R - 36) continue; const sq = { i, j, x, z, kind }; squares.push(sq);
    if (kind === 'plaza') {
      // ledges, a flat rail, a pad to manual on and two banks, laid out one of four ways
      const turn = Math.floor(r() * 2), Q = (u, v, a, b, h, o = { grind: 'all' }) => { const [cx, cz, sx, sz] = turn ? [x + v, z + u, b, a] : [x + u, z + v, a, b]; boxes.push({ ...box(cx - sx / 2, cx + sx / 2, cz - sz / 2, cz + sz / 2, h, o), y0: 0 }); }, rail = (u, v, l, h) => rails.push({ kind: 'rail', pts: turn ? [[x + v, h, z + u - l / 2], [x + v, h, z + u + l / 2]] : [[x + u - l / 2, h, z + v], [x + u + l / 2, h, z + v]] });
      Q(-8, -9, 9, 0.8, 0.45); Q(8, 9, 9, 0.8, 0.5); Q(0, 0, 7, 3.2, 0.3); rail(0, r() < 0.5 ? 6 : -6, 6 + 2 * r(), 0.45); if (r() < 0.6) Q(-11, 7, 4, 1.4, 0.6);
      for (const s of [-1, 1]) { const u = s * 14.5, [x0, x1, z0, z1] = turn ? [x - 4, x + 4, z + u - 1.8, z + u + 1.8] : [x + u - 1.8, x + u + 1.8, z - 4, z + 4]; ramps.push(wedge(x0, x1, z0, z1, turn ? 'z' : 'x', s > 0 ? 0 : 1.1, s > 0 ? 1.1 : 0)); }
      for (const [u, v] of [[-17, -17], [17, -17], [-17, 17], [17, 17]]) trees.push({ x: x + u, z: z + v, g: look.trees[1] });
    } else if (kind === 'tower') put(x - 11 - 3 * r(), x + 11 + 3 * r(), z - 9 - 3 * r(), z + 9 + 3 * r(), 17 + 3.2 * Math.floor(r() * 7), r() < 0.5 ? 'apartments' : 'office', pick(look.shop)); else if (kind === 'cars') put(x - 17, x + 2, z - 17, z - 5, 6 + 2 * r(), 'retail', pick(look.shop));
    else { sq.big = bigThing(sq, squares.filter((q) => q.kind === 'green').length + n); paths.push({ hw: 1.5, pts: [{ x: x - 19, z: z - 19 }, { x, z }, { x: x + 19, z: z + 19 }] }); if (sq.big.what !== 'hoop') paths.push({ hw: 1.5, pts: [{ x: x + 19, z: z - 19 }, { x, z }, { x: x - 19, z: z + 19 }] }); for (let k = 0; k < 9; k++) { const a = r() * 6.283, d = 6 + 13 * r(), u = Math.cos(a) * d, v = Math.sin(a) * d; if (Math.abs(Math.abs(u) - Math.abs(v)) > 4) trees.push({ x: x + u, z: z + v, g: pick(look.trees) }); } }
  }
  const gaps = [];      // (beside each house: its drive)
  // then both sides of every street: shops on Main Street, sheds where the work is, houses
  const sheds = (x, z) => Math.floor(((Math.atan2(z, x) / (2 * Math.PI) + 1) % 1) * 4) === works && Math.hypot(x, z) > 150;
  for (const s of [...segs].sort((a, b) => b.main - a.main)) if (!s.bridge) for (const side of [-1, 1]) {
    const down = Math.abs(s.a.x - s.b.x) < 0.01, a = down ? Math.min(s.a.z, s.b.z) : Math.min(s.a.x, s.b.x), b = down ? Math.max(s.a.z, s.b.z) : Math.max(s.a.x, s.b.x), line = down ? s.a.x : s.a.z;
    for (let v = a + 2; v < b - 6;) {
      const [cx, cz] = down ? [line, v] : [v, line], shop = s.main && Math.abs(v) < 190, work = !s.main && sheds(cx, cz), w = shop ? 8 + 5 * r() : work ? 16 + 6 * r() : 9.5 + 3.5 * r(), deep = shop ? 13 + 2 * r() : work ? 14 : 8.5 + 2 * r(), back = shop ? 0.1 : work ? 2.5 : 3 + 1.5 * r(), e = line + side * (s.w + SIDEWALK_W + back), f = e + side * deep, lo = Math.min(e, f), hi = Math.max(e, f), h = shop ? (Math.abs(v) < 90 && r() < 0.5 ? 12 + 3.2 * Math.floor(r() * 4) : 5 + 3.3 * Math.floor(r() * 2.6)) : work ? 6.5 + 2.5 * r() : r() < 0.55 ? 6 + 0.8 * r() : 3.8 + 0.7 * r(), W = shop ? w - 0.03 : w;
      const ok = (down ? (q) => put(lo, hi, v, v + W, ...q) : (q) => put(v, v + W, lo, hi, ...q))([h, shop ? 'retail' : work ? 'warehouse' : 'house', shop ? pick(look.shop) : work ? pick(['#b7b2a6', '#8d9a9c', '#a98f7a', '#9aa39a']) : pick(look.house), shop ? -0.05 : 3, shop || work ? {} : { 'roof:shape': r() < look.gable ? 'gabled' : 'flat' }]);
      const past = ok ? (shop ? w : w + 3.5 + 3 * r()) : 2.5; if (ok && !shop && !work) gaps.push({ down, line, side, w: s.w, at: v + w, gap: past - w, front: back }); v += past;
    }
  }
  // a low wall to grind along the ditch here and there, and trees: along the streets, and in the yards
  const clear = (x, z, m) => Math.hypot(x, z) < R - 8 && toDitch(x, z) > 2.2 && toRoad(x, z) > 1 && !inPark(x, z, 3) && !taken.some((q) => x > q[0] - m && x < q[1] + m && z > q[2] - m && z < q[3] + m) && !squares.some((q) => q.kind === 'plaza' && Math.abs(x - q.x) < 19 && Math.abs(z - q.z) < 19);
  for (const w of ditches) for (let k = 4; k < w.line.length - 5; k += 9) { const p = w.line[k], q = w.line[k + 1], L = Math.hypot(q.x - p.x, q.z - p.z), nx = -(q.z - p.z) / L, nz = (q.x - p.x) / L, s = r() < 0.5 ? 1 : -1, P = [p, q].map((v) => ({ x: v.x + nx * s * (wide + 1.6), z: v.z + nz * s * (wide + 1.6) })); if (P.every((v) => clear(v.x, v.z, 1) && toRoad(v.x, v.z) > 3)) walls.push({ pts: P, h: 0.45 }); }
  // (a main street has the town's own tree, where that is one you can walk under: `avenue` if it isn't;
  // each side street has its own kind from end to end, and no two beside each other the same)
  const rowOf = (s) => { const up = Math.abs(s.b.x - s.a.x) < Math.abs(s.b.z - s.a.z), i = Math.round((up ? s.a.x : s.a.z) / C) + 40, k = Math.floor(rng(n * 31 + 6)() * look.rows.length); return look.rows[(i * (up ? 1 : 2) + k + (up ? 0 : 3)) % look.rows.length]; };
  for (const s of segs) if (!s.bridge) { const L = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z), ex = (s.b.x - s.a.x) / L, ez = (s.b.z - s.a.z) / L; for (let d = 9; d < L - 9; d += 13) for (const k of [-1, 1]) if (r() < 0.62) { const x = s.a.x + ex * d - ez * k * (s.w + 1.1), z = s.a.z + ez * d + ex * k * (s.w + 1.1); if (toDitch(x, z) > 2.2 && segs.every((o) => o === s || Math.min(Math.hypot(o.a.x - x, o.a.z - z), Math.hypot(o.b.x - x, o.b.z - z)) > 8) && !inPark(x, z, 3)) trees.push({ x, z, g: s.main ? look.avenue || look.trees[0] : rowOf(s), street: true }); } }
  for (let k = 0; k < 900 && trees.length < 420; k++) { const x = (r() - 0.5) * 2 * R, z = (r() - 0.5) * 2 * R; if (clear(x, z, 2.4) && toRoad(x, z) > 4 && !trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5)) trees.push({ x, z, g: pick(look.trees) }); }
  // (a playground or a court has its corner of the green to itself)
  const corners = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const t = here(i, j); if (t && (road(t.sides[0]) || road(t.sides[2])) && (road(t.sides[1]) || road(t.sides[3]))) corners.push({ x: mid(i), z: mid(j) }); }
  const land = { squares, houses: taken, toRoad, toDitch, corners, shut: (x, z, m) => inPark(x, z, m + 3) || walls.some((w) => nearWay(w, x, z, m)) || squares.some((q) => q.kind !== 'green' && Math.max(Math.abs(x - q.x), Math.abs(z - q.z)) < 15) }, { walks, drives, gone } = townWays(land, (h) => buildings[h].tags.building !== 'retail'); for (const h of gone.sort((a, b) => b - a)) { buildings.splice(h, 1); taken.splice(h, 1); }
  paths.push(...walks);
  const homes = homeDrives({ gaps, houses: taken, toRoad, toDitch, corners, ways: [...walks, ...drives], n });
  // a garage at the end of half the drives, in the colors of its house (after the houses, so those keep their numbers)
  const lanes = [...walks, ...drives], allWays = [...lanes, ...homes];
  const sheltered = garages({ homes, houses: taken.slice(), n, free: (x0, x1, z0, z1) => { if (x1 > -NEW.park.x - 4 && x0 < NEW.park.x + 4 && z1 > -NEW.park.z - 4 && z0 < NEW.park.z + 4) return false; for (const x of [x0, (x0 + x1) / 2, x1]) for (const z of [z0, (z0 + z1) / 2, z1]) if (toDitch(x, z) < 2.4 || toRoad(x, z) < SIDEWALK_W + 1 || lanes.some((w) => nearWay(w, x, z, w.hw + 0.6)) || walls.some((w) => nearWay(w, x, z, 0.8)) || squares.some((q) => Math.max(Math.abs(x - q.x), Math.abs(z - q.z)) < 20)) return false; return true; } });
  for (const g of sheltered) { const h = buildings[g.house], pitched = h.tags['roof:shape'] === 'gabled' && g.pitched; buildings.push({ pts: rect(...g.box), h: pitched ? GARAGE.gable : GARAGE.h, tags: { building: 'garage', 'building:colour': h.tags['building:colour'], 'roof:shape': pitched ? 'gabled' : 'flat' } }); taken.push(g.box); }
  const shade = trees.filter((t) => !squares.some((q) => (q.big && onIt(q.big, t.x, t.z, 1.6)) || (q.kind === 'cars' && Math.max(Math.abs(t.x - q.x), Math.abs(t.z - q.z)) < LOT.half + 0.8)) && !allWays.some((w) => nearWay(w, t.x, t.z, w.hw + 0.8)) && !sheltered.some(({ box: b }) => t.x > b[0] - 1.6 && t.x < b[1] + 1.6 && t.z > b[2] - 1.6 && t.z < b[3] + 1.6));
  const plan = { sheltered, n, name, look, grid, roads, streets: bendStreets(roads), bridges, buildings, walls, trees: shade, paths, drives, homes, boxes, rails, ramps, squares, ditches, toDitch, toRoad, wide }; plans.clear(); plans.set(n, plan); return plan;
}

function elements(plan, frame) {
  let id = 8100000; const geo = (p) => frame.toGeo(p.x, p.z), way = (pts, tags) => ({ type: 'way', id: id++, tags, geometry: pts.map(geo) });
  return [
    ...plan.streets.map((q) => way(q.pts, { ...q.tags, name: q.name, width: String(q.width), surface: 'asphalt' })), ...plan.bridges.map((q) => way(q.pts, { ...q.tags, name: q.name, width: String(q.width) })), ...plan.buildings.map((q) => way([...q.pts, q.pts[0]], { ...q.tags, height: String(q.h) })),
    ...plan.walls.map((q) => way(q.pts, { barrier: 'retaining_wall', height: String(q.h) })), ...plan.trees.map((q) => ({ type: 'node', id: id++, tags: { natural: 'tree', genus: q.g }, ...geo(q) })),
  ];
}

// Past the edge: the land rolls a little, with more houses, and hills behind them (madeland.js)
const wave = (x, z) => Math.sin(x / 103 + 0.4) * Math.sin(z / 89) + 0.4 * Math.sin(x / 47 - z / 61);
export const newFar = (x, z) => { const t = Math.max(0, Math.min(1, (Math.hypot(x, z) - NEW.radius) / 240)); return t * t * (3 - 2 * t) * 2.4 * wave(x, z); };
// the roads that go on past the edge, as far as they are painted: [[a, b]]
const roadsOut = (plan, R) => [[{ x: mid(plan.grid.column), z: -NEW.radius }, { x: mid(plan.grid.column), z: -R }], [{ x: mid(plan.grid.column), z: NEW.radius }, { x: mid(plan.grid.column), z: R }], ...plan.roads.flatMap((q) => [q.pts[0], q.pts.at(-1)].flatMap((p) => { const L = Math.hypot(p.x, p.z), down = Math.abs(q.pts[0].x - q.pts.at(-1).x) < 0.01; return L > NEW.radius - 8 && !(down && Math.abs(p.x - mid(plan.grid.column)) < 1) ? [[p, down ? { x: p.x, z: p.z + Math.sign(p.z) * (520 - L * 0.5) } : { x: p.x + Math.sign(p.x) * (520 - L * 0.5), z: p.z }]] : []; }))];
function farHouses(plan, R) {
  const r = rng(plan.n * 13 + 3), out = []; let id = 8700000;
  for (let i = 0; i < 1400 && out.length < 260; i++) { const a = r() * 6.283, d = NEW.radius + 22 + (R * 0.7 - NEW.radius) * Math.sqrt(r()) * r(), x = Math.round(Math.cos(a) * d / 23) * 23, z = Math.round(Math.sin(a) * d / 23) * 23, w = 9 + 4 * r(), l = 9 + 6 * r(), pts = rect(x - w / 2, x + w / 2, z - l / 2, z + l / 2); if (Math.hypot(x, z) + 16 > R || pts.some((p) => Math.hypot(p.x, p.z) < NEW.radius + 8) || Math.abs(x - mid(plan.grid.column)) < 16 || out.some((q) => Math.abs(q.cx - x) < 20 && Math.abs(q.cz - z) < 20)) continue; const h = 3.8 + 3.4 * Math.floor(r() * 2); const colour = plan.look.house[Math.floor(r() * plan.look.house.length)]; out.push({ id: id++, pts, h, h0: 0, own: true, colour, cx: x, cz: z, tags: { building: 'house', 'building:colour': colour, 'roof:shape': 'gabled', height: String(h) } }); }
  const roads = roadsOut(plan, R); return { buildings: out, trees: farWoods({ n: plan.n, look: plan.look.id, near: NEW.radius, R, houses: out, fields: fieldsOf(plan.n, hash), roads }), roads };
}

// ---- the pictures of the ground ----
const GREENS = ['rgba(86,104,52,.45)', 'rgba(118,126,70,.35)', 'rgba(70,92,46,.4)', 'rgba(134,128,82,.25)'];
function paint(plan, canvas, n = 2048) {
  const half = NEW.radius + 12, S = sheet(half, n, canvas), { g, k, at, poly, line } = S; g.fillStyle = plan.look.ground; g.fillRect(0, 0, n, n); S.blobs(2400, 1.5, 8, GREENS, 7 + plan.n); S.blobs(2600, 0.3, 0.9, ['rgba(60,78,38,.4)', 'rgba(140,134,84,.35)'], 19 + plan.n);
  for (const q of plan.squares) if (q.kind === 'plaza') { poly(rect(q.x - 20, q.x + 20, q.z - 20, q.z + 20), '#b3ada1'); g.strokeStyle = 'rgba(90,84,76,.35)'; g.lineWidth = 0.08 * k; for (let v = -20; v <= 20; v += 4) { line([{ x: q.x + v, z: q.z - 20 }, { x: q.x + v, z: q.z + 20 }], 0.1, 'rgba(90,84,76,.35)'); line([{ x: q.x - 20, z: q.z + v }, { x: q.x + 20, z: q.z + v }], 0.1, 'rgba(90,84,76,.35)'); } } else if (q.kind === 'cars') { poly(rect(q.x - 19, q.x + 19, q.z - 19, q.z + 19), '#5f5d5a'); for (const b of bays(q, plan.drives)) for (const s of [-1, 1]) line([{ x: b.x + s * LOT.bay / 2, z: b.z - LOT.long / 2 }, { x: b.x + s * LOT.bay / 2, z: b.z + LOT.long / 2 }], 0.12, 'rgba(226,222,210,.8)'); for (const w of plan.drives) if (w.square === q) line(w.pts, 2 * w.hw, '#5f5d5a'); } else if (q.kind === 'tower') poly(rect(q.x - 18, q.x + 18, q.z - 16, q.z + 16), '#a9a498');
  for (const f of plan.ditches) { line(f.line, 2 * (plan.wide + 1.2), '#a7a296'); line(f.line, 2 * (f.wide - 2.4), '#918a7e'); line(f.line, 2 * (f.half + 1.5), '#7c766c'); }
  poly(rect(-NEW.park.x - 3, NEW.park.x + 3, -NEW.park.z - 3, NEW.park.z + 3), '#b1aa9c');
  for (const q of plan.paths) line(q.pts, 2 * q.hw, '#b7ac98'); for (const q of plan.homes) line(q.pts, 2 * q.hw, hash(q.pts[0].x, q.pts[0].z) < 0.3 ? '#6b6864' : '#aea699'); for (const q of plan.streets) line(q.pts, q.width + 2 * SIDEWALK_W, '#aaa598'); for (const q of plan.streets) line(q.pts, q.width, '#53524f');
  for (const b of plan.buildings) { const [p, , q] = b.pts, h = hash(p.z, p.x), house = b.tags.building === 'house'; poly(b.pts, house ? ['#6d6660', '#7d7268', '#5f6163', '#84705e'][Math.floor(h * 4)] : ['#c9c4b8', '#aaa59b', '#b9b0a2', '#8f8c86'][Math.floor(h * 4)]); }
  return S.imagery;
}
function paintFar(plan, far, canvas, R, n = 1024) {
  const S = sheet(R + 4, n, canvas), { g, poly, line } = S; g.fillStyle = plan.look.ground; g.fillRect(0, 0, n, n); S.blobs(1300, 12, 60, GREENS, 5 + plan.n);
  for (const f of fieldsOf(plan.n, hash)) poly(rect(f.x - f.w, f.x + f.w, f.z - f.d, f.z + f.d), ['rgba(150,142,84,.45)', 'rgba(96,116,56,.5)', 'rgba(172,158,104,.4)'][f.i % 3]);
  line([{ x: mid(plan.grid.column), z: -R }, { x: mid(plan.grid.column), z: R }], 12, '#5b5955'); for (const q of far.roads.slice(2)) line(q, 7, '#66635d');
  for (const b of far.buildings) { poly(rect(b.cx - 11, b.cx + 11, b.cz - 11, b.cz + 11), 'rgba(110,130,66,.6)'); poly(b.pts, '#7d7268'); }
  return S.imagery;
}

// a yard may take the edge of a green, but nothing of a plaza or the shops' car park
export const SHARED = { green: 15, plaza: 21, cars: 20, tower: 21 };
/** Town number n, in the shape loadPlace gives a real place (hilltown.js buildTown) */
export const buildNew = (n) => ({ canvas = null, far = NEW.far, pixels = 2048 } = {}) => {
  const plan = townPlan(n), L = plan.look, frame = makeFrame(L.lat, L.lon, 0), geo = (p) => frame.toGeo(p.x, p.z), { x, z } = NEW.park, blurb = `Town number ${n}. A new one every day, the same for everybody: ditches, plazas and streets nobody has skated before.`;
  const lvl = assembleLevel({ id: townId(n), name: plan.name, lat: L.lat, lon: L.lon, ring: rect(-x, x, -z, z).map(geo), parkTags: { leisure: 'pitch', sport: 'skateboard', name: plan.name, lit: 'yes' }, around: elements(plan, frame), terrain: null, lidar: null, radius: NEW.radius, carve: plan.ditches, ways: [...plan.drives, ...plan.homes], parked: [...plan.squares.flatMap((q) => (q.kind === 'cars' ? lotCars(q, plan.drives, n) : [])), ...plan.homes.flatMap((q) => (q.car ? [q.car] : []))] }), { world, spot } = lvl;
  for (const f of [...plan.boxes, ...plan.ramps]) world.add(f); world.addRails(plan.rails); world.addRails(plan.boxes.flatMap((f) => (f.x1 - f.x0 > f.z1 - f.z0 ? [f.z0, f.z1].map((q) => ({ kind: 'ledge', pts: [[f.x0 + 0.08, f.h, q], [f.x1 - 0.08, f.h, q]] })) : [f.x0, f.x1].map((q) => ({ kind: 'ledge', pts: [[q, f.h, f.z0 + 0.08], [q, f.h, f.z1 - 0.08]] })))));
  for (const b of lvl.buildings) if (b.kind === 'garage') { let x = 0, z = 0; for (const p of b.pts) { x += p.x / b.pts.length; z += p.z / b.pts.length; } const g = plan.sheltered.find(({ box: q }) => x > q[0] && x < q[1] && z > q[2] && z < q[3]); if (g) b.face = g.face; }      // (its door looks down its drive)
  world.far = newFar; const dressing = lvl.dress([], [...plan.paths, ...plan.drives, ...plan.homes], plan.squares.map((q) => ({ x: q.x, z: q.z, r: SHARED[q.kind] || 21 })), (items) => townGreens(plan, { items, trees: lvl.trees, keep: [...lvl.lamps, ...lvl.cars].map((q) => ({ x: q.x, z: q.z, r: 2.6 })), ok: (x, z) => plan.toDitch(x, z) > 2.2 && Math.abs(world.height(x, z)) < 0.06 })); spot.kind = 'Town of the day'; spot.blurb = blurb;
  const trees = lvl.trees.map((p) => ({ x: p.x, z: p.z, r: 2.4, sp: p.sp, h: p.h, habit: p.habit, fixed: p.fixed })), out = farHouses(plan, far);
  return {
    ...lvl, trees, signs: [], dressing, name: plan.name, notes: [blurb], imagery: canvas ? paint(plan, canvas, pixels) : null, later: null, surroundP: null, view: 'none', clear: 1.3, course: { plan: () => ditchRace(plan), words: 'along the ditch, under the bridges' },
    surround: { R: far, buildings: out.buildings, trees: out.trees, roads: out.roads, imagery: canvas ? paintFar(plan, out, canvas, far) : null, water: null, paths: plan.paths.map((q) => ({ ...q, soft: false, bike: false })) },
  };
};
