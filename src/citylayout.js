// Kickline City's buildings as data: footprints, heights and what each one is, kept clear of every
// spot and of the avenues. Pure (tested in tests/citylight.accuracy.test.js) so the renderer draws
// them with the same facades as real places, and the light bake (ao.js) can shade the streets and
// parks with the buildings' own shadows.
import { rng } from './daily.js';

const AVENUE = 78, STREET = 14;

// near blocks inside the world + a skyline ring outside it. Same layout as before (seed 2026), now
// with a kind, a roof line and rooftop clutter per building.
export function cityBlocks(world) {
  const r = rng(2026), w = world, near = [], ring = [];
  const clear = (x, z, pad) => w.spots.every((sp) => { const b = sp.bounds; return x < b[0] - pad || x > b[1] + pad || z < b[2] - pad || z > b[3] + pad; });
  let id = 1;
  for (let x = -w.size + 10; x < w.size; x += 26) for (let z = -w.size + 10; z < w.size; z += 26) {
    if (Math.abs(x) % AVENUE < STREET || Math.abs(z) % AVENUE < STREET) continue;      // leave streets
    if (!clear(x, z, 40) || r() < 0.45) continue;
    const cx = x + (r() - 0.5) * 4, cz = z + (r() - 0.5) * 4, sx = 10 + r() * 8, sz = 10 + r() * 8, h = 6 + Math.pow(r(), 3) * 45;
    near.push(block(id++, cx, cz, sx, sz, h));
  }
  for (let i = 0; i < 70; i++) {                                                     // skyline ring
    const a = (i / 70) * Math.PI * 2, d = w.size + 30 + r() * 120;
    const b = block(id++, Math.cos(a) * d, Math.sin(a) * d, 20 + r() * 25, 20 + r() * 25, 30 + Math.pow(r(), 1.5) * 140);
    b.far = true; ring.push(b);
  }
  return { near, ring };
}

function block(id, x, z, sx, sz, h) {
  const hx = sx / 2, hz = sz / 2;
  // counter-clockwise seen from above (+y), the way the wall builder wants it
  const pts = [{ x: x - hx, z: z - hz }, { x: x - hx, z: z + hz }, { x: x + hx, z: z + hz }, { x: x + hx, z: z - hz }];
  const kind = h >= 45 ? 'office' : h < 12 ? 'shop' : (id % 3 === 0 ? 'office' : 'apartments');
  return { id, x, z, sx, sz, h, pts, kind, roof: 'flat' };
}

// Things on a flat roof: AC units on everything, a water tank on mid-rise blocks, a setback crown on
// tall towers. Deterministic per building. Returned in world space: { ac: [[x,y,z,sx,sy,sz]], tanks:
// [[x,y,z,r,h]], crowns: [[x,y,z,sx,h,sz]] }
export function rooftops(blocks) {
  const ac = [], tanks = [], crowns = [];
  for (const b of blocks) {
    const r = rng(b.id * 97 + 13);
    const top = b.h;
    if (b.h >= 70) {
      const k = 0.55 + r() * 0.2, ch = 6 + r() * 10;
      crowns.push([b.x, top + ch / 2, b.z, b.sx * k, ch, b.sz * k]);
    }
    const n = b.far ? 0 : 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const sx = 1.4 + r() * 1.6, sz = 1.2 + r() * 1.2, sy = 0.9 + r() * 0.8;
      const px = b.x + (r() - 0.5) * Math.max(0, b.sx - sx - 1.6), pz = b.z + (r() - 0.5) * Math.max(0, b.sz - sz - 1.6);
      ac.push([px, top + sy / 2, pz, sx, sy, sz]);
    }
    if (!b.far && b.h >= 14 && b.h < 45 && r() < 0.55) {
      const rad = 1.4 + r() * 0.6, th = 3 + r() * 1.5;
      tanks.push([b.x + (r() - 0.5) * (b.sx - 4), top + 2.2, b.z + (r() - 0.5) * (b.sz - 4), rad, th]);
    }
  }
  return { ac, tanks, crowns };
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
