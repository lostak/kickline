// Which tree stands where, and how it stands (src/species.js), and what buildTrees makes of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { speciesOf, treeHeight, treeMix, treeKind, STREET_PINE, treeShape, palmGeometry, pineGeometry } from '../src/species.js';
import { Scene3D } from '../src/render.js';
import * as THREE from '../vendor/three.module.min.js';

test('kinds from the map: palms, conifers and leafy trees by genus, species or leaf type', () => {
  for (const [t, k] of [[{ species: 'Washingtonia robusta' }, 'palm'], [{ genus: 'Phoenix' }, 'palm'], [{ 'species:en': 'Mexican Fan Palm' }, 'palm'], [{ species: 'Pinus sylvestris' }, 'pine'], [{ leaf_type: 'needleleaved' }, 'pine'], [{ genus: 'Cupressus' }, 'pine'],
    [{ species: 'Platanus × hispanica' }, 'broad'], [{ genus: 'Tilia', leaf_type: 'broadleaved' }, 'broad'], [{ species: 'Abelia grandiflora' }, 'broad'], [{ genus: 'Carpinus' }, 'broad'], [{ species: 'Acer palmatum' }, 'broad'], [{ species: 'Pinus nigra' }, 'pine'], [{ taxon: 'Date palm' }, 'palm'], [{ natural: 'tree' }, null], [null, null]]) assert.equal(speciesOf(t), k, JSON.stringify(t));
  assert.equal(treeHeight({ height: '12 m' }), 12); assert.equal(treeHeight({ height: '900' }), null); assert.equal(treeHeight({}), null);
});

test('by region: palms at Venice Beach and in Dubai, none in Oslo or New York; conifers in Vancouver and Oslo', () => {
  assert.ok(treeMix(33.99, -118.47).palm >= 0.4); assert.ok(treeMix(25.2, 55.2).palm >= 0.5); assert.ok(treeMix(-8.7, 115.1).palm >= 0.4);
  for (const [a, b] of [[59.9, 10.8], [40.7, -74], [51.5, -0.1], [49.3, -123], [-44.7, 169.1], [-45, 168.7], [40.4, -3.7], [45.5, 9.2]]) assert.equal(treeMix(a, b).palm, 0, `no palm stands the frosts at ${a}, ${b}`); for (const [a, b] of [[41.4, 2.2], [-33.45, -70.65], [43.3, 5.4], [-36.9, 174.8], [22.3, 114.2], [39.5, -0.4], [38.7, -9.1]]) assert.ok(treeMix(a, b).palm >= 0.05, `palms at ${a}, ${b}`);
  assert.ok(treeMix(49.3, -123).pine >= 0.4 && treeMix(59.9, 10.8).pine >= 0.4 && treeMix(40.7, -74).pine < 0.1);
  // over many trees the shares come out as given; the map's own word always wins; wide crowns are leafy
  const mix = { palm: 0.4, pine: 0.2 }, n = { palm: 0, pine: 0, broad: 0 };
  for (let i = 0; i < 1000; i++) n[treeKind({ r: 2.4 }, mix, i / 1000)]++;
  assert.deepEqual([n.palm, n.pine], [400, 199]);
  // along a street: palms as before, conifers a rare thing, and one the map names stays what it is
  const st = { palm: 0, pine: 0, broad: 0 }; for (let i = 0; i < 1000; i++) st[treeKind({ r: 2.4 }, mix, i / 1000, true)]++; assert.equal(st.palm, 400); assert.ok(Math.abs(st.pine - 200 * STREET_PINE) <= 1, `${st.pine}`); assert.equal(treeKind({ sp: 'pine' }, mix, 0, true), 'pine');
  assert.equal(treeKind({ r: 2.4, sp: 'pine' }, mix, 0), 'pine'); assert.equal(treeKind({ r: 5 }, mix, 0), 'broad'); assert.equal(treeKind({ r: 5 }, mix, 0.99), 'broad'); assert.equal(treeKind({}, null, 0), 'broad');
});

test('stature: palms tall and slim, conifers to their mapped height, everything on a trunk', () => {
  const h = [0.5, 0.5, 0.5, 0.5], palm = treeShape('palm', 2.4, h), pine = treeShape('pine', 2.4, h, 20), oak = treeShape('broad', 4, h);
  assert.ok(palm.stem > 6 && palm.stem < 16 && palm.w <= 3); assert.equal(treeShape('palm', 2.4, h, 18).stem, 18);
  assert.ok(Math.abs(pine.stem + pine.hh - 20) < 1e-9, 'the tip at 20 m'); assert.ok(pine.stem - pine.hh > 0.5, 'clear of the ground');
  assert.ok(oak.stem - oak.hh > 1, 'room to walk under'); assert.ok(oak.w > palm.w);
});

