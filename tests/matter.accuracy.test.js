// What things are made of (src/matter.js): the two numbers per stuff, on the right corners of each shape, and the chunk of shader that varies them near you
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { MATTER, WEAR, SMEAR, byInk, clothe, matter, matterful, ofParts, worn, wornOf } from '../src/matter.js';
import { bikeGeometry } from '../src/bikeview.js';
import { scooterGeometry } from '../src/scooterview.js';
import { dressMeshes } from '../src/dressview.js';
import { inkMatter } from '../src/closeup.js';
import { carShape, carMaterial, RIM_IS } from '../src/carview.js';
import { carGeometry } from '../src/render.js';

const near = (a, b, d, what) => assert.ok(Math.abs(a - b) <= d, `${what}: ${a}, not ${b}`);
const at = (g, i) => [g.attributes.aMatter.getX(i), g.attributes.aMatter.getY(i)], is = (g, i, kind) => { const [r, m] = at(g, i); return Math.abs(r - MATTER[kind][0]) < 0.003 && Math.abs(m - MATTER[kind][1]) < 0.003; };

test('only metal is metal: nothing that is not has a colored shine, and every number is one a surface can have', () => {
  const metal = new Set(['chrome', 'steel', 'track', 'aluminum', 'silver', 'galvanized']);
  for (const [k, [r, m, w]] of Object.entries(MATTER)) {
    assert.ok(r >= 0.05 && r <= 1 && w >= 0 && w <= 0.2, k); assert.equal(m > 0, metal.has(k), k);
    assert.ok(r + w <= 1.05 && r - w >= WEAR.LEAST - 0.03, `${k}: what is worn stays what it is`);
  }
  // in this order in the light: glass before chrome before paint before wood before cloth
  const order = ['glass', 'chrome', 'steel', 'paint', 'plastic', 'wood', 'rubber', 'cloth', 'knit']; for (let i = 1; i < order.length; i++) assert.ok(MATTER[order[i - 1]][0] < MATTER[order[i]][0], order[i]);
});

test('matter(): three\'s material with those numbers; what is asked for wins; what moves does not wear', () => {
  const a = matter('paint', { color: 0x2f4a36 }); const [rough, wear] = wornOf(a.roughness); near(rough, 0.42, 1e-9, 'paint'); near(wear, 0.12, 1e-9, 'its wear goes along in the same number'); assert.equal(a.metalness, 0); assert.equal(a.defines.STANDARD, '', 'what three put there stays');
  near(wornOf(matter('ply', { roughness: 0.62 }).roughness)[0], 0.62, 1e-9); assert.equal(matter('paint', {}, false).roughness, 0.42); assert.equal(matter('rubber').roughness, 0.9); assert.deepEqual(wornOf(1), [1, 0]); near(worn(worn(a, 0.1), 0.05).roughness, 10.42, 1e-9, 'said twice, the last counts');
  for (const k in MATTER) assert.deepEqual(matter(k).defines, { STANDARD: '' }, k + ': no program of its own');
  assert.throws(() => matter('cheese'), /no such matter/);
  const p = ofParts(worn(new THREE.MeshStandardMaterial(), 0.1)); assert.deepEqual(Object.keys(p.defines).sort(), ['KPARTS', 'STANDARD']);
});

test('byInk(): the same color darker or lighter is the same stuff, another color is not', () => {
  const of = byInk([[0.24, 0.12, 0.055, 'wood'], [0.36, 0.37, 0.39, 'steel']]);
  for (const k of [0.8, 1, 1.2]) { assert.equal(of(0.24 * k, 0.12 * k, 0.055 * k), 'wood'); assert.equal(of(0.36 * k, 0.37 * k, 0.39 * k), 'steel'); }
  assert.equal(of(0.42, 0.40, 0.36), null, 'stone is not steel'); assert.equal(of(0.012, 0.045, 0.16), null); assert.equal(of(0.036, 0.037, 0.039), null, 'nor is what is ten times as dark');
  assert.equal(inkMatter(0.035, 0.036, 0.04), 'iron'); assert.equal(inkMatter(0.36, 0.37, 0.39), 'galvanized'); assert.equal(inkMatter(0.05, 0.035, 0.025), 'soil');
});

