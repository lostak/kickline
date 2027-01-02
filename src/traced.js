// Famous parks as they are: pools, banks, ledges and stairs laid where they lie in the aerial photo, so the photo on the
// ground and what you ride are the same thing. Everything is in meters east (x) and south (z) of `at`. Pure
// (tests/traced.accuracy.test.js). Heights are not on any map: they are judged from the shadows and from what is known of the park.
//   pool:  the coping's outline (a smooth curve through the points), then `deep`: x,z,depth,transition at a few places
//   rim:   a quarter pipe along a curve. Its lip; the deck is on the left going along it. h, R; deck m wide
//   bank:  the same with a straight slope, `run` m long; `loop`: all the way round (a pyramid, a volcano)
//   deck:  a raised floor with straight sides, h high; `grind` picks the sides that take a board ('all', or '0 2'); `soil`: it is a planter with a rim that wide, m
//   block: a ledge or pad, x z length width angle(degrees) h
//   steps: x z of the middle of the top edge, the way down (degrees), how many, width; h is its drop; rails at so far across
//   ramp:  a straight slope, x z length width angle h0 h1, rising along the angle
//   rail:  x h z …
// `paint`: what the ground is painted, in order: { pool: which one, c: color }, { disc: 'x,z r', c }, { area: 'x,z …', c } or
//   { check: 'x,z x,z' (two corners), from: 'x,z', tile: m, c }; c null takes it off again
// `outline`: where its concrete really ends, when the map's line takes in the lawns round it; `bed`: ['x,z …', …] what is grown over inside that
//   line (an island, a strip of trees); `trees`: 'x,z,r …' or 'x,z,r,h,kind …' the trees on those lawns and in planters, r m of crown, h m high, species.js's kind. They only say what the ground IS: all of the map's outline stays level, and nothing you ride lies on them
// `stone`: what its concrete looks like in that photo, out of the shade (toneOf)
// `tags`: 'full': every wall of it is painted, 'none': a park that is kept clean (parkpaint.js)
// `ramps`: what is on the map as a building and is one of its ramps.
import { polyFeature, pool, polyPart, rim, turned, wedge } from './world.js';

// (the list is 60 KB and only a real park needs it: it is fetched on the way to one, place.js, and hands itself in here)
let PLACES = [];
export const handIn = (list) => { PLACES = list; };

const nums = (s) => String(s).trim().split(/[\s,]+/).map(Number), rad = Math.PI / 180;
export const pairs = (s) => { const n = nums(s), out = []; for (let i = 0; i + 1 < n.length; i += 2) out.push({ x: n[i], z: n[i + 1] }); return out; };

/** A smooth curve through points (Catmull-Rom, centripetal: it never loops), one about every `step` m. */
export function smooth(pts, loop = false, step = 0.7) {
  const n = pts.length, at = (i) => (loop ? pts[(i + n) % n] : i < 0 ? { x: 2 * pts[0].x - pts[1].x, z: 2 * pts[0].z - pts[1].z } : i >= n ? { x: 2 * pts[n - 1].x - pts[n - 2].x, z: 2 * pts[n - 1].z - pts[n - 2].z } : pts[i]), out = [];
  const gap = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(b.x - a.x, b.z - a.z))), mix = (a, b, ta, tb, t) => ({ x: (a.x * (tb - t) + b.x * (t - ta)) / (tb - ta), z: (a.z * (tb - t) + b.z * (t - ta)) / (tb - ta) });
  for (let i = 0; i < (loop ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)], t1 = gap(p0, p1), t2 = t1 + gap(p1, p2), t3 = t2 + gap(p2, p3), m = Math.max(1, Math.round(Math.hypot(p2.x - p1.x, p2.z - p1.z) / step));
    for (let k = 0; k < m; k++) {
      const t = t1 + ((t2 - t1) * k) / m, a1 = mix(p0, p1, 0, t1, t), a2 = mix(p1, p2, t1, t2, t), a3 = mix(p2, p3, t2, t3, t), b1 = mix(a1, a2, 0, t2, t), b2 = mix(a2, a3, t1, t3, t); out.push(mix(b1, b2, t1, t2, t));
    }
  }
  if (!loop) out.push({ ...pts[n - 1] }); return out;
}

// (a meter of the frame's is a hair off a meter of the picture going north: the same photo lies under both)
const NORTH = 110540 / 111320;
/** The park traced where this frame (geo.js) is, and how it lies in it: { ...place, put(x, z), turn }, or null. */
export function tracedAt(frame) {
  for (const p of PLACES) { const o = frame.toLocal(p.at[0], p.at[1]); if (Math.hypot(o.x, o.z) < 120) { const c = Math.cos(frame.rot), s = Math.sin(frame.rot); return { ...p, turn: -frame.rot, put: (x, z) => ({ x: o.x + x * c + z * NORTH * s, z: o.z - x * s + z * NORTH * c }) }; } }
  return null;
}

