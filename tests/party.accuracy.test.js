// Parties (src/net/party.js): friends skate together, the leader picks the park and the session
// options, everyone follows. These check the numbers and the agreement between members exactly:
// who leads, where everyone goes, round clocks (also across devices whose clocks disagree),
// scores and rankings for every mode, handover when the leader leaves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partyValue } from '../src/crew.js';
import {
  Party, rankRows, successor, parsePartyHash, cleanOpts, cleanPlace, needsRound, lengthLabel, partyRoom, partyParkRoom,
  PARTY_MAX, LENGTHS, MODES, DEFAULT_OPTS, ROUND_LEAD, GRACE, JOIN_WAIT, BEAT_MS, SKEW_AGE, SKEW_STEP, BACK_FRESH, skewSample, STEER_MIN,
} from '../src/net/party.js';

// An in-memory room hub: presence lists and broadcast, delivered synchronously, per room.
function hub() {
  const rooms = new Map();
  return {
    make() {
      const t = { handlers: [], peerHandlers: [] };
      t.join = async (room, me) => {
        t.room = room; t.me = me;
        if (!rooms.has(room)) rooms.set(room, new Map());
        rooms.get(room).set(me.id, t);
        for (const m of rooms.get(room).values()) m.emitPeers();
      };
      t.emitPeers = () => { const list = [...rooms.get(t.room).values()].filter((m) => m !== t).map((m) => m.me); for (const h of t.peerHandlers) h(list); };
      t.send = (msg) => { if (t.mute) return; for (const m of rooms.get(t.room).values()) if (m !== t) for (const h of m.handlers) h(JSON.parse(JSON.stringify(msg)), t.me.id); };
      t.onMessage = (fn) => t.handlers.push(fn);
      t.onPeers = (fn) => t.peerHandlers.push(fn);
      t.leave = () => { const r = rooms.get(t.room); r.delete(t.me.id); for (const m of r.values()) m.emitPeers(); };
      return t;
    },
  };
}

// a shared wall clock, with an optional per-device offset (phones and PCs never agree exactly)
function clocks() {
  let t = 1_750_000_000_000;
  return { tick: (ms) => { t += ms; }, at: (off = 0) => () => t + off, get t() { return t; } };
}

async function party(h, c, id, name, opts = {}) {
  c.tick(10);   // members join in order: since increases
  const p = new Party(h.make(), { id, name, color: '#c8ff2e' }, { timers: false, now: c.at(opts.off || 0), ...opts });
  p.events = [];
  p.onChange = (w) => p.events.push(w);
  await p.join();
  return p;
}

const PARK = { key: 'way/723835951', name: 'Denver Skatepark', lat: 39.7593, lon: -105.0028, id: 'way/723835951', osm: true };
const PARK2 = { key: 'mesa-ridge', name: 'Mesa Ridge', lat: 36.1, lon: -115.2, featuredId: 'mesa-ridge' };

test('create, join by code: everyone agrees who leads, the defaults, and who is in', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  assert.match(a.code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(a.isLeader, true); assert.equal(b.isLeader, false);
  assert.equal(b.leaderId, 'a'); assert.equal(b.leader.name, 'Ana');
  assert.deepEqual(b.opts, { mode: 'free', minutes: 0, moon: false }, 'default: free skate, no time limit, Earth gravity');
  assert.deepEqual(DEFAULT_OPTS, { mode: 'free', minutes: 0, moon: false });
  assert.equal(needsRound(b.opts), false, 'a free skate with no time limit just runs');
  assert.equal(a.count, 2); assert.equal(b.count, 2);
  assert.deepEqual(b.members().map((m) => [m.name, !!m.you]), [['Ana', false], ['Bo', true]], 'listed in join order');
  assert.equal(partyRoom(a.code), `party-${a.code}`);
});

test('the leader picks the park and everyone follows; members cannot move the party', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  const cc = await party(h, c, 'c', 'Cy', { code: a.code });
  assert.equal(b.setPlace(PARK2), false, 'only the leader picks');
  assert.equal(b.place, null);
  b.events.length = 0;
  a.setPlace({ ...PARK, extra: '<script>' });
  for (const p of [a, b, cc]) assert.deepEqual({ key: p.place.key, name: p.place.name, lat: p.place.lat, lon: p.place.lon, seq: p.place.seq }, { key: 'way/723835951', name: 'Denver Skatepark', lat: 39.7593, lon: -105.0028, seq: 1 });
  assert.equal(b.place.extra, undefined, 'only the fields needed to load the park travel');
  assert.ok(b.events.includes('place'));
  assert.equal(a.at, 1, 'the leader is there already');
  assert.equal(b.at, null, 'members are not there until they load it');
  b.arrive(1);
  assert.equal(a.members().find((m) => m.id === 'b').at, 1, 'the leader sees who has arrived');
  assert.equal(partyParkRoom(a.code, 1), `pt-${a.code}-1`);
  // the leader moves on: seq 2, and those at the old place are no longer "there"
  a.setPlace(PARK2);
  assert.equal(b.place.seq, 2); assert.equal(b.place.featuredId, 'mesa-ridge');
  assert.equal(b.at, null);
});