test('a bicycle: rubber where the wheels touch the street, painted frame, bright bars, a leather saddle', () => {
  for (const fine of [true, false]) {
    const g = bikeGeometry(fine), P = g.attributes.position, own = g.attributes.aOwn, n = {}; for (let i = 0; i < P.count; i++) {
      const k = Object.keys(MATTER).find((q) => ['rubber', 'enamel', 'silver', 'leather', 'lens'].includes(q) && is(g, i, q)); assert.ok(k, `corner ${i}: ${at(g, i)}`); n[k] = (n[k] || 0) + 1;
      if (P.getY(i) < 0.01) assert.equal(k, 'rubber', 'on the street'); if (own.getX(i) > 0.5) assert.equal(k, 'enamel');
    }
    for (const k of ['rubber', 'enamel', 'silver', 'leather', 'lens']) assert.ok(n[k] >= 6, `${k}: ${n[k]}`);
  }
});

test('a scooter: rubber tires, a leather seat, its paint enamel, on every version of it', () => {
  const g0 = scooterGeometry(true, true); for (let g = g0; g; g = g.userData.far) {
    const P = g.attributes.position, own = g.attributes.aPaint, seen = new Set(); for (let i = 0; i < P.count; i++) { if (own.getX(i) > 0.5) assert.ok(is(g, i, 'enamel')); if (P.getY(i) < 0.01) assert.ok(is(g, i, 'rubber') || is(g, i, 'silver') || is(g, i, 'plastic'), `${P.getY(i)} ${at(g, i)}`); for (const k of ['rubber', 'leather', 'plastic', 'silver', 'lens']) if (is(g, i, k)) seen.add(k); }
    assert.ok(seen.has('rubber') && seen.has('leather') && seen.has('plastic'), [...seen].join());
  }
});

test('sidewalk things: planks are wood and bolts are not, mailboxes are painted all over, and what says nothing is 0', () => {
  const mat = new THREE.MeshStandardMaterial(), mesh = (t, k = 0.7) => dressMeshes([{ t, k, x: 0, z: 0, yaw: 0 }], () => 0, mat, 0, 1)[0].geometry;
  const b = mesh('bench'), C = b.attributes.color; let wood = 0; for (let i = 0; i < C.count; i++) { const brown = C.getX(i) > 1.8 * C.getY(i) && C.getX(i) > 0.1; if (brown) { assert.ok(is(b, i, 'wood'), at(b, i).join()); wood++; } else assert.ok(!is(b, i, 'wood')); } assert.ok(wood > 20);
  const m = mesh('mail'); for (let i = 0; i < m.attributes.color.count; i++) assert.ok(is(m, i, 'paint') || is(m, i, 'iron') || is(m, i, 'galvanized'), at(m, i).join());
  const g = clothe(new THREE.BoxGeometry(), (i) => (i % 2 ? 'steel' : null)); assert.deepEqual(at(g, 0), [0, 0]); assert.ok(is(g, 1, 'steel'));
});

test('a car\'s dark part tells rims from rubber, lamps and glass by color, on the good car and the plain ones', () => {
  const [lo, hi, grey] = RIM_IS, rim = (r, g, b) => { const t = Math.max(r, g, b); return t >= lo && t <= hi && t - Math.min(r, g, b) <= grey; };
  for (const [g, rims] of [[carShape().dark, true], [carGeometry(false).dark, true], [carGeometry(true).dark, false]]) {      // (Low's has none)
    const P = g.attributes.position, C = g.attributes.color, kinds = new Set(); let low = Infinity; for (let i = 0; i < P.count; i++) low = Math.min(low, P.getY(i));
    for (let i = 0; i < P.count; i++) { const c = [C.getX(i), C.getY(i), C.getZ(i)]; if (rim(...c)) kinds.add('rim'); else if (Math.max(...c) < lo) kinds.add('dark'); else kinds.add('lens'); if (P.getY(i) < low + 0.005) assert.ok(!rim(...c) && Math.max(...c) < lo, 'on the street: rubber'); }
    assert.ok(kinds.has('dark') && kinds.has('lens') && kinds.has('rim') === rims, [...kinds].join());
  }
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; carMaterial(new THREE.MeshStandardMaterial(), { value: new THREE.Vector2() }, true).onBeforeCompile(sh);
  const f = sh.fragmentShader; assert.ok(f.indexOf('float kGl') < f.indexOf('roughnessFactor = kGl') && f.indexOf('roughnessFactor = kGl') < f.indexOf('metalnessFactor = kRim'), 'in that order');
});

