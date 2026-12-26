// The sides of ramps (src/rampside.js) and the buildings under Rooftop Run: a wall is found where there is one and
// nowhere else, and the walls round a skated roof stay out of the way of whoever skates it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FRAME, RAMP_ART, SIDE_GLSL, boxSides, isDrop, markSides, rampArt } from '../src/rampside.js';
import { createWorld } from '../src/world.js';
import { ridden } from '../src/citylayout.js';
import { kindOfRoof } from '../src/roofing.js';

const W = createWorld(), hb = (x, z) => W.height(x, z, true);
// the points of a square of ground, the way render.js lays them
function patch(x0, z0, n = 41, res = 0.25) {
  const d = { pos: [], uv: [] };
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = x0 + a * res, z = z0 + b * res; d.pos.push(x, hb(x, z), z); d.uv.push(0, 0); }
  const found = markSides(d, 0, n, hb, (x, z) => W.height(x, z)), at = [];
  for (let p = 0; p < n * n; p++) if (d.uv[p * 2]) at.push(d.pos.slice(p * 3, p * 3 + 3));
  return { found, at };
}

test('the side of the mega ramp is a wall along its edge, all the way up', () => {
  const { found, at } = patch(70, -50);      // (the roll-in is 12 m wide, z -46 to -34)
  assert.equal(found, 41, 'one wall under every step along it');
  for (const [, , z] of at) assert.ok(Math.abs(z + 46) <= 0.26, `a wall at z ${z}`);
  assert.ok(Math.max(...at.map((p) => p[1])) > 13 && Math.min(...at.map((p) => p[1])) === 0);
});

test('nothing you ride is taken for a wall: transitions, the lip of a vert ramp, pools, ditches', () => {
  assert.equal(patch(51, 84, 53).found, 0, 'the mini ramp between its two sides');
  for (const [x, z] of [[-12, 140], [-5, 141]]) assert.equal(patch(x, z, 33).found, 0, `the vert ramp at ${x}, ${z}`);
  assert.equal(patch(180, 120, 101).found, 0, 'the halfpipe, wall to wall');
  for (const [x, z] of [[-120, 24], [-120, 2], [-120, 48], [-22, 172], [4, 172], [145, 60]]) assert.equal(patch(x, z, 65).found, 0, `a pool or ditch at ${x}, ${z}`);
  const R = 3.4, arc = (x) => R - Math.sqrt(Math.max(0, R * R - x * x));      // (truly upright at the lip)
  assert.equal(isDrop((x) => arc(x), 3.15, 0, arc(3.15), 3.4, 0, arc(3.4)), false);
  assert.equal(isDrop((x) => (x > 3.3 ? 3.4 : 0), 3.15, 0, 0, 3.4, 0, 3.4), true);
});

test('platforms: ply where the transition comes up, a frame on the other sides, concrete where the ramp is concrete', () => {
  const boxes = (id) => W.spot(id).features.filter((f) => f.type === 'box');
  const [a, b] = boxes('mini-ramp');
  assert.deepEqual([a, b].map((f) => boxSides(f, true, hb).filter((v, i) => i !== 2 && i !== 3)), a.x0 < b.x0 ? [[2, 1, 1, 1], [1, 2, 1, 1]] : [[1, 2, 1, 1], [2, 1, 1, 1]]);
  const m = boxes('mega-ramp')[0]; assert.deepEqual(boxSides(m, true, hb), [2, 1, 2, 2, 1, 1]);
  assert.deepEqual(boxSides(boxes('skyway-bomb')[0], false, hb), [0, 0, 2, 2, 0, 0]); assert.deepEqual(boxSides(boxes('harbor-plaza')[0], false, hb, true), [0, 0, 3, 2, 0, 0], 'concrete all over');
});

test('flat ground and curbs have none', () => {
  assert.equal(patch(-6, -6).found, 0);
  assert.equal(isDrop((x) => (x > 0.1 ? 0.12 : 0), 0, 0, 0, 0.25, 0, 0.12), false);
});

test('Rooftop Run: a building under each of its three roofs, just under the edge you ride off', () => {
  const B = ridden(W), roofs = W.spot('rooftops').features.filter((f) => f.type === 'box' && f.h > 6 && f.x1 - f.x0 > 10);
  assert.equal(B.length, 3); assert.equal(roofs.length, 3);
  B.forEach((b, i) => {
    const f = roofs[i], x0 = b.x - b.sx / 2, x1 = b.x + b.sx / 2, z0 = b.z - b.sz / 2, z1 = b.z + b.sz / 2;
    assert.ok(b.h < f.h && b.h > f.h - 0.1, 'no wall stands above the roof');
    for (const [a, c] of [[f.x0, x0], [x1, f.x1], [f.z0, z0], [z1, f.z1]]) assert.ok(a - c > 0.01 && a - c < 0.1, `${a - c} m outside the roof`);
    assert.ok(b.ridden && b.pts.length === 4);
  });
  assert.equal(new Set(B.map((b) => b.id)).size, 3);
});

