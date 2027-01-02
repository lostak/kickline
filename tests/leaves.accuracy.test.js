// Leaves on the trees near you (src/leaves.js): every tree is drawn as exactly one of the two, near or far, wherever
// you stand; a near tree is the same tree; the hand-over doesn't show; the paint stays as full when it shrinks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPRAY_CLEAR, SPRAY_RISE, SPRAYS, FORM, FORM_GLSL, formSeed, formed, LEAF_PX, LEAF_LEVELS, NEAR_MAX, CROWD, NEAR_U, REPICK, SWAP, BUSH, BUSH_MAX, BUSH_U, broadHull, broadShape, bushShape, formedSkin, RIM_OUT, PUFF, cover, leafLevels, nearest, paintLeaves, pineShape, plain, forkedTrunk, FORK, squared, SQUARE } from '../src/leaves.js';
import { HABITS } from '../src/habits.js';
import { treeShape } from '../src/species.js';
import { Scene3D, crownGeometry, foliageMaterial } from '../src/render.js';
import { Cells } from '../src/cells.js';
import { pineGeometry } from '../src/species.js';
import { dressTiles, dressMeshes } from '../src/dressview.js';
import * as THREE from '../vendor/three.module.min.js';

const build = (trees, quality = 'high', geo = {}) => { const L = new THREE.Group(), ctx = Object.assign(Object.create(Scene3D.prototype), { world: { height: () => 1 }, settings: { quality }, L }); ctx.buildTrees({ trees, ...geo }); return ctx; };
const cam = (x, z) => ({ position: new THREE.Vector3(x, 2, z), fov: 72 });
const M = new THREE.Matrix4();
// what the two shaders do with a tree at (x, z), seen from c: far crown drawn? leaves drawn?
const drawnFar = (x, z, c) => !(Math.hypot(x - c.position.x, z - c.position.z) < NEAR_U.value.x);
const spot = (x, z) => [Math.fround(x), Math.fround(z)];
const placed = (o) => Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, M); return spot(M.elements[12], M.elements[14]); });

