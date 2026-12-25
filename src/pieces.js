// Build your own spot: ledges, bars, kickers, a quarter pipe... put down wherever you like, at any park on Earth.
// What there is to put down, where it may stand, what the board meets, and the short text a spot travels as (a link,
// a party, this phone's memory). A piece is { k, x, z, yaw }: yaw is the way you ride it, like a rider's. Pure
// (tests/pieces.accuracy.test.js); pieceview.js draws them and make.js is the building itself.
import { Pocket } from './pocketspots.js';
import { polyFeature, turned, quarter } from './world.js';

export const MAX = 30, MAX_ALL = 60;                 // pieces one skater can have at a place; and everybody's together
export const SNAP = 0.25, TURNS = 24;                // m between places; ways to turn one (15 degrees apart)
const FAR = 600;                                     // m from the middle of a place that a piece can be written down at
const ROOM = { spread: 0.32, rider: 0.55, deep: -0.12 };   // the most the ground may rise and fall under one, m; the space round your feet; and a pool is no place for one

// Each in its own frame: u along the ride, v across, middle at (0, 0), on flat ground.
const K = (id, name, size, build) => ({ id, name, size, build });
export const KIT = [
  K('ledge', 'Ledge', [-1.8, 1.8, -0.3, 0.3], (p) => p.block(-1.8, 1.8, -0.3, 0.3, 0.42, 'stone', 'u')),
  K('bar', 'Flat bar', [-2, 2, -0.2, 0.2], (p) => { p.rail('rail', [[-2, 0.4, 0], [2, 0.4, 0]]); for (const u of [-1.7, 1.7]) p.look.push({ t: 'foot', u, h: 0.4 }); }),
  K('kicker', 'Kicker', [-0.8, 0.8, -0.8, 0.8], (p) => p.bank(-0.8, 0.8, -0.8, 0.8, 0, 0.55, 'ply')),
  K('ramp', 'Launch ramp', [-1.5, 1.5, -1.4, 1.4], (p) => p.bank(-1.5, 1.5, -1.4, 1.4, 0, 1.2, 'ply')),
  K('quarter', 'Quarter pipe', [-1.55, 1.3, -1.8, 1.8], (p) => {
    // (nearly upright at the lip: any less and some speeds put you on the deck instead of back down)
    const q = quarter(-1.55, '+x', -1.8, 1.8, 1.9, 1.6, 0.95), c = q.features[0], lip = c.start + c.L;
    p.features.push(c); p.look.push({ t: 'curve', q: c }); p.block(lip, lip + 0.95, -1.8, 1.8, 1.6, 'ply'); p.rail('coping', q.rails[0].pts.map(([u, y, v]) => [u, y, v]));
  }),
  K('pad', 'Manual pad', [-1.8, 1.8, -1.1, 1.1], (p) => p.block(-1.8, 1.8, -1.1, 1.1, 0.2, 'ply', 'u')),
  K('funbox', 'Funbox', [-4, 4, -1.2, 1.2], (p) => p.bank(-4, -1.5, -1.2, 1.2, 0, 0.75, 'ply').block(-1.5, 1.5, -1.2, 1.2, 0.75, 'ply', 'u').bank(1.5, 4, -1.2, 1.2, 0.75, 0, 'ply')),
  K('stairs', 'Five stairs', [-6, 2.8, -1.6, 1.6], (p) => { p.bank(-6, -3.2, -1.6, 1.6, 0, 0.9, 'ply').block(-3.2, 0, -1.6, 1.6, 0.9, 'slab'); p.stairs(0, -1.6, 1.6, 0.9, 5, { hubba: false }); for (const u of [-0.7, 0]) p.look.push({ t: 'foot', u, h: 1.76, y0: 0.9 }); for (const u of [1.98, 2.7]) p.look.push({ t: 'foot', u, h: 0.86 }); }),
  K('rainbow', 'Rainbow rail', [-2.2, 2.2, -0.2, 0.2], (p) => { const n = 12; p.rail('rail', Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [-2.2 + 4.4 * t, 0.24 + 0.52 * Math.sin(Math.PI * t), 0]; })); for (const u of [-2.1, 2.1]) p.look.push({ t: 'foot', u, h: 0.27 }); p.look.push({ t: 'foot', u: 0, h: 0.76 }); }),
  K('bench', 'Bench', [-1, 1, -0.24, 0.24], (p) => p.bench(0, 0)),
  K('table', 'Picnic table', [-0.95, 0.95, -0.86, 0.86], (p) => p.table(0, 0)),
  K('barrier', 'Barrier', [-1.3, 1.3, -0.2, 0.2], (p) => p.block(-1.3, 1.3, -0.2, 0.2, 0.8, 'stone', 'u').as('barrier')),
  K('wall', 'Wall', [-1.8, 1.8, -0.14, 0.14], (p) => p.block(-1.8, 1.8, -0.14, 0.14, 2.3, 'brick')),
];
export const kitById = (id) => KIT.find((k) => k.id === id) || null;
const made = new Map();
/** A piece as it stands in its own frame: a Pocket (features, rails, look). */
export function shapeOf(id) { if (!made.has(id)) { const k = kitById(id), p = new Pocket(k.id, k.name, '', 0, 0, 0, k.size); k.build(p); made.set(id, p); } return made.get(id); }

