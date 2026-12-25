// Kickline City's street spots: where they stand, that they can be ridden, what finds them and makes them yours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity, corridor } from '../src/citystreets.js';
import { pocketAt, PocketTour } from '../src/pocketspots.js';
import { spotGeometry } from '../src/spotview.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { Progress, freshProgress, mergeProgress, ACHIEVEMENTS, gearById } from '../src/progress.js';

const { world: W, town: T, blocks } = createCity(), P = W.pockets, DT = 1 / 120;
const spot = (id) => P.find((p) => p.id === id);
const over = (a, x0, x1, z0, z1) => a[0] < x1 && a[1] > x0 && a[2] < z1 && a[3] > z0;
// the spot's own axes: where (u, v) is, and the heading that rides along +u, turned by `off`
const yawOf = (p, off = 0) => { const a = p.at(0, 0), b = p.at(1, 0); return Math.atan2(b[0] - a[0], b[1] - a[1]) + off; };
const h = (p, u, v) => W.height(...p.at(u, v));

// a rider rolls from (u, v) and pops at each `pops` = { at: u, flip, steer }. Returns everything that happened.
function ride(p, { u, v, speed = 7, off = 0, pops = [], tour = null, secs = 6, push = false, until = () => false }) {
  const [x, z] = p.at(u, v), s = createSkater(W, { x, z, yaw: yawOf(p, off), speed }), log = [], o = p.at(0, 0), e = p.at(1, 0), dx = e[0] - o[0], dz = e[1] - o[1];
  let k = 0, hold = 0;
  for (let i = 0; i < secs / DT; i++) {
    const inp = { ...emptyInput(), push }, at = (s.pos.x - o[0]) * dx + (s.pos.z - o[1]) * dz, q = pops[k];
    if (q && s.grounded && at > q.at - 0.35 * speed && !hold) hold = 1;
    if (hold === 1) { inp.ollie = true; if (at >= q.at) { inp.ollie = false; hold = 2; } }
    if (hold === 2 && !s.grounded && q.flip) { inp.press = q.flip; hold = 3; }
    if (hold >= 2 && s.grounded && at > q.at + 0.4) { k++; hold = 0; }
    if (tour) tour.at(s.pos.x, s.pos.z);
    for (const ev of step(W, s, inp, DT)) { const mine = tour && tour.event(ev, { rail: s.grind && s.grind.rail, y: s.pos.y }); log.push({ ...ev, u: at, y: s.pos.y, on: s.grind && s.grind.rail, mine }); }
    if (until(s, at, log)) break;
  }
  return { s, log, u: (s.pos.x - o[0]) * dx + (s.pos.z - o[1]) * dz };
}

test('nine of them, each clear of the parks, the buildings, the streets, the trees and each other', () => {
  for (const n of [P.length, new Set(P.map((p) => p.id)).size, new Set(P.map((p) => p.name)).size]) assert.equal(n, 9);
  for (const p of P) {
    const b = p.bounds; assert.ok(Math.max(...b.map(Math.abs)) < W.size - 12, `${p.id} is well inside the city`);
    for (const s of W.spots) assert.ok(!over(b, ...s.bounds), `${p.id} on ${s.id}`);
    for (const q of P) if (q !== p) assert.ok(!over(b, ...q.bounds), `${p.id} on ${q.id}`);
    for (const q of blocks.near) assert.ok(!over(b, q.x - q.sx / 2, q.x + q.sx / 2, q.z - q.sz / 2, q.z + q.sz / 2), `${p.id} under building ${q.id}`);
    for (const r of T.roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], c = r.pts[i], k = corridor(r); const kx = a.x === c.x ? k : 0, kz = k - kx; assert.ok(!over(b, Math.min(a.x, c.x) - kx, Math.max(a.x, c.x) + kx, Math.min(a.z, c.z) - kz, Math.max(a.z, c.z) + kz), `${p.id} on street ${r.id}`); }
    for (const list of [T.lamps, T.traffic.signals, T.traffic.signs, T.furniture.hydrants, T.furniture.bins]) for (const t of list) assert.notEqual(pocketAt(P, t.x, t.z), p, `street furniture on ${p.id}`);
    const own = new Set(p.trees.map((t) => `${t.x},${t.z}`));
    for (const t of T.trees) if (pocketAt(P, t.x, t.z) === p) assert.ok(own.has(`${t.x},${t.z}`), `a street tree on ${p.id}`);
  }
});

