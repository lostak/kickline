// Streets that bend (src/streets.js, newtown.js bendStreets): the sidewalk goes on round the outside of a bend, no gap and no step, and a street that
// turns a corner in a made town turns it in a round.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStreets, SIDEWALK_W, CURB_H, roadHalfWidth, evenWidths, EVEN, realHalfWidth, widen } from '../src/streets.js';
import { bendStreets, BEND, townPlan, buildNew } from '../src/newtown.js';
import { makeFrame } from '../src/geo.js';
import { World } from '../src/world.js';

const F = makeFrame(40, -100, 0), street = (pts) => ({ type: 'way', id: 1, tags: { highway: 'residential', width: '8' }, geometry: pts.map(([x, z]) => F.toGeo(x, z)) });
const make = (pts, more = {}) => { const S = buildStreets({ around: [street(pts)], frame: F, radius: 300, ...more }), W = new World([], { size: 300, extra: S.features }); return { ...S, W }; };
const hw = roadHalfWidth({ highway: 'residential', width: '8' });
// walks along `pts` at `off` from the middle (left -, right +), round the outside in small turns; returns the heights met
const walk = (W, pts, off) => { const H = []; pts.slice(1).forEach((b, i) => { const a = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let d = i ? 0 : 6; d < l - (i === pts.length - 2 ? 6 : 0); d += 0.4) H.push(W.height(a[0] + Math.cos(t) * d - Math.sin(t) * off, a[1] + Math.sin(t) * d + Math.cos(t) * off)); const c = pts[i + 2]; if (c) { let u = Math.atan2(c[1] - b[1], c[0] - b[0]) - t; u = Math.atan2(Math.sin(u), Math.cos(u)); if (u * off < 0) for (let k = 0; k <= 12; k++) H.push(W.height(b[0] - Math.sin(t + u * k / 12) * off * 0.995, b[1] + Math.cos(t + u * k / 12) * off * 0.995)); } }); return H; };

