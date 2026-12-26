// Tree drawing budget (render.js buildTrees): every tree drawn once, cheap plain crowns, shadows near only; the leaves are in leaves.accuracy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene3D, foliageMaterial, FOLIAGE_TIME } from '../src/render.js';
import * as THREE from '../vendor/three.module.min.js';

function build(trees, quality = 'high') {
  const ctx = { world: { height: () => 0 }, settings: { quality }, L: { children: [], add(...o) { this.children.push(...o); } } };
  Scene3D.prototype.buildTrees.call(ctx, { trees });
  return ctx.L.children;
}
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

test('every tree is drawn once, in slices; near crowns with shadows, all of them cheap', () => {
  const trees = [];
  for (let i = 0; i < 600; i++) { const a = i * 2.39996, d = 10 + (i % 60) * 6; trees.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 1.6 + (i % 7) * 0.5 }); }
  const kids = build(trees);
  const crowns = kids.filter((m) => m.name === 'crowns');
  assert.equal(crowns.reduce((s, m) => s + m.count, 0), 600);
  assert.ok(crowns.length >= 8 && crowns.length <= 16, `${crowns.length} crown groups`);
  let total = 0;
  for (const m of crowns) {
    assert.ok(tris(m.geometry) <= 80, `crown ${tris(m.geometry)} triangles`);
    total += tris(m.geometry) * m.count;
  }
  assert.ok(crowns.some((m) => m.castShadow) && crowns.some((m) => !m.castShadow)); assert.ok(total <= 600 * 80, `crown triangles ${total}`);
  // the same tree looks the same every time (size, turn and colour come from its position)
  const again = build(trees);
  assert.deepEqual([...again[1].instanceMatrix.array].slice(0, 32), [...kids[1].instanceMatrix.array].slice(0, 32));
});

test('low quality: cheap crowns, no tree shadows', () => {
  const kids = build([{ x: 5, z: 5, r: 3 }, { x: 300, z: 0, r: 2 }], 'low');
  for (const m of kids) { assert.equal(m.castShadow, false); if (m.material.userData.foliage) assert.ok(tris(m.geometry) <= 80); }
});

// The leafy crown shader is spliced into three's own standard shader: every splice must land (a missed
// #include would silently give plain blobs again), near trees get leaves, far ones don't.
test('foliage shader: rounded normals, leaf clumps, wind and (near only) cut-out leaves all reach the shader', () => {
  const compile = (mat) => {
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    mat.onBeforeCompile(sh);
    return sh;
  };
  const near = compile(foliageMaterial({ near: true })), far = compile(foliageMaterial());
  for (const sh of [near, far]) {
    assert.match(sh.vertexShader, /objectNormal = normalize\(mix\(objectNormal, normalize\(position/);
    assert.match(sh.vertexShader, /transformed\.x \+= sin\(uFolT/);
    assert.match(sh.vertexShader, /vLeaf = position/);
    assert.match(sh.fragmentShader, /float kN3\(vec3 p\)/);
    assert.match(sh.fragmentShader, /float kLeaf = kN3\(vLeaf\)/);
    assert.equal(sh.uniforms.uFolT, FOLIAGE_TIME);
    // splices come after the lines they depend on
    assert.ok(sh.vertexShader.indexOf('objectNormal = normalize(mix') < sh.vertexShader.indexOf('#include <defaultnormal_vertex>'));
    assert.ok(sh.fragmentShader.indexOf('kLeaf = kN3') < sh.fragmentShader.indexOf('#include <normal_fragment_begin>'));
  }
  assert.match(near.fragmentShader, /texture2D\(uLeaves/); assert.match(near.fragmentShader, /discard/); assert.match(near.vertexShader, /aOff \* /); assert.ok(near.uniforms.uLeaves.value);
  assert.doesNotMatch(far.fragmentShader, /uLeaves/); assert.deepEqual(far.fragmentShader.match(/if [^;]*discard/g).map((l) => /^if \(vRim < 0\.55 /.test(l)), [true], 'from far off only the rim is bitten into');
  // near and far compile to different programs (three caches by this key)
  assert.notEqual(foliageMaterial({ near: true }).customProgramCacheKey(), foliageMaterial().customProgramCacheKey());
});

test('foliage: leaves on high and medium, plain crowns on low', () => {
  const trees = [{ x: 5, z: 5, r: 3 }, { x: 300, z: 0, r: 2 }], near = (q) => build(trees, q).filter((m) => m.name === 'leaves').map((m) => [m.material.userData.foliage.near, m.material.userData.foliage.kind]);
  for (const q of ['high', 'medium']) assert.deepEqual(near(q), [[true, 'broad'], [true, 'pine'], [true, 'bush']]); assert.deepEqual(near('low'), []);
});