test('the paint: a spray and a bough, neither thin nor solid, clear at the edges, as full at every size', () => {
  const L = leafLevels(paintLeaves()); assert.equal(L.length, LEAF_LEVELS); assert.equal(L[0].width, LEAF_PX * 2); assert.equal(L.at(-1).height, 1);
  for (const half of [0, 1]) { const full = cover(L[0].data, L[0].width, L[0].height, half); assert.ok(full > 0.3 && full < 0.65, `${half}: ${full}`); for (const l of L.slice(1, 6)) assert.ok(Math.abs(cover(l.data, l.width, l.height, half) - full) < 0.07, `${l.width}: ${cover(l.data, l.width, l.height, half)} not ${full}`); }
  for (let i = 0; i < LEAF_PX * 2; i++) for (const y of [0, LEAF_PX - 1]) assert.equal(L[0].data[(y * LEAF_PX * 2 + i) * 4 + 3], 0, 'no leaf cut off at the edge');
  assert.deepEqual(paintLeaves(64), paintLeaves(64), 'the same on every device');
});
test('the shapes: few triangles, leaves out to the crown and not past it, and grown in they are the far crown', () => {
  const pine = plain(pineGeometry(true)), lumps = new THREE.IcosahedronGeometry(1, 0), ico = plain(broadHull(lumps));
  for (const [far, shape] of [[pine, pineShape(pine)], [ico, broadShape(lumps, ico)]]) {
    const A = shape.attributes, n = A.position.count; assert.ok(n / 3 <= 330, `${n / 3} triangles`); assert.ok(A.aFol.count === n && A.aOff.count === n && A.normal.count === n);
    const core = far.attributes.position.count; let leaves = 0, wood = 0;
    for (let i = 0; i < n; i++) {
      const P = [A.position.getX(i), A.position.getY(i), A.position.getZ(i)], O = [A.aOff.getX(i), A.aOff.getY(i), A.aOff.getZ(i)], what = A.aFol.getZ(i), full = P.map((p, k) => p + O[k]);
      if (i < core) { assert.equal(what, 0); full.forEach((v, k) => assert.ok(Math.abs(v - far.attributes.position.getComponent(i, k)) < 1e-6, 'drawn back out, it is the far crown')); continue; }
      if (what > 0) { leaves++; assert.ok(Math.hypot(full[0], full[2]) < 1.6 && Math.abs(full[1]) < 1.6, String(full)); assert.ok(A.aFol.getX(i) >= 0 && A.aFol.getX(i) <= 1 && A.aFol.getY(i) >= 0 && A.aFol.getY(i) <= 1); } else { wood++; assert.equal(what, -1); }
    }
    assert.ok(leaves > 300); assert.equal(wood > 0, far === ico, 'a leafy tree shows its limbs');
    const half = shape === undefined ? 0 : far === ico ? [0, 0.5] : [0.5, 1]; for (let i = 0; i < n; i++) if (A.aFol.getZ(i) > 0) assert.ok(A.aFol.getX(i) >= half[0] && A.aFol.getX(i) <= half[1], 'its own half of the paint');
  }
});
test('no tuft of leaves floats beside a tree, on any tree, and the plain crown stays under them', () => {
  const lumps = crownGeometry(0, 3), far = broadHull(lumps), A = broadShape(lumps, far).attributes, core = far.attributes.position.count, cards = [];
  for (let i = core; i < A.position.count; i += 6) if (A.aFol.getZ(i) > 0) cards.push({ c: [0, 1, 2].map((k) => A.position.getComponent(i, k)), h: Math.hypot(...[0, 1, 2].map((k) => A.aOff.getComponent(i, k))) / Math.SQRT2 });
  assert.equal(cards.length, 60);
  for (let t = 0; t < 300; t++) { const s = formSeed(t * 13.7, t * 7.9), at = cards.map((q) => formed(q.c, s)); at.forEach((p, i) => { const gap = Math.min(...at.map((q, j) => (j === i ? 9 : Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / (cards[i].h + cards[j].h)))); assert.ok(gap < 0.78, `sprig ${i} stands ${gap.toFixed(2)} of the way off (it was 0.87 when they floated)`); }); }
  // nor stands out past the ones around it, which nothing hid from the side (0.53 of the crown's half-width when two hung in the air at Ballard)
  for (let t = 0; t < 400; t++) { const s = formSeed(t * 37.7 % 400 - 200, t * 91.3 % 400 - 200), at = cards.map((q) => formed(q.c, s)), l = at.map((p) => Math.hypot(...p)); at.forEach((p, i) => { const by = at.map((q, j) => [j === i ? -9 : (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / l[i] / l[j], l[j]]).sort((a, b) => b[0] - a[0]).slice(0, 5), over = l[i] - by.reduce((a, b) => a + b[1], 0) / 5; assert.ok(over < 0.32, `sprig ${i} stands out ${over.toFixed(2)}`); }); }
  for (let i = 0; i < core; i++) { const p = [0, 1, 2].map((k) => A.position.getComponent(i, k)), l = Math.hypot(...p) || 1, by = cards.map((q) => ({ R: Math.hypot(...q.c), a: (p[0] * q.c[0] + p[1] * q.c[1] + p[2] * q.c[2]) / l / Math.hypot(...q.c) })).sort((a, b) => b.a - a.a)[0]; assert.ok(l < by.R - SPRAY_CLEAR + 1e-6, 'a bare lump shows between the leaves'); }
});
test('from far off it is the same tree: one closed skin, just past the middles of its leaves, and it knows which way it faces', () => {
  const lumps = crownGeometry(0, 3), g = broadHull(lumps), P = g.attributes.position, N = g.attributes.normal, S = broadShape(lumps, g).attributes, v = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => a.map((c) => c / Math.hypot(...a));
  assert.equal(P.count, 240); const edges = new Map(), at = (i) => v(P, i).map((c) => c.toFixed(4)).join();
  for (let i = 0; i < P.count; i += 3) for (let k = 0; k < 3; k++) { const a = at(i + k), b = at(i + (k + 1) % 3); edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) || 0) + 1); }
  for (const [e, n] of edges) { assert.equal(n, 1); assert.ok(edges.has(e.split('|').reverse().join('|')), 'a hole in it'); }
  for (let i = 0; i < P.count; i++) assert.ok(dot(unit(v(P, i)), v(N, i)) > 0.6, 'faces out');
  // where the leaves are: each spray's middle is under the skin, and the skin no further out than a spray reaches
  const mids = []; for (let i = P.count; i < S.position.count; i += 6) if (S.aFol.getZ(i) > 0) mids.push(v(S.position, i));
  for (const m of mids) { const d = unit(m), ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(...d)), hit = new THREE.Vector3(); let R = 0; for (let i = 0; i < P.count; i += 3) if (ray.intersectTriangle(...[0, 1, 2].map((k) => new THREE.Vector3(...v(P, i + k))), false, hit)) R = Math.max(R, hit.length()); const over = R - Math.hypot(...m); assert.ok(over > 0.02 && over < PUFF + 0.2, `${over.toFixed(2)} over a spray`); }
  // the rim is where that says it is: against the real thing, a step to either side, in every form a tree takes
  let worst = 0, sum = 0, n = 0; for (let t = 0; t < 200; t++) { const s = formSeed(t * 13.7, t * 7.9); if (s[0] < 0.42 || s[0] > 0.45) { if (t % 4) continue; }
    for (let k = 0; k < 40; k++) { const y = 0.9 - k / 40 * 1.1, a = k * 2.4, q = Math.sqrt(1 - y * y), p = [Math.cos(a) * q, y, Math.sin(a) * q], x = unit([p[2], 0, -p[0]]), z = [p[1] * x[2] - p[2] * x[1], p[2] * x[0] - p[0] * x[2], p[0] * x[1] - p[1] * x[0]], e = 1e-3, step = (w) => { const f = formed(p.map((c, i) => c + w[i] * e), s), b = formed(p.map((c, i) => c - w[i] * e), s); return f.map((c, i) => c - b[i]); }, A = step(x), B = step(z); let r = unit([A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]); if (dot(r, p) < 0) r = r.map((c) => -c); const off = Math.acos(Math.min(1, dot(r, formedSkin(p, p, s)))) * 57.3; sum += off; n++; worst = Math.max(worst, off); } }
  assert.ok(sum / n < 14 && worst < 60, `${(sum / n).toFixed(1)} degrees off on average, ${worst.toFixed(0)} at most`);
});
const forest = (n, R) => Array.from({ length: n }, (_, i) => { const a = i * 2.39996, d = R * Math.sqrt((i + 0.5) / n); return { x: Math.cos(a) * d, z: Math.sin(a) * d, r: 2.2, sp: i % 3 ? 'broad' : 'pine' }; });
test('from anywhere, after any ride, each tree is drawn once: with leaves near you, plain past that', () => {
  const trees = forest(900, 260), c = build(trees), L = c.leaves; assert.ok(L); let picks = 0;
  for (let k = 0; k < 60; k++) {
    const at = cam(Math.cos(k / 9) * k * 3, Math.sin(k / 9) * k * 3); picks += L.update(at); const near = new Set(L.sets.flatMap(({ o }) => placed(o).filter(([x, z]) => !drawnFar(x, z, at))).map(String));
    for (const t of trees) { const d = Math.hypot(t.x - at.position.x, t.z - at.position.z); assert.equal(near.has(String(spot(t.x, t.z))), d < NEAR_U.value.x, `a tree ${d} m away, leaves begin at ${NEAR_U.value.x}`); }
    assert.equal(near.size, trees.filter((t) => !drawnFar(t.x, t.z, at)).length);
  }
  assert.equal(NEAR_U.value.x, SWAP.high); assert.ok(picks > 10 && picks <= 60); assert.ok(!L.update(cam(Math.cos(59 / 9) * 177 + REPICK - 1, Math.sin(59 / 9) * 177)), 'not chosen again for a few metres');
  // the same tree: its size, turn and colour
  const { o } = L.sets[0], from = c.L.children.filter((q) => q.name === 'crowns' && q.material.userData.foliage.kind === 'broad'); o.getMatrixAt(0, M); const col = [...o.instanceColor.array.slice(0, 3)];
  assert.ok(from.some((q) => { for (let i = 0; i < q.count; i++) if (q.instanceMatrix.array.subarray(i * 16, i * 16 + 16).every((v, k) => v === M.elements[k] || Math.fround(M.elements[k]) === v)) return [...q.instanceColor.array.slice(i * 3, i * 3 + 3)].join() === col.join(); return false; }));
});
test('a thick wood: never more than there is room for, and still nobody twice or missing', () => {
  const trees = forest(3000, 80).map((t) => ({ ...t, sp: 'broad' })), c = build(trees), at = cam(0, 0); c.leaves.update(at); const { o } = c.leaves.sets[0]; assert.equal(o.count, NEAR_MAX); assert.ok(NEAR_U.value.x > 5 && NEAR_U.value.x < SWAP.high);
  for (const p of [at, cam(REPICK - 0.1, 0), cam(-3, 3)]) { const near = new Set(placed(o).map(String)); for (const t of trees) if (!drawnFar(t.x, t.z, p)) assert.ok(near.has(String(spot(t.x, t.z))), 'left out of one, it is in the other'); }
});
test('never cut into pieces, moved off the path or drowned: the leaves go with the trees; low quality has none', () => {
  const trees = forest(6000, 100), c = build(trees), cells = new Cells(), at = cam(0, 0); c.leaves.update(at); const before = placed(c.leaves.sets[0].o).map(String).sort();
  while (cells.step(c.L)); assert.equal(cells.pieces, 0, 'inview.js sees to the trees'); assert.ok(!c.leaves.sets[0].o.userData.cut); c.leaves.stale(); c.leaves.update(at); assert.deepEqual(placed(c.leaves.sets[0].o).map(String).sort(), before);
  c.drownTrees((x) => x); assert.ok(c.leaves.update(at), 'chosen again at once'); for (const { o } of c.leaves.sets) for (const [x] of placed(o)) assert.ok(x <= -0.5 + 1e-3, 'none left standing in the water');
  c.addTrees = Scene3D.prototype.buildTrees; c.addTrees({ trees: [{ x: -1, z: 0.5, r: 2, sp: 'broad' }] }); assert.equal(c.L.children.filter((o) => o.name === 'leaves').length, 3, 'one set (two kinds of tree, and bushes), however often trees arrive'); c.leaves.update(at); assert.ok(placed(c.leaves.sets[0].o).some(([x, z]) => Math.abs(x + 1) < 0.01 && Math.abs(z - 0.5) < 0.01), 'a late tree too');
  NEAR_U.value.set(0, 0); assert.equal(build(trees, 'low').leaves, undefined); assert.ok(drawnFar(0, 0, at), 'and nothing is left out for them');
  assert.deepEqual(nearest([], 0, 0, 70), []);
});

