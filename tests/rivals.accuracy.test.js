// S.K.A.T.E. against a rival (src/rivals.js, rivaltakes.js, duel.js): every trick in a bag was landed on that map as the
// map is now, a go of theirs is your own ride or a filmed one and a miss ends in a real slam, the game keeps the party's
// rules, and the next rival is harder than the last.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RIVALS, KINDS, MOST, partsOf, chance, standing, starsFor, rivalAt } from '../src/rivals.js';
import { TAKES } from '../src/rivaltakes.js';
import { Duel, DU, cutTrick, spoil, filmed } from '../src/duel.js';
import { rivalCard, rivalList, rivalResult, howTo } from '../src/rivalui.js';
import { skateBar, clock } from '../src/skatebar.js';
import { newGame, report, expire, trickKey, counts, judge, describe } from '../src/net/skate.js';
import { Progress, mergeProgress, freshProgress, gearById, ACHIEVEMENTS } from '../src/progress.js';
import { STOPS } from '../src/circuit.js';
import { snapRide } from '../src/replay.js';
import { rng } from '../src/daily.js';
import { place, run } from './circuitbot.js';

const DT = 1 / 60, seeded = (n) => rng(n), dist = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y, a.pos.z - b.pos.z);

test('ten rivals at home on built-in maps, dressed in gear that exists, with tricks that count', () => {
  assert.equal(RIVALS.length, 10); assert.equal(new Set(RIVALS.map((r) => r.id)).size, 10); assert.equal(MOST, 30);
  for (const r of RIVALS) {
    assert.equal(r.mapName, STOPS[r.map][0], r.id); assert.ok(KINDS[r.good] && KINDS[r.bad] && r.good !== r.bad, r.id); for (const g of r.look.split(',')) assert.ok(gearById(g), `${r.id} wears ${g}`);
    assert.ok(r.bag.length >= 9 && new Set(r.bag.map(trickKey)).size === r.bag.length, r.id); for (const t of r.bag) { assert.ok(counts(t), t); assert.ok(partsOf(t).pts >= 250, `${t} ${partsOf(t).pts}`); }
    assert.ok(r.bag.filter((t) => partsOf(t).kinds.has(r.good)).length >= 1, `${r.id} has what they are good at`);
  }
});

test('every trick in a bag was landed there: on that map\'s ground as it is now, one trick, a run-up before it and a roll after', () => {
  for (const r of RIVALS) {
    const { world, spot } = place(r.map);
    for (const t of r.bag) {
      const f = filmed(TAKES, r, t), id = `${r.id}: ${t}`; assert.ok(f, id); assert.equal(trickKey(f.name), trickKey(t), id); const F = f.frames, end = F[F.length - 1];
      assert.ok(f.at > 0.6 && end.t - f.at >= 0.6 && end.t < 7, `${id}: landed at ${f.at} of ${end.t}`); assert.ok(F.every((x) => !(x.bail > 0)), id); assert.ok(!F.every((x) => x.grounded), id);
      for (const x of F) { const h = world.height(x.pos.x, x.pos.z, false, x.pos.y + 0.3); if (x.grounded && !x.grind && !x.lip) assert.ok([0, 0.3, -0.3].some((d) => [0, 0.3, -0.3].some((e) => Math.abs(x.pos.y - world.height(x.pos.x + d, x.pos.z + e, false, x.pos.y + 0.3)) < 0.3)), `${id}: wheels ${(x.pos.y - h).toFixed(2)} m off the ground`); else assert.ok(x.pos.y > h - 0.3, `${id}: under the ground`); }
      for (let i = 1; i < F.length; i++) assert.ok(dist(F[i], F[i - 1]) < 30 * (F[i].t - F[i - 1].t) + 0.9, `${id}: a jump at ${F[i].t}`);
      const b = spot.bounds, s = spot.start; for (const { pos: p } of [F[0], end]) assert.ok((p.x > b[0] - 7 && p.x < b[1] + 7 && p.z > b[2] - 7 && p.z < b[3] + 7) || Math.hypot(p.x - s.x, p.z - s.z) < 46, `${id}: not on the map`);
    }
  }
});