test('session options: modes and lengths, only the leader sets them, bad values fall back', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  assert.deepEqual(Object.keys(MODES), ['free', 'points', 'line', 'tricks', 'air', 'judged', 'skate', 'own', 'race', 'tag', 'keep', 'bingo', 'slam']);
  assert.deepEqual(LENGTHS, [0, 1, 2, 3, 5, 10]);
  assert.equal(lengthLabel(0), 'No time limit'); assert.equal(lengthLabel(2), '2 min');
  assert.equal(b.setOpts({ mode: 'points' }), false);
  a.setOpts({ mode: 'points', minutes: 2 });
  assert.deepEqual(b.opts, { mode: 'points', minutes: 2, moon: false });
  a.setOpts({ minutes: 7 });                       // not an offered length
  assert.deepEqual(b.opts, { mode: 'points', minutes: 0, moon: false });
  a.setOpts({ moon: true });
  assert.equal(b.opts.moon, true, 'moon gravity for everyone');
  assert.deepEqual(cleanOpts({ mode: 'hax', minutes: '5', moon: 'yes' }), { mode: 'free', minutes: 5, moon: false });
  assert.equal(needsRound({ mode: 'free', minutes: 2 }), true, 'a 2-minute sesh is a round');
  assert.equal(needsRound({ mode: 'line', minutes: 0 }), true);
});

test('a 2-minute "most points" round: same clock and same result for everyone', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code, off: 3 * 3600e3 });     // Bo's phone clock is 3 h off
  a.setPlace(PARK); a.setOpts({ mode: 'points', minutes: 2 });
  assert.equal(b.startRound(), false, 'only the leader starts');
  assert.equal(a.startRound(), true);
  let rs = b.roundState();
  assert.equal(rs.phase, 'countdown'); assert.equal(rs.left, ROUND_LEAD); assert.equal(rs.by, 'Ana');
  assert.equal(b.bank({ value: 9000, names: ['Kickflip'] }), false, 'nothing counts in the countdown');
  assert.equal(a.setOpts({ mode: 'line' }), false, 'options are locked during a round');
  c.tick(ROUND_LEAD);
  assert.equal(a.roundState().phase, 'live'); assert.equal(b.roundState().phase, 'live');
  assert.equal(b.roundState().left, 120000);
  a.bank({ value: 1200, names: ['Kickflip', '50-50 Grind'] });
  b.bank({ value: 800, names: ['Ollie'] });
  c.tick(60000);
  assert.equal(b.roundState().left, 60000, 'one minute left, on both clocks');
  b.bank({ value: 900, names: ['Heelflip'] });
  a.bank({ value: 300, names: ['Kickflip'] });
  const want = [['Bo', 1700, 1], ['Ana', 1500, 2]];
  assert.deepEqual(a.roundState().results.map((r) => [r.name, r.value, r.place]), want);
  assert.deepEqual(b.roundState().results.map((r) => [r.name, r.value, r.place]), want);
  // the clock runs out; scores that land within the grace still count, then it is over (once)
  c.tick(60000 + 500);
  assert.equal(b.roundState().phase, 'scoring');
  assert.equal(b.bank({ value: 5000, names: ['Tre Flip'] }), false, 'after the buzzer: does not count');
  c.tick(GRACE);
  for (const p of [a, b]) {
    const st = p.roundState(); p.roundState();
    assert.equal(st.phase, 'over');
    assert.equal(p.events.filter((e) => e === 'roundEnd').length, 1);
    assert.deepEqual(st.results.map((r) => [r.name, r.value, r.place]), want);
  }
  // the next round starts from zero
  a.startRound();
  assert.deepEqual(b.roundState().results.map((r) => r.value), [0, 0]);
});

test('best line and trick hunt rank by their own numbers', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  a.setPlace(PARK);
  a.setOpts({ mode: 'line', minutes: 1 }); a.startRound(); c.tick(ROUND_LEAD);
  a.bank({ value: 400, names: ['Ollie'] }); a.bank({ value: 400, names: ['Ollie'] }); a.bank({ value: 400, names: ['Ollie'] });
  b.bank({ value: 1000, names: ['Kickflip', 'Heelflip'] });
  let r = a.roundState().results;
  assert.deepEqual(r.map((x) => [x.name, x.value, x.pts]), [['Bo', 1000, 1000], ['Ana', 400, 1200]], 'line: best single combo, not the total');
  c.tick(60000 + GRACE + 1);
  assert.equal(a.roundState().phase, 'over');
  a.setOpts({ mode: 'tricks' }); a.startRound(); c.tick(ROUND_LEAD);
  a.bank({ value: 100, names: ['Ollie', 'Ollie', 'Kickflip'] });
  a.bank({ value: 100, names: ['Kickflip', 'Boardslide'] });
  b.bank({ value: 9000, names: ['Tre Flip', 'Tre Flip'] });
  r = b.roundState().results;
  assert.deepEqual(r.map((x) => [x.name, x.value]), [['Ana', 3], ['Bo', 1]], 'trick hunt: different tricks, repeats count once');
  assert.equal(MODES.tricks.unit, 'tricks');
});

