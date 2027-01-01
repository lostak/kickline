// A park that has been skated for years: wax and grind marks along the edges of its ledges, black lines of wheels where people ride up to them and roll
// away, over the flat from one thing to the next, up the walls and round them under the coping. Out of the park's own rails and the shape of its ground,
// the same every time. Darkens what it lies on (multiplied with it), so it needs no light of its own: one mesh, one draw. Planning: pure
// (tests/skated.accuracy.test.js); skatedMesh draws it.
import * as THREE from '../vendor/three.module.min.js';
import { SNOW, SNOW_HEAD } from './snow.js';
import { ledgeRails } from './world.js';

export const SKATED = {
  lift: 0.012, step: 0.45, most: 12000,      // m over the ground; m from one look at the ground to the next; strips in all
  wheel: 0.06, wax: 0.24, face: 0.13,       // m wide: the line of a wheel; what is waxed and ground on top of a ledge, and down its side
  drop: 0.16, high: 1.5,                    // m: a lower edge than this is no ledge, a higher one nobody rides up to
  cliff: 0.22,                              // m between two looks at the ground: a step, where a line ends
  line: [0.42, 0.41, 0.405], edge: [0.26, 0.25, 0.245], rub: [0.6, 0.59, 0.58], worn: [0.8, 0.79, 0.775],      // what is left of the light
};
const LINE = 0, EDGE = 1, RUB = 2, WORN = 3;
const hash = (a, b, c = 0) => { let h = Math.imul(Math.round(a * 16) | 0, 73856093) ^ Math.imul(Math.round(b * 16) | 0, 19349663) ^ Math.imul(c + 1, 83492791); h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);