// a real ride, with what was landed when
function ride(map, name, seed) {
  const f = [], lands = [], bails = []; let next = 0;
  run(map, { goals: [{ id: 'score', type: 'score', n: 1e9 }, { id: 'trick', type: 'trick', name }, { id: 'combo', type: 'combo', n: 99 }] }, seed, { secs: 20, tap(s, t, evs) {
    for (const e of evs) { if (e.type === 'land' && (e.air.flips.length || e.air.grabs.length)) lands.push(t); if (e.type === 'grindEnd' && e.clean) lands.push(t); if (e.type === 'bail') bails.push(t); } if (t >= next || evs.length) { f.push(snapRide(s, t)); next = t + 1 / 60; }
  } });
  return { f, lands, bails };
}
test('a trick cut out of a ride: the run-up, the trick and the roll-away, never across a slam or a jump; missed, it is the same until a slam', () => {
  let n = 0; for (const [map, name] of [['harbor-plaza', 'Kickflip'], ['harbor-plaza', '50-50 Grind'], ['mini-ramp', 'Indy Air'], ['dryfork', 'Tre Flip']]) for (const seed of [3, 11, 29]) {
    const { world } = place(map), R = ride(map, name, seed);
    for (const at of R.lands.slice(0, 6)) {
      const c = cutTrick(R.f, at); if (!c) continue; n++; const last = c[c.length - 1], id = `${map} ${seed} ${at.toFixed(2)}`;
      assert.equal(c[0].t, 0); assert.ok(Math.abs(c.at + c.from - at) < 1e-9); assert.ok(last.t - c.at <= DU.tail + 0.02, id); assert.ok(c.every((x, i) => !i || (x.t > c[i - 1].t && !(x.bail > 0) && Math.hypot(x.pos.x - c[i - 1].pos.x, x.pos.z - c[i - 1].pos.z) <= DU.jump)), id);
      const down = c.filter((x) => x.t < c.at - 0.05).some((x) => !x.grounded || x.grind || x.lip); assert.ok(down, `${id}: the trick is in it`);
      const b = spoil(c, c.at, world), k = b.findIndex((x) => x.bail > 0); assert.ok(k > 0 && b[k].t <= c.at + 0.06, `${id}: slams by the landing`); for (let i = 0; i < k; i++) assert.deepEqual(b[i], c[i], 'the same go until then');
      assert.ok(b.slice(k).every((x) => x.bail > 0) && b[b.length - 1].t - b[k].t > 1.2, `${id}: stays down`); for (let i = 1; i < b.length; i++) assert.ok(b[i].t > b[i - 1].t && dist(b[i], b[i - 1]) < 1.6, `${id}: a jump of ${dist(b[i], b[i - 1]).toFixed(2)} m`);
      const e = b[b.length - 1]; assert.ok(Math.abs(e.pos.y - world.height(e.pos.x, e.pos.z, false, e.pos.y + 0.3)) < 0.1, `${id}: ends on the ground`);
    }
  }
  assert.ok(n >= 20, `${n} tricks cut`); assert.equal(cutTrick([], 1), null);
});

function duel(r = RIVALS[0], rnd = () => 0, first) { const said = []; const p = place(r.map); return Object.assign(new Duel({ rival: r, world: p.world, takes: TAKES, start: p.spot.start, rnd, first, say: (m) => said.push(m.text) }), { said }); }
const go = (d, f, secs = 30) => { let t = 0; while (!f(d) && t < secs) { d.tick(DT); t += DT; } assert.ok(f(d), 'never came'); return t; };
const yours = (d) => d.mine && !d.filming && d.t - d.since > DU.fresh;