// a pool needs this much concrete round its coping, m
export const ROUND = 1.1;
const near = (P, p) => { let best = null; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))), x = a.x + dx * t, z = a.z + dz * t, d = Math.hypot(p.x - x, p.z - z); if (!best || d < best.d) best = { d, i, t, x, z }; } return best; };
const signed = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.z - q.x * p.z; }, 0), inside = (P, p) => { let on = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].z > p.z) !== (P[j].z > p.z) && p.x < ((P[j].x - P[i].x) * (p.z - P[i].z)) / (P[j].z - P[i].z) + P[i].x) on = !on; return on; };
/** The park's outline on the map, let out where a pool comes up to it or over it (somebody drew the line by eye), so that there is a deck all round. */
export function roomRound(ring, T) {
  let R = ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(p.x - q.x, p.z - q.z) > 1e-3; }); if (R.length < 3) return ring; if (signed(R) < 0) R.reverse();
  for (const q of T.parts) {
    if (!q.pool) continue; const line = smooth(pairs(q.pool).map((p) => T.put(p.x, p.z)), true), n = line.length; if (signed(line) < 0) line.reverse(); if (!line.some((p) => inside(R, p))) continue;
    // the rim of that deck, going the way the outline goes, without the loops it makes in a cape
    const deck = line.map((p, i) => { const a = line[(i + n - 1) % n], b = line[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: p.x + ((b.z - a.z) / l) * ROUND, z: p.z - ((b.x - a.x) / l) * ROUND }; }).filter((p) => !inside(line, p) && near(line, p).d > ROUND * 0.9);
    const m = deck.length, out = deck.map((p) => !inside(R, p)), first = out.findIndex((v, i) => v && !out[(i + m - 1) % m]); if (first < 0) continue;
    for (let k = 0; k < m;) {
      const i = (first + k) % m; if (!out[i]) { k++; continue; } const run = []; while (k < m && out[(first + k) % m]) run.push(deck[(first + k++) % m]); if (run.every((p) => inside(R, p) || near(R, p).d < 0.02)) continue;
      const a = near(R, run[0]), b = near(R, run[run.length - 1]), N = R.length, keep = []; if (a.i === b.i && a.t <= b.t) { for (let j = 1; j <= N; j++) keep.push(R[(b.i + j) % N]); } else for (let j = 1; ; j++) { const v = (b.i + j) % N; keep.push(R[v]); if (v === a.i || j > N) break; }
      R = [...keep, { x: a.x, z: a.z }, ...run, { x: b.x, z: b.z }];
    }
  }
  return R;
}

/** The concrete of a traced park in its frame: { poly: its outline (ring: the map's, for a park with none of its own), beds: [what grows inside it], trees: [{ x, z, r }] } */
export function groundOf(T, ring) {
  const place = (s) => pairs(s).map((p) => T.put(p.x, p.z)); return { poly: T.outline ? roomRound(place(T.outline), T) : ring, beds: (T.bed || []).map(place), trees: (T.trees || '').split(' ').filter(Boolean).map((s) => { const [x, z, r, h, sp] = s.split(','); return { ...T.put(+x, +z), r: +r, ...(h && { h: +h }), ...(sp && { sp }) }; }) };
}

// the concrete of 38 parks in their photos, taken together; how much of its shade to believe (one photo is taken brighter than another, its hue hardly differs)
const PLAIN = [195, 187, 175], SHADE = { trust: 0.5, least: 0.74, most: 1.14, hue: 0.8, over: [1.22, 1.1, 1.1] };
const lin = (v) => (v / 255) ** 2.2, light = ([r, g, b]) => 0.25 * r + 0.65 * g + 0.1 * b;
/** What a park's own concrete does to the plain one: three factors for the light it throws back. No stone: [1, 1, 1] */
export function toneOf(stone) {
  if (!stone) return [1, 1, 1]; const c = [1, 3, 5].map((i) => lin(parseInt(stone.slice(i, i + 2), 16))), o = PLAIN.map(lin), C = light(c), O = light(o), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), k = clamp((C / O) ** SHADE.trust, SHADE.least, SHADE.most);
  const t = c.map((v, i) => k * clamp(v / C / (o[i] / O), SHADE.hue, SHADE.over[i])); t[1] = Math.min(t[1], Math.max(t[0], t[2])); return t;      // (no concrete is green: that is the lawn round it, in the photo's own blur)
}

