// Painted pillars: where a park lies under a bridge (Burnside, FDR, Marginal Way), the columns round it are painted all the way round, from
// the ground to as high as somebody on a ladder gets. Eight wraps, all our own, each of them closing on itself. Which columns: pure and the
// same every time (tests/pillarpaint.accuracy.test.js); render.js hangs them with the rest of the spray paint (parkpaint.js).
export const PILLAR = { W: 384, H: 288, cols: 4, rows: 2, near: 18, thick: 0.5, high: 3.3, least: 1.9, clear: 0.45, lift: 0.012, most: 26, sure: 6, bare: 0.14 };      // px of one wrap on the sheet; m: how far from the park, how thick a column has to be, how high they paint, the least that is worth it, left free under the deck, off the concrete; in one park; the nearest few get it for sure; share of the others left as they are
const hash = (a, b, c = 0) => { let h = Math.imul(Math.round(a * 8) | 0, 73856093) ^ Math.imul(Math.round(b * 8) | 0, 19349663) ^ Math.imul(c + 29, 83492791); h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const N = PILLAR.cols * PILLAR.rows;
/** The nearest point of a park's edge, and how far it is: negative inside it */
export function toPark(x, z, poly) {
  let best = { d: Infinity, x: 0, z: 0 }, inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], vx = b.x - a.x, vz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1))), px = a.x + vx * t, pz = a.z + vz * t, d = Math.hypot(px - x, pz - z); if (d < best.d) best = { d, x: px, z: pz };
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside ? { ...best, d: -best.d } : best;
}
/** The columns with paint on them: [{ x, z, r, y: its foot, h, art, face: the angle its front looks to, toward the park }]. ground(x, z): what it stands on; ok(x, z): not in a river */
export function paintPillars(piers, poly, ground = () => 0, { ok = () => true, most = PILLAR.most } = {}) {
  if (!poly || poly.length < 3) return []; const cx = poly.reduce((m, p) => m + p.x, 0) / poly.length, cz = poly.reduce((m, p) => m + p.z, 0) / poly.length, out = [];
  const near = piers.filter((p) => p.r >= PILLAR.thick).map((p) => ({ p, e: toPark(p.x, p.z, poly) })).filter(({ e }) => e.d < PILLAR.near).sort((a, b) => a.e.d - b.e.d || a.p.x - b.p.x || a.p.z - b.p.z);
  for (const { p, e } of near) {
    if (out.length >= most) break; if ((out.length >= PILLAR.sure && hash(p.x, p.z) < PILLAR.bare) || !ok(p.x, p.z)) continue;
    const y = Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => ground(p.x + Math.sin((k * Math.PI) / 4) * (p.r + 0.1), p.z + Math.cos((k * Math.PI) / 4) * (p.r + 0.1)))), h = Math.min(PILLAR.high * (0.88 + 0.12 * hash(p.x, p.z, 1)), p.top - y - PILLAR.clear); if (!(h >= PILLAR.least)) continue;
    // never the same as one that stands close
    const taken = new Set(out.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 16).map((q) => q.art)); let art = Math.floor(hash(p.x, p.z, 2) * N) % N; for (let k = 0; k < N && taken.has(art); k++) art = (art + 1) % N;
    const [fx, fz] = e.d > 0.5 ? [e.x - p.x, e.z - p.z] : [cx - p.x, cz - p.z]; out.push({ x: p.x, z: p.z, r: p.r, y, h, art, face: Math.atan2(fx, fz) });
  }
  return out;
}
/** All of them as one mesh. sides: as many as the column itself has (render.js), or the one cuts through the other */
export function pillarGeometry(list, sides = 14) {
  const pos = [], nor = [], uv = [], idx = [], { W, H, cols, rows } = PILLAR, m = 1.5; for (const q of list) {
    const o = pos.length / 3, px = (q.art % cols) * W, py = Math.floor(q.art / cols) * H, step = (Math.PI * 2) / sides, first = Math.round(q.face / step - sides / 2), R = q.r + PILLAR.lift;      // (its seam is at the back, on a corner of the column)
    for (let i = 0; i <= sides; i++) { const a = (first + i) * step, s = Math.sin(a), c = Math.cos(a), u = (px + m + (i / sides) * (W - 2 * m)) / (W * cols); for (const v of [0, 1]) { pos.push(q.x + s * R, q.y + v * q.h, q.z + c * R); nor.push(s, 0, c); uv.push(u, 1 - (py + (v ? m : H - m)) / (H * rows)); } }
    for (let i = 0; i < sides; i++) { const a = o + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  return { pos, nor, uv, idx };
}

// The sheet. What hangs over one edge of a wrap comes in at the other
const { W, H } = PILLAR, DARK = '#15131c', TAU = Math.PI * 2;
const disc = (x, c, a, b, r) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); }, ink = (x, c, w, d) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(d)); }, form = (x, c, d, w = 7) => { const p = new Path2D(d); if (w) { x.strokeStyle = DARK; x.lineWidth = w; x.lineJoin = 'round'; x.stroke(p); } x.fillStyle = c; x.fill(p); };
const flat = (x, c, y = 0, h = H) => { x.fillStyle = c; x.fillRect(0, y, W, h); }, wave = (x, c, y, a, n, h) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, y + h); for (let i = 0; i <= W; i += 4) x.lineTo(i, y + Math.sin((i / W) * TAU * n) * a); x.lineTo(W, y + h); x.closePath(); x.fill(); };
// what is meant to be seen from one side stands there twice, front and back: of a column you see half
const twice = (x, sx, sy, dy, f) => { for (const a of [0, W / 2, W]) { x.save(); x.translate(a, dy); x.scale(sx, sy); x.translate(-W / 2, 0); f(); x.restore(); } };
export const WRAPS = [
  (x) => { flat(x, '#20164a'); for (let i = 0; i < 26; i++) disc(x, '#fff8e7', hash(i, 1) * W, hash(i, 2) * 74, 1 + hash(i, 3) * 1.8); disc(x, '#ffd166', W / 2, 92, 62); ['#ff5d73', '#ff8c42', '#ffd166', '#2ec4b6', '#1b6ca8', '#14315c'].forEach((c, i) => wave(x, c, 112 + i * 29, 11, 3, 190)); },      // the sun in a striped sea
  (x) => {      // a monster with all its teeth
    flat(x, '#3ddc84'); for (let i = 0; i < 34; i++) disc(x, '#22b366', hash(i, 5) * W, hash(i, 6) * H, 4 + hash(i, 7) * 10); twice(x, 0.66, 0.94, 18, () => { for (const [a, r] of [[134, 37], [250, 37], [192, 27]]) { const b = r < 30 ? 46 : 84; disc(x, DARK, a, b, r + 5); disc(x, '#fffdf2', a, b, r); disc(x, '#e63946', a + 3, b + 5, r * 0.55); disc(x, DARK, a + 4, b + 7, r * 0.3); }
    form(x, '#3a0d24', 'M74 152 C130 132 254 132 310 152 C316 224 268 262 192 262 C116 262 68 224 74 152 Z', 10); for (let i = 0; i < 7; i++) form(x, '#fffdf2', `M${84 + i * 31} ${150 - Math.sin(((i + 0.5) / 7) * 3.14) * 9} h28 l-14 ${34 + (i % 2) * 8} Z`, 4); for (let i = 0; i < 5; i++) form(x, '#fffdf2', `M${112 + i * 33} ${242 + Math.sin(((i + 0.5) / 5) * 3.14) * 13} h28 l-14 -30 Z`, 4); form(x, '#ff6b9d', 'M160 250 C158 218 226 218 224 250 C214 260 170 260 160 250 Z', 0); });
  },
  (x) => { const n = 12, s = W / n; flat(x, '#f8f4e6'); for (let j = 0; j < 9; j++) for (let i = 0; i < n; i++) if ((i + j) % 2) { x.fillStyle = DARK; x.fillRect(i * s, j * s, s, s); } for (const [c, y, k] of [['#e63946', 128, 1], ['#ff8c1a', 168, 0.8], ['#ffd23f', 208, 0.6]]) { x.fillStyle = c; x.beginPath(); x.moveTo(0, H); x.lineTo(0, y + 40); for (let i = 0; i < 6; i++) { const a = (i * W) / 6, w = W / 6; x.bezierCurveTo(a + w * 0.1, y, a + w * 0.5, y + 20, a + w * 0.42, y - 62 * k); x.bezierCurveTo(a + w * 0.95, y - 10, a + w * 0.7, y + 46, a + w, y + 40); } x.lineTo(W, H); x.closePath(); x.fill(); } },      // checks on fire
  (x) => {      // a cactus with a board
    flat(x, '#ff9e6d'); wave(x, '#f9c784', 0, 6, 2, 84); disc(x, '#fff1d0', 288, 54, 24); wave(x, '#b5557a', 176, 18, 2, 130); wave(x, '#6a3d7c', 206, 12, 3, 100); flat(x, '#e8b15a', 236, 60);
    twice(x, 0.84, 0.98, 4, () => { form(x, '#2a9d5c', 'M166 254 V84 C166 44 218 44 218 84 V128 H238 V104 C238 84 268 84 268 104 V142 C268 158 258 164 244 164 H218 V254 Z M166 176 H142 C126 176 118 168 118 154 V122 C118 102 148 102 148 122 V142 H166 Z'); for (let i = 0; i < 5; i++) ink(x, '#d8f3dc', 3, `M180 ${98 + i * 32} l5 7 M204 ${110 + i * 30} l-5 7`); for (const a of [180, 205]) { disc(x, '#fff', a, 84, 9); disc(x, DARK, a + 1, 86, 4.5); } ink(x, DARK, 4, 'M180 104 Q192 114 206 104'); form(x, '#e63946', 'M122 250 H262 C274 250 276 236 284 234 C282 256 274 264 262 264 H122 C110 264 102 256 100 234 C108 236 110 250 122 250 Z', 5); disc(x, '#fdf6e3', 136, 272, 9); disc(x, '#fdf6e3', 248, 272, 9); });
  },
  (x) => {      // arms out of the deep
    flat(x, '#0b4f6c'); wave(x, '#0a3d55', 190, 10, 2, 110); for (let i = 0; i < 30; i++) { x.strokeStyle = '#7fd8e8'; x.lineWidth = 2; x.beginPath(); x.arc(hash(i, 21) * W, hash(i, 22) * H, 2 + hash(i, 23) * 6, 0, TAU); x.stroke(); }
    for (const [a, c, k, t] of [[22, '#f26b8a', 1, 0], [118, '#ffb35c', 1, 42], [214, '#f26b8a', 1, 8], [310, '#ffb35c', 1, 30], [406, '#f26b8a', 1, 0]]) { x.save(); x.translate(0, t); const d = `M${a} 300 C${a + 54 * k} 228 ${a - 46 * k} 178 ${a + 6 * k} 116 C${a + 34 * k} 76 ${a + 62 * k} 92 ${a + 46 * k} 116 C${a + 38 * k} 128 ${a + 24 * k} 120 ${a + 30 * k} 108`; ink(x, DARK, 37, d); ink(x, c, 28, d); for (let i = 0; i < 6; i++) disc(x, '#ffe5ec', a + k * (17 * Math.sin(i * 0.95 + 1.2)) - k * 3, 272 - i * 26, 5.5 - i * 0.4); x.restore(); }
  },
  (x) => {      // thirty years of names, one over the other
    flat(x, '#cfd2d6'); const C = ['#e63946', '#1d3557', '#2a9d8f', '#f4a261', '#8338ec', '#ffbe0b', '#111318', '#3a86ff', '#ff006e', '#f8f9fa'], T = ['KICK', 'DIY', 'pops', 'ROLL', 'moe', 'GRIND', 'rue', 'SK8', 'LOW', 'zig', 'TUCK', 'fern', 'NOPE', 'ollo'];
    for (let i = 0; i < 9; i++) { x.globalAlpha = 0.85; x.fillStyle = C[i % C.length]; x.fillRect(hash(i, 31) * W - 30, hash(i, 32) * H, 70 + hash(i, 33) * 80, 30 + hash(i, 34) * 50); } x.globalAlpha = 1; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    for (let i = 0; i < 46; i++) { const big = i > 38, a = big ? ((i - 38.5) / 7) * W : hash(i, 35) * W, b = big ? 70 + ((i * 89) % 170) : hash(i, 36) * H; for (const o of [-W, 0, W]) { x.save(); x.translate(a + o, b); x.rotate((hash(i, 37) - 0.5) * 0.6); x.font = `900 ${big ? 54 : 18 + hash(i, 38) * 18}px "Arial Black", Impact, Roboto, sans-serif`; if (big) { x.strokeStyle = DARK; x.lineWidth = 13; x.strokeText(T[i % T.length], 0, 0); } x.fillStyle = C[(i * 7) % C.length]; x.fillText(T[i % T.length], 0, 0); x.restore(); } }
  },
  (x) => {      // a hand of bones, and what it will not let go of
    flat(x, '#7b2cbf'); for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#9d4edd' : '#7b2cbf'; x.beginPath(); x.moveTo(192, 130); x.arc(192, 130, 420, (i / 12) * TAU, ((i + 1) / 12) * TAU); x.fill(); } wave(x, '#3c096c', 262, 6, 4, 40);
    form(x, '#ffd60a', 'M58 88 H326 C350 88 350 122 326 122 H58 C34 122 34 88 58 88 Z', 9); for (const a of [84, 300]) { disc(x, DARK, a, 136, 16); disc(x, '#fdf6e3', a, 136, 11); } const bone = (d, w = 15) => { ink(x, DARK, w + 9, d); ink(x, '#fdf6e3', w, d); }; bone('M174 288 V222', 18); bone('M208 288 V222', 18); form(x, '#fdf6e3', 'M150 176 C156 160 228 160 234 176 L226 226 C214 236 170 236 158 226 Z', 8); [150, 177, 204, 231].forEach((a, i) => { bone(`M${a + 3} 166 L${a} 136`); bone(`M${a} 128 L${a} 98`); bone(`M${a} 88 V${74 + (i % 3) * 3}`, 13); }); bone('M238 196 L262 168'); bone('M266 160 L270 138', 13); for (const a of [176, 192, 208]) ink(x, DARK, 4, `M${a} 178 V214`);
  },
  (x) => {      // two fish going round
    flat(x, '#e9f5f2'); for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) { const a = (i + (j % 2) / 2) * (W / 8), b = 172 + j * 20; for (const [r, c] of [[26, '#14746f'], [20, '#e9f5f2'], [14, '#14746f'], [8, '#e9f5f2']]) disc(x, c, a, b + 16, r); }
    for (const [a, b, c, k] of [[102, 82, '#e4572e', 1], [290, 112, '#ffb703', -1]]) { x.save(); x.translate(a, b); x.scale(k, 1); form(x, c, 'M-72 8 C-44 -38 30 -40 62 0 C30 34 -40 36 -72 8 Z M-66 6 C-86 -22 -104 -26 -112 -20 C-102 0 -104 18 -114 34 C-96 36 -80 24 -66 6 Z M-20 -28 C-10 -52 18 -50 26 -30 Z', 7); form(x, '#fffdf2', 'M10 -29 C34 -24 50 -14 62 0 C50 14 34 24 12 28 C22 8 20 -10 10 -29 Z', 0); disc(x, DARK, 40, -5, 6); for (let i = 0; i < 6; i++) ink(x, 'rgba(20,19,28,.5)', 3, `M${-46 + (i % 3) * 18} ${-10 + Math.floor(i / 3) * 18} q8 6 0 12`); x.restore(); }
  },
];
export function wrapSheet(x) {
  const { cols, rows } = PILLAR; WRAPS.forEach((f, i) => {
    const ox = (i % cols) * W, oy = Math.floor(i / cols) * H; x.save(); x.translate(ox, oy); x.beginPath(); x.rect(0, 0, W, H); x.clip(); f(x); x.restore();
    // the roller stopped somewhere up there, and some of it ran
    x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(ox, oy); for (let k = 0; k <= 24; k++) { const e = 4 + hash(k % 24, i, 9) * 13; x.lineTo(ox + (k * W) / 24, oy + e); if (k < 24) x.lineTo(ox + ((k + 1) * W) / 24, oy + e); } x.lineTo(ox + W, oy); x.closePath(); x.fill(); x.restore();
  });
  // (weather, and wheels at the foot of it)
  x.save(); x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round'; for (let i = 0; i < 900; i++) { const a = hash(i, 41) * W * cols, row = Math.floor(hash(i, 42) * rows), b = (row + Math.sqrt(hash(i, 43))) * H, l = 3 + hash(i, 44) * 20; x.strokeStyle = `rgba(0,0,0,${0.15 + hash(i, 45) * 0.5})`; x.lineWidth = 0.8 + hash(i, 46) * 2; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (hash(i, 47) - 0.5) * l, b + l * 0.8); x.stroke(); } x.restore();
}
