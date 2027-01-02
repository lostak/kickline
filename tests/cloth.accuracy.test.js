// The rider's clothes (src/cloth.js): folds where you bend, on the side that closes, on the limb they belong to
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { CLOTH, HEIGHT, bentTo, clothInto, drape } from '../src/cloth.js';
import { PIECE, PIECES, newBends, plainInto, wornBy } from '../src/outfit.js';
import { riderGeo } from '../src/rider.js';
import { buildSkater } from '../src/render.js';
import { fuse } from '../src/fuse.js';

// the shader's own lines, run here: they are written with floats and plain statements only
const heightOf = (() => {
  const js = HEIGHT.replace(/float (\w+)\( ([^)]*) \) \{/g, (_, n, a) => `const ${n} = (${a.replace(/float /g, '')}) => {`).replace(/float (\w+) =/g, 'let $1 =').replace(/^}$/gm, '};').replace(/; }$/gm, '; };');
  const f = new Function('sin', 'sqrt', 'exp', 'min', 'max', 'clamp', `${js}\nreturn kHeight;`)(Math.sin, Math.sqrt, Math.exp, Math.min, Math.max, (v, a, b) => Math.min(b, Math.max(a, v)));
  return (i, x, y, z, b = [0, 0, 0, 0]) => f(i, x, y, z, ...b);
})();
// how wrinkled a stretch of a limb is, on one side: the spread of the height, in mm
const wrinkled = (i, at, a, r, y0, y1, b) => { const h = []; for (let k = 0; k <= 200; k++) h.push(heightOf(i, r * Math.cos(a) + at[0], y0 + (y1 - y0) * k / 200, r * Math.sin(a) + at[1], b) * 1000); return Math.max(...h) - Math.min(...h); };
const near = (a, b, d, what) => assert.ok(Math.abs(a - b) <= d, `${what}: ${a}, not ${b}`);

test('bentTo(): how far a joint is closed and to which side, in the upper limb and in the lower one', () => {
  const q = new THREE.Quaternion(); assert.deepEqual(bentTo(q, false).map(Math.abs), [0, 0]);
  // a forearm (hanging down -y) lifted forward (+x) by a turn about z
  q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), 1.0); let [x, z] = bentTo(q, false); near(x, 1 / CLOTH.FULL, 1e-9, 'the upper arm: closes in front'); near(z, 0, 1e-9, 'and not beside');
  [x, z] = bentTo(q, true); near(x, 1 / CLOTH.FULL, 1e-9, 'the forearm: in front too'); near(z, 0, 1e-9, 'not beside');
  // a knee: the shin goes back (-x)
  q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -1.5); [x] = bentTo(q, false); near(x, -1.5 / CLOTH.FULL, 1e-9, 'behind the knee'); [x] = bentTo(q, true); near(x, -1.5 / CLOTH.FULL, 1e-9, 'behind, on the shin');
  q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.9); [x, z] = bentTo(q, false); near(x, 0, 1e-9, 'sideways'); near(Math.abs(z), 0.6, 1e-9, 'sideways');
  q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), 3.0); assert.ok(Math.hypot(...bentTo(q, false)) <= CLOTH.MOST + 1e-9); q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.3); near(bentTo(q, false, 0.3)[0], 0, 1e-9, 'within the slack nothing folds');
  q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 2); near(Math.hypot(...bentTo(q, false)), 0, 1e-6, 'a limb turned about itself is not bent');
});

