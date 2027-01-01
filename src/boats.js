// Boats on the water of a real place: the way they take along a river, over a bay or round a lake, worked out from the water
// itself (water.js), and where each of them is by the clock, so that everybody in a party sees the same one pass. They keep to
// the right, as the rules of the road at sea say (a lit boat shows red on its left, green on its right, white behind), well
// clear of the banks and the piers, and only what fits under the bridges goes there. Pure; boatview.js draws them.
// tests/boats.accuracy.test.js.
import { railLine, along } from './trains.js';

/** m: length, width, height over the water (the mast too). seat: how deep the hull sits; room: the clear water a side it wants. */
export const BOATS = {
  tour: { len: 40, wide: 6.4, tall: 4.1, room: 7.5, lit: true }, ferry: { len: 27, wide: 8.2, tall: 8.6, room: 10, lit: true }, barge: { len: 56, wide: 9, tall: 6.2, room: 9.5, lit: true }, taxi: { len: 14, wide: 4.4, tall: 4, room: 7, lit: true },
  canal: { len: 19, wide: 4.2, tall: 2.2, room: 6, lit: true }, narrow: { len: 17, wide: 2.1, tall: 1.9, room: 5, lit: true }, motor: { len: 7.2, wide: 2.4, tall: 2.3, room: 5 }, eight: { len: 17.5, wide: 6.2, tall: 1.2, room: 7 }, sail: { len: 9.6, wide: 3.1, tall: 13.5, room: 8 }, fisher: { len: 12, wide: 4.2, tall: 6.4, room: 7, lit: true },
};
const SETS = { sea: ['sail', 'fisher', 'sail', 'ferry', 'motor'], big: ['tour', 'barge', 'taxi', 'ferry', 'sail', 'motor'], mid: ['tour', 'motor', 'eight', 'canal', 'barge'], small: ['narrow', 'eight', 'motor', 'canal'], lake: ['sail', 'eight', 'motor'], bay: ['sail', 'motor', 'fisher', 'sail'] };
export const WATERWAY = { cell: 8, clear: 7, speed: 4.4, every: 84, off: 0.34, most: 26, near: 620, step: 9, bridge: 430, kinds: 5, lake: 42, loop: 230, far: 450, small: 62 };
const mix = (a, b) => { let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 13)) >>> 0; };