test('the sidewalk goes round the outside of a bend, at one height', () => {
  for (const turn of [0.2, -0.35, 0.6, -0.8]) {
    const pts = [[-40, 0], [0, 0], [40 * Math.cos(turn), 40 * Math.sin(turn)]], out = turn > 0 ? -1 : 1, S = make(pts); assert.ok(S.count.bend >= 1, `turn ${turn}`);
    for (const off of [hw + 0.3, hw + SIDEWALK_W / 2, hw + SIDEWALK_W - 0.3]) { const H = walk(S.W, pts, out * off); assert.ok(H.length > 100); assert.ok(H.every((h) => Math.abs(h - CURB_H) < 0.005), `turn ${turn}, ${off.toFixed(1)} m out: ${Math.min(...H)}`); }
    // and the street itself stays free
    assert.ok(walk(S.W, pts, out * (hw - 0.3)).every((h) => Math.abs(h) < 0.005));
  }
});
test('it is carried over the short bits a bend is drawn with, and over no gap that is meant to be one', () => {
  const arc = [[-40, 0], [0, 0], [2, 0.3], [3.9, 1], [5.6, 2.1], [35, 26]], S = make(arc); const H = walk(S.W, arc, -(hw + 1)); assert.ok(H.every((h) => Math.abs(h - CURB_H) < 0.005), `lowest ${Math.min(...H)}`);
  assert.equal(make([[-40, 0], [0, 0], [40, 0]]).count.bend, 0, 'none on a straight'); assert.equal(make([[-40, 0], [0, 0], [30, 25]], { inPark: (x, z) => Math.hypot(x, z) < 12 }).count.bend, 0, 'none in the park');
});
test('a smooth bend of many short bits has its sidewalk all the way round, on both sides (Riverslide, 9.3 m of them)', () => {
  for (const r of [14, 9]) {
    const arc = [[-40, 0]]; for (let k = 0; k <= 8; k++) { const t = k / 8 * 1.5; arc.push([r * Math.sin(t), r * (1 - Math.cos(t))]); } const e = arc.at(-1); arc.push([e[0] + 40 * Math.cos(1.5), e[1] + 40 * Math.sin(1.5)]);
    assert.ok(Math.hypot(arc[2][0] - arc[1][0], arc[2][1] - arc[1][1]) < 3); const S = make(arc);
    for (const off of [-(hw + 0.4), -(hw + 1.1), -(hw + 1.8)]) { const H = walk(S.W, arc, off); assert.ok(H.every((h) => Math.abs(h - CURB_H) < 0.005), `radius ${r}, ${off.toFixed(1)}: ${Math.min(...H)}`); }
    for (let t = 0.1; t < 1.4; t += 0.05) assert.ok(Math.abs(S.W.height((r - hw - 1) * Math.sin(t), r - (r - hw - 1) * Math.cos(t)) - CURB_H) < 0.005, `radius ${r}, inside`);
    assert.ok(walk(S.W, arc, -(hw - 0.3)).every((h) => Math.abs(h) < 0.005), 'the street stays free');
  }
});
test('and where the map cuts the street in two in the middle of that bend', () => {
  const r = 12, at = (t) => [r * Math.sin(t), r * (1 - Math.cos(t))], K = [...Array(9)].map((_, k) => at(k / 8 * 1.5)), e = K.at(-1), one = [[-40, 0], ...K.slice(0, 5)], two = [...K.slice(4), [e[0] + 40 * Math.cos(1.5), e[1] + 40 * Math.sin(1.5)]];
  for (const flip of [false, true]) {
    const S = buildStreets({ around: [street(one), { ...street(flip ? [...two].reverse() : two), id: 2 }], frame: F, radius: 300 }), W = new World([], { size: 300, extra: S.features });
    for (let t = 0.1; t < 1.4; t += 0.05) for (const off of [hw + 0.4, hw + 1.1, hw + 1.8]) for (const q of [r - off, r + off]) assert.ok(Math.abs(W.height(q * Math.sin(t), r - q * Math.cos(t)) - CURB_H) < 0.005, `${flip} ${t.toFixed(2)} ${q.toFixed(1)}`);
  }
});
test('two runs that meet become one street with a round corner; three do not', () => {
  const q = (pts, width = 8) => ({ pts: pts.map(([x, z]) => ({ x, z })), width, name: 'Elder Street', tags: {} }), one = bendStreets([q([[-50, 0], [0, 0]]), q([[0, 0], [0, 60]])]); assert.equal(one.length, 1);
  const p = one[0].pts, c = { x: -BEND.r, z: BEND.r }; assert.equal(p.length, BEND.steps + 3); assert.deepEqual([p[0], p.at(-1)], [{ x: -50, z: 0 }, { x: 0, z: 60 }]); for (const v of p.slice(1, -1)) assert.ok(Math.abs(Math.hypot(v.x - c.x, v.z - c.z) - BEND.r) < 1e-9);
  assert.equal(bendStreets([q([[-50, 0], [0, 0]]), q([[0, 0], [0, 60]]), q([[0, 0], [50, 0]])]).length, 3); assert.equal(bendStreets([q([[-50, 0], [0, 0]]), q([[0, 0], [0, 60]], 13)]).length, 2, 'not a street into an avenue');
  const ring = bendStreets([q([[0, 0], [50, 0]]), q([[50, 0], [50, 50]]), q([[50, 50], [0, 50]]), q([[0, 50], [0, 0]])]); assert.equal(ring.length, 1, 'a ring ends');
});
test('made towns: no street turns sharply, none is lost, and no house stands in one', () => {
  for (const n of [22, 24, 26, 40]) {
    const p = townPlan(n), len = (l) => l.reduce((s, q) => s + q.pts.slice(1).reduce((m, b, i) => m + Math.hypot(b.x - q.pts[i].x, b.z - q.pts[i].z), 0), 0); assert.ok(p.streets.length < p.roads.length && len(p.streets) > len(p.roads) * 0.95 && len(p.streets) <= len(p.roads) + 1e-6);
    for (const q of p.streets) for (let i = 1; i < q.pts.length - 1; i++) { const [a, b, c] = q.pts.slice(i - 1, i + 2), t = Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x); assert.ok(Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < 0.45, `town ${n}: a sharp turn`); }
    for (const q of p.streets) for (const v of q.pts) for (const h of p.buildings) { const X = h.pts.map((e) => e.x), Z = h.pts.map((e) => e.z); assert.ok(Math.hypot(Math.max(Math.min(...X) - v.x, 0, v.x - Math.max(...X)), Math.max(Math.min(...Z) - v.z, 0, v.z - Math.max(...Z))) > q.width / 2 + SIDEWALK_W, `town ${n}: a house in the way`); }
    assert.ok(buildNew(n)({}).streetCount.bend > 10);
  }
});

