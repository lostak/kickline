// Broken pixels (src/speck.js): what counts as one, that every lit surface and every pass that reads the picture is guarded, and
// that the shaders never divide 0 by 0 where a surface is seen edge-on. Its spreading: tests/browser/speck.smoke.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { SPECK, SPECK_GLSL, broken, guarded } from '../src/speck.js';
import { RAY_FRAG } from '../src/rays.js';
import { Post } from '../src/post.js';
import { RELIEF_GLSL } from '../src/splat.js';

test('broken: no number or without end, in any channel; nothing else, however bright, dark or below zero', () => {
  for (const v of [NaN, Infinity, -Infinity, 0 / 0]) for (let k = 0; k < 3; k++) { const c = [0.2, 0.4, 0.6]; c[k] = v; assert.ok(broken(c), `${c}`); }
  for (const c of [[0, 0, 0], [-0, 0, 0], [1, 2, 3], [65504, 65504, 65504], [-3, 0, 1], [1e-30, 0, 0], [1e-42, 0, 0]]) assert.ok(!broken(c), `${c}`);
  assert.ok(SPECK.SEEN > 12 && SPECK.SEEN < SPECK.MOST && SPECK.MOST < 65024, 'the sun\'s disc counts in full; a surface fits the small format');
});

test('every lit surface and every pass that reads the picture is guarded', () => {
  assert.ok(THREE.ShaderChunk.opaque_fragment.includes(`clamp( outgoingLight, 0.0, ${SPECK.MOST.toFixed(1)} )`)); assert.throws(() => guarded('something else'), /new hook/);
  const p = new Post({ extensions: { has: () => true } }), reads = (s) => (s.match(/texture2D\(tex,/g) || []).length;
  for (const m of [p.bright, p.ray]) { const s = m.fragmentShader; assert.ok(s.includes(SPECK_GLSL)); assert.equal((s.match(/sound\(texture2D\(tex,/g) || []).length, reads(s)); assert.ok(reads(s) >= 1); }
  const s = p.comp.fragmentShader; assert.equal((s.match(/(sound|press)\(texture2D\(tex,/g) || []).length, reads(s)); assert.equal(reads(s), 6); assert.match(s, /vec3 press\(vec3 c\) \{ c = sound\(c\);/); p.dispose();
});

test('a surface seen edge-on: the relief on it never divides 0 by 0', () => {
  assert.match(RELIEF_GLSL, /normalize\(max\(abs\(kd\), 1e-12\) \* normal/);
  for (const f of ['render', 'splat', 'rampside', 'facade']) { const src = readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'); assert.doesNotMatch(src, /normalize\(abs\(/, f); assert.doesNotMatch(src, /normalize\(cross\(dFdx\(wp\), dFdy\(wp\)\)\)/, f); assert.doesNotMatch(src, /normalize\(vec2\(n\.z, -n\.x\)\)/, f); }
});