test('bushes in planters and tubs: leaves over the plain one, where it stands, on the slope it stands on, only close by', () => {
  const ground = (x) => x * 0.1, items = [{ t: 'planter', x: 5, z: 2, yaw: 0.7, k: 0.3, up: 0.12 }, { t: 'tub', x: -8, z: 3, yaw: 0, k: 0.6 }, { t: 'bench', x: 0, z: 0, yaw: 0, k: 0.5 }, { t: 'planter', x: 60, z: 0, yaw: 0, k: 0.9 }];
  const bushes = []; dressMeshes(items, ground, new THREE.MeshBasicMaterial(), 0, 1, bushes); assert.equal(bushes.length, 4 + 2 + 4); assert.equal(dressTiles([items[2]], ground)[0].T.bushes.length, 0);
  // the leaves hold the plain bush: every corner of it is inside, and they reach little further
  const c = build([{ x: 30, z: 0, r: 2, sp: 'broad' }]); c.L.userData.bushes = bushes; c.leaves.stale(); c.leaves.update(cam(0, 0)); const B = c.leaves.bushes.o; assert.equal(B.count, 6, 'the far planter has none');
  assert.ok(Math.abs(BUSH_U.value.x - BUSH.high) < 1e-6 && BUSH_U.value.y < BUSH_U.value.x);
  const g = bushShape(), P = g.attributes.position, O = g.attributes.aOff, tub = dressTiles([items[1]], ground)[0].T; assert.ok(P.count / 3 <= 60, `${P.count / 3} triangles`);
  for (let i = 0; i < B.count; i++) {
    B.getMatrixAt(i, M); const at = new THREE.Vector3().setFromMatrixPosition(M), b = bushes.reduce((p, q) => (Math.hypot(q[0] - at.x, q[1] + q[3] * 0.72 - at.y, q[2] - at.z) < Math.hypot(p[0] - at.x, p[1] + p[3] * 0.72 - at.y, p[2] - at.z) ? q : p)); assert.ok(Math.hypot(b[0] - at.x, b[2] - at.z) < 1e-5);
    let lo = 1e9, hi = -1e9, out = 0; for (let j = 0; j < P.count; j++) { const v = new THREE.Vector3(P.getX(j) + O.getX(j), P.getY(j) + O.getY(j), P.getZ(j) + O.getZ(j)).applyMatrix4(M); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); out = Math.max(out, Math.hypot(v.x - at.x, v.z - at.z)); }
    assert.ok(hi > b[1] + b[3] * 1.45 && hi < b[1] + b[3] * 2.6, `top ${((hi - b[1]) / b[3]).toFixed(2)} r`); assert.ok(lo > b[1] - b[3] * 0.45, `foot ${((lo - b[1]) / b[3]).toFixed(2)} r`); assert.ok(out > b[3] && out < b[3] * 1.65, `${(out / b[3]).toFixed(2)} r wide`);
    for (const k of [0, 1, 2]) assert.ok(Math.abs(B.instanceColor.array[i * 3 + k] - b[4 + k]) < 1e-6, 'its own green');
  }
  assert.ok(bushes[4][1] > ground(-8) + 0.5 && Math.min(...tub.pos.filter((_, i) => i % 3 === 1)) < bushes[4][1]);
  // a street full of them: the nearest have leaves, and they begin where the last one still fits
  c.L.userData.bushes = Array.from({ length: 400 }, (_, i) => [((i % 20) - 10), 0, Math.floor(i / 20) - 10, 0.3, 0, 0.1, 0]); c.leaves.stale(); c.leaves.update(cam(0, 0)); assert.equal(B.count, BUSH_MAX); assert.ok(BUSH_U.value.x > 0 && BUSH_U.value.x < 6); BUSH_U.value.set(0, 0); NEAR_U.value.set(0, 0);
});

