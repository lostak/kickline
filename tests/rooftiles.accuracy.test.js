// Pitched roofs are covered the way they are in that part of the world, or as the map says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { COVER, ROOFED, colorOf, coverOf, covered } from '../src/rooftiles.js';
import { ROOFS, layOf, roofingOn } from '../src/roofing.js';
import { BUILT, climateOf } from '../src/region.js';

const IDS = Array.from({ length: 3000 }, (_, i) => 100000000 + i * 7919), share = (climate) => { const n = {}; for (const id of IDS) { const { kind } = coverOf({ id }, climate); n[kind] = (n[kind] || 0) + 1 / IDS.length; } return n; };
test('every region has roofs of its own: tiles in Barcelona and Rio, slate in Bristol, shingles in Ohio, iron in Addis Ababa', () => {
  for (const k of Object.keys(BUILT)) { assert.ok(ROOFED[k], k); let was = 0; for (const [kind, colors, to] of ROOFED[k]) { assert.ok(kind in COVER && colors.length && to > was, k); was = to; } assert.equal(was, 1, k); }
  const at = (lat, lon) => share(climateOf(lat, lon)); assert.ok(at(41.38, 2.17).tile > 0.9); assert.ok(at(-22.86, -43.34).tile > 0.35 && at(-22.86, -43.34).metal > 0.4); assert.ok(at(51.44, -2.6).slate > 0.4); assert.ok(at(40, -83).shingle > 0.85); assert.ok(at(9, 38.75).metal > 0.1); assert.ok(at(35.68, 139.7).tile > 0.5 && at(35.68, 139.7).slate > 0.25);
  assert.deepEqual(share('city'), { shingle: share('city').shingle }, 'the app\'s own town keeps its shingles');
  for (const k in ROOFED) for (const [kind, , to] of ROOFED[k]) { const before = ROOFED[k].filter((r) => r[2] < to).reduce((m, r) => Math.max(m, r[2]), 0); void kind; assert.ok(to - before > 0.02, 'a kind nobody would ever see'); }
});
test('clay is red, slate gray and no roof is black or brighter than its walls; the same house has the same roof every time', () => {
  for (const k in ROOFED) for (const id of IDS.slice(0, 400)) { const a = coverOf({ id }, k), [r, g, b] = a.col, l = 0.3 * r + 0.6 * g + 0.1 * b; assert.deepEqual(a, coverOf({ id }, k)); assert.ok(l > 0.04 && l < 0.5, `${k} ${a.kind} ${l}`); if (a.kind === 'tile' && k !== 'asia' && k !== 'japan' && k !== 'nordic') assert.ok(r > 1.8 * b, 'clay'); if (a.kind === 'slate') assert.ok(Math.max(r, g, b) < 1.7 * Math.min(r, g, b), 'slate'); }
  assert.ok(new Set(IDS.slice(0, 200).map((id) => coverOf({ id }, 'med').col.join())).size >= 6, 'not one red for a whole town');
});
test('what the map says of a roof goes first', () => {
  assert.equal(coverOf({ id: 5, cover: 'slate' }, 'med').kind, 'slate'); assert.equal(coverOf({ id: 5, cover: 'roof_tiles' }, 'mixed').kind, 'tile'); assert.deepEqual(coverOf({ id: 5, cover: 'grass' }, 'med'), coverOf({ id: 5 }, 'med'));
  const gray = coverOf({ id: 5, roofColor: '#808080' }, 'med').col; assert.ok(Math.abs(gray[0] - 0.2159) < 1e-3 && gray[0] === gray[2]); assert.equal(colorOf('dark_grey'), colorOf('darkgray')); assert.equal(colorOf('DDD8B9'), '#ddd8b9'); assert.equal(colorOf('#fa0'), '#ffaa00'); assert.equal(colorOf('nice'), null); assert.equal(colorOf(null), null);
  const place = readFileSync(new URL('../src/place.js', import.meta.url), 'utf8'); assert.match(place, /cover: t\['roof:material'\]/); assert.match(place, /roofColor: t\['roof:colour'\]/);
});
test('the shader gets the kind with the way a roof lies, and reads the same one back', () => {
  for (const [kind, n] of Object.entries(COVER)) for (const seed of [0, 0.4, 0.99999]) { const l = covered([0.6, 0.8, seed], kind); assert.equal(Math.floor(Math.fround(l[2])), n); assert.deepEqual(l.slice(0, 2), [0.6, 0.8]); }
  assert.equal(Math.floor(layOf([{ x: 0, z: 0 }, { x: 9, z: 0 }, { x: 9, z: 5 }, { x: 0, z: 5 }])[2]), COVER.shingle, 'one that says nothing has shingles');
  const m = roofingOn(new THREE.MeshStandardMaterial({ vertexColors: true })), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh); const f = sh.fragmentShader;
  assert.match(f, /float kKind = floor\(vLay\.z\)/); assert.equal(f.split('{').length, f.split('}').length); assert.doesNotMatch(f, /NaN|undefined/); assert.ok(ROOFS.tile[1] < ROOFS.tile[0] && ROOFS.sheet2[2] < 0.25);
  // the ribs average out to nothing where they get too small to see, so a far roof keeps its color
  assert.match(f, /sin\(kRib \* 6\.2832\) \* clamp\([\d.]+ \/ kPw\.y, 0\.0, 1\.0\)/);
});
