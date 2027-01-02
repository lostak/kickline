// Real courts, fields and playgrounds (src/pitches.js): as big as the game says, inside the map's outline, their lines and hoops where the rules put them
import test from 'node:test'; import assert from 'node:assert/strict';
import { courtsIn, pitchesOf, courtLines, courtFloor, courtThings, playThings, courtColors, seenOn, onCourt, SPORT, fencesOf, LINK } from '../src/pitches.js';
import { makeFrame, pointInPoly } from '../src/geo.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { aroundQuery } from '../src/geodata.js';
import { KIT, dressSolids, corners } from '../src/dressing.js';
import { dressTiles } from '../src/dressview.js';

const box = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], rect = (l, w) => box(-l / 2, -w / 2, l / 2, w / 2);
const turned = (P, a) => P.map((p) => ({ x: p.x * Math.cos(a) - p.z * Math.sin(a), z: p.x * Math.sin(a) + p.z * Math.cos(a) })), back = (c, p) => ({ u: (p.x - c.x) * c.tx + (p.z - c.z) * c.tz, v: -(p.x - c.x) * c.tz + (p.z - c.z) * c.tx });
const inside = (c, ring, slack = 0.05) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([i, k]) => { const p = onCourt(c, i * (c.l / 2 - slack), k * (c.w / 2 - slack)); return pointInPoly(p.x, p.z, ring); });
const el = (tags, pts, id = 1, type = 'way') => ({ type, id, tags, pts }), local = (e) => e.pts;