test('no two alike: some spread, some come to a point, all lumpy; still where they stood, about as big, on their trunks', () => {
  const dirs = Array.from({ length: 400 }, (_, i) => { const y = 1 - (i + 0.5) / 200, q = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * q, y, Math.sin(a) * q]; }), stands = Array.from({ length: 300 }, (_, i) => [(i * 37.7) % 400 - 200, (i * 91.3) % 400 - 200]);
  let spread = 0, point = 0, round = 0; const widths = [];
  for (const [x, z] of stands) {
    const s = formSeed(x, z), P = dirs.map((d) => formed(d, s)), at = (lo, hi) => { const q = P.filter((_, i) => dirs[i][1] > lo && dirs[i][1] < hi).map((p) => Math.hypot(p[0], p[2])); return q.reduce((a, b) => a + b, 0) / q.length; };
    assert.deepEqual(s, formSeed(x, z)); for (const p of P) assert.ok(Math.hypot(p[0], p[2]) < 1.75 && Math.abs(p[1]) < 1.75 && p.every(Number.isFinite), String(p));
    const low = at(-0.8, -0.3), high = at(0.3, 0.8), k = high / low; if (s[0] > 0.6) { assert.ok(k > 1.2, `a vase ${k}`); spread++; } else if (s[0] < 0.3) { assert.ok(k < 0.95, `a point ${k}`); point++; } else round++;
    const r = P.filter((_, i) => Math.abs(dirs[i][1]) < 0.3).map((p) => Math.hypot(p[0], p[2])); assert.ok(Math.max(...r) / Math.min(...r) > 1.25, 'boughs, not a ball'); widths.push(r.reduce((a, b) => a + b, 0) / r.length);
    assert.ok(Math.min(...P.map((p) => p[1])) < -0.45, 'down to where the trunk ends');
  }
  assert.ok(spread > 60 && point > 50 && round > 40, `${spread} ${point} ${round}`); const mean = widths.reduce((a, b) => a + b, 0) / widths.length; assert.ok(mean > 0.82 && mean < 1.1, `as much shade as before: ${mean}`);
});
test('both shaders do it the same way, to the crown and the leaves but not the wood; conifers and hedges keep their shape', () => {
  const src = (o) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }; foliageMaterial(o).onBeforeCompile(sh); return sh; }, near = src({ near: true }), far = src({});
  for (const sh of [near, far]) { assert.ok(sh.vertexShader.includes(FORM_GLSL)); assert.match(sh.vertexShader, /if \(aFol\.z > -0\.5\) objectNormal = kFormLight/); assert.equal(sh.uniforms.uForm.value, 1); assert.ok(sh.vertexShader.indexOf('vec3 kSd = ') < sh.vertexShader.search(/k(Formed|Puffed)\(transformed/)); assert.equal(sh.vertexShader.split('vec3 kIp = vec3(0.0)').length, 2); }
  assert.match(near.vertexShader, /aFol\.z < -0\.5 \? transformed/); for (const l of FORM.lump) for (const v of l) assert.ok(FORM_GLSL.includes(v.toFixed(3)), `${v}`);
  for (const kind of ['pine', 'bush']) assert.equal(src({ near: true, kind }).uniforms.uForm.value, 0, kind);
});