/** How much clear water there is round every cell of a square grid, m (0: bank, pier, dry land). water: water.js waterField; piers: [{ x, z, r }] of bridges */
function* clearWork(water, { R = water.half * 0.95, piers = [], C = WATERWAY } = {}) {
  const c = C.cell, n = Math.ceil((2 * R) / c), at = (i) => (i + 0.5) * c - R, D = new Float32Array(n * n), B = new Uint8Array(n * n), INF = 1e6, d2 = c * Math.SQRT2;
  for (let j = 0; j < n; j++) { if (!(j % 12)) yield; for (let i = 0; i < n; i++) { const x = at(i), z = at(j); const shut = Math.hypot(x, z) < R && water.depth(x, z) < C.clear; D[j * n + i] = shut ? C.clear / 2 : INF; if (shut) B[j * n + i] = 1; } }
  for (const p of piers) { const r = p.r + 1.5; for (let j = Math.max(0, Math.floor((p.z - r + R) / c)); j <= Math.min(n - 1, (p.z + r + R) / c); j++) for (let i = Math.max(0, Math.floor((p.x - r + R) / c)); i <= Math.min(n - 1, (p.x + r + R) / c); i++) { D[j * n + i] = 0; B[j * n + i] = 1; } }
  // (two passes, forward and back: far enough from the truth, 4% at most, for a boat)
  const see = (o, q, w) => { const v = D[q] + w; if (v < D[o]) D[o] = v; };
  yield; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i; if (i) see(o, o - 1, c); if (j) { see(o, o - n, c); if (i) see(o, o - n - 1, d2); if (i < n - 1) see(o, o - n + 1, d2); } }
  yield; for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const o = j * n + i; if (i < n - 1) see(o, o + 1, c); if (j < n - 1) { see(o, o + n, c); if (i < n - 1) see(o, o + n + 1, d2); if (i) see(o, o + n - 1, d2); } }
  for (let o = 0; o < D.length; o++) D[o] = D[o] >= INF ? R : D[o];
  const clear = (x, z) => { const i = Math.floor((x + R) / c), j = Math.floor((z + R) / c); return i < 0 || j < 0 || i >= n || j >= n ? 0 : B[j * n + i] ? 0 : D[j * n + i]; };
  return { D, B, n, R, at, clear };
}
// the way from one cell to all others: dear near a bank, and a little dearer far from the park, so that over open water it comes by
function* ways(G, from, sea) {
  const { D, B, n, at, R } = G, cost = new Float64Array(n * n).fill(Infinity), back = new Int32Array(n * n).fill(-1), heap = [[0, from]], price = (o) => { const x = at(o % n), z = at((o / n) | 0), w = D[o] + 2; return 1 + (26 / w) ** 2 + (sea ? (Math.hypot(x, z) / R) ** 2 * 9 : 0); };
  const up = (i) => { while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, down = () => { let i = 0; for (;;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < heap.length && heap[k][0] < heap[m][0]) m = k; if (m === i) return; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } };
  cost[from] = 0; let turn = 0;
  while (heap.length) {
    if (!(++turn % 1500)) yield;
    const [c, o] = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; down(); } if (c > cost[o]) continue; const i = o % n, j = (o / n) | 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const a = i + u, b = j + v, q = b * n + a; if (a < 0 || b < 0 || a >= n || b >= n || B[q] || Math.hypot(at(a), at(b)) >= R) continue; const w = c + price(q) * (u && v ? Math.SQRT2 : 1); if (w < cost[q]) { cost[q] = w; back[q] = o; heap.push([w, q]); up(heap.length - 1); } }
  }
  return (to) => { if (cost[to] === Infinity) return null; const out = []; for (let o = to; o >= 0; o = back[o]) out.push({ x: at(o % n), z: at((o / n) | 0) }); return out.reverse(); };
}
// rounded off, as long as that does not take it nearer to a bank than it may
function soften(pts, clear, floor, closed = false, rounds = 60) {
  let P = pts; for (let k = 0; k < rounds; k++) P = P.map((p, i) => { if (!closed && (!i || i === P.length - 1)) return p; const a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length], q = { x: p.x * 0.4 + (a.x + b.x) * 0.3, z: p.z * 0.4 + (a.z + b.z) * 0.3 }; return clear(q.x, q.z) >= Math.min(floor, clear(p.x, p.z)) ? q : p; });
  return P;
}
function spaced(pts, step) { const L = railLine(pts.map((p) => ({ ...p, y: 0 }))), n = Math.max(2, Math.round(L.len / step)); return Array.from({ length: n + 1 }, (_, i) => { const p = along(L, (i / n) * L.len); return { x: p.x, z: p.z }; }); }

