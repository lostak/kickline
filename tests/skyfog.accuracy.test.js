// What a far tower fades into (src/skyfog.js): the sky dome's own colors, worked out the same way as the dome does it (src/render.js).
// tests/browser/facade.smoke.mjs measures it on a drawn wall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { AIR, SKY_AT, THROUGH, shareSky, skyFog } from '../src/skyfog.js';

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
