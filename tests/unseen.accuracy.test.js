// What stands behind houses isn't drawn (src/unseen.js), and nothing that could be seen is ever left out: checked with real rays
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { Unseen, UNSEEN, layerFrom, layerTo } from '../src/unseen.js';
import { Cells, cut } from '../src/cells.js';
import { rng } from '../src/daily.js';

const block = (x, z, w, d, top, turn = 0) => ({ top, pts: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => { const a = (i * w) / 2, b = (k * d) / 2; return { x: x + a * Math.cos(turn) - b * Math.sin(turn), z: z + a * Math.sin(turn) + b * Math.cos(turn) }; }) });
// does the line from the eye to a point go through a block (solid from the ground up)?
function blocked(eye, p, blocks) {
  for (const b of blocks) for (let i = 0; i < b.pts.length; i++) {
    const a = b.pts[i], c = b.pts[(i + 1) % b.pts.length], dx = p.x - eye.x, dz = p.z - eye.z, ex = c.x - a.x, ez = c.z - a.z, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((a.x - eye.x) * ez - (a.z - eye.z) * ex) / den, u = ((a.x - eye.x) * dz - (a.z - eye.z) * dx) / den; if (t > 0 && t < 1 && u >= -1e-3 && u <= 1 + 1e-3 && eye.y + (p.y - eye.y) * t < b.top) return true;
  }
  return false;
}
// a town of streets: rows of houses wall to wall, some turned, some missing
function town(seed) {
  const r = rng(seed), out = []; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { if (r() < 0.12 || (Math.abs(i) < 1 && Math.abs(j) < 1)) continue; const w = 14 + r() * 14; out.push(block(i * 32, j * 36, r() < 0.4 ? 32 : w, 12 + r() * 12, 4 + r() * (r() < 0.1 ? 70 : 14), r() < 0.2 ? r() * 0.6 : 0)); }
  return out;
}

test('the distances: a wall counts only for what is farther than it', () => {
  for (const d of [1, 6, 7.9, 8, 30, 111.1, 250]) { const a = layerFrom(d), b = layerTo(d); assert.ok(b <= a && a - b <= 1, `${d}: ${a} ${b}`); }
  const r = rng(3); for (let i = 0; i < 2000; i++) { const w = 1 + r() * 350, q = 1 + r() * 400; if (layerFrom(w) <= layerTo(q)) assert.ok(w <= q * (1 + 1e-6), `a wall ${w} away hides something ${q} away`); }
});

test('whatever is left out could not be seen from anywhere in the picture, and most of a town is left out', () => {
  let hid = 0, all = 0, rays = 0, slips = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const blocks = town(seed), U = new Unseen(), r = rng(seed + 50); U.town(blocks);
    for (let e = 0; e < 12; e++) {
      let eye; do eye = { x: (r() - 0.5) * 300, y: 1 + r() * (e % 4 ? 3 : 25), z: (r() - 0.5) * 300 }; while (blocks.some((b) => Math.hypot(b.pts[0].x + b.pts[2].x - 2 * eye.x, b.pts[0].z + b.pts[2].z - 2 * eye.z) < 44)); U.look(eye.x, eye.y, eye.z);
      for (let k = 0; k < 120; k++) {
        const x = (r() - 0.5) * 700, z = (r() - 0.5) * 700, w = 2 + r() * 40, d = 2 + r() * 40, y = 1 + r() * r() * 40; all++; if (!U.hides(x, y, z, x + w, z + d)) continue; hid++;
        for (let q = 0; q < 24; q++) { const p = { x: x + r() * w, y: q < 12 ? y : r() * y, z: z + r() * d }; rays++; if (!blocked(eye, p, blocks)) slips++; }
      }
    }
  }
  assert.ok(hid / all > 0.35, `${hid} of ${all} left out`); assert.ok(slips <= rays * 0.0005, `${slips} of ${rays} points could be seen`);
});

test('a tower over the roofs, a gap between two houses, the house itself: all drawn', () => {
  const U = new Unseen(), row = [block(-10, 30, 20, 10, 10), block(10, 30, 20, 10, 10)]; U.town(row); U.look(0, 2, 0);
  assert.equal(U.hides(-5, 9, 80, 5, 90), true); assert.equal(U.hides(-5, 40, 80, 5, 90), false, 'a tower'); assert.equal(U.hides(-20, 10, 25, 0, 35), false, 'the house'); assert.equal(U.hides(60, 9, 80, 90, 90), false, 'round the corner of the row');
  U.town([block(-11, 30, 20, 10, 10), block(11, 30, 20, 10, 10)]); U.look(0, 2, 0); assert.equal(U.hides(-5, 9, 80, 5, 90), false, 'through the gap'); assert.equal(U.hides(-20, 9, 80, -8, 90), true);
  U.look(0, 60, 0); assert.equal(U.hides(-20, 9, 80, -8, 90), false, 'from high up'); U.town([]); U.look(0, 2, 0); assert.equal(U.hides(-5, 1, 80, 5, 90), false, 'no houses');
  U.town([block(0, 0, 30, 30, 10)]); U.look(0, 2, 0); assert.equal(U.hides(-5, 3, 80, 5, 90), false, 'a camera inside a house looks out of it');
  U.town([{ top: 10, pts: [{ x: -20, z: 25 }, { x: 0, z: 25 }, { x: 20, z: 25 }, { x: 20, z: 35 }, { x: -20, z: 35 }] }]); U.look(0, 2, 0); assert.equal(U.hides(-5, 9, 80, 5, 90), true, 'a wall in two parts has no gap');
});

test('the pieces of a town come and go with it, and keep their shadows', () => {
  const g = new THREE.BufferGeometry(), n = 16000, pos = new Float32Array(n * 9), r = rng(5); for (let t = 0; t < n; t++) { const x = (r() - 0.5) * 200, z = 100 + r() * 200; for (let k = 0; k < 3; k++) { pos[t * 9 + k * 3] = x + r(); pos[t * 9 + k * 3 + 1] = r() * 4; pos[t * 9 + k * 3 + 2] = z + r(); } } g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const L = new THREE.Group(), o = new THREE.Mesh(g, new THREE.MeshBasicMaterial()), C = new Cells(), cam = new THREE.PerspectiveCamera(72, 1, 0.1, 2000); o.castShadow = true; L.add(o); C.step(L); assert.ok(o.children.length > 1);
  const drawn = () => o.children.filter((p) => p.layers.isEnabled(0)).length; cam.position.set(0, 2, 0); C.cull(cam); assert.equal(drawn(), o.children.length);
  C.solid([block(0, 40, 400, 10, 12)]); C.cull(cam); assert.equal(drawn(), 0); assert.ok(o.children.every((p) => p.castShadow)); cam.position.y = 30; C.cull(cam); assert.equal(drawn(), o.children.length);
});
