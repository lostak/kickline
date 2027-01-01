// Spray paint in the parks: pieces on the walls of pools and quarter pipes and on the sides of what stands there. All our own, letters and little
// pictures, painted once on one sheet. Where they go: pure and the same every time (tests/parkpaint.accuracy.test.js); render.js hangs them.
import { lipOf } from './skated.js';

export const PAINT = { W: 512, H: 204, cols: 2, rows: 5, wide: [2.8, 4.6], top: 0.32, lift: 0.01, most: 12, every: 9, side: 0.9 };      // px of one piece on the sheet; m: how wide, how far under the coping, off the wall; in one park; m of coping to one; how high a side has to be
const hash = (a, b, c = 0) => { let h = Math.imul(Math.round(a * 16) | 0, 73856093) ^ Math.imul(Math.round(b * 16) | 0, 19349663) ^ Math.imul(c + 11, 83492791); h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const N = PAINT.cols * PAINT.rows, U = 12, V = 8;

/** The pieces of a park: [{ art, w, h, pos: (U + 1) x (V + 1) points, left to right as you read it, from the top down }]. rails, height, ok: as for skatedIn; boxes: what has sides to paint */
export function paintPark(rails, height, { ok = () => true, boxes = [], most = PAINT.most } = {}) {
  const out = []; let turn = Math.floor(hash(rails.length, boxes.length) * N); const put = (w, h, pos) => out.push({ art: (turn = (turn + 3) % N), w, h, pos });
  for (const r of rails) {
    if (r.kind !== 'coping' || r.gone) continue; const W = lipOf(r, height); if (!W || W.L < 4.5) continue; const { L, at, S0, fall } = W, n = Math.max(1, Math.floor(L / PAINT.every));
    for (let i = 0; i < n && out.length < most; i++) {
      const q = [0, 1].map((k) => hash(r.pts[0][0] + L, r.pts[0][2], i * 2 + k)); for (const big of [1, 0.75, 0.55]) {      // (as big as the wall has room for)
        const w = big * (PAINT.wide[0] + (PAINT.wide[1] - PAINT.wide[0]) * q[0]), h = (w * PAINT.H) / PAINT.W, lane = L / n, mid = (i + 0.5) * lane + (q[1] - 0.5) * Math.max(0, lane - w - 1); if (!r.loop && (mid < w / 2 + 0.4 || mid > L - w / 2 - 0.4)) continue;
      const pos = []; let fine = true; for (let j = 0; j <= U && fine; j++) {
        const c = at(mid + S0 * (j / U - 0.5) * w); if (!ok(c.x, c.z)) { fine = false; break; }
        // down the wall, by the length of it
        let u = 0.02, y = fall(c, S0 * u), arc = y, v = 0, du = 0.004; const col = []; for (let g = 0; g < 900 && v <= V; g++) { const want = PAINT.top + (v / V) * h; if (arc >= want) { const e = Math.min(0.05, u * 0.9), sl = (fall(c, S0 * (u + e)) - fall(c, S0 * (u - e))) / (2 * e), l = Math.hypot(sl, 1); if (sl < 0.22) break; col.push([c.x + c.nx * S0 * (u + (PAINT.lift * sl) / l), c.y - y + PAINT.lift / l, c.z + c.nz * S0 * (u + (PAINT.lift * sl) / l)]); v++; if (arc > want + h / V) break; continue; } const y1 = fall(c, S0 * (u + du)); if (y1 < y - 0.01 || y1 - y > 0.5) break; arc += Math.hypot(du, y1 - y); u += du; du = Math.max(0.0015, Math.min(0.014, (du * 0.03) / Math.max(1e-3, y1 - y))); y = y1; }
        if (col.length !== V + 1) fine = false; else pos.push(col);
      }
      if (fine) { put(w, h, Array.from({ length: V + 1 }, (_, v) => pos.map((c) => c[v])).flat()); break; } }
    }
  }
  for (const f of boxes) {
    if (out.length >= most) break; const X = f.x1 - f.x0, Z = f.z1 - f.z0, sides = [[f.x0, f.z0, f.x1, f.z0, 0, -1, X], [f.x0, f.z1, f.x1, f.z1, 0, 1, X], [f.x0, f.z0, f.x0, f.z1, -1, 0, Z], [f.x1, f.z0, f.x1, f.z1, 1, 0, Z]];
    for (const [ax, az, bx, bz, nx, nz, L] of sides) {
      if (L < 2.6 || out.length >= most) continue; const k = hash(ax + nx * 3, az + nz * 3, 5), P = (t, o) => [ax + (bx - ax) * t + nx * o, az + (bz - az) * t + nz * o], low = [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => height(...P(t, 0.15))), foot = Math.max(...low), tall = f.h - foot; if (tall < PAINT.side || tall > 4 || Math.max(...low) - Math.min(...low) > 0.1 || k > 0.75 || !ok(...P(0.5, 0.4)) || [0.1, 0.5, 0.9].some((t) => Math.abs(height(...P(t, 1)) - foot) > 0.1)) continue;
      const h = Math.min(tall - 0.2, 1.3), w = Math.min((h * PAINT.W) / PAINT.H, L - 0.5), hh = (w * PAINT.H) / PAINT.W, t0 = 0.5 + (k - 0.35) * Math.max(0, 1 - (w + 0.6) / L), y1 = foot + (tall + hh) / 2, rx = nz, rz = -nx, pos = []; const [cx, cz] = P(t0, 0.012);
      for (let v = 0; v <= V; v++) for (let j = 0; j <= U; j++) { const a = (j / U - 0.5) * w; pos.push([cx + rx * a, y1 - (v / V) * hh, cz + rz * a]); } put(w, hh, pos);
    }
  }
  return out;
}
/** All pieces as one mesh: { pos, uv, idx } */
export function paintGeometry(list) {
  const pos = [], uv = [], idx = [], m = 2; for (const q of list) {
    const o = pos.length / 3, px = (q.art % PAINT.cols) * PAINT.W, py = Math.floor(q.art / PAINT.cols) * PAINT.H, SW = PAINT.W * PAINT.cols, SH = PAINT.H * PAINT.rows;
    q.pos.forEach((p, i) => { const j = i % (U + 1), v = Math.floor(i / (U + 1)); pos.push(...p); uv.push((px + m + (j / U) * (PAINT.W - 2 * m)) / SW, 1 - (py + m + (v / V) * (PAINT.H - 2 * m)) / SH); });
    for (let v = 0; v < V; v++) for (let j = 0; j < U; j++) { const a = o + v * (U + 1) + j, b = a + U + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  return { pos, uv, idx };
}

// The sheet. Ten pieces: letters, fat and leaning on each other, and little pictures
const FAT = '900 128px "Arial Black", Impact, Roboto, sans-serif', DARK = '#14121a';
function letters(x, word, top, low, { dark = DARK, lean = 0.1, size = 1 } = {}) {
  const { W, H } = PAINT, n = word.length, wide = (W - 76) / n, k0 = word.charCodeAt(0); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = FAT; x.lineJoin = x.lineCap = 'round';
  const each = (f) => [...word].forEach((c, i) => { const s = hash(k0, i, 3), t = x.measureText(c).width || 90; x.save(); x.translate(38 + wide * (i + 0.5), H / 2 + (i % 2 ? 9 : -5) + (s - 0.5) * 10); x.rotate((i % 2 ? 1 : -1) * lean * (0.5 + s)); x.scale(Math.min(1.5, (wide * 1.22) / t) * size, 1.12 * size); f(c, s, i); x.restore(); });
  x.fillStyle = dark; for (const [a, l] of [[0.16, 34], [0.47, 50], [0.78, 26]]) { x.beginPath(); x.roundRect(W * a, H * 0.6, 7, H * 0.16 + l, 4); x.fill(); }      // (it ran)
  each((c) => { x.strokeStyle = dark; x.lineWidth = 42; x.strokeText(c, 5, 7); x.strokeText(c, 0, 0); });
  each((c) => { const g = x.createLinearGradient(0, -62, 0, 62); g.addColorStop(0, top); g.addColorStop(0.46, top); g.addColorStop(0.54, low); g.addColorStop(1, low); x.strokeStyle = dark; x.lineWidth = 27; x.strokeText(c, 0, 0); x.strokeStyle = x.fillStyle = g; x.lineWidth = 15; x.strokeText(c, 0, 0); x.fillText(c, 0, 0); });
  each((c, s) => { x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 6; x.beginPath(); x.arc(-14, -26, 24, Math.PI * 1.05, Math.PI * (1.3 + s * 0.1)); x.stroke(); });
}
const ink = (x, c, w, d) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(d)); }, form = (x, c, d, w = 11) => { const p = new Path2D(d); x.lineJoin = 'round'; x.strokeStyle = DARK; x.lineWidth = w; x.stroke(p); x.fillStyle = c; x.fill(p); }, dot = (x, c, a, b, r) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
export const PIECES = [
  (x) => letters(x, 'OLLIE', '#ffd23f', '#ff6b35'),
  (x) => {      // a cat that has seen it all
    form(x, '#f28f3b', 'M170 182 C150 130 158 84 178 66 L176 22 L216 50 C240 42 272 42 296 50 L336 22 L334 66 C354 84 362 130 342 182 Z'); for (const a of [216, 296]) { dot(x, '#fdf6e3', a, 98, 21); dot(x, DARK, a, 104, 10); ink(x, DARK, 7, `M${a - 24} 88 H${a + 24}`); } form(x, '#e85d75', 'M246 126 H266 L256 138 Z', 5); ink(x, DARK, 6, 'M256 138 V150 M256 150 C244 164 230 160 226 150 M256 150 C268 164 282 160 286 150 M200 128 L150 118 M200 138 L148 142 M312 128 L362 118 M312 138 L364 142');
    ink(x, '#f28f3b', 18, 'M348 172 C420 180 440 120 410 92'); ink(x, '#c25e1a', 9, 'M240 52 V70 M256 48 V72 M272 52 V70');
  },
  (x) => letters(x, 'PUSH', '#7bdff2', '#3a86ff'),
  (x) => {      // an eye with lashes
    form(x, '#fdf6e3', 'M78 108 C150 20 362 20 434 108 C362 190 150 190 78 108 Z', 16); dot(x, DARK, 256, 104, 62); dot(x, '#2ec4b6', 256, 104, 53); dot(x, DARK, 256, 104, 27); dot(x, '#fff', 236, 84, 12); for (let i = 0; i < 7; i++) { const a = Math.PI * (1.17 + i * 0.11); ink(x, DARK, 9, `M${256 + Math.cos(a) * 150} ${116 + Math.sin(a) * 78} L${256 + Math.cos(a) * 192} ${118 + Math.sin(a) * 106}`); } ink(x, '#2ec4b6', 7, 'M196 176 V196 M300 178 V192');
  },
  (x) => letters(x, 'FAKIE', '#f15bb5', '#9b5de5', { lean: 0.16 }),
  (x) => {      // a board with flames behind it
    form(x, '#ff5d2e', 'M60 96 C120 96 96 52 152 44 C140 72 176 74 190 40 C214 62 196 84 236 76 L402 76 C456 78 456 138 402 140 L236 140 C196 132 214 150 186 172 C176 142 142 144 150 168 C100 162 118 118 60 96 Z'); form(x, '#ffd23f', 'M130 104 C170 100 160 80 196 78 C190 94 220 96 244 90 L244 126 C220 120 192 122 198 138 C160 138 166 112 130 104 Z', 0.1); form(x, '#1b998b', 'M232 84 H408 C446 86 446 130 408 132 H232 C194 130 194 86 232 84 Z', 9); for (const a of [250, 390]) { for (const i of [-9, 9]) for (const k of [-7, 7]) dot(x, '#fdf6e3', a + i, 108 + k, 3.4); } ink(x, '#fdf6e3', 6, 'M290 108 L308 94 L322 122 L338 94 L352 108');
  },
  (x) => letters(x, 'NO WAX', '#f7f7ff', '#b8c0d9', { lean: 0.07 }),
  (x) => {      // a ghost dropping in
    form(x, '#f7f7ff', 'M214 168 C196 92 210 30 262 28 C318 28 334 92 322 170 L300 152 L282 176 L262 154 L242 176 Z'); for (const a of [246, 284]) { dot(x, DARK, a, 84, 10); dot(x, '#fff', a - 3, 80, 3); } ink(x, DARK, 7, 'M250 112 C258 122 274 122 282 112'); ink(x, '#f7f7ff', 15, 'M216 110 L172 92 M322 110 L366 84'); ink(x, '#ef476f', 13, 'M186 188 H350'); dot(x, DARK, 216, 196, 7); dot(x, DARK, 322, 196, 7); ink(x, '#ef476f', 8, 'M110 70 H160 M96 100 H150 M116 130 H170');
  },
  (x) => letters(x, 'LOCALS', '#b8f35b', '#2a9d4b'),
  (x) => {      // a row of checks that melts
    for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { x.fillStyle = (i + j) % 2 ? DARK : '#fdf6e3'; x.fillRect(34 + i * 37, 46 + j * 32, 37, 32); } for (let i = 0; i < 12; i++) { const l = 14 + hash(i, 4) * 46; x.fillStyle = (i + 2) % 2 ? DARK : '#fdf6e3'; x.beginPath(); x.roundRect(34 + i * 37, 130, 37, l, [0, 0, 18, 18]); x.fill(); } form(x, '#ffbe0b', 'M256 18 L276 62 L324 66 L288 98 L299 146 L256 120 L213 146 L224 98 L188 66 L236 62 Z', 13);
  },
];
export function paintSheet(x) {
  const { W, H, cols } = PAINT; PIECES.forEach((f, i) => { x.save(); x.translate((i % cols) * W, Math.floor(i / cols) * H); x.beginPath(); x.rect(2, 2, W - 4, H - 4); x.clip(); f(x); x.restore(); });
  // years of wheels have taken some of it off
  x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round'; for (let i = 0; i < 1500; i++) { const a = hash(i, 1) * W * cols, b = hash(i, 2) * H * PAINT.rows, l = 4 + hash(i, 3) * 40, t = (hash(i, 4) - 0.5) * 1.2 + Math.PI / 2; x.strokeStyle = `rgba(0,0,0,${0.2 + hash(i, 5) * 0.6})`; x.lineWidth = 1 + hash(i, 6) * 2.4; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l); x.stroke(); } x.globalCompositeOperation = 'source-over';
}