test('a game by the party\'s rules: a letter for a miss, a used trick is used, two goes at the last letter, and stars for the letters you kept', () => {
  const d = duel(); assert.ok(d.mine && !d.over); assert.equal(d.skate('land', 'Ollie'), false, 'an ollie is nothing'); assert.equal(d.skate('miss', '', { tried: false }), false, 'a trip over a kerb neither');
  assert.equal(d.skate('land', 'FS 180 Kickflip'), true); assert.equal(d.mine, false); d.rnd = () => 0.999; go(d, (x) => x.g.phase === 'show'); assert.equal(d.g.players[1].l, 1); assert.ok(d.said.includes('Pip takes an S'), d.said.join('|'));
  go(d, yours); assert.equal(d.skate('land', 'BS 180 Kickflip'), false); assert.match(d.said.at(-1), /used up/);
  // your set missed: theirs, filmed, and a wrong trick is a miss
  d.rnd = () => 0; assert.equal(d.skate('miss'), true); go(d, (x) => x.filming); const at = d.pose(); assert.ok(at.pos && Number.isFinite(at.pos.x)); go(d, yours); assert.equal(d.g.phase, 'match'); assert.ok(d.how().rows.length || d.how().spin);
  assert.equal(d.again(), true); assert.equal(d.filming, true); go(d, yours); assert.equal(d.skate('land', 'Heelflip', { approach: true }), false, 'a flip into a grind never counts against you'); assert.equal(d.skate('land', 'Heelflip'), true); assert.equal(d.g.players[0].l, 1); assert.match(d.said.join('|'), /S\. · /);
  go(d, yours); assert.equal(d.skate('land', d.g.trick), true); assert.equal(d.g.players[0].l, 1, 'matched: no letter');
  // the last letter: two goes
  go(d, yours); d.g = { ...d.g, players: [{ ...d.g.players[0], l: 4 }, d.g.players[1]] }; d.skate('miss'); assert.equal(d.g.phase, 'match'); assert.equal(d.said.at(-1), 'Last go'); d.skate('miss'); assert.ok(d.over && !d.won); assert.equal(d.stars, 0);
  assert.deepEqual([0, 1, 2, 3, 4].map(starsFor), [3, 2, 2, 1, 1]);
});

test('what you see them do is what happened: matched on your own ride, missed with a slam, and nothing to show is still a go', () => {
  const R = ride('harbor-plaza', 'Kickflip', 3), at = R.lands.find((x) => cutTrick(R.f, x)); assert.ok(at);
  for (const [luck, kind] of [[0, 'land'], [0.999, 'miss']]) {
    const d = duel(RIVALS[0], () => luck); for (const f of R.f) { if (f.t > at) break; d.ride(f); } assert.equal(d.skate('land', 'Kickflip'), true); for (const f of R.f) if (f.t > at && f.t < at + 1.1) d.ride(f);
    go(d, (x) => x.filming); assert.equal(d.go.kind, kind); const seen = []; while (d.filming) { const g = d.tick(DT); assert.equal(g.id, '~rival'); seen.push(g.s); } assert.equal(seen.some((s) => s.bail > 0), kind === 'miss'); const mine = R.f.find((f) => f.t > at - 0.5); assert.ok(seen.some((s) => dist(s, mine) < 0.5), 'where you did it');
    assert.equal(d.g.players[1].l, kind === 'miss' ? 1 : 0);
  }
  const d = duel(); d.skate('land', 'Kickflip'); go(d, (x) => x.go); assert.equal(d.filming, false); go(d, (x) => x.g.phase === 'show');
  // they wait for you to be down, but not for ever
  const w = duel(); w.skate('miss'); go(w, (x) => x.wait != null); for (let t = 0; t < 4; t += DT) w.tick(DT, { grounded: false }); assert.equal(w.go, null); for (let t = 0; t < 4; t += DT) w.tick(DT, { grounded: false }); assert.ok(w.go);
});

test('a bag that is used up starts again, and every game ends', () => {
  for (const r of RIVALS) { const q = seeded(5), d = duel(r, q); let n = 0; while (!d.over && n++ < 200000) { d.tick(DT); if (yours(d)) d.skate(q() < 0.7 ? 'land' : 'miss', d.g.phase === 'set' ? ['Kickflip', 'Heelflip', 'Tre Flip', 'Hardflip', 'Impossible', '180', '360', 'Indy Grab', 'Laser Flip'].find((t) => !d.g.used.includes(trickKey(t))) || 'Ollie' : d.g.trick) || (d.g.phase === 'set' && d.skate('miss')); } assert.ok(d.over, r.id); assert.equal(d.won, d.stars > 0); }
  const d = duel(); d.skate('miss'); d.g = { ...d.g, used: [...RIVALS[0].bag.map(trickKey), 'tre flip'] }; go(d, yours); assert.equal(d.g.phase, 'match'); assert.ok(d.g.used.includes('tre flip'));
});

