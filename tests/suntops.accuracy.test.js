// The shade of houses on walls, cars, trees and people where there are no shadow maps (src/suntops.js, ao.js shadeTops): against a ray walked toward the sun
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { shadeTops } from '../src/ao.js';
import { TOPS, layTops, topsTexture, sunAt, withTops, SOFT } from '../src/suntops.js';
import { withLamps } from '../src/nightlight.js';

const all = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };
const N = 200, CELL = 0.5, HALF = 50, houses = [[-30, -20, 10, 30, 12], [5, -25, 25, -5, 8], [15, 10, 24, 30, 20], [-10, 35, 10, 45, 6]];      // x0, z0, x1, z1, height
const h = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = -HALF + (i + 0.5) * CELL, z = -HALF + (j + 0.5) * CELL; for (const [a, b, c, d, y] of houses) if (x > a && x < c && z > b && z < d) h[j * N + i] = Math.max(h[j * N + i], y); }
const G = { h, n: N, cell: CELL, half: HALF }, SUNS = [[72, 24, -60], [-30, 70, 40], [10, 12, 60], [-60, 30, 5]];
const inside = (x, y, z) => houses.some(([a, b, c, d, t]) => x > a && x < c && z > b && z < d && y < t);
const ray = (p, sun) => { const l = Math.hypot(...sun), d = sun.map((v) => v / l); for (let t = 0.02; t < 160; t += 0.1) if (inside(p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t)) return 0; return 1; };

