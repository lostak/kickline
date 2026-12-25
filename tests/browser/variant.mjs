// Make a copy of this tree with one drawing change taken back, to time against it (bench.mjs VS=...):
//   node tests/browser/variant.mjs OUT_DIR sin     grain worked out per pixel, as before noise.js
//   node tests/browser/variant.mjs OUT_DIR whole   big meshes drawn whole, as before cells.js
//   node tests/browser/variant.mjs OUT_DIR aa      the canvas smooths its edges as well
import { cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [out, what] = process.argv.slice(2), root = fileURLToPath(new URL('../../', import.meta.url));
const SIN2 = `
float kH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float kN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(kH(i), kH(i + vec2(1.0, 0.0)), f.x), mix(kH(i + vec2(0.0, 1.0)), kH(i + vec2(1.0, 1.0)), f.x), f.y); }
`, SIN3 = `
float kH3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float kN3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(1.0, 0.0);
  return mix(mix(mix(kH3(i), kH3(i + e.xyy), f.x), mix(kH3(i + e.yxy), kH3(i + e.xxy), f.x), f.y), mix(mix(kH3(i + e.yyx), kH3(i + e.xyx), f.x), mix(kH3(i + e.yxx), kH3(i + e.xxx), f.x), f.y), f.z); }
`;
const edit = {
  sin: ['src/noise.js', (s) => s.replace(/export const NOISE2 = `[^`]*`/, `export const NOISE2 = \`${SIN2}\``).replace(/export const NOISE3 = `[^`]*`/, `export const NOISE3 = \`${SIN3}\``)],
  whole: ['src/render.js', (s) => s.replace('this.cells.step(this.L);', '')],
  aa: ['src/render.js', (s) => s.replace('antialias: this.canvasAA', 'antialias: true')],
}[what];
if (!out || !edit) { console.error('usage: variant.mjs OUT_DIR sin|whole|aa'); process.exit(1); }
for (const d of ['index.html', 'src', 'vendor', 'data']) await cp(join(root, d), join(out, d), { recursive: true });
const f = join(out, edit[0]), was = await readFile(f, 'utf8'), now = edit[1](was);
if (now === was) { console.error(`${what}: nothing to take back, the code has moved on`); process.exit(1); }
await writeFile(f, now); console.log(`${out}: ${what}`);