test('everything built stays on its own lot, and what you see is as high as what you ride', () => {
  for (const p of P) {
    const b = p.bounds;
    for (const l of p.look) assert.ok(l.x0 >= b[0] - 1e-6 && l.x1 <= b[1] + 1e-6 && l.z0 >= b[2] - 1e-6 && l.z1 <= b[3] + 1e-6, `${p.id}: ${l.t} off its lot`);
    for (const r of p.rails) for (const q of r.pts) assert.ok(q[0] >= b[0] && q[0] <= b[1] && q[2] >= b[2] && q[2] <= b[3], `${p.id}: a rail off its lot`);
    for (const l of p.look) {
      if (l.t === 'block') assert.ok(W.height((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2) >= l.h - 1e-6, `${p.id}: a block you would fall into`);
      if (l.t === 'bank') for (const k of [0.1, 0.5, 0.9]) {
        const x = l.axis === 'x' ? l.x0 + (l.x1 - l.x0) * k : (l.x0 + l.x1) / 2, z = l.axis === 'z' ? l.z0 + (l.z1 - l.z0) * k : (l.z0 + l.z1) / 2;
        assert.ok(Math.abs(W.height(x, z) - (l.h0 + (l.h1 - l.h0) * k)) < 0.02, `${p.id}: a bank that is not the height it looks (${W.height(x, z)})`);
      }
    }
    // a ledge sits on the edge of something exactly as high; a handrail is over the ground by a hand's height
    for (const r of p.rails) for (let i = 1; i < r.pts.length; i++) for (const k of [0.2, 0.5, 0.8]) {
      const a = r.pts[i - 1], c = r.pts[i], x = a[0] + (c[0] - a[0]) * k, y = a[1] + (c[1] - a[1]) * k, z = a[2] + (c[2] - a[2]) * k;
      let top = 0; for (const [dx, dz] of [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]]) top = Math.max(top, W.height(x + dx, z + dz));
      if (r.kind === 'ledge') assert.ok(Math.abs(top - y) < 0.06, `${p.id}: a ledge at ${y.toFixed(2)} over ${top.toFixed(2)}`);
      else assert.ok(y - top > 0.3 && y - top < 1.15, `${p.id}: a rail ${(y - top).toFixed(2)} m up`);
    }
  }
});

test('every rail of every spot is in the world, so it can be ground', () => {
  for (const p of P) { assert.ok(p.rails.length >= 2, p.id); for (const r of p.rails) assert.ok(W.rails.includes(r), `${p.id}: a rail the physics does not know`); }
});

test('down the steps: a normal run clears the seven and the eight, and rolls away', () => {
  for (const [id, from, edge, v, high, foot] of [['union-steps', 30, 46, -2.9, 1.2, 48.7], ['schoolhouse', 20, 34, 1.1, 1.44, 37.1]]) {
    const p = spot(id); assert.ok(Math.abs(h(p, from, v) - high) < 1e-6, `${id}: the run-up is on top`); assert.ok(h(p, foot + 0.2, v) < 0.01, `${id}: the ground is at the foot`);
    for (const speed of [6.5, 8]) {
      const r = ride(p, { u: from, v, speed, pops: [{ at: edge - 0.35 }], until: (s, u) => u > foot + 6 }), land = r.log.find((e) => e.type === 'land');
      assert.ok(land && land.u > foot - 0.4 && land.y < 0.05, `${id} at ${speed} m/s: landed at ${land && land.u.toFixed(1)}, ${land && land.y.toFixed(2)} up`);
      assert.ok(!r.log.some((e) => e.type === 'bail') && r.u > foot + 6 && r.s.grounded, `${id} at ${speed} m/s: rolled away`);
    }
    // each step is a step: it only ever goes down, a fair height at a time
    let was = high, drops = 0; for (let u = edge - 0.1; u < foot; u += 0.05) { const y = h(p, u, v); assert.ok(y <= was + 1e-9 && was - y < 0.2, 'one step at a time'); if (y < was) drops++; was = y; } assert.equal(drops, id === 'schoolhouse' ? 8 : 7);
  }
});

