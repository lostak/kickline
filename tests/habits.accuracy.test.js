// The build of the leafy trees (habits.js): what the map says is what stands there, a region has its own, a street one kind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HABITS, habitOf, localTrees, habitAt, shaped, ONE_KIND, STRETCH, SKIRT } from '../src/habits.js';
import { treeShape, treeMix, treeCrown, treeGirth, treeHash, crownRadius, TRUNK } from '../src/species.js';
import { townPlan, NEW } from '../src/newtown.js';

test('the genus on the map decides', () => {
  for (const [tags, want] of [[{ genus: 'Betula' }, 'slim'], [{ species: 'Platanus × hispanica' }, 'plane'], [{ genus: 'Quercus', species: 'Quercus virginiana' }, 'spread'], [{ genus: 'Quercus' }, 'oak'], [{ genus: 'Ulmus' }, 'vase'],
    [{ genus: 'Ginkgo' }, 'column'], [{ species: 'Jacaranda mimosifolia' }, 'bloom'], [{ genus: 'Eucalyptus' }, 'gum'], [{ genus: 'Prunus' }, 'small'], [{ genus: 'Gleditsia' }, 'light'], [{ genus: 'Acer' }, 'round'], [{}, null], [null, null], [{ leaf_type: 'broadleaved' }, null]]) assert.equal(habitOf(tags), want, JSON.stringify(tags));
});

test('every region has a full list of builds that exist; birches in Oslo, planes in Barcelona, jacarandas in Lisbon and Los Angeles only', () => {
  const share = (lat, lon, h) => (localTrees(lat, lon).find(([n]) => n === h) || [0, 0])[1];
  for (let lat = -50; lat <= 70; lat += 4) for (let lon = -170; lon < 180; lon += 7) { const L = localTrees(lat, lon); assert.ok(Math.abs(L.reduce((s, q) => s + q[1], 0) - 1) < 1e-9, `${lat} ${lon}`); for (const [n] of L) assert.ok(HABITS[n], n); }
  assert.ok(share(59.9, 10.8, 'slim') > 0.3 && share(41.38, 2.17, 'plane') > 0.3 && share(38.7, -9.1, 'bloom') > 0.1 && share(34, -118.4, 'bloom') > 0.1);
  for (const [a, b] of [[59.9, 10.8], [40.7, -74], [51.5, -0.1], [35.7, 139.7]]) assert.equal(share(a, b, 'bloom'), 0);
  assert.deepEqual(treeMix(59.9, 10.8).leafy, localTrees(59.9, 10.8));
});

test('over many trees the shares come out, and along a stretch of street most are alike', () => {
  const list = localTrees(41.38, 2.17), n = {}; for (let i = 0; i < 100; i++) for (let j = 0; j < 100; j++) { const h = habitAt({ x: i * 7.3 - 300, z: j * 5.9 - 200 }, list); n[h] = (n[h] || 0) + 1; }
  for (const [name, share] of list) assert.ok(Math.abs(n[name] / 10000 - share) < 0.03, `${name}: ${n[name]}`);
  let same = 0, all = 0; for (let s = 0; s < 60; s++) { const m = {}; for (let k = 0; k < 10; k++) { const h = habitAt({ x: s * STRETCH + 4 + k * 8, z: 7 }, list, true); m[h] = (m[h] || 0) + 1; } same += Math.max(...Object.values(m)); all += 10; }
  assert.ok(same / all > ONE_KIND - 0.03, `${same} of ${all}`);
  assert.equal(habitAt({ x: 1, z: 2, habit: 'slim' }, list, true), 'slim'); assert.equal(habitAt({ x: 1, z: 2 }, null), 'round');
});

test('a tree keeps the height the map gives, its crown is off the ground and above your head', () => {
  for (const name of Object.keys(HABITS)) for (const cr of [1.6, 2.4, 5]) for (const u of [0, 0.5, 1]) {
    const h = [u, u, u, u], S = treeShape('broad', cr, h, null, name), T = treeShape('broad', cr, h, 14, name), R = treeShape('broad', cr, h, 14);
    assert.ok(S.stem - S.hh * 0.8 > 1.15, `${name} ${cr}: crown at ${S.stem - S.hh * 0.8}`); assert.ok(Math.abs(T.stem + T.hh - R.stem - R.hh) < 1e-6, name); assert.ok(S.w <= cr * 1.15);
  }
  assert.deepEqual(treeShape('broad', 3, [0.2, 0.4, 0.6, 0.8]), shaped(treeShape('broad', 3, [0.2, 0.4, 0.6, 0.8]), 3, 'round'));
  const slim = treeShape('broad', 2.4, [0.5, 0.5, 0.5, 0.5], null, 'slim'), fig = treeShape('broad', 2.4, [0.5, 0.5, 0.5, 0.5], null, 'spread'); assert.ok(slim.hh / slim.w > 1.5 && fig.hh / fig.w < 0.6);
});

