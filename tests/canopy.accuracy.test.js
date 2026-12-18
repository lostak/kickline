// Trees read from the satellite photo (src/canopy.js): canopy vs lawn vs pavement, crown sizes,
// and that no tree lands in the park, a building or a road.
import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, findTrees, pixelReader, makeBlocker, MIN_R, MAX_R } from '../src/canopy.js';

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

// a synthetic 200 x 200 m photo at 0.5 m/px: grey pavement, a lawn, two round tree crowns
function photo(crowns, lawn) {
  const W = 400, H = 400, data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = x * 0.5 - 100, wz = y * 0.5 - 100, o = (y * W + x) * 4;
    let c = [128, 126, 122];
    if (lawn && wx > lawn.x0 && wx < lawn.x1 && wz > lawn.z0 && wz < lawn.z1) c = [118, 160, 86];
    for (const t of crowns) if (Math.hypot(wx - t.x, wz - t.z) < t.r) c = [48, 74, 40];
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
