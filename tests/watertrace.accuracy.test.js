// Reflections followed over a map of the place (src/watertrace.js): the map holds what stands there, and a ray meets it where geometry says it must
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { TRACE, LONGER, TRACE_GLSL, traceMap, tracePlace, outlines, heightAt, follow } from '../src/watertrace.js';
import { setTrace, WATER } from '../src/water.js';
const run = (g) => { let r; do r = g.next(); while (!r.done); return r.value; }, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b} (to ${e})`);
const box = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];

test('the steps reach as far as it looks', () => { let s = TRACE.FIRST, t = 0; for (let i = 0; i < TRACE.STEPS; i++) { t += s; s *= LONGER; } near(t, TRACE.FAR, 0.01); });
test('a house over the water: the ray finds its wall where it is, up to its roof and no higher', () => {
  // (a step may start before the wall and end behind it: the place is somewhere on that step, and the steps grow)
  const wide = (t) => { let s = TRACE.FIRST, at = 0; while (at + s < t) { at += s; s *= LONGER; } return s; }, high = (x, z) => (z > 30 && z < 60 ? 15 : 0); let seen = 0;
  for (let up = 0.02; up < 1.2; up += 0.03) { const l = Math.hypot(1, up), r = [0, up / l, 1 / l], h = follow(high, [0, 0], r), wall = up * 30; if (wall < 11) { assert.ok(h, `${up}`); near(h.t * r[2], 30, wide(30 * l), 'the wall'); assert.ok(h.y <= 15.01); seen++; } else if (wall > 15.01) assert.equal(h, null, `over the roof at ${up}`); }
  assert.ok(seen > 10); assert.equal(follow(() => 0, [0, 0], [0, 0.1, 0.995]), null); assert.equal(follow(high, [0, 0], [0, 0.1, -0.995]), null, 'the other way there is nothing');
});
test('the map: how high a thing stands over the water, its color, trees, and nothing under the water', () => {
  const n = 64, half = 64, solid = new Float32Array(n * n), walls = new Float32Array(n * n * 3); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; solid[k] = i < 20 ? 8 : i < 40 ? 10.4 : 10; if (i >= 50 && j < 10) { solid[k] = 28; walls.set([0.5, 0.2, 0.1], k * 3); } }
  const px = run(traceMap({ solid, walls, n, half, ground: () => [0.1, 0.16, 0.04], trees: [{ x: -20, z: 20, r: 5, low: 13, top: 21 }] }, 10)), at = (x, z) => { const k = (Math.floor((z + half) / 2) * n + Math.floor((x + half) / 2)) * 4; return [...px.slice(k, k + 4)]; };
  assert.equal(at(-60, -60)[3], 0, 'the bed of the lake'); near(heightAt(at(45, -60)[3]), 18, 0.3); near(heightAt(at(0, 40)[3]), 0.4, 0.05); const c = at(45, -60).map((v) => (v / 255) ** 2); near(c[0], 0.5 * TRACE.PANES, 0.01); near(c[2], 0.1 * TRACE.PANES, 0.01); near((at(0, 40)[1] / 255) ** 2, 0.16, 0.01);
  const t = at(-20, 20); near(heightAt(t[3]), 11, 0.5, 'a crown'); assert.ok(t[1] > t[0] && t[1] > t[2]); assert.ok(heightAt(at(-20, 23.5)[3]) < 10.5 && heightAt(at(-20, 28)[3]) < 1);
});
test('a wing of a house narrower than a cell stands on the map, and a courtyard stays open', () => {
  const n = 32, half = 64, solid = new Float32Array(n * n), at = (x, z) => solid[Math.floor((z + half) / 4) * n + Math.floor((x + half) / 4)]; run(outlines(solid, [{ pts: box(-30.5, 1, -29.5, 40), top: 12 }, { pts: [...box(0, 0, 40, 40)], top: 9 }, { pts: box(50, 50, 60, 60), top: -1e9 }], n, half));
  for (let z = 2; z < 40; z += 3) assert.equal(at(-30, z), 12); assert.equal(at(20, 20), 9); assert.equal(at(-20, 20), 0); assert.equal(at(55, 55), 0);
  const u = new Float32Array(n * n); run(outlines(u, [{ pts: [{ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 40 }, { x: 30, z: 40 }, { x: 30, z: 10 }, { x: 10, z: 10 }, { x: 10, z: 40 }, { x: 0, z: 40 }], top: 9 }], n, half)); assert.equal(u[Math.floor((30 + half) / 4) * n + Math.floor((20 + half) / 4)], 0, 'inside the U');
});
test('a whole place, and how the shader gets it', () => {
  const m = run(tracePlace({ height: (x) => (x > 0 ? 3 : 0), half: 60, trees: [], ground: () => [0.3, 0.3, 0.3], buildings: [{ pts: box(20, 20, 30, 30), rgb: [0.4, 0.1, 0.1], top: 23 }] }, 1)); near(heightAt(Math.max(...m.px.filter((_, i) => i % 4 === 3))), 22, 0.4);
  setTrace(m); assert.equal(WATER.traceBox.value.x, 60); assert.equal(WATER.traceBox.value.z, 1); near(WATER.traceBox.value.w, 22, 0.4, 'the highest thing on it'); setTrace(null); assert.equal(WATER.traceBox.value.z, 0);
  assert.ok(TRACE_GLSL.includes(`i < ${TRACE.STEPS};`) && TRACE_GLSL.includes(`s *= ${LONGER.toFixed(5)}`) && TRACE_GLSL.includes(TRACE.SPAN.toFixed(5))); assert.equal((TRACE_GLSL.match(/{/g) || []).length, (TRACE_GLSL.match(/}/g) || []).length);
});
