import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, featureHeight, quarter, bowl } from '../src/world.js';

const w = createWorld();

test('every spot has a start on usable ground and unique ids', () => {
  const ids = new Set();
  for (const s of w.spots) {
    assert.ok(!ids.has(s.id)); ids.add(s.id);
    assert.match(s.id, /^[a-z0-9-]+$/);
    const n = w.normal(s.start.x, s.start.z);
    assert.ok(n.y > 0.95, `${s.id} start is flat`);
    const b = s.bounds;
    assert.ok(s.start.x >= b[0] && s.start.x <= b[1] && s.start.z >= b[2] && s.start.z <= b[3], `${s.id} start in bounds`);
  }
  assert.equal(w.spots.length, 6);
});

test('spot bounds do not overlap', () => {
  const s = w.spots;
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    const a = s[i].bounds, b = s[j].bounds;
    const overlap = a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
    assert.ok(!overlap, `${s[i].id} vs ${s[j].id}`);
  }
});

test('quarter pipe rises smoothly from 0 to H and gets steep at the lip', () => {
  const q = quarter(0, '+x', -5, 5, 3, 2.4).features[0];
  assert.equal(featureHeight(q, 0, 0), 0);
  assert.ok(Math.abs(featureHeight(q, q.L, 0) - 2.4) < 1e-9);
  assert.equal(featureHeight(q, -0.1, 0), null);
  const qm = quarter(10, '-x', -5, 5, 3, 2.4).features[0];
  assert.ok(Math.abs(featureHeight(qm, 10 - q.L, 0) - 2.4) < 1e-9);
});

test('bowl bottoms out at -D and meets the ground at the rim', () => {
  const b = bowl(0, 0, 5, 4, 3);
  assert.equal(featureHeight(b, 0, 0), -3);
  assert.ok(Math.abs(featureHeight(b, 5 + b.w - 1e-6, 0)) < 1e-3);
  assert.equal(featureHeight(b, 10, 0), null);
  assert.ok(w.height(-112, 30) === -3);
});

test('normals point up on flat ground and sideways on vert', () => {
  const n = w.normal(0, 0);
  assert.ok(Math.abs(n.y - 1) < 1e-9);
  const q = w.spot('mega-ramp');
  const nq = w.normal(156 + 6.9, -40);
  assert.ok(nq.x < -0.8, 'quarter wall faces back down the run');
  assert.ok(q);
});

test('rails exist for ledges, coping and handrails', () => {
  const kinds = new Set(w.rails.map((r) => r.kind));
  for (const k of ['ledge', 'coping', 'rail']) assert.ok(kinds.has(k));
  for (const r of w.rails) assert.ok(r.pts.length >= 2);
  // bowl coping sits at ground level on the rim
  const cop = w.rails.filter((r) => r.kind === 'coping' && Math.abs(r.pts[0][2] - 30) < 12 && r.pts[0][0] < -90);
  assert.ok(cop.length >= 2);
});

test('spotAt finds the right spot', () => {
  assert.equal(w.spotAt(0, 0).id, 'harbor-plaza');
  assert.equal(w.spotAt(-60, -150).id, 'skyway-bomb');
  assert.equal(w.spotAt(0, 200), null);
});
