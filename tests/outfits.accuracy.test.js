// What makes each of the city's own parks a place of its own (outfits.js): nothing of it in the way, paint that lies on what is ridden, the same for everyone, cheap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { OUTFITS, dressParks, kit } from '../src/outfits.js';
import { World, buildSpots } from '../src/world.js';
import { spotGeometry } from '../src/spotview.js';
import { corners, streetNear } from '../src/dressing.js';
import { BOOK, CAST } from '../src/story/book.js';
import { townOf } from '../src/story/towns.js';
import { createSkater, step, emptyInput } from '../src/physics.js';

const S = buildSpots(), ride = new World(S, { size: 250 }), H = (x, z) => ride.height(x, z), { world: W, town: T, blocks } = createCity(), O = T.outfits, NEW = O.filter((o) => OUTFITS[o.id]), spot = (id) => S.find((s) => s.id === id);
const marks = (o) => o.look.filter((q) => q.t === 'mark');

test('every one of the city\'s own parks has something of its own, and no two the same', () => {
  assert.deepEqual(O.map((o) => o.id).sort(), S.map((s) => s.id).sort()); for (const o of O) assert.ok(marks(o).length > 30, `${o.id}: ${marks(o).length} marks`);
  const of = NEW.map((o) => marks(o).map((q) => q.mat).sort().join()); assert.equal(new Set(of).size, of.length);
  assert.ok(NEW.filter((o) => o.items.some((q) => q.t === 'stands')).length >= 7 && NEW.filter((o) => o.poles.length).length >= 8);
});

test('the paint lies on what is ridden: every corner and every middle, on slopes and roofs too', () => {
  let steep = 0, n = 0;
  for (const o of NEW) for (const q of marks(o)) {
    const c = [0, 1, 2].map((k) => q.pts.reduce((a, p) => a + p[k], 0) / q.pts.length); n++;
    for (const [i, p] of q.pts.entries()) { const b = q.pts[(i + 1) % q.pts.length]; assert.ok(Math.abs(p[2] - H(p[0], p[1])) < 1e-9); for (const k of [0.25, 0.5, 0.75]) { const d = Math.abs(H(p[0] + (b[0] - p[0]) * k, p[1] + (b[1] - p[1]) * k) - p[2] - (b[2] - p[2]) * k); assert.ok(d < 0.03, `${o.id}: ${d.toFixed(3)} m off the ground at ${p}`); } }
    assert.ok(Math.abs(H(c[0], c[1]) - c[2]) < 0.013, `${o.id} at ${c}`); if (Math.max(...q.pts.map((p) => p[2])) - Math.min(...q.pts.map((p) => p[2])) > 0.2) steep++;
  }
  assert.ok(n > 1500 && steep > 50, `${n} marks, ${steep} on slopes`);
});

test('nothing stands on a park, in a street, in a house, in a tree or in another thing', () => {
  const near = streetNear(T.roads), others = [...T.lamps, ...T.traffic.signals, ...T.traffic.signs, ...T.furniture.hydrants, ...T.furniture.bins], clear = (x, z, what, pad) => {
    for (const s of [...W.spots, ...W.pockets]) { const b = s.bounds; assert.ok(!(x > b[0] && x < b[1] && z > b[2] && z < b[3]), `${what} on ${s.id} (${x.toFixed(1)}, ${z.toFixed(1)})`); }
    const e = near(x, z); if (e) assert.ok(e.d > e.r.hw + 2, `${what} in the street (${x.toFixed(1)}, ${z.toFixed(1)})`);
    for (const b of blocks.near) assert.ok(Math.abs(x - b.x) > b.sx / 2 + pad || Math.abs(z - b.z) > b.sz / 2 + pad, `${what} in house ${b.id} (${x.toFixed(1)}, ${z.toFixed(1)})`);
    for (const t of T.trees) assert.ok(Math.hypot(t.x - x, t.z - z) > 0.5, `${what} in a tree (${x.toFixed(1)}, ${z.toFixed(1)})`);
  };
  for (const o of NEW) {
    for (const q of o.items) { const C = corners(q); for (let i = 0; i < 4; i++) for (const k of [0, 0.25, 0.5, 0.75]) { const a = C[i], b = C[(i + 1) % 4]; clear(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, `${o.id}: ${q.t}`, 0.1); } for (const p of T.dressing) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > (q.t === 'stands' && p.t === 'stands' ? 5.5 : 1.6), `${o.id}: ${q.t} in ${p.t}`); for (const p of others) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1.5, `${o.id}: ${q.t} at a post`); }
    for (const p of o.poles) { clear(p.x, p.z, `${o.id}: pole`, 0.15); assert.ok(Math.abs(W.height(p.x, p.z) - p.h) < 0.02, 'as solid as it looks'); for (const q of T.dressing) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1, `${o.id}: pole in ${q.t}`); }
  }
});