test('the leafy rim is cut at the edge of the crown, not in the hollows: no thin strand is left standing beyond a gap', () => {
  // walk over the crown from the middle of what you see to its outline: once the skin was thin enough to be cut away, is it whole again further out?
  const strands = (out) => {
    let n = 0, all = 0;
    for (let t = 0; t < 40; t++) for (let v = 0; v < 3; v++) for (let a = 0; a < 24; a++) {
      const s = formSeed(t * 7.3, t * 3.1), va = v * 2.1, V = [Math.cos(va), 0, Math.sin(va)], c = Math.cos(a * Math.PI / 12), q = Math.sin(a * Math.PI / 12), U = [-Math.sin(va) * c, q, Math.cos(va) * c]; let far = 0, cut = 0, bad = false;
      for (let k = 0; k <= 60; k++) {
        const w = k / 60 * 1.9, e = V.map((x, i) => x * Math.cos(w) + U[i] * Math.sin(w)), p = formed(e, s), r = p[0] * U[0] + p[1] * U[1] + p[2] * U[2]; if (r <= far) continue; far = r;
        const g = formedSkin(e, e, s).map((x, i) => x + out * e[i]), rim = (g[0] * V[0] + g[1] * V[1] + g[2] * V[2]) / Math.hypot(...g); if (rim < 0.25) cut = cut || r; else if (cut && rim > 0.4 && r > cut * 1.05) bad = true;
      }
      all++; if (bad) n++;
    }
    return n / all;
  };
  const before = strands(0), now = strands(RIM_OUT); assert.ok(before > 0.005, `the check sees them: ${before}`); assert.ok(now < before / 8, `${now} of ${before}`);
});

