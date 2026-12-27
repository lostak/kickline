// The shop signs over the sidewalk (blades.js) as one mesh. Its material looks the names up on the same sheet as the boards
// over the shop windows, which is painted once you are in: until then the boards are plain.
import * as THREE from '../vendor/three.module.min.js';
import { SIGN_SHEET, SIGN_GRID, WINDOW_GLOW } from './facade.js';
import { LAMPS } from './nightlight.js';

const bytes = (a, size, k, T) => new THREE.BufferAttribute(T.from(a, (v) => Math.round(Math.max(k === 127 ? -1 : 0, Math.min(1, v)) * k)), size, true);
export function bladeGeometry(B) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
  g.setAttribute('aCol', bytes(B.col, 4, 255, Uint8Array)); g.setAttribute('aInk', bytes(B.ink, 3, 255, Uint8Array)); g.setAttribute('aName', new THREE.Float32BufferAttribute(B.name, 3)); g.setIndex(B.idx);
  return g;
}
export function bladeMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'blades';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uGlow: WINDOW_GLOW, uSigns: SIGN_SHEET, uSignGrid: SIGN_GRID, uDark: LAMPS.dark, uPowTex: LAMPS.tex, uPowBox: LAMPS.box });
    sh.vertexShader = `attribute vec4 aCol; attribute vec3 aInk, aName; varying vec4 kCol; varying vec3 kInk, kName; varying float kPower;
uniform float uDark; uniform sampler2D uPowTex; uniform vec4 uPowBox;
` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      kCol = aCol; kInk = aInk; kName = aName;      // (with the power off, blackout.js: how much of it there is here)
      kPower = uDark > 0.0 ? smoothstep(0.02, 0.3, textureLod(uPowTex, ((modelMatrix * vec4(position, 1.0)).xz + uPowBox.x) * uPowBox.y, 0.0).a) : 1.0;`);
    sh.fragmentShader = `varying vec4 kCol; varying vec3 kInk, kName; varying float kPower; uniform float uGlow; uniform sampler2D uSigns; uniform vec2 uSignGrid;
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float kSlot = floor(kName.x + 0.5), kOn = step(-0.5, kName.x) * step(0.004, kName.y) * step(kName.y, 0.996) * step(0.02, kName.z) * step(kName.z, 0.98);
      vec2 kAt = (vec2(mod(kSlot, uSignGrid.x), uSignGrid.y - 1.0 - floor(kSlot / uSignGrid.x)) + kName.yz) / uSignGrid;
      float kInked = texture2D(uSigns, kAt).r * kOn;
      diffuseColor.rgb = mix(kCol.rgb, kInk, kInked);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * kCol.a * kPower * (0.05 + 0.42 * uGlow);`);
  };
  return m;
}
