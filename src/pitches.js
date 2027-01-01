// The courts and playing fields of the real map, with their lines, hoops, nets and goals, and the playgrounds. From above a basketball court is a
// blur of two colors with no hoop over it; the map knows what is played there and where it ends. The measures are those of the
// games themselves (FIBA and, in North America, high school; ITF; FIVB; FIFA; USA Pickleball). Pure: place.js asks, render.js (buildRoads) paints.
// tests/pitches.accuracy.test.js
import { boxRound } from './carparks.js';
import { CHIPS } from './courtyards.js';

const M = (l, w, line = 0.05) => ({ l, w, line });
export const SPORT = {       // m: as long and wide as it is played on; fit: how much smaller the map's outline may make it; run: kept free round it
  basketball: { ...M(28, 15), fit: 0.74, run: [0.6, 0.4], most: 8 },
  tennis: { ...M(23.77, 10.97), fit: 0.93, run: [3.6, 2.3], around: [4, 1.8], most: 16 },
  pickleball: { ...M(13.41, 6.1), fit: 0.93, run: [1.4, 0.9], around: [1.6, 0.7], most: 16 },
  padel: { ...M(20, 10), fit: 0.93, run: [0.8, 0.6], most: 16 },
  volleyball: { ...M(18, 9), fit: 0.85, run: [1, 1], most: 8 },
  beachvolleyball: { ...M(16, 8), fit: 0.85, run: [1, 1], most: 8 },
  soccer: { ...M(105, 68, 0.1), fit: 0.43, run: [1.5, 1.5], most: 1 },
  futsal: { ...M(40, 20, 0.08), fit: 0.4, run: [0.8, 0.6], most: 2 },
};
const US = { l: 25.6, w: 15.24, arc: 6.02, key: [3.66, 5.79], ring: 1.6 }, FIBA = { l: 28, w: 15, arc: 6.75, key: [4.9, 5.8], ring: 1.575 };
export const HALF = { l: 14, w: 15, least: 0.66 };      // half a basketball court, one hoop
const NAMES = { basketball: 'basketball', streetball: 'basketball', tennis: 'tennis', pickleball: 'pickleball', padel: 'padel', volleyball: 'volleyball', beachvolleyball: 'beachvolleyball', soccer: 'soccer', football: 'soccer', futsal: 'futsal', handball: 'futsal', five_a_side: 'futsal' };
const SOFT = /^(grass|artificial_turf|sand|dirt|earth|ground|gravel|fine_gravel|unpaved|mud|woodchips)$/;
const off = (v) => v && v !== 'no', mix = (a, b) => { let h = Math.imul(Math.round(a * 10), 374761393) ^ Math.imul(Math.round(b * 10), 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const inRing = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].z > z) !== (r[j].z > z) && x < ((r[j].x - r[i].x) * (z - r[i].z)) / (r[j].z - r[i].z) + r[i].x) c = !c; return c; };
/** A court's own (u along, v across) on the ground */
export const onCourt = (c, u, v) => ({ x: c.x + c.tx * u - c.tz * v, z: c.z + c.tz * u + c.tx * v });
const cornersIn = (c, ring, slack) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([i, k]) => { const p = onCourt(c, i * (c.l / 2 - slack), k * (c.w / 2 - slack)); return inRing(p.x, p.z, ring); });