test('no spray stands off the crown like a wing: every corner of one stays within a hand or two of the sprays about it', () => {
  const g = broadShape(crownGeometry(0, 3)), F = g.attributes.aFol, P = g.attributes.position, O = g.attributes.aOff, mids = new Map(); let bent = 0;
  for (let i = 0; i < P.count; i++) if (F.getZ(i) === 1) mids.set([P.getX(i), P.getY(i), P.getZ(i)].map((v) => v.toFixed(4)).join(), [P.getX(i), P.getY(i), P.getZ(i)]);
  const M = [...mids.values()], len = (v) => Math.hypot(...v); assert.equal(M.length, SPRAYS);
  for (let i = 0; i < P.count; i++) {
    if (F.getZ(i) !== 1) continue; const p = [P.getX(i) + O.getX(i), P.getY(i) + O.getY(i), P.getZ(i) + O.getZ(i)], l = len(p), near = M.map((m) => ({ r: len(m), c: (m[0] * p[0] + m[1] * p[1] + m[2] * p[2]) / len(m) })).sort((a, b) => b.c - a.c).slice(0, 4), most = near.reduce((a, q) => a + q.r, 0) / 4 + SPRAY_RISE;
    assert.ok(l <= most + 1e-5, `${l.toFixed(3)} with ${most.toFixed(3)} about it`); if (l > most - 1e-5) bent++;
  }
  assert.ok(bent > 20, `only ${bent} corners were bent`);
});
test('only the trees in front of you wear their leaves, and none in the picture ever lacks them, however you turn, look up or down', () => {
  const trees = forest(700, 90).map((t) => ({ ...t, sp: 'broad' })), c = build(trees), L = c.leaves, F = new THREE.Frustum(), M = new THREE.Matrix4(), S = new THREE.Sphere(), o = L.sets[0].o; let drawn = 0, all = 0, n = 0, sorted = 0, was = -1;
  for (const [w, h, fov] of [[412, 915, 70], [915, 412, 60], [1280, 720, 50]]) {
    const C = new THREE.PerspectiveCamera(fov, w / h, 0.1, 900); L.stale();
    for (let k = 0; k < 240; k++) {
      const yaw = k * 0.041 * (1 + (k % 7 === 0)), pitch = 0.75 * Math.sin(k * 0.09); C.position.set(Math.sin(k * 0.02) * 12, 2.4, Math.cos(k * 0.013) * 9); C.lookAt(C.position.x + Math.sin(yaw) * Math.cos(pitch), 2.4 + Math.sin(pitch), C.position.z + Math.cos(yaw) * Math.cos(pitch)); C.updateMatrixWorld(true); L.update(C);
      F.setFromProjectionMatrix(M.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse)); const near = L.near[0], A = o.instanceMatrix.array, have = new Set(); for (let i = 0; i < o.count; i++) have.add(`${A[i * 16 + 12].toFixed(2)},${A[i * 16 + 14].toFixed(2)}`);
      for (const t of near) { const B = t.o.instanceMatrix.array, j = t.i * 16; S.center.set(B[j + 12], B[j + 13], B[j + 14]); S.radius = Math.max(B[j + 5], Math.hypot(B[j], B[j + 1], B[j + 2])) * 1.2; if (F.intersectsSphere(S)) assert.ok(have.has(`${B[j + 12].toFixed(2)},${B[j + 14].toFixed(2)}`), `${w}x${h}, frame ${k}: a tree in the picture has none`); }
      drawn += o.count; all += near.length; n++; if (o.instanceMatrix.version !== was) { was = o.instanceMatrix.version; sorted++; }
    }
  }
  assert.ok(drawn < all * 0.66, `${(drawn / all).toFixed(2)} of them drawn`); assert.ok(sorted < n * 0.45, `sorted out ${sorted} times in ${n} frames`); NEAR_U.value.set(0, 0);
});