test('no time limit: runs until the leader ends it, then everyone gets the result', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  a.setPlace(PARK); a.setOpts({ mode: 'points', minutes: 0 }); a.startRound();
  c.tick(ROUND_LEAD + 45 * 60000);
  const rs = b.roundState();
  assert.equal(rs.phase, 'live'); assert.equal(rs.left, null); assert.equal(rs.elapsed, 45 * 60000);
  b.bank({ value: 700, names: ['Ollie'] });
  assert.equal(b.endRound(), false, 'members cannot end it');
  a.endRound();
  assert.equal(b.roundState().phase, 'scoring');
  c.tick(GRACE + 1);
  assert.equal(b.roundState().phase, 'over'); assert.equal(a.roundState().phase, 'over');
  assert.deepEqual(a.roundState().results.map((r) => [r.name, r.value]), [['Bo', 700], ['Ana', 0]]);
});

test('ending in the countdown calls the round off; moving the party mid-round does too', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  a.setPlace(PARK); a.setOpts({ minutes: 2 });
  a.startRound(); c.tick(1000); a.endRound();
  assert.equal(b.roundState(), null); assert.equal(a.roundState(), null);
  a.startRound(); c.tick(ROUND_LEAD + 1000);
  b.bank({ value: 500, names: ['Ollie'] });
  a.setPlace(PARK2);
  assert.equal(b.roundState(), null, 'a new park, a fresh start');
  assert.equal(b.place.seq, 2);
});

test('someone joining mid-round gets the same clock and the standings so far', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  a.setPlace(PARK); a.setOpts({ mode: 'points', minutes: 5 }); a.startRound();
  c.tick(ROUND_LEAD + 90000);
  b.bank({ value: 2500, names: ['Kickflip'] });
  const d = await party(h, c, 'd', 'Dee', { code: a.code, off: -7200e3 });
  assert.equal(d.place.key, PARK.key);
  const rs = d.roundState();
  assert.equal(rs.phase, 'live');
  assert.ok(Math.abs(rs.left - (300000 - 90000 - 10)) <= 1, `left ${rs.left}`);
  b.sendHi();          // the next heartbeat carries Bo's running total
  assert.deepEqual(d.roundState().results.map((r) => [r.name, r.value]), [['Bo', 2500], ['Ana', 0], ['Dee', 0]]);
});

test('the leader leaves: the earliest to join takes over, keeping the park, options and round', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  const cc = await party(h, c, 'c', 'Cy', { code: a.code });
  a.setPlace(PARK); a.setOpts({ mode: 'points', minutes: 2 }); a.startRound();
  c.tick(ROUND_LEAD + 1000);
  const v = b.state.v;
  a.leave();
  assert.equal(b.isLeader, true); assert.equal(cc.leaderId, 'b');
  assert.ok(cc.state.v > v);
  assert.equal(cc.place.key, PARK.key);
  assert.deepEqual(cc.opts, { mode: 'points', minutes: 2, moon: false });
  assert.equal(cc.roundState().phase, 'live');
  assert.equal(b.setPlace(PARK2), true, 'the new leader picks now');
  assert.equal(cc.place.seq, 2);
  assert.equal(successor([{ id: 'z', since: 5 }, { id: 'y', since: 5 }, { id: 'x', since: 9 }]).id, 'y', 'ties go to the lower id');
});

test('the leader can hand over to someone else', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  const cc = await party(h, c, 'c', 'Cy', { code: a.code });
  assert.equal(b.promote('c'), false);
  assert.equal(a.promote('nobody'), false);
  a.promote('c');
  for (const p of [a, b, cc]) assert.equal(p.leaderId, 'c');
  assert.equal(a.setPlace(PARK), false);
  assert.equal(cc.setPlace(PARK), true);
  assert.equal(a.place.key, PARK.key);
});

test('a leader who never shows up in the room is replaced after a few beats', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  a.t.mute = true; a.t.leave();           // vanished without a goodbye reaching anyone's state
  b.checkLeader();
  assert.equal(b.isLeader, true, 'seen then gone: immediate');
  // a code nobody is in: after a short wait, the one who came becomes its leader
  const h2 = hub(), c2 = clocks();
  const solo = await party(h2, c2, 's', 'Sol', { code: 'ABC234' });
  assert.equal(solo.state, null);
  c2.tick(JOIN_WAIT - 1); solo.beat(); assert.equal(solo.state, null);
  c2.tick(2); solo.beat();
  assert.equal(solo.isLeader, true); assert.deepEqual(solo.opts, DEFAULT_OPTS);
});

