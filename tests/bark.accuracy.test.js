// Bark (render.js BARK): the shader's own sums on the noise it reads, run here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Color } from '../vendor/three.module.min.js';
import { noisePixels, NOISE_N as N, SLICE } from '../src/noise.js';
import { BARK } from '../src/render.js';
import { HABITS } from '../src/habits.js';

const P = noisePixels(), at = (x, z, y, c) => { const m = (v) => ((v % N) + N) % N; return P[(m(z) * N + m(x)) * (P.length / N / N) + c] / 255; }, mix = (a, b, k) => a + (b - a) * k;
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const kN3 = (x, y, z) => { const i = [x, y, z].map(Math.floor), f = [x, y, z].map((v, k) => { const t = v - i[k]; return t * t * (3 - 2 * t); }), u = i[0] + SLICE[0] * i[2], v = i[1] + SLICE[1] * i[2], g = (c) => mix(mix(at(u, v, 0, c), at(u + 1, v, 0, c), f[0]), mix(at(u, v + 1, 0, c), at(u + 1, v + 1, 0, c), f[0]), f[1]); return mix(g(0), g(1), f[2]); };
const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'), body = src.slice(src.indexOf('const BARK_GLSL'), src.indexOf('export function foliageMaterial('));
const nums = (re) => { const m = body.match(re); assert.ok(m, `${re}`); return m.slice(1).map(Number); };
const V = 'vLeaf\\.x \\* ([\\d.]+), vLeaf\\.y \\* ([\\d.]+), vLeaf\\.z \\* [\\d.]+\\) \\+ kLow \\* ([\\d.]+)';
const [LX, LY] = nums(/kLow = kN3\(vLeaf \* vec3\(([\d.]+), ([\d.]+),/), [FX, FY, FW] = nums(new RegExp(`kFur = kN3\\(vec3\\(${V}`)), [KX, KY] = nums(/kCrack = kN3\(vLeaf \* vec3\(([\d.]+), ([\d.]+),/), [F0, F1, C0, C1, C2, C3] = nums(/kPlate = smoothstep\(([\d.]+), ([\d.]+), abs\(kFur - 0\.5\)\) \* \(([\d.]+) \+ ([\d.]+) \* smoothstep\(([\d.]+), ([\d.]+), abs\(kCrack/), [MX, MY, MW] = nums(new RegExp(`kMid = kN3\\(vec3\\(${V}`)), [E, A, B] = nums(/kFlake = mix\(([\d.]+), smoothstep\(([\d.]+), ([\d.]+), kMid \* 0\.5 \+ kLow \* 0\.5\)/);
// points on trunks 30 cm across
const trunk = Array.from({ length: 24000 }, (_, i) => { const a = i * 2.399963, k = i % 40; return [Math.cos(a) * 0.15, k + ((i * 0.618034) % 1) * 3, Math.sin(a) * 0.15]; });
const low = ([x, y, z]) => kN3(x * LX, y * LY, z * LX), plate = (p) => { const l = low(p) * FW; return step(F0, F1, Math.abs(kN3(p[0] * FX + l, p[1] * FY + l, p[2] * FX + l) - 0.5)) * (C0 + C1 * step(C2, C3, Math.abs(kN3(p[0] * KX + 7, p[1] * KY + 7, p[2] * KX + 7) - 0.5))); };
const flake = (p) => { const l = low(p); return step(A, B, kN3(p[0] * MX + l * MW, p[1] * MY + l * MW, p[2] * MX + l * MW) * 0.5 + l * 0.5); };
const mean = (f) => trunk.reduce((s, p) => s + f(p), 0) / trunk.length;

test('from afar a trunk is as dark as its furrows, plates and flakes are together', () => {
  assert.ok(Math.abs(mean(plate) - BARK.even) < 0.03, `plates ${mean(plate)}`); assert.ok(Math.abs(mean(flake) - E) < 0.05, `flakes ${mean(flake)}`);
});

test('furrows run up the trunk: far less changes along it than around it', () => {
  const change = (f, d) => trunk.slice(0, 6000).reduce((s, p) => s + Math.abs(f(p) - f(p.map((v, k) => v + d[k]))), 0), up = change(plate, [0, 0.02, 0]), round = change((p) => plate(p), [0.02, 0, 0]) + change(plate, [0, 0, 0.02]);
  assert.ok(round / 2 > up * 1.4, `${round / 2} around, ${up} along`);
});

test('birch, plane and gum are the smooth ones, and only the birch has its lines', () => {
  const pale = [], lines = []; for (const [k, h] of Object.entries(HABITS)) { const c = new Color(h.bark), l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; assert.ok(l < BARK.pale[0] || l > BARK.pale[1], `${k} is neither`); if (l > BARK.pale[1]) pale.push(k); if (l > BARK.pale[1] && c.r < c.g * BARK.birch) lines.push(k); }
  assert.deepEqual(pale.sort(), ['gum', 'plane', 'slim']); assert.deepEqual(lines, ['slim']);
});
