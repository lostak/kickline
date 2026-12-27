// Trees read from the satellite photo (src/canopy.js): canopy vs lawn vs pavement, crown sizes,
// and that no tree lands in the park, a building or a road.
import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, findTrees, pixelReader, makeBlocker, roughness, ROUGH, MIN_R, MAX_R } from '../src/canopy.js';
import { greensFromTiles } from '../src/surround.js';
import { makeFrame } from '../src/geo.js';

test('classify: dark green canopy, bright green lawn, everything else is not a tree', () => {
  assert.equal(classify(52, 78, 44), 2, 'oak canopy');
  assert.equal(classify(70, 92, 60), 2, 'sunlit canopy');
  assert.equal(classify(120, 165, 90), 1, 'mown lawn');
  assert.equal(classify(140, 140, 138), 0, 'concrete');
  assert.equal(classify(60, 62, 66), 0, 'asphalt');
  assert.equal(classify(40, 70, 95), 0, 'water (blue beats green)');
  assert.equal(classify(150, 110, 90), 0, 'roof tiles');
  assert.equal(classify(8, 14, 6), 0, 'black shadow');
  // small noise (Brave's canvas farbling changes pixels by a step or two) does not flip a call
  for (const [r, g, b, k] of [[52, 78, 44, 2], [120, 165, 90, 1], [140, 140, 138, 0]]) {
    for (const d of [-2, 2]) assert.equal(classify(r + d, g - d, b + d), k);
  }
});

// a synthetic 200 x 200 m photo at 0.5 m/px: grey pavement, a lawn, two round tree crowns, light on their sunny side as crowns are.
// more: (x, z) => a color, or null
function photo(crowns, lawn, more = null) {
  const W = 400, H = 400, data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = x * 0.5 - 100, wz = y * 0.5 - 100, o = (y * W + x) * 4;
    let c = [128, 126, 122];
    if (lawn && wx > lawn.x0 && wx < lawn.x1 && wz > lawn.z0 && wz < lawn.z1) c = [118, 160, 86];
    for (const t of crowns) if (Math.hypot(wx - t.x, wz - t.z) < t.r) c = wx < t.x ? [58, 88, 48] : [36, 58, 30];
    if (more) c = more(wx, wz) || c;
    data.set([...c, 255], o);
  }
  const uv = (x, z) => [(x + 100) / 200, 1 - (z + 100) / 200];
  return { data, W, H, uv };
}

test('a crown in the photo becomes one tree at its centre, sized to it', () => {
  const crowns = [{ x: -40, z: 20, r: 4.5 }, { x: 35, z: -30, r: 2.6 }];
  const P = photo(crowns, { x0: -90, x1: -60, z0: -90, z1: -60 });
  const trees = findTrees({ pixel: pixelReader(P.data, P.W, P.H, P.uv, 1), R: 98, seed: 3 });
  assert.equal(trees.length, 2, JSON.stringify(trees));
  for (const c of crowns) {
    const t = trees.find((q) => Math.hypot(q.x - c.x, q.z - c.z) < 2);
    assert.ok(t, `tree near ${c.x},${c.z}`);
    assert.ok(Math.abs(t.r - c.r) < 1.6, `crown ${t.r} vs ${c.r}`);
    assert.ok(t.r >= MIN_R && t.r <= MAX_R);
  }
  // the lawn and the pavement grew nothing
  assert.ok(trees.every((t) => !(t.x < -60 && t.z < -60)));
});

test('a long canopy row becomes a row of trees that do not overlap much', () => {
  const crowns = []; for (let x = -80; x <= 80; x += 1) crowns.push({ x, z: 0, r: 3 });
  const P = photo(crowns);
  const trees = findTrees({ pixel: pixelReader(P.data, P.W, P.H, P.uv, 1), R: 98, seed: 9 });
  assert.ok(trees.length >= 24 && trees.length <= 34, `row of ${trees.length}`);
  for (const a of trees) for (const b of trees) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= Math.max(a.r, b.r) + Math.min(a.r, b.r) * 0.55 - 1e-9);
  assert.ok(trees.every((t) => Math.abs(t.z) < 3), "every tree stands inside the canopy band");
});

test('blocked ground (park, building, road) gets no tree; the cap holds', () => {
  const crowns = [{ x: 0, z: 0, r: 5 }, { x: 40, z: 0, r: 5 }, { x: -40, z: 0, r: 5 }];
  const P = photo(crowns);
  const block = makeBlocker({ polys: [[{ x: -8, z: -8 }, { x: 8, z: -8 }, { x: 8, z: 8 }, { x: -8, z: 8 }]], segs: [{ a: { x: 40, z: -50 }, b: { x: 40, z: 50 }, pad: 7 }] });
  const trees = findTrees({ pixel: pixelReader(P.data, P.W, P.H, P.uv, 1), R: 98, blocked: block, seed: 1 });
  assert.equal(trees.length, 1);
  assert.ok(Math.hypot(trees[0].x + 40, trees[0].z) < 2);
  const capped = findTrees({ pixel: pixelReader(P.data, P.W, P.H, P.uv, 1), R: 98, seed: 1, max: 2 });
  assert.equal(capped.length, 2);
});

test('makeBlocker matches a brute-force check', () => {
  const polys = [[{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 10, z: 15 }]];
  const segs = [{ a: { x: -30, z: -30 }, b: { x: 30, z: -20 }, pad: 4 }];
  const hit = makeBlocker({ polys, segs });
  for (let x = -40; x <= 40; x += 1.7) for (let z = -40; z <= 30; z += 1.3) {
    const inTri = (() => { const p = polys[0]; let ins = false; for (let i = 0, j = 2; i < 3; j = i++) { const a = p[i], b = p[j]; if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) ins = !ins; } return ins; })();
    const s = segs[0], abx = s.b.x - s.a.x, abz = s.b.z - s.a.z, t = Math.max(0, Math.min(1, ((x - s.a.x) * abx + (z - s.a.z) * abz) / (abx * abx + abz * abz)));
    const nearSeg = Math.hypot(x - s.a.x - abx * t, z - s.a.z - abz * t) < 4;
    assert.equal(hit(x, z), inTri || nearSeg, `${x},${z}`);
  }
});