/** A coping as what hangs under it: L: m long; at(s): { x, y, z, nx, nz } there; S0: the side of (nx, nz) it goes down on; fall(q, m): how far down it is m from it; foot(q): m in to where it is flat */
export function lipOf(r, height) {
  const P = r.pts, len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); const L = len[len.length - 1]; if (L < 1) return null;
  const at = (s) => { s = r.loop ? ((s % L) + L) % L : Math.max(0, Math.min(L, s)); let i = 1; while (i < P.length - 1 && len[i] < s) i++; const a = P[i - 1], b = P[i], d = len[i] - len[i - 1] || 1, t = (s - len[i - 1]) / d; return { x: mix(a[0], b[0], t), y: mix(a[1], b[1], t), z: mix(a[2], b[2], t), nx: -(b[2] - a[2]) / d, nz: (b[0] - a[0]) / d }; };
  // the side it goes down on
  const fall = (q, s) => q.y - height(q.x + q.nx * s, q.z + q.nz * s, q.y + 0.1); let sum = 0; for (let i = 0; i < 9; i++) { const q = at(((i + 0.5) / 9) * L); sum += Math.sign(fall(q, 0.5) - fall(q, -0.5)); } if (!sum) return null; const S0 = Math.sign(sum);
  // how far in the wall reaches: to where it is flat
  const foot = (q) => { let w = 0.4; for (let was = q.y - fall(q, S0 * 0.4); w < 7; w += 0.3) { const y = q.y - fall(q, S0 * (w + 0.3)); if (was - y < 0.02) break; was = y; } return w; };
  return { L, at, S0, fall, foot };
}
/** What there is to grind in a spot, and the edges of a ditch, which has no coping (bare) */
export const spotRails = (s) => [...s.rails, ...s.features.filter((f) => f.type === 'ditch').flatMap((f) => [-1, 1].map((e) => ({ kind: 'coping', bare: true, pts: [[f.cx + e * (f.r0 + f.w), 0, f.z0 + f.ease], [f.cx + e * (f.r0 + f.w), 0, f.z1 - f.ease]] }))), ...s.features.filter((f) => f.type === 'box' && f.grind).flatMap(ledgeRails)];
/** All marks of a park: { pos, info (across -1..1, m along, what it is, how strong), idx, n }. rails: the park's own (world.js); height(x, z, y): the ground there for somebody at y; ok(x, z): part of the park; ramps: its wedges; area: [x0, x1, z0, z1] */
export function skatedIn(...a) { const S = skatedSteps(...a); for (;;) { const q = S.next(); if (q.done) return q.value; } }
/** The same a bit at a time, for a game that goes on meanwhile */
export function* skatedSteps(rails, height, { ok = () => true, ramps = [], area = null, most = SKATED.most } = {}) {
  const pos = [], info = [], idx = [], S = SKATED; let n = 0;
  const quads = (L, kind) => {      // L: [{ a: [x, y, z], b: [x, y, z], v, k }], one cut across after the other
    if (L.length < 2 || n + L.length > most) return; const o = pos.length / 3; for (const q of L) { pos.push(...q.a, ...q.b); info.push(-1, q.v, kind, q.k, 1, q.v, kind, q.k); } for (let i = 1; i < L.length; i++) { const k = o + i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } n += L.length - 1;
  };
  // where (x, z) is on what you ride, held off it square to its slope (that of a wall you ride up; on the flat it is the side of a ledge)
  const on = (x, z, y, wall = false) => { const h = height(x, z, y), e = 0.06, gx = (height(x + e, z, y) - height(x - e, z, y)) / (2 * e), gz = (height(x, z + e, y) - height(x, z - e, y)) / (2 * e), steep = Math.hypot(gx, gz), g = !wall && steep > 1.2 ? 0 : steep > 12 ? 12 / steep : 1, l = Math.hypot(gx * g, 1, gz * g); return [x - (gx * g * S.lift) / l, h + S.lift / l, z - (gz * g * S.lift) / l]; };
  // a line of wheels over the ground along P ([[x, z, y?]]): cut where there is a step or the park ends
  const line = (P, w, kind, strong, fade = [0.25, 0.35]) => {
    let L = [], v = 0, was = null; const all = P.length - 1, end = () => { quads(L, kind); L = []; };
    P.forEach(([x, z, y0], i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(all, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, y = y0 ?? (was ? was.h + 0.3 : undefined), h = height(x, z, y), d = was ? Math.hypot(x - was.x, z - was.z) : 0;
      if (!ok(x, z)) { end(); was = null; return; } if (was) { v += Math.hypot(d, h - was.h); if (Math.abs(h - was.h) > S.cliff + d * (y0 === undefined ? 0.75 : 9)) end(); } const t = i / all, k = strong * Math.min(1, t / fade[0] || 0, (1 - t) / fade[1]);
      const up = y0 !== undefined, c = on(x, z, h + 0.02, up), e = (s) => { for (const t of [s, s * 0.6, s * 0.25]) { const q = height(x + nx * t, z + nz * t, h + 0.1); if (Math.abs(q - h) < (up ? 0.3 : 0.1)) return on(x + nx * t, z + nz * t, h + 0.1, up); } return c; }; L.push({ a: e(-w / 2), b: e(w / 2), v, k }); was = { x, z, h };
    }); end();
  };
  const bend = (a, b, c, d, step = S.step) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(d[0] - c[0], d[1] - c[1]), m = Math.max(3, Math.ceil(L / step)); return Array.from({ length: m + 1 }, (_, i) => { const t = i / m, u = 1 - t, q = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1].map((k) => a[k] * q[0] + b[k] * q[1] + c[k] * q[2] + d[k] * q[3]); }); };
  const gates = [];      // where you ride up to a thing, and where you come off it: { x, z, dx, dz (the way you go) }

  for (const r of rails) {
    if (r.gone || !r.pts || r.pts.length < 2) continue; const P = r.pts, a = P[0], b = P[P.length - 1];
    if (r.kind === 'coping') { yield* wall(r); continue; } yield;
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (L < 0.8 || !ok((a[0] + b[0]) / 2, (a[2] + b[2]) / 2)) continue; const dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L;
    if (r.kind === 'ledge' && P.length === 2) {
      // which side falls away
      const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, side = [1, -1].map((s) => ({ nx: -dz * s, nz: dx * s })), fall = side.map((q) => a[1] + (b[1] - a[1]) / 2 - height(mx + q.nx * 0.3, mz + q.nz * 0.3)), out = fall[0] > fall[1] ? 0 : 1, { nx, nz } = side[out], drop = fall[out];
      if (drop < S.drop || fall[1 - out] > 0.06) continue; if (drop > S.high) continue;
      const m = Math.max(2, Math.ceil(L / 0.6)), cut = (i, u, dy) => { const t = i / m; return [mix(a[0], b[0], t) + nx * u, mix(a[1], b[1], t) + dy, mix(a[2], b[2], t) + nz * u]; }, seed = hash(mx, mz), heavy = 0.65 + 0.35 * seed, k = (i) => heavy * Math.min(1, 0.35 + 2.4 * Math.min(i / m, 1 - i / m)), F = Math.min(S.face, drop * 0.5);
      quads(Array.from({ length: m + 1 }, (_, i) => ({ a: cut(i, -0.005, 0.006), b: cut(i, -S.wax, 0.006), v: (i / m) * L, k: k(i) })), EDGE);
      quads(Array.from({ length: m + 1 }, (_, i) => ({ a: cut(i, 0.006, -0.005), b: cut(i, 0.006, -F), v: (i / m) * L + 7, k: k(i) * 0.85 })), EDGE);
      // up to it at a slant, along it, and away again
      const both = L < 1.6 ? 1 : Math.min(8, 1 + Math.round(L * 0.8)), at = (s, u) => [a[0] + dx * s + nx * u, a[2] + dz * s + nz * u]; for (let i = 0; i < both; i++) {
        const q = [0, 1, 2, 3].map((j) => hash(mx, mz, i * 4 + j + 5)), dir = q[0] < 0.5 ? 1 : -1, from = dir > 0 ? 0 : L, s = from + dir * q[1] * L * 0.5, u0 = 0.28 + q[2] * 0.3, run = 2.2 + 3 * q[3], slant = 0.16 + 0.3 * q[1];
        line(bend(at(s - dir * run, u0 + run * slant), at(s - dir * run * 0.55, u0 + run * slant * 0.5), at(s - dir * run * 0.2, u0 + 0.03), at(s + dir * (0.4 + q[0]), u0)), S.wheel, LINE, 0.45 + 0.5 * q[2]);
        const e = s + dir * (1.5 + q[3] * L * 0.6), go = 1.6 + 2.6 * q[0]; line(bend(at(e, u0 + 0.12), at(e + dir * go * 0.3, u0 + 0.16), at(e + dir * go * 0.7, u0 + 0.3 + go * 0.1), at(e + dir * go, u0 + 0.4 + go * 0.3 * q[1])), S.wheel * (1 + q[1]), q[1] > 0.6 ? RUB : LINE, 0.5 + 0.45 * q[3], [0.1, 0.5]);
      }
      if (L > 2.5) line(bend(at(-2.5, 0.75), at(L * 0.3, 0.6), at(L * 0.7, 0.6), at(L + 2.5, 0.75), 0.9), 1.3, WORN, 0.9, [0.3, 0.3]); gates.push({ x: a[0] + nx * 0.7, z: a[2] + nz * 0.7, dx, dz }, { x: b[0] + nx * 0.7, z: b[2] + nz * 0.7, dx: -dx, dz: -dz });
    } else if (r.kind === 'rail') {
      // down it: the run up to the higher end, the landing past the lower one
      const down = b[1] <= a[1] - 0.2 ? 1 : a[1] <= b[1] - 0.2 ? -1 : 0; for (const way of down ? [down] : [1, -1]) {
        const [p, q] = way > 0 ? [a, b] : [b, a], p1 = way > 0 ? P[1] : P[P.length - 2], q1 = way > 0 ? P[P.length - 2] : P[1], dir = (s, e) => { const l = Math.hypot(e[0] - s[0], e[2] - s[2]) || 1; return [(e[0] - s[0]) / l, (e[2] - s[2]) / l]; }, [ux, uz] = dir(p, p1), [vx, vz] = dir(q1, q), N = down ? 7 : 5;
        for (let i = 0; i < N; i++) {
          const k = [0, 1, 2].map((j) => hash(p[0] + way, p[2], i * 3 + j + 60)), side = k[0] < 0.5 ? 1 : -1, off = side * (0.22 + 0.4 * k[1]), A = (s, o) => [p[0] + ux * s - uz * o, p[2] + uz * s + ux * o], B = (s, o) => [q[0] + vx * s - vz * o, q[2] + vz * s + vx * o], run = 3 + 3 * k[2], go = 2.5 + 4 * k[1];
          line(bend(A(-run, off * 2.4), A(-run * 0.6, off * 1.5), A(-run * 0.3, off), A(-0.5, off)), S.wheel, LINE, 0.4 + 0.4 * k[1]);
          const s0 = 0.7 + k[2] * 1.3; line(bend(B(s0, off * 0.7), B(s0 + go * 0.3, off * 0.8), B(s0 + go * 0.6, off * 1.2), B(s0 + go, off * (1.6 + 2 * k[0]))), S.wheel * (1 + k[2]), k[2] > 0.55 ? RUB : LINE, 0.55 + 0.45 * k[0], [0.06, 0.6]);
        }
        line(bend([q[0] + vx * 0.4, q[2] + vz * 0.4], [q[0] + vx * 2, q[2] + vz * 2], [q[0] + vx * 3.5, q[2] + vz * 3.5], [q[0] + vx * 6, q[2] + vz * 6], 0.9), 1.5, WORN, 1, [0.15, 0.6]); gates.push({ x: p[0] - ux * 2, z: p[2] - uz * 2, dx: ux, dz: uz }, { x: q[0] + vx * 3, z: q[2] + vz * 3, dx: -vx, dz: -vz });
      }
    }
  }
  for (const f of ramps) {      // a wedge: straight up it
    if (!(f.h0 !== f.h1)) continue; const X = f.axis === 'x', lo = X ? f.x0 : f.z0, hi = X ? f.x1 : f.z1, w0 = X ? f.z0 : f.x0, w1 = X ? f.z1 : f.x1, up = f.h1 > f.h0 ? 1 : -1, foot = up > 0 ? lo : hi, N = Math.min(7, 2 + Math.round((w1 - w0) * 0.8)); if (!ok((f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2)) continue;
    yield; for (let i = 0; i < N; i++) { const q = [0, 1, 2].map((j) => hash(lo + w0, hi, i * 3 + j + 90)), at = w0 + (w1 - w0) * (0.18 + 0.64 * q[0]), lean = (q[1] - 0.5) * 0.9, go = Math.min(hi - lo, 9) * (0.6 + 0.4 * q[2]), p = (s, o) => (X ? [foot + up * s, at + o] : [at + o, foot + up * s]); line(bend(p(-2.5 - 2 * q[1], -lean), p(-1, -lean * 0.5), p(go * 0.5, lean * 0.3), p(go - 0.1, lean * 0.5)), S.wheel, LINE, 0.4 + 0.5 * q[2], [0.3, 0.12]); }
    const at = (s) => (X ? { x: foot + up * s, z: (w0 + w1) / 2, dx: up, dz: 0 } : { x: (w0 + w1) / 2, z: foot + up * s, dx: 0, dz: up }), a = at(-2), b = at(hi - lo + 3); gates.push(a, { ...b, dx: -b.dx, dz: -b.dz });
  }
  function* wall(r) {
    const P = r.pts, W = lipOf(r, height); if (!W) return; const { L, at, S0, fall, foot } = W;
    const N = Math.min(70, Math.round(L * 0.9)); for (let i = 0; i < N; i++) {
      const q = [0, 1, 2, 3].map((j) => hash(P[0][0] + L, P[0][2], i * 4 + j + 120)), s = ((i + q[0]) / N) * L, c = at(s), w = foot(c), d = fall(c, S0 * w); if (!ok(c.x, c.z) || d < 0.5) continue; yield;
      if (i % 3 || L < 5) {      // straight up it, and back a little beside
        const top = q[1] < 0.5 ? 0.02 : 0.04 + 0.1 * w * q[2], low = w + 0.5 + 2.2 * q[3], lean = (q[2] - 0.5) * 1.1, M = 14; line(Array.from({ length: M + 1 }, (_, j) => { const t = j / M, u = mix(top, low, t ** 2.1), e = lean * t; return [c.x + c.nx * S0 * u + c.nz * e, c.z + c.nz * S0 * u - c.nx * e, c.y + 0.1]; }), S.wheel, LINE, 0.45 + 0.5 * q[3], [0.08, 0.5]);
      } else {      // round it, high up in the middle
        const go = Math.min(L * (r.loop ? 0.45 : 0.9), 5 + 8 * q[1]), hi = 0.05 + 0.16 * w * q[2], M = Math.ceil(go / 0.35), s0 = r.loop ? s : Math.max(0, Math.min(L - go, s - go / 2)); line(Array.from({ length: M + 1 }, (_, j) => { const t = j / M, p = at(s0 + go * t), u = mix(w + 0.3, hi, ease(Math.sin(Math.PI * t))); return [p.x + p.nx * S0 * u, p.z + p.nz * S0 * u, p.y + 0.1]; }), S.wheel, LINE, 0.4 + 0.5 * q[3], [0.2, 0.2]);
      }
    }
    // the coping throws boards back: black right under it
    if (!r.bare) { const M = Math.max(2, Math.ceil(L / 0.35)), rows = []; for (let i = 0; i <= M; i++) { if (i % 20 === 19) yield; const q = at(r.loop && i === M ? L - 1e-6 : (i / M) * L), a = [q.x + q.nx * S0 * 0.045, q.z + q.nz * S0 * 0.045], b = [q.x + q.nx * S0 * 0.13, q.z + q.nz * S0 * 0.13], A = on(a[0], a[1], q.y + 0.1, true), B = on(b[0], b[1], q.y + 0.1, true); rows.push({ a: [A[0], Math.min(A[1], q.y - 0.03), A[2]], b: B, v: (i / M) * L, k: ok(q.x, q.z) ? 0.6 + 0.3 * Math.sin(i * 0.37) : 0 }); } quads(rows, EDGE); }
    const m = at(L / 2), w = foot(m) + 2; gates.push({ x: m.x + m.nx * S0 * w, z: m.z + m.nz * S0 * w, dx: -m.nx * S0, dz: -m.nz * S0 });
  }
  // over the flat, from one thing to another
  const ways = []; gates.forEach((a, i) => gates.forEach((b, j) => { if (i === j) return; const d = Math.hypot(b.x - a.x, b.z - a.z); if (d > 6 && d < 34 && (b.x - a.x) * b.dx + (b.z - a.z) * b.dz > d * 0.2 && (b.x - a.x) * -a.dx + (b.z - a.z) * -a.dz > d * 0.1) ways.push({ a, b, d, k: hash(a.x + b.z, a.z - b.x, 7) }); }));
  ways.sort((p, q) => p.k - q.k); for (const [n0, { a, b, d, k }] of ways.slice(0, 40).entries()) { yield; for (let i = 0; i < (n0 < 12 ? 3 : 1); i++) { const wide = i === 2, e = wide ? 0 : (hash(a.x, b.z, i) - 0.5) * 2.2, o = (q) => [q.x - q.dz * e, q.z + q.dx * e], A = o(a), B = o(b), c = d * (0.3 + 0.15 * hash(b.x, a.z, i)); line(bend(A, [A[0] - a.dx * c, A[1] - a.dz * c], [B[0] - b.dx * c, B[1] - b.dz * c], B, wide ? 1 : 0.55), wide ? 1.4 : S.wheel, wide ? WORN : LINE, wide ? 0.7 : 0.35 + 0.4 * k); } }
  // and anywhere, where there is room: long carves over the open floor
  if (area) { const [x0, x1, z0, z1] = area, N = Math.min(260, Math.round(((x1 - x0) * (z1 - z0)) / 26)); for (let i = 0; i < N; i++) {
    const q = [0, 1, 2, 3, 4].map((j) => hash(x0 + z1, x1 - z0, i * 5 + j + 300)), x = mix(x0, x1, q[0]), z = mix(z0, z1, q[1]), a = q[2] * Math.PI * 2, go = 5 + 11 * q[3], turn = (q[4] - 0.5) * 2.2, wide = i % 5 === 4; if (!ok(x, z)) continue; yield;
    const M = Math.ceil(go / (wide ? 0.9 : 0.5)), P = [[x, z]]; for (let j = 0; j < M; j++) { const t = a + turn * (j / M), [u, v] = P[j]; P.push([u + (Math.cos(t) * go) / M, v + (Math.sin(t) * go) / M]); } line(P, wide ? 1.1 + q[3] : S.wheel, wide ? WORN : LINE, wide ? 1 : 0.45 + 0.5 * q[4]);
  } }
  return { pos, info, idx, n };
}

