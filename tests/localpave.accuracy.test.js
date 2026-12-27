// Sidewalks laid the way of the city (src/localpave.js): each city gets its own, everywhere else poured slabs; the shader's
// sizes are the real ones, and the stretch up to the houses is laid along the streets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { paveOf, grain, paveGLSL, PAVES, LAID } from '../src/localpave.js';
import { CURB_GLSL, curbGLSL, CURBSTONE } from '../src/curbstone.js';

test('each city has the sidewalks it is known for; the rest keep poured slabs', () => {
  const at = { calcada: [[38.72, -9.14], [41.15, -8.61], [-22.97, -43.18]], panot: [[41.39, 2.17]], flags: [[51.51, -0.12], [51.44, -2.6]], tegels: [[51.92, 4.48], [52.37, 4.9]], copen: [[55.68, 12.57], [55.6, 13]], berlin: [[52.52, 13.4]], prague: [[50.09, 14.42]], blocks: [[35.68, 139.7], [34.69, 135.5]] };
  assert.deepEqual(Object.keys(at).sort(), [...PAVES].sort()); for (const [k, L] of Object.entries(at)) for (const [a, b] of L) assert.equal(paveOf(a, b), k, `${a}, ${b}`);
  for (const [a, b] of [[40.71, -74], [34.05, -118.24], [48.85, 2.35], [40.42, -3.7], [43.3, 5.37], [59.91, 10.75], [-33.87, 151.2], [25.2, 55.27], [37.57, 126.98]]) assert.equal(paveOf(a, b), null, `${a}, ${b}`);
  const baked = readdirSync(new URL('../data/places/', import.meta.url)).map((f) => JSON.parse(readFileSync(new URL('../data/places/' + f, import.meta.url)))).map((d) => paveOf(d.lat, d.lon)); for (const k of PAVES) assert.ok(baked.includes(k), `${k}: none of the featured places shows it`);
});

test('the paving in front of the houses runs with the streets, whatever way they are drawn', () => {
  const st = (a, l = 100, n = 1) => ({ pts: [...Array(n + 1)].map((_, i) => ({ x: Math.cos(a) * l * i / n, z: Math.sin(a) * l * i / n })) }), q = Math.PI / 2, off = (a, b) => { const d = (((a - b) % q) + q) % q; return Math.min(d, q - d); };
  for (const a of [0, 0.3, 0.78, 1.2, 1.5]) { const g = grain([st(a), st(a + q, 80, 5), st(a + Math.PI, 60), st(a + 0.5, 15)]); assert.ok(g >= 0 && g < q && off(g, a) < 0.05, `${a}: ${g}`); }
  assert.equal(grain([]), 0); assert.equal(grain(), 0);
});

test('the shader: the curb and gutter stay, the slabs become this city\'s; whole numbers of stones, no leftovers', () => {
  assert.equal(curbGLSL(), CURB_GLSL); assert.equal(curbGLSL('nowhere'), CURB_GLSL); assert.equal(paveGLSL(null), '');
  for (const k of PAVES) {
    const s = curbGLSL(k, 0.78); assert.ok(!/undefined|NaN|LOCAL/.test(s), k); for (const f of ['kLocal', 'kFront', 'kSidewalk', 'kGutter', 'kWorn', 'kPoured']) assert.equal(s.split(new RegExp(`(?:vec3|float) ${f}\\(`)).length, 2, `${k}: ${f} once`);
    let d = 0; for (const c of s) { d += c === '{' ? 1 : c === '}' ? -1 : 0; assert.ok(d >= 0); } assert.equal(d, 0, k); assert.ok(s.indexOf('vec3 kLocal(') < s.indexOf('vec3 kSidewalk('));
  }
  // 2.2 m of sidewalk, 16 cm of it stone: Copenhagen's two rows of slabs with setts between them, and Berlin's plates, fit
  const w = 2.2 - CURBSTONE.stone; assert.ok(1.08 + LAID.copen[1] < w && 0.24 + LAID.copen[1] < 1.08); assert.ok(0.42 + LAID.berlin[1] < w); assert.ok(1.84 + 0.05 < w);
  // (far from any street the rows are counted from -2400 m: a whole number of each)
  for (const n of [LAID.panot, LAID.flags[1], LAID.tegels, LAID.blocks[1]]) assert.ok(Math.abs(2400 / n - Math.round(2400 / n)) < 1e-6, `${n}`);
});
