// Shadows that soften with distance (src/penumbra.js): the edge of a shadow is as wide as the sun's disc makes it from that far,
// near things keep a sharp one, and the plain cases are settled with few looks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EDGE, LOOKS, MOST, PENUMBRA, edgeOf, floor, softShadow, withPenumbra } from '../src/penumbra.js';

let looks = 0;
// a wall whose edge is at x = 0, `d` metres off: it covers x < 0
const wall = (d, at) => (x, y, k) => { looks++; return d > k && at + x < 0 ? 0 : 1; };
const mean = (lit) => { let s = 0; const n = 64; for (let i = 0; i < n; i++) s += softShadow(lit, (i + 0.5) / n); return s / n; };
// where the light goes from a tenth to nine tenths
const widthOf = (d) => { let a = null, b = null; for (let x = -1; x <= 1; x += 0.004) { const v = mean(wall(d, x)); if (a === null && v > 0.1) a = x; if (b === null && v > 0.9) b = x; } return { wide: b - a, mid: (a + b) / 2 }; };

test('the edge is as wide as the distance makes it, and in the same place', () => {
  let was = 0; for (const d of [8, 16, 32, 55]) { const { wide, mid } = widthOf(d), want = edgeOf(d) * 1.37;      // (a disc: 10% to 90% is 0.687 of its width)
    assert.ok(wide > want * 0.7 && wide < want * 1.4, `${d} m: ${wide.toFixed(3)} for ${want.toFixed(3)}`); assert.ok(Math.abs(mid) < edgeOf(d) * 0.35, `${d} m: moved by ${mid.toFixed(3)}`); assert.ok(wide > was); was = wide; }
  const near = widthOf(1); assert.ok(near.wide < 0.09, `a curb: ${near.wide}`); assert.equal(edgeOf(500), edgeOf(EDGE.FAR));
});
test('darker all the way in, never past black or white', () => {
  for (const d of [1, 10, 40]) { let was = -1; for (let x = -1; x <= 1; x += 0.05) { const v = mean(wall(d, x)); assert.ok(v >= 0 && v <= 1); assert.ok(v >= was - 0.03, `${d} m at ${x}`); was = v; } assert.equal(mean(wall(d, -1)), 0); assert.equal(mean(wall(d, 1)), 1); }
});
test('a board\'s shadow stays sharp and black where a roof\'s edge runs over it', () => {
  const both = (at) => (x, y, k) => (k < 0.5 && Math.abs(at + x) < 0.1 ? 0 : k < 30 && x + 0.2 < 0 ? 0 : 1);
  assert.ok(mean(both(0)) < 0.05, 'under the board'); assert.ok(mean(both(0.4)) > 0.6, 'beside it');
});
test('no streak of sun between a near thing and a far one that are both dark: a wall, and what is seen through its window', () => {
  for (const [near, far] of [[2, 12], [1, 8], [3, 30], [0.6, 20], [4, 50]]) for (let at = -0.6; at <= 0.6; at += 0.02) {
    const both = (x, y, k) => (k < (at + x < 0 ? near : far) ? 0 : 1); assert.ok(mean(both) < 0.02, `${near} m and ${far} m, ${at.toFixed(2)} m from where they meet: ${mean(both)}`);
  }
  assert.equal(floor(5, 1, 0.2, 1), 5); assert.ok(floor(5, 0, 0.2, 1) < 0.4); assert.equal(floor(0.2, 0, 0.2, 9), 0.2); assert.ok(PENUMBRA.split('(kLow)').length - 1 === EDGE.SOFT);
});
test('a post in the soft edge of a roof\'s shadow: dark behind it, and the ground around it hardly darker than before', () => {
  const roof = (x) => (x < 0 ? 30 : 0); for (const at of [0.1, 0.2]) { const plain = (x, y, k) => (k < roof(at + x) ? 0 : 1), post = (x, y, k) => (k < Math.max(roof(at + x), Math.abs(x - 0.25) < 0.05 ? 1.5 : 0) ? 0 : 1); assert.ok(Math.abs(mean(plain) - mean(post)) < 0.02, `${at}`); }
});
test('out in the open and deep in the shade it takes no more looks than three does, and at an edge there is a limit', () => {
  for (const at of [-3, 3]) { looks = 0; softShadow(wall(30, at), 0.3); assert.equal(looks, LOOKS); } assert.equal(LOOKS, 5);
  for (let x = -0.6; x < 0.6; x += 0.01) for (const d of [1, 30]) { looks = 0; softShadow(wall(d, x), 0.7); assert.ok(looks <= MOST); }
});
test('flat ground under a low sun does not shade itself', () => {
  for (const elev of [6, 12, 30, 60]) { const cot = 1 / Math.tan(elev * Math.PI / 180), ground = (x, y, k) => (-y * cot > k + 0.1 ? 0 : 1); for (let i = 0; i < 40; i++) assert.ok(softShadow(ground, i / 40) > 0.99, `sun at ${elev}`); }
});
test('it goes in front of three\'s own, for a light that asks', () => {
  assert.ok(PENUMBRA.includes('shadowRadius < 0.0')); assert.throws(() => withPenumbra('float nothing;'));
  const own = 'float getShadow( sampler2DShadow a ) { if ( frustumTest ) { x } }', s = withPenumbra(own); assert.ok(s.endsWith('else if ( frustumTest ) { x } }'));
});