test('a spruce shows no bare core near its top: from the side, a bough stands before all of it', () => {
  const g = pineShape(plain(pineGeometry(true))), P = g.attributes.position, O = g.attributes.aOff, F = g.attributes.aFol, at = (i) => new THREE.Vector3(P.getX(i) + O.getX(i), P.getY(i) + O.getY(i), P.getZ(i) + O.getZ(i)), ray = new THREE.Ray(), hit = new THREE.Vector3(), cards = [];
  for (let i = 0; i < P.count; i += 3) if (F.getZ(i) === 1) cards.push([at(i), at(i + 1), at(i + 2)]); assert.ok(cards.length > 80);
  const bare = (y0, y1) => { let n = 0, open = 0; for (let a = 0; a < 24; a++) for (let y = y0; y <= y1; y += 0.02) { const t = a / 24 * Math.PI * 2; ray.origin.set(Math.cos(t) * 3, y, Math.sin(t) * 3); ray.direction.set(-Math.cos(t), 0, -Math.sin(t)); n++; if (!cards.some(([p, q, r]) => ray.intersectTriangle(p, q, r, false, hit) && hit.distanceTo(ray.origin) < 2.98)) open++; } return open / n; };
  assert.equal(bare(0.4, 0.85), 0, 'near the top (three dark holes there before)'); assert.equal(bare(-0.6, 0.4), 0, 'below');
});

