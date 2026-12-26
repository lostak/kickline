// The land round a real place (src/hills.js): the mountains stand where they do and as high as they look from there, what can't be
// seen isn't drawn, and flat country costs nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HEIGHTS, HILLS, landOf, sunk, drawnAt, lines, landColor, horizon } from '../src/hills.js';

const grid = (f) => ({ sample: f }), run = (g) => { let q, n = 0; do { q = g.next(); n++; } while (!q.done); return { out: q.value, n }; };
const peak = (x0, z0, wide, tall) => (x, z) => tall * Math.exp(-((x - x0) ** 2 + (z - z0) ** 2) / (2 * wide * wide));
const world = (f) => landOf(HEIGHTS.map(() => grid(f)));
const skyline = (o) => { const S = new Float64Array(360).fill(-1); for (let i = 0; i < o.pos.length; i += 3) { const [x, y, z] = [o.pos[i], o.pos[i + 1], o.pos[i + 2]], a = Math.floor(((Math.atan2(z, x) / Math.PI * 180) + 360) % 360); S[a] = Math.max(S[a], y / Math.hypot(x, z)); } return S; };

test('three squares of heights, one inside the other, without a step where they meet; the sea floor is the sea', () => {
  const L = landOf([grid(() => 110), grid(() => 100), grid(() => 90)]); assert.equal(L.at(0, 0), 0); let was = 0; for (let x = 0; x < 90000; x += 50) { const v = L.at(x, 0); assert.ok(Math.abs(v - was) < 1.5, `${x}: ${was} to ${v}`); was = v; } assert.equal(was, -20); assert.equal(L.sea, 110);
  assert.equal(landOf([null, null, null]), null); assert.equal(landOf([null, grid(() => 5), null]).R, HEIGHTS[1].R);
  const bay = landOf([grid((x) => (x > 500 ? -80 : 12)), null, null]); assert.equal(bay.at(900, 0) + bay.sea, 0); const deep = landOf([grid(() => -80), null, null]); assert.equal(deep.at(5, 5) + deep.sea, -80, 'but Death Valley is dry');
});
test('a mountain 60 km off is where it is, as high as it looks round the curve of the earth', () => {
  const tall = 3400, at = [Math.cos(2) * 60000, Math.sin(2) * 60000], { out } = run(horizon(world(peak(...at, 4000, tall)), {})), S = skyline(out), a = Math.round(2 * 180 / Math.PI), top = Math.max(...S), want = (tall - sunk(60000)) / 60000;
  assert.ok(Math.abs(sunk(60000) - 245.8) < 1); assert.ok(Math.abs(top - want) < want * 0.03, `${top} for ${want}`); assert.ok(Math.abs(S.indexOf(top) - a) <= 1, `at ${S.indexOf(top)} degrees, not ${a}`); assert.ok(S[(a + 180) % 360] < 0.002, 'and none behind you');
});
test('a narrow summit between two rings is not missed', () => {
  for (const d of [7000, 7200, 7400, 21000, 21700]) { const { out } = run(horizon(world(peak(d, 0, d * 0.02, 900)), {})); const top = Math.max(...skyline(out)), want = (900 - sunk(d)) / d; assert.ok(top > want * 0.9, `${d}: ${top} for ${want}`); }
});
test('what stands behind a nearer hill is left out, and flat land is only drawn as far as the haze lets you see', () => {
  const flat = run(horizon(world(() => 0), {})).out; for (let i = 0; i < flat.pos.length; i += 3) assert.ok(Math.hypot(flat.pos[i], flat.pos[i + 2]) < 2300);
  assert.ok(flat.idx.length / 3 < 16000, `${flat.idx.length / 3} triangles`);
  const near = peak(5000, 0, 900, 700), far = peak(40000, 0, 1500, 900), both = run(horizon(world((x, z) => near(x, z) + far(x, z)), {})).out; let n = 0; for (let i = 0; i < both.pos.length; i += 3) if (both.pos[i] > 30000 && Math.abs(both.pos[i + 2]) < 1500) n++; assert.equal(n, 0);
  const alone = run(horizon(world(far), {})).out; assert.ok(alone.pos.some((v, i) => i % 3 === 0 && v > 30000));
});
test('mountains all round stay within what a phone can draw, and come in small bits', () => {
  const land = world((x, z) => { const d = Math.hypot(x, z); return d < 4000 ? 0 : (d - 4000) * 0.04 + 500 * Math.sin(x / 1300) * Math.sin(z / 1700) * Math.min(1, d / 9000); }); for (const [q, most] of [['high', 70000], ['low', 34000]]) { const { out, n } = run(horizon(land, { quality: q })); assert.ok(out.idx.length / 3 < most, `${q}: ${out.idx.length / 3}`); assert.ok(n > 12); }
});
test('drawn nearer than it is: in the same order, in front of the sky, the park itself untouched', () => {
  assert.equal(drawnAt(500), 500); let was = 0; for (let d = 100; d < 95000; d *= 1.05) { const v = drawnAt(d); assert.ok(v > was && v < 1450); was = v; } assert.ok(Math.abs(drawnAt(901) - 901) < 0.01, 'no jump');
});
test('snow and trees: higher toward the equator, snow lower in winter, on both halves of the earth', () => {
  assert.ok(Math.abs(lines(39.7, 7).tree - 3500) < 150, 'Colorado'); assert.ok(Math.abs(lines(46.8, 7).tree - 2150) < 200, 'Mount Rainier'); assert.ok(lines(46.8, 7).snow < 3000 && lines(46.8, 1).snow < 2000); assert.ok(lines(39.7, 7).snow > 3800); assert.ok(lines(-43, 7).snow < lines(-43, 1).snow);
  const L = lines(46.8, 7), low = [0.12, 0.14, 0.07]; assert.deepEqual(landColor(50, 0, L, low), low); const top = landColor(4300, 0.3, L, low); assert.ok(Math.min(...top) > 0.6, 'white'); const cliff = landColor(3000, 1, L, low); assert.ok(Math.max(...cliff) < 0.5, 'too steep for snow');
});