/** The paint of a traced park as shapes in its frame: [{ c, pts }], one over the other. */
export function paintOf(T) {
  const { put = (x, z) => ({ x, z }) } = T, out = [], pools = T.parts.filter((q) => q.pool), add = (c, pts) => out.push({ c, pts: pts.map((p) => put(p.x, p.z)) });
  for (const q of T.paint || []) {
    if (q.pool !== undefined) add(q.c, smooth(pairs(pools[q.pool].pool), true));
    else if (q.disc) { const [x, z, r] = nums(q.disc); add(q.c, Array.from({ length: 28 }, (_, i) => ({ x: x + r * Math.cos((i / 28) * 2 * Math.PI), z: z + r * Math.sin((i / 28) * 2 * Math.PI) }))); }
    else if (q.area) add(q.c, pairs(q.area));
    else if (q.check) {
      const [x0, z0, x1, z1] = nums(q.check), [u, v] = nums(q.from), t = q.tile, i0 = Math.floor((x0 - u) / t), j0 = Math.floor((z0 - v) / t);
      for (let i = i0; u + i * t < x1; i++) for (let j = j0; v + j * t < z1; j++) { if ((i + j) & 1) continue; const a = Math.max(x0, u + i * t), b = Math.min(x1, u + (i + 1) * t), c = Math.max(z0, v + j * t), d = Math.min(z1, v + (j + 1) * t); if (b - a > 0.05 && d - c > 0.05) add(q.c, [{ x: a, z: c }, { x: b, z: c }, { x: b, z: d }, { x: a, z: d }]); }
    }
  }
  return out;
}

const quad = (x, z, len, wid, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return [[-len / 2, -wid / 2], [len / 2, -wid / 2], [len / 2, wid / 2], [-len / 2, wid / 2]].map(([u, v]) => ({ x: x + u * c - v * s, z: z + u * s + v * c })); };
export const RISE = 0.155, TREAD = 0.42;

// the earth in a planter lies a finger above its rim (at the same height the two would flicker); a wheel never knows
const SOIL = 0.02;
/** A convex outline drawn in by d m */
export function inset(P, d) {
  const n = P.length, s = Math.sign(signed(P)) || 1, side = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = (-s * (b.z - a.z)) / l, nz = (s * (b.x - a.x)) / l; return [nx, nz, nx * a.x + nz * a.z + d]; });
  return side.map(([a, b, c], i) => { const [e, f, g] = side[(i + n - 1) % n], D = e * b - a * f; return Math.abs(D) < 1e-6 ? { x: P[i].x + a * d, z: P[i].z + b * d } : { x: (g * b - c * f) / D, z: (e * c - a * g) / D }; });
}

