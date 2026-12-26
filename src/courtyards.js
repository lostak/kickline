// What people have put behind the buildings of the app's city, on the lawns and brick courts of its blocks (lots.js): picnic tables, benches,
// a playground, a basketball court, beds where the neighbors grow things, dumpsters at the back walls. Every square of the grid
// gets one of these, or nothing, by its number, so it is the same for everyone. Drawn and bumped into like the things on the sidewalks
// (dressing.js KIT, dressview.js). No DOM, no three (tests/courtyards.accuracy.test.js).
import { APRON, SPOT_EDGE } from './lots.js';
import { KIT } from './dressing.js';
import { backDoorAt } from './facade.js';
import { SIDEWALK_W } from './streets.js';

export const COURT = { w: 14, d: 10.6, line: 0.07, key: [4.9, 5.8], arc: 6.6, ring: 1.35 };      // m: half a basketball court; ring: how far its ring hangs in from the end line
export const CHIPS = { w: 10.4, d: 7 };                                                          // the bed of wood chips under a playground
// a dumpster doesn't stand in front of the way out (facade.js): s, metres from the wall's middle, moves to the nearer side of it
const besideDoor = (b, side, along, s, half) => {
  const turn = side === 0 || side === 3 ? 1 : -1, door = turn * (backDoorAt(b.id, along) - along / 2), need = half + 1.35, end = along / 2 - half - 0.3;
  if (Math.abs(s - door) >= need) return s;
  const spots = [door - need, door + need].filter((q) => Math.abs(q) <= end).sort((p, q) => Math.abs(p - s) - Math.abs(q - s)); return spots.length ? spots[0] : null;
};
export const SHARE = { hoop: 0.6, play: 0.13, grow: 0.27, picnic: 0.55, seats: 0.74, dumpster: 0.8 };      // hoop: of the brick courts; then of the lawns, each up to its number; dumpster: of the buildings that aren't shops
// Squares (lots.js, column:row) the story's people stand on, ride over or draw on: they stay open. (tests/storyride, story and chalk say so if one is missing)
export const CLEAR = new Set(['-7:2', '-6:0', '-6:2', '-5:4', '-3:2', '-2:-1', '-2:0', '-2:1', '0:1', '7:-7', '7:-5', '7:-1']);
const TRUNK = 1.1, GAP = 0.3, MORE = 0.8;      // m kept clear around a tree; between a back wall and what stands at it; around everything else

