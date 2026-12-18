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
  assert.equal(w.spots.length, 11);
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
  assert.ok(w.height(-112 - 2.9, 30) < -2.4, 'kidney deep end');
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
  const cop = w.rails.filter((r) => r.kind === 'coping' && r.pts[0][0] < -90 && r.pts[0][0] > -135);
  assert.ok(cop.length >= 3);
});

test('spotAt finds the right spot', () => {
  assert.equal(w.spotAt(0, 0).id, 'harbor-plaza');
  assert.equal(w.spotAt(-60, -150).id, 'skyway-bomb');
  assert.equal(w.spotAt(0, 200), null);
});

test('pools: every shape bottoms out, meets the deck at the coping, and has no steps in its walls', async () => {
  const { poolShape, poolCoping, POOL_SHAPES, poolSdf } = await import('../src/world.js');
  for (const kind of POOL_SHAPES) {
    const p = poolShape(kind, 0, 0, 6);
    const cop = poolCoping(p);
    assert.ok(cop.loop && cop.pts.length > 60, kind);
    for (const [x, , z] of cop.pts) {
      assert.ok(Math.abs(poolSdf(p, x, z)) < 0.05, `${kind} coping off the rim`);
      const h = featureHeight(p, x - Math.sign(x - p.cx) * 0.02, z - Math.sign(z - p.cz) * 0.02);
      assert.ok(h === null || h > -0.6, `${kind} rim height ${h}`);
    }
    let min = 0;
    for (let x = p.bx0; x <= p.bx1; x += 0.25) for (let z = p.bz0; z <= p.bz1; z += 0.25) { const h = featureHeight(p, x, z); if (h !== null) min = Math.min(min, h); }
    assert.ok(min <= -1.4 && min >= -3.05, `${kind} depth ${min}`);
    // walk from the centre out: height never jumps more than the vert sliver allows
    for (let a = 0; a < 6.28; a += 0.4) {
      let prev = featureHeight(p, p.cx, p.cz) ?? 0;
      for (let r = 0.1; r < 12; r += 0.05) {
        const h = featureHeight(p, p.cx + Math.cos(a) * r, p.cz + Math.sin(a) * r) ?? 0;
        assert.ok(Math.abs(h - prev) < 0.55, `${kind} step ${h - prev} at a=${a} r=${r}`);
        prev = h;
      }
    }
  }
});

test('pumping down a transition gains speed', async () => {
  const { createSkater, step, emptyInput } = await import('../src/physics.js');
  const run = (push) => {
    const s = createSkater(w, { x: -112 + 4.5, z: 30, yaw: -Math.PI / 2, speed: 2 });
    s.pos.y = w.height(s.pos.x, s.pos.z);
    let top = 0;
    for (let t = 0; t < 1.2; t += 1 / 120) { step(w, s, { ...emptyInput(), push }, 1 / 120); top = Math.max(top, Math.hypot(s.vel.x, s.vel.y, s.vel.z)); }
    return top;
  };
  assert.ok(run(true) > run(false) + 0.3);
});

test('Vert Yard: the vert ramp reaches true vertical and both pools have coping', () => {
  const w = createWorld();
  const sp = w.spot('vert-yard');
  assert.ok(sp, 'spot exists');
  // the lip of the -x quarter is at x = -8 - 3.4; just inside it the wall is near vertical
  const h1 = w.height(-8 - 3.3, 145), h2 = w.height(-8 - 3.39, 145);
  assert.ok(h2 > 2.6 && h2 - h1 > 0.3, `steep near the lip (${h1.toFixed(2)} -> ${h2.toFixed(2)})`);
  assert.ok(w.height(-5, 145) < 0.05, 'flat bottom');
  const pools = sp.features.filter((f) => f.type === 'pool');
  assert.equal(pools.length, 2);
  assert.ok(w.height(-16, 178) < -1.5, 'round pool is deep');
  assert.ok(sp.rails.filter((r) => r.kind === 'coping').length >= 4);
});