test('smears: as much up as down, never more than one, gone past 15 m, and long enough not to shimmer', () => {
  const [a, b, c] = WEAR.SIZE, S = (x, y, z) => { const q = [x * a, y * b, z * c]; return Math.sin(q[0] + 2.3 * Math.sin(q[1] * 1.7 + q[2])) * Math.sin(q[2] * 1.3 + 1.9 * Math.sin(q[0] * 0.9 + q[1] * 2.1)); };
  for (const k of ['2.3 * sin(q.y * 1.7 + q.z)', 'q.z * 1.3 + 1.9 * sin(q.x * 0.9 + q.y * 2.1)']) assert.ok(SMEAR.includes(k), 'the shader has the same');
  let sum = 0, sq = 0, n = 0, most = 0; for (let i = 0; i < 40000; i++) { const p = [(i * 0.37) % 23, (i * 0.0913) % 5, (i * 0.711) % 31], v = S(...p); sum += v; sq += v * v; n++; assert.ok(Math.abs(v) <= 1); most = Math.max(most, Math.abs(S(p[0] + 0.005, p[1], p[2]) - v)); }
  near(sum / n, 0, 0.05, 'the mean'); near(Math.sqrt(sq / n), 0.5, 0.1, 'how strong'); assert.ok(most < 0.25, `5 mm on: ${most}`);
  assert.ok(WEAR.NEAR[0] < WEAR.NEAR[1] && WEAR.NEAR[1] <= 15);
});

test('the chunks: nothing for a material that asks for nothing but metal without a sky, and no texture read anywhere', () => {
  const C = { uv_pars_vertex: 'A', uv_vertex: 'B', uv_pars_fragment: 'C', roughnessmap_fragment: 'D', metalnessmap_fragment: 'E' }, M = matterful(C);
  const plain = (s, on = []) => { const out = []; let skip = 0; for (const l of s.split('\n')) { if (/^#ifn?def/.test(l)) { const [w, k] = l.split(' '); if (skip || (w === '#ifdef') !== on.includes(k)) skip++; else out.push(''); if (!skip) continue; } else if (l.startsWith('#endif')) { if (skip) skip--; continue; } if (!skip && l.trim()) out.push(l); } return out.filter(Boolean).join('\n'); };
  for (const k in C) if (k !== 'roughnessmap_fragment') assert.equal(plain(M[k], ['USE_ENVMAP']), C[k], k);      // (a roughness under 2 has no wear in it: 0 is taken off, and nothing worked out)
  assert.match(plain(M.metalnessmap_fragment), /metalnessFactor \*= 0\.40/); assert.match(plain(M.roughnessmap_fragment, ['KPARTS']), /roughnessFactor = vMatter\.x/); assert.match(plain(M.roughnessmap_fragment), /floor\( roughness \* 0\.5 \)[^]*0\.01 \* kWorn[^]*kSmear/); assert.match(M.roughnessmap_pars_fragment, /float kSmear/);
  for (const k in M) assert.ok(!/texture|sampler/.test(M[k]), k);
  assert.ok(THREE.ShaderChunk.roughnessmap_fragment.includes('kWorn') && THREE.ShaderChunk.uv_vertex.includes('vMatter'), 'three has them');
});