test('two who stepped up at once settle on the earlier one; strangers cannot take over', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  const cc = await party(h, c, 'c', 'Cy', { code: a.code });
  const v = a.state.v;
  // Cy claims the same version as a leader: Bo keeps Ana (she joined earlier)
  b.receive({ type: 'state', st: { v, leader: 'c', place: PARK, opts: { mode: 'points', minutes: 2 }, round: null } }, 'c');
  assert.equal(b.leaderId, 'a');
  // someone who is not the leader can't push a state, even with a higher version
  b.receive({ type: 'state', st: { v: v + 5, leader: 'a', place: PARK2, opts: {}, round: null } }, 'c');
  assert.equal(b.leaderId, 'a'); assert.equal(b.place, null);
  // an older version from the real leader is ignored
  a.setPlace(PARK);
  b.receive({ type: 'state', st: { v: 1, leader: 'a', place: PARK2, opts: {}, round: null } }, 'a');
  assert.equal(b.place.key, PARK.key);
  assert.ok(cc);
});

test('scores: late or replayed totals never undo newer ones; junk is clamped', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  a.setPlace(PARK); a.setOpts({ mode: 'points', minutes: 2 }); a.startRound(); c.tick(ROUND_LEAD);
  const id = a.round.id;
  a.receive({ type: 'score', round: id, pts: 900, best: 900, n: 2 }, 'b');
  a.receive({ type: 'score', round: id, pts: 400, best: 400, n: 1 }, 'b');      // older, arrived late
  assert.equal(a.scores.get('b').pts, 900);
  a.receive({ type: 'score', round: 'old-round', pts: 99999, best: 1, n: 1 }, 'b');
  assert.equal(a.scores.get('b').pts, 900, 'another round\'s score is ignored');
  a.receive({ type: 'score', round: id, pts: 1e12, best: -5, n: 'x' }, 'b');
  assert.deepEqual(a.scores.get('b'), { name: 'Bo', pts: 1e8, best: 0, n: 0, air: 0, slam: 0 });
  assert.ok(b);
});

test('a party holds eight; the ninth is turned away', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'P0', { create: true });
  const ps = [a];
  for (let i = 1; i < PARTY_MAX; i++) ps.push(await party(h, c, 'p' + i, 'P' + i, { code: a.code }));
  assert.equal(a.count, PARTY_MAX);
  assert.ok(ps.every((p) => !p.full));
  const late = await party(h, c, 'zz', 'Late', { code: a.code });
  assert.equal(late.full, true);
  assert.ok(late.events.includes('full'));
});

test('ranking ties, links, place cleaning', () => {
  const r = rankRows([{ id: '1', name: 'Cy', pts: 50 }, { id: '2', name: 'Bo', pts: 100 }, { id: '3', name: 'Al', pts: 100 }], 'points');
  assert.deepEqual(r.map((x) => [x.name, x.place]), [['Al', 1], ['Bo', 1], ['Cy', 3]]);
  assert.equal(parsePartyHash('party/abc234'), 'ABC234');
  assert.equal(parsePartyHash('party/ABC2341'), null);
  assert.equal(parsePartyHash('party/ABCI10'), null, 'no look-alike letters');
  assert.equal(parsePartyHash('join/ABC234/1,2/x'), null);
  const p = cleanPlace({ name: 'x'.repeat(500), lat: 'NaN', lon: 2, seq: -3 });
  assert.equal(p.name.length, 120); assert.equal(p.lat, 0); assert.equal(p.seq, 0);
  assert.equal(cleanPlace(null), null);
  assert.equal(BEAT_MS, 2000);
});

test('heartbeats: the leader re-sends the state so a dropped message heals', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  a.t.mute = true; a.setPlace(PARK); a.t.mute = false;      // the move got lost
  assert.equal(b.place, null);
  c.tick(BEAT_MS); a.beat();
  assert.equal(b.place.key, PARK.key);
});

