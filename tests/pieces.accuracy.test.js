// Build your own spot: every piece stands where it is put, at any angle, on sidewalks and slopes; a board rides it as
// it would a real one; taking it away leaves nothing behind; and the short text it travels as brings back the same spot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world.js';
import { KIT, MAX, MAX_ALL, TURNS, SNAP, kitById, shapeOf, atPiece, inPiece, snap, offPiece, footing, whyNot, solidOf, Yard, write, writeOne, read, together } from '../src/pieces.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { featureHeight } from '../src/world.js';
import { groundUnder, countStairs } from '../src/over.js';
import { pieceGeometry } from '../src/pieceview.js';

const DT = 1 / 120, T = (Math.PI * 2) / TURNS, spot = { id: 'x', name: 'x', features: [], rails: [], gates: [], bounds: [-9, 9, -9, 9], center: [0, 0], start: { x: 0, z: 0, yaw: 0, speed: 0 } };
const flat = (o = {}) => new World([spot], { size: 200, ...o });
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} is not ${b}`);
const walk = (x0 = -60, x1 = 60) => ({ type: 'box', x0, x1, z0: -60, z1: 60, h: 0.14, grind: '', mat: 'x' });
const P = (k, x = 0, z = 0, turn = 0) => ({ k, x, z, yaw: turn * T });

// roll at a piece along its own u axis from `u`, let go of the ollie at `pop` (or don't)
function ride(W, p, { u, v = 0, speed = 6, pop = null, secs = 5, push = false, press = null }) {
  const [x, z] = atPiece(p, u, v), s = createSkater(W, { x, z, yaw: p.yaw, speed }), log = []; let top = -9, held = 0;
  for (let i = 0; i < secs / DT; i++) {
    const inp = { ...emptyInput(), push }, at = inPiece(p, s.pos.x, s.pos.z)[0];
    if (pop !== null && !held && at > pop - 3) held = 1; if (held === 1) { inp.ollie = at < pop; if (at >= pop) held = 2; }
    if (press && held === 2) { inp.press = press; held = 3; }
    for (const ev of step(W, s, inp, DT)) log.push({ ...ev, u: at }); top = Math.max(top, s.pos.y);
  }
  return { s, log, top, u: inPiece(p, s.pos.x, s.pos.z)[0], has: (t) => log.find((e) => e.type === t) };
}

test('a piece is the same shape whichever way it is turned, on a sidewalk and on a hill', () => {
  for (const k of KIT) for (const turn of [0, 1, 5, 6, 11, 17, 23]) for (const W of [flat(), flat({ extra: [walk()] }), flat({ base: (x, z) => x * 0.05 + z * 0.03 })]) {
    const p = P(k.id, 7.25, -3.5, turn), y = new Yard(W), [a, b, c, d] = k.size, S = shapeOf(k.id), up = W.features.length ? 0.14 : 0; y.set([p]);
    for (let i = 0; i <= 8; i++) for (let j = 1; j < 4; j++) {
      // (a hair off every edge: on one, a turn decides which side of it you're on)
      const u = a + ((b - a) * i) / 8 + 0.0137, v = c + ((d - c) * j) / 4 + 0.0071, [x, z] = atPiece(p, u, v); let want = 0; for (const f of S.features) { const h = featureHeight(f, u, v); if (h !== null && h > want) want = h; }
      near(W.height(x, z) - (W.base ? W.base(x, z) : 0), up + want, 0.004, `${k.id} turned ${turn} at ${u.toFixed(2)}, ${v.toFixed(2)}`);
    }
    // the edges you grind lie on top of it, at the same angle
    for (const r of y.up[0].rails) for (const [x, h, z] of r.pts) { const [u, v] = inPiece(p, x, z); assert.ok(u > a - 0.1 && u < b + 0.1 && v > c - 0.1 && v < d + 0.1, `${k.id}: a rail outside it`); assert.ok(h - (W.base ? W.base(x, z) : 0) - up > 0.19, `${k.id}: a rail in the ground`); }
  }
});

test('every one of them rides: grinds lock on, ramps throw you, the wall is a wall', () => {
  for (const turn of [0, 5, 14]) {
    const go = (k, o) => { const W = flat(), p = P(k, 4, 9, turn), y = new Yard(W); y.set([p]); return ride(W, p, o); };
    for (const [k, v, pop, speed] of [['ledge', 0.3, -4.2, 6.5], ['bar', 0, -4.2, 6.5], ['rainbow', 0, -4.2, 6.5], ['bench', 0.24, -4.5, 6.5], ['pad', 1.1, -4.5, 6.5], ['barrier', 0.2, -4.2, 6.5], ['table', 0.38, -4.5, 6.5], ['stairs', 0, -3, 6.5]]) {
      const r = go(k, { u: -12, v, pop, speed }); assert.ok(r.has('grindStart'), `${k} turned ${turn}: no grind (${r.log.map((e) => e.type).join(' ')})`); assert.ok(!r.has('bail'), `${k}: slammed`);
    }
    const ki = go('kicker', { u: -8, speed: 6 }), ra = go('ramp', { u: -9, speed: 9 }); assert.ok(ki.top > 0.6 && !ki.has('bail'), `kicker ${ki.top}`); assert.ok(ra.top > 1.35 && !ra.has('bail'), `launch ramp ${ra.top}`);
    const q = go('quarter', { u: -8, speed: 7.5 }); assert.ok(q.top > 1.6 && !q.has('bail'), `up the quarter and out of it: ${q.top}`); assert.ok(q.u < 3, 'and back');
    const f = go('funbox', { u: -10, speed: 6.5 }); assert.ok(f.top > 0.74 && f.u > 5 && !f.has('bail'), `over the funbox ${f.u}`);
    const st = go('stairs', { u: -11, speed: 6.5, pop: -0.25 }); assert.ok(st.u > 4 && !st.has('bail'), `down the stairs ${st.u}`);
    const w = go('wall', { u: 0, v: -4, speed: 0.1 }); assert.ok(!w.has('bail'));
  }
  // straight at the side of the wall: you don't come out of the other side
  const W = flat(), p = P('wall'), y = new Yard(W); y.set([p]); const s = createSkater(W, { x: 4, z: 0, yaw: -Math.PI / 2, speed: 5 }); for (let i = 0; i < 240; i++) step(W, s, emptyInput(), DT);
  assert.ok(inPiece(p, s.pos.x, s.pos.z)[1] !== 0 && Math.abs(s.pos.x) < 200); const side = createSkater(W, { x: 0, z: 0, yaw: 0, speed: 0 });
  const [x, z] = atPiece(p, 0, -4), t = createSkater(W, { x, z, yaw: p.yaw - Math.PI / 2, speed: 5 }); let through = false; for (let i = 0; i < 300; i++) { step(W, t, emptyInput(), DT); if (inPiece(p, t.pos.x, t.pos.z)[1] > 0.3 && t.pos.y < 1) through = true; } assert.ok(!through, 'solid'); assert.ok(side);
  const H = groundUnder(Array.from({ length: 60 }, (_, i) => { const [a, b] = atPiece(P('stairs'), -1.5 + i * 0.1, 0.8); return { x: a, z: b }; }), (a, b) => { const V = flat(); new Yard(V).set([P('stairs')]); return V.height(a, b); }, 0.09); assert.ok(H.length);
  const V = flat(); new Yard(V).set([P('stairs')]); assert.equal(countStairs(groundUnder([atPiece(P('stairs'), -1.5, 0.8), atPiece(P('stairs'), 4, 0.8)].map(([a, b]) => ({ x: a, z: b })), (a, b) => V.height(a, b))).n, 5, 'five stairs count as five');
});

test('taking one away leaves the place as it was, and the other rails keep their numbers', () => {
  const W = flat({ extra: [walk()], rails: [{ kind: 'rail', pts: [[30, 0.5, 0], [34, 0.5, 0]] }] }), y = new Yard(W), sum = () => { let t = 0; for (let x = -12; x < 12; x += 0.31) for (let z = -12; z < 12; z += 0.37) t += W.height(x, z); return t; }, was = sum(), n = W.features.length;
  const L = [P('ledge', 0, 0, 3), P('bar', 5, 5, 8), P('quarter', -6, 4, 2)]; y.set(L); assert.ok(sum() > was + 1);
  const bar = y.up[1].rails[0], q = y.up[2].rails[0], id = q.id; assert.equal(W.rails[bar.id], bar); assert.ok(W.railsNear(5, 5).includes(bar));
  y.set([L[0], L[2]]); assert.ok(!W.railsNear(5, 5).includes(bar), 'the bar is gone'); assert.ok(W.rails.every((r, i) => r.id === i)); assert.equal(y.up.length, 2);
  const now = y.up[1].rails[0]; assert.ok(W.railsNear(now.pts[0][0], now.pts[0][2]).includes(now)); assert.equal(typeof id, 'number');
  const len = W.rails.length; for (let i = 0; i < 40; i++) { y.set([]); y.set(L); } assert.equal(W.rails.length, len, 'numbers are used again'); assert.equal(W.rails[0].pts[0][0], 30);
  y.set([]); assert.equal(W.features.length, n); near(sum(), was, 1e-9, 'as it was'); assert.equal(y.set([]), false, 'nothing to do');
  // only what differs is put up again
  y.set(L.slice(0, 2)); const first = y.up[0]; y.set(L); assert.equal(y.up[0], first);
});

test('where one may stand', () => {
  const W = flat({ extra: [walk(-60, 0)] }), no = (k, x, z, turn, o) => whyNot(W, P(k, x, z, turn), o);
  assert.equal(no('ledge', 10, 0, 0), ''); assert.equal(no('funbox', 0, 0, 0), '', 'half on the sidewalk is fine'); assert.match(no('ledge', 197, 0, 0), /edge of the map/); assert.match(no('ledge', 2, 0, 0, { rider: { x: 2, z: 0.4 } }), /standing here/); assert.equal(no('ledge', 2, 0, 0, { rider: { x: 9, z: 0.4 } }), '');
  assert.match(no('ledge', 12, 0, 0, { road: (x) => x > 11 }), /Cars drive/); assert.match(no('ledge', 12, 0, 0, { mine: MAX }), /all 30/); assert.match(no('ledge', 12, 0, 0, { mine: 3, all: MAX_ALL }), /all 60/);
  new Yard(W).set([P('pad', 20, 0, 6), P('wall', 30, 0, 0)]); assert.equal(no('bench', 20, 0, 6), '', 'a bench on a manual pad'); assert.match(no('ledge', 30, 0, 0), /No room/); assert.match(no('pad', 21, 3, 0) || no('ramp', 30, 1, 0), /No room/);
  const B = flat({ extra: [{ type: 'bowl', cx: 0, cz: 0, r0: 3, R: 2, D: 1.5, w: Math.sqrt(4 - 0.25) }] }); assert.match(whyNot(B, P('ledge')), /pool/); const sea = flat(); sea.water = () => 1; assert.match(whyNot(sea, P('ledge')), /water/);
  // stood on the pad, the bench is up there with it
  const V = flat(), y = new Yard(V); y.set([P('pad', 0, 0, 6), P('bench', 0, 0, 6)]); near(V.height(0, 0), 0.66, 1e-6, 'a bench on a pad'); near(footing(V, P('bar', 0, 0, 0)).lift > 0 ? 1 : 0, 1, 0, 'footing');
  near(offPiece(P('ledge', 0, 0, 0), ...atPiece(P('ledge'), 3.8, 0)), 2, 1e-9, 'how far off'); assert.equal(offPiece(P('ledge'), 0, 0), 0);
});

test('a spot as text: the same spot comes back, and rubbish does no harm', () => {
  const L = Array.from({ length: MAX }, (_, i) => snap({ k: KIT[i % KIT.length].id, x: Math.sin(i * 7) * 590, z: Math.cos(i * 3) * 590, yaw: i * 0.7 - 4 })), t = write(L);
  assert.equal(t.length, MAX * 7); assert.match(t, /^[A-Za-z0-9_-]+$/); const back = read(t); assert.equal(back.length, MAX);
  back.forEach((p, i) => { assert.equal(p.k, L[i].k); near(p.x, L[i].x, 1e-9, 'x'); near(p.z, L[i].z, 1e-9, 'z'); near(p.yaw, L[i].yaw, 1e-9, 'yaw'); }); assert.equal(write(back), t);
  for (const s of [null, undefined, 7, {}, '', 'AAA', '%%%%%%%', '~'.repeat(70), '_______', 'A_AAAAA', `${t.slice(0, 7)}!`.repeat(3)]) assert.ok(read(s).length <= 1, String(s));
  assert.equal(read(t.slice(0, 7).repeat(5)).length, 1, 'one in one place'); assert.equal(read(t + t).length, MAX); assert.equal(read(write(L), 3).length, 3);
  const q = snap({ k: 'bar', x: 1.13, z: -0.12, yaw: 6.27 }); assert.deepEqual([q.x, q.z, q.yaw], [1.25, 0, 0]); assert.equal(SNAP, 0.25); assert.ok(kitById('bar') && !kitById('gun'));
});

test('a party: every phone puts up the same pieces in the same order', () => {
  const a = [P('ledge', 1, 1), P('bar', 3, 1)], b = [P('pad', 9, 1), P('bar', 3, 1)], x = together([['k2', b], ['k1', a]]), y = together(new Map([['k1', a], ['k2', b]]));
  assert.deepEqual(x.map(writeOne), y.map(writeOne)); assert.equal(x.length, 3, 'the bar they both have is one bar'); const many = together(Array.from({ length: 5 }, (_, i) => [`p${i}`, Array.from({ length: 30 }, (_, j) => P('ledge', i * 20, j))])); assert.equal(many.length, MAX_ALL);
  const W = flat(), r = solidOf(W, a[0]); assert.ok(r.features.length && r.rails.length);
});

test('what is drawn is all there: every rail stands on posts as thick as they should be, and no face is a line', () => {
  let feet = 0;
  for (const K of KIT) {
    const P = pieceGeometry(K.id).pos, v = (i) => [P[i], P[i + 1], P[i + 2]], flatOnes = [];
    for (let i = 0; i < P.length; i += 9) {
      const [a, b, c] = [v(i), v(i + 3), v(i + 6)], e = b.map((q, k) => q - a[k]), f = c.map((q, k) => q - a[k]);
      if (Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) < 1e-7) flatOnes.push(i / 9);
    }
    assert.deepEqual(flatOnes, [], `${K.id}: faces with no area`);
    for (const q of shapeOf(K.id).look) if (q.t === 'foot') {
      feet++;
      const y = ((q.y0 || 0) + q.h) / 2, at = [];      // cut the drawing across, half way up the post
      for (let i = 0; i < P.length; i += 9) for (const [j, k] of [[0, 3], [3, 6], [6, 0]]) {
        const a = v(i + j), b = v(i + k); if ((a[1] - y) * (b[1] - y) >= 0) continue;
        const t = (y - a[1]) / (b[1] - a[1]), u = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; if (Math.hypot(u - q.u, z) < 0.05) at.push([u, z]);
      }
      for (const k of [0, 1]) { const w = Math.max(...at.map((p) => p[k])) - Math.min(...at.map((p) => p[k])); assert.ok(w > 0.045 && w < 0.07, `${K.id}: the post at ${q.u} is ${w} m across`); }
    }
  }
  assert.ok(feet >= 6, `${feet} posts`);
});
