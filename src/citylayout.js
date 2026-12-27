// Kickline City's buildings as data: footprints, heights and what each one is, kept clear of every
// spot and of the avenues. Pure (tested in tests/citylight.accuracy.test.js) so the renderer draws
// them with the same facades as real places, and the light bake (ao.js) can shade the streets and
// parks with the buildings' own shadows.
import { rimSquare } from './poolrim.js';
import { rng } from './daily.js';
import { glassTower, pick } from './facade.js';
import { peakOn } from './skyline.js';
import { shapeOf, shapeRing, slopeOn } from './towershape.js';
import { SIDEWALK_W } from './streets.js';
import { outskirts, outerBlocks } from './outskirts.js';

const AVENUE = 78, STREET = 14;

// near blocks inside the world + a skyline outside it: a ring of towers, or whole blocks where the streets go on (outskirts.js). Same layout as before (seed 2026), now
// with a kind, a roof line and rooftop clutter per building.
// (roads: the city's streets, citystreets.js; no building stands on one or its sidewalks)
export function cityBlocks(world, roads = []) {
  const r = rng(2026), w = world, near = [], ring = [];
  const clear = (x, z, pad) => w.spots.every((sp) => { const b = sp.bounds; return x < b[0] - pad || x > b[1] + pad || z < b[2] - pad || z > b[3] + pad; });
  const onRoad = (b) => roads.some((r) => r.pts.some((q, i) => { const p = r.pts[i - 1], k = r.hw + SIDEWALK_W + 1; return p && Math.min(p.x, q.x) - k < b.x + b.sx / 2 && Math.max(p.x, q.x) + k > b.x - b.sx / 2 && Math.min(p.z, q.z) - k < b.z + b.sz / 2 && Math.max(p.z, q.z) + k > b.z - b.sz / 2; }));
  let id = 1;
  for (let x = -w.size + 10; x < w.size; x += 26) for (let z = -w.size + 10; z < w.size; z += 26) {
    if (Math.abs(x) % AVENUE < STREET || Math.abs(z) % AVENUE < STREET) continue;      // leave streets
    if (!clear(x, z, 40) || r() < 0.45) continue;
    const cx = x + (r() - 0.5) * 4, cz = z + (r() - 0.5) * 4, sx = 10 + r() * 8, sz = 10 + r() * 8, h = 6 + Math.pow(r(), 3) * 45;
    const b = block(id++, cx, cz, sx, sz, h);
    if (!onRoad(b)) near.push(b);
  }
  if (roads.length) near.push(...frontage(w, roads, near, onRoad));
  if (roads.length) { const out = outskirts(roads, w.size); for (const { x, z, sx, sz, h } of outerBlocks(out.cells)) ring.push(shaped({ ...block(id++, x, z, sx, sz, h), far: true })); return { near, ring, out }; }
  for (let i = 0; i < 70; i++) {                                                     // skyline ring
    const a = (i / 70) * Math.PI * 2, far = w.size + 30 + r() * 120, sx = 20 + r() * 25, sz = 20 + r() * 25, h = 30 + Math.pow(r(), 1.5) * 140;
    // the city is a square: on the diagonals a circle comes inside it (a tower once stood on Titan Mega's start)
    const d = Math.max(far, (w.size + 8 + Math.max(sx, sz) / 2) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))));
    const b = block(id++, Math.cos(a) * d, Math.sin(a) * d, sx, sz, h);
    b.far = true; ring.push(shaped(b));
  }
  return { near, ring };
}

// shops and walk-ups along both sides of the streets, wall to the back of the sidewalk, with gaps between
// some; low next to a spot so it keeps its sky and sun
function frontage(w, roads, near, onRoad) {
  const r = rng(77), out = [];
  const hit = (b, o, pad) => Math.abs(b.x - o.x) < (b.sx + o.sx) / 2 + pad && Math.abs(b.z - o.z) < (b.sz + o.sz) / 2 + pad;
  const toSpot = (b) => Math.min(...w.spots.map(({ bounds: q }) => Math.hypot(Math.max(q[0] - b.x - b.sx / 2, 0, b.x - b.sx / 2 - q[1]), Math.max(q[2] - b.z - b.sz / 2, 0, b.z - b.sz / 2 - q[3]))));
  for (const rd of roads) {
    const p = rd.pts[0], q = rd.pts[rd.pts.length - 1], alongX = Math.abs(q.x - p.x) > Math.abs(q.z - p.z);
    const lo = alongX ? Math.min(p.x, q.x) : Math.min(p.z, q.z), hi = alongX ? Math.max(p.x, q.x) : Math.max(p.z, q.z), at = alongX ? p.z : p.x;
    for (const side of [-1, 1]) for (let s = Math.max(lo, -w.size + 6); s < Math.min(hi, w.size - 6);) {
      const wide = 11 + r() * 9, deep = 10 + r() * 6, tall = r(), gap = r() < 0.35 ? 3 + r() * 9 : 0.4, off = at + side * (rd.hw + SIDEWALK_W + 1.3 + deep / 2), mid = s + wide / 2;
      s += wide + gap;
      const b = alongX ? block(1000 + near.length + out.length, mid, off, wide, deep, 6) : block(1000 + near.length + out.length, off, mid, deep, wide, 6);
      if (Math.abs(b.x) + b.sx / 2 > w.size - 4 || Math.abs(b.z) + b.sz / 2 > w.size - 4) continue;
      const d = toSpot(b); if (d < 9 || onRoad(b) || near.some((o) => hit(b, o, 3)) || out.some((o) => hit(b, o, 0.3))) continue;
      out.push(block(b.id, b.x, b.z, b.sx, b.sz, d < 30 ? 6 + tall * 5 : 7 + tall * tall * 22));
    }
  }
  return out;
}