// ---- where one stands ----
export const angOf = (p) => Math.PI / 2 - p.yaw;       // the angle its u axis makes with x
export function atPiece(p, u, v) { const a = angOf(p), c = Math.cos(a), s = Math.sin(a); return [p.x + u * c - v * s, p.z + u * s + v * c]; }
export function inPiece(p, x, z) { const a = angOf(p), c = Math.cos(a), s = Math.sin(a), dx = x - p.x, dz = z - p.z; return [dx * c + dz * s, -dx * s + dz * c]; }
/** One exactly on the grid it is written down in: 25 cm and 15 degrees. */
export function snap(p) { const T = (Math.PI * 2) / TURNS; return { k: p.k, x: Math.round(p.x / SNAP) * SNAP || 0, z: Math.round(p.z / SNAP) * SNAP || 0, yaw: ((((Math.round(p.yaw / T) % TURNS) + TURNS) % TURNS) * T) }; }
/** How far a point is from the edge of a piece, m (0 on it). */
export function offPiece(p, x, z) { const [u, v] = inPiece(p, x, z), [a, b, c, d] = kitById(p.k).size; return Math.hypot(Math.max(a - u, 0, u - b), Math.max(c - v, 0, v - d)); }

/** The ground under one: { lift, spread, low }: what it stands on (over the bare ground), how uneven that is, and its lowest. */
export function footing(world, p) {
  const [a, b, c, d] = kitById(p.k).size, nu = Math.max(2, Math.ceil((b - a) / 0.25)), nv = Math.max(2, Math.ceil((d - c) / 0.25)), hs = []; let lo = Infinity, hi = -Infinity;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, z] = atPiece(p, a + ((b - a) * i) / nu, c + ((d - c) * j) / nv), h = world.height(x, z) - (world.base ? world.base(x, z) : 0); hs.push(h); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  hs.sort((m, n) => m - n); return { lift: hs[hs.length >> 1], spread: hi - lo, low: lo };
}
/** Why one can't go there, in words, or ''. rider: { x, z }; road(x, z): do cars drive there; water(x, z) as the world has it; mine: how many you have. */
export function whyNot(world, p, { rider = null, road = null, mine = 0, all = 0 } = {}) {
  if (mine >= MAX || all >= MAX_ALL) return `That's all ${mine >= MAX ? MAX : MAX_ALL}. Take one away first`;
  const [a, b, c, d] = kitById(p.k).size, lim = Math.min(FAR, world.size || FAR) - 4;
  const spots = [[a, c], [a, d], [b, c], [b, d], [(a + b) / 2, (c + d) / 2]].map(([u, v]) => atPiece(p, u, v));
  if (spots.some(([x, z]) => (world.round ? Math.hypot(x, z) : Math.max(Math.abs(x), Math.abs(z))) > lim)) return 'Too close to the edge of the map';
  if (world.water && spots.some(([x, z]) => world.water(x, z) > -0.5)) return 'Not in the water';
  const f = footing(world, p);
  if (f.low < ROOM.deep) return 'Not in a pool';
  if (f.spread > ROOM.spread) return 'No room here';
  if (rider && offPiece(p, rider.x, rider.z) < ROOM.rider) return "You're standing here";
  if (road && spots.some(([x, z]) => road(x, z))) return 'Cars drive here';
  return '';
}