test('a street keeps its curbs where the map cuts it: one width from crossing to crossing, and every other width as the map says', () => {
  const way = (name, pts, hw, more = {}) => ({ pts: pts.map(([x, z]) => ({ x, z })), hw, tags: { highway: 'secondary', name, ...more } });
  // Main St: 4 lanes, 5 before the lights, then across Oak St with 3; Oak St; a lane that turns off sharply
  const R = [way('Main', [[0, 0], [60, 0]], 6.4), way('Main', [[60, 0], [100, 3]], 8), way('Main', [[100, 3], [200, 3]], 5), way('Oak', [[100, -50], [100, 3], [100, 60]], 3.5), way('Oak', [[100, 60], [100, 140]], 3.5)];
  assert.deepEqual(evenWidths(R), [8, 8, 5, 3.5, 3.5], 'as wide as its widest piece, as far as the crossing');
  assert.deepEqual(evenWidths([...R].reverse().map((r) => ({ ...r, pts: [...r.pts].reverse() }))), [3.5, 3.5, 5, 8, 8], 'whichever way it is mapped');
  // never far beyond what its lanes say, and not round a corner, into another street, or from one way to two
  assert.deepEqual(evenWidths([way('A', [[0, 0], [50, 0]], 3), way('A', [[50, 0], [90, 0]], 9)]), [3 + EVEN.MOST, 9]);
  for (const b of [way('A', [[50, 0], [50, 60]], 6), way('B', [[50, 0], [90, 0]], 6), way('A', [[50, 0], [90, 0]], 6, { oneway: 'yes' })]) assert.deepEqual(evenWidths([way('A', [[0, 0], [50, 0]], 4), b]), [4, 6]);
  // another street ending there makes it a crossing
  assert.deepEqual(evenWidths([way('A', [[0, 0], [50, 0]], 4), way('A', [[50, 0], [90, 0]], 6), way('C', [[50, 0], [50, 40]], 3)]), [4, 6, 3]);
});

test('streets are as wide as the ones measured: lanes and parked cars, in North America also where the map says nothing of parking', () => {
  const w = (t, region = 'na') => +(2 * realHalfWidth(t, region)).toFixed(2);
  // (measured from sidewalk to sidewalk, Dec 27 2026: 16 m between those of a two-way residential street, 20 at a tertiary, 22 at a secondary road; with ours it is these and 2.2 m, and strips of grass)
  assert.equal(w({ highway: 'residential' }), 10); assert.equal(w({ highway: 'residential', oneway: 'yes' }), 8.6); assert.equal(w({ highway: 'tertiary', lanes: '2' }), 10.8); assert.equal(w({ highway: 'secondary', lanes: '3' }), 14); assert.equal(w({ highway: 'secondary', lanes: '4' }), 15); assert.equal(w({ highway: 'secondary', lanes: '5' }), 16);
  // what the map says of parking counts, both ways of writing it, a side at a time
  assert.equal(w({ highway: 'residential', 'parking:both': 'no' }), 7); assert.equal(w({ highway: 'residential', 'parking:lane:both': 'no_parking' }), 7); assert.equal(w({ highway: 'residential', 'parking:left': 'no', 'parking:right': 'lane' }), 7.8); assert.equal(w({ highway: 'tertiary', 'parking:both': 'half_on_kerb' }), 9);
  // elsewhere only that: old towns keep their lanes
  assert.equal(w({ highway: 'residential' }, 'world'), 7); assert.equal(w({ highway: 'residential', 'parking:both': 'lane' }, 'world'), 10); assert.equal(w({ highway: 'living_street', 'parking:both': 'lane' }, 'world'), 5.5);
  // a width on the map is the width, and a made town is as wide as its plan
  for (const t of [{ highway: 'residential', width: '6' }, { highway: 'motorway' }, { highway: 'trunk', lanes: '3' }]) assert.equal(realHalfWidth(t, 'na'), roadHalfWidth(t)); assert.equal(realHalfWidth({ highway: 'residential' }, null), 3.5);
});

