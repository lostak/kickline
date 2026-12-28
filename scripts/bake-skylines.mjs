// The tall buildings round each hand-picked park, farther off than the houses a game loads: from the same open map (OpenMapTiles by OpenFreeMap),
// as blocks, into data/skylines/<id>.json. src/landmarks.js puts them behind the town, with the landmarks among them.
//   node scripts/bake-skylines.mjs [id ...]
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { decode } from '../src/mvt.js';
import { FEATURED } from '../src/featured.js';
import { makeFrame } from '../src/geo.js';
import { LANDMARKS, LOW, TALL } from '../src/landmarks.js';

const DIR = new URL('../data/skylines/', import.meta.url), Z = 14, only = process.argv.slice(2);
const get = (u, n = 3) => new Promise((ok) => execFile('curl', ['-s', '-f', '-m', '40', '--compressed', '-A', 'kickline-tools', u], { maxBuffer: 1e8, encoding: 'buffer' }, (e, b) => (e ? (n > 1 ? setTimeout(() => ok(get(u, n - 1)), 800) : ok(null)) : ok(b))));
const lonOf = (x) => (x / 2 ** Z) * 360 - 180, latOf = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** Z))) * 180) / Math.PI;
const tileOf = (lat, lon) => { const s = Math.sin((lat * Math.PI) / 180); return [((lon + 180) / 360) * 2 ** Z, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** Z]; };
/** The smallest block round a footprint: [x, z, half as wide, half as deep, turn] */
export function blockOf(p) {
  let best = null; for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 2) continue; const c = (b.x - a.x) / l, s = (b.z - a.z) / l, U = p.map((q) => q.x * c + q.z * s), V = p.map((q) => -q.x * s + q.z * c), u0 = Math.min(...U), u1 = Math.max(...U), v0 = Math.min(...V), v1 = Math.max(...V), A = (u1 - u0) * (v1 - v0);
    if (!best || A < best.A) best = { A, u: (u0 + u1) / 2, v: (v0 + v1) / 2, w: (u1 - u0) / 2, d: (v1 - v0) / 2, c, s };
  }
  return best && [best.u * best.c - best.v * best.s, best.u * best.s + best.v * best.c, best.w, best.d, Math.atan2(-best.s, best.c)];
}
mkdirSync(DIR, { recursive: true }); const url = JSON.parse((await get('https://tiles.openfreemap.org/planet')).toString()).tiles[0], seen = new Map();
for (const f of FEATURED) {
  if (only.length ? !only.includes(f.id) : existsSync(new URL(f.id + '.json', DIR))) continue;
  const F = makeFrame(f.lat, f.lon), [X, Y] = tileOf(f.lat, f.lon), size = (40075016 * Math.cos((f.lat * Math.PI) / 180)) / 2 ** Z, n = Math.ceil(TALL.reach / size), jobs = [], found = [], marks = LANDMARKS.map((q) => F.toLocal(q.lat, q.lon)), tops = LANDMARKS.some((q, i) => q.h >= 260 && Math.hypot(marks[i].x, marks[i].z) < 9000); let lost = 0;      // (tops: a city that has any as high as that. Of a warehouse in Des Moines the map says 1,434 m)
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const x = Math.floor(X) + i, y = Math.floor(Y) + j; if (Math.hypot(x + 0.5 - X, y + 0.5 - Y) * size < TALL.reach + size * 0.71) jobs.push([x, y]); }
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let q; (q = jobs.pop());) {
      const [x, y] = q, k = x + '/' + y; if (!seen.has(k)) { let b = await get(url.replace('{z}', Z).replace('{x}', x).replace('{y}', y)); if (b && b[0] === 31) b = gunzipSync(b); const L = b && b.length ? decode(b, ['building']).building : null; if (!b) lost++; seen.set(k, L ? (L.features || L).filter((e) => (+e.props.render_height || 0) >= TALL.least).map((e) => ({ h: +e.props.render_height, r: e.rings[0].map(([u, v]) => [latOf(y + v / (L.extent || 4096)), lonOf(x + u / (L.extent || 4096))]) })) : []); }
      for (const { h, r } of seen.get(k)) { const p = r.map(([la, lo]) => F.toLocal(la, lo)), B = blockOf(p); if (!B) continue; const d = Math.hypot(B[0], B[1]); if (d < TALL.near || d > TALL.reach || h / d < TALL.rise || (h > 260 && !tops) || B[2] < 4 || B[3] < 4 || Math.max(B[2], B[3]) > 110) continue; if (marks.some((m) => Math.hypot(m.x - B[0], m.z - B[1]) < 75)) continue; found.push([...B, h]); }
    }
  }));
  // one block for one tower: of the parts that stand in each other, the tallest, and a lower one only if it is much wider
  found.sort((a, b) => b[5] - a[5]); const kept = []; for (const b of found) { const c = kept.find((k) => Math.hypot(k[0] - b[0], k[1] - b[1]) < Math.max(k[2], k[3], b[2], b[3])); if (c && (b[2] * b[3] < c[2] * c[3] * 1.5 || kept.filter((k) => Math.hypot(k[0] - b[0], k[1] - b[1]) < 40).length > 1)) continue; kept.push(b); }
  kept.sort((a, b) => b[5] / Math.hypot(b[0], b[1]) - a[5] / Math.hypot(a[0], a[1]));
  const far = (b) => Math.hypot(b[0], b[1]) >= TALL.wide, list = [...kept.filter((b) => !far(b)).slice(0, TALL.close), ...kept.filter(far).slice(0, TALL.most)].map(([x, z, w, d, t, h]) => [Math.round(x), Math.round(z), Math.round(w), Math.round(d), Math.round(((t * 180) / Math.PI + 360) % 90 === 0 ? 0 : (t * 180) / Math.PI), Math.round(h)]);
  console.log(f.id, f.city, found.length, '->', list.length, lost ? `(${lost} tiles lost)` : ''); if (!lost && !list.length !== LOW.has(f.id)) console.log('  ' + f.id + ': set right LOW in src/landmarks.js'); if (!lost && list.length) writeFileSync(new URL(f.id + '.json', DIR), JSON.stringify(list) + '\n');
}