test('shapes stay cheap and inside their box', () => {
  const tris = (g) => g.attributes.position.count / 3;
  assert.ok(tris(palmGeometry()) <= 340 && tris(palmGeometry(true)) <= 80 && tris(pineGeometry()) <= 70 && tris(pineGeometry(true)) <= 40);
  for (const g of [palmGeometry(), pineGeometry(), pineGeometry(true)]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) assert.ok(Math.hypot(p.getX(i), p.getZ(i)) <= 1.1 && Math.abs(p.getY(i)) <= 1.15); }
});

const build = (trees, geo = {}, world = {}) => {
  const ctx = { world: { height: () => 2, ...world }, settings: { quality: 'medium' }, L: { children: [], add(...o) { this.children.push(...o); } } };
  Scene3D.prototype.buildTrees.call(ctx, { trees, ...geo }); return ctx;
};
test('drawing: each kind its own crowns, trunks shared, crowns sit on top of leaning trunks, none in the river', () => {
  const trees = []; for (let i = 0; i < 300; i++) trees.push({ x: Math.cos(i) * (20 + i * 0.6), z: Math.sin(i) * (20 + i * 0.6), r: 2.2 });
  const c = build(trees, { treeMix: { palm: 0.5, pine: 0.2 } }), kids = c.L.children, crowns = kids.filter((o) => o.name === 'crowns'), trunks = kids.filter((o) => o.name === 'trunks');
  assert.equal(crowns.reduce((s, o) => s + o.count, 0), 300); assert.equal(trunks.reduce((s, o) => s + o.count, 0), 300); assert.ok(trunks.length <= 4, `${trunks.length} draws of trunks: forked ones and poles, near and far`);
  assert.ok(kids.length <= 47, `${kids.length} draws`);
  const palms = crowns.filter((o) => o.material.userData.foliage.palm).reduce((s, o) => s + o.count, 0); assert.ok(palms > 110 && palms < 190, `${palms} palms`);
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), tops = [], crown = [];
  for (const o of trunks) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); tops.push(v.set(0, 1, 0).applyMatrix4(m).clone()); }
  for (const o of crowns) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); crown.push(new THREE.Vector3().setFromMatrixPosition(m)); }
  for (const p of crown.slice(0, 80)) assert.ok(tops.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < 0.25 && Math.abs(t.y - p.y) < 0.8), 'a trunk under every crown');
  const wet = build(trees, {}, { water: (x) => x }).L.children.filter((o) => o.name === 'crowns').reduce((s, o) => s + o.count, 0);
  assert.equal(wet, trees.filter((t) => t.x <= -0.5).length);
  assert.equal(Scene3D.prototype.drownTrees.call(c, (x) => x), 2 * trees.filter((t) => t.x > -0.5).length, 'and when the water comes later');
  assert.equal(Scene3D.prototype.drownTrees.call({ L: c.L }, () => -9), 0);
});

test('at the curb itself no conifer stands among the parked cars, where the map does not say so', () => {
  const mix = { palm: 0.1, pine: 0.9 }; let pine = 0; for (let u = 0; u < 1; u += 0.01) { const k = treeKind({ r: 2.4, row: true }, mix, u, true); assert.notEqual(k, 'pine'); if (treeKind({ r: 2.4 }, mix, u) === 'pine') pine++; }
  assert.ok(pine > 70); assert.equal(treeKind({ r: 2.4, row: true, sp: 'pine' }, mix, 0.5), 'pine'); assert.equal(treeKind({ r: 2.4, row: true }, mix, 0.01), 'palm');
});

test('a palm has a full crown near you and a plain one further off, and a trunk with rings that no other tree has', async () => {
  const { palmCrown, PALM_BARK, PALM_POINTS, RINGS } = await import('../src/render.js'), { HABITS } = await import('../src/habits.js'), THREE = await import('../vendor/three.module.min.js');
  const g = palmCrown(), fronds = (q) => { const U = q.attributes.uv; let n = 0; for (let i = 0; i < U.count; i++) if (U.getY(i) === 0 && U.getX(i) !== 0) n++; return n / 2; };
  assert.equal(fronds(g), 21); assert.equal(fronds(g.userData.far), 9); assert.equal(g.userData.points, PALM_POINTS); assert.ok(PALM_POINTS >= 20);
  // (the same size, or it would jump as you come nearer)
  for (const q of [g, g.userData.far]) q.computeBoundingSphere(); assert.ok(Math.abs(g.boundingSphere.radius - g.userData.far.boundingSphere.radius) < 0.12);
  // the shader knows a palm by its bark, bluer than green, at every shade it can have; and nothing else is
  for (const h of [0, 0.5, 1]) { const c = new THREE.Color(0x7d756f).multiplyScalar(0.85 + h * 0.35).multiply(PALM_BARK); assert.ok(c.b > c.g * 1.02); }
  for (const [k, H] of Object.entries(HABITS)) { const c = new THREE.Color(H.bark); assert.ok(c.b < c.g, `${k} would get a palm's rings`); } { const c = new THREE.Color(0x5f4c3d); assert.ok(c.b < c.g); }
  assert.ok(100 / RINGS > 8 && 100 / RINGS < 16);      // cm between the scars of two leaves
});