test('sorted into slices, every triangle is there twice and the far ones still come first', async () => {
  const { sliced, SLICES } = await import('../src/hills.js'); const pos = [], idx = []; for (let i = 0; i < 400; i++) { const a = i * 2.39996, r = 5000 - i * 10; idx.push(i * 3, i * 3 + 1, i * 3 + 2); for (const d of [0, 0.01, 0.02]) pos.push(Math.cos(a + d) * r, 0, Math.sin(a + d) * r); }
  const S = sliced(pos, idx); assert.equal(S.from.length, 2 * SLICES + 1); assert.equal(S.idx.length, idx.length * 2); assert.deepEqual([...S.idx.slice(0, idx.length)].sort((a, b) => a - b), idx); assert.deepEqual(S.idx.slice(idx.length), S.idx.slice(0, idx.length));
  for (let k = 0; k < SLICES; k++) { const part = S.idx.slice(S.from[k], S.from[k + 1]); for (let i = 3; i < part.length; i += 3) assert.ok(part[i] > part[i - 3]); }
});

test('no land you could see is left out, wherever you stand and look, and most of what you can\'t is', async () => {
  const { inView, turnHills, sliced, SLICES } = await import('../src/hills.js'), T = await import('../vendor/three.module.min.js'); const r0 = 300, TAU = 2 * Math.PI, c = new T.PerspectiveCamera(65, 2.2, 0.1, 1e5), v = new T.Vector3(); let drawn = 0, n = 0;
  for (let i = 0; i < 400; i++) {
    const a = i * 2.4, r = 240 * Math.sqrt((i % 37) / 37), yaw = i * 0.77, pitch = ((i % 11) - 5) * 0.09; c.position.set(Math.cos(a) * r, 2, Math.sin(a) * r); c.lookAt(c.position.x + Math.cos(yaw) * Math.cos(pitch), 2 + Math.sin(pitch), c.position.z + Math.sin(yaw) * Math.cos(pitch)); c.updateMatrixWorld(true);
    const mesh = { userData: { slices: { r0, from: Array.from({ length: 2 * SLICES + 1 }, (_, k) => k) } }, geometry: { setDrawRange(s, k) { this.s = s; this.k = k; } } }; turnHills(mesh, c); const { s, k } = mesh.geometry; assert.ok(s >= 0 && s + k <= 2 * SLICES); drawn += k; n++;
    for (let j = 0; j < 720; j++) { const w = j / 720 * TAU; for (const d of [r0, 700, 9000]) for (const h of [-20, 5, 0.12 * d]) { v.set(Math.cos(w) * d, h, Math.sin(w) * d).project(c); if (v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1) { const at = Math.floor(w / TAU * SLICES), off = (at - s + 2 * SLICES) % SLICES; assert.ok(off < k, `at ${w} from ${s} + ${k}`); } } }
  }
  assert.ok(drawn / n < SLICES * 0.62, `${drawn / n} of ${SLICES}`); assert.deepEqual(inView(400, 0, [], r0), [0, SLICES]); assert.ok(sliced([], []).from.every((q) => q === 0));
});