// a tall one of glass isn't always a box (towershape.js); its box stays what everything else goes by
function shaped(b) { const how = glassTower(b.id, 'tower', b.kind, 'city') ? shapeOf(b) : null; if (how) { b.pts = shapeRing(b.pts, how, b.id % 2 === 1); b.shaped = how.kind; } return b; }
function block(id, x, z, sx, sz, h) {
  const hx = sx / 2, hz = sz / 2;
  // counter-clockwise seen from above (+y), the way the wall builder wants it
  const pts = [{ x: x - hx, z: z - hz }, { x: x - hx, z: z + hz }, { x: x + hx, z: z + hz }, { x: x + hx, z: z - hz }];
  const kind = h >= 45 ? 'office' : h < 12 ? 'shop' : (id % 3 === 0 ? 'office' : 'apartments');
  return { id, x, z, sx, sz, h, pts, kind, roof: 'flat' };
}

// The buildings whose roofs are skated (Rooftop Run): walls round each of its roofs, just outside it and just under its
// edge. No roof, parapet or anything else on top: what you ride there is the park's own.
export function ridden(world) {
  const out = [];
  for (const sp of world.spots || []) if (sp.kind === 'Rooftops') for (const f of sp.features) {
    if (f.type !== 'box' || f.h < 6 || f.x1 - f.x0 < 8 || f.z1 - f.z0 < 8) continue;
    out.push({ ...block(RIDDEN_ID + out.length, (f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, f.x1 - f.x0 + 0.12, f.z1 - f.z0 + 0.12, f.h - 0.03), kind: 'apartments', ridden: true, of: f });
  }
  return out;
}
const RIDDEN_ID = 7001;

// Things on a flat roof: AC units on everything, a setback crown on tall towers (water tanks: tanks.js).
// Deterministic per building. Returned in world space: { ac: [[x,y,z,sx,sy,sz]], crowns: [[x,y,z,sx,h,sz,building]], masts: [[x,y,z,h]],
// peaks: pyramids on stone towers (skyline.js), slopes: the slanting tops of some of glass (towershape.js), tips: [{ b, y }] the highest point of every building with a crown }
export function rooftops(blocks) {
  const ac = [], crowns = [], masts = [], peaks = [], slopes = [], tips = [];
  for (const b of blocks) {
    const r = rng(b.id * 97 + 13);
    const top = b.h;
    if (b.h >= 70) {
      const k = 0.55 + r() * 0.2, ch = 6 + r() * 10, shape = b.id % 4;            // one block, two or three set back like steps, or a mast on top
      let y = top, w = shape === 1 ? 0.84 : shape === 2 ? 0.88 : k;
      for (let i = 0; i < (shape === 1 ? 2 : shape === 2 ? 3 : 1); i++) { const hh = shape ? ch * (1.5 - i * 0.3) : ch; crowns.push([b.x, y + hh / 2, b.z, b.sx * w, hh, b.sz * w, b]); y += hh; w *= 0.72; }
      const last = crowns[crowns.length - 1]; last.last = true;
      const peak = shape && pick(b.id, 1) < 0.7 && !glassTower(b.id, 'tower', b.kind, 'city') ? peakOn(last, [136, 137, 138].map((n) => pick(b.id, n))) : null; if (peak) { peaks.push(peak); y += peak.h - 0.6; }
      const slope = !shape && b.far && glassTower(b.id, 'tower', b.kind, 'city') ? slopeOn(last, b) : null; if (slope) { slopes.push(slope); y = slope.y + slope.h; }
      if (shape > 1) { masts.push([b.x, y, b.z, 10 + r() * 16]); y += masts[masts.length - 1][3]; }
      tips.push({ b, y });
    }
    const n = b.far ? 0 : 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const sx = 1.4 + r() * 1.6, sz = 1.2 + r() * 1.2, sy = 0.9 + r() * 0.8;
      const px = b.x + (r() - 0.5) * Math.max(0, b.sx - sx - 1.6), pz = b.z + (r() - 0.5) * Math.max(0, b.sz - sz - 1.6);
      ac.push([px, top + sy / 2, pz, sx, sy, sz]);
    }
  }
  return { ac, crowns, masts, peaks, slopes, tips };
}