test('the run-ups run: up every bank without falling, from the flat to the top', () => {
  for (const [id, u, v, speed, to, high] of [['union-steps', 0.2, 1, 7, 13, 1.2], ['schoolhouse', -5.5, 0, 7, 8, 1.44], ['library-banks', 11.5, 3, 7, 18.2, 1.35], ['dock-nine', 6, -1.3, 7, 16, 1.05], ['courtyard', 17, 0, 7, 28, 1.2], ['red-curb', 24, 0, 6, 31, 0.85]]) {
    const p = spot(id), r = ride(p, { u, v, speed, secs: 5, until: (s, at) => at > to });
    assert.ok(!r.log.some((e) => e.type === 'bail'), `${id}: fell`); assert.ok(r.u > to - 0.01, `${id}: got to ${r.u.toFixed(1)} of ${to}`); assert.ok(Math.max(r.s.pos.y, h(p, to, v)) >= high - 0.05, id);
  }
});

const fresh = () => { const prog = new Progress(freshProgress(), () => 1); return { prog, tour: new PocketTour(P, prog) }; };

test('found once, when you ride onto it; stepping over the line and back is not news', () => {
  const { prog, tour } = fresh(), p = spot('picnic'), b = p.bounds, z = p.center[1];
  assert.equal(tour.at(b[0] - 5, z), null); const c = tour.at(b[0] + 1, z); assert.equal(c.here, p); assert.equal(c.found, true);
  assert.equal(tour.at(b[0] - 1, z), null, 'a metre over the line'); assert.equal(tour.at(b[0] + 1, z), null);
  assert.equal(tour.at(b[0] - 9, z).here, null, 'gone'); assert.equal(tour.at(b[0] + 1, z).found, false, 'found before');
  assert.equal(prog.stat('pockets'), 1); assert.equal(prog.stat('owned'), 0); assert.equal(prog.d.xp, 60);
});

test('a kickflip down the eight makes it yours; an ollie does not, nor a kickflip on the flat', () => {
  const p = spot('schoolhouse'), run = (pops, u = 20) => { const { prog, tour } = fresh(); const r = ride(p, { u, v: 1.1, speed: 7.5, pops, tour, until: (s, at) => at > 45 }); return { r, own: prog.d.pockets.schoolhouse, xp: prog.d.xp }; };
  assert.equal(run([{ at: 33.6 }]).own, 1); assert.equal(run([{ at: 25, flip: 'flip' }], 12).own, 1);
  const k = run([{ at: 33.6, flip: 'flip' }]); assert.ok(k.r.log.some((e) => e.type === 'land' && e.air.flips.length), 'landed a flip'); assert.equal(k.own, 2); assert.equal(k.xp, 210);
});

test('grinding is what it asks for: that rail, ridden out clean', () => {
  for (const [id, u, v, at, speed] of [['union-steps', 34, -2, 41, 7], ['picnic', 3, -4.38, 6, 7.5], ['dock-nine', 8, 6, 12.6, 8]]) {
    const { prog, tour } = fresh(), p = spot(id), r = ride(p, { u, v, speed, pops: [{ at }], tour, secs: 7, until: (s, at2, log) => log.some((e) => e.type === 'grindEnd') });
    const st = r.log.find((e) => e.type === 'grindStart'); assert.ok(st, `${id}: caught the rail`); assert.equal(st.on.tag, p.goal.tag, id);
    const end = r.log.find((e) => e.type === 'grindEnd'); assert.ok(end.clean && end.time > 0.25, `${id}: ${end.time} s`); assert.equal(prog.d.pockets[id], 2, id);
  }
  // the rules themselves, event by event
  const { prog, tour } = fresh(), c = spot('red-curb'); tour.at(...c.center);
  const long = c.rails.find((r) => r.tag === 'long'), other = c.rails.find((r) => r.tag !== 'long'), go = (rail, name, clean = true, time = 1) => { tour.event({ type: 'grindStart', name }, { rail }); return tour.event({ type: 'grindEnd', name, clean, time }); };
  assert.equal(go(other, 'Boardslide'), null, 'another curb'); assert.equal(go(long, '50-50 Grind'), null, 'a grind is not a slide'); assert.equal(go(long, 'Boardslide', false), null, 'fell off it'); assert.equal(go(long, 'Boardslide', true, 0.1), null, 'a touch');
  assert.equal(go(long, 'Boardslide'), c); assert.equal(go(long, 'Boardslide'), null, 'already yours'); assert.equal(prog.stat('owned'), 1);
});

