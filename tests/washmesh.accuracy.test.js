// The drawn river is the river you ride (src/washmesh.js): every point of the concrete on the height the wheels feel, the
// land cut off along the top of the bank with nothing left open between the two, and in few enough triangles for a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, washWide } from '../src/world.js';
import { rivers } from '../src/drytown.js';
import { cut, mixer, layWashes, washEdge, ribs, LIP } from '../src/washmesh.js';

const fresh = () => ({ pos: [], nor: [], uv: [], wood: [], idx: [] }), W = new World([{ features: [], rails: [] }], { extra: rivers(), size: 300, round: true }), river = fresh(), count = layWashes(river, rivers(), { uv: (x, z) => [x, z] });
/** The heights of whatever triangles of raw lie over (x, z) */
function over(raw, tris, x, z) { const out = []; for (const i of tris) { const [a, b, c] = [0, 1, 2].map((j) => raw.idx[i + j] * 3), P = raw.pos, d = (P[b + 2] - P[c + 2]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 2] - P[c + 2]); if (Math.abs(d) < 1e-9) continue; const u = ((P[b + 2] - P[c + 2]) * (x - P[c]) + (P[c] - P[b]) * (z - P[c + 2])) / d, v = ((P[c + 2] - P[a + 2]) * (x - P[c]) + (P[a] - P[c]) * (z - P[c + 2])) / d; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) out.push(u * P[a + 1] + v * P[b + 1] + (1 - u - v) * P[c + 1]); } return out; }
const grid = new Map(); for (let i = 0; i < river.idx.length; i += 3) { const P = [0, 1, 2].map((j) => river.idx[i + j] * 3), xs = P.map((p) => river.pos[p]), zs = P.map((p) => river.pos[p + 2]); for (let a = Math.floor(Math.min(...xs) / 4); a <= Math.floor(Math.max(...xs) / 4); a++) for (let b = Math.floor(Math.min(...zs) / 4); b <= Math.floor(Math.max(...zs) / 4); b++) { const k = a + ',' + b; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } }

test('what you see is what you ride: everywhere in the river there is concrete, within a few cm of where the wheels are', () => {
  let n = 0, r = 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  while (n < 9000) { const mouth = n % 3 === 0, z = mouth ? -54 + 26 * rnd() : -274 + 548 * rnd(), x = mouth ? 34 + 34 * rnd() : 36 + 90 * rnd(), edge = Math.min(...rivers().map((f) => washEdge(f, x, z))); if (edge > -0.05) continue; n++; const y = over(river, grid.get(Math.floor(x / 4) + ',' + Math.floor(z / 4)) || [], x, z), h = W.height(x, z); assert.ok(y.length, `a hole at ${x.toFixed(2)}, ${z.toFixed(2)}`); const off = Math.max(...y.map((v) => Math.abs(v - h))); assert.ok(off < (rivers().every((f) => washEdge(f, x, z) < 1) ? 0.13 : 0.06), `${off.toFixed(3)} m off at ${x.toFixed(2)}, ${z.toFixed(2)}: ${y.map((v) => v.toFixed(2))} for ${h.toFixed(2)}`); }
});
test('its normals are the ones the ground has', () => {
  let bad = 0, n = 0; for (let i = 0; i < river.pos.length / 3; i += 7) { const [x, y, z] = river.pos.slice(i * 3, i * 3 + 3); if (rivers().some((f) => Math.abs(washEdge(f, x, z)) < 0.5) || Math.abs(W.height(x, z) - y) > 0.02) continue; const e = 0.05, a = [W.height(x - e, z) - W.height(x + e, z), 2 * e, W.height(x, z - e) - W.height(x, z + e)], l = Math.hypot(...a), N = river.nor.slice(i * 3, i * 3 + 3); n++; if (N[0] * a[0] / l + N[1] * a[1] / l + N[2] * a[2] / l < 0.985) bad++; }
  assert.ok(n > 500 && bad / n < 0.03, `${bad} of ${n}`);
});
test('it faces up, all of it, and is a few thousand triangles, not a third of a million', () => {
  assert.ok(count < 16000, count); for (let i = 0; i < river.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((j) => river.pos.slice(river.idx[i + j] * 3, river.idx[i + j] * 3 + 3)), up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); assert.ok(up > -2e-3, `triangle ${i / 3} looks down: ${up}`); }
});
test('the cap goes along the top, over the edge of the land', () => {
  for (const f of rivers()) for (const r of ribs(f)) { const w = washWide(f, r.D), x = r.x + r.ux * (w + LIP.wide / 2) * r.k, z = r.z + r.uz * (w + LIP.wide / 2) * r.k; assert.ok(Math.abs(washEdge(f, x, z) - LIP.wide / 2) < 0.06, `${washEdge(f, x, z)} at ${r.z}`); }
});
test('land is cut along a line: nothing left inside, nothing lost outside', () => {
  const raw = { pos: [], idx: [] }; for (let a = 0; a <= 8; a++) for (let b = 0; b <= 8; b++) raw.pos.push(a, 0, b); for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { const p = a * 9 + b; raw.idx.push(p, p + 1, p + 9, p + 1, p + 10, p + 9); }
  const side = (p) => raw.pos[p * 3] + 0.5 * raw.pos[p * 3 + 2] - 4.3; cut(raw.idx, 0, side, mixer(raw, { pos: 3 })); let area = 0; for (let i = 0; i < raw.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((j) => raw.idx[i + j]); for (const p of [a, b, c]) assert.ok(side(p) > -1e-9); area += 0.5 * ((raw.pos[b * 3 + 2] - raw.pos[a * 3 + 2]) * (raw.pos[c * 3] - raw.pos[a * 3]) - (raw.pos[b * 3] - raw.pos[a * 3]) * (raw.pos[c * 3 + 2] - raw.pos[a * 3 + 2])); }
  assert.ok(Math.abs(area - (64 - (4.3 * 8 - 16))) < 1e-9, area);
});