test('fun modes: Big air ranks the highest single air, Slam contest the fastest bail', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  a.setPlace(PARK);
  a.setOpts({ mode: 'air', minutes: 1 }); a.startRound();
  assert.equal(a.note('air', 3), false, 'not before the start');
  c.tick(ROUND_LEAD);
  a.note('air', 2.345); a.note('air', 1.1); b.note('air', 4.06); b.note('slam', 20);
  assert.equal(a.note('jump', 9), false);
  let r = a.roundState().results;
  assert.deepEqual(r.map((x) => [x.name, x.value]), [['Bo', 406], ['Ana', 235]], 'centimetres, best air only');
  c.tick(60000 + GRACE + 1); a.roundState();
  a.setOpts({ mode: 'slam' }); a.startRound(); c.tick(ROUND_LEAD);
  a.note('slam', 12.5); b.note('slam', 8); a.note('slam', 3);
  r = b.roundState().results;
  assert.deepEqual(r.map((x) => [x.name, x.value]), [['Ana', 45], ['Bo', 29]], 'km/h of the hardest slam (12.5 m/s = 45 km/h)');
  // Judged runs: the best run of each, in tenths; a worse one later takes nothing away, and a slam in between is no score
  c.tick(60000 + GRACE + 1); a.roundState(); a.setOpts({ mode: 'judged' }); a.startRound(); assert.equal(a.note('judged', 50), false, 'not before the start'); c.tick(ROUND_LEAD);
  a.note('judged', 41.2); b.note('judged', 63.7); b.note('judged', 12); b.note('slam', 9); a.note('judged', 55.55);
  for (const p of [a, b]) assert.deepEqual(p.roundState().results.map((x) => [x.name, x.value, partyValue(x, 'judged')]), [['Bo', 637, '63.7'], ['Ana', 556, '55.6']], 'the same on both screens');
  // the run that was on when the clock ran out still counts for a moment, but nothing else does, and nothing after that
  c.tick(60000 + 200); assert.equal(a.roundState().phase, 'scoring'); assert.equal(a.note('air', 3), false); assert.equal(a.note('judged', 70), true); assert.equal(b.roundState().results[0].value, 700);
  c.tick(GRACE); a.roundState(); assert.equal(a.note('judged', 90), false); assert.equal(b.roundState().results[0].value, 700);
  // a run as it stands is on the table while it goes on, down again with a slam, and it is what you got when no frame came to close it
  a.startRound(); c.tick(ROUND_LEAD); const at = (p) => p.roundState().results.map((x) => [x.name, x.value]); assert.equal(a.hold(31.4, true), true); assert.deepEqual(at(b), [['Ana', 314], ['Bo', 0]]); assert.equal(a.hold(33), false, 'not at every frame'); c.tick(2000); assert.equal(a.hold(25), true); assert.deepEqual(at(b), [['Ana', 250], ['Bo', 0]]);
  a.note('judged', 28); assert.deepEqual(at(b), [['Ana', 280], ['Bo', 0]]); a.hold(12, true); assert.deepEqual(at(b), [['Ana', 280], ['Bo', 0]], 'the best one counts'); b.hold(44.4, true); c.tick(60000 + GRACE + 1); assert.equal(b.hold(90, true), false); for (const p of [a, b]) { p.roundState(); assert.deepEqual(at(p), [['Bo', 444], ['Ana', 280]], 'over'); }
});

test('party chatter stays small: a party of one sends nothing, a party of 8 stays under 20 relay messages a second', async () => {
  const { HI_EVERY } = await import('../src/net/party.js');
  const count = (ps) => { let n = 0; for (const p of ps) { const send = p.t.send; p.t.send = (m) => { n++; send(m); }; } return () => n; };
  // alone: a minute of heartbeats, nothing goes out
  {
    const h = hub(), c = clocks();
    const a = await party(h, c, 'a', 'Ana', { create: true });
    const n = count([a]);
    for (let i = 0; i < 60; i++) { c.tick(1000); a.beat(); }
    assert.equal(n(), 0);
  }
  // eight: count deliveries (one per receiver, as the relay bills them) over a minute of beats
  const h = hub(), c = clocks();
  const ps = [await party(h, c, 'p0', 'P0', { create: true })];
  for (let i = 1; i < 8; i++) ps.push(await party(h, c, 'p' + i, 'P' + i, { code: ps[0].code }));
  ps[0].setPlace(PARK);
  const n = count(ps);
  for (let i = 0; i < 60; i++) { c.tick(1000); for (const p of ps) p.beat(); }
  const perSecond = (n() * 8) / 60;        // a send plus 7 deliveries
  assert.ok(perSecond < 20, `${perSecond.toFixed(1)} relay messages a second`);
  assert.ok(HI_EVERY >= 3 * BEAT_MS);
  // and a dropped "where I am" still heals within HI_EVERY (plus one beat)
  ps[3].t.mute = true; ps[3].arrive(ps[0].place.seq); ps[3].t.mute = false;
  assert.notEqual(ps[0].peers.get('p3').at, ps[0].place.seq);
  for (let i = 0; i < (HI_EVERY + BEAT_MS) / 1000; i++) { c.tick(1000); ps[3].beat(); }
  assert.equal(ps[0].peers.get('p3').at, ps[0].place.seq);
});

