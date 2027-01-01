// Ball diamonds. The map says where a ball field is, not where its home plate is, and a field that is square on the map could have it in any corner.
// The photo knows: the infield is the one patch of bare dirt on it, round on the side of the outfield, with its corner at home. So each
// field of the map is laid over the photo and the diamond that fits it best is taken, in any of four directions, of the sizes the games
// are played on; a field whose photo shows none (grown over, or gone) gets none. Pure; place.js asks, render.js (layCourts) paints.
// tests/diamonds.accuracy.test.js
import { boxRound } from './carparks.js';

// m. base: from base to base; pitch: home plate to the pitcher's; reach: how far round the pitcher's the dirt goes; grass: the middle of the infield is a lawn
export const KINDS = {
  softball: { base: 18.29, pitch: 13.11, reach: [15.5, 18.3, 20.5, 23], grass: false },
  little: { base: 18.29, pitch: 14.02, reach: [15.24, 17.5], grass: true },
  hardball: { base: 27.43, pitch: 18.44, reach: [25, 27.5, 30], grass: false },
  baseball: { base: 27.43, pitch: 18.44, reach: [26.5, 28.96, 31], grass: true },
};
export const BALL = { back: [1.5, 4, 8], lawn: [1.4, 3.2], mound: 2.75, home: 3.9, fit: 0.62, red: 22, tint: 13, cell: 1.5, most: 10, least: 34, bag: 0.38, line: 0.09, stop: 7.5, panel: 3, wing: 4, high: 4.5 };      // back: dirt behind home; lawn: bare inside the base lines, and before second and third; fit: how well it has to agree; red, tint: how much lighter or redder the dirt has to be than the grass
const SH = Math.SQRT1_2, inRing = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].z > z) !== (r[j].z > z) && x < ((r[j].x - r[i].x) * (z - r[i].z)) / (r[j].z - r[i].z) + r[i].x) c = !c; return c; };

// is there dirt, at a, b from the pitcher's (each along a foul line, towards home)?
function bare(K, R, back, a, b) {
  const h = K.pitch * SH; if (a > h + back || b > h + back || a * a + b * b > R * R) return false; if (!K.grass) return true;
  const x = h - a, y = h - b; return !(x > BALL.lawn[0] && y > BALL.lawn[0] && x < K.base - BALL.lawn[1] && y < K.base - BALL.lawn[1]) || a * a + b * b < BALL.mound ** 2 || x * x + y * y < BALL.home ** 2;
}
/** A diamond's own ground: x along one foul line, y along the other, from home plate */
export const onDiamond = (d, x, y) => ({ x: d.x + d.ax * x + d.bx * y, z: d.z + d.az * x + d.bz * y });

