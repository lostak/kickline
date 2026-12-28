// What years of traffic leave on a street: manhole covers, drains at the curb, squares dug up and filled in again, cracks
// run over with tar, oil where cars stand waiting, tire marks where one stopped late. Flat pictures laid on the asphalt,
// which only darken it, so it is as lit and as wet as the street is. The same for a street every time. Pure planning
// (tests/wear.accuracy.test.js) and the sheet they are drawn on; render.js lays them.
import { pointAlong, junctionClear } from './streetscape.js';
import { inCurb } from './streets.js';

export const WS = 1024, WH = 768;                       // the sheet, px
// each: its place on the sheet (x, y, w, h), how long (along the street) and wide it is on the ground, m
export const WEAR = {
  cover: { at: [0, 0, 256, 256], size: [0.76, 0.76] }, cover2: { at: [256, 0, 256, 256], size: [0.7, 0.7] },
  patch: { at: [512, 0, 256, 256], size: [3.4, 1.7] }, patch2: { at: [768, 0, 256, 256], size: [1.7, 1.5] },
  crack: { at: [0, 256, 512, 128], size: [7, 1.7] }, crack2: { at: [512, 256, 512, 128], size: [5.6, 1.4] },
  skid: { at: [0, 384, 512, 128], size: [6.5, 1.66] }, oil: { at: [512, 384, 128, 128], size: [1.5, 1.3] }, grate: { at: [640, 384, 256, 128], size: [0.92, 0.46] }, oil2: { at: [896, 384, 128, 128], size: [0.9, 0.8] },
  pit: { at: [0, 512, 288, 232], size: [1.44, 1.16] }, pit2: { at: [288, 512, 288, 232], size: [1.44, 1.16] },      // (round the trees in a sidewalk: treepits.js)
};
const PAVED = /^(trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway|busway)/;
const hash = (a, b) => { let h = Math.imul(Math.round(a * 8) | 0, 73856093) ^ Math.imul(Math.round(b * 8) | 0, 19349663); h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Everything lying on the streets: [{ t, x, z, dx, dz, l, w, flip }] ((dx, dz) the way its length runs; flip: mirrored). ok(x, z): is that street drawn there. left: they drive on the left. */
export function streetWear(roads, js, { ok = () => true, max = 1400, left = false } = {}) {
  const near = junctionClear(js, roads), out = [], S = left ? -1 : 1;
  // one road over another at a corner: a drain or a patch belongs to the first, and isn't laid on twice
  const free = (x, z, r) => !out.some((q) => Math.abs(q.x - x) < 9 && Math.abs(q.z - z) < 9 && Math.hypot(q.x - x, q.z - z) < r + Math.max(q.l, q.w) / 2);
  for (const rd of roads) {
    const t = rd.tags || {}; if (rd.hw < 2.6 || (t.highway && !PAVED.test(t.highway)) || t.bridge || t.tunnel || (t.surface && !/asphalt|paved|concrete/.test(t.surface)) || t.surface === 'unpaved') continue;
    let len = 0; for (let i = 1; i < rd.pts.length; i++) len += Math.hypot(rd.pts[i].x - rd.pts[i - 1].x, rd.pts[i].z - rd.pts[i - 1].z);
    const put = (k, s, off, turn = 0) => {
      const p = pointAlong(rd, s), x = p.x - p.dz * off, z = p.z + p.dx * off, [l, w] = WEAR[k].size, c = Math.cos(turn), n = Math.sin(turn), reach = Math.abs(l / 2 * n) + Math.abs(w / 2 * c); if (out.length >= max || Math.abs(off) + reach > rd.hw - 0.05 || !ok(x, z)) return;
      // (straight enough here to lie on it)
      const a = pointAlong(rd, Math.max(0, s - l / 2)), b = pointAlong(rd, Math.min(len, s + l / 2)); if (a.dx * b.dx + a.dz * b.dz < 0.985 || !free(x, z, l / 2 + 0.2)) return;
      out.push({ t: k, x, z, dx: p.dx * c - p.dz * n, dz: p.dz * c + p.dx * n, l, w, flip: hash(z, x) < 0.5 });
    };
    const one = t.oneway === '-1' ? -1 : t.oneway === 'yes' || t.oneway === '1' || t.junction === 'roundabout' ? 1 : 0, lane = rd.hw / 2, k0 = hash(rd.pts[0].x + len, rd.pts[0].z);
    // ahead of a junction, where cars wait and some brake late: which side that is depends on the way they drive
    for (const j of js) for (const m of j.arms || []) {
      if (roads[m.ri] !== rd) continue; if ((m.dir > 0 && one > 0) || (m.dir < 0 && one < 0)) continue; const stop = j.hw + 5.4, side = -S * m.dir * lane, q = hash(j.x + m.dir, j.z + m.s); if (m.dir > 0 ? m.s + stop + 14 > len : m.s - stop - 14 < 0) continue;
      put('oil', m.s + m.dir * (stop + 1.8), side * 0.98); if (q < 0.6) put('oil2', m.s + m.dir * (stop + 7.4), side * 1.04, q * 5); if (q > 0.72) put('skid', m.s + m.dir * (stop + 6.8), side, (q - 0.86) * 0.25 + (m.dir > 0 ? Math.PI : 0));
    }
    for (let s = 6 + 9 * k0, i = 0; s < len - 5; s += 7.5, i++) {
      const p = pointAlong(rd, s), a = hash(p.x + i, p.z), b = hash(p.z - i, p.x), side = b < 0.5 ? -1 : 1; if (near(p.x, p.z)) continue;
      if (i % 7 === 2) put(a < 0.5 ? 'cover' : 'cover2', s, side * lane * (0.8 + 0.5 * a), b * 6.28); if (i % 6 === 4) for (const e of [-1, 1]) if (!rd.gutter || inCurb(e < 0 ? rd.gutter.left : rd.gutter.right, s) > 0.5) put('grate', s, e * (rd.hw - 0.3));      // (at a curb, not in the open)
      if (a < 0.24) put('patch', s + 2, side * lane * (0.75 + b * 0.6)); else if (a < 0.36) put('patch2', s + 2, side * lane * (0.7 + 0.7 * b)); else if (a < 0.62) put('crack', s + 2, side * lane * (0.4 + 0.9 * b), (b - 0.5) * 0.5 + (i & 1) * Math.PI); else if (a < 0.8) put('crack2', s + 2, side * lane * 0.55, 1.2 + b * 0.7); else if (a > 0.93) put('oil2', s + 2, side * lane * 1.1, b * 6.28);
    }
  }
  return out;
}

/** The mesh: each on the ground, bent with it lengthwise. y(x, z): the street's height there. */
export function wearGeometry(items, y) {
  const pos = [], uv = [], idx = [];
  for (const q of items) {
    const [px, py, pw, ph] = WEAR[q.t].at, n = Math.max(1, Math.ceil(q.l / 1.8)), o = pos.length / 3, m = 1.5;
    for (let i = 0; i <= n; i++) for (const v of [-0.5, 0.5]) { const u = i / n, a = (u - 0.5) * q.l, b = v * q.w, x = q.x + q.dx * a - q.dz * b, z = q.z + q.dz * a + q.dx * b; pos.push(x, y(x, z) + (q.up || 0), z); uv.push((px + m + u * (pw - 2 * m)) / WS, 1 - (py + m + ((q.flip ? -v : v) + 0.5) * (ph - 2 * m)) / WH); }
    for (let i = 0; i < n; i++) { const k = o + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  return { pos, uv, idx };
}

// The sheet: white where nothing changes.
export function paintWear(x) {
  let s = 20261225; const R = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }, g = (v, a = 1) => `rgba(${v},${v},${Math.min(255, v + 4)},${a})`;
  x.fillStyle = '#fff'; x.fillRect(0, 0, WS, WH); const box = (k, f) => { const [a, b, w, h] = WEAR[k].at; x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); x.translate(a, b); f(w, h); x.restore(); };
  const ring = (c, w, r) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.arc(128, 128, r, 0, 7); x.stroke(); }, disc = (c, r) => { x.fillStyle = c; x.beginPath(); x.arc(128, 128, r, 0, 7); x.fill(); };
  box('cover', () => { disc(g(150), 124); disc(g(88), 112); for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) if (Math.hypot(i, j) < 6.9) { x.fillStyle = g((i + j) & 1 ? 148 : 122); x.fillRect(128 + i * 14 - 5, 128 + j * 14 - 5, 10, 10); } ring(g(60), 6, 116); ring(g(170), 3, 108); for (const a of [0.8, 3.94]) { x.fillStyle = g(25); x.beginPath(); x.arc(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84, 8, 0, 7); x.fill(); } });
  box('cover2', () => { disc(g(160), 124); disc(g(98), 114); ring(g(58), 6, 116); for (const r of [98, 78, 58, 38]) ring(g(146), 7, r); for (let i = 0; i < 12; i++) { x.save(); x.translate(128, 128); x.rotate((i * Math.PI) / 6); x.fillStyle = g(140); x.fillRect(-3, 40, 6, 58); x.restore(); } disc(g(150), 20); disc(g(40), 7); });
  // squares cut out by a saw and filled: straight sides, a line of tar round them
  const patch = (w, h, base) => { const path = (k) => { const j = [0, 1, 2, 3].map(() => R() * 5); x.beginPath(); x.moveTo(k + j[0], k + j[1]); x.lineTo(w - k - j[2], k + j[3]); x.lineTo(w - k - j[1], h - k - j[0]); x.lineTo(k + j[3], h - k - j[2]); x.closePath(); }; x.lineJoin = 'round'; path(9); x.fillStyle = g(base); x.fill(); x.strokeStyle = g(118, 0.8); x.lineWidth = 6; x.stroke(); x.clip(); for (let i = 0; i < 2600; i++) { x.fillStyle = g(R() < 0.5 ? base - 26 : base + 24, 0.4); x.fillRect(R() * w, R() * h, 1.6, 1.6); } };
  box('patch', (w, h) => patch(w, h, 202)); box('patch2', (w, h) => patch(w, h, 188));
  // a crack goes on its way, wandering, with short ones off it; the tar over it is a hand's width
  const crack = (w, h, forks) => {
    const line = (P, wide) => { for (const [k, v, a] of [[2, 168, 0.35], [1, 124, 0.85]]) { x.beginPath(); for (const p of P) x.lineTo(...p); x.strokeStyle = g(v, a); x.lineWidth = wide * k; x.stroke(); } }, P = []; x.lineCap = x.lineJoin = 'round';
    for (let a = 14, b = h / 2, t = 0; a < w - 14; a += 5 + R() * 8) { t = t * 0.75 + (R() - 0.5) * 9 - (b - h / 2) * 0.05; b += t; P.push([a, b]); } line(P, 3.4);
    for (let k = 0; k < forks; k++) { let [a, b] = P[Math.floor(P.length * (0.15 + 0.7 * (k + R() * 0.6) / forks))]; const s2 = k & 1 ? 1 : -1, F = [[a, b]]; while (F.length < 9 && b > 14 && b < h - 14) { a += 3 + R() * 7; b += s2 * (2 + R() * 7); F.push([a, b]); } line(F, 2.2); }
  };
  box('crack', (w, h) => crack(w, h, 4)); box('crack2', (w, h) => crack(w, h, 1));
  box('skid', (w, h) => { for (const y of [0.17, 0.83]) for (let i = 0; i < 190; i++) { const u = i / 190, k = Math.min(1, u * 1.3) * Math.min(1, (1 - u) * 9) * 0.3 * (0.7 + 0.3 * R()); x.fillStyle = `rgba(20,20,24,${k.toFixed(3)})`; for (const d of [-6, 1, 8]) x.fillRect(10 + u * (w - 26), h * y + d - 3 + Math.sin(u * 3) * 3, 3.2, 5); } });
  for (const [k, n, dark] of [['oil', 24, 0.1], ['oil2', 12, 0.15]]) box(k, (w, h) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * 0.26, r = w * (0.06 + R() * 0.17), X = w * (0.5 + Math.cos(a) * d), Y = h * (0.5 + Math.sin(a) * d), G = x.createRadialGradient(X, Y, 0, X, Y, r); G.addColorStop(0, `rgba(26,24,28,${dark})`); G.addColorStop(0.7, `rgba(26,24,28,${dark * 0.8})`); G.addColorStop(1, 'rgba(26,24,28,0)'); x.fillStyle = G; x.fillRect(0, 0, w, h); } });
  // soil in an iron rim, with old leaves and a little that grows by itself; and an iron grate, its slits going round the trunk
  const soil = (a, b, w, h) => { x.fillStyle = 'rgb(136,110,88)'; x.fillRect(a, b, w, h); for (let i = 0; i < 1500; i++) { const v = R(), k = 0.75 + 0.5 * R(); x.fillStyle = v < 0.05 ? `rgba(${150 * k},${170 * k},${90 * k},0.8)` : v < 0.09 ? `rgba(${200 * k},${160 * k},${96 * k},0.8)` : `rgba(${136 * k},${108 * k},${86 * k},0.55)`; const q = 1.5 + R() * 3.5; x.fillRect(a + R() * (w - q), b + R() * (h - q), q, q * (0.5 + R())); } };
  const rim = (w, h, k) => { x.fillStyle = g(92); x.fillRect(3, 3, w - 6, h - 6); x.fillStyle = g(150); x.fillRect(5, 5, w - 10, 2); x.fillRect(5, 5, 2, h - 10); return [3 + k, 3 + k, w - 6 - 2 * k, h - 6 - 2 * k]; };
  box('pit', (w, h) => { const q = rim(w, h, 9); soil(...q); const G = x.createLinearGradient(0, q[1], 0, q[1] + 14); G.addColorStop(0, 'rgba(20,16,14,0.45)'); G.addColorStop(1, 'rgba(20,16,14,0)'); x.fillStyle = G; x.fillRect(...q); });
  box('pit2', (w, h) => {
    const [a, b, c, d] = rim(w, h, 7), X = w / 2, Y = h / 2; x.fillStyle = g(118); x.fillRect(a, b, c, d); x.save(); x.beginPath(); x.rect(a + 5, b + 5, c - 10, d - 10); x.clip(); x.lineWidth = 5; x.strokeStyle = g(34);
    for (let q = 50; q < 180; q += 12) for (let i = 0; i < 12; i++) { x.beginPath(); x.arc(X, Y, q, (i + 0.09 + ((q / 12) & 1) * 0.5) * Math.PI / 6, (i + 0.91 + ((q / 12) & 1) * 0.5) * Math.PI / 6); x.stroke(); }
    x.restore(); x.save(); x.beginPath(); x.arc(X, Y, 40, 0, 7); x.clip(); soil(X - 40, Y - 40, 80, 80); x.restore(); x.lineWidth = 4; x.strokeStyle = g(72); x.beginPath(); x.arc(X, Y, 40, 0, 7); x.stroke(); x.fillStyle = g(60); x.fillRect(a, Y - 1.5, c, 3);
    x.beginPath(); x.arc(X, Y, 38, 0, 7); x.save(); x.clip(); soil(X - 40, Y - 40, 80, 80); x.restore();
  });
  box('grate', (w, h) => { x.fillStyle = g(120); x.fillRect(5, 5, w - 10, h - 10); x.fillStyle = g(84); x.fillRect(13, 13, w - 26, h - 26); for (let i = 0; i < 11; i++) { x.fillStyle = g(18); x.fillRect(22 + i * 20, 22, 11, h - 44); } x.fillStyle = g(110); x.fillRect(13, h / 2 - 5, w - 26, 10); });
}
