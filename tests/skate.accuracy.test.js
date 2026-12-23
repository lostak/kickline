// Game of S.K.A.T.E. (src/net/skate.js + party.js): the rules, letter by letter, then the same game
// played between three party members who must always agree, through lost messages and a leader leaving.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, report, expire, drop, standings, cleanGame, trickKey, counts, canGo, describe, letters, setter, alive, goes, SET_MS, MATCH_MS, SHOW_MS } from '../src/net/skate.js';
import { Party, ROUND_LEAD, GRACE, SKATE_GONE, BEAT_MS } from '../src/net/party.js';
import { partyValue } from '../src/crew.js';
import { createSkater, step } from '../src/physics.js';
import { World } from '../src/world.js';

const three = () => newGame([{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bo' }, { id: 'c', name: 'Cy' }]);
const go = (g, id, kind, trick) => report(g, id, g.n, g.tries[id] || 0, kind, trick);
const L = (g) => g.players.map((p) => p.l);

test('the same trick is the same trick whichever way you stand or spin', () => {
  for (const [a, b] of [['Kickflip', 'Switch Kickflip'], ['Fakie Half Cab Kickflip', 'FS 180 Kickflip'], ['Full Cab', 'BS 360'], ['FS 50-50 Grind', 'Nollie BS 50-50 Grind']]) assert.equal(trickKey(a), trickKey(b), `${a} = ${b}`);
  for (const [a, b] of [['Kickflip', 'Heelflip'], ['FS 180', 'FS 360'], ['Kickflip', 'FS 180 Kickflip'], ['50-50 Grind', '5-0 Grind']]) assert.notEqual(trickKey(a), trickKey(b), `${a} is not ${b}`);
  for (const t of ['Ollie', 'Nollie', 'Switch Ollie', 'Fakie Ollie', 'Drop', 'Air', 'Revert', 'Manual', 'Nose Manual', '', null]) assert.equal(counts(t), false, `${t} can't be set`);
  for (const t of ['Kickflip', 'FS 180', 'Indy', '50-50 Grind', 'Half Cab']) assert.equal(counts(t), true, `${t} can`);
});

test('set, match, letters: the setter keeps it while landing, and loses it on a miss', () => {
  let g = three();
  assert.equal(setter(g).id, 'a');
  assert.equal(canGo(g, 'b'), false); assert.equal(go(g, 'b', 'land', 'Kickflip'), null, 'only the setter sets');
  assert.equal(go(g, 'a', 'land', 'Ollie'), null, 'an ollie is not a set');
  g = go(g, 'a', 'land', 'Kickflip');
  assert.deepEqual([g.phase, g.trick, canGo(g, 'a'), canGo(g, 'b'), canGo(g, 'c')], ['match', 'Kickflip', false, true, true]);
  g = go(g, 'b', 'land', 'Switch Kickflip'); assert.equal(g.phase, 'match', 'still waiting for Cy');
  assert.equal(go(g, 'b', 'miss'), null, 'Bo already had a go');
  g = go(g, 'c', 'miss');
  assert.equal(g.phase, 'show'); assert.deepEqual(L(g), [0, 0, 1]);
  assert.deepEqual([g.msg.hit, g.msg.miss, g.msg.out], [['b'], ['c'], []]);
  g = expire(g); assert.deepEqual([g.phase, setter(g).id, g.trick], ['set', 'a', null]);
  assert.equal(go(g, 'a', 'land', 'Fakie Kickflip'), null, 'no trick twice in a game');
  g = expire(go(g, 'a', 'miss')); assert.deepEqual([g.phase, setter(g).id], ['set', 'b']);
  assert.deepEqual(L(g), [0, 0, 1], 'missing a set costs no letter');
});

test('running out of time: a set passes on, an unmatched trick is a letter', () => {
  let g = expire(three()); assert.equal(g.msg.late, true); assert.equal(setter(g).id, 'b');
  g = go(expire(g), 'b', 'land', 'Heelflip'); g = go(g, 'a', 'land', 'Heelflip'); g = expire(g);
  assert.deepEqual(L(g), [0, 0, 1]);
});

test('five letters and you are out, two goes at the last one, last one in wins', () => {
  let g = three(); const names = ['Kickflip', 'Heelflip', 'FS 180', 'FS 360', 'Indy', 'Melon', 'Hardflip', 'Treflip', 'Stalefish', 'Tailgrab'];
  for (let i = 0; i < 4; i++) { g = go(g, 'a', 'land', names[i]); g = go(g, 'b', 'miss'); g = go(g, 'c', 'land', names[i]); g = expire(g); }
  assert.deepEqual(L(g), [0, 4, 0]); assert.equal(letters(4), 'S.K.A.T.'); assert.equal(goes(g.players[1]), 2);
  g = go(g, 'a', 'land', names[4]); g = go(g, 'c', 'land', names[4]);
  g = go(g, 'b', 'miss'); assert.equal(g.phase, 'match', 'one more go'); assert.equal(describe(g, 'b').note, 'Last go');
  assert.equal(report(g, 'b', g.n, 0, 'miss'), null, 'the first miss sent twice is still one miss');
  g = go(g, 'b', 'miss'); assert.deepEqual([g.phase, g.msg.out, alive(g).length], ['show', ['b'], 2]);
  g = expire(g); g = expire(go(g, 'a', 'miss')); assert.equal(setter(g).id, 'c', 'Bo is out: the set skips to Cy');
  for (let i = 5; g.phase !== 'over'; i++) { g = go(g, 'c', 'land', names[i]); g = go(g, 'a', 'miss'); if (g.phase === 'match') g = go(g, 'a', 'miss'); if (g.phase === 'show') g = expire(g); }
  assert.deepEqual(L(g), [5, 5, 0]);
  assert.deepEqual(standings(g).sort((a, b) => b.value - a.value).map((r) => r.id), ['c', 'a', 'b']);
  assert.equal(expire(g), null); assert.equal(describe(g, 'c').head, 'You win'); assert.equal(describe(g, 'a').head, 'Cy wins');
});

test('someone leaves: the game goes on, and ends when one is left', () => {
  let g = go(three(), 'a', 'land', 'Kickflip'); g = go(g, 'b', 'land', 'Kickflip'); g = drop(g, 'c');
  assert.equal(g.phase, 'show', 'nobody waits for a skater who left'); assert.deepEqual(L(g), [0, 0, 0]);
  g = drop(g, 'a'); assert.equal(g.phase, 'over'); assert.equal(alive(g)[0].id, 'b');
});

test('only well-formed games come in off the wire', () => {
  const g = go(three(), 'a', 'land', 'Kickflip');
  assert.deepEqual(cleanGame(JSON.parse(JSON.stringify(g))), g);
  for (const bad of [null, 5, {}, { players: [] }, { ...g, phase: 'hax' }, { ...g, players: [g.players[0], g.players[0]] }]) assert.equal(cleanGame(bad), null);
  const odd = cleanGame({ ...g, turn: 99, trick: 'x'.repeat(500), res: { z: 'land', b: 'cheat' }, players: g.players.map((p) => ({ ...p, l: 40 })) });
  assert.deepEqual([odd.turn, odd.trick.length, odd.res, odd.players[0].l], [2, 80, {}, 5]);
});

// ---- between party members ----
function room() {
  const all = new Map(); let t = 1_750_000_000_000;
  const mk = async (id, name, opts) => {
    t += 10;
    const tr = { h: [], ph: [], join: async (_, me) => { tr.me = me; all.set(me.id, tr); for (const m of all.values()) m.peers(); }, peers: () => { const l = [...all.values()].filter((m) => m !== tr).map((m) => m.me); for (const f of tr.ph) f(l); },
      send: (msg) => { if (!tr.mute && all.get(tr.me.id) === tr) for (const m of [...all.values()]) if (m !== tr && !m.deaf) for (const f of m.h) f(JSON.parse(JSON.stringify(msg)), tr.me.id); },
      onMessage: (f) => tr.h.push(f), onPeers: (f) => tr.ph.push(f), leave: () => { all.delete(tr.me.id); for (const m of all.values()) m.peers(); } };
    const p = new Party(tr, { id, name, color: '#fff' }, { timers: false, now: () => t + (opts.off || 0), ...opts }); p.tr = tr; await p.join(); return p;
  };
  return { mk, tick: (ms, ps) => { for (let k = 0; k < ms; k += BEAT_MS / 2) { t += Math.min(BEAT_MS / 2, ms - k); for (const p of ps) p.beat(); } } };
}
async function start() {
  const r = room(), a = await r.mk('a', 'Ana', { create: true }), b = await r.mk('b', 'Bo', { code: a.code, off: 5000 }), c = await r.mk('c', 'Cy', { code: a.code, off: 7200e3 });
  a.setPlace({ key: 'p', name: 'Park', lat: 1, lon: 2 }); a.setOpts({ mode: 'skate', minutes: 2 });
  assert.equal(a.startRound(), false, 'it takes two at the park');
  b.arrive(1); c.arrive(1);
  assert.equal(a.startRound(), true);
  const all = [a, b, c]; r.tick(ROUND_LEAD, all);
  return { r, a, b, c, all };
}
const same = (all) => { for (const p of all) assert.deepEqual(p.game, all[0].game); };

test('three phones play one game: same letters, same clock, no time limit', async () => {
  const { r, a, b, c, all } = await start();
  same(all); assert.equal(a.roundState().phase, 'live'); assert.equal(a.roundState().left, null, 'the length option does not cut it short');
  for (const p of all) assert.ok(Math.abs(p.roundState().due - SET_MS) < 50, `${p.me.name} sees ${p.roundState().due}`);
  assert.equal(b.skateGo('land', 'Kickflip'), false, 'not Bo\'s set');
  assert.equal(a.skateGo('land', 'Kickflip'), true); same(all);
  assert.equal(b.skateGo('land', 'Kickflip'), true); assert.equal(c.skateGo('miss'), true); same(all);
  assert.deepEqual(L(b.game), [0, 0, 1]);
  assert.deepEqual(b.roundState().results.map((x) => [x.name, x.place, partyValue(x, 'skate')]), [['Ana', 1, 'no letters'], ['Bo', 1, 'no letters'], ['Cy', 3, 'S.']]);
  r.tick(SHOW_MS + 100, all); assert.equal(c.game.phase, 'set'); same(all);
  r.tick(SET_MS + 1000, all); r.tick(SHOW_MS, all); assert.equal(setter(c.game).id, 'b', 'Ana ran out of time'); same(all);
  assert.equal(a.bank({ value: 5000, names: ['Kickflip'] }), false, 'points are not counted in this game');
});

test('a go that gets lost on the way is sent again and counts once', async () => {
  const { r, a, b, c, all } = await start();
  a.skateGo('land', 'Kickflip'); b.skateGo('land', 'Kickflip');
  c.tr.mute = true; assert.equal(c.skateGo('miss'), true); assert.deepEqual(a.game.res, { b: 'land' });
  c.tr.mute = false; r.tick(BEAT_MS, all);
  assert.deepEqual(L(a.game), [0, 0, 1]); same(all);
  r.tick(BEAT_MS * 2, all); assert.deepEqual(L(a.game), [0, 0, 1]);
});

test('the leader leaves mid-game: someone else runs it on, and the last one in wins', async () => {
  const { r, a, b, c } = await start();
  a.skateGo('land', 'Kickflip'); b.skateGo('land', 'Kickflip'); c.skateGo('miss');
  a.leave(); const rest = [b, c]; r.tick(SHOW_MS + BEAT_MS, rest);
  assert.deepEqual(L(b.game), [0, 0, 1], 'the letters stay'); same(rest);
  r.tick(SKATE_GONE + BEAT_MS, rest);
  assert.equal(b.game.players[0].gone, true); assert.equal(setter(b.game).id, 'b');
  const T = ['Heelflip', 'FS 180', 'Indy', 'Melon', 'Hardflip', 'FS 360'];
  for (let i = 0; i < 40 && b.game.phase !== 'over'; i++) {
    if (b.game.phase === 'set') b.skateGo('land', T.shift()); else if (b.game.phase === 'match') c.skateGo('miss'); else r.tick(SHOW_MS, rest);
    same(rest);
  }
  r.tick(GRACE + BEAT_MS, rest);
  for (const p of rest) { assert.equal(p.roundState().phase, 'over'); assert.deepEqual(p.roundState().results.map((x) => [x.name, partyValue(x, 'skate')]), [['Bo', 'no letters'], ['Cy', 'out'], ['Ana', 'out']]); }
  const who = b.isLeader ? b : c; assert.equal(who.startRound(), true, 'and another game can start');
  assert.deepEqual(who.game.players.map((p) => p.l), [0, 0]);
});

// Seen on a starved machine Dec 22 2026: one player's tab froze, woke to an empty room list, took the lead
// and put both others out of the game while they were still playing.
test('a phone that freezes mid-game does not wake up and throw the others out', async () => {
  const { r, a, b, c, all } = await start();
  a.skateGo('land', 'Kickflip');
  const list = [a.me, b.me];
  c.tr.mute = true; c.syncPeers([]);                // its room list empties as it goes to sleep...
  for (let i = 0; i < 3; i++) { c.beat(); r.tick(SKATE_GONE * 2, []); }      // ...and it only gets a beat in now and then
  assert.equal(c.isLeader, true, 'it does think it leads by then');
  assert.deepEqual(c.game.players.map((p) => !!p.gone), [false, false, false], 'nobody is out');
  assert.notEqual(c.game.phase, 'over');
  c.tr.mute = false; c.syncPeers(list); r.tick(BEAT_MS * 3, all); r.tick(SHOW_MS + BEAT_MS, all);
  assert.equal(all.filter((p) => p.isLeader).length, 1); same(all);
  assert.deepEqual(a.game.players.map((p) => !!p.gone), [false, false, false], 'the game goes on with all three');
});

// Seen Dec 23 2026: the lead bounced between two tabs mid-match. Each had counted a different go under the same
// version number, neither copy gave way, and the trick one of them had landed ran out as a miss.
test('two who both led for a moment lose nobody\'s go, whichever of them ends up leading', async () => {
  for (const extra of [0, 1, 2, 3]) {
    const { r, a, b, c, all } = await start();
    a.skateGo('land', 'Kickflip');
    b.tr.mute = b.tr.deaf = true; b.syncPeers([]); assert.equal(b.isLeader, true, 'Bo hears nobody and takes over');
    assert.equal(b.skateGo('land', 'Kickflip'), true); assert.equal(c.skateGo('miss'), true);
    assert.deepEqual([a.game.res, b.game.res], [{ c: 'miss' }, { b: 'land' }]); assert.equal(a.game.v, b.game.v, 'same number, different game');
    for (let i = 0; i < extra; i++) a.bump({});              // (who wins depends on whose state is newer)
    b.tr.mute = b.tr.deaf = false; b.syncPeers([a.me, c.me]);
    r.tick(BEAT_MS * 3, all);
    assert.equal(all.filter((p) => p.isLeader).length, 1); same(all);
    assert.deepEqual(L(a.game), [0, 0, 1], `Bo's landing and Cy's miss both count (${extra})`);
    assert.deepEqual(a.game.players.map((p) => !!p.gone), [false, false, false]);
  }
});

test('a slam counts as a go only when you were trying something', () => {
  const w = new World([], { size: 100 }), slam = (air) => { const s = createSkater(w, { x: 0, z: 0, yaw: 0 }); s.pos.y = 0.3; s.vel = { x: 0, y: -25, z: 6 }; s.grounded = false; s.air = { t: 0.5, startY: 0, maxY: 1, popped: true, flips: [], grabs: [], spin: 0, vert: false, ...air }; let ev = null; for (let i = 0; i < 30 && !ev; i++) ev = step(w, s, {}, 1 / 60).find((e) => e.type === 'bail'); return ev; };
  const tried = slam({ flips: ['Kickflip'] }), trip = slam({});
  assert.ok(tried && trip, 'both land too hard to ride away');
  assert.equal(tried.tried, true); assert.equal(trip.tried, false);
});