/** The diamond in a field { ring }, or null. read(x, z): [r, g, b] (0..255) of the photo there, or null */
export function diamondIn(field, read) {
  const B = boxRound(field.ring); if (!B || Math.min(B.l, B.w) < BALL.least) return null; const { tx, tz } = B, C = BALL.cell, nu = Math.ceil(B.l / 2 / C), nv = Math.ceil(B.w / 2 / C), W = 2 * nu + 1, H = 2 * nv + 1;
  const F = [new Float32Array(W * H), new Float32Array(W * H)], on = new Uint8Array(W * H); let n = 0; const sum = [0, 0], sq = [0, 0];
  for (let j = -nv; j <= nv; j++) for (let i = -nu; i <= nu; i++) {
    const u = i * C, v = j * C, x = B.x + tx * u - tz * v, z = B.z + tz * u + tx * v; if (!inRing(x, z, field.ring)) continue; const p = read(x, z); if (!p) continue; const k = (j + nv) * W + i + nu; on[k] = 1; n++;
    [p[0], p[0] - p[1]].forEach((f, q) => { F[q][k] = f; sum[q] += f; sq[q] += f * f; });
  }
  if (n < 300) return null; const mean = sum.map((s) => s / n), dev = sq.map((s, q) => Math.sqrt(Math.max(1e-6, s / n - mean[q] ** 2)));
  // how well dirt there agrees with the photo: the better of two correlations, by how light and by how red it is
  const score = (cu, cv, su, sv, K, R, back) => {
    const r = Math.ceil(R / C), iu = Math.round(cu / C), iv = Math.round(cv / C); let m = 0, all = 0, s0 = 0, s1 = 0;
    for (let j = Math.max(-nv, iv - r); j <= Math.min(nv, iv + r); j++) for (let i = Math.max(-nu, iu - r); i <= Math.min(nu, iu + r); i++) { const k = (j + nv) * W + i + nu; if (!bare(K, R, back, su * (i * C - cu), sv * (j * C - cv))) continue; all++; if (!on[k]) continue; m++; s0 += F[0][k]; s1 += F[1][k]; }
    if (m < 60 || n - m < 60 || m < all * 0.72) return { fit: 0 }; let fit = 0; [s0, s1].forEach((s, q) => { const inn = s / m, out = (sum[q] - s) / (n - m); if (inn - out < [BALL.red, BALL.tint][q]) return; fit = Math.max(fit, ((inn - out) * Math.sqrt(m * (n - m))) / n / dev[q]); }); return { fit };
  };
  // (home has its back to the edge of the field: of a round patch of dirt all four corners look alike)
  const out = (u, v, du, dv) => { let t = 0; while (t < 40 && inRing(B.x + tx * (u + du * t) - tz * (v + dv * t), B.z + tz * (u + du * t) + tx * (v + dv * t), field.ring)) t += 2; return t; }, behind = (hu, hv, su, sv) => Math.max(out(hu, hv, su, 0), out(hu, hv, 0, sv));
  // (and mappers cut that corner off, where the backstop runs across it)
  const cuts = field.ring.map((a, i) => { const b = field.ring[(i + 1) % field.ring.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1.2 || l > 14) return null; const at = (x, z) => [(x - B.x) * tx + (z - B.z) * tz, -(x - B.x) * tz + (z - B.z) * tx], [u, v] = at(a.x, a.z), [p, q] = at(b.x, b.z); return { u: (u + p) / 2, v: (v + q) / 2, du: (p - u) / l, dv: (q - v) / l }; }).filter(Boolean);
  const cut = (hu, hv, su, sv) => cuts.some((c) => Math.abs((c.du * su + c.dv * sv) * SH) < 0.4 && Math.hypot(c.u - hu, c.v - hv) < 16 && (c.u - hu) * su + (c.v - hv) * sv > 0);
  let best = null; const ALL = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const tryAt = (name, cu, cv, su, sv, R, back) => { const K = KINDS[name], { fit } = score(cu, cv, su, sv, K, R, back); if (!fit || (best && fit + 0.06 < best.rank)) return; const h = K.pitch * SH, hu = cu + su * h, hv = cv + sv * h, rank = fit - Math.min(0.15, 0.006 * Math.max(0, behind(hu, hv, su, sv) - 10)) + (cut(hu, hv, su, sv) ? 0.06 : 0); if (!best || rank > best.rank + 1e-6) best = { rank, fit, name, cu, cv, su, sv, R, back }; };
  for (const name of Object.keys(KINDS)) {
    const K = KINDS[name]; if (K.base > 20 && Math.min(B.l, B.w) < 46) continue; const was = best; best = null;
    for (let cu = -B.l / 2 + 9; cu <= B.l / 2 - 9; cu += 3) for (let cv = -B.w / 2 + 9; cv <= B.w / 2 - 9; cv += 3) for (const [su, sv] of ALL) tryAt(name, cu, cv, su, sv, K.reach[1], 4);
    if (best) for (const step of [1.5, 0.75]) { const b = best; for (const R of K.reach) for (const back of BALL.back) for (const [su, sv] of step > 1 ? ALL : [[b.su, b.sv]]) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) tryAt(name, b.cu + i * step, b.cv + j * step, su, sv, R, back); }
    if (was && (!best || was.rank >= best.rank - 0.03)) best = was;      // (a lawn in the middle has to show)
  }
  if (!best || best.fit < BALL.fit) return null; const { name, cu, cv, su, sv, R, back, fit } = best, K = KINDS[name], h = K.pitch * SH, hu = cu + su * h, hv = cv + sv * h;
  // (and where the dirt ends there has to be grass: half a field dug up is no infield)
  let m = 0; const rim = [0, 0], inn = [0, 0]; let w = 0; for (let j = -nv; j <= nv; j++) for (let i = -nu; i <= nu; i++) { const k = (j + nv) * W + i + nu; if (!on[k]) continue; const a = su * (i * C - cu), b = sv * (j * C - cv), r = Math.hypot(a, b); if (a > h || b > h || r < R - 5 || r > R + 6) continue; if (r < R - 1.5) { w++; inn[0] += F[0][k]; inn[1] += F[1][k]; } else if (r > R + 2) { m++; rim[0] += F[0][k]; rim[1] += F[1][k]; } }
  if (m < 20 || w < 20 || !(inn[0] / w - rim[0] / m > BALL.red * 0.7 || inn[1] / w - rim[1] / m > BALL.tint * 0.7)) return null;
  const D = { id: field.id, kind: name, x: B.x + tx * hu - tz * hv, z: B.z + tz * hu + tx * hv, ax: -su * tx, az: -su * tz, bx: sv * tz, bz: -sv * tx, R, back, fit, ring: field.ring };
  if (D.ax * D.bz - D.az * D.bx < 0) { [D.ax, D.bx] = [D.bx, D.ax]; [D.az, D.bz] = [D.bz, D.az]; } return D;      // (always first base on the same hand)
}

