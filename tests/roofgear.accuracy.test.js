// Roof gear (roofgear.js): one plain box, painted by its size. Every air unit the game can plan gets fans that fit on it
// and louvers inside its sides, every stair house a door that fits; and all of it is drawn with this paint.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GEAR, GEAR_GLSL, fans, gearMaterial } from '../src/roofgear.js';
import { roofGear } from '../src/trim.js';
import { planWalls, buildingLook } from '../src/facade.js';

const roof = (id, w, d, h) => { const b = { id, h, kind: 'office', pts: [{ x: 0, z: 0 }, { x: w, z: 0 }, { x: w, z: d }, { x: 0, z: d }] }; return roofGear(b, planWalls(b, buildingLook(b), {}), h); };
const all = Array.from({ length: 300 }, (_, i) => roof(i * 31 + 5, 12 + (i % 5) * 6, 10 + (i % 4) * 7, 5 + (i % 6) * 4)).flat();

test('what the roofs plan is told apart by height: stair houses above, air units below', () => {
  const S = all.filter((q) => q.kind === 'stair'), U = all.filter((q) => q.kind === 'unit'); assert.ok(S.length > 40 && U.length > 400);
  for (const q of S) assert.ok(q.h > GEAR.stair + 0.2); for (const q of U) assert.ok(q.h < GEAR.stair - 0.2);
  for (const q of S) assert.ok(GEAR.door[0] + 0.07 < q.w / 2 && GEAR.door[1] + 0.07 < q.h, 'the door fits');
});
test('fans fit on top of every unit, clear of its edges and of each other; long ones have two', () => {
  let twos = 0;
  for (const q of all.filter((v) => v.kind === 'unit')) {
    const F = fans(q.w, q.d); assert.equal(F.length, Math.max(q.w, q.d) / Math.min(q.w, q.d) > GEAR.long ? 2 : 1); twos += F.length === 2;
    for (const [x, z, r] of F) { assert.ok(r > 0.2, `${r}`); assert.ok(Math.abs(x) + r < q.w / 2 - 0.03 && Math.abs(z) + r < q.d / 2 - 0.03, `${q.w} by ${q.d}: ${x} ${z} ${r}`); }
    if (F.length === 2) assert.ok(Math.hypot(F[0][0] - F[1][0], F[0][1] - F[1][1]) > F[0][2] * 2);
    assert.ok(Math.min(q.w, q.d) > 2 * GEAR.margin + 0.3 && q.h - GEAR.feet - 2 * GEAR.margin > 3 * GEAR.slat, 'room for a few louvers');
  }
  assert.ok(twos > 50);
});
test('the paint uses these measures, and the game draws roofs with it', () => {
  for (const v of [GEAR.stair, GEAR.slat, GEAR.fan, GEAR.long, GEAR.door[0], GEAR.door[1]]) assert.ok(GEAR_GLSL.includes(v.toFixed(4)), String(v));
  const sh = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <color_fragment>' }; gearMaterial().onBeforeCompile(sh); assert.ok(sh.vertexShader.includes('instanceMatrix[1]') && sh.fragmentShader.includes('kGear(diffuseColor.rgb)'));
  const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'); assert.match(src, /gearMaterial\(\), 1\)/); assert.match(src, /q\.material = o\.material/);
});