const v3 = (c) => `vec3(${c.map((v) => v.toFixed(3)).join(', ')})`;
export function skatedMesh(M, snow) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(M.pos, 3)); g.setAttribute('aMark', new THREE.Float32BufferAttribute(M.info, 4)); g.setIndex(M.idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { uSnow: snow, uSnowOn: { value: SNOW.on.swept } },
    vertexShader: 'attribute vec4 aMark; varying vec4 vM; varying vec3 vW; varying float vFar; void main() { vM = aMark; vW = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vFar = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec4 vM; varying vec3 vW; varying float vFar;
${SNOW_HEAD}void main() {
  float far = smoothstep(95.0, 35.0, vFar) * (1.0 - smoothstep(0.0, 0.5, uSnow.x)), k = clamp(vM.w, 0.0, 1.0) * far; if (k < 0.01) discard;
  float a = abs(vM.x), v = vM.y; vec3 to;
  if (vM.z < 0.5) { k *= smoothstep(1.0, 0.35, a) * (0.35 + 0.65 * smoothstep(0.25, 0.7, kSnowN(vec2(v * 1.7, vW.x * 0.7)))) * (0.6 + 0.4 * kSnowN(vW.xz * 37.0)); to = ${v3(SKATED.line)}; }
  else if (vM.z < 1.5) { float in1 = vM.x * 0.5 + 0.5, n = kSnowN(vec2(v * 2.3, in1 * 2.0)) * 0.6 + kSnowN(vec2(v * 9.0, in1 * 7.0 + 5.0)) * 0.4; k = min(1.0, k * 1.35) * smoothstep(1.0, 0.25, in1 * (0.7 + 0.9 * (1.0 - n))) * (0.6 + 0.4 * n); to = ${v3(SKATED.edge)}; }
  else if (vM.z > 2.5) { k *= smoothstep(1.0, 0.0, a) * smoothstep(0.15, 0.8, kSnowN(vW.xz * 0.9) * 0.6 + kSnowN(vW.xz * 3.1) * 0.4); to = ${v3(SKATED.worn)}; }
  else { k *= smoothstep(1.0, 0.1, a) * smoothstep(0.2, 0.75, kSnowN(vec2(v * 1.2, vM.x * 2.5 + 3.0))) * (0.5 + 0.5 * kSnowN(vec2(v * 6.0, vM.x * 9.0))); to = ${v3(SKATED.rub)}; }
  gl_FragColor = vec4(mix(vec3(1.0), to, k), 1.0); }`,
  }));
  m.renderOrder = 2; m.name = 'skated'; return m;
}