// (by the angle round the pitcher's: how far out the dirt goes, and the point r out)
const far = (c, s, lim) => Math.min(c > 1e-6 ? lim / c : Infinity, s > 1e-6 ? lim / s : Infinity), angles = (n) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2 + Math.PI / 4);
const edge = (d, t) => Math.min(d.R, far(Math.cos(t), Math.sin(t), KINDS[d.kind].pitch * SH + d.back)), round = (d, t, r) => { const h = KINDS[d.kind].pitch * SH; return onDiamond(d, h - Math.cos(t) * r, h - Math.sin(t) * r); }, rim = (d, n) => angles(n).map((t) => round(d, t, edge(d, t)));
/** The dirt, as simple polygons that don't overlap but for the small circles */
export function dirtOf(d, n = 40) {
  const K = KINDS[d.kind], h = K.pitch * SH; const disc = (x, y, r) => Array.from({ length: 24 }, (_, i) => onDiamond(d, x + Math.cos(i * 0.2618) * r, y + Math.sin(i * 0.2618) * r)), at = (t, r) => round(d, t, r), outer = (t) => edge(d, t), turn = angles(n); if (!K.grass) return d.back < BALL.home ? [rim(d, n), disc(0, 0, BALL.home)] : [rim(d, n)];
  const near = h - BALL.lawn[0], back = K.base - BALL.lawn[1] - h, inner = (t) => { const c = Math.cos(t), s = Math.sin(t); return Math.min(far(c, s, near), far(-c, -s, back)); }, out = [];
  for (let i = 0; i < n; i++) { const t = turn[i], u = turn[(i + 1) % n]; out.push([at(t, inner(t)), at(t, Math.max(inner(t) + 0.05, outer(t))), at(u, Math.max(inner(u) + 0.05, outer(u))), at(u, inner(u))]); } return [...out, disc(h, h, BALL.mound), disc(0, 0, BALL.home)];
}
/** All of the infield, its lawn too: one polygon */
export const infieldOf = (d) => rim(d, 40);

/** Everything white: foul lines as far as the field goes, batter's boxes, the circle, the bags, home plate and the pitcher's. Quads [a, b, c, d] */
export function chalkOf(d) {
  const K = KINDS[d.kind], out = [], h = BALL.line / 2, P = (x, y) => onDiamond(d, x, y), quad = (...p) => out.push(p.map(([x, y]) => P(x, y))), seg = (x0, y0, x1, y1, w = h) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / l, dy = (y1 - y0) / l, n = Math.max(1, Math.round(l / 5)); for (let i = 0; i < n; i++) { const s = (i / n) * l, e = ((i + 1) / n) * l; quad([x0 + dx * s + dy * w, y0 + dy * s - dx * w], [x0 + dx * s - dy * w, y0 + dy * s + dx * w], [x0 + dx * e - dy * w, y0 + dy * e + dx * w], [x0 + dx * e + dy * w, y0 + dy * e - dx * w]); } };
  const reach = (ax, ay) => { let s = K.base + 4; while (s < 125) { const p = P(ax * (s + 2), ay * (s + 2)); if (!inRing(p.x, p.z, d.ring)) break; s += 1; } return s; }, sq = (x, y, r = BALL.bag / 2) => quad([x - r, y - r], [x - r, y + r], [x + r, y + r], [x + r, y - r]);
  seg(2, 0, reach(1, 0), 0); seg(0, 2, 0, reach(0, 1)); sq(K.base - BALL.bag / 2, BALL.bag / 2); sq(K.base, K.base); sq(BALL.bag / 2, K.base - BALL.bag / 2);
  // along the line from home to the pitcher's: p that way, q across it
  const T = (p, q) => [(p + q) * SH, (p - q) * SH], box = (p0, q0, p1, q1) => { const C = [T(p0, q0), T(p1, q0), T(p1, q1), T(p0, q1)]; C.forEach((a, i) => { const b = C[(i + 1) % 4]; seg(a[0], a[1], b[0], b[1], 0.035); }); };
  const big = K.base > 20, [l, w] = big ? [1.83, 1.22] : [2.13, 0.91]; for (const s of [-1, 1]) box(0.22 - l / 2, s * 0.37, 0.22 + l / 2, s * (0.37 + w));
  quad(T(0.43, -0.215), T(0.215, -0.215), T(0.215, 0.215), T(0.43, 0.215)); quad(T(0.215, -0.215), T(0, 0), T(0, 0), T(0.215, 0.215)); quad(T(K.pitch, -0.3), T(K.pitch, 0.3), T(K.pitch + 0.15, 0.3), T(K.pitch + 0.15, -0.3));
  if (!K.grass) for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.28319, b = ((i + 1) / 20) * 6.28319, m = T(K.pitch, 0), r = 2.44; seg(m[0] + Math.cos(a) * r, m[1] + Math.sin(a) * r, m[0] + Math.cos(b) * r, m[1] + Math.sin(b) * r, 0.035); }
  return out;
}