test('folds: deeper the more it is bent, on the closed side, near the joint, and nowhere out of the cloth', () => {
  const knee = (b) => wrinkled(PIECE.thigh, [0, 0], Math.PI, 0.075, -0.4, -0.33, [0, 0, -b, 0]), still = knee(0);
  let was = still; for (const b of [0.3, 0.6, 0.9, 1.2]) { const w = knee(b); assert.ok(w > was + 0.8, `bent ${b}: ${w.toFixed(1)} mm after ${was.toFixed(1)}`); was = w; } assert.ok(was < 16, 'but never a canyon');
  assert.ok(knee(1) > 1.6 * wrinkled(PIECE.thigh, [0, 0], 0, 0.075, -0.4, -0.33, [0, 0, -1, 0]), 'behind the knee more than on the kneecap');
  near(wrinkled(PIECE.thigh, [0, 0], Math.PI, 0.085, -0.16, -0.12, [0, 0, -1, 0]), wrinkled(PIECE.thigh, [0, 0], Math.PI, 0.085, -0.16, -0.12), 0.35, 'half a thigh away nothing happens');
  const elbow = (b) => wrinkled(PIECE.fore, [0, 0], 0, 0.055, -0.07, 0, [b, 0, 0, 0]); assert.ok(elbow(1) > elbow(0) + 2);
  // above the cuff cloth stacks up, in the middle of the shin less
  assert.ok(wrinkled(PIECE.shin, [0, 0], 0.4, 0.07, -0.33, -0.24) > 1.4 * wrinkled(PIECE.shin, [0, 0], 0.4, 0.07, -0.18, -0.09));
  let low = 0; for (let i = 1; i < PIECE.PLAIN; i++) for (let k = 0; k < 3000; k++) {
    const a = k * 2.399, y = i === PIECE.torso ? 0.6 * (k / 3000) : i === PIECE.shoe ? 0.02 + 0.07 * (k / 3000) : 0.1 - 0.55 * (k / 3000), r = i === PIECE.torso ? 0.18 : 0.07, b = [Math.cos(k), Math.sin(k), Math.cos(k * 1.7), Math.sin(k * 1.7)].map((v) => v * CLOTH.MOST), h = heightOf(i, r * Math.cos(a), y, r * Math.sin(a), i === PIECE.torso ? [1, 1, b[2], b[3]] : b);
    assert.ok(Number.isFinite(h) && h < 0.0022, `piece ${i} sticks out ${h}`); low = Math.min(low, h);
  } assert.ok(low > -0.045 && low < -0.008, `the deepest of all: ${low}`);
});

test('a fold stays whole round the limb: no seam where the angle starts again', () => {
  for (const i of [1, 3, 5, 7, 9]) for (let k = 0; k < 60; k++) { const r = i === 5 ? 0.18 : 0.06, y = i === 5 ? k / 110 : -k / 160, e = 1e-5, b = i === 5 ? [0.5, 0.5, 0.8, 0.1] : [0.7, 0.2, -0.8, 0.3]; near(heightOf(i, -r, y, e, b), heightOf(i, -r, y, -e, b), 2e-5, `piece ${i} behind`); near(heightOf(i, r, y, e, b), heightOf(i, r, y, -e, b), 2e-5, `piece ${i} in front`); }
});

test('every corner knows its piece and its place on it, loose and as one mesh', () => {
  const g = riderGeo.shin(), w = wornBy(g, PIECE.shin); assert.equal(wornBy(g, PIECE.shin), w, 'made once'); assert.equal(w.attributes.position, g.attributes.position, 'the shape is shared'); assert.equal(g.attributes.aCloth, undefined);
  for (const i of [0, 7, 40]) { near(w.attributes.aCloth.getX(i), PIECE.shin, 0, 'piece'); near(w.attributes.aCloth.getZ(i), g.attributes.position.getY(i), 1e-7, 'y'); }
  const sk = buildSkater({ fine: true }), want = new Map(); let n = 0; sk.root.traverse((o) => { if (o.isMesh) { const c = o.geometry.attributes.aCloth, k = c ? c.getX(0) : 0; want.set(k, (want.get(k) || 0) + o.geometry.attributes.position.count); n += o.geometry.attributes.position.count; } });
  for (const k of ['arm', 'fore', 'thigh', 'shin']) for (const s of [0, 1]) assert.ok(want.has(PIECE[k] + s), `${k} ${s}`); for (const k of ['torso', 'seat', 'beanie', 'cap', 'shoe', 'PLAIN']) assert.ok(want.has(PIECE[k]), k);
  const r = fuse(sk.root), c = r.meshes[0].geometry.attributes.aCloth, got = new Map(); assert.equal(c.count, n); for (let i = 0; i < n; i++) { const k = c.getX(i); got.set(k, (got.get(k) || 0) + 1); } assert.deepEqual([...got].sort((a, b) => a[0] - b[0]), [...want].sort((a, b) => a[0] - b[0]));
});

