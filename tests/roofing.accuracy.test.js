// Roofs drawn as roofing, not as a smear of aerial photo (src/roofing.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { ROOFS, layOf, kindOfRoof, roofingOn } from '../src/roofing.js';

const box = (x, z, w, d, a = 0) => [[0, 0], [w, 0], [w, d], [0, d]].map(([u, v]) => ({ x: x + u * Math.cos(a) - v * Math.sin(a), z: z + u * Math.sin(a) + v * Math.cos(a) }));
const built = (mat) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; mat.onBeforeCompile(sh); return sh; };

test('rolls run along the longest side, whichever way the building is turned', () => {
  for (const a of [0, 0.3, 1.1, -0.7]) {
    const [c, s] = layOf(box(5, 9, 30, 12, a)); assert.ok(Math.abs(Math.abs(c * Math.cos(a) + s * Math.sin(a)) - 1) < 1e-9, `turned ${a}`); assert.ok(Math.abs(c * c + s * s - 1) < 1e-9);
  }
  const [c, s] = layOf(box(5, 9, 10, 40)); assert.ok(Math.abs(c) < 1e-9 && Math.abs(s - 1) < 1e-9, 'the long side is the other one');
});

test('drawn round the other way, a roof is the same roof', () => {
  const r = box(3, 4, 25, 11, 0.5), a = layOf(r), b = layOf([r[0], r[3], r[2], r[1]]);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(a[i] - b[i]) < 1e-9);
});

test('a city has all three kinds, a pale roof is always a membrane and a dark one never', () => {
  const n = { gravel: 0, felt: 0, membrane: 0 };
  for (let i = 0; i < 600; i++) { const seed = layOf(box(i * 13.7 - 900, (i * 71) % 640, 20, 10))[2]; assert.ok(seed >= 0 && seed < 1); n[kindOfRoof(seed, i % 3 ? 0.12 : 0.5)]++; }
  assert.equal(n.membrane, 200); assert.ok(n.gravel > 120 && n.felt > 150, JSON.stringify(n));
});

test('the shader says the same as kindOfRoof, and fades out before it could shimmer', () => {
  const { fragmentShader: f } = built(roofingOn(new THREE.MeshStandardMaterial({ vertexColors: true })));
  assert.match(f, /kPale = step\(0\.3, kL0\)/); assert.match(f, /step\(0\.45, vLay\.z\)/);
  assert.ok(ROOFS.far[1] <= 160 && ROOFS.shingle[1] <= 80 && ROOFS.far[0] < ROOFS.far[1]);
  assert.ok(ROOFS.row > 0.15 && ROOFS.row < 0.35 && ROOFS.roll > 0.9 && ROOFS.roll < 1.2, 'sizes you can buy');
});

test('the splices land: the photo is only read soft, for its color', () => {
  const sh = built(roofingOn(new THREE.MeshStandardMaterial({ vertexColors: true })));
  assert.ok(!sh.fragmentShader.includes('#include <map_fragment>') && !sh.fragmentShader.includes('#include <color_fragment>'));
  assert.ok(sh.fragmentShader.includes(`texture2D(map, vMapUv, ${ROOFS.blur.toFixed(3)})`)); assert.ok(ROOFS.blur >= 4 && ROOFS.photo <= 0.6);
  assert.ok(sh.vertexShader.includes('attribute vec3 aLay') && sh.vertexShader.includes('vLay = aLay')); assert.ok(sh.uniforms.uKNoise);
});

test('near and far roofs are one shader, and every corner knows its roof', () => {
  const a = roofingOn(new THREE.MeshStandardMaterial()), b = roofingOn(new THREE.MeshStandardMaterial()); assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey());
  const src = fs.readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  assert.equal((src.match(/roofingOn\(new THREE/g) || []).length, 2); assert.equal((src.match(/slope\.tris, uvOf, [^;]*layOf\(ring\)[^;]*\);/g) || []).length, 2);
  assert.match(src, /'aLay', new THREE\.BufferAttribute\(packed\(roofs\.lay, Float32Array\), 3\)/);
});