test('how high the shade reaches, on every wall that faces the sun, is what a ray to the sun says', () => {
  for (const sun of SUNS) {
    const tops = all(shadeTops(G, { x: sun[0], y: sun[1], z: sun[2] })); let seen = 0, dark = 0, wrong = 0;
    for (const [a, b, c, d, t] of houses) for (const [nor, at] of [[[1, 0, 0], (u) => [c + 0.01, b + u * (d - b)]], [[-1, 0, 0], (u) => [a - 0.01, b + u * (d - b)]], [[0, 0, 1], (u) => [a + u * (c - a), d + 0.01]], [[0, 0, -1], (u) => [a + u * (c - a), b - 0.01]]]) {
      if (nor[0] * sun[0] + nor[2] * sun[2] <= 0.1) continue;
      for (let u = 0.03; u < 1; u += 0.06) for (let y = 0.4; y < t; y += 0.9) {
        const [x, z] = at(u), p = [x, y, z]; if (inside(x + nor[0] * 0.6, y, z + nor[2] * 0.6)) continue; const want = ray(p, sun), got = sunAt(tops, G, p, nor, sun); seen++; dark += 1 - want; if (Math.abs(got - want) < 0.5) continue;
        // (at the rim of a shadow, a cell and a half to either side, both are right)
        let rim = false; for (const [e, f] of [[-1.3, 0], [1.3, 0], [0, -1.3], [0, 1.3], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (ray([x + nor[2] * e, Math.max(0, y + f), z + nor[0] * e], sun) !== want) rim = true; if (ray([x + nor[0] * 1.2, y, z + nor[2] * 1.2], sun) !== want) rim = true; if (!rim) wrong++;
      }
    }
    assert.ok(seen > 300 && dark > 20 && dark < seen * 0.9 && wrong <= seen * 0.005, `sun ${sun}: ${seen} points, ${dark} in the shade, ${wrong} wrong`);
  }
});
test('no wall lies in its own shade, and none is left under a sun from straight above', () => {
  const one = new Float32Array(N * N); for (let j = 80; j < 120; j++) for (let i = 80; i < 120; i++) one[j * N + i] = 15; const g = { ...G, h: one };
  for (const sun of SUNS) { const tops = all(shadeTops(g, { x: sun[0], y: sun[1], z: sun[2] })); for (const [nor, at] of [[[1, 0, 0], (u) => [10.01, u]], [[-1, 0, 0], (u) => [-10.01, u]], [[0, 0, 1], (u) => [u, 10.01]], [[0, 0, -1], (u) => [u, -10.01]]]) if (nor[0] * sun[0] + nor[2] * sun[2] > 0) for (let u = -9.9; u < 10; u += 0.7) for (let y = 0.1; y < 15; y += 1.1) { const [x, z] = at(u); assert.ok(sunAt(tops, g, [x, y, z], nor, sun) > 0.999, `${sun} ${nor} ${u} ${y}`); } }
  assert.ok(all(shadeTops(G, { x: 0, y: 1, z: 0 })).every((v, k) => v < h[k] - SOFT));
});
test('the picture holds it to a hand\'s breadth, the sun shines beyond its edge, and a new sun fills the same picture', () => {
  const tops = all(shadeTops(G, { x: 72, y: 24, z: -60 })), t = all(topsTexture(tops, N)), px = t.image.data; let off = 0; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) off = Math.max(off, Math.abs(THREE.DataUtils.fromHalfFloat(px[j * N + i]) - tops[j * N + i])); assert.ok(off < 0.05, `${off}`);
  for (let i = 0; i < N; i++) for (const k of [i, N * (N - 1) + i, i * N, i * N + N - 1]) assert.ok(THREE.DataUtils.fromHalfFloat(px[k]) < -50000); assert.equal(all(topsTexture(tops, N, t)), t); assert.notEqual(all(topsTexture(new Float32Array(100), 10, t)), t);
  all(layTops(G, new THREE.Vector3(72, 24, -60))); const a = TOPS.at.value; assert.deepEqual([a.x, a.y, a.w], [HALF, 1 / 100, CELL]); assert.ok(TOPS.to.value.x > 0 && Math.hypot(TOPS.to.value.x, TOPS.to.value.z) > 1.4 * CELL);
});
test('it goes into whatever is lit, but not where the shade is painted on, and only where there are no shadow maps', async () => {
  const src = (m) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh); return sh; };
  const sh = src(withLamps(new THREE.MeshStandardMaterial())); assert.equal(sh.uniforms.uTops, TOPS.tex); assert.equal(sh.uniforms.uTopsK, TOPS.k); assert.equal(sh.fragmentShader.split('textureLod(uTops').length, 2); assert.match(sh.fragmentShader, /#if !defined\( USE_SHADOWMAP \) && UNROLLED_LOOP_INDEX == 0\s+float kTopsSun = 1\.0;\s+if \(uTopsK > 0\.0 && dot\(/);
  // a treetop the sun shines through: on its far side too it knows the house in the way of the sun, once for both lights, and High's own shadows are left alone
  const { foliageMaterial } = await import('../src/render.js'), tree = src(withLamps(foliageMaterial())).fragmentShader; assert.match(tree, /if \(uTopsK > 0\.0\) \{/); assert.equal(tree.split('float kTopsSun').length, 2); assert.equal(tree.split('textureLod(uTops').length, 2);
  assert.ok(tree.includes('exp(-(uNear.x > 0.0 ? 0.75 : mix(0.3, 0.75, smoothstep(40.0, 90.0, kDist))) * kWay)'), 'where no leaves are drawn close by, the plain crown lets as much light through as they do');
  assert.match(tree, /vec3 kSun = directionalLight\.color;\n#ifndef USE_SHADOWMAP\n\s+kSun \*= kTopsSun;\n#endif/); assert.ok(tree.indexOf('kSun *= kTopsSun') > tree.indexOf('kTopsSun = 1.0 -'));
  const painted = { uniforms: {}, fragmentShader: 'uniform sampler2D uKAO;\n#include <lights_fragment_begin>' }; withTops(painted); assert.ok(!painted.fragmentShader.includes('uTops')); const none = { uniforms: {}, fragmentShader: 'void main() {}' }; withTops(none); assert.equal(none.fragmentShader, 'void main() {}');
  const render = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'); assert.match(render, /shadeWalls\(\) \{\s+const at = TOPS\.k[^;]+this\.renderer\.shadowMap\.enabled \|\| !this\.sunOffset \? null/);
  // the ground: no sun glancing off it in the shade, on the plain light's step only
  assert.match(render, /#ifndef USE_SHADOWMAP\\n {2}reflectedLight\.directSpecular \*= kSunny;\$\{flat \? '' : ' reflectedLight\.directDiffuse \*= kStands;'\}/);
});