/** The backstop behind home, and a bench for either team behind its wire. Items for dressing.js. stop(x, z): nothing there */
export function standsOf(d, stop = () => false) {
  const out = [], k = d.R * 7.3 % 1 < 0.5 ? 0.2 : 0.8, T = (p, q) => onDiamond(d, (p + q) * SH, (p - q) * SH), yaw = (dx, dz) => Math.atan2(-dz, dx);
  const wire = (a, b) => { const w = Math.hypot(b.x - a.x, b.z - a.z); if ([0, 0.25, 0.5, 0.75, 1].some((t) => stop(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t))) return false; out.push({ t: 'chainlink', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: yaw(b.x - a.x, b.z - a.z), w, k, tall: BALL.high, court: true }); return true; };
  const S = BALL.stop, W = BALL.panel; wire(T(-S, -W), T(-S, 0)); wire(T(-S, 0), T(-S, W));
  for (const s of [-1, 1]) {      // along the foul line of this side: q is to first base
    const q = s * W, x0 = (-S + q) * SH, y0 = (-S - q) * SH, along = s > 0 ? [1, 0] : [0, 1]; let clear = true;
    for (let i = 0; i < BALL.wing; i++) { const at = (j) => onDiamond(d, x0 + along[0] * j * W, y0 + along[1] * j * W); clear = wire(at(i), at(i + 1)) && clear; }
    if (clear) for (const j of [6.4, 8.6]) { const off = -1.5, p = onDiamond(d, x0 + along[0] * j + along[1] * off, y0 + along[1] * j + along[0] * off), e = onDiamond(d, x0 + along[0] * (j + 1), y0 + along[1] * (j + 1)), o = onDiamond(d, x0 + along[0] * j, y0 + along[1] * j); if (!stop(p.x, p.z)) out.push({ t: 'bench', x: p.x, z: p.z, yaw: yaw(e.x - o.x, e.z - o.z), k, court: true }); }
  }
  return out;
}

/** The diamonds of all these fields, the nearest first, with what stands behind home. look(ring): what reads the photo there, or null; walk(x, z): a footpath, which only stays free */
export function diamondsOf(fields, look, { R = Infinity, stop = () => false, walk = () => false } = {}) {
  const mid = (f) => Math.hypot(f.ring.reduce((s, p) => s + p.x, 0), f.ring.reduce((s, p) => s + p.z, 0)) / f.ring.length, out = [];
  for (const f of [...fields].sort((a, b) => mid(a) - mid(b)).slice(0, BALL.most)) { const read = look(f.ring), d = read && diamondIn(f, read); if (!d || infieldOf(d).some((p) => [1, 0.85, 0.7, 0.55, 0.4, 0.2].some((k) => { const m = KINDS[d.kind].pitch * SH, c = onDiamond(d, m, m), x = c.x + (p.x - c.x) * k, z = c.z + (p.z - c.z) * k; return Math.hypot(x, z) > R || stop(x, z); }))) continue; d.stands = standsOf(d, (x, z) => stop(x, z) || walk(x, z)); out.push(d); }
  // (two fields back to back: no bench of one on the other's side of its wire)
  for (const d of out) d.stands = d.stands.filter((q) => q.t !== 'bench' || !out.some((o) => o !== d && o.stands.some((w) => w.t === 'chainlink' && Math.hypot(w.x - q.x, w.z - q.z) < 4))); return out;
}
