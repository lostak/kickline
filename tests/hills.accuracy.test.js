// The land round a real place (src/hills.js): the mountains stand where they do and as high as they look from there, what can't be
// seen isn't drawn, and flat country costs nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLIP, middles, patches, pointAt } from '../src/clipmap.js';
import { HEIGHTS, HILLS, landOf, sunk, drawnAt, lines, winterSnow, landColor, horizon } from '../src/hills.js';

const fromHalf = (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; return e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024); };
const grid = (f) => ({ sample: f }), run = (g) => { let q, n = 0; do { q = g.next(); n++; } while (!q.done); return { out: q.value, n }; };
const peak = (x0, z0, wide, tall) => (x, z) => tall * Math.exp(-((x - x0) ** 2 + (z - z0) ** 2) / (2 * wide * wide));
const world = (f) => landOf(HEIGHTS.map(() => grid(f)));
// every point drawn of it, from the middle of town, in m
const drawn = (H) => { const pos = [], P = H ? patches(H.S, H.seen, 0, 0) : [], M = H && middles(H.S, 0, 0), o = H && H.S.half + CLIP.SPARE; for (const p of P) for (let j = 0; j <= CLIP.N; j++) for (let i = 0; i <= CLIP.N; i++) { const [u, v] = pointAt(H.S, p, i, j, M), c = H.S.cells[p[2]], d = Math.hypot(u, v) * c; if (d < H.S.r0 || (u | 0) !== u || (v | 0) !== v) continue; pos.push(u * c, fromHalf(H.px[(p[2] * H.S.n * H.S.n + (v + o) * H.S.n + u + o) * 4]), v * c); } return { pos, tris: P.length * 2 * CLIP.N * CLIP.N }; };
const skyline = (o) => { const S = new Float64Array(360).fill(-1); for (let i = 0; i < o.pos.length; i += 3) { const [x, y, z] = [o.pos[i], o.pos[i + 1], o.pos[i + 2]], a = Math.floor(((Math.atan2(z, x) / Math.PI * 180) + 360) % 360); S[a] = Math.max(S[a], y / Math.hypot(x, z)); } return S; };