test('the frame is drawn from the numbers it is described by, and no farther rows than two', () => {
  for (const v of [FRAME.post, FRAME.beam, FRAME.wide]) assert.ok(SIDE_GLSL.includes(v.toFixed(2)));
  assert.equal(SIDE_GLSL.match(/kRow\(/g).length, 5);      // (itself, three rows, the shade beside the first)
});

test('the platforms hide what is behind them; a skated roof is drawn once, where the wheels are, and is no gravel', async () => {
  const THREE = await import('../vendor/three.module.min.js'), { Scene3D } = await import('../src/render.js');
  const self = { L: new THREE.Group(), ao: null, world: W, solid: null }; Scene3D.prototype.buildBoxes.call(self);
  const tall = W.features.filter((f) => f.type === 'box' && !f.y0 && f.h >= 2);
  assert.deepEqual(self.solid.map((b) => b.top), tall.map((f) => f.h));
  self.solid.forEach((b, i) => { const f = tall[i]; for (const p of b.pts) assert.ok((p.x === f.x0 || p.x === f.x1) && (p.z === f.z0 || p.z === f.z1), 'no wider than the box'); });
  const faces = self.L.children.reduce((n, m) => n + m.geometry.index.count / 6, 0), boxes = W.features.filter((f) => f.type === 'box').length;
  assert.equal(faces, (boxes - 3) * 6, 'the three roofs are left to the buildings');
  const city = Object.assign(Object.create(Scene3D.prototype), { L: new THREE.Group(), world: W, settings: { quality: 'medium' }, buildHung() {}, buildCranes() {}, buildTanks() {} });
  city.buildBuildings({ buildings: ridden(W), climate: 'city', imagery: null, roads: null });
  const flats = city.L.children.find((m) => m.name === 'flats').geometry, P = flats.attributes.position, C = flats.attributes.color, Y = flats.attributes.aLay;
  const at = new Set(); for (let i = 0; i < P.count; i++) { at.add(+P.getY(i).toFixed(3)); assert.notEqual(kindOfRoof(Y.getZ(i), 0.3 * C.getX(i) + 0.6 * C.getY(i) + 0.1 * C.getZ(i)), 'gravel'); }
  assert.deepEqual([...at].sort((a, b) => b - a), [12, 11, 9.5]);
  assert.equal(flats.index ? flats.index.count / 3 : P.count / 3, 6, 'two triangles each');
});

test('paintings on the long concrete walls: on the wall, not over its edge, the right way round, no two alike in a row', () => {
  const seen = new Set();
  for (const id of ['skyway-bomb', 'kicker-canyon', 'rooftops']) {
    const f = W.spot(id).features.find((q) => q.type === 'wedge' && q.z1 - q.z0 >= RAMP_ART.long), list = rampArt(W.spot(id).features);
    assert.ok(list.length >= (id === 'rooftops' ? 1 : 4), `${id}: ${list.length}`);
    list.forEach((q, i) => {
      seen.add(q.art); if (i) assert.notEqual(q.art, list[i - 1].art);
      for (const { pts, uv } of q.quads) {
        const [a, b, c] = pts, west = a[0] < (f.x0 + f.x1) / 2;
        for (const [x, y, z] of pts) {
          assert.ok(z > f.z0 && z < f.z1 && y > 0.3, `${id} at ${z}`);
          assert.ok(y < hb((f.x0 + f.x1) / 2 + (f.x1 - f.x0) * 0.45, z) - 0.5, `${id}: ${y} m up where the wall ends`);
          const off = west ? f.x0 - x : x - f.x1; assert.ok(off > 0.03 && off < 0.3, `${off} m off the wall`);
        }
        // seen from outside it goes from left to right: right is up x out
        assert.ok(uv[2] > uv[0] && uv[3] > uv[1] && c[1] > b[1]); assert.equal(Math.sign(b[2] - a[2]), west ? 1 : -1);
      }
      for (const o of list) if (o !== q && (o.quads[0].pts[0][0] < f.x0) === (q.quads[0].pts[0][0] < f.x0)) assert.ok(o.z0 > q.z1 + 10 || q.z0 > o.z1 + 10);
    });
  }
  assert.ok(seen.size >= 6);
});