test('soft edges are the first thing a busy device lets go: only on High, and only while the picture is as sharp as the screen', async () => {
  const { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'), body = /softEdges\(\) (\{.*?\})  /.exec(src)[1], soft = new Function(body), { rungs } = await import('../src/perf.js'), { mixOf, pictureOf } = await import('../src/graphics.js');
  const on = (quality, rung) => { const S = { picture: pictureOf(typeof quality === 'string' ? { quality } : { mix: quality }, 3), rung, sun: { shadow: { radius: 0 } } }; soft.call(S); return S.sun.shadow.radius < 0; };
  assert.ok(on('high', null)); assert.ok(!on('medium', null) && !on('low', null)); const L = rungs({ w: 412, h: 915, dpr: 2.6 }).map((r) => on('high', r)); assert.ok(L[0] && !L.at(-1)); assert.equal(L.indexOf(false), L.lastIndexOf(true) + 1);
  // your own mix: full shadows without the glow, whose steps down know no glow either
  const own = { ...mixOf('medium'), shadows: 'full' }, M = rungs({ w: 412, h: 915, dpr: 2.6, cap: 1.5, post: false }).map((r) => on(own, r)); assert.ok(on(own, null) && M[0] && !M.at(-1)); assert.ok(!on({ ...own, shadows: 'soft' }, null));
});

test('blades and leaves take three\'s own shadow, with the same width, and nothing else changes', async () => {
  const { plainShadows } = await import('../src/penumbra.js'), T = await import('../vendor/three.module.min.js'), out = plainShadows('a\n#include <shadowmap_pars_fragment>\nb');
  assert.ok(!out.includes('shadowRadius < 0.0') && out.includes('abs( shadowRadius ) * texelSize') && out.startsWith('a\n') && out.endsWith('\nb')); assert.ok(T.ShaderChunk.shadowmap_pars_fragment.includes('shadowRadius < 0.0'), 'the walls keep the soft one');
});

test('blades and leaves take one look in the disc three takes five in, and walls turned away from the sun take none', async () => {
  const { facing, oneLook, plainShadows } = await import('../src/penumbra.js'), { afterSun, skin, lightThrough } = await import('../src/sss.js'), T = await import('../vendor/three.module.min.js'), looks = (s) => { const i = s.indexOf('float getShadow( sampler2DShadow'), a = s.indexOf('vec2 texelSize', i); return s.slice(a, s.indexOf('return mix', a)).split('texture( shadowMap').length - 1; };
  const own = T.ShaderChunk.shadowmap_pars_fragment, out = plainShadows('#include <shadowmap_pars_fragment>'); assert.equal(looks(own), 5); assert.equal(looks(out), 1); assert.throws(() => oneLook('x')); assert.throws(() => facing('x'));
  const L = T.ShaderChunk.lights_fragment_begin; assert.equal(L.split('directLight.direction ) > K_BACK').length, 2); assert.ok(L.indexOf('#define K_BACK 0.0') < L.indexOf('> K_BACK') && L.includes('#ifdef USE_CLEARCOAT\n#define K_BACK - 1.1'));
  // (light goes round into skin: it still asks behind the edge. A leaf lit from behind asks for itself)
  assert.ok(afterSun(skin('1.0')).startsWith('#define K_BACK - 1.1')); const leaf = lightThrough({ thin: '0.9', tint: 'vec3(1.0)' }); assert.ok(leaf.includes('getShadow') && !afterSun(leaf).startsWith('#define K_BACK - 1.1'));
});

test('on a wall under a high sun the looks spread along the wall, never up or down it, only a little on the ground, and not on a wall the sun meets head on', async () => {
  const { along } = await import('../src/penumbra.js'), at = ([xx, xy, yy], [x, y]) => [xx * x + xy * y, xy * x + yy * y], len = (v) => Math.hypot(...v);
  // a wall's normal seen from the light: the sun at elev, the wall turned by az from it
  const wall = (elev, az) => { const e = elev * Math.PI / 180, a = az * Math.PI / 180; return [Math.sin(a), -Math.sin(e) * Math.cos(a), Math.cos(e) * Math.cos(a)]; };
  let was = 0; for (const elev of [5, 40, 55, 65, 80]) {
    const n = wall(elev, 20), h = Math.hypot(n[0], n[1]), side = [-n[1] / h, n[0] / h], down = [n[0] / h, n[1] / h], m = along(n), k = len(at(m, side));
    assert.ok(Math.abs(len(at(m, down)) - 1) < 1e-9, `${elev}: up and down it stays as it was`); assert.ok(k >= was - 1e-9 && k <= EDGE.LONG + 1e-9, `${elev}: ${k}`); was = k;
    // along the wall means at the same depth: the step lies in the wall's own plane without going toward the light or away
    const [x, y] = at(m, side); assert.ok(Math.abs(x * n[0] + y * n[1]) < 1e-9, 'the depth there is the same');
  }
  assert.equal(was, EDGE.LONG); assert.deepEqual(along([0, 0, 1]).map((v) => +v.toFixed(9) + 0), [1, 0, 1]); { const g = along([0, 0.97, 0.26], 0.98), k = Math.max(...g); assert.ok(Math.abs(k - 1 - (EDGE.LONG - 1) * EDGE.FLAT) < 1e-6 && k < 2.6, `the ground under a low sun: ${k}, or a post's shadow is lost`); }
  assert.ok(PENUMBRA.includes('kLong * (')); const T = await import('../vendor/three.module.min.js'); assert.equal(T.ShaderChunk.shadowmap_pars_fragment.split('kLong * (').length - 1, EDGE.SHARP + 5, 'in the soft shadow and in three\'s own');
});