// ---- what the board meets ----
/** { features, rails, lift } of one piece in the world, as it is now. */
export function solidOf(world, p) {
  const S = shapeOf(p.k), a = angOf(p), lift = footing(world, p).lift, base = world.base || (() => 0), features = [], rails = [];
  for (const f of S.features) {
    if (f.type === 'poly') features.push(Object.assign(polyFeature(f.pts.map((q) => { const [x, z] = atPiece(p, q.x, q.z); return { x, z }; }), f.h + lift, 'spot'), f.thing ? { thing: f.thing } : null));
    else features.push({ ...turned(f, p.x, p.z, a), lift, street: true });
  }
  for (const r of S.rails) rails.push({ kind: r.kind, street: true, hidden: true, pts: r.pts.map(([u, y, v]) => { const [x, z] = atPiece(p, u, v); return [x, base(x, z) + lift + y, z]; }) });
  return { features, rails, lift };
}

/** Everybody's pieces, standing in a world. set(list) puts up what is new and takes down what is gone; the rest isn't touched. */
export class Yard {
  constructor(world) { this.world = world; this.up = []; }
  // (one standing on another is laid after it, so the order matters: from the first that differs, all of them again)
  set(list, again = false) {
    const key = (p) => writeOne(p); let same = 0;
    if (!again) while (same < list.length && same < this.up.length && key(list[same]) === this.up[same].key) same++;
    if (same === list.length && same === this.up.length) return false;
    const gone = this.up.splice(same); this.world.drop(gone.flatMap((u) => u.features)); this.world.dropRails(gone.flatMap((u) => u.rails));
    for (const p of list.slice(same)) { const s = solidOf(this.world, p); for (const f of s.features) this.world.add(f); this.up.push({ key: key(p), p, ...s }); if (s.rails.length) this.world.addRails(s.rails); }
    return true;
  }
  // something to walk round, for the people on the sidewalk (people.js around(): like a parked car)
  blocks() { return this.up.map(({ p }) => { const [a, b, c, d] = kitById(p.k).size, [x, z] = atPiece(p, (a + b) / 2, (c + d) / 2), g = angOf(p); return { x, z, dx: Math.cos(g), dz: Math.sin(g), len: b - a, wid: d - c, v: 0 }; }); }
}

// ---- a spot as text: seven letters each ----
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', AT = Math.round(FAR / SNAP);
const put = (n, len) => { let s = ''; for (let i = 0; i < len; i++) { s = ABC[n & 63] + s; n = Math.floor(n / 64); } return s; };
export function writeOne(p) { const q = snap(p), t = Math.round((q.yaw / (Math.PI * 2)) * TURNS) % TURNS, X = Math.round(q.x / SNAP) + AT, Z = Math.round(q.z / SNAP) + AT; return ABC[KIT.findIndex((k) => k.id === q.k)] + ABC[t] + put(X * (AT * 2 + 1) + Z, 5); }
export const write = (list) => list.map(writeOne).join('');
/** The pieces in a text; anything that isn't one is left out, and so is a second one in the same place. */
export function read(text, max = MAX) {
  const out = [], seen = new Set(), s = typeof text === 'string' ? text : '';
  for (let i = 0; i + 7 <= s.length && out.length < max; i += 7) {
    const w = s.slice(i, i + 7), d = [...w].map((c) => ABC.indexOf(c)); if (d.includes(-1) || seen.has(w) || !KIT[d[0]] || d[1] >= TURNS) continue;
    const n = d.slice(2).reduce((a, c) => a * 64 + c, 0), W = AT * 2 + 1, X = Math.floor(n / W), Z = n % W; if (X >= W) continue;
    seen.add(w); out.push({ k: KIT[d[0]].id, x: (X - AT) * SNAP, z: (Z - AT) * SNAP, yaw: (d[1] / TURNS) * Math.PI * 2 });
  }
  return out;
}
/** Everybody's in one list, the same on every phone: by who (id), each one's own order, no piece twice. */
export function together(lists) {
  const out = [], seen = new Set();
  for (const [, list] of [...lists].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) for (const p of list) { const k = writeOne(p); if (!seen.has(k) && out.length < MAX_ALL) { seen.add(k); out.push(p); } }
  return out;
}
