// Famous places skate like themselves. The map rarely says what stands in a park, so its layout is made up
// (parkgen.js), but nobody goes to MACBA for a half-pipe: a street plaza gets paving, a terrace with a stair set and
// out-ledges, long ledges, planters with trees; a bowl park gets the biggest pools its ground has room for.
// Pure (tests/plaza.accuracy.test.js). The pieces are the street spots' own (pocketspots.js), drawn by spotview.js.
import { Pocket } from './pocketspots.js';
import { poolShape } from './world.js';
import { rng } from './daily.js';

// what a place is known for, by where it is
const KNOWN = [
  ['plaza', 41.3831, 2.1667],      // MACBA
  ['plaza', 34.03898, -118.45399], // Stoner Plaza
  ['plaza', -23.5480, -46.6450],   // Praça Roosevelt
  ['plaza', 50.0974, 14.4367],     // Štvanice
  ['plaza', 51.9170, 4.4740],      // Westblaak
  ['plaza', 51.5066, -0.1166],     // Southbank
  ['bowls', 45.5231, -122.6644],   // Burnside
  ['bowls', 39.89873, -75.18008],  // FDR
  ['bowls', 47.57584, -122.33941], // Marginal Way
  ['bowls', 47.67046, -122.38565], // Ballard
  ['bowls', 44.98237, -124.00354],  // Lincoln City
  ['bowls', 49.31133, -123.03425], // Seylynn
  ['bowls', 30.32358, -81.56481],  // Kona
  ['bowls', 55.88726, -3.51134],   // Livi
  ['bowls', 60.18576, 24.97389],   // Suvilahti
  ['bowls', 55.6141, 12.9784],     // Stapelbäddsparken
  ['bowls', 43.25385, 5.37537],    // Bowl du Prado
  ['bowls', -33.8912, 151.2768],   // Bondi
  ['bowls', -8.6500, 115.1340],    // Canggu
  ['bowls', 19.28289, -81.34552],  // Black Pearl
];
export function styleAt(lat, lon) {
  for (const [k, a, b] of KNOWN) if (Math.hypot((lat - a) * 111, (lon - b) * 111 * Math.cos((a * Math.PI) / 180)) < 0.6) return k;
  return null;
}