/** The courts in one outline, side by side if there is room for more: [{ x, z, tx, tz, l, w, sport, half? }] */
export function courtsIn(ring, sport, { na = false } = {}) {
  const S = SPORT[sport], B = boxRound(ring); if (!S || !B) return []; const size = sport === 'basketball' ? (na ? US : FIBA) : S; let best = null;
  for (const turn of [0, 1]) for (let n = 1; n <= S.most; n++) for (let m = 1; m * n <= S.most; m++) {      // n beside each other, m in a row; turn: along the box or across it
    const L = (turn ? B.w : B.l) / m, W = (turn ? B.l : B.w) / n; const [ru, rv] = n * m > 1 ? S.run : [0, 0]; let k = Math.min((L - 2 * ru) / size.l, (W - 2 * rv) / size.w), l, w;      // (one alone may be drawn to its lines)
    if (sport === 'soccer' || sport === 'futsal') { l = Math.min(L - 2 * ru, size.l * 1.1); w = Math.min(W - 2 * rv, size.w * 1.1); k = Math.min(l / size.l, w / size.w, 1); if (w > l * 0.9) continue; } else { k = Math.min(1, k); l = size.l * k; w = size.w * k; }
    if (!(k >= S.fit)) continue; const score = (n * m * l * w * k * k) / (B.l * B.w); if (!best || score > best.score + 0.02) best = { score, turn, n, m, L, W, l, w, run: [Math.max(0, Math.min(S.run[0] * 1.5, (L - l) / 2)), Math.max(0, Math.min(S.run[1] * 1.5, (W - w) / 2))] };
  }
  if (!best && sport === 'basketball') {      // too small for a whole one: one hoop, at an end
    const k = Math.max(Math.min(1, (B.l - 0.6) / HALF.l, (B.w - 0.6) / HALF.w), 0), q = Math.max(Math.min(1, (B.w - 0.6) / HALF.l, (B.l - 0.6) / HALF.w), 0), across = q > k + 0.02, s = Math.max(k, q); if (s < HALF.least) return [];
    const c = { x: B.x, z: B.z, tx: across ? -B.tz : B.tx, tz: across ? B.tx : B.tz, l: HALF.l * s, w: HALF.w * s, sport, na, half: true, run: [0.3, 0.3] }; return cornersIn(c, ring, 0.8) ? [c] : [];
  }
  if (!best) return [];
  const { turn, n, m, L, W, l, w, run } = best, tx = turn ? -B.tz : B.tx, tz = turn ? B.tx : B.tz, out = [];
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const u = (j + 0.5 - m / 2) * L, v = (i + 0.5 - n / 2) * W, c = { x: B.x + tx * u - tz * v, z: B.z + tz * u + tx * v, tx, tz, l, w, sport, na, run }, field = /^(soccer|futsal)$/.test(sport);
    for (const k of field ? [1, 0.94, 0.88, 0.82, 0.76, 0.7] : [1]) { const q = { ...c, l: l * k, w: w * k }; if (cornersIn(q, ring, field ? 0.3 : 0.8)) { out.push(q); break; } } }      // (a field inside a running track has round ends)
  return out;
}

/** Every court and playground out in the open: { courts: [{ …, ring, paint (laid hard: it gets its color), soft }], play: [{ x, z, ring? }], fields: [{ id, ring }], for ball games }. stop(x, z): a park, a house or a street is there */
export function pitchesOf(around, local, { R = Infinity, stop = () => false, na = false } = {}) {
  const courts = [], play = [], fields = [], seen = new Set(); for (const el of around) {
    const t = el.tags || {}; if (!/^(pitch|playground)$/.test(t.leisure || '') || seen.has(`${el.type}${el.id}`) || off(t.indoor) || off(t.covered) || off(t.building) || (t.location && t.location !== 'overground') || parseFloat(t.layer) > 0 || parseFloat(t.level) > 0) continue; seen.add(`${el.type}${el.id}`);
    let pts = el.type === 'node' ? [] : local(el); if (pts.length > 3 && Math.hypot(pts[0].x - pts.at(-1).x, pts[0].z - pts.at(-1).z) < 0.05) pts = pts.slice(0, -1);
    if (t.leisure === 'playground') { if (/skate|ramp/.test(t.playground || '')) continue; if (pts.length > 2) { const B = boxRound(pts); if (B && B.l * B.w > 20) play.push({ id: el.id, x: B.x, z: B.z, box: B, ring: pts }); } else if (el.type === 'node') { const [p] = local(el); if (p) play.push({ id: el.id, x: p.x, z: p.z }); } continue; }
    const games = String(t.sport || '').split(/[;,]/).map((s) => s.trim()); if (pts.length < 3 || games.some((s) => /skate|bmx/.test(s))) continue;
    if (games.some((s) => /^(baseball|softball)$/.test(s)) && pts.every((p) => Math.hypot(p.x, p.z) < R + 60)) { fields.push({ id: el.id, ring: pts }); continue; }      // (where home plate is the photo has to say: diamonds.js)
    let sport = games.map((s) => NAMES[s]).find(Boolean); if (!sport) continue; if (sport === 'volleyball' && t.surface === 'sand') sport = 'beachvolleyball';
    const B = boxRound(pts); if (!B) continue; if (sport === 'soccer' && B.l < 48) sport = 'futsal';
    for (const c of courtsIn(pts, sport, { na })) {
      const free = [-0.5, -0.25, 0, 0.25, 0.5].every((i) => [-0.5, -0.25, 0, 0.25, 0.5].every((k) => { const p = onCourt(c, i * c.l, k * c.w); return Math.hypot(p.x, p.z) < R && !stop(p.x, p.z); })); if (!free) continue;
      // (drawn to its lines: what is laid goes on past them, as far as nothing is in the way)
      if (c.run[0] < 0.6 && /^(tennis|pickleball)$/.test(sport)) { const [a, b] = SPORT[sport].around; for (const k of [1, 0.6, 0.3]) { const L = c.l / 2 + a * k, W = c.w / 2 + b * k; if ([-1, -0.5, 0, 0.5, 1].every((i) => [-1, 1].every((j) => [onCourt(c, i * L, j * W), onCourt(c, j * L, i * W)].every((p) => !stop(p.x, p.z))))) { c.run = [a * k, b * k]; break; } } }
      const hard = /^(basketball|tennis|pickleball|padel|volleyball)$/.test(sport) && !SOFT.test(t.surface || ''); courts.push({ ...c, id: el.id, na, paint: hard, surface: t.surface || '', k: mix(c.x, c.z) });
    }
  }
  return { courts, play, fields };
}