test('a stalled leader keeps the party: no takeover while it is still talking, and it takes the lead back after a stall', async () => {
  const { LEADER_GONE } = await import('../src/net/party.js');
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  const cc = await party(h, c, 'c', 'Cy', { code: a.code });
  a.setPlace(PARK); a.setOpts({ mode: 'points', minutes: 2 });
  // presence is slow to show Ana to Bo (a laggy phone), but her heartbeats get through: no takeover
  b.peers.delete('a');
  for (let i = 0; i < 10; i++) { c.tick(BEAT_MS); a.beat(); b.beat(); }
  assert.equal(b.isLeader, false, 'still hearing her: she still leads');
  // Ana's tab stalls (hears nothing, says nothing) and drops out of Bo's presence list: Bo steps up...
  const stall = (on) => { a.t.mute = on; a.receive = on ? () => {} : Party.prototype.receive.bind(a); };
  stall(true);
  b.syncPeers([{ id: 'c', name: 'Cy', since: cc.me.since }]);
  assert.equal(b.isLeader, true);
  assert.equal(cc.leaderId, 'b');
  // ...and when Ana's tab wakes up and hears Bo's next heartbeat, she leads on, with the same park
  // and options, for everyone
  stall(false);
  c.tick(BEAT_MS); b.beat();
  assert.equal(a.isLeader, true);
  assert.equal(b.leaderId, 'a'); assert.equal(cc.leaderId, 'a');
  assert.equal(b.place.key, PARK.key); assert.equal(b.opts.mode, 'points');
  assert.ok(a.state.v === b.state.v && b.state.v === cc.state.v, 'everyone on one version');
  // never seen in presence and silent past LEADER_GONE: taken as gone after that long, not before
  stall(true); b.peers.delete('a');
  c.tick(LEADER_GONE - BEAT_MS); b.beat();
  assert.equal(b.isLeader, false, 'a few quiet seconds are not a leave');
  c.tick(2 * BEAT_MS); b.beat();
  assert.equal(b.isLeader, true);
  stall(false);
  // a takeover that already moved the party on is followed, not undone
  stall(true); b.syncPeers([{ id: 'c', name: 'Cy', since: cc.me.since }]);
  b.setPlace(PARK2); stall(false); c.tick(BEAT_MS); b.beat();
  assert.equal(a.isLeader, false, 'Bo moved the party while Ana was away: she follows');
  assert.equal(a.place.key, PARK2.key);
});

test('a lost handover heals: the old leader repeats it until the new one speaks', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code });
  a.t.mute = true; a.promote('b'); a.t.mute = false;
  assert.equal(b.isLeader, false);
  c.tick(BEAT_MS); a.beat();
  assert.equal(b.isLeader, true);
  c.tick(BEAT_MS); b.beat();
  assert.equal(a.handoff, null, 'stops repeating once Bo speaks as leader');
});

test('round clock: a copy that sat in a busy tab lands where a quick one would; a late first copy with no earlier word is corrected by the next quick one', async () => {
  const h = hub(), c = clocks();
  const a = await party(h, c, 'a', 'Ana', { create: true });
  const b = await party(h, c, 'b', 'Bo', { code: a.code, off: -42000 });    // Bo's clock is 42 s behind
  a.setPlace(PARK); a.setOpts({ mode: 'points', minutes: 2 });          // quick messages: Bo learns Ana's clock
  assert.equal(b.skews.get('a').min, -42000, 'offset = clock difference + quickest trip (0 here)');
  // hold Ana's messages to model transit time (a busy tab, a slow link)
  const held = [];
  const send = a.t.send; a.t.send = (m) => held.push(JSON.parse(JSON.stringify(m)));
  const flush = () => { while (held.length) send(held.shift()); };
  const lag = (p) => (p.round.end - (p === b ? -42000 : 0)) - a.round.end;   // on the one wall clock
  a.startRound();
  c.tick(700); flush();                                   // the first copy took 0.7 s
  // (both directions known: the 3.5 ms creep of Bo's one-way link counts half)
  assert.equal(lag(b), (700 * SKEW_AGE) / 2, 'placed at when Ana sent it: no 0.7 s lag (just half the 3.5 ms creep)');
  assert.equal(b.round.start + 42000 - a.round.start, (700 * SKEW_AGE) / 2);
  c.tick(BEAT_MS); a.broadcast(); c.tick(1200); flush();  // a slow repeat
  assert.equal(lag(b), (700 * SKEW_AGE) / 2, 'a late copy never pushes it back');
  // the leader stopping the clock still goes through, and is announced
  c.tick(BEAT_MS);                                        // live now
  b.events.length = 0;
  a.t.send = send;
  a.endRound();
  assert.equal(b.round.end + 42000, a.round.end, 'stopped at the same moment');
  assert.ok(b.events.includes('round'));

  // a member who has heard nothing from Ana yet: the late first copy can only be taken as now,
  // and the next quick copy corrects it to the exact end
  const h2 = hub(), c2 = clocks();
  const x = await party(h2, c2, 'a', 'Ana', { create: true });
  const y = await party(h2, c2, 'b', 'Bo', { code: x.code });
  x.setPlace(PARK); x.setOpts({ mode: 'points', minutes: 2 });
  y.skews.clear();
  const held2 = []; const send2 = x.t.send; x.t.send = (m) => held2.push(JSON.parse(JSON.stringify(m)));
  x.startRound();
  c2.tick(700); while (held2.length) send2(held2.shift());
  assert.equal(y.round.end - x.round.end, 350, 'first word from Ana: half the 0.7 s (her answer for the other direction says the trip was the rest)');
  c2.tick(BEAT_MS); x.broadcast(); while (held2.length) send2(held2.shift());
  assert.equal(y.round.end, x.round.end, 'corrected to the exact end');
  assert.equal(y.round.start, x.round.start, 'and the exact start');
});