test('how hard a trick is: harder tricks are missed more, more by who hates them; the next rival is harder than the last but one', () => {
  const pts = { Kickflip: 500, 'FS 180': 300, 'BS 360 Kickflip': 1409, 'Double Kickflip': 1300, 'Switch FS 50-50 Grind': 250, 'Indy Air': 250, 'Christ Air Grab': 900, 'Tre Flip 540': 1800, '360 Shove-it': 650 }; for (const [t, n] of Object.entries(pts)) assert.equal(partsOf(t).pts, n, t);
  assert.deepEqual([...partsOf('BS 360 Kickflip').kinds].sort(), ['flip', 'spin']); assert.equal(partsOf('360 Shove-it').spin, 0);
  for (const r of RIVALS) { for (const t of r.bag) assert.ok(chance(r, t) >= 0.6, `${r.id} ${t}`); assert.ok(chance(r, '720 Double Tre Flip') < 0.3, r.id); for (const t of ['Kickflip', 'Invert', '720', 'Double Tre Flip', 'nonsense']) assert.ok(chance(r, t) >= 0.03 && chance(r, t) <= 0.93); }
  // a skater who sets well and matches seven in ten, against each of them
  const POOL = ['Kickflip', 'Heelflip', 'Tre Flip', 'Laser Flip', '180 Kickflip', 'Impossible', '360', 'Varial Kickflip', 'Hardflip', '360 Shove-it', 'Indy Grab', '50-50 Grind', 'Double Kickflip', '360 Kickflip', 'Gazelle Flip'];
  const wins = RIVALS.map((r) => { const q = seeded(9); let w = 0; for (let i = 0; i < 300; i++) { let g = newGame([{ id: 'me', name: 'You' }, { id: 'rv', name: 'R' }]); for (let n = 0; n < 2000 && g.phase !== 'over'; n++) {
    if (g.phase === 'show') { g = expire(g); continue; } const mine = g.turn === 0;
    if (g.phase === 'set') { const free = (mine ? POOL : r.bag).filter((t) => !g.used.includes(trickKey(t))); if (!free.length) { g = mine ? report(g, 'me', g.n, 0, 'miss') : { ...g, used: g.used.filter((k) => !r.bag.some((b) => trickKey(b) === k)) }; continue; } g = report(g, mine ? 'me' : 'rv', g.n, 0, q() < (mine ? 0.85 : r.sure) ? 'land' : 'miss', free[Math.floor(q() * free.length)]); }
    else g = report(g, mine ? 'rv' : 'me', g.n, g.tries[mine ? 'rv' : 'me'] || 0, q() < (mine ? chance(r, g.trick) : 0.7) ? 'land' : 'miss', g.trick);
  } if (g.phase === 'over' && !g.players[0].out) w++; } return w / 300; });
  for (let i = 2; i < wins.length; i++) assert.ok(wins[i] < wins[i - 2] + 0.04, `${RIVALS[i].id}: ${wins.map((w) => w.toFixed(2)).join(' ')}`); assert.ok(wins[0] > 0.9 && wins[9] < 0.5 && wins[9] > 0.05, wins.join(' '));
});