test('drape(): a posed rider tells every piece of its own joints', () => {
  const sk = buildSkater({ fine: true }), { legs, arms, torso } = sk.parts, B = newBends(), Z = new THREE.Vector3(0, 0, 1);
  for (const A of arms) { A.rotation.set(0, 0, 0); A.userData.elbow.rotation.set(0, 0, 0); } for (const L of legs) { L.hip.rotation.set(0, 0, 0); L.knee.rotation.set(0, 0, 0); } torso.rotation.set(0, 0, 0);
  drape(B, sk.parts); for (const v of B.value) near(v.length(), 0, 1e-9, 'standing straight');
  legs[1].knee.quaternion.setFromAxisAngle(Z, -1.2); arms[0].userData.elbow.quaternion.setFromAxisAngle(Z, 0.9); drape(B, sk.parts);
  near(B.value[PIECE.thigh + 1].z, -1.2 / CLOTH.FULL, 1e-9, 'the thigh, low'); near(B.value[PIECE.shin + 1].x, -1.2 / CLOTH.FULL, 1e-9, 'the shin, high'); near(B.value[PIECE.arm].z, 0.9 / CLOTH.FULL, 1e-9, 'the arm, low'); near(B.value[PIECE.fore].x, 0.9 / CLOTH.FULL, 1e-9, 'the forearm, high');
  for (const i of [PIECE.thigh, PIECE.shin, PIECE.arm + 1, PIECE.fore + 1, PIECE.torso]) near(B.value[i].length(), 0, 1e-9, 'the other side is straight');
  for (const L of legs) L.hip.quaternion.setFromAxisAngle(Z, 1.3); drape(B, sk.parts); near(B.value[PIECE.torso].z, 1.15 / CLOTH.FULL, 1e-9, 'sitting folds the belly, in front'); near(B.value[PIECE.thigh].x, 1.15 / CLOTH.FULL, 1e-9, 'and the top of the thigh');
  torso.quaternion.setFromAxisAngle(Z, 1.3); drape(B, sk.parts); near(B.value[PIECE.torso].length(), 0, 1e-6, 'lying along the legs it is straight again');
});

test('the program: skin keeps its picture, cloth has none; plain clothes carry nothing of it; every piece has a place in the list', () => {
  const src = () => ({ uniforms: {}, vertexShader: '#include <uv_vertex>', fragmentShader: '#include <map_fragment>\n#include <normal_fragment_maps>' });
  const a = src(), b = src(), B = newBends(); clothInto(a, B); plainInto(b);
  for (const s of [a, b]) { assert.match(s.fragmentShader, /if \( kPiece < 0\.5 \) \{\s*#include <map_fragment>\s*\}/); assert.match(s.vertexShader, /vCloth = aCloth/); }
  assert.equal(a.uniforms.uBends, B); assert.ok(a.fragmentShader.includes('kHeight(')); assert.ok(!b.fragmentShader.includes('kHeight') && !b.uniforms.uBends && b.fragmentShader.length < 300);
  assert.equal(B.value.length, PIECES); assert.ok(Object.values(PIECE).every((p) => p > 0 && p < PIECES)); assert.equal(new Set(Object.values(PIECE)).size, Object.keys(PIECE).length);
  const sk = buildSkater(), keys = () => { const k = new Set(); sk.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.customProgramCacheKey() === 'skin' || m.customProgramCacheKey() === 'cloth') k.add(m.customProgramCacheKey()); }); return [...k]; };
  assert.deepEqual(keys(), ['skin'], 'you start in the plain ones'); const t = sk.root.userData.trial(); assert.equal(t.customProgramCacheKey(), 'cloth'); sk.root.userData.weave(); assert.deepEqual(keys(), ['cloth']);
});
