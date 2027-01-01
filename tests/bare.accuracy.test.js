// Trees without leaves (src/bare.js): a skeleton that stays inside the crown, the same tree near and far, few triangles, and twigs that don't thin out as you ride away.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { skeleton, reachAt, paintTwigs, bareFar, bareNear, TWIG_PX, SHEETS } from '../src/bare.js';
import { leafLevels, cover } from '../src/leaves.js';
import { Scene3D, bareMaterial } from '../src/render.js';

test('the skeleton: every branch grows from another, thinner as it goes, and all of it inside the crown', () => {
  const W = skeleton(), on = (p, q) => { const d = q.b.map((c, i) => c - q.a[i]), l2 = d.reduce((s, c) => s + c * c, 0) || 1e-9, t = Math.max(0, Math.min(1, p.reduce((s, c, i) => s + (c - q.a[i]) * d[i], 0) / l2)); return Math.hypot(...p.map((c, i) => c - q.a[i] - d[i] * t)); };
  assert.ok(W.length > 500 && W.length < 1500); assert.deepEqual(W, skeleton(), 'the same one every time');
  for (const w of W) {
    assert.ok(w.r0 >= w.r1 && w.r1 > 0 && w.r0 <= 0.05); assert.ok(Math.hypot(w.b[0], w.b[2]) < 1.12 && w.b[1] < 1.06, `${w.b}`); if (w.a[1] <= -1.04) continue;
    assert.ok(Math.min(...W.filter((q) => q !== w && q.level <= w.level).map((q) => on(w.a, q))) < 0.02, 'it hangs on nothing');
  }
  const tips = W.filter((w) => w.level === 4).map((w) => w.b), side = [0, 0, 0, 0]; for (const t of tips) side[(t[0] > 0 ? 1 : 0) + (t[2] > 0 ? 2 : 0)]++; assert.ok(Math.min(...side) > tips.length * 0.12, `even all round: ${side}`); assert.ok(reachAt(-0.12) > 0.95 && reachAt(0.95) < 0.5);
});
test('the picture is the same tree: wood where the skeleton is, sky where it is not, and as full at every size', () => {
  const px = paintTwigs(), N = TWIG_PX, full = (x, y) => px[(Math.round((y * 0.49 + 0.5) * N) * N * 2 + N + Math.round((x * 0.49 + 0.5) * N)) * 4 + 3] > 127; let hit = 0, n = 0; for (const { a, b, level } of skeleton()) if (level < 3) { n++; if (full((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) hit++; } assert.ok(hit / n > 0.97, `${hit} of ${n}`);
  for (const half of [0, 1]) { const c = cover(px, N * 2, N, half); assert.ok(c > 0.15 && c < 0.45, `${c}`); leafLevels(px, N).slice(1, 6).forEach((l, i) => { const d = cover(l.data, l.width, l.height, half); assert.ok(Math.abs(d - c) < 0.07, `level ${i + 1}: ${d.toFixed(2)} of ${c.toFixed(2)}`); }); }
  for (let y = 0; y < N; y++) for (const x of [0, N * 2 - 1]) assert.equal(px[(y * N * 2 + x) * 4 + 3], 0, 'nothing at the edge that would repeat');
});
test('cheap: six triangles far off, fewer near you than a tree in leaf twice over, as large as the crown', () => {
  const far = bareFar(), near = bareNear(); assert.equal(far.attributes.position.count / 3, SHEETS * 2); assert.ok(near.attributes.position.count / 3 < 400);
  const size = (g, off) => { const P = g.attributes.position, O = g.attributes.aOff, b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) b.expandByPoint(v.set(P.getX(i) + (off ? O.getX(i) : 0), P.getY(i) + (off ? O.getY(i) : 0), P.getZ(i) + (off ? O.getZ(i) : 0))); return b; };
  const a = size(far), b = size(near, true); assert.ok(a.max.y < 1.05 && a.max.y > 0.95); assert.ok(b.max.y > 0.8 && b.max.y < 1.35 && b.max.x < 1.4 && b.max.x > 0.7, `${JSON.stringify(b)}`); assert.ok(far.attributes.uv, 'cut out of its shadow too');
});
const build = (date, lat, lon, more = {}) => {
  const trees = []; for (let i = 0; i < 200; i++) trees.push({ x: (i % 20) * 9 - 90, z: Math.floor(i / 20) * 12 - 60, r: 3 }); const c = Object.create(Scene3D.prototype); c.L = new THREE.Group(); c.settings = { quality: 'low', ...more }; c.world = { height: () => 0, size: 200 }; c.crowned = []; c.treeMix = { palm: 0, pine: 0, leafy: [['round', 0.5], ['gum', 0.25], ['oak', 0.25]] };
  c.season = date ? c.seasonOf({ lat, lon }, new Date(date)) : null; c.buildTrees({ trees }); return c;
};
const count = (c, kind) => c.L.children.filter((o) => o.name === 'crowns' && o.material.userData.foliage.kind === kind).reduce((s, o) => s + o.count, 0);
test('in the scene: bare in a northern winter but for the evergreens, whole in summer, every tree there either way', () => {
  const w = build('2027-01-05', 40, -75), s = build('2027-07-05', 40, -75), off = build(null); assert.equal(count(s, 'bare') + count(off, 'bare'), 0); assert.equal(count(s, 'broad'), 200);
  assert.ok(count(w, 'bare') > 100 && count(w, 'bare') < 175, `${count(w, 'bare')} bare`); assert.equal(count(w, 'bare') + count(w, 'broad'), 200); assert.ok(w.hasBare && !s.hasBare);
  assert.ok(w.crowned.filter((t) => t.thin > 0.5).length === count(w, 'bare'), 'their shade lets the sun through'); for (const o of w.L.children) if (o.name === 'crowns') assert.equal(!!o.customDepthMaterial, o.material.userData.foliage.kind === 'bare');
  const stems = (c) => { const o = c.L.children.filter((q) => q.name === 'trunks'); let h = 0, n = 0; const m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), p = new THREE.Vector3(); for (const t of o) for (let i = 0; i < t.count; i++) { t.getMatrixAt(i, m); m.decompose(p, q, v); h += v.y; n++; } return [n, h / n]; };
  assert.equal(stems(w)[0], 200); assert.ok(stems(w)[1] < stems(s)[1], 'the trunk ends where its limbs begin');
});
test('near and far trade places in one strip, each in the dots the other leaves out', () => {
  const src = (near) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }; bareMaterial({ near }).onBeforeCompile(sh); return sh; }, a = src(true), b = src(false);
  assert.equal(a.fragmentShader, b.fragmentShader, 'one program'); assert.equal(a.uniforms.uNearby.value, 1); assert.equal(b.uniforms.uNearby.value, 0); assert.equal(a.uniforms.uNear, b.uniforms.uNear); assert.match(a.fragmentShader, /uNearby > 0\.5 \? kDot < vSwap : kDot >= vSwap/);
});
