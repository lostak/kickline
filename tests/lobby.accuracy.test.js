// "Skating now" (src/net/lobby.js): the live list of open sessions on the globe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveRooms, ridersLine, Lobby, LOBBY_ROOM, LIVE_MAX } from '../src/net/lobby.js';
import { LocalTransport } from '../src/net/transport.js';
import { roomFor } from '../src/net/session.js';

const spot = (room, key, name, lat = 40.1, lon = -105.2) => ({ room, key, name, lat, lon });
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 3000) { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await tick(10); } return true; }

test('riders group into rooms, busiest first; private sessions, parties and junk never show', () => {
  const list = [
    { id: 'a', name: 'Ana', spot: spot('pub-way_1', 'way/1', 'Harbor') },
    { id: 'b', name: 'Bo', spot: spot('pub-way_1', 'way/1', 'Harbor') },
    { id: 'b', name: 'Bo', spot: spot('pub-way_1', 'way/1', 'Harbor') },          // the same rider twice counts once
    { id: 'c', name: 'Cy', spot: spot('pub-city_vert', 'city:vert', 'Vert Yard', 0, 0) },
    { id: 'd', name: 'Di', spot: spot('p-ABC123', 'way/9', 'Secret') },           // private session
    { id: 'e', name: 'Ed', spot: spot('pt-ABC123-1', 'way/9', 'Party park') },    // a party's park room
    { id: 'f', name: 'Fi', spot: null },                                           // listening on the globe
    { id: 'g', name: 'Gus', spot: { room: 'pub-x', key: 'x', name: 'Bad', lat: NaN, lon: 1 } },
    null,
  ];
  const r = liveRooms(list, { myRoom: 'pub-city_vert' });
  assert.deepEqual(r.map((x) => [x.name, x.count, x.riders, x.here]), [['Harbor', 2, ['Ana', 'Bo'], false], ['Vert Yard', 1, ['Cy'], true]]);
  assert.equal(r[0].key, 'way/1');
  assert.equal(r[0].room, roomFor({ parkKey: 'way/1' }), 'the room the join button joins is the park\'s open room');
  const many = Array.from({ length: 10 }, (_, i) => ({ id: 'r' + i, name: 'R' + i, spot: spot('pub-p' + i, 'p' + i, 'Park ' + i) }));
  assert.equal(liveRooms(many).length, LIVE_MAX);
});

test('the riders line names two and counts the rest', () => {
  assert.equal(ridersLine({ count: 1, riders: ['Ana'] }), 'Ana');
  assert.equal(ridersLine({ count: 2, riders: ['Ana', 'Bo'] }), 'Ana and Bo');
  assert.equal(ridersLine({ count: 5, riders: ['Ana', 'Bo', 'Cy', 'Di', 'Ed'] }), 'Ana, Bo and 3 more');
  assert.equal(ridersLine({ count: 3, riders: [] }), '3 skating');
});

test('two tabs: a rider in an open session shows up in the other tab\'s list, and is gone when they leave', async () => {
  const ta = new LocalTransport(), tb = new LocalTransport();
  let changes = 0;
  const a = new Lobby(ta), b = new Lobby(tb, { onChange: () => changes++ });
  await a.start({ id: 'a1', name: 'Ana', color: '#fff' });
  await b.start({ id: 'b1', name: 'Bo', color: '#fff' });
  try {
    await tick(50);
    assert.deepEqual(b.rooms(), [], 'just browsing: nobody listed');
    a.setSpot({ room: 'pub-way_7', key: 'way/7', name: 'Coleman', lat: 40.712345678, lon: -74.0 });
    assert.ok(await until(() => b.rooms().length === 1));
    assert.deepEqual(b.rooms().map((r) => [r.name, r.count, r.riders, r.here]), [['Coleman', 1, ['Ana'], false]]);
    assert.equal(b.rooms()[0].lat, 40.71235, 'position rounded to ~1 m');
    assert.deepEqual(a.rooms().map((r) => [r.count, r.here]), [[1, true]], 'my own room shows as here');
    assert.equal(b.skating, 1);
    assert.ok(changes > 0);
    // b joins the same room: both count 2
    b.setSpot({ room: 'pub-way_7', key: 'way/7', name: 'Coleman', lat: 40.71, lon: -74 });
    assert.ok(await until(() => a.rooms()[0] && a.rooms()[0].count === 2));
    // a leaves the session (back to browsing): gone from b's list at once, not after the 5 s reap
    a.setSpot(null);
    assert.ok(await until(() => b.rooms()[0] && b.rooms()[0].count === 1, 1000));
    assert.equal(ta.peers.size >= 1, true, 'a still listens');
  } finally { a.stop(); b.stop(); }
  assert.equal(LOBBY_ROOM, 'lobby-v1');
});

test('the lobby connection is only held while useful: globe, first 2 min in a park, open sessions', async () => {
  const { Crew, LOBBY_PARK_MS } = await import('../src/crew.js');
  const run = (st) => {
    const calls = [];
    const me = { b: {}, inPark: () => st.inPark, arrivedAt: st.arrivedAt, session: st.session || null, info: st.info || null, startLobby: () => calls.push('start'), stopLobby: () => calls.push('stop') };
    Crew.prototype.wantLobby.call(me);
    clearTimeout(me.lobbyT);
    return calls[0];
  };
  const now = Date.now();
  assert.equal(run({ inPark: false }), 'start', 'on the globe');
  assert.equal(run({ inPark: true, arrivedAt: now - 5000 }), 'start', 'just arrived at a park');
  assert.equal(run({ inPark: true, arrivedAt: now - LOBBY_PARK_MS - 1 }), 'stop', 'skating alone after 2 minutes');
  assert.equal(run({ inPark: true, arrivedAt: 0, session: {}, info: { place: {} } }), 'start', 'in an open session');
  assert.equal(run({ inPark: true, arrivedAt: 0, session: {}, info: { invite: 'ABC234' } }), 'stop', 'a private session is never listed');
  assert.equal(run({ inPark: true, arrivedAt: 0, session: {}, info: { party: true } }), 'stop', 'nor a party');
});