test('a street is only as wide as there is room for it and its sidewalks: not into houses, nor over a median or the street beside it, and never narrower than it was', () => {
  const road = (z, hw = 3.5) => ({ pts: [{ x: -60, z }, { x: 60, z }], hw }), at = (d) => (x, z) => Math.abs(z) > d, free = () => false, go = (R, want, taken) => { widen(R, want, taken); return R.map((r) => r.hw); };
  assert.deepEqual(go([road(0)], [5], free), [5]);
  for (const d of [4, 6.5, 6.9, 7.2, 8]) { const [hw] = go([road(0)], [5], at(d)); assert.ok(hw >= 3.5 && hw <= 5); if (d >= 6.5) assert.ok(hw + SIDEWALK_W <= d, `${d}: ${hw}`); assert.ok(Math.abs(hw - Math.max(3.5, Math.min(5, d - SIDEWALK_W - 0.2))) < 0.1, `${d}: ${hw}`); }
  // the two halves of a street with a strip of green between: 11 m apart, 4 m of it green
  const two = go([road(0), road(11)], [5, 5], free); assert.ok(11 - two[0] - two[1] >= 1.5 - 1e-9 && two[0] >= 3.5, `${two}`); assert.deepEqual(go([road(0), road(40)], [5, 5], free), [5, 5]);
  // a street across it is no reason
  const cross = { pts: [{ x: 0, z: -60 }, { x: 0, z: 60 }], hw: 3.5 }; assert.deepEqual(go([road(0), cross], [5, 5], free), [5, 5]);
});

test('where the map cuts a street in two, curb and sidewalk run on: straight, round a bend, over a short stub, and whichever way each piece is drawn', () => {
  const frame = makeFrame(40, -105), way = (id, pts, tags = {}) => ({ type: 'way', id, tags: { highway: 'residential', name: 'Elm', ...tags }, geometry: pts.map(([x, z]) => { const g = frame.toGeo(x, z); return { lat: g.lat, lon: g.lon }; }) });
  const lay = (...ways) => buildStreets({ around: ways, frame, radius: 200 }), hw = 3.5, pip = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].z > z) !== (p[j].z > z) && x < (p[j].x - p[i].x) * (z - p[i].z) / (p[j].z - p[i].z) + p[i].x) c = !c; return c; };
  const slab = (st, x, z) => st.solids.find((q) => (q.kind === 'sidewalk' || q.kind === 'slope') && pip(x, z, q.pts)), dir = (P) => [P, [...P].reverse()];
  for (const A of dir([[-90, 0], [0, 0]])) for (const B of dir([[0, 0], [90, 0]])) {
    const st = lay(way(1, A), way(2, B)); for (let x = -80.3; x < 81; x += 0.5) for (const o of [0.2, 1.1, 2]) for (const s of [-1, 1]) { const q = slab(st, x, s * (hw + o)); assert.ok(q && q.kind === 'sidewalk', `a gap at ${x.toFixed(1)}, ${o} m in`); }
    assert.equal(st.solids.filter((q) => q.kind === 'slope').length, 0 + st.solids.filter((q) => q.kind === 'slope' && Math.abs(q.pts[0].x) > 80).length);
  }
  // a bend of 25 degrees with a stub of 2 m before it: the outside is closed as well
  const c = Math.cos(0.436), z = Math.sin(0.436), far = [2 + 80 * c, 80 * z];
  for (const A of dir([[-90, 0], [0, 0], [2, 0]])) for (const B of dir([[2, 0], far])) { const st = lay(way(1, A), way(2, B)); for (let k = 0; k <= 40; k++) { const x = -4 + k * 0.15; if (x <= 2) assert.ok(slab(st, x, -(hw + 1.1)), `outside, at ${x.toFixed(2)}`); const t = 0.436 * k / 40 - Math.PI / 2, chord = Math.cos(0.218); assert.ok(slab(st, 2 + Math.cos(t) * (hw + 1.1) * chord, Math.sin(t) * (hw + 1.1) * chord) || slab(st, 2 + Math.cos(t) * (hw + 1.1), Math.sin(t) * (hw + 1.1)), `round the bend, ${k}`); } }
  // a street that comes in there is a crossing as ever: no slab across its roadway
  const st = lay(way(1, [[-90, 0], [0, 0]]), way(2, [[0, 0], [90, 0]]), way(3, [[0, 0], [0, 80]], { name: 'Oak' })); for (let x = -3; x <= 3; x += 0.5) assert.ok(!slab(st, x, hw + 1.1));
});

