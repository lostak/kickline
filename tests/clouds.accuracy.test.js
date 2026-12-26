// The painted clouds (src/clouds.js): they are where the sky would have worked them out, all the way to the horizon, for
// as long as they drift, and are painted again just in time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOUD_GLSL, Clouds, DRIFT, EDGE, HALF, ROOM, SIZE, due } from '../src/clouds.js';

const at = (time) => ({ x: time * DRIFT[0], y: time * DRIFT[1], z: 1 });
test('whatever way you look, the place in the picture is inside it, from one painting to the next', () => {
  for (const start of [0, 777, 86400]) { const a = at(start); let t = start; while (!due(a, t)) { for (let i = 0; i < 24; i++) for (const y of [0.0001, 0.02, 0.3, 0.9]) { const w = i / 24 * Math.PI * 2, r = Math.sqrt(1 - y * y), uv = [Math.cos(w), Math.sin(w)].map((c, k) => c * r / (y + 0.12) * 0.9 + t * DRIFT[k]), q = [(uv[0] - a.x) / (2 * HALF) + 0.5, (uv[1] - a.y) / (2 * HALF) + 0.5]; assert.ok(q.every((v) => v > 0 && v < 1), `${q} at ${t}`); } t += 20; } assert.ok(t - start > 300, `painted again after ${t - start} s`); }
});
test('not painted yet: to be painted; in a new place too', () => { assert.ok(due({ x: 0, y: 0, z: 0 }, 5)); assert.ok(!due(at(5), 5)); assert.ok(Math.abs(EDGE + ROOM - HALF) < 1e-9); });
test('the sky and the painting use the very same noise, and the sky does without the painting', () => {
  const c = new Clouds(SIZE.low), f = /float fbm\(vec2 p\)\{.*?return s; \}/.exec(CLOUD_GLSL)[0]; assert.ok(c.mat.fragmentShader.includes(f)); assert.ok(/if \(uCloudsAt\.z > 0\.0\) return textureLod.*return fbm\(uv\)/.test(CLOUD_GLSL)); assert.ok(CLOUD_GLSL.includes((2 * HALF).toFixed(4)) && c.mat.fragmentShader.includes(HALF.toFixed(4)));
  const u = { time: { value: 100 }, uClouds: { value: null }, uCloudsAt: { value: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } } } }, did = [], R = { getRenderTarget: () => 'screen', setRenderTarget: (t) => did.push(t), render: () => did.push('draw') };
  c.paint(R, u); assert.equal(u.uCloudsAt.value.z, 0, 'nothing to see before its shader is there'); c.ready = true; did.length = 0; c.paint(R, u); assert.deepEqual(did, [c.target, 'draw', 'screen']); assert.equal(u.uClouds.value, c.target.texture); assert.deepEqual([u.uCloudsAt.value.x, u.uCloudsAt.value.y, u.uCloudsAt.value.z], [0.4, 0.2, 1]);
});