test('what you won is kept, never shrinks, and comes together from two phones', () => {
  const p = new Progress(); assert.equal(p.beat('pip', 1), 1); assert.equal(p.beat('pip', 1), 0); assert.equal(p.beat('pip', 3), 2); assert.equal(p.beat('pip', 2), 0); assert.equal(p.d.rivals.pip, 3); assert.equal(p.stat('rivals'), 1); assert.ok(p.check().some((a) => a.id === 'rivals-1'));
  const a = freshProgress(), b = freshProgress(); a.rivals = { pip: 1, moss: 2, nobody: 3, dot: 'x' }; b.rivals = { pip: 3, dot: 9 }; assert.deepEqual(mergeProgress(a, b).rivals, { pip: 3, moss: 2, dot: 3 }); const old = freshProgress(); delete old.rivals; assert.deepEqual(mergeProgress(old, a).rivals, { pip: 1, moss: 2 });
  assert.equal(ACHIEVEMENTS.filter((x) => x.stat === 'rivals').at(-1).goal, RIVALS.length);
  const S = standing({ pip: 3, moss: 1 }); assert.deepEqual([S.stars, S.beaten, S.open, S.next], [4, 2, 3, 3]); assert.deepEqual([standing({}).open, standing(null).next], [1, 1]);
  const all = standing(Object.fromEntries(RIVALS.map((r) => [r.id, r.id === 'jet' ? 2 : 3]))); assert.deepEqual([all.open, all.next], [10, 5]); assert.equal(standing(Object.fromEntries(RIVALS.map((r) => [r.id, 3]))).next, 0); assert.equal(rivalAt(11), null);
});

test('what the cards say', () => {
  assert.match(rivalCard(standing({ pip: 2 })), /Moss[^]*Rival 2 of 10 · Spillway[^]*Good at spins, hates grinds\. 2 of 30 ★[^]*data-rival="2"/); assert.match(rivalCard(standing(Object.fromEntries(RIVALS.map((r) => [r.id, 3])))), /You beat them all/);
  const L = rivalList(standing({ pip: 2 })); assert.equal((L.match(/disabled/g) || []).length, 8); assert.equal((L.match(/data-rival=/g) || []).length, 10);
  const base = { rival: RIVALS[0], won: true, theirs: 5, next: RIVALS[1] }; assert.match(rivalResult({ ...base, mine: 0, had: 0, has: 3 }), /Not one letter[^]*Moss wants to play now/); assert.match(rivalResult({ ...base, mine: 3, had: 0, has: 1 }), /two letters or fewer/); assert.match(rivalResult({ ...base, won: false, mine: 5, theirs: 2, had: 0, has: 0 }), /They still hate flips/);
  for (const touch of [true, false]) for (const r of RIVALS) for (const t of r.bag) { const h = howTo(partsOf(t), touch); assert.ok(h.length > 20, t); if (touch) assert.ok(!/<kbd>[JKLIWASD]<\/kbd>/.test(h), `${t}: a key on a phone: ${h}`); } assert.match(howTo(partsOf('BS 360 Kickflip'), false), /Turn 360° in the air · In the air: <kbd>J<\/kbd>/); assert.match(howTo(partsOf('Double Kickflip'), true), /twice/);
  const g = newGame([{ id: 'a', name: '<b>' }, { id: 'me', name: 'You' }]), html = skateBar(g, 'me', describe(g, 'me'), { due: 9500 }); assert.ok(!html.includes('<b><b>') && html.includes('&lt;b&gt;')); assert.match(html, /class="low">0:10/); assert.equal(clock(61000), '1:01'); assert.ok(!/0:/.test(skateBar(g, 'me', describe(g, 'me'))));
});

test('one grab is one trick, over a ramp or off a kicker; and a trick already under way is not your go', () => {
  assert.equal(trickKey('Indy Grab'), trickKey('Indy Air')); assert.equal(trickKey('FS 360 Indy Grab'), trickKey('Air 360 Indy Air')); assert.equal(trickKey('Christ Air Grab'), 'christ air'); assert.equal(trickKey('Christ Air'), 'christ air'); assert.equal(counts('Air'), false); assert.notEqual(trickKey('Indy Grab'), trickKey('Melon Air'));
  let g = newGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]); assert.equal(judge(g, 'b', 'land', 'Kickflip'), null); assert.deepEqual(judge(g, 'a', 'land', 'Kickflip'), { kind: 'land', name: 'Kickflip' }); g = report(g, 'a', 1, 0, 'land', 'Kickflip');
  assert.equal(judge(g, 'b', 'land', 'Heelflip', { fresh: true }), null); assert.equal(judge(g, 'b', 'miss', '', { fresh: true }), null); assert.equal(judge(g, 'b', 'land', 'Switch Kickflip', { fresh: true }).kind, 'land'); assert.equal(judge(g, 'b', 'land', 'Heelflip').kind, 'miss'); assert.equal(judge(null, 'b', 'miss'), null);
});
