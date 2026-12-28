// Draws what climbs the walls (climbers.js): one sheet of leaves over a wall, cut out leaf by leaf along its edge in the shader, with the picture of leaves
// the treetops have (leafskin.js). One mesh for each corner of the town, so only what is in view is drawn.
import * as THREE from '../vendor/three.module.min.js';
import { climberNet, newNet } from './climbers.js';
import { skinTexture } from './leafskin.js';

export const LEAFY = { m: 0.8, tile: 100, far: 260 };      // m: the leaf picture is this wide here; a mesh is this wide; drawn this near
export function climberMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff }); m.customProgramCacheKey = () => 'climber';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uIvy = { value: skinTexture() };
    sh.vertexShader = 'attribute float aCov; attribute vec3 aLeaf; attribute vec3 aBloom; varying float vCov; varying vec3 vIvyCol; varying vec3 vBloom; varying vec2 vWall;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCov = aCov; vIvyCol = aLeaf; vBloom = aBloom; vWall = uv;');
    sh.fragmentShader = 'uniform sampler2D uIvy; varying float vCov; varying vec3 vIvyCol; varying vec3 vBloom; varying vec2 vWall;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 kI = texture2D(uIvy, vWall * ${(1 / LEAFY.m).toFixed(3)}).rgb; float kL = clamp(0.5 + (kI.r - 0.5) * 1.5, 0.0, 1.0);
      if (vCov * 3.4 + kL - 0.42 < 0.0) discard;       // (at its edge only the leaves on top are left)
      vec3 kBig = texture2D(uIvy, vWall * 0.171).rgb; diffuseColor.rgb = vIvyCol * (0.3 + 1.35 * kL) * (0.72 + 0.56 * kBig.g);
      if (vBloom.r >= 0.0) { float kF = smoothstep(0.42, 0.56, kBig.r * 0.72 + kL * 0.28 + min(vCov, 0.5) * 0.1 - 0.04); diffuseColor.rgb = mix(diffuseColor.rgb, vBloom * (0.42 + 0.9 * kL), kF * step(0.3, kL)); }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n      { float kT = (texture2D(uIvy, vWall * ' + (1 / LEAFY.m).toFixed(3) + ').g - 0.5) * 6.2832; normal = normalize(normal + 0.42 * vec3(cos(kT), sin(kT), 0.0)); }');
  };
  return m;
}
/** The meshes for these plants, one for each LEAFY.tile meters of town */
export function climberMeshes(list, material = climberMaterial()) {
  const tiles = new Map(); for (const c of list) { const k = `${Math.floor(c.q.a.x / LEAFY.tile)}:${Math.floor(c.q.a.z / LEAFY.tile)}`; if (!tiles.has(k)) tiles.set(k, newNet()); climberNet(tiles.get(k), c); }
  return [...tiles.values()].filter((N) => N.idx.length).map((N) => {
    const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', N.pos, 3], ['normal', N.nor, 3], ['uv', N.uv, 2], ['aCov', N.cov, 1], ['aLeaf', N.col, 3], ['aBloom', N.bloom, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setIndex(N.idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material); m.name = 'climbers'; m.receiveShadow = true; return m;
  });
}
/** Which of them are near enough to be drawn from (x, z) */
export const lookAt = (meshes, x, z) => { for (const m of meshes) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - x, s.center.z - z) < s.radius + LEAFY.far; } };