/** The fairway: { pts [{ x, z, clear }], kind: 'river' | 'sea' | 'lake' | 'bay', closed } or null where no boat can go in sight of the park */
export function* fairwayWork(water, { piers = [], R, C = WATERWAY } = {}) {
  const G = yield* clearWork(water, { R: R || water.half * 0.95, piers, C }), { D, B, n, at, clear } = G, rim = G.R - C.cell * 1.6;
  // the waters: each in one piece; which come out at the edge of the map, and where
  const of = new Int32Array(n * n), all = [null], stack = [];
  for (let o0 = 0; o0 < D.length; o0++) {
    if (B[o0] || of[o0] || Math.hypot(at(o0 % n), at((o0 / n) | 0)) >= G.R) continue; const w = { id: all.length, cells: 0, near: Infinity, best: o0, out: [] }; all.push(w); of[o0] = w.id; stack.push(o0);
    let turn = 0; while (stack.length) { if (!(++turn % 8000)) yield; const o = stack.pop(), i = o % n, j = (o / n) | 0, r = Math.hypot(at(i), at(j)); w.cells++; if (r < w.near) w.near = r; if (D[o] > D[w.best]) w.best = o; if (r > rim) w.out.push(o); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + u, b = j + v, q = b * n + a; if (a < 0 || b < 0 || a >= n || b >= n || B[q] || of[q] || Math.hypot(at(a), at(b)) >= G.R) continue; of[q] = w.id; stack.push(q); } }
  }
  let got = null; for (const w of all.slice(1)) {
    yield;
    if (w.near > C.near || w.cells * C.cell * C.cell < 9000) continue;
    // its mouths, each a stretch of the rim
    const mouths = []; for (const q of w.out.map((o) => ({ o, a: Math.atan2(at((o / n) | 0), at(o % n)) })).sort((p, q) => p.a - q.a)) { const m = mouths.at(-1); if (m && q.a - m.at(-1).a < (C.cell * 2.4) / G.R) m.push(q); else mouths.push([q]); }
    if (mouths.length > 1 && mouths[0][0].a + 2 * Math.PI - mouths.at(-1).at(-1).a < (C.cell * 2.4) / G.R) { const l = mouths.pop(); mouths[0] = [...l, ...mouths[0].map((q) => ({ ...q, a: q.a + 2 * Math.PI }))]; }
    const wide = (m) => m.at(-1).a - m[0].a, mid = (m) => m.reduce((p, q) => (D[q.o] > D[p.o] ? q : p)).o, big = mouths.filter((m) => m.some((q) => D[q.o] >= 9)).sort((p, q) => wide(q) - wide(p)).slice(0, 4); let pts = null, kind = 'river', score = 0;
    if (big.length > 1) for (let i = 0; i < big.length - 1; i++) { const open = (m) => wide(m) > 0.35, go = yield* ways(G, mid(big[i]), open(big[i])); for (let j = i + 1; j < big.length; j++) { const p = go(mid(big[j])); if (!p) continue; const s = Math.min(...p.map((q) => Math.hypot(q.x, q.z))); if (!pts || s < score) { pts = p; score = s; } } }
    if (big.length && wide(big[0]) > 0.9 && (!pts || wide(big[0]) > 2)) { const m = big[0], pick = (k) => m.reduce((p, q) => (Math.abs(q.a - (m[0].a + wide(m) * k)) < Math.abs(p.a - (m[0].a + wide(m) * k)) ? q : p)).o; pts = (yield* ways(G, pick(0.14), true))(pick(0.86)); kind = 'sea'; }
    let closed = false; if (!pts || Math.min(...pts.map((q) => Math.hypot(q.x, q.z))) > C.far) {      // (round a lake, a basin or a bay, or along a shore the big ones pass too far off: a loop in front of the park, as wide as the shore lets it)
      let o0 = -1, top = -Infinity; for (let o = 0; o < D.length; o++) if (of[o] === w.id && D[o] >= C.lake) { const v = Math.min(D[o], 150) - Math.hypot(at(o % n), at((o / n) | 0)) * 0.3; if (v > top) { top = v; o0 = o; } }
      if (o0 >= 0) { const pts0 = pts;
        const x0 = at(o0 % n), z0 = at((o0 / n) | 0); pts = Array.from({ length: 48 }, (_, k) => { const a = (k / 48) * 2 * Math.PI; let r = C.cell; while (r < C.loop && clear(x0 + Math.cos(a) * (r + C.cell), z0 + Math.sin(a) * (r + C.cell)) >= 20) r += C.cell; return { x: x0 + Math.cos(a) * r, z: z0 + Math.sin(a) * r }; });
        const rs = pts.map((p) => Math.hypot(p.x - x0, p.z - z0)); for (let k = 0; k < 20; k++) rs.forEach((v, i) => { rs[i] = Math.min(v, ((rs[(i + 47) % 48] + rs[(i + 1) % 48]) / 2 + v) / 2 + 2); }); pts = pts.map((p, i) => ({ x: x0 + ((p.x - x0) * rs[i]) / (Math.hypot(p.x - x0, p.z - z0) || 1), z: z0 + ((p.z - z0) * rs[i]) / (Math.hypot(p.x - x0, p.z - z0) || 1) })); if (rs.reduce((a, b) => a + b, 0) / 48 < C.small) { if (!pts0) continue; pts = pts0; } else { pts = soften(pts, clear, 15, true, 12); pts.push(pts[0]); closed = true; kind = w.out.length && mouths.some((m) => wide(m) > 0.5) ? 'bay' : 'lake'; }
      }
    }
    if (!pts) continue; if (!closed) pts = soften(spaced(pts, C.step), clear, kind === 'sea' ? 60 : 24);
    const close = Math.min(...pts.map((p) => Math.hypot(p.x, p.z))); if (close > C.near || (got && close >= got.close)) continue; got = { pts: spaced(pts, C.step).map((p) => ({ ...p, clear: clear(p.x, p.z) })), kind, closed, close, of: w.id };
  }
  return got && { ...got, clear };
}
// what lies moored there, as points along its side
const outline = (pts) => pts.flatMap((a, i) => { const b = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 6)); return Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n, r: 2 })); });
/** The lanes of it and what goes there. moored: outlines of boats that lie there for good. bridges: bridges.js buildBridges, for its ceiling; id: the park's number, so that each place has its own mix */
export function* boatWork(water, { bridges = null, moored = [], id = 0, R, C = WATERWAY } = {}) {
  const F = yield* fairwayWork(water, { piers: [...(bridges ? bridges.piers : []), ...moored.flatMap(outline)], R, C }); if (!F) return null; const P = F.pts, n = P.length, min = Math.min(...P.slice(1, -1).map((p) => p.clear)), usual = P.map((p) => p.clear).sort((a, b) => a - b)[n >> 1], at = P.reduce((p, q) => (Math.hypot(q.x, q.z) < Math.hypot(p.x, p.z) ? q : p)), y = water.level(at.x, at.z); if (y === null || min < 1) return null;
  // the way out to the right of the middle: as far as the water is wide there, not more at one point than a little further on
  let off = P.map((p) => Math.min(F.closed ? C.most / 2 : C.most, p.clear * C.off)); for (let k = 0; k < 24; k++) off = off.map((v, i) => Math.min(v, ((off[i - 1] ?? v) + v + (off[i + 1] ?? v)) / 3 + 0.2));
  const side = (s) => { const q = P.map((p, i) => { const a = F.closed && !i ? P[n - 2] : P[Math.max(0, i - 1)], b = F.closed && i === n - 1 ? P[1] : P[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l; return { x: p.x - dz * off[i] * s, z: p.z + dx * off[i] * s, y }; }); return railLine(s > 0 ? q : q.reverse()); }, lanes = [side(1), side(-1)];
  // what is over it: the lowest bridge
  yield; let over = Infinity; if (bridges && bridges.ceiling) for (const l of lanes) for (let s = 0; s < l.len; s += 2) { const p = along(l, s); if (Math.hypot(p.x, p.z) < C.bridge) over = Math.min(over, bridges.ceiling(p.x, p.z) - y); }
  const room = Math.min(...lanes.map((l) => l.pts.reduce((m, p, i) => (i && i < l.pts.length - 1 ? Math.min(m, F.clear(p.x, p.z)) : m), Infinity))), set = F.kind !== 'river' ? SETS[F.kind] : usual > 60 ? SETS.big : usual > 20 ? SETS.mid : SETS.small;
  const fits = (k) => BOATS[k].tall + 0.5 <= over && BOATS[k].room <= room; let kinds = set.filter(fits).slice(0, C.kinds); if (kinds.length < 3) kinds = [...new Set([...kinds, ...['canal', 'motor', 'eight', 'narrow'].filter(fits)])].slice(0, 4); if (!kinds.length) return null;
  return { lanes, kinds, kind: F.kind, closed: F.closed, over, room, y, id: id | 0, phase: (mix(id, 5) % 1000) / 1000, close: F.close };
}
const whole = (work) => { let r; do r = work.next(); while (!r.done); return r.value; };
/** The same three in one go; the game does them a little a frame, as they take a phone a good part of a second (boatWork) */
export const clearWater = (water, o) => whole(clearWork(water, o)), fairway = (water, o) => whole(fairwayWork(water, o)), boatLine = (water, o) => whole(boatWork(water, o));
/** The boats at t s: [{ x, y, z, yaw, kind, n, k, way }], k: how much of it is there yet, 0..1 (they come in and go out far off) */
export function boatsAt(line, t, C = WATERWAY) {
  const out = []; for (const way of [0, 1]) {
    const L = line.lanes[way], run = L.len / C.speed, every = line.closed ? run / Math.max(1, Math.min(4, Math.floor(run / C.every))) : C.every, shift = (line.phase + way * 0.37) * every, u = t - shift, first = Math.floor(u / every);
    for (let i = 0; i * every < run - (line.closed ? 0.01 : 0); i++) {
      const s = (u - (first - i) * every) * C.speed; if (s < 0 || s > L.len) continue; const turn = line.closed ? mod(first - i, Math.round(run / every)) : first - i, h = mix(turn * 2 + way, line.id); if (h % 4 === 0) continue;      // (not one every time: the water is empty for a while too)
      const kind = line.kinds[(h >>> 3) % line.kinds.length], T = BOATS[kind], half = Math.max(9, T.len * 0.36), q = (v) => (line.closed ? mod(v, L.len) : v), a = along(L, q(s + half)), b = along(L, q(s - half)), m = along(L, s); let dx = a.x - b.x, dz = a.z - b.z; if (!dx && !dz) { dx = m.dx; dz = m.dz; }
      out.push({ x: m.x, y: line.y, z: m.z, yaw: Math.atan2(dx, dz), kind, n: h % 9973, way, k: line.closed ? 1 : Math.min(1, Math.max(0.05, Math.min(s, L.len - s) / 60)) });
    }
  }
  return out;
}
/** The horns of the big ones, Hz; the faster and smaller the higher */
export const HORNS = { barge: [110, 139], ferry: [147, 185], tour: [220, 277] };
/** Whose horn sounds after t0 and up to t1, or null: one long blast of each big boat as it comes up to the park, by the clock like all of it. { kind, hz, x, z } */
export function hornAt(line, t0, t1, C = WATERWAY) {
  if (line.closed || !(t1 > t0) || t1 - t0 > 5) return null; for (const way of [0, 1]) {
    const L = line.lanes[way], i = L.pts.reduce((b, p, k) => (Math.hypot(p.x, p.z) < Math.hypot(L.pts[b].x, L.pts[b].z) ? k : b), 0), s = Math.max(20, L.at[i] - 130), from = (line.phase + way * 0.37) * C.every + s / C.speed, n = Math.floor((t1 - from) / C.every); if (n * C.every + from <= t0) continue;
    const h = mix(n * 2 + way, line.id), kind = line.kinds[(h >>> 3) % line.kinds.length]; if (h % 4 && HORNS[kind]) { const p = along(L, s); return { kind, hz: HORNS[kind], x: p.x, z: p.z }; }
  }
  return null;
}
const mod = (a, b) => ((a % b) + b) % b;