const wood = (x, z) => { const v = Math.sin(x * 1.1 + Math.sin(z * 0.7) * 2) * Math.sin(z * 0.9 + x * 0.3); return [84 + 34 * v, 72 + 31 * v, 58 + 26 * v]; };      // (bare branches in the sun over their own shadows)
const read = (P, more = {}) => findTrees({ pixel: pixelReader(P.data, P.W, P.H, P.uv, 1), R: 98, ...more });

test('a dark lawn is no wood, however big, and the trees at its edge stay: a park in Copenhagen was the wrong way round', () => {
  const P = photo([{ x: -70, z: 0, r: 4.5 }, { x: 62, z: 10, r: 4 }], null, (x, z) => (Math.abs(x) < 50 && Math.abs(z) < 60 ? [66 + 2 * Math.sin(x), 82 + 2 * Math.sin(z / 3), 54] : null)), T = read(P); assert.equal(classify(66, 82, 54), 2, 'as green as a treetop');
  assert.deepEqual(T.filter((t) => Math.abs(t.x) < 47 && Math.abs(t.z) < 57), []); for (const x of [-70, 62]) assert.ok(T.some((t) => Math.abs(t.x - x) < 2), `the tree at ${x}`);
});

test('bare trees in a winter photo count inside a mapped park, not on a building site; even earth and gray lots never do', () => {
  const P = photo([], null, (x, z) => (x < -20 ? wood(x, z) : x < 20 ? [104, 84, 62] : wood(x, z).map((v) => v * 0.98 + 0.5).map((v, i, a) => (a[0] + a[1] + a[2]) / 3)));
  assert.equal(read(P).length, 0, 'the map has no park'); const T = read(P, { woods: (x, z) => z > 0 }); assert.ok(T.length > 60, `${T.length}`); assert.ok(T.every((t) => t.z > -1 && t.x < -17), JSON.stringify(T.find((t) => t.x >= -17)));
  for (let x = -90; x < -26; x += 8) for (let z = 8; z < 90; z += 8) assert.ok(T.some((t) => Math.hypot(t.x - x, t.z - z) < 11), `a gap at ${x}, ${z}`);
});

test('of too many trees the nearest stay', () => {
  const P = photo([], null, wood), all = read(P, { woods: () => true }), T = read(P, { woods: () => true, max: 80 }); assert.equal(T.length, 80); const far = Math.max(...T.map((t) => Math.hypot(t.x, t.z)));
  assert.ok(all.length > 120, `${all.length}`); assert.ok(all.filter((t) => Math.hypot(t.x, t.z) < far - 1e-6).every((t) => T.some((q) => q.x === t.x && q.z === t.z)));
});

test('roughness: the spread of the brightness round a cell, holes left out', () => {
  const n = 23, L = Float32Array.from({ length: n * n }, (_, i) => (i % 17 === 3 ? -1 : (i * 7919) % 200)), { rough, mean } = roughness(L, n), k = ROUGH.win;
  for (const [i, j] of [[0, 0], [5, 9], [22, 22], [11, 0], [21, 4]]) { const v = []; for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < n && y < n && L[y * n + x] >= 0) v.push(L[y * n + x]); } const m = v.reduce((s, q) => s + q, 0) / v.length; assert.ok(Math.abs(mean[j * n + i] - m) < 1e-3); assert.ok(Math.abs(rough[j * n + i] - Math.sqrt(v.reduce((s, q) => s + (q - m) ** 2, 0) / v.length)) < 1e-2); }
});

test('the parks and woods of the map tiles, where they are; no fields, no golf, no houses', () => {
  const frame = makeFrame(55.7, 12.57, 0), z = 14, X = Math.floor(((12.57 + 180) / 360) * 2 ** z), Y = Math.floor(((1 - Math.asinh(Math.tan((55.7 * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z), ring = [[0, 0], [4096, 0], [4096, 4096], [0, 4096], [0, 0]], f = (cls, sub) => ({ type: 3, props: { class: cls, subclass: sub }, rings: [ring] });
  const at = (layers) => greensFromTiles([{ x: X, y: Y, z, layers }], frame, 200), L = (...features) => ({ extent: 4096, features });
  assert.equal(at({ landcover: L(f('grass', 'park'), f('wood', 'forest'), f('grass', 'golf_course'), f('farmland', 'farm'), f('sand', 'beach')), landuse: L(f('cemetery'), f('residential')), building: L(f('grass', 'park')) }).length, 3);
  const [p] = at({ landcover: L(f('wood', 'wood')) }), w = Math.max(...p.map((q) => q.x)) - Math.min(...p.map((q) => q.x)); assert.ok(Math.abs(w - (40075016 / 2 ** z) * Math.cos((55.7 * Math.PI) / 180)) < 12, `${w} m wide`); assert.ok(p.some((q) => q.x <= 0) && p.some((q) => q.x >= 0) && p.some((q) => q.z <= 0) && p.some((q) => q.z >= 0), 'you are in it');
  assert.deepEqual(greensFromTiles(null, frame, 200), []); assert.deepEqual(greensFromTiles([{ x: X + 40, y: Y, z, layers: { landcover: L(f('wood', 'wood')) } }], frame, 200), [], 'not that one far away');
});
