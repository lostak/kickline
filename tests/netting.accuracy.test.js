// The netting round a scaffold (src/netting.js): it hangs where the scaffold is, closed from pole to pole, clear of the
// sidewalk, and hides as much as real netting does: you see through it straight on and hardly along it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { NETTING, covers, sheets, newNets, netMesh } from '../src/netting.js';
import { WORKS } from '../src/works.js';
import { createCity } from '../src/citystreets.js';

const all = createCity().blocks.near.filter((b) => b.works), nets = all.filter((b) => b.works.net), hung = (b) => sheets(newNets(), b.works, b.works.lo + b.h);
const local = (w, x, z) => { const ex = x - w.a[0], ez = z - w.a[1]; return { s: ex * w.tx + ez * w.tz, d: ex * w.nx + ez * w.nz }; };

test('it hangs on the outside of the scaffold, from over your head to above the wall, only where there is netting', () => {
  assert.ok(nets.length >= 2 && nets.length < all.length, `${nets.length} of ${all.length}`);
  for (const b of all) {
    const w = b.works, G = hung(b); if (!w.net) { assert.equal(G.idx.length, 0); continue; }
    let lo = Infinity, hi = -Infinity, s0 = Infinity, s1 = -Infinity; for (let i = 0; i < G.pos.length; i += 3) {
      const p = local(w, G.pos[i], G.pos[i + 2]), y = G.pos[i + 1], n = [G.nor[i], G.nor[i + 1], G.nor[i + 2]]; assert.ok([...p.s ? [p.s] : [0], p.d, y, ...n].every(Number.isFinite)); assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6);
      assert.ok(p.d > WORKS.off - 0.01 && p.d < WORKS.off + WORKS.deep + 0.2 && p.s > -0.15 && p.s < w.l + 0.15, `${p.s} ${p.d}`); lo = Math.min(lo, y); hi = Math.max(hi, y); s0 = Math.min(s0, p.s); s1 = Math.max(s1, p.s);
    }
    assert.ok(lo > w.y + 2.1, `${lo - w.y} m over the walk`); assert.ok(hi > Math.min(b.h, WORKS.net) + w.lo && hi < w.lo + b.h + 1.2); assert.ok(s0 < 0.15 && s1 > w.l - 0.15);
  }
});

test('the front is closed: next sheets are laced to the same pole, and no more than 5 cm apart', () => {
  for (const b of nets) {
    const G = hung(b), w = b.works; let area = 0; for (let i = 0; i < G.idx.length; i += 3) { const v = [0, 1, 2].map((k) => { const j = G.idx[i + k] * 3; return new THREE.Vector3(G.pos[j], G.pos[j + 1], G.pos[j + 2]); }), n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])), out = new THREE.Vector3(...G.nor.slice(G.idx[i] * 3, G.idx[i] * 3 + 3)); assert.ok(n.dot(out) > 0, 'faces out'); if (Math.abs(out.x * w.nx + out.z * w.nz) > 0.9) area += Math.abs(n.dot(out)) / 2; }
    const ys = G.pos.filter((_, i) => i % 3 === 1), h = Math.max(...ys) - Math.min(...ys), share = area / (w.l * h); assert.ok(share > 0.93 && share <= 1, `${share}`);
  }
  // its edges stay on the poles in the wind: only what hangs loose moves
  for (const b of nets) { const G = hung(b); for (let i = 0; i < G.net.length; i += 4) { const edge = G.net[i] < 1e-6 || G.net[i] > G.size[i / 2] - 1e-6; assert.ok(edge ? G.net[i + 2] < 1e-6 : G.net[i + 2] > 0.3); } }
});

test('you see through it: 60 % thread straight on, more along it, never quite shut; the holes drawn near you let as much through', () => {
  assert.ok(Math.abs(covers(1) - NETTING.cover) < 1e-9); let was = 0; for (const c of [1, 0.8, 0.6, 0.4, 0.2, 0]) { const v = covers(c); assert.ok(v >= was && v <= NETTING.most); was = v; } assert.ok(covers(0.3) > 0.93);
  const m = netMesh(nets.map((b) => ({ w: b.works, top: b.works.lo + b.h })), { value: 0 }), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }; m.material.onBeforeCompile(sh);
  const open = +sh.fragmentShader.match(/kOpen = ([\d.]+)/)[1]; assert.ok(Math.abs(open * open - (1 - NETTING.cover)) < 1e-3, 'holes, both ways'); assert.ok(sh.vertexShader.includes('uNetT') && sh.fragmentShader.includes('kCrease'), 'every part found its place in the shader');
  assert.ok(m.material.transparent && !m.material.depthWrite && m.material.forceSinglePass); assert.ok(m.geometry.index.count / 3 < 9000, `${m.geometry.index.count / 3} triangles`); assert.equal(netMesh([], { value: 0 }), null);
});