/** The lines of a court, as quads [a, b, c, d] with their top up */
export function courtLines(c) {
  const out = [], S = SPORT[c.sport], h = S.line / 2 + 0.01, L = c.l / 2, W = c.w / 2, P = (u, v) => onCourt(c, u, v);
  const seg = (u0, v0, u1, v1) => { const n = Math.hypot(u1 - u0, v1 - v0) || 1, du = ((u1 - u0) / n) * h, dv = ((v1 - v0) / n) * h; out.push([P(u0 - du + dv, v0 - dv - du), P(u0 - du - dv, v0 - dv + du), P(u1 + du - dv, v1 + dv + du), P(u1 + du + dv, v1 + dv - du)]); };
  const arc = (u, v, r, a0, a1, n = Math.max(6, Math.ceil((Math.abs(a1 - a0) * Math.sqrt(r)) * 4))) => { for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n; seg(u + Math.cos(a) * r, v + Math.sin(a) * r, u + Math.cos(b) * r, v + Math.sin(b) * r); } };
  const rect = (u0, v0, u1, v1) => { seg(u0, v0, u1, v0); seg(u1, v0, u1, v1); seg(u1, v1, u0, v1); seg(u0, v1, u0, v0); };
  rect(-L, -W, L, W);
  if (c.sport === 'basketball') {
    const A = c.na ? US : FIBA, s = c.half ? c.w / 15 : c.w / A.w; for (const e of c.half ? [-1] : [-1, 1]) {
      const E = e * L, ring = E - e * A.ring * s, kw = (A.key[0] * s) / 2, kd = E - e * A.key[1] * s, r = A.arc * s, side = Math.min(W - 0.9 * s, r), t = Math.asin(side / r); seg(E, -kw, kd, -kw); seg(kd, -kw, kd, kw); seg(kd, kw, E, kw);
      const mid = e > 0 ? Math.PI : 0; arc(kd, 0, 1.8 * s, mid - Math.PI / 2, mid + Math.PI / 2); arc(ring, 0, r, mid - t, mid + t); const foot = ring - e * Math.cos(t) * r; if ((foot - E) * -e > 0.05) for (const k of [-1, 1]) seg(E, k * side, foot, k * side);
    }
    if (!c.half) { seg(0, -W, 0, W); arc(0, 0, 1.8 * s, 0, Math.PI * 2); }
  } else if (c.sport === 'tennis') { const k = c.l / S.l, v = 4.115 * k, u = 6.4 * k; for (const e of [-1, 1]) { seg(-L, e * v, L, e * v); seg(e * u, -v, e * u, v); seg(e * L, 0, e * (L - 0.1), 0); } seg(-u, 0, u, 0); }
  else if (c.sport === 'padel') { const u = (6.95 * c.l) / S.l; for (const e of [-1, 1]) seg(e * u, -W, e * u, W); seg(-u, 0, u, 0); }
  else if (c.sport === 'pickleball') { const u = (2.13 * c.l) / S.l; for (const e of [-1, 1]) { seg(e * u, -W, e * u, W); seg(e * u, 0, e * L, 0); } }
  else if (c.sport === 'volleyball') { const u = (3 * c.l) / S.l; seg(0, -W, 0, W); for (const e of [-1, 1]) seg(e * u, -W, e * u, W); }
  else if (c.sport === 'soccer') {
    const k = Math.min(1, c.l / 100, c.w / 64); seg(0, -W, 0, W); arc(0, 0, 9.15 * k, 0, Math.PI * 2); for (const e of [-1, 1]) { const E = e * L, box = (d, w) => { const u = E - e * d * k, v = (w * k) / 2; seg(E, -v, u, -v); seg(u, -v, u, v); seg(u, v, E, v); }; box(16.5, 40.32); box(5.5, 18.32); const s = E - e * 11 * k, t = Math.acos(5.5 / 9.15), mid = e > 0 ? Math.PI : 0; arc(s, 0, 9.15 * k, mid - t, mid + t); seg(s - 0.06, 0, s + 0.06, 0); }
  } else if (c.sport === 'futsal') { const k = Math.min(1, c.w / 20), r = 6 * k, g = 1.5; seg(0, -W, 0, W); arc(0, 0, 3 * k, 0, Math.PI * 2); for (const e of [-1, 1]) { const E = e * L, mid = e > 0 ? Math.PI : 0, a = Math.PI / 2; seg(E - e * r, -g, E - e * r, g); arc(E, g, r, a, mid); arc(E, -g, r, -a, -mid); } }
  return out;
}
/** What is laid: the court and what is free round it, and the color inside. [{ part: 'out' | 'in' | 'key', q: [4 corners] }] */
export function courtFloor(c) {
  const [a, b] = c.run, q = (u0, v0, u1, v1) => [onCourt(c, u0, v0), onCourt(c, u1, v0), onCourt(c, u1, v1), onCourt(c, u0, v1)], L = c.l / 2, W = c.w / 2, out = [{ part: 'out', q: q(-L - a, -W - b, L + a, W + b) }, { part: 'in', q: q(-L, -W, L, W) }];
  if (c.sport === 'basketball') { const A = c.na ? US : FIBA, s = c.half ? c.w / 15 : c.w / A.w, kw = (A.key[0] * s) / 2; for (const e of c.half ? [-1] : [-1, 1]) out.push({ part: 'key', q: q(Math.min(e * L, e * (L - A.key[1] * s)), -kw, Math.max(e * L, e * (L - A.key[1] * s)), kw) }); }
  return out;
}
export const LINK = { h: 3, panel: 3, gap: 7, gate: 2.6, room: 0.5, from: 2.2 };      // m: how high the fence round tennis courts is, from post to post; courts this near to each other share one; a way in this wide, this far from a corner; off what is laid
/** The fence round tennis and pickleball courts: straight panels [{ x, z, yaw, w, k }], those of a row of courts round all of them, with two ways in. stop(x, z): none there */
export function fencesOf(courts, stop = () => false) {
  const C = courts.filter((c) => /^(tennis|pickleball)$/.test(c.sport) && c.paint), out = [], left = new Set(C); while (left.size) {
    const [c] = left, group = [c]; left.delete(c); const reach = (q) => q.w / 2 + q.run[1], along = (a, b) => ({ u: (b.x - a.x) * a.tx + (b.z - a.z) * a.tz, v: -(b.x - a.x) * a.tz + (b.z - a.z) * a.tx });
    for (let i = 0; i < group.length; i++) for (const q of [...left]) { const a = group[i], d = along(a, q); if (Math.abs(a.tx * q.tz - a.tz * q.tx) > 0.06) continue; if (Math.abs(d.v) < reach(a) + reach(q) + LINK.gap && Math.abs(d.u) < (a.l + q.l) / 2 + a.run[0] + q.run[0] + LINK.gap) { group.push(q); left.delete(q); } }
    const P = group.flatMap((q) => courtFloor(q)[0].q).map((p) => along(c, p)), u0 = Math.min(...P.map((p) => p.u)) - LINK.room, u1 = Math.max(...P.map((p) => p.u)) + LINK.room, v0 = Math.min(...P.map((p) => p.v)) - LINK.room, v1 = Math.max(...P.map((p) => p.v)) + LINK.room;
    const ring = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; ring.forEach(([au, av], i) => {
      const [bu, bv] = ring[(i + 1) % 4], l = Math.hypot(bu - au, bv - av), du = (bu - au) / l, dv = (bv - av) / l, gate = i % 2 === 0;      // (the ways in: on both long sides of the court, at opposite corners)
      for (const [s0, s1] of gate ? [[0, LINK.from], [LINK.from + LINK.gate, l]] : [[0, l]]) { const n = Math.max(1, Math.round((s1 - s0) / LINK.panel)), w = (s1 - s0) / n; for (let k = 0; k < n; k++) {
        const s = s0 + (k + 0.5) * w, p = onCourt(c, au + du * s, av + dv * s), e = [-0.5, -0.25, 0.25, 0.5].map((t) => onCourt(c, au + du * (s + t * w), av + dv * (s + t * w))); if ([p, ...e].some((q) => stop(q.x, q.z))) continue;
        const dx = c.tx * du - c.tz * dv, dz = c.tz * du + c.tx * dv; out.push({ x: p.x, z: p.z, yaw: Math.atan2(-dz, dx), w, k: c.k });
      } }
    });
  }
  return out;
}
// how an item (dressing.js) turns so that its +z looks along (dx, dz)
const yawTo = (dx, dz) => Math.atan2(dx, dz);
/** What stands on them: hoops, nets, goals. Items for dressing.js */
export function courtThings(c) {
  const put = (t, u, v, e, more = {}) => ({ t, ...onCourt(c, u, v), yaw: yawTo(c.tx * e, c.tz * e), k: c.k, court: true, ...more }), L = c.l / 2;
  if (c.sport === 'basketball') { const A = c.na ? US : FIBA, s = c.half ? c.w / 15 : c.w / A.w, reach = A.ring * s + 0.5; return (c.half ? [-1] : [-1, 1]).map((e) => put('hoop', e * (L + 0.5), 0, -e, { reach })); }
  if (c.sport === 'tennis') return [put('tennisnet', 0, 0, 1)]; if (c.sport === 'padel') return [put('tennisnet', 0, 0, 1, { w: 10 })]; if (c.sport === 'pickleball') return [put('pickleballnet', 0, 0, 1)]; if (c.sport === 'volleyball') return [put('volleynet', 0, 0, 1)]; if (c.sport === 'beachvolleyball') return [put('volleynet', 0, 0, 1)];
  const t = c.sport === 'soccer' && c.w > 40 ? 'goal' : 'smallgoal', d = t === 'goal' ? 1 : 0.5; return [-1, 1].map((e) => put(t, e * (L + d), 0, -e));
}
/** A playground: chips with swings and a slide where there is room, else one of them. ok(x, z): free ground; keep: what stands there */
export function playThings(p, { ok = () => true, keep = [] } = {}) {
  const k = mix(p.x, p.z), dirs = p.box ? [[p.box.tx, p.box.tz]] : [[1, 0], [0, 1], [Math.SQRT1_2, Math.SQRT1_2], [Math.SQRT1_2, -Math.SQRT1_2]];
  const at = (x, z, tx, tz, u, v) => ({ x: x + tx * u - tz * v, z: z + tz * u + tx * v }), free = (x, z, tx, tz, w, d) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const q = at(x, z, tx, tz, (i * w) / 4, (j * d) / 4); if (!ok(q.x, q.z) || (p.ring && !inRing(q.x, q.z, p.ring))) return false; } return !keep.some((q) => { const dx = q.x - x, dz = q.z - z, a = Math.abs(dx * tx + dz * tz), b = Math.abs(-dx * tz + dz * tx); return a < w / 2 + q.r && b < d / 2 + q.r; }); };
  const spots = []; if (p.box) for (const a of [0, -0.25, 0.25, -0.35, 0.35]) for (const b of [0, -0.25, 0.25]) spots.push([a * p.box.l, b * p.box.w]); else for (const r of [0, 4]) for (let i = 0; i < (r ? 8 : 1); i++) spots.push([Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r]);
  for (const [w, d, what] of [[CHIPS.w, CHIPS.d, 'both'], [CHIPS.d * 0.7, CHIPS.d, 'slide'], [CHIPS.w * 0.55, 4.6, 'swings'], [3.2, 5, 'slide']]) for (const [tx, tz] of dirs) for (const turn of [0, 1]) { const ax = turn ? -tz : tx, az = turn ? tx : tz; for (const [a, b] of spots) {
    const { x, z } = at(p.x, p.z, tx, tz, a, b); if (!free(x, z, ax, az, w, d)) continue; const yaw = yawTo(-az, ax), P = (u, v) => at(x, z, ax, az, u, v), chips = { t: 'chips', x, z, yaw, k, w, d, court: true };
    return what === 'both' ? [chips, { t: 'swings', ...P(-2.75, 0), yaw, k, court: true }, { t: 'slide', ...P(2.9, 0), yaw, k: (k * 7) % 1, court: true }] : [chips, { t: what, x, z, yaw, k, court: true }];
  } }
  return [];
}
// colors by what it is laid with, where there is no photo to ask (linear, 0..1): out, in, key
const PAL = { clay: [[0.33, 0.1, 0.045], [0.36, 0.11, 0.05], 0], grey: [[0.085, 0.09, 0.095], [0.09, 0.095, 0.1], 0], concrete: [[0.3, 0.29, 0.27], [0.3, 0.29, 0.27], 0] };
const SETS = [[[0.05, 0.13, 0.1], [0.06, 0.1, 0.24], [0.05, 0.13, 0.1]], [[0.3, 0.075, 0.045], [0.07, 0.17, 0.11], [0.3, 0.075, 0.045]], [[0.07, 0.17, 0.11], [0.06, 0.14, 0.3], [0.07, 0.17, 0.11]], [[0.06, 0.1, 0.22], [0.36, 0.17, 0.045], [0.06, 0.1, 0.22]]];
/** The colors of a court: { out, in, key }, linear. seen: { out, in, key }, what the photo shows of each ([r, g, b] linear) */
export function courtColors(c, seen = null) {
  const P = PAL[/clay|brick_dust/.test(c.surface) ? 'clay' : /asphalt/.test(c.surface) ? 'grey' : /concrete|paved/.test(c.surface) ? 'concrete' : ''] || SETS[Math.floor(c.k * SETS.length) % SETS.length], base = { out: P[0], in: P[1], key: P[2] || P[1] };
  if (!seen) return base; const pick = (k) => seen[k] || base[k]; return { out: pick('out'), in: pick('in'), key: pick('key') };
}
const DARK = 0.05;
/** The middle of what a photo shows under a floor's parts, lines, shadows and players left out: read(x, z) gives [r, g, b] (0..255) or null */
export function seenOn(c, read) {
  const [a, b] = c.run, L = c.l / 2, W = c.w / 2, A = c.na ? US : FIBA, s = c.half ? c.w / 15 : c.w / A.w, got = { out: [], in: [], key: [] }, n = 26, lin = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = (i / n - 0.5) * 2 * (L + a * 0.9), v = (j / n - 0.5) * 2 * (W + b * 0.9), p = onCourt(c, u, v), q = read(p.x, p.z); if (!q) continue; const inK = c.sport === 'basketball' && Math.abs(v) < (A.key[0] * s) / 2 - 0.5 && L - Math.abs(u) < A.key[1] * s - 0.5 && Math.abs(u) < L - 0.4, part = Math.abs(u) > L + 0.3 || Math.abs(v) > W + 0.3 ? 'out' : inK ? 'key' : Math.abs(u) < L - 0.4 && Math.abs(v) < W - 0.4 ? 'in' : null; if (part) got[part].push([q[0], q[1], q[2]]); }
  const lit = (v) => { const l = v[0] * 0.3 + v[1] * 0.6 + v[2] * 0.1, k = l < DARK ? DARK / Math.max(l, 0.004) : 1; return v.map((q) => Math.min(0.6, (q + 0.002) * k)); };      // (a court in the shade of a tower isn't black)
  const mid = (l) => { if (l.length < 6) return null; const by = l.map((p) => [p, p[0] + p[1] + p[2]]).sort((x, y) => x[1] - y[1]).slice(Math.floor(l.length * 0.3), Math.ceil(l.length * 0.75)).map(([p]) => p); return lit([0, 1, 2].map((i) => lin(by.map((p) => p[i]).sort((x, y) => x - y)[by.length >> 1]))); };
  return { out: mid(got.out) || mid(got.in), in: mid(got.in), key: mid(got.key) };
}