test('clock links: the quickest trip wins, a freak one ages out, a clock stepped back starts over, junk is ignored', () => {
  let k = skewSample(null, 120, 0);
  assert.deepEqual(k, { min: 120, at: 0 });
  k = skewSample(k, 80, 1000);  assert.equal(k.min, 80, 'a quicker trip wins at once');
  k = skewSample(k, 300, 2000); assert.equal(k.min, 80 + 1000 * SKEW_AGE, 'a slower one only lets it creep');
  k = skewSample(k, 1000, 62000); assert.equal(k.min, 80 + 61000 * SKEW_AGE, '0.3 s a minute');
  k = skewSample(k, NaN, 63000); assert.equal(k.min, 80 + 61000 * SKEW_AGE, 'junk changes nothing');
  k = skewSample(k, 400 + SKEW_STEP, 64000); assert.equal(k.min, 400 + SKEW_STEP, 'stepped back: start over');
  // a party message with junk ts still gets through, timed as now
  const c = clocks();
  const p = new Party({ send() {}, onMessage() {}, onPeers() {}, join: async () => {}, leave() {} }, { id: 'b', name: 'Bo' }, { timers: false, now: c.at() });
  p.receive({ type: 'hi', at: null, ts: 'soon' }, 'a');
  assert.equal(p.skews.has('a'), false);
  assert.equal(p.sentAt('soon', 'a'), c.t);
  p.receive({ type: 'hi', at: null, ts: c.t - 50 }, 'a');
  assert.equal(p.sentAt(c.t - 1000, 'a'), c.t - 950, 'sent 1 s ago on its clock, plus the 50 ms quickest trip');
  assert.equal(p.sentAt(c.t + 5000, 'a'), c.t, 'never later than now');
});

test('two-way clock links: a link slow both ways (a starved tab, a bad phone network) no longer puts the round late', async () => {
  // every message takes `d` ms each way; Bo's clock is 42 s behind. One-way, Bo would place Ana's
  // round end d ms late; with both directions he places it exactly (half an asymmetry at worst)
  for (const [ab, ba] of [[859, 859], [900, 100], [40, 40]]) {
    const h = hub(), c = clocks();
    const a = await party(h, c, 'a', 'Ana', { create: true });
    const b = await party(h, c, 'b', 'Bo', { code: a.code, off: -42000 });
    // delay each direction: hold sends and deliver after the trip
    const delay = (p, ms) => { const send = p.t.send; p.t.send = (m) => { const copy = JSON.parse(JSON.stringify(m)); c.tick(ms); send(copy); c.tick(-ms); }; };
    // (the hub delivers synchronously: ticking the shared clock around the send models the trip)
    delay(a, ab); delay(b, ba);
    b.skews.clear(); a.skews.clear(); b.backs.clear(); a.backs.clear();
    a.setPlace(PARK); a.setOpts({ mode: 'points', minutes: 2 });
    b.sendHi(); a.sendHi(); b.sendHi(); a.broadcast();          // a few quick messages both ways
    assert.equal(Math.round(b.skews.get('a').min), -42000 + ab, 'one-way: offset + the whole trip');
    assert.ok(b.backs.get('a'), 'Ana told Bo what she measures of his clock');
    const want = -42000, got = b.offset('a');
    assert.ok(Math.abs(got - want) <= Math.abs(ab - ba) / 2 + 1, `offset ${got} vs ${want} (trips ${ab}/${ba})`);
    a.startRound();
    const lag = b.round.end + 42000 - a.round.end;
    assert.ok(Math.abs(lag) <= Math.abs(ab - ba) / 2 + 1, `round ends ${lag} ms apart on one wall clock (trips ${ab}/${ba})`);
  }
});