test('a side street of a made town has one kind of tree, the next one another', () => {
  for (const n of [17, 23, 58, 360]) {
    const p = townPlan(n), by = new Map(), kinds = new Set(); let rows = 0;
    for (const t of p.trees) if (t.street && t.g !== p.look.trees[0]) kinds.add(t.g);
    for (const s of p.roads.filter((q) => q.width < NEW.avenue)) for (let i = 1; i < s.pts.length; i++) {
      const a = s.pts[i - 1], b = s.pts[i], up = Math.abs(a.x - b.x) < Math.abs(a.z - b.z), key = (up ? 'x' : 'z') + Math.round(up ? a.x : a.z);
      for (const t of p.trees) if (t.street && Math.abs(Math.abs(up ? t.x - a.x : t.z - a.z) - s.width / 2 - 1.1) < 0.01 && (up ? t.z > Math.min(a.z, b.z) + 8 && t.z < Math.max(a.z, b.z) - 8 : t.x > Math.min(a.x, b.x) + 8 && t.x < Math.max(a.x, b.x) - 8)) { if (!by.has(key)) by.set(key, new Set()); by.get(key).add(t.g); rows++; }
    }
    assert.ok(rows > 30 && kinds.size >= 4, `${n}: ${rows} trees, ${[...kinds]}`); for (const [k, set] of by) assert.equal(set.size, 1, `${n} ${k}: ${[...set]}`);
  }
});

test('a tree has the proportions of a tree: a trunk as thick as its crown asks for, leaves low enough, and a tall one more crown, not a longer pole', () => {
  for (const u of [0.1, 0.5, 0.9]) for (const cr of [1.6, 2.4, 3.6, 5]) {
    const h = [u, u, u, u], S = treeShape('broad', cr, h), girth = S.trunk * TRUNK * 2, clear = S.stem - S.hh * SKIRT;
    assert.ok(2 * cr / girth > 11 && 2 * cr / girth < 26, `a crown ${2 * cr} m wide on a trunk of ${girth.toFixed(2)} m`);      // (city trees: 15 to 25 times as wide)
    assert.ok(clear > 1.8 && clear < 3.6, `${cr}: leaves from ${clear.toFixed(2)} m`); assert.ok(clear / (S.stem + S.hh) < (cr < 2 ? 0.52 : 0.45), 'most of it is crown');
  }
  for (const tall of [8, 11, 14, 20]) for (const name of ['round', 'oak', 'plane', 'bloom', 'gum']) { const h = [0.5, 0.5, 0.5, 0.5], S = treeShape('broad', crownRadius({ h: tall }, h), h, tall, name), clear = S.stem - S.hh * SKIRT; assert.ok(Math.abs(S.stem + S.hh - tall) < 1e-9); assert.ok(clear / tall < 0.42, `${name} ${tall} m: ${clear.toFixed(1)} m of pole`); }
  const two = treeShape('broad', 1, [0.5, 0.5, 0.5, 0.5], 2); assert.ok(two.stem > 0.5 && two.hh > 0.3 && Math.abs(two.stem + two.hh - 2) < 1e-9, 'a sapling');
});

test('what the map measured is how big it stands there: crown, trunk, height', () => {
  assert.equal(treeCrown({ diameter_crown: '9' }), 4.5); assert.equal(treeCrown({ diameter_crown: '0' }), null); assert.equal(treeCrown({}), null); assert.equal(treeCrown(null), null);
  assert.ok(Math.abs(treeGirth({ circumference: '1.57' }) - 0.25) < 1e-3); assert.equal(treeGirth({ circumference: '157' }), treeGirth({ circumference: '1.57' }), 'in centimeters'); assert.equal(treeGirth({ circumference: 'big' }), null);
  const h = [0.5, 0.5, 0.5, 0.5]; assert.equal(crownRadius({ r: 4.5, h: 20 }, h), 4.5); assert.ok(crownRadius({ h: 14 }, h) > crownRadius({ h: 7 }, h)); const S = treeShape('broad', 4, h, null, 'oak', 0.4); assert.ok(Math.abs(S.trunk * TRUNK - 0.4) < 1e-9);
  const rs = Array.from({ length: 200 }, (_, i) => crownRadius({}, treeHash(i * 3.7, i * 1.3))); assert.ok(new Set(rs.map((r) => r.toFixed(2))).size > 40, 'no two alike'); assert.ok(Math.abs(rs.reduce((a, b) => a + b, 0) / 200 - 2.4) < 0.1);
});