test('opposite a side street the sidewalk runs on: the same width, wider on one side, and whichever way each piece is drawn', () => {
  const frame = makeFrame(40, -105), way = (id, pts, tags = {}) => ({ type: 'way', id, tags: { highway: 'residential', name: 'Elm', ...tags }, geometry: pts.map(([x, z]) => { const g = frame.toGeo(x, z); return { lat: g.lat, lon: g.lon }; }) });
  const lay = (...ways) => buildStreets({ around: ways, frame, radius: 200 }), hw = 3.5, pip = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].z > z) !== (p[j].z > z) && x < (p[j].x - p[i].x) * (z - p[i].z) / (p[j].z - p[i].z) + p[i].x) c = !c; return c; };
  const at = (st, x, z) => st.solids.find((q) => /sidewalk|slope|ramp|flare/.test(q.kind) && pip(x, z, q.pts)), dir = (P) => [P, [...P].reverse()], lanes = (n) => ({ lanes: String(n) });
  for (const A of dir([[-90, 0], [0, 0]])) for (const B of dir([[0, 0], [90, 0]])) for (const C of dir([[0, 0], [0, 80]])) for (const oak of [2, 4]) {
    const st = lay(way(1, A), way(2, B), way(3, C, { name: 'Oak', ...lanes(oak) })); for (let x = -30.3; x < 31; x += 0.5) for (const o of [0.2, 1.1, 2]) assert.ok(at(st, x, -(hw + o)), `a gap opposite Oak at ${x.toFixed(1)}, ${o} m in`);
    for (let x = -2.5; x <= 2.5; x += 0.5) for (const o of [0.3, 1.1, 2]) assert.ok(!at(st, x, hw + o), 'and none across its roadway');
  }
  // one side wider: no gap, no hole behind, and the curb runs out at an angle
  for (const C of [null, [[0, 0], [0, 80]]]) {
    const st = lay(way(1, [[-90, 0], [0, 0]], { width: '7' }), way(2, [[0, 0], [90, 0]], { width: '10', name: 'Elm Row' }), ...(C ? [way(3, C, { name: 'Oak' })] : [])), [n, w] = [1, 2].map((id) => st.roads.find((r) => r.id === id).hw), step = w - n; assert.ok(step > 1 && step < 2.2, `${n} to ${w}`);
    for (let x = -12.3; x < 13; x += 0.25) { const c = x < 0 ? n : n + step * Math.min(1, x / 4); for (const o of [0.15, 1.1, 1.9]) assert.ok(at(st, x, -(c + o)), `wider: a gap at ${x.toFixed(2)}, ${o} m in`); }
    for (let x = 0.4; x < 4; x += 0.4) assert.ok(!at(st, x, -(n + step * (x / 4) - 0.2)), `the roadway is free at ${x.toFixed(1)}`);
  }
});