// a top you ride on, not only along: poured like the ground round it (render.js)
const wide = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.z - q.x * p.z; }, 0)) / 2 > 5;
/** What parkgen.js gives for a park: features, rails, solids (the blocks to draw), placed (what stands where). */
export function buildTraced(T) {
  const features = [], rails = [], solids = [], placed = [], { turn = 0, put = (x, z) => ({ x, z }) } = T, move = (p) => put(p.x, p.z), way = (deg) => deg * rad + turn;
  const note = (kind, pts) => { const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z); placed.push({ kind, src: 'traced', x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 }); };
  const prism = (pts, h, kind, edges) => { features.push(polyFeature(pts, h, kind)); solids.push({ pts, h, kind, own: true, ...(wide(pts) && { floor: true }) }); for (const i of edges) { const a = pts[i], b = pts[(i + 1) % pts.length]; rails.push({ kind: 'ledge', pts: [[a.x, h, a.z], [b.x, h, b.z]] }); } };
  const sides = (g, n) => (g === 'all' ? Array.from({ length: n }, (_, i) => i) : g === undefined || g === '' ? [] : nums(g));
  const make = {
    pool(q) {
      const line = smooth(pairs(q.pool).map(move), true), n = nums(q.deep), nodes = []; for (let i = 0; i + 3 < n.length; i += 4) nodes.push({ ...put(n[i], n[i + 1]), D: n[i + 2], R: n[i + 3] });
      const f = pool([polyPart(line)], { k: 0.01, shape: 'traced', nodes }); features.push(f); rails.push({ kind: 'coping', pts: line.map((p) => [p.x, 0, p.z]), loop: true }); note('bowl', line);
    },
    rim(q) { const line = smooth(pairs(q.rim).map(move), !!q.loop), f = rim(line, { H: q.h, R: q.R || Math.max(q.h * 1.15, 1.8), deck: q.deck ?? 1, loop: !!q.loop }); features.push(f); rails.push({ kind: 'coping', pts: line.map((p) => [p.x, q.h, p.z]), ...(q.loop && { loop: true }) }); note('quarter', line); },
    bank(q) { const line = (q.sharp ? pairs(q.bank) : smooth(pairs(q.bank), !!q.loop)).map(move), f = rim(line, { H: q.h, run: q.run, deck: q.deck ?? 1, loop: !!q.loop }); features.push(f); if (q.grind) rails.push({ kind: 'ledge', pts: line.map((p) => [p.x, q.h, p.z]) }); note('ramp', line); },
    deck(q) { const pts = pairs(q.deck).map(move); prism(pts, q.h, 'ledge', sides(q.grind, pts.length)); if (q.soil) solids.push({ pts: inset(pts, q.soil), h: q.h + SOIL, kind: 'soil', own: true }); note('funbox', pts); },
    block(q) { const [x, z, len, wid, ang, h] = nums(q.block), m = put(x, z), pts = quad(m.x, m.z, len, wid, way(ang)); prism(pts, h, 'ledge', wid < 2.5 ? [0, 2] : [0, 1, 2, 3]); note(wid < 2.5 ? 'ledge' : 'funbox', pts); },
    ramp(q) { const [x, z, len, wid, ang, h0, h1] = nums(q.ramp), m = put(x, z); features.push(turned(wedge(-len / 2, len / 2, -wid / 2, wid / 2, 'x', h0, h1), m.x, m.z, way(ang))); note('ramp', [m]); },
    steps(q) {
      const [x, z, ang, n, wid] = nums(q.steps), h = q.h || n * RISE, rise = h / n, m = put(x, z), c = Math.cos(way(ang)), s = Math.sin(way(ang)), P = (u, v) => ({ x: m.x + u * c - v * s, z: m.z + u * s + v * c });
      for (let i = 0; i < n - 1; i++) prism([P(i * TREAD, -wid / 2), P((i + 1) * TREAD, -wid / 2), P((i + 1) * TREAD, wid / 2), P(i * TREAD, wid / 2)], h - (i + 1) * rise + 0.0001, 'step', []);
      const end = (n - 1) * TREAD; for (const v of q.rails === undefined ? [0] : nums(q.rails)) { const a = P(-0.9, v), b = P(0, v), d = P(end, v), e = P(end + 0.9, v); rails.push({ kind: 'rail', pts: [[a.x, h + 0.8, a.z], [b.x, h + 0.8, b.z], [d.x, 0.8, d.z], [e.x, 0.8, e.z]] }); }
      // (an out-ledge down a side of it)
      for (const v of q.hubba === undefined ? [] : nums(q.hubba)) { const w = 0.25, top = h + 0.35, low = 0.35, L = end + 0.3; features.push(turned(wedge(0, L, -w, w, 'x', top, low), P(0, v).x, P(0, v).z, way(ang))); const a = [P(-1.6, v - w), P(0, v - w), P(0, v + w), P(-1.6, v + w)], b = [P(L, v - w), P(L + 1, v - w), P(L + 1, v + w), P(L, v + w)]; prism(a, top, 'ledge', []); prism(b, low, 'ledge', []); for (const e of [-w, w]) { const k = [P(-1.5, v + e), P(0, v + e), P(L, v + e), P(L + 0.95, v + e)]; rails.push({ kind: 'ledge', pts: k.map((p, i) => [p.x, i < 2 ? top : low, p.z]) }); } }
      note('steps', [P(0, 0)]);
    },
    rail(q) { const n = nums(q.rail), pts = []; for (let i = 0; i + 2 < n.length; i += 3) { const m = put(n[i], n[i + 2]); pts.push([m.x, n[i + 1], m.z]); } rails.push({ kind: 'rail', pts }); note('rail', pts.map((p) => ({ x: p[0], z: p[2] }))); },
  };
  for (const q of T.parts) { const k = Object.keys(make).find((n) => n in q); make[k](q); }
  const line = placed.filter((p) => p.kind !== 'quarter').sort((a, b) => a.x - b.x), few = line.length > 6 ? [0, 1, 2, 3, 4, 5].map((i) => line[Math.round((i * (line.length - 1)) / 5)]) : line;
  const start = T.start ? { ...put(T.start[0], T.start[1]), yaw: T.start[2] * rad - turn, speed: 2 } : null;
  const at = rails.flatMap((r) => r.pts), xs = at.map((p) => p[0]), zs = at.map((p) => p[2]), bounds = [Math.min(...xs) - 4, Math.max(...xs) + 4, Math.min(...zs) - 4, Math.max(...zs) + 4];
  return { features, rails, solids, placed, start, bounds, paint: paintOf(T), gates: few.length >= 3 ? few.map((p) => [p.x, p.z]) : [] };
}