test('Elm Square wants four different edges in one visit; the Courtyard a five trick combo', () => {
  const { prog, tour } = fresh(), e = spot('elm-square'), go = (rail) => { tour.event({ type: 'grindStart' }, { rail }); return tour.event({ type: 'grindEnd', name: '50-50 Grind', clean: true, time: 0.5 }); };
  tour.at(...e.center); const [a, b, c, d] = e.rails;
  assert.equal(go(a), null); assert.equal(go(a), null, 'the same one twice is one'); go(b); go(c); tour.event({ type: 'bail' }); assert.equal(go(d), null, 'a fall starts it over'); go(a); go(b); assert.equal(go(c), e);
  const y = spot('courtyard'); tour.at(0, 0); tour.at(...y.center); assert.equal(tour.bank({ count: 4 }), null); assert.equal(tour.bank(null), null); assert.equal(tour.bank({ count: 5 }), y); assert.equal(prog.stat('owned'), 2);
});

test('every goal can be met with what is there, and says so plainly', () => {
  for (const p of P) { const G = p.goal; assert.ok(G.label.length < 52, `${p.id}: ${G.label}`); if (G.type === 'rail') assert.ok(p.rails.some((r) => r.tag === G.tag), p.id); if (G.type === 'edges') assert.ok(p.rails.length >= G.n); }
});

test('saves: two devices add up, old saves still load, and the rewards come at eight', () => {
  const a = freshProgress(), b = freshProgress(); a.pockets = { picnic: 2, 'dock-nine': 1 }; b.pockets = { picnic: 1, courtyard: 1 }; b.updated = 9;
  assert.deepEqual(mergeProgress(a, b).pockets, { picnic: 2, 'dock-nine': 1, courtyard: 1 }); assert.deepEqual(mergeProgress(b, a).pockets, mergeProgress(a, b).pockets);
  const old = freshProgress(); delete old.pockets; assert.deepEqual(mergeProgress(old, a).pockets, a.pockets); assert.equal(new Progress(old).stat('pockets'), 0);
  const p = new Progress(freshProgress(), () => 1); for (const q of P.slice(1, 8)) p.pocket(q.id, true); p.check(); assert.ok(p.has('pockets-3') && !p.has('pockets-8'));
  p.pocket(P[0].id); p.check(); assert.ok(p.has('pockets-8') && !p.has('owned-8')); assert.ok(p.unlocked(gearById('shoes-curb')) && !p.unlocked(gearById('deck-brick')));
  p.pocket(P[0].id, true); p.check(); assert.ok(p.has('owned-8') && p.unlocked(gearById('deck-brick')));
  for (const id of ['pockets-8', 'owned-8']) assert.equal(ACHIEVEMENTS.find((x) => x.id === id).goal, 8);
});

test('cheap to draw: a few thousand triangles for them all, every face the right way out', () => {
  const { pos, nor } = spotGeometry(P), n = pos.length / 9;
  assert.ok(n > 500 && n < 9000, `${n} triangles`);
  for (let i = 0; i < n; i++) {
    const v = (q, k) => pos[i * 9 + q * 3 + k], e = [0, 1, 2].map((k) => v(1, k) - v(0, k)), f = [0, 1, 2].map((k) => v(2, k) - v(0, k)), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    assert.ok(Math.hypot(...x) > 1e-7, 'no empty triangles'); assert.ok(x[0] * nor[i * 9] + x[1] * nor[i * 9 + 1] + x[2] * nor[i * 9 + 2] > 0, `triangle ${i} faces in`);
  }
  // paving is under your wheels, not over them, and what stands on a lot is seen from above
  for (let i = 0; i < n; i++) if (nor[i * 9 + 1] > 0.999) { const c = [0, 1, 2].map((k) => (pos[i * 9 + k] + pos[i * 9 + 3 + k] + pos[i * 9 + 6 + k]) / 3); const g = Math.max(...[[0, 0], [0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].map(([dx, dz]) => W.height(c[0] + dx, c[2] + dz))); assert.ok(c[1] <= g + 0.35, `a surface floating at ${c}`); }
});

test('the empty lot is flat and bare, and yours when you build there and nowhere else', () => {
  const p = spot('empty-lot'), { prog, tour } = fresh(), [x0, x1, z0, z1] = p.bounds; for (let x = x0 + 0.5; x < x1; x += 0.5) for (let z = z0 + 0.5; z < z1; z += 0.5) assert.ok(W.height(x, z) < 0.01, `something at ${x},${z}`);
  assert.ok(x1 - x0 >= 15 && z1 - z0 >= 50); tour.at(...spot('picnic').center); assert.equal(tour.built(), null); tour.at(...p.center); assert.equal(tour.bank({ count: 9 }), null); assert.equal(prog.d.pockets['empty-lot'], 1);
  assert.equal(tour.built(), p); assert.equal(prog.d.pockets['empty-lot'], 2); assert.equal(tour.built(), null, 'once');
});