test('the stands look at their park', () => {
  for (const o of NEW) for (const q of o.items.filter((i) => i.t === 'stands')) { const b = spot(o.id).bounds, x = Math.max(b[0], Math.min(b[1], q.x)), z = Math.max(b[2], Math.min(b[3], q.z)), d = Math.hypot(x - q.x, z - q.z); assert.ok(d < 9, `${o.id}: ${d.toFixed(1)} m away`); assert.ok(((x - q.x) * Math.sin(q.yaw) + (z - q.z) * Math.cos(q.yaw)) / d > 0.9, `${o.id} looks away`); }
});

test('the parks ride as they did: the same ground, the same edges, the same run', () => {
  for (const s of S) { const b = s.bounds; for (let x = b[0] + 0.3; x < b[1]; x += 1.7) for (let z = b[2] + 0.3; z < b[3]; z += 1.7) assert.ok(Math.abs(W.height(x, z) - H(x, z)) < 1e-9, `${s.id} at ${x}, ${z}`); }
  for (const id of ['mega-ramp', 'kicker-canyon', 'titan-mega']) { const at = spot(id).start, go = (w) => { const k = createSkater(w, at), i = emptyInput(); for (let n = 0; n < 900; n++) step(w, k, i, 1 / 120); return [k.pos.x, k.pos.y, k.pos.z]; }; assert.deepEqual(go(W), go(ride), id); }
});

test('the flags hang over your head between their poles, and the last corner of every cloth hangs free of the ground', () => {
  for (const o of NEW) for (const q of o.look.filter((l) => l.t === 'flag')) assert.ok(Math.min(...q.pts.map((p) => p[1])) > 2.3, `${o.id}: ${Math.min(...q.pts.map((p) => p[1]))}`);
});

test('paint is left out where it would bend, and a pen draws what it is told', () => {
  const K = kit((x) => (x < 0 ? 0 : x)); assert.equal(K.rect(-3, -1, 0, 1, 'line'), true); assert.equal(K.rect(-1, 1, 0, 1, 'line'), false); assert.equal(K.rect(1, 2, 0, 1, 'line'), true); assert.deepEqual(K.out.look[1].pts.map((p) => p[2]), [1, 2, 2, 1]);
  const R = kit(() => 0); R.ring(5, 5, 2, 0.3, 'red', 24); for (const q of R.out.look) for (const p of q.pts) { const d = Math.hypot(p[0] - 5, p[1] - 5); assert.ok(Math.abs(d - 2) < 1e-9 || Math.abs(d - 1.7) < 1e-9); }
  const L = kit(() => 0); L.line([0, 0], [0, 10], 0.2, 'line', [3, 1]); assert.equal(L.out.look.length, 3); assert.equal(Math.max(...L.out.look.flatMap((q) => q.pts.map((p) => p[1]))), 10);
});

test('the same for everyone, and cheap', () => {
  assert.deepEqual(dressParks(S, H), dressParks(buildSpots(), H)); const n = O.map((o) => spotGeometry([o]).pos.length / 9); assert.ok(Math.max(...n) < 2600 && n.reduce((a, b) => a + b, 0) < 11000, n.join());
});

test('out of the way of every ride in the story: a rider passes with room', () => {
  const things = NEW.flatMap((o) => [...o.poles.map((p) => ({ at: [[p.x, p.z]], what: `${o.id}: pole` })), ...o.items.map((q) => { const C = corners(q); return { what: `${o.id}: ${q.t}`, at: [[q.x, q.z], ...C.flatMap((a, i) => [0, 0.25, 0.5, 0.75].map((k) => [a.x + (C[(i + 1) % 4].x - a.x) * k, a.z + (C[(i + 1) % 4].z - a.z) * k]))] }; })]), bad = [];
  let n = 0; for (const m of [...BOOK.missions, ...BOOK.jobs].filter((q) => townOf(q) === 'city')) for (const [i, st] of m.stages.entries()) {
    const pts = st.pts || st.items || (st.to && [st.to]); if (!pts) continue; const last = i && m.stages[i - 1], c = CAST[last && last.type === 'talk' ? last.who : m.giver], b = last && last.zone && W.spot(last.zone), s = st.start || (b && b.start) || (c.when ? c.when.at(-1)[1] : c.at); if (!s) continue;
    const P = [Array.isArray(s) ? s : [s.x, s.z], ...pts.map((p) => (Array.isArray(p) ? p : [p.x, p.z]))]; n++;
    for (let k = 1; k < P.length; k++) { const [ax, az] = P[k - 1], dx = P[k][0] - ax, dz = P[k][1] - az, l = dx * dx + dz * dz || 1; for (const q of things) { const d = Math.min(...q.at.map(([x, z]) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)); return Math.hypot(x - ax - dx * t, z - az - dz * t); })); if (d < 1) bad.push(`${m.name}: ${q.what} at ${q.at[0].map((v) => v.toFixed(1))}, ${d.toFixed(1)} m`); } }
  }
  assert.ok(n > 40, `${n}`); assert.deepEqual(bad, []);
});