test('in a wood the leaves begin nearer, never nearer than a set share of the way; along a street they begin where they did', () => {
  const run = (n, half) => { const c = build(forest(n, half).map((t) => ({ ...t, sp: 'broad' }))), at = cam(0, 0); c.leaves.update(at); return { c, begin: NEAR_U.value.x, full: NEAR_U.value.y, near: c.leaves.near.flat() }; };
  const street = run(110, 100); assert.ok(street.near.length <= CROWD.trees, `${street.near.length}`); assert.equal(street.begin, SWAP.high);
  const wood = run(420, 100); assert.ok(wood.begin < SWAP.high && wood.begin >= SWAP.high * CROWD.least - 1e-9, `${wood.begin}`); assert.ok(Math.abs(wood.full - wood.begin * 0.6) < 1e-9); assert.ok(wood.near.every((t) => t.d < wood.begin + REPICK), 'none handed over that is not drawn');
  // every tree that near has its leaves
  const all = nearest(wood.c.leaves.crowns('broad'), 0, 0, wood.begin + REPICK, 1e4); assert.equal(wood.near.length, all.length); assert.ok(all.length >= CROWD.trees);
});
test('a leafy tree parts into boughs that end in its crown; every face of it looks outward and nothing gapes', () => {
  for (const [n, boughs, most] of [[7, 4, 120], [5, 3, 48]]) {
    const g = forkedTrunk(n, boughs), P = g.attributes.position, N = g.attributes.normal, F = g.attributes.aFol, v = (A, i) => [A.getX(i), A.getY(i), A.getZ(i)]; let top = 0, low = 9; assert.ok(P.count / 3 <= most, `${P.count / 3} triangles`);
    for (let t = 0; t < P.count; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => v(P, t + k)), u = b.map((q, i) => q - a[i]), w = c.map((q, i) => q - a[i]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], m = v(N, t); assert.ok(x[0] * m[0] + x[1] * m[1] + x[2] * m[2] > 0, 'outward'); }
    for (let i = 0; i < P.count; i++) { const [x, y, z] = v(P, i), r = Math.hypot(x, z); top = Math.max(top, y); low = Math.min(low, y); assert.equal(F.getZ(i), -1); if (y < FORK - 0.06) assert.ok(r < 0.25, 'one trunk below'); assert.ok(r < 0.85, `${r}`); }
    assert.ok(low === 0 && Math.abs(top - 1) < 0.06, `${low} ${top}`);
    // cut across halfway up the boughs there are as many as it has, and the leader
    const rings = new Set(); for (let i = 0; i < P.count; i++) { const [x, y, z] = v(P, i); if (y > 0.78) rings.add(Math.hypot(x, z) < 0.12 ? 'lead' : (Math.round(Math.atan2(z, x) / (2 * Math.PI) * boughs) + boughs) % boughs); } assert.equal(rings.size, boughs + 1, `${[...rings]}`);
    // inside the crown: a trunk's measure times the trunk of any tree is less than how far its crown goes
    for (const name of Object.keys(HABITS)) for (const cr of [1.6, 2.4, 5]) { const S = treeShape('broad', cr, [0.5, 0.5, 0.5, 0.5], null, name); assert.ok(0.78 * S.trunk < S.w * 1.02, `${name} ${cr}: boughs ${(0.78 * S.trunk).toFixed(2)} m out, leaves ${S.w.toFixed(2)}`); }
  }
});
test('leaves of a tall narrow tree are as long as they are wide', () => {
  for (const [w, h] of [[2, 2], [1.2, 4], [3, 5], [4, 2.4]]) { const o = squared([0.3, 0.3, 0], [w, h]), a = o[0] * w, b = o[1] * h; assert.ok(Math.abs(a - b) < 1e-9, `${w} x ${h}`); assert.ok(a / (0.3 * Math.sqrt(w * h)) > 0.7 && a / (0.3 * Math.sqrt(w * h)) < 1.3, 'about as big'); }
  assert.ok(FORM_GLSL.includes(`clamp(sqrt(w.y / w.x), ${SQUARE[0].toFixed(3)}, ${SQUARE[1].toFixed(3)})`));
});