test('three squares of heights, one inside the other, without a step where they meet; the sea floor is the sea', () => {
  const L = landOf([grid(() => 110), grid(() => 100), grid(() => 90)]); assert.equal(L.at(0, 0), 0); let was = 0; for (let x = 0; x < 90000; x += 50) { const v = L.at(x, 0); assert.ok(Math.abs(v - was) < 1.5, `${x}: ${was} to ${v}`); was = v; } assert.equal(was, -20); assert.equal(L.sea, 110);
  assert.equal(landOf([null, null, null]), null); assert.equal(landOf([null, grid(() => 5), null]).R, HEIGHTS[1].R);
  const bay = landOf([grid((x) => (x > 500 ? -80 : 12)), null, null]); assert.equal(bay.at(900, 0) + bay.sea, 0); const deep = landOf([grid(() => -80), null, null]); assert.equal(deep.at(5, 5) + deep.sea, -80, 'but Death Valley is dry');
});
test('a mountain 60 km off is where it is, as high as it looks round the curve of the earth', () => {
  const tall = 3400, at = [Math.cos(2) * 60000, Math.sin(2) * 60000], out = drawn(run(horizon(world(peak(...at, 4000, tall)), {})).out), S = skyline(out), a = Math.round(2 * 180 / Math.PI), top = Math.max(...S), want = (tall - sunk(60000)) / 60000;
  assert.ok(Math.abs(sunk(60000) - 245.8) < 1); assert.ok(Math.abs(top - want) < want * 0.03, `${top} for ${want}`); assert.ok(Math.abs(S.indexOf(top) - a) <= 1, `at ${S.indexOf(top)} degrees, not ${a}`); assert.ok(S[(a + 180) % 360] < 0.002, 'and none behind you');
});
test('a narrow summit between two points is not missed', () => {
  for (const d of [7000, 7200, 7400, 21000, 21700]) { const out = drawn(run(horizon(world(peak(d, 0, d * 0.02, 900)), {})).out); const top = Math.max(...skyline(out)), want = (900 - sunk(d)) / d; assert.ok(top > want * 0.85, `${d}: ${top} for ${want}`); }
});
test('what stands behind a nearer hill is left out, and flat land is only drawn as far as the haze lets you see', () => {
  const flat = drawn(run(horizon(world(() => 0), {})).out); for (let i = 0; i < flat.pos.length; i += 3) assert.ok(Math.hypot(flat.pos[i], flat.pos[i + 2]) < 2900);
  assert.ok(flat.tris < 16000, `${flat.tris} triangles`);
  const near = peak(5000, 0, 900, 700), far = peak(40000, 0, 1500, 900), both = drawn(run(horizon(world((x, z) => near(x, z) + far(x, z)), {})).out); let n = 0; for (let i = 0; i < both.pos.length; i += 3) if (both.pos[i] > 30000 && Math.abs(both.pos[i + 2]) < 1500) n++; assert.equal(n, 0);
  const alone = drawn(run(horizon(world(far), {})).out); assert.ok(alone.pos.some((v, i) => i % 3 === 0 && v > 30000));
});
test('mountains all round stay within what a phone can draw, and come in small bits', () => {
  const land = world((x, z) => { const d = Math.hypot(x, z); return d < 4000 ? 0 : (d - 4000) * 0.04 + 500 * Math.sin(x / 1300) * Math.sin(z / 1700) * Math.min(1, d / 9000); }); for (const [q, most] of [['high', 130000], ['low', 80000]]) { const { out, n } = run(horizon(land, { quality: q })); const t = drawn(out).tris; assert.ok(t < most, `${q}: ${t} all round`); assert.ok(n > 12); }
});
test('drawn nearer than it is: in the same order, in front of the sky, the park itself untouched', () => {
  assert.equal(drawnAt(500), 500); let was = 0; for (let d = 100; d < 95000; d *= 1.05) { const v = drawnAt(d); assert.ok(v > was && v < 1450); was = v; } assert.ok(Math.abs(drawnAt(901) - 901) < 0.01, 'no jump');
});
test('snow and trees: higher toward the equator, snow lower in winter, on both halves of the earth', () => {
  assert.ok(Math.abs(lines(39.7, 7).tree - 3500) < 150, 'Colorado'); assert.ok(Math.abs(lines(46.8, 7).tree - 2150) < 200, 'Mount Rainier'); assert.ok(lines(46.8, 7).snow < 3000 && lines(46.8, 1).snow < 2000); assert.ok(lines(39.7, 7).snow > 3800); assert.ok(lines(-43, 7).snow < lines(-43, 1).snow);
  const L = lines(46.8, 7), low = [0.12, 0.14, 0.07]; assert.deepEqual(landColor(50, 0, L, low), low); const top = landColor(4300, 0.3, L, low); assert.ok(Math.min(...top) > 0.6, 'white'); const cliff = landColor(3000, 1, L, low); assert.ok(Math.max(...cliff) < 0.5, 'too steep for snow');
});
test('in the depth of winter snow lies as far down as it does there: the Alps, the Rockies, Lake Wanaka, Vancouver; never lower in summer', () => {
  for (const [where, lat, month, from, to] of [['the Alps', 46.5, 1, 800, 1400], ['the Front Range', 39.7, 1, 1800, 2500], ['Mount Baldy over Los Angeles', 34.2, 1, 2200, 2900], ['Wanaka in July', -44.7, 7, 900, 1500], ['Vancouver', 49.3, 1, 700, 1200], ['Lapland', 67, 1, 0, 200], ['Santiago in July', -33.4, 7, 2000, 3000]]) { const h = lines(lat, month).snow; assert.ok(h >= from && h <= to, `${where}: ${h.toFixed(0)} m`); }
  const south = lines(-44.7, 1).tree; assert.ok(south > 1000 && south < 1400, `trees at Wanaka end at ${south}`); assert.ok(lines(-44.7, 1).snow > 1400);
  for (let lat = -70; lat <= 70; lat += 2.5) for (let m = 1; m <= 12; m++) { const q = lines(lat, m), w = lines(lat, lat >= 0 ? 1.5 : 7.5).snow; assert.ok(q.snow >= w - 1e-6 && q.snow >= 0 && Number.isFinite(q.tree), `${lat} ${m}`); } assert.ok(Math.abs(winterSnow(45) - 1150) < 1e-9);
});