// height of the ground or the building over (x, z): what the light bake marches over. Buckets keep it
// cheap enough for a million samples.
export function withBuildings(height, blocks, cell = 26) {
  const B = new Map();
  const key = (i, j) => i * 65536 + j;
  for (const b of blocks) {
    const i0 = Math.floor((b.x - b.sx / 2) / cell), i1 = Math.floor((b.x + b.sx / 2) / cell);
    const j0 = Math.floor((b.z - b.sz / 2) / cell), j1 = Math.floor((b.z + b.sz / 2) / cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); if (!B.has(k)) B.set(k, []); B.get(k).push(b); }
  }
  return (x, z) => {
    let y = height(x, z);
    const list = B.get(key(Math.floor(x / cell), Math.floor(z / cell)));
    if (list) for (const b of list) if (Math.abs(x - b.x) <= b.sx / 2 && Math.abs(z - b.z) <= b.sz / 2 && b.h > y) y = b.h;
    return y;
  };
}

// Triangles for an n x n square of ground points (n - 1 a multiple of K, K even). Where a K x K patch is one plane it
// gets a fan round its middle instead of 2 K K triangles. Towards another flat patch a side is one triangle; towards
// anything else every edge point stays, so it can't crack against its neighbours.
// `rim`: the pool's edge that runs through it (poolrim.js).
export function flatPatches(d, base, n, K = 10, rim = null) {
  const { pos, wood, nor, idx } = d, at = (a, b) => base + a * n + b, M = (n - 1) / K, flat = new Uint8Array(M * M);
  for (let I = 0; I < M; I++) for (let J = 0; J < M; J++) {
    const A = I * K, B = J * K, o = at(A, B), y0 = pos[o * 3 + 1], ya = (pos[at(A + K, B) * 3 + 1] - y0) / K, yb = (pos[at(A, B + K) * 3 + 1] - y0) / K;
    let ok = 1;
    for (let a = 0; a <= K && ok; a++) for (let b = 0; b <= K; b++) {
      const p = at(A + a, B + b);
      if ((rim && !rim.side[p - base]) || Math.abs(pos[p * 3 + 1] - y0 - ya * a - yb * b) > 5e-4 || wood[p] !== wood[o] || Math.abs(nor[p * 3] - nor[o * 3]) + Math.abs(nor[p * 3 + 2] - nor[o * 3 + 2]) > 1e-3) { ok = 0; break; }
    }
    flat[I * M + J] = ok;
  }
  for (let I = 0; I < M; I++) for (let J = 0; J < M; J++) {
    const A = I * K, B = J * K;
    if (flat[I * M + J]) {
      const c = at(A + K / 2, B + K / 2), step = (i, j) => (i >= 0 && j >= 0 && i < M && j < M && flat[i * M + j] ? K : 1);
      for (let k = 0, q = step(I - 1, J); k < K; k += q) idx.push(c, at(A, B + k), at(A, B + k + q));
      for (let k = 0, q = step(I, J + 1); k < K; k += q) idx.push(c, at(A + k, B + K), at(A + k + q, B + K));
      for (let k = 0, q = step(I + 1, J); k < K; k += q) idx.push(c, at(A + K, B + k + q), at(A + K, B + k));
      for (let k = 0, q = step(I, J - 1); k < K; k += q) idx.push(c, at(A + k + q, B), at(A + k, B));
    } else for (let a = A; a < A + K; a++) for (let b = B; b < B + K; b++) { const p = at(a, b); if (rim) rimSquare(rim, base, a, b, idx); else idx.push(p, p + 1, p + n, p + 1, p + n + 1, p + n); }
  }
}

// ...and without the points no triangle uses any more: most of them, and each one costs memory on the graphics chip
export function dropUnused(d) {
  const to = new Int32Array(d.pos.length / 3).fill(-1), from = new Int32Array(to.length), idx = new Uint32Array(d.idx.length); let n = 0;
  for (let k = 0; k < idx.length; k++) { const p = d.idx[k]; if (to[p] < 0) { from[n] = p; to[p] = n++; } idx[k] = to[p]; }
  const some = (A, w) => { const o = new Float32Array(n * w); for (let i = 0, j = 0; i < n; i++) for (let c = 0, p = from[i] * w; c < w; c++) o[j++] = A[p + c]; return o; };
  return { pos: some(d.pos, 3), nor: some(d.nor, 3), uv: some(d.uv, 2), wood: some(d.wood, 1), idx };
}
