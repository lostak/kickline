// What a far tower fades into (src/skyfog.js): the sky dome's own colors, worked out the same way as the dome does it (src/render.js).
// tests/browser/facade.smoke.mjs measures it on a drawn wall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { AIR, SKY_AT, THROUGH, FILM, FILM_FOG, HAZE, SMALL, filmed, shareSky, skyFog } from '../src/skyfog.js';

const render = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
test('the same steps up the sky as the dome draws', () => {
  const dome = render.slice(render.indexOf('vec3 c = mix(hor, mid'), render.indexOf('gl_FragColor = vec4(c, 1.)')), steps = (t) => [...t.matchAll(/smoothstep\(\s*([\d.]+),\s*([\d.]+),\s*(?:h|vP\.y)\)/g)].map((m) => [+m[1], +m[2]].join());
  const want = steps(SKY_AT); assert.equal(want.length, 3); const got = steps(dome); for (const s of want) assert.ok(got.includes(s), `${s} in the dome: ${got}`);
  assert.equal(+SKY_AT.match(/exp\(-h \* ([\d.]+)\)/)[1], +dome.match(/exp\(-h \* ([\d.]+)\)/)[1]);
});
test('it follows the dome: the very same colors, not copies of them', () => {
  const u = Object.fromEntries(['hor', 'mid', 'top', 'haze', 'glow'].map((k) => [k, { value: new THREE.Color(0.1, 0.2, 0.3) }])); shareSky(u); u.mid.value.setRGB(0.5, 0, 0); assert.equal(AIR.mid.value.r, 0.5); assert.ok(render.includes('shareSky(sky.material.uniforms)'));
});
test('it goes into a lit material once, with every color it uses', () => {
  const sh = { uniforms: {}, fragmentShader: '#include <common>\nvoid main() {\n#include <fog_fragment>\n}' }; skyFog(sh, 'kGlow'); const f = sh.fragmentShader;
  assert.ok(!f.includes('<fog_fragment>') && f.split('vec3 kSkyAt').length === 2 && f.includes('kGlow.r')); for (const k of f.match(/uniform vec3 ([^;]+);/)[1].split(', ')) assert.ok(sh.uniforms[k], k); assert.ok(THROUGH > 0.5 && THROUGH < 1);
  const plain = { uniforms: {}, fragmentShader: '#include <common>\n#include <fog_fragment>' }; skyFog(plain); assert.ok(!/fogFactor \*=/.test(plain.fragmentShader));
});
test('drawn straight to the screen, sky and haze get their tones mapped like everything that is lit; in the garage the haze stays what its background is', () => {
  const dome = render.slice(render.indexOf('gl_FragColor = vec4(c, 1.)'), render.indexOf('this.sky = sky;')); assert.ok(dome.indexOf('#include <tonemapping_fragment>') > 0 && dome.indexOf('#include <tonemapping_fragment>') < dome.indexOf('#include <colorspace_fragment>'), 'first the tones, then the screen');
  const plain = THREE.ShaderChunk.fog_fragment; assert.ok(plain.includes(FILM_FOG) && plain.includes('mix(gl_FragColor.rgb, kHaze, fogFactor)') && !/rgb, fogColor, fogFactor/.test(plain), 'three.js wrote its haze another way');
  assert.ok(FILM_FOG.includes('defined( TONE_MAPPING )') && FILM('c').includes('#ifdef TONE_MAPPING'), 'on High the pass after the picture does it: not twice');
  const far = [...readFileSync(new URL('../src/garage.js', import.meta.url), 'utf8').matchAll(/new THREE\.Fog\([^,]+, [\d.]+, ([\d.]+)\)/g)].map((m) => +m[1]), out = [...render.matchAll(/fog\.far = (\d+)/g)].map((m) => +m[1]);
  assert.ok(far.length && far.every((d) => d < SMALL) && out.length >= 5 && out.every((d) => d > SMALL * 3), `${far} ${out}`);
  const sh = { uniforms: {}, fragmentShader: '#include <common>\n#include <fog_fragment>' }; skyFog(sh); assert.ok(sh.fragmentShader.includes(FILM('kHaze')) && sh.fragmentShader.includes(FILM_FOG)); for (const l of sh.fragmentShader.split('\n')) assert.ok(!/#endif\s*\S/.test(l), l);
});
test('the haze\'s color is worked out once for every shader, and comes out as three\'s own film does it', () => {
  // three's film, read from its shader and run here
  const t = THREE.ShaderChunk.tonemapping_pars_fragment, body = t.slice(t.indexOf('vec3 RRTAndODTFit'), t.indexOf('const mat3 LINEAR_REC2020')), nums = [...body.matchAll(/-?\d+\.\d+/g)].map((m) => +m[0]);
  const [a0, a1, b0, b1, b2, ...m] = nums, IN = m.slice(0, 9), OUT = m.slice(9, 18), mul = (M, v) => [0, 1, 2].map((r) => M[r] * v[0] + M[3 + r] * v[1] + M[6 + r] * v[2]), fit = (v) => (v * (v + a0) - Math.abs(a1)) / (v * (b0 * v + b1) + b2); assert.equal(m[18], 0.6);
  for (const c of [[0.7, 0.78, 0.9], [0.9, 0.55, 0.3], [0.02, 0.03, 0.08], [0, 0, 0], [2, 1.5, 1]]) for (const k of [0.6, 1, 1.4]) {
    const want = mul(OUT, mul(IN, c.map((v) => (v * k) / 0.6)).map(fit)).map((v) => new THREE.Color(Math.max(0, Math.min(1, v)), 0, 0).convertLinearToSRGB().r), got = filmed({ r: c[0], g: c[1], b: c[2] }, k); [got.r, got.g, got.b].forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 1e-3, `${c} ${k}: ${v}, ${want[i]}`));
  }
  for (const k of ['lambert', 'standard', 'physical', 'basic', 'points', 'sprite']) { assert.equal(THREE.ShaderLib[k].uniforms.uHaze.value, HAZE, k); assert.equal(THREE.UniformsUtils.clone(THREE.ShaderLib[k].uniforms).uHaze.value, HAZE, `${k}: one for all of them`); }
  assert.ok(THREE.ShaderChunk.fog_pars_fragment.includes('uniform vec3 uHaze;') && FILM_FOG.includes('kHaze = uHaze;') && !FILM_FOG.includes('toneMapping(')); assert.match(render, /filmed\(this\.scene\.fog\.color, this\.renderer\.toneMappingExposure, HAZE\)/);
});