test('two-way clock links: a stale answer is not used, and junk in sk is ignored', () => {
  const c = clocks();
  const p = new Party({ send() {}, onMessage() {}, onPeers() {}, join: async () => {}, leave() {} }, { id: 'b', name: 'Bo' }, { timers: false, now: c.at() });
  p.receive({ type: 'hi', at: null, ts: c.t - 900, sk: { b: 900 } }, 'a');        // 900 ms each way, same clock
  assert.equal(p.offset('a'), 0, 'half the difference: the trips cancel');
  assert.equal(p.sentAt(c.t - 900, 'a'), c.t - 900, 'placed at when it was really sent');
  c.tick(BACK_FRESH + 1);
  assert.equal(p.offset('a'), 900, 'old answer: one-way again');
  p.receive({ type: 'hi', at: null, ts: c.t - 900, sk: { b: 'x', other: 5 } }, 'a');
  assert.equal(p.offset('a'), 900);
  p.receive({ type: 'hi', at: null, ts: c.t - 900, sk: { b: -5000 } }, 'a');      // impossible: their trip < 0
  assert.equal(p.offset('a'), 900, 'each trip stays >= 0: clamped to the one-way value');
  // my table holds only links heard lately, unaged
  assert.deepEqual(p.skewTable(), { a: 900 });
  c.tick(BACK_FRESH + 1);
  assert.deepEqual(p.skewTable(), {});
});

// Bo hears Ana at once, Ana hears Bo 0.6 s late (her tab is busy): he takes her clock for 0.3 s off and calls
// the start that much too early. The river stood 2 m apart on two screens for the whole race (Dec 28 2026).
for (const [name, slowA, slowB, first] of [['too early', 0, 600, -300], ['too late', 600, 0, 300]]) {
  test(`round clock: a start put ${name} by a one-sided link is put right once the clocks agree, also when the round is on`, async () => {
    const h = hub(), c = clocks(), a = await party(h, c, 'a', 'Ana', { create: true }), b = await party(h, c, 'b', 'Bo', { code: a.code, off: -42000 });
    // (slow: what a says takes slowA to b, what b says takes slowB to a)
    let sa = slowA, sb = slowB; const slow = (p, ms) => { const send = p.t.send; p.t.send = (m) => { const d = ms(); c.tick(d); send(m); c.tick(-d); }; };
    slow(a, () => sa); slow(b, () => sb); for (const p of [a, b]) { p.skews.clear(); p.backs.clear(); }
    a.setPlace(PARK); a.setOpts({ mode: 'points', minutes: 2 }); b.sendHi(); a.sendHi(); b.sendHi(); a.broadcast();
    a.startRound(); const off = () => Math.round(b.round.start + 42000 - a.round.start), end = () => Math.round(b.round.end + 42000 - a.round.end);
    assert.equal(off(), first); assert.equal(end(), first); assert.equal(Math.round(b.errorOf('a')), 300, 'and he knows how far off he may be');
    c.tick(ROUND_LEAD + 1000); assert.equal(b.roundState().phase, 'live');
    sa = sb = 0; b.sendHi(); let was = off(), n = 0;
    while (off() && n++ < 20) { a.broadcast(); const now = off(); assert.ok(Math.abs(now) < Math.abs(was), 'nearer with every copy'); assert.ok(Math.abs(now - was) <= Math.max(STEER_MIN, Math.abs(was) / 4) + 1, 'and never in one jump'); assert.equal(b.roundState().phase, 'live'); was = now; c.tick(BEAT_MS); }
    assert.equal(off(), 0); assert.equal(end(), 0); assert.ok(n <= 6, `${n} copies`);
    // slow again: it stays where it is
    sa = 900; sb = 300; b.sendHi(); a.broadcast(); assert.equal(off(), 0); assert.equal(end(), 0);
    a.endRound(); assert.equal(end(), 0, 'stopped at the same moment');
  });
}

test('round clock: in the countdown a surer copy moves the start at once, and never from live back into the countdown', async () => {
  const c = clocks(), p = new Party({ send() {}, onMessage() {}, onPeers() {}, join: async () => {}, leave() {} }, { id: 'b', name: 'Bo' }, { timers: false, now: c.at() }), t = c.t;
  const wire = (startIn) => ({ id: 'r1', startIn, endIn: startIn + 60000, len: 60000, by: 'Ana', mode: 'points', minutes: 1 });
  p.takeRound(wire(5000), t, true, 300); p.takeRound(wire(5200), t, true, 20); assert.equal(p.round.start, t + 5200); assert.equal(p.round.end, t + 65200);
  p.takeRound(wire(4000), t, true, 250); assert.equal(p.round.start, t + 5200, 'a less sure one changes nothing');
  c.tick(5210); p.takeRound(wire(5500), t, true, 5); assert.equal(p.round.start, t + 5210); assert.equal(p.roundState().phase, 'live');
  c.tick(500); for (let i = 0; i < 6; i++) p.takeRound(wire(5500), t, true, 5); assert.equal(p.round.start, t + 5500); assert.equal(p.round.end, t + 65500);
  // somebody's clock was set an hour on: what I had can't be true any more
  p.takeRound(wire(5500 - 3600000), t, true, 40); assert.equal(p.round.start, t + 5500 - 3600000);
});
