// The land without the roofs and treetops on it (src/bareland.js): flat country comes out flat, a hill stays a hill, and what was measured to the ground is not touched
import test from 'node:test'; import assert from 'node:assert/strict';
import { bareLand, seenFromAbove, reliefOf, BARE } from '../src/bareland.js';
import { FEATURED } from '../src/featured.js';

const N = 171, STEP = 4, H = ((N - 1) * STEP) / 2, rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const land = (f) => { const v = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) v[j * N + i] = f(i * STEP - H, j * STEP - H); return v; }, at = (v, x, z) => v[Math.round((z + H) / STEP) * N + Math.round((x + H) / STEP)];
const grades = (v) => { const o = []; for (let j = 5; j < N - 5; j++) for (let i = 5; i < N - 10; i++) o.push(Math.abs(v[j * N + i + 5] - v[j * N + i]) / (5 * STEP)); return o.sort((a, b) => a - b); };
// a city seen from above: blocks of houses and a wood, with radar's noise 30 m wide
const city = (ground, seed = 7) => { const r = rnd(seed), n = Array.from({ length: 900 }, () => (r() - 0.5) * 6), noise = (x, z) => { const u = (x + H) / 30, w = (z + H) / 30, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, q = (p, s) => n[(s * 30 + p) % 900]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; return land((x, z) => ground(x, z) + noise(x, z) + (Math.hypot(x, z) < 60 ? 8 : 0) + (Math.abs(x - 180) < 45 && Math.abs(z + 100) < 60 ? 10 : 0)); };

test('flat country with a wood and blocks on it is flat again: the park is on no mound, no street steeper than a few percent', () => {
  const was = city(() => 40), v = bareLand(was.slice(), N, STEP), g0 = grades(was), g = grades(v), q = (l, p) => l[Math.floor(l.length * p)]; assert.ok(q(g0, 0.9) > 0.07 && q(g0, 0.99) > 0.12, 'it was rough'); assert.ok(q(g, 0.5) < 0.012 && q(g, 0.99) < 0.045, `${q(g, 0.5)} ${q(g, 0.99)}`);
  assert.ok(at(was, 0, 0) - at(was, 150, 150) > 5 && Math.abs(at(v, 0, 0) - at(v, 150, 150)) < 2.5, `${at(v, 0, 0) - at(v, 150, 150)}`); assert.ok(Math.abs(at(v, 0, 0) - 40) < 3, 'at the height of the ground');
});
test('a hillside keeps its slope and its height, a big hill its top, and a step down to a river stays', () => {
  const slope = bareLand(land((x, z) => 100 + x * 0.12 + z * 0.05), N, STEP); for (const [x, z] of [[0, 0], [-150, 80], [200, -120]]) assert.ok(Math.abs(at(slope, x, z) - (100 + x * 0.12 + z * 0.05)) < 1.5, `${at(slope, x, z)}`);
  const hill = (x, z) => 20 + 60 * Math.exp(-(x * x + z * z) / (2 * 130 * 130)), h = bareLand(land(hill), N, STEP); assert.ok(at(h, 0, 0) > 70, `its top: ${at(h, 0, 0)} of 80`); assert.ok(Math.abs(at(h, 250, 0) - hill(250, 0)) < 5);
  const bank = bareLand(land((x) => (x < 0 ? 12 : 3)), N, STEP); assert.ok(at(bank, -120, 0) > 10.5 && at(bank, 120, 0) < 4.5); const rolling = city((x, z) => 30 + x * 0.1), was = rolling.slice(); bareLand(rolling, N, STEP); assert.ok(Math.abs(at(rolling, 250, 0) - at(rolling, -250, 0) - 50) < 7, 'the climb across town'); assert.ok(reliefOf(rolling) < reliefOf(was));
});
test('no number goes missing, flat stays exactly flat, the same every time, and it is over in a moment', () => {
  const f = bareLand(land(() => 7), N, STEP); assert.ok(f.every((v) => Math.abs(v - 7) < 1e-3)); const a = bareLand(city(() => 0), N, STEP), b = bareLand(city(() => 0), N, STEP); assert.deepEqual(a, b); assert.ok(a.every(Number.isFinite)); const s = city(() => 0); let t = Infinity; for (let i = 0; i < 4; i++) { const t0 = performance.now(); bareLand(s.slice(), N, STEP); t = Math.min(t, performance.now() - t0); } assert.ok(t < 60, `${t} ms`);
  assert.ok(bareLand(new Float32Array(25).fill(3), 5, 4).every((v) => Math.abs(v - 3) < 1e-4), 'a small square too');
});
test('only where the height tiles show roofs: not in the US, Canada, England, Norway or New Zealand', () => {
  const P = Object.fromEntries(FEATURED.map((f) => [f.id, f])); for (const id of ['denver', 'venice', 'coleman', 'hastings', 'taz', 'deanlane', 'southbank', 'oslo', 'vicpark', 'kona', 'marginal']) assert.equal(seenFromAbove(P[id].lat, P[id].lon), false, id); for (const id of ['komazawa', 'miyashita', 'suvilahti', 'macba', 'bercy', 'mellow', 'madureira', 'bondi', 'millstreet', 'canggu', 'livi', 'malmo', 'faelled', 'stvanice']) assert.equal(seenFromAbove(P[id].lat, P[id].lon), true, id);
  assert.ok(BARE.blur[0] > BARE.blur[1], 'hill country is smoothed less');
});
