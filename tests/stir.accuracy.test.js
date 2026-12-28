// Who stirs the water near you (src/stir.js), and where there is any (rain.js puddleAt)
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { FLUID } from '../src/fluid.js';
import { Stir, STIR, STIR_U, STIR_PARS, SIZE, deepAt, stirUniforms } from '../src/stir.js';
import { WET_BODY, WET_HEAD, puddleAt } from '../src/rain.js';

test('how deep: nothing on dry land, a shore that slopes, a puddle of a few centimeters', () => {
  assert.equal(deepAt(0, 0), 0); assert.equal(deepAt(null, 0.05), 0); assert.ok(deepAt(0.5, 0) < deepAt(1.5, 0)); assert.equal(deepAt(16, 0), FLUID.DEEP); assert.equal(deepAt(-3, 1), STIR.PUDDLE); assert.ok(deepAt(-3, 0.5) < STIR.PUDDLE);
});
test('puddles lie where the shader draws them, and dry up', () => {
  // the same three sines, by hand, straight out of the shader's text
  const src = WET_BODY.match(/float kPu = ([^;]+);/)[1].replace(/kP\.y/g, 'z').replace(/kP\.x/g, 'x').replace(/\bsin\(/g, 'Math.sin('), f = new Function('x', 'z', `return ${src};`), S = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  assert.ok(WET_BODY.includes('kPu = smoothstep(0.6, 0.95, kPu)') && WET_BODY.includes('smoothstep(0.25, 0.8, uWet.x)')); let wet = 0, n = 0;
  for (let x = -90; x < 90; x += 3.7) for (let z = -90; z < 90; z += 4.1) { const p = puddleAt(x, z, 1); assert.ok(Math.abs(p - S(0.6, 0.95, f(x, z))) < 1e-9); if (p > 0.5) wet++; n++; assert.equal(puddleAt(x, z, 0.2), 0); assert.ok(puddleAt(x, z, 0.5) <= p); } assert.ok(wet / n > 0.1 && wet / n < 0.5, `${wet / n} of the ground`);
});
const ride = (S, how, v, { from = 0, n = 60, up = 0, id = 'me' } = {}) => { let hit = 0; for (let i = 0; i < n; i++) { const z = from + v * i / 60; if (S.go(id, 0, z, 0, up, how, 1 / 60)) hit++; S.update(1 / 60, 0, z); } return hit; };
test('a board leaves a wake, a car a bigger one, someone standing still or in the air none', () => {
  // the water that is moved, summed up while going through it
  const moved = (how, v, o) => { const S = new Stir(() => 0.05, () => true); for (let i = 0; i < 30; i++) S.update(1 / 60, 0, 0); let all = 0; for (let i = 0; i < 50; i++) { S.go('me', 0, v * i / 60, 0, o || 0, how, 1 / 60); S.update(1 / 60, 0, v * i / 60); for (const e of S.sim.e) all += Math.abs(e); } S.dispose(); return all; };
  const board = moved(STIR.BOARD, 3), car = moved(STIR.CAR, 3); assert.ok(board > 1, `${board}`); assert.ok(car > board * 1.3, `${car} against ${board}`); assert.equal(moved(STIR.BOARD, 0), 0); assert.equal(moved(STIR.BOARD, 3, 0.4), 0);
});
test('nothing is worked out where there is no water; it shows while there is, and is gone after', () => {
  let water = false, asked = 0; const S = new Stir(() => { asked++; return 0.05; }, () => water); ride(S, STIR.BOARD, 3); assert.equal(asked, 0); assert.equal(STIR_U.at.value.w, 0); const none = STIR_U.tex.value;
  water = true; assert.ok(ride(S, STIR.BOARD, 3) > 5); assert.equal(STIR_U.at.value.w, 1); assert.notEqual(STIR_U.tex.value, none); assert.equal(STIR_U.at.value.z, SIZE / 2);
  assert.equal(S.go('me', 0, 60, 0, 0, STIR.BOARD, 1 / 60), false, 'put somewhere else'); water = false; for (let i = 0; i < 60; i++) S.update(1 / 60, 0, 3); assert.equal(STIR_U.at.value.w, 0); S.dispose(); assert.equal(STIR_U.tex.value, none);
});
test('rain falls into it, and a fall makes a splash of a ring', () => {
  const S = new Stir(() => 0.05, () => true); for (let i = 0; i < 40; i++) S.update(1 / 60, 0, 0, 0); assert.equal(S.sim.high, 0); for (let i = 0; i < 20; i++) S.update(1 / 60, 0, 0, 1); assert.ok(S.sim.high > 0 && S.sim.high < 0.03); assert.equal(S.plunge(1, 1), true); S.update(1 / 60, 0, 0); assert.ok(S.sim.high > 0.01); S.dispose();
});
test('who left is forgotten, and the shaders get it once each', () => {
  const S = new Stir(() => 0.05, () => true); for (let i = 0; i < 200; i++) { S.go('f' + i, 0, 0, 0, 0, STIR.FOOT, 1 / 60); S.update(1 / 60, 0, 0); } assert.ok(S.was.size < 110, `${S.was.size}`); S.dispose();
  const sh = { uniforms: {} }; stirUniforms(sh); assert.equal(sh.uniforms.uStir, STIR_U.tex); assert.ok(WET_HEAD.includes(STIR_PARS)); assert.match(STIR_PARS, /^#ifndef K_STIR\n#define K_STIR\n/); assert.equal((STIR_PARS.match(/{/g) || []).length, (STIR_PARS.match(/}/g) || []).length);
});