const dice = (i, j, k) => { let h = Math.imul(i + 419, 374761393) ^ Math.imul(j + 263, 668265263) ^ Math.imul(k + 71, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/**
 * parcels: lots.js, or { i, j, x0, x1, z0, z1, wants: ['play', …], tries, at: { x, z, turn } to try first for the big thing } with what to put there, one after the other; buildings: [{ x, z, sx, sz, kind }]; spots, pockets: [{ bounds }]; keep: [{ x, z, r }], what stands there already; ok(x, z): may something stand here. Returns items for
 * dressing.js: [{ t, x, z, yaw, k, w?, d? }]. Everything stands square to the grid, so it is all rectangles.
 */
export function courtyards({ parcels = [], buildings = [], roads = [], spots = [], pockets = [], trees = [], keep = [], size = 250, ok = null } = {}) {
  const out = [], street = [];
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], m = r.hw + SIDEWALK_W + MORE; street.push([Math.min(a.x, b.x) - m, Math.max(a.x, b.x) + m, Math.min(a.z, b.z) - m, Math.max(a.z, b.z) + m]); }
  const grown = ({ bounds: b }, m) => [b[0] - m, b[1] + m, b[2] - m, b[3] + m], wall = (b, m) => [b.x - b.sx / 2 - m, b.x + b.sx / 2 + m, b.z - b.sz / 2 - m, b.z + b.sz / 2 + m];
  const fixed = [...street, ...spots.map((s) => grown(s, SPOT_EDGE + MORE)), ...pockets.map((s) => grown(s, 2.5))], walls = buildings.map((b) => wall(b, APRON + 0.3)), hit = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];
  const round = [...trees.map((t) => ({ x: t.x, z: t.z, r: TRUNK })), ...keep], off = (a, q) => Math.hypot(Math.max(a[0] - q.x, 0, q.x - a[1]), Math.max(a[2] - q.z, 0, q.z - a[3])) >= q.r;
  const near = (a, list) => list.filter((b) => hit(a, b)), area = (x, z, w, d) => [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
  // a thing put down: at (x, z), turned by quarter turns
  const put = (t, x, z, turn, k, more = {}) => out.push({ t, x, z, yaw: turn * Math.PI / 2, k, back: `${now}`, ...more });

  let now = ''; for (const p of parcels) {
    now = `${p.i}:${p.j}`; if (!p.wants && (p.kind === 'lot' || CLEAR.has(now))) continue;
    const whole = [p.x0 + 1.1, p.x1 - 1.1, p.z0 + 1.1, p.z1 - 1.1]; if (whole[0] < -size + 5 || whole[1] > size - 5 || whole[2] < -size + 5 || whole[3] > size - 5) continue;
    const D = (k) => dice(p.i, p.j, k), roll = D(1), wants = p.wants || [p.kind === 'court' ? (roll < SHARE.hoop ? 'hoop' : roll < 0.85 ? 'seats' : '') : ['play', 'grow', 'picnic', 'seats'].find((s) => roll < SHARE[s]) || '']; if (!wants[0]) continue;
    const solid = [...near(whole, fixed), ...near(whole, walls)], stand = round.filter((q) => q.x > p.x0 - 3 && q.x < p.x1 + 3 && q.z > p.z0 - 3 && q.z < p.z1 + 3), mine = [];
    const free = (a) => a[0] >= whole[0] && a[1] <= whole[1] && a[2] >= whole[2] && a[3] <= whole[3] && !solid.some((b) => hit(a, b)) && !mine.some((b) => hit(a, b)) && stand.every((q) => off(a, q)) && (!ok || [[a[0], a[2]], [a[1], a[2]], [a[0], a[3]], [a[1], a[3]], [(a[0] + a[1]) / 2, (a[2] + a[3]) / 2]].every((q) => ok(...q)));
    // room for w by d (across, along): the first of `tries` places that is free, either way round. Returns { x, z, turn }
    const room = (w, d, salt, tries = 8, turns = 2) => {
      if (p.tries) tries = p.tries; if (p.at && salt === 2) { const { x, z, turn } = p.at, A = turn % 2 ? area(x, z, d, w) : area(x, z, w, d); if (free(A)) { mine.push([A[0] - 0.9, A[1] + 0.9, A[2] - 0.9, A[3] + 0.9]); return p.at; } }
      for (let i = 0; i < tries; i++) for (let s = 0; s < turns; s++) {
        const turn = (Math.floor(D(salt + 50) * 4) + s) % 4, [a, b] = turn % 2 ? [d, w] : [w, d], u = whole[1] - whole[0] - a, v = whole[3] - whole[2] - b; if (u < 0 || v < 0) continue;
        const x = whole[0] + a / 2 + u * D(salt + i * 2), z = whole[2] + b / 2 + v * D(salt + i * 2 + 1), A = area(x, z, a, b); if (!free(A)) continue;
        mine.push([A[0] - 0.9, A[1] + 0.9, A[2] - 0.9, A[3] + 0.9]); return { x, z, turn };
      }
      return null;
    };
    // (a, b) of a place found, in the city's own axes: a across, b out
    const at = (q, a, b) => { const c = Math.cos(q.turn * Math.PI / 2), s = Math.sin(q.turn * Math.PI / 2); return [q.x + a * c + b * s, q.z - a * s + b * c]; };
    for (const what of wants) if (what === 'hoop') {
      const q = room(COURT.w, COURT.d, 2, 14); if (q) { put('court', q.x, q.z, q.turn, D(3), { w: COURT.w, d: COURT.d }); put('hoop', ...at(q, 0, 0.35 - COURT.d / 2), q.turn, D(4)); const b = room(KIT.bench.w, KIT.bench.d, 70); if (b) put('bench', b.x, b.z, b.turn, D(5)); }
    } else if (what === 'play') {
      const q = room(CHIPS.w, CHIPS.d, 2, 14); if (q) { put('chips', q.x, q.z, q.turn, D(3), { w: CHIPS.w, d: CHIPS.d }); put('swings', ...at(q, -2.75, 0), q.turn, D(4)); put('slide', ...at(q, 3, 0), q.turn, D(5)); for (const i of [0, 1]) { const b = room(KIT.bench.w, KIT.bench.d, 70 + i * 20); if (b) put('bench', b.x, b.z, b.turn, D(6 + i)); } }
    } else if (what === 'grow') {
      const n = roll < 0.2 ? 3 : 2, q = room(2 * KIT.grow.w + 1.4, n * (KIT.grow.d + 1.2) + 2.4, 2, 14); if (!q) continue;
      const deep = n * (KIT.grow.d + 1.2) + 2.4; for (let i = 0; i < n; i++) for (const s of [-1, 1]) put('grow', ...at(q, s * (KIT.grow.w / 2 + 0.7), (i + 0.5) * (KIT.grow.d + 1.2) + 2.4 - deep / 2), q.turn, D(10 + i * 2 + (s > 0 ? 1 : 0)));
      put('shed', ...at(q, D(7) < 0.5 ? -1.2 : 1.2, KIT.shed.d / 2 - deep / 2), q.turn, D(8));
    } else if (what === 'picnic') { for (let i = 0, n = 2 + Math.floor(D(6) * 2.9); i < n; i++) { const q = room(KIT.picnic.w + 1, KIT.picnic.d + 1, 100 + i * 20); if (q) put('picnic', q.x, q.z, q.turn, D(20 + i)); } }
    else for (let i = 0; i < 3; i++) {
      // along the path around the square, looking over it at the green
      const side = Math.floor(D(30 + i) * 4), [w, d] = side % 2 ? [KIT.bench.d, KIT.bench.w] : [KIT.bench.w, KIT.bench.d], s = 0.12 + 0.76 * D(40 + i), x = side === 1 ? whole[1] - w / 2 : side === 3 ? whole[0] + w / 2 : whole[0] + s * (whole[1] - whole[0]), z = side === 0 ? whole[3] - d / 2 : side === 2 ? whole[2] + d / 2 : whole[2] + s * (whole[3] - whole[2]), A = area(x, z, w, d);
      if (free(A)) { mine.push(A); put(D(45 + i) < 0.7 ? 'bench' : 'planter', x, z, side, D(50 + i)); }
    }
  }

  // dumpsters: at a wall with no street in front of it (not a shop's: those have windows all round)
  buildings.forEach((b, i) => {
    now = `b${b.id ?? i}`;
    if (b.kind === 'shop' || dice(i, 5, 9) >= SHARE.dumpster) return; const K = KIT.dumpster;
    for (let n = 0; n < 4; n++) {
      const side = (Math.floor(dice(i, 6, 9) * 4) + n) % 4, along = side % 2 ? b.sz : b.sx, s = besideDoor(b, side, along, (dice(i, 7, n) - 0.5) * (along - K.w - 2), K.w / 2); if (along < K.w + 3 || s === null) continue;
      const deep = K.d / 2 + GAP, x = side === 1 ? b.x + b.sx / 2 + deep : side === 3 ? b.x - b.sx / 2 - deep : b.x + s, z = side === 0 ? b.z + b.sz / 2 + deep : side === 2 ? b.z - b.sz / 2 - deep : b.z + s, [w, d] = side % 2 ? [K.d, K.w] : [K.w, K.d], A = area(x, z, w, d);
      if (Math.abs(x) > size - 6 || Math.abs(z) > size - 6) continue;
      // the strip in front of it, 9 m deep, has to be a yard's, with no other house in it
      const N = [[0, 1], [1, 0], [0, -1], [-1, 0]][side], open = area(x + N[0] * 4, z + N[1] * 4, side % 2 ? 9 : 3, side % 2 ? 3 : 9);
      if (street.some((r) => hit(open, r)) || fixed.some((r) => hit(A, r)) || buildings.some((o) => hit(o === b ? A : open, wall(o, 0))) || !round.every((q) => off(A, q)) || out.some((o) => Math.abs(o.x - x) < 5 && Math.abs(o.z - z) < 5)) continue;
      put('dumpster', x, z, side, dice(i, 8, 9)); break;
    }
  });
  return out;
}