test('one court, two or a row of them, as the outline has room, each of the size the game is played on, whichever way it is turned', () => {
  for (const a of [0, 0.5, 1.2, 2.9]) {
    for (const [sport, l, w, n, size] of [['basketball', 30, 17, 1, [28, 15]], ['basketball', 34, 32, 2, [28, 15]], ['tennis', 36.6, 18.3, 1, [23.77, 10.97]], ['tennis', 36, 35, 2, [23.77, 10.97]], ['tennis', 57, 36, 3, [23.77, 10.97]], ['tennis', 72, 36, 4, [23.77, 10.97]], ['tennis', 23.8, 11, 1, [23.77, 10.97]], ['pickleball', 13.4, 6.1, 1, [13.41, 6.1]], ['volleyball', 24, 14, 1, [18, 9]], ['padel', 20, 10, 1, [20, 10]], ['padel', 23, 21.5, 2, [20, 10]], ['soccer', 105, 68, 1, [105, 68]]]) {
      const R = turned(rect(l, w), a), C = courtsIn(R, sport); assert.equal(C.length, n, `${sport} ${l}x${w}: ${C.length}`);
      for (const c of C) { assert.ok(Math.abs(c.l - size[0]) < 0.2 && Math.abs(c.w - size[1]) < 0.2, `${sport} ${c.l}x${c.w}`); assert.ok(inside(c, R), 'inside'); }
      for (const c of C) for (const d of C) if (c !== d) { const p = back(c, d); assert.ok(Math.abs(p.u) > c.l - 0.01 || Math.abs(p.v) > c.w - 0.01, 'none over another'); }
    }
  }
  assert.deepEqual(courtsIn(rect(30, 17), 'basketball', { na: true }).map((c) => [+c.l.toFixed(1), +c.w.toFixed(2)]), [[25.6, 15.24]], 'a North American one'); assert.equal(courtsIn(rect(15, 9), 'tennis').length, 0, 'too small: nothing made up');
  const [h] = courtsIn(rect(14, 12), 'basketball'); assert.ok(h.half && h.l <= 14 && inside(h, rect(14, 12))); assert.equal(courtThings(h).length, 1, 'one hoop');
  const oval = Array.from({ length: 40 }, (_, i) => ({ x: Math.cos(i * 0.157) * 60, z: Math.sin(i * 0.157) * 42 })), [f] = courtsIn(oval, 'soccer'); assert.ok(f && inside(f, oval, 0.35), 'a field inside a track stays off the track');
});
test('lines: the three-point line, the key, the service line and the spot are where the rules have them, painted side up', () => {
  const mids = (c) => courtLines(c).map((q) => q.map((p) => back(c, p))).map((q) => ({ u: q.reduce((s, p) => s + p.u, 0) / 4, v: q.reduce((s, p) => s + p.v, 0) / 4 })), has = (L, u, v, e = 0.06) => L.some((p) => Math.abs(p.u - u) < e && Math.abs(p.v - v) < e);
  const [b] = courtsIn(rect(30, 17), 'basketball'), B = mids(b), ring = b.l / 2 - 1.575; assert.ok(has(B, b.l / 2 - 5.8, 0), 'the free throw line'); const far = B.filter((p) => Math.abs(p.v) < 0.5 && p.u > 0 && Math.abs(ring - p.u - 6.75) < 0.05); assert.ok(far.length, 'three points from 6.75 m');
  const [n] = courtsIn(rect(30, 17), 'basketball', { na: true }), N = mids(n); assert.ok(N.some((p) => Math.abs(p.v) < 0.5 && Math.abs(n.l / 2 - 1.6 - p.u - 6.02) < 0.05), '19 ft 9 in');
  const [t] = courtsIn(rect(36, 18), 'tennis'), T = mids(t); assert.ok(has(T, 6.4, 0) && has(T, -6.4, 0) && has(T, 0, 4.115) && has(T, 0, 0)); const [v] = courtsIn(rect(24, 14), 'volleyball'); assert.ok(has(mids(v), 3, 0)); const [p] = courtsIn(rect(13.4, 6.1), 'pickleball'); assert.ok(has(mids(p), 2.13, 0, 0.02));
  const [s] = courtsIn(rect(108, 71), 'soccer'); assert.ok(has(mids(s), s.l / 2 - 11, 0) && has(mids(s), s.l / 2 - 16.5, 0) && has(mids(s), s.l / 2 - 5.5, 0));
  for (const c of [b, n, t, v, p, s, ...courtsIn(rect(34, 18), 'futsal')]) for (const [x, y, z] of courtLines(c)) { assert.ok((y.z - x.z) * (z.x - x.x) - (y.x - x.x) * (z.z - x.z) > 0, `${c.sport}: seen from above`); for (const q of [x, y, z]) { const r = back(c, q); assert.ok(Math.abs(r.u) < c.l / 2 + 0.1 && Math.abs(r.v) < c.w / 2 + 0.1, `${c.sport}: on the court`); } }
  const A = (q) => Math.abs(q.reduce((m, a, i) => m + a.x * q[(i + 1) % 4].z - q[(i + 1) % 4].x * a.z, 0) / 2), F = courtFloor(b); assert.ok(Math.abs(A(F.find((q) => q.part === 'in').q) - 420) < 0.5); assert.equal(F.filter((q) => q.part === 'key').length, 2);
});
test('the hoops hang over the court, 1.575 m in from the end line, facing each other; nets across the middle; goals on the goal lines, all solid', () => {
  const [b] = courtsIn(turned(rect(30, 17), 0.7), 'basketball'), H = courtThings({ ...b, k: 0.3 }); assert.equal(H.length, 2);
  for (const h of H) { const r = back(b, { x: h.x + Math.sin(h.yaw) * h.reach, z: h.z + Math.cos(h.yaw) * h.reach }); assert.ok(Math.abs(Math.abs(r.u) - (b.l / 2 - 1.575)) < 0.01 && Math.abs(r.v) < 0.01, 'the ring'); assert.ok(Math.abs(back(b, h).u) > b.l / 2 + 0.3, 'its post is off the court'); }
  for (const [sport, l, w, t, n] of [['tennis', 36, 18, 'tennisnet', 1], ['pickleball', 16, 8, 'pickleballnet', 1], ['volleyball', 24, 14, 'volleynet', 1], ['soccer', 100, 64, 'goal', 2], ['futsal', 34, 18, 'smallgoal', 2]]) {
    const [c] = courtsIn(turned(rect(l, w), 0.4), sport), L = courtThings({ ...c, k: 0.5 }); assert.deepEqual(L.map((q) => q.t), Array(n).fill(t)); for (const q of L) {
      assert.ok(KIT[t], t); const C = corners(q).map((p) => back(c, p)), across = Math.max(...C.map((p) => p.v)) - Math.min(...C.map((p) => p.v)); assert.ok(Math.abs(across - KIT[t].w) < 0.01, 'across the court');
      if (n === 2) { assert.ok(Math.min(...C.map((p) => Math.abs(p.u))) > c.l / 2 - 0.02, 'behind the line'); const m = back(c, { x: q.x + Math.sin(q.yaw), z: q.z + Math.cos(q.yaw) }); assert.ok(Math.abs(m.u) < Math.abs(back(c, q).u), 'its mouth to the field'); }
      assert.ok(dressSolids([{ ...q }]).features.length >= 1, 'you run into it'); const [T] = dressTiles([{ ...q }]); assert.ok(T.T.pos.length > 100 && T.T.pos.every(Number.isFinite) && T.T.nor.every(Number.isFinite), 'drawn'); let top = 0; for (let i = 1; i < T.T.pos.length; i += 3) top = Math.max(top, T.T.pos[i]); assert.ok(Math.abs(top - KIT[t].h) < 0.2, `${t}: ${top}`);
    }
  }
});
test('the fence round tennis courts: one round a whole row, closed but for two ways in, off the court, its panels end to end; none round a basketball court', () => {
  for (const [L, W, sport, want] of [[36, 18, 'tennis', 1], [57, 36, 'tennis', 3], [16, 8, 'pickleball', 1]]) {
    const C = pitchesOf([el({ leisure: 'pitch', sport }, turned(rect(L, W), 0.5))], local).courts; assert.equal(C.length, want); const F = fencesOf(C); assert.ok(F.length > 8);
    const ends = F.map((f) => [-1, 1].map((e) => ({ x: f.x + Math.cos(f.yaw) * e * f.w / 2, z: f.z - Math.sin(f.yaw) * e * f.w / 2 }))), all = ends.flat(), lone = all.filter((p, i) => !all.some((q, j) => j !== i && Math.hypot(p.x - q.x, p.z - q.z) < 0.01)); assert.equal(lone.length, 4, 'two ways in, all else joined');
    for (const p of lone) { const d = Math.min(...lone.filter((q) => q !== p).map((q) => Math.hypot(p.x - q.x, p.z - q.z))); assert.ok(Math.abs(d - LINK.gate) < 0.01, `a way in ${d} m wide`); }
    for (const c of C) for (const f of F) { const q = courtFloor(c)[0].q; assert.ok(!pointInPoly(f.x, f.z, q), 'no post on a court'); } for (const f of F) assert.ok(f.w > 1.4 && f.w < 4.6);
  }
  const far = [rect(36, 18), rect(36, 18).map((p) => ({ x: p.x + 80, z: p.z }))].flatMap((r, i) => pitchesOf([{ ...el({ leisure: 'pitch', sport: 'tennis' }, r), id: i + 1 }], local).courts); assert.ok(fencesOf(far).length > 1.8 * fencesOf(far.slice(0, 1)).length, 'two far apart have each their own');
  assert.equal(fencesOf(pitchesOf([el({ leisure: 'pitch', sport: 'basketball' }, rect(30, 17))], local).courts).length, 0); const [c] = pitchesOf([el({ leisure: 'pitch', sport: 'tennis' }, rect(36, 18))], local).courts; assert.ok(fencesOf([c], (x) => x > 0).every((f) => f.x <= 0), 'none where something is in the way');
  const [f] = fencesOf([c]); assert.ok(dressSolids([{ t: 'chainlink', ...f }]).features.length >= 1, 'you run into it');
});
test('only what is there to play on: no skateparks, none indoors or on a roof, none where a street or a house is', () => {
  const at = (tags, pts = rect(30, 17)) => pitchesOf([el({ leisure: 'pitch', ...tags }, pts)], local).courts.length; assert.equal(at({ sport: 'basketball' }), 1); assert.equal(at({ sport: 'multi;basketball' }), 1); assert.equal(at({ sport: 'skateboard;basketball' }), 0); assert.equal(at({ sport: 'basketball', indoor: 'yes' }), 0); assert.equal(at({ sport: 'basketball', layer: '1' }), 0); assert.equal(at({ sport: 'baseball' }), 0);
  assert.equal(pitchesOf([el({ leisure: 'pitch', sport: 'basketball' }, rect(30, 17))], local, { stop: (x) => x > 10 }).courts.length, 0); assert.equal(pitchesOf([el({ leisure: 'pitch', sport: 'basketball' }, rect(30, 17))], local, { R: 10 }).courts.length, 0);
  const [g] = pitchesOf([el({ leisure: 'pitch', sport: 'soccer', surface: 'grass' }, rect(30, 20))], local).courts; assert.ok(g.sport === 'futsal' && !g.paint, 'a small one has small goals; grass stays grass'); assert.equal(pitchesOf([el({ leisure: 'pitch', sport: 'volleyball', surface: 'sand' }, rect(24, 14))], local).courts[0].sport, 'beachvolleyball');
  const Q = aroundQuery({ lat: 1, lon: 2 }, 300); assert.match(Q, /"leisure"="pitch"/); assert.match(Q, /"leisure"="playground"/);
});
test('the colors are those of the photo: inside, outside and the key, white lines and a shadow left out', () => {
  const [c] = pitchesOf([el({ leisure: 'pitch', sport: 'basketball' }, turned(rect(34, 20), 0.3))], local).courts, read = (x, z) => { const { u, v } = back(c, { x, z }); if ((Math.round(u * 3) + Math.round(v * 3)) % 7 === 0) return [240, 240, 240]; if (v > 5) return [20, 20, 20]; return Math.abs(u) > c.l / 2 || Math.abs(v) > c.w / 2 ? [40, 120, 60] : Math.abs(v) < 2.45 && c.l / 2 - Math.abs(u) < 5.8 ? [170, 50, 40] : [50, 80, 160]; };
  const S = courtColors(c, seenOn(c, read)), lin = (v) => ((v / 255 + 0.055) / 1.055) ** 2.4; for (const [k, want] of [['in', [50, 80, 160]], ['key', [170, 50, 40]], ['out', [40, 120, 60]]]) want.forEach((v, i) => assert.ok(Math.abs(S[k][i] - lin(v)) < 0.012, `${k} ${S[k]}`));
  const dark = seenOn(c, () => [14, 16, 20]).in; assert.ok(dark[0] * 0.3 + dark[1] * 0.6 + dark[2] * 0.1 > 0.045 && dark[2] > dark[0], `in the shade of a tower it isn't black: ${dark}`);
  const none = courtColors(c, seenOn(c, () => null)); assert.ok([none.in, none.out, none.key].every((v) => v.length === 3 && v.every((q) => q >= 0 && q <= 1)), 'without a photo: colors all the same');
});
test('a playground: swings and a slide on chips where there is room, one of them on a small one, nothing on what stands there', () => {
  const big = { id: 1, ...pitchesOf([el({ leisure: 'playground' }, turned(rect(20, 14), 0.6))], local).play[0] }, L = playThings(big); assert.deepEqual(L.map((q) => q.t), ['chips', 'swings', 'slide']); for (const q of L) for (const p of corners(q)) assert.ok(pointInPoly(p.x, p.z, big.ring), `${q.t} inside`);
  const small = pitchesOf([el({ leisure: 'playground' }, rect(7, 6))], local).play[0]; assert.equal(playThings(small).length, 2); assert.equal(playThings({ x: 0, z: 0 }, { ok: () => false }).length, 0); const K = { x: 0, z: 0, r: 1 }; for (const q of playThings({ x: 0, z: 0 }, { keep: [K] })) assert.ok(corners(q).every((p) => Math.hypot(p.x, p.z) > 0.5) && !pointInPoly(0, 0, corners(q)), 'round the tree');
});
test('in a level: a court beside the park with its hoops, solid; no tree, lamp or café on it', () => {
  const LAT = 40, LON = -105, F = makeFrame(LAT, LON, 0), geo = (P) => P.map((p) => F.toGeo(p.x, p.z)), way = (id, tags, P) => ({ type: 'way', id, tags, geometry: geo(P) }), close = (P) => [...P, P[0]];
  const around = [way(1, { highway: 'residential' }, [{ x: -150, z: 30 }, { x: 150, z: 30 }]), way(2, { leisure: 'pitch', sport: 'basketball' }, close(box(40, 45, 70, 62))), way(3, { leisure: 'playground' }, close(box(-70, 50, -45, 66))), way(4, { leisure: 'pitch', sport: 'tennis' }, close(box(-20, 20, 16, 38)))];
  const lv = assembleLevel({ id: 'way/77', name: 'x', lat: LAT, lon: LON, ring: geo(box(-18, -12, 18, 12)), parkTags: {}, around, terrain: null, lidar: null, radius: 260 }); assert.equal(lv.pitches.courts.length, 1, 'the one across the street is left out'); const [c] = lv.pitches.courts, items = lv.dress([], []);
  const H = items.filter((q) => q.t === 'hoop'); assert.equal(H.length, 2); for (const h of H) assert.ok(lv.world.height(h.x, h.z) > 3); assert.equal(items.filter((q) => q.t === 'swings' && q.court).length, 1);
  const floor = courtFloor(c)[0].q; for (const q of [...lv.trees, ...lv.lamps, ...items.filter((i) => !i.court)]) assert.ok(!pointInPoly(q.x, q.z, floor), `${q.t || 'a tree or lamp'} on the court`); for (let i = -10; i <= 10; i++) { const p = onCourt(c, i, 3); assert.ok(lv.world.height(p.x, p.z) < 0.05, 'you can skate across it'); }
});