// How many metres of line a plaza needs before it is worth building
export const PLAZA_MIN = { w: 34, d: 6.2 };
// rect: the free ground, { cx, cz, w, d }, long side along x. Returns a Pocket with `gates` (a line through it) and
// `placed` (what stands where), or null where there is no room.
export function plaza(rect, seed = 1) {
  const { w: W, d: D } = rect; if (W < PLAZA_MIN.w || D < PLAZA_MIN.d) return null;
  const r = rng(seed), p = new Pocket('plaza', 'Plaza', '', rect.cx - rect.w / 2, rect.cz, 0, [0, W, -D / 2, D / 2]), top = D / 2; p.placed = [];
  const note = (kind, u, v) => { const [x, z] = p.at(u, v); p.placed.push({ kind, src: 'gen', x, z }); };
  p.pad(0, W, -top, top, r() < 0.5 ? 'slab' : 'paver');

  // the terrace: up a bank, along the top, down the stairs between two out-ledges, a bank at the far end to come back off
  const n = W < 44 ? 5 : W < 56 ? 6 : 7, h = +(n * 0.17).toFixed(2), run = h * 3.6, half = Math.min(2.4, top - 0.75), v0 = D < 12 ? -top + half + 0.15 : -top + half + 1.2;
  const up = 8, deck = up + run, us = Math.max(deck + 7, Math.min(W * 0.52, deck + 22)), stairs = half - 0.55;
  p.bank(up, deck, v0 - half, v0 + half, 0, h).block(deck, us, v0 - half, v0 + half, h, 'stone', 'u');
  const down = p.stairs(us, v0 - stairs, v0 + stairs, h, n, { rail: stairs > 1.3 }); note('ramp', (up + deck) / 2, v0); note('steps', us, v0);
  const end = W - 1.2; if (end - 3.6 - down > 9) { p.bank(end - 3.4, end, v0 - half, v0 + half, 0, 0.95).block(end, W, v0 - half, v0 + half, 0.95, 'stone'); }

  // then lane by lane across the rest: ledges, a manual pad, planters with trees, a flat bar, banks to a ledge
  const lane = (width, gap) => { const v = edge + gap + width / 2; if (v + width / 2 > top - 0.3) return null; edge = v + width / 2; return v; };
  let edge = v0 + half, v;
  if (D < 12) {
    // no more than a strip beside the terrace: a ledge along the far edge of it, in two lengths
    v = top - 0.55; if (v - 0.25 - edge > 0.9) for (const [a, b] of [[5, 5 + Math.min(11, W * 0.25)], [us + 1, Math.min(W - 6, us + 12)]]) { p.block(a, b, v - 0.25, v + 0.25, 0.42, 'stone', 'u'); note('ledge', (a + b) / 2, v); }
  }
  const order = ['ledges', 'square', 'bar', 'ledges', 'banks', 'square', 'bar', 'ledges'];
  if (D >= 12) for (const k of order) {
    if (k === 'ledges') {
      if ((v = lane(2.6, 2.6)) === null) break;
      let u = 7 + r() * 3; for (let i = 0; u < W - 12; i++) { const l = i % 2 ? 6 : 8 + Math.round(r() * 5); if (u + l > W - 6) break; if (i % 2) { p.block(u, u + l, v - 1.3, v + 1.3, 0.26, 'stone', 'all'); note('funbox', u + l / 2, v); } else { p.block(u, u + l, v - 0.3, v + 0.3, 0.42, 'stone', 'u'); note('ledge', u + l / 2, v); } u += l + 6 + r() * 2; }
    } else if (k === 'square') {
      if ((v = lane(2.6, 2.6)) === null) break;
      const m = Math.max(2, Math.floor((W - 12) / 13)); for (let i = 0; i < m; i++) { const u = 8 + ((W - 16) * (i + 0.5)) / m; p.planter(u - 1.3, u + 1.3, v - 1.3, v + 1.3, 0.48, true); note('ledge', u, v); if (i < m - 1) p.bench(u + (W - 16) / m / 2, v); }
    } else if (k === 'bar') {
      if ((v = lane(0.6, 2.6)) === null) break;
      const a = W * 0.24, b = a + 8; p.rail('rail', [[a, 0.45, v], [b, 0.45, v]]); note('rail', a + 4, v); if (W > 48) { p.rail('rail', [[b + 10, 0.55, v], [b + 18, 0.55, v]]); note('rail', b + 14, v); }
    } else if ((v = lane(7, 2.6)) !== null) {
      const u = W * 0.4; p.bank(u, u + 4, v - 3.5, v + 3.5, 0, 1.1, 'brick').block(u + 4, u + 7, v - 3.5, v + 3.5, 1.1, 'slab').bank(u + 7, u + 11, v - 3.5, v + 3.5, 1.1, 0, 'brick').block(u + 5.2, u + 5.8, v - 2.6, v + 2.6, 1.46, 'stone', '', 1.1);
      for (const q of [u + 5.2, u + 5.8]) p.rail('ledge', [[q, 1.46, v - 2.5], [q, 1.46, v + 2.5]]); note('ramp', u + 2, v); note('ledge', u + 5.5, v);
    }
  }
  const G = [[up - 1.5, v0], [(deck + us) / 2, v0], [Math.min(down + 4.5, W - 3), v0]].map(([u, q]) => p.at(u, q));
  p.gates = G; p.start = { x: p.at(1.6, v0)[0], z: p.at(1.6, v0)[1], yaw: Math.PI / 2, speed: 2 };
  return p;
}

// Pools for a bowl park, the biggest first, side by side along the ground: [{ kind, x, z, size, rot }] for poolShape
const POOLS = ['kidney', 'clover', 'keyhole', 'deathbox'];
export function bowlPlan(rect, seed = 1) {
  const r = rng(seed ^ 0x9e37), out = [], X1 = rect.cx + rect.w / 2 - 0.4, Z0 = rect.cz - rect.d / 2 + 0.4, Z1 = rect.cz + rect.d / 2 - 0.4, most = Math.min(5, Math.max(1, Math.round((rect.w * rect.d) / 700)));
  let u = rect.cx - rect.w / 2 + Math.min(9, rect.w * 0.2);      // (room to push off)
  for (let i = 0, from = Math.floor(r() * 4); i < most; i++) {
    const kind = POOLS[(from + i) % 4], rot = r() < 0.5 ? 0 : 2; let size = i % 3 ? 5.5 + r() * 2.5 : 9;
    for (; size >= 4.5; size -= 0.25) {
      const f = poolShape(kind, 0, 0, size, rot), w = f.bx1 - f.bx0, d = f.bz1 - f.bz0; if (u + w > X1 || d > Z1 - Z0) continue;
      out.push({ kind, x: u - f.bx0, z: Z0 - f.bz0 + (Z1 - Z0 - d) * (0.5 + (r() - 0.5) * 0.7), size, rot }); u += w + 4; break;
    }
  }
  return out;
}
