// Geometry clipmaps for the land to the horizon (src/clipmap.js): no cracks between the squares wherever you stand, every height where
// it belongs, nothing you could see left out, and most of what you can't see never drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLIP, clipPictures, hidden, middles, patches, patchGrid, pointAt, skyline, slid, squares, toHalf, wedge, within } from '../src/clipmap.js';
import { DEPTH_GLSL, HILLS, LAND_COLOR, depthAt, drawnAt, edgeFrom, landColor, lines, sunk } from '../src/hills.js';
import * as T from '../vendor/three.module.min.js';

const run = (g) => { let q, n = 0; do { q = g.next(); n++; } while (!q.done); return { out: q.value, n }; };
export const fromHalf = (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; return e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024); };
const all = (S) => new Uint8Array(((S.n - 1) / CLIP.N) ** 2 * S.cells.length).fill(1);

test('squares: each twice as coarse as the one inside it, fine enough where the land begins, and out to the end of it', () => {
  for (const [r0, R] of [[400, 24000], [900, 26000], [1290, 95000], [300, 95000]]) for (const q of ['high', 'medium', 'low']) {
    const S = squares(r0, R, q), c = S.cells; assert.ok(c[0] <= r0 / CLIP.NEAREST[1]); const rough = squares(r0, R, q, 200).cells; assert.ok(rough[0] <= r0 / CLIP.NEAREST[0] && rough.length <= c.length && (rough[0] > 200 / 2 || rough[0] > r0 / CLIP.NEAREST[0] / 2), 'no finer than what is known'); for (let l = 1; l < c.length; l++) assert.ok(Math.abs(c[l] / c[l - 1] - 2) < 1e-9); assert.ok(Math.abs(S.half * c[c.length - 1] - R * 0.97) < 1e-6 && c.length <= 10);
    assert.ok(S.half / 2 + CLIP.N <= S.half * (1 - CLIP.SLIDE) + 1e-9, 'the square inside never reaches where this one starts to slide');
  }
});
test('no cracks: wherever you stand each edge has a triangle on both sides, all the way out', () => {
  const G = patchGrid(), S0 = squares(400, 24000, 'low');
  for (const q of ['low', 'high']) for (const [x, z] of [[0, 0], [61, -140], [377, 912], [-2500, 40], [9000, 9000]]) {
    const S = q === 'low' ? S0 : squares(900, 26000, q), M = middles(S, x, z), P = patches(S, all(S), x, z), edge = new Map(), last = S.cells.length - 1, c = S.cells;
    for (const p of P) { const at = []; for (let k = 0; k < G.pos.length; k += 3) { const [u, v] = pointAt(S, p, G.pos[k], G.pos[k + 2], M); at.push(`${Math.round(u * c[p[2]] * 16)},${Math.round(v * c[p[2]] * 16)}`); }
      for (let k = 0; k < G.idx.length; k += 3) { const t = [at[G.idx[k]], at[G.idx[k + 1]], at[G.idx[k + 2]]]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; for (let e = 0; e < 3; e++) { const [a, b] = [t[e], t[(e + 1) % 3]], key = a < b ? a + '|' + b : b + '|' + a; edge.set(key, (edge.get(key) || 0) + (a < b ? 1 : -1)); } } }
    // (counted one way on one side and the other way on the other: only the rim of the outermost square is left over)
    const [mx, mz] = M[last], H = S.half, rim = (s) => { const [u, v] = s.split(',').map((n) => +n / 16 / c[last]); return Math.max(Math.abs(u - mx), Math.abs(v - mz)) > H - 0.01; };
    let open = 0, outer = 0; for (const [key, n] of edge) if (n) { if (key.split('|').every(rim)) outer++; else open++; } assert.equal(open, 0, `${q} at ${x},${z}: ${open} open edges`); assert.ok(outer >= H * 4);
  }
});
test('the squares go along with you without a jump: a point on the edge of its square is exactly the coarser one', () => {
  const S = squares(400, 24000, 'high'); assert.equal(slid(S.half, S.half), 1); assert.equal(slid(S.half * 0.75, S.half), 0); let was = 0; for (let q = 0; q <= S.half; q += 0.5) { const k = slid(q, S.half); assert.ok(k >= was && k - was < 0.05); was = k; }
  for (let i = 0; i < 300; i++) { const x = Math.sin(i * 1.7) * 700, z = Math.cos(i * 2.3) * 700, M = middles(S, x, z); M.forEach(([a, b], l) => { assert.ok(Number.isInteger(a / (2 * CLIP.N)) && Number.isInteger(b / (2 * CLIP.N))); assert.ok(Math.abs(a) <= CLIP.SPARE && Math.abs(b) <= CLIP.SPARE); if (Math.abs(x) < CLIP.SPARE * S.cells[0]) assert.ok(Math.abs(a * S.cells[l] - x) <= CLIP.N * S.cells[l] + 1e-6); }); }
});
test('half floats, and the picture holds the land: its heights to a meter in 2,000, its slopes, less what the earth has curved away', () => {
  for (const v of [0, 1, -1, 0.1, 37.25, -412.7, 1999, 4300, 1e-3]) assert.ok(Math.abs(fromHalf(toHalf(v)) - v) <= Math.abs(v) / 2000 + 1e-7, `${v}: ${fromHalf(toHalf(v))}`);
  const f = (x, z) => 300 * Math.sin(x / 2100) * Math.cos(z / 1700) + 0.02 * x, land = { at: f, sea: 500, R: 24000 }, S = squares(900, land.R, 'low'), { out: P, n } = run(clipPictures(land, S, sunk)), o = S.half + CLIP.SPARE; assert.ok(n > 100, 'in small bits');
  S.cells.forEach((c, l) => { for (let k = 0; k < 400; k++) { const i = (k * 37) % S.n, j = (k * 53) % S.n, x = (i - o) * c, z = (j - o) * c, q = (l * S.n * S.n + j * S.n + i) * 4; assert.ok(Math.abs(fromHalf(P.px[q]) - (f(x, z) - sunk(Math.hypot(x, z)))) < 0.6); assert.ok(Math.abs(fromHalf(P.px[q + 1]) - (f(x + c, z) - f(x - c, z)) / (2 * c)) < 2e-3); assert.ok(Math.abs(fromHalf(P.px[q + 2]) - (f(x, z + c) - f(x, z - c)) / (2 * c)) < 2e-3); } });
});
test('no land you could see is left out, wherever you stand and look, and most of what you can\'t is', () => {
  const S = squares(400, 24000, 'low'), c = new T.PerspectiveCamera(65, 2.2, 0.1, 1e5), v = new T.Vector3(), seen = all(S), step = CLIP.N * S.cells[0]; let drawn = 0, full = 0;
  for (let i = 0; i < 160; i++) {
    const a = i * 2.4, r = 300 * Math.sqrt((i % 37) / 37), yaw = i * 0.77, pitch = ((i % 11) - 5) * 0.09, x = Math.cos(a) * r, z = Math.sin(a) * r; c.position.set(x, 2, z); c.lookAt(x + Math.cos(yaw) * Math.cos(pitch), 2 + Math.sin(pitch), z + Math.sin(yaw) * Math.cos(pitch)); c.updateMatrixWorld(true);
    const ty = Math.tan(65 * Math.PI / 360), view = wedge(c.matrixWorld.elements, ty * 2.2, ty), x2 = x + step * 0.49, z2 = z - step * 0.49, P = patches(S, seen, x2, z2, view, step * 0.7072); drawn += P.length; full += patches(S, seen, x2, z2).length;      // (laid out from as far off as you may have gone since)
    for (let j = 0; j < 360; j++) for (const d of [500, 1700, 9000, 20000]) for (const h of [-20, 5, 0.12 * d]) { const w = j / 360 * 2 * Math.PI, X = Math.cos(w) * d, Z = Math.sin(w) * d; v.set(X, h, Z).project(c); if (v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1) assert.ok(P.some(([px, pz, l]) => { const s = S.cells[l]; return X >= px * s && X <= (px + CLIP.N) * s && Z >= pz * s && Z <= (pz + CLIP.N) * s; }), `${X.toFixed(0)}, ${Z.toFixed(0)} from ${x.toFixed(0)}, ${z.toFixed(0)}`); }
  }
  assert.ok(drawn < full * 0.6, `${drawn} of ${full}`); assert.ok(within([0, 0.5], 100, 0, 1) && !within([0, 0.5], -100, 0, 1) && within([Math.PI, 0.2], -100, -1, 1));
  const P = patches(S, seen, 0, 0); let was = 0; for (const [i, j, l] of P) { const d = Math.hypot(i + CLIP.N / 2, j + CLIP.N / 2) * S.cells[l] + l * 1e6; assert.ok(d >= was - 1e-6, 'the near ones first'); was = d; }
});
test('a patch counts as hidden only if no one in town can see its top, by a straight look over the land', () => {
  const f = (x, z) => 420 * Math.exp(-((Math.hypot(x, z) - 4000) ** 2) / (2 * 500 ** 2)) * (0.6 + 0.4 * Math.sin(3 * Math.atan2(z, x))) + 0.03 * Math.max(0, Math.hypot(x, z) - 6000), land = { at: f, sea: 0 }, { out: sky } = run(skyline(land, 900, 24000, sunk, HILLS.EYE)); let gone = 0, wrong = 0, n = 0;
  for (let k = 0; k < 600; k++) { const a = k * 2.39996, d = 5500 + (k % 60) * 300, x = Math.cos(a) * d, z = Math.sin(a) * d, r = d * 0.03, top = f(x, z) - sunk(d); n++; if (!hidden(sky, x, z, r, top, HILLS.EYE)) continue; gone++;
    for (const [ex, ez] of [[0, 0], [250, 0], [-250, 100], [0, -300]]) { let clear = true; const D = Math.hypot(x - ex, z - ez); for (let s = 50; s < D - r && clear; s += 50) { const px = ex + (x - ex) * s / D, pz = ez + (z - ez) * s / D; if (f(px, pz) - sunk(Math.hypot(px, pz)) > 45 + (top - 45) * s / D) clear = false; } if (clear) wrong++; } }
  assert.ok(gone > n * 0.15, `${gone} of ${n}`); assert.equal(wrong, 0);
});
test('which ridge is in front: to the picture\'s depth too, as far as there is land; and a house of the town is never behind land that stands farther off', () => {
  const n = 0.1, f = 2000, bits = (d) => (f / (f - n)) * (1 - n / d) * 2 ** 24;
  for (const edge of [HILLS.NEAR, 1326, HILLS.TOWN]) { let was = 0; for (let d = 100; d < 95000; d *= 1.04) { const v = depthAt(d, edge); assert.ok(v > was && v <= HILLS.END + 1e-6 && HILLS.END < f); if (d > edge * 1.05) assert.ok(bits(v) - bits(was) > 1, `${d.toFixed(0)} m and 4 % nearer are ${(bits(v) - bits(was)).toFixed(2)} steps apart`); was = v; } assert.ok(Math.abs(depthAt(edge * 1.0001, edge) - edge) < 1, 'no jump'); }
  // from a balloon over one end of the town: each house as far off as it is, the land behind it farther, the land before it nearer
  for (const [x, y, z] of [[0, 2, 0], [0, 400, 0], [500, 300, 0], [-200, 150, 420]]) { const edge = edgeFrom(1300, x, y, z); for (let a = 0; a < 6.28; a += 0.3) for (const R of [400, 900, 1290]) { const h = Math.hypot(Math.cos(a) * R - x, y, Math.sin(a) * R - z); for (const k of [0.9, 1.1, 2.5]) { const land = h * k; assert.equal(depthAt(land, edge) > Math.min(h, HILLS.TOWN), k > 1, `a house ${h.toFixed(0)} m off and land at ${land.toFixed(0)}`); } } }
  // (and the shader does the same sum)
  const at = new Function('kD', 'kS', 'kTown', `const log = Math.log, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), projectionMatrix = [[], [], [0, 0, 0], [0, 0, 1]], gl_Position = { w: 0 }; ${DEPTH_GLSL.replace('float t', 'let t')} return kS / gl_Position.z;`);
  for (const d of [300, 1300, 1500, 5200, 61000, 2e5]) assert.ok(Math.abs(at(d, drawnAt(d), 1326) - depthAt(d, 1326)) < 0.1, `${d}`);
});
test('the shader colors land as landColor does', () => {
  const body = LAND_COLOR.slice(LAND_COLOR.indexOf('{') + 1, LAND_COLOR.lastIndexOf('}')).replace(/\b(float|vec3) (\w+) =/g, 'let $2 =').replace(/\bvec3\(/g, 'V('), mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k), smoothstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const glsl = new Function('h', 'g', 'kHue', 'kLow', 'kRock', 'mix', 'smoothstep', 'min', 'max', 'V', body), low = [0.12, 0.14, 0.07], rock = [0.3, 0.2, 0.1];
  for (const dry of [false, true]) for (const month of [1, 7]) for (let k = 0; k < 500; k++) { const L = lines(40, month); if (dry) L.tree = 9000; const h = (k * 37) % 4600 - 3, g = ((k * 7) % 50) / 40, a = glsl(h, g, { x: L.tree, y: L.snow, z: dry ? 1 : 0 }, low, rock, mix, smoothstep, Math.min, Math.max, (...v) => v), b = landColor(h, Math.min(1, g * 1.3), L, low, !dry && h < 1 && g < 0.002, rock); for (let i = 0; i < 3; i++) assert.ok(Math.abs(a[i] - b[i]) < 1e-4, `${h} m, ${g}: ${a} for ${b}`); }
});
