// The shadows of the clouds (src/cloudshade.js): where the sky's own clouds stand before the sun, drifting with them, and every ride begins in the sun
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { CloudShade, SHADE, SHADE_HEAD, SPOTS, clouded, cover, goodStart, noise, strength, onSurface, sunAt, surface, through } from '../src/cloudshade.js'; import { Scene3D } from '../src/render.js'; import { DRIFT } from '../src/clouds.js'; import { DECK, fromOf } from '../src/cloudmarch.js'; import { NOISE_N, noisePixels } from '../src/noise.js';
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b} (to ${e})`), len = (x, y, z) => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; }, DAY = len(0.35, 0.75, -0.45), GOLD = len(0.72, 0.16, -0.6), make = () => new CloudShade({ n: { value: new THREE.Matrix4() }, edge: { value: [0, 1, 0, 0] } });

test('the noise is the one the sky is painted with: its numbers at whole places, smooth in between', () => {
  const px = noisePixels(); for (const [x, y] of [[0, 0], [3, 7], [200, 90], [255, 255]]) { near(noise(x, y), px[(y * NOISE_N + x) * 2] / 255, 1e-9); near(noise(x + 256, y - 512), noise(x, y), 1e-9, 'it repeats, as the texture does'); }
  near(noise(10.5, 4), (noise(10, 4) + noise(11, 4)) / 2, 1e-9); for (let i = 0; i < 400; i++) assert.ok(Math.abs(noise(i * 0.01, 2.3) - noise(i * 0.01 + 0.001, 2.3)) < 0.003);
  let worst = 0; for (let i = 0; i < 900; i++) worst = Math.max(worst, Math.abs(cover(i * 0.137, i * 0.071, 4) - cover(i * 0.137, i * 0.071, 5))); assert.ok(worst < 0.017, `what is left out only frays the edge: ${worst}`);
});
test('it is asked where the line to the sun goes through the clouds you see', () => {
  // the sky lays itself out flat as xz / (y + 0.12) * 0.9, and marches from 1400 m up: a cloud HIGH up in the deck that the eye sees in front of the sun
  for (const s of [DAY, GOLD]) for (const t of [0, 777]) { const q = [s.x / (s.y + 0.12) * 0.9, s.z / (s.y + 0.12) * 0.9], up = DECK.BASE + SHADE.HIGH * DECK.THICK, p = [q[0] / 0.9 * up, q[1] / 0.9 * up], got = sunAt(s, t); near(got[0], p[0] * 0.9 / DECK.BASE + t * DRIFT[0], 1e-9); near(got[1], p[1] * 0.9 / DECK.BASE + t * DRIFT[1], 1e-9); }
});
test('the surface goes through its 4 x 4 spots, and through any cubic exactly', () => {
  const f = (x, z) => 0.4 + 0.2 * x - 0.1 * z + 0.3 * x * z - 0.25 * x * x * x + 0.15 * x * x * z * z * z, v = []; for (const z of SPOTS) for (const x of SPOTS) v.push(f(x, z)); const m = surface(v, new THREE.Matrix4().elements);
  for (let x = -1; x <= 1; x += 0.13) for (let z = -1; z <= 1; z += 0.17) near(onSurface(m, x, z), f(x, z), 1e-9);
  const M4 = new THREE.Matrix4().fromArray(m), Z = new THREE.Vector4(1, 0.3, 0.09, 0.027).applyMatrix4(M4); near(Z.dot(new THREE.Vector4(1, -0.6, 0.36, -0.216)), f(-0.6, 0.3), 1e-9, 'the shader\'s way');
});
test('the shadows lie where the clouds are, and pass over evenly', () => {
  const C = make(), M = 0.9 / DECK.BASE, from = fromOf(0.9), mid = from + (SHADE.FROM + SHADE.TO) / 2, half = 1 - SHADE.DEEP / 2; let off = 0, n = 0, shade = 0, most = 0;
  for (let t = 0; t < 6000; t += 61) {
    C.tick(t, DAY, 0.9, 1); const s = sunAt(DAY, t), was = []; for (let x = -240; x <= 240; x += 80) for (let z = -240; z <= 240; z += 80) { const dark = cover(s[0] + x * M, s[1] + z * M, 5) > mid; n++; shade += dark; if (dark !== C.over(x, z) < half) off++; was.push(onSurface(C.u.n.value.elements, x / SHADE.HALF, z / SHADE.HALF)); }
    C.tick(t + 0.5, DAY, 0.9, 1); let i = 0; for (let x = -240; x <= 240; x += 80) for (let z = -240; z <= 240; z += 80) most = Math.max(most, Math.abs(onSurface(C.u.n.value.elements, x / SHADE.HALF, z / SHADE.HALF) - was[i++]));
  }
  assert.ok(off / n < 0.05, `${(off / n).toFixed(3)} of all spots on the wrong side of the edge`); assert.ok(shade / n > 0.1 && shade / n < 0.5, `in shade ${shade / n}`); assert.ok(most < 0.0035, `no jumps: ${most} in half a second`); near(Math.hypot(...DRIFT) / M, 6.96, 0.01, 'm/s');
});
test('you are as bright as what stands beside you: the sun goes down by what is over you, the rest is set against that', () => {
  const C = make(); for (let t = 0; t < 3000; t += 50) { const here = C.tick(t, DAY, 0.9, 1, 40, -70); near(here, C.over(40, -70), 1e-12); near(here * C.u.edge.value[3], 1, 1e-9); assert.ok(here >= 1 - SHADE.DEEP - 1e-9 && here <= 1); }
  assert.equal(C.tick(0, DAY, 0.9, 0), 1); assert.equal(C.u.edge.value[3], 0, 'no shadows: nothing is asked'); assert.equal(C.over(0, 0), 1); assert.ok(through(0.2, fromOf(0.9)) === 1);
});
test('none at night, under a gray sky, without clouds or with the sun on the roofs', () => {
  assert.equal(strength(0.8, 0.9, true), 0); assert.equal(strength(0.8, 2), 0); near(strength(0.8, 1.5), 0.5, 1e-9); assert.equal(strength(0.8, 0), 0); assert.equal(strength(0.03, 0.9), 0); assert.equal(strength(0.8, 0.9), 1); let was = 0; for (let y = 0; y < 0.3; y += 0.01) { const k = strength(y, 0.9); assert.ok(k >= was); was = k; }
});
test('every ride begins in the sun, with a cloud on its way', () => {
  const C = make(); for (const [s, cloud] of [[DAY, 0.9], [GOLD, 0.55], [len(-0.8, 0.3, 0.2), 1], [len(0.1, 0.9, 0.3), 0.7]]) {
    const t = goodStart(s, cloud); let first = Infinity; for (let k = 0; k < 900; k += 5) if (C.tick(t + k, s, cloud, 1) < 0.6) { first = k; break; } assert.ok(first >= 120 && first < 700, `a cloud after ${first} s`);
  }
});
test('the game asks for that moment in a new place and when the sun jumps, not while it creeps along', () => {
  const at = Scene3D.prototype.cloudStart, u = { cloud: { value: 0.9 }, sunDir: { value: new THREE.Vector3(DAY.x, DAY.y, DAY.z) } }, sc = { L: {} }, C = make(), sunny = () => C.tick(performance.now() / 1000 + at.call(sc, u), u.sunDir.value, 0.9, 1) > 0.95;
  assert.ok(sunny()); const t = sc.cloudClock.t; for (let i = 0; i < 40; i++) { u.sunDir.value.applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.004); at.call(sc, u); } assert.equal(sc.cloudClock.t, t, 'the clouds do not jump as the day goes by');
  u.sunDir.value.set(GOLD.x, GOLD.y, GOLD.z); assert.ok(sunny(), 'another time of day'); const g = sc.cloudClock.t; sc.L = {}; u.sunDir.value.set(DAY.x, DAY.y, DAY.z); assert.ok(sunny()); assert.notEqual(sc.cloudClock.t, g);
  u.sunDir.value.set(0.4, -0.1, 0.9).normalize(); const n = sc.cloudClock.t; at.call(sc, u); assert.equal(sc.cloudClock.t, n, 'at night there is nothing to ask');
});
test('in the shader: once, for the sun alone, and only in what knows where it is', () => {
  const c = THREE.ShaderChunk.lights_fragment_begin; assert.equal(c.split('kClouded(').length, 2); assert.match(c, /defined\( K_CLOUDS \) && UNROLLED_LOOP_INDEX == 0/); assert.throws(() => clouded('nothing'));
  assert.ok(!/sampler/.test(SHADE_HEAD), 'no texture: there is none to spare'); const src = readFileSync(new URL('../src/nightlight.js', import.meta.url), 'utf8'); assert.match(src, /SHADE_HEAD \+ HEAD/); assert.match(src, /shadeUniforms\(sh\)/);
});
test('fast: next to nothing a frame', () => { const C = make(), t0 = performance.now(); for (let i = 0; i < 20000; i++) C.tick(i / 60, DAY, 0.9, 1, i % 100, 0); const us = (performance.now() - t0) / 20; assert.ok(us < 20, `${us.toFixed(1)} us`); });
test('nothing the scene, the game or a view keeps is named like one of its own functions: that stopped the game in real towns', () => {
  for (const f of readdirSync(new URL('../src/', import.meta.url)).filter((n) => n.endsWith('.js'))) {
    const src = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), heads = [...src.matchAll(/^(?:export )?(?:default )?class (\w+).*\{/gm)]; heads.forEach((h, i) => {
      const body = src.slice(h.index, heads[i + 1] ? heads[i + 1].index : undefined).split('\n}')[0], own = new Set([...body.matchAll(/^  (?:async |\*)?(\w+)\([^)]*\) \{/gm)].map((m) => m[1])), kept = [...body.matchAll(/\bthis\.(\w+) = /g)].map((m) => m[1]).filter((n) => own.has(n));
      assert.deepEqual([...new Set(kept)], [], `${f}, class ${h[1]}`);
    });
  }
});
