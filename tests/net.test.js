import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeState, decodeState, Interp, DELAY, COAST_MS } from '../src/net/state.js';
import { Session, roomFor, makeInvite } from '../src/net/session.js';
import { parseJoin } from '../src/crew.js';
import { NAME_RE, guestName } from '../src/net/online.js';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput } from '../src/physics.js';

// An in-memory hub that behaves like a transport room.
function hub() {
  const members = new Map();
  return {
    make() {
      const t = { handlers: [], peerHandlers: [] };
      t.join = async (room, me) => { t.me = me; members.set(me.id, t); for (const m of members.values()) m.emitPeers(); };
      t.emitPeers = () => { const list = [...members.values()].filter((m) => m !== t).map((m) => m.me); for (const h of t.peerHandlers) h(list); };
      t.send = (msg) => { for (const m of members.values()) if (m !== t) for (const h of m.handlers) h(msg, t.me.id); };
      t.onMessage = (fn) => t.handlers.push(fn);
      t.onPeers = (fn) => t.peerHandlers.push(fn);
      t.leave = () => { members.delete(t.me.id); for (const m of members.values()) m.emitPeers(); };
      return t;
    },
  };
}

test('skater state survives encode → JSON → decode', () => {
  const w = createWorld();
  const s = createSkater(w, { x: 3, z: 60, yaw: 0.5, speed: 6 });
  step(w, s, { ...emptyInput(), push: true }, 1 / 120);
  s.grind = { name: 'Smith Grind', kind: 'straight', bal: 0.31 };
  const d = decodeState(JSON.parse(JSON.stringify(encodeState(s, 1234))));
  assert.equal(d.t, 1234);
  assert.ok(Math.abs(d.pos.x - s.pos.x) < 0.01 && Math.abs(d.yaw - s.yaw) < 0.001);
  assert.equal(d.grind.name, 'Smith Grind');
  assert.ok(JSON.stringify(encodeState(s, 1)).length < 140, 'small on the wire');
});

test('interpolation blends between snapshots and coasts briefly when they stop', () => {
  const ip = new Interp();
  const snap = (t, x) => ({ t, pos: { x, y: 0, z: 0 }, vel: { x: 10, y: 0, z: 0 }, yaw: 0 });
  ip.push(snap(0, 0)); ip.push(snap(100, 1)); ip.push(snap(50, 9));   // late packet ignored
  assert.equal(ip.sample(50 + DELAY).pos.x, 0.5);
  assert.ok(Math.abs(ip.sample(200 + DELAY).pos.x - 2) < 1e-9, 'coasts 100 ms at 10 m/s');
  assert.ok(ip.sample(5000 + DELAY).pos.x <= 1 + 10 * COAST_MS / 1000 + 1e-9, 'coasting stops after COAST_MS');
});

test('two skaters in a session see each other and their combos', async () => {
  const h = hub();
  let clock = 0;
  const a = new Session(h.make(), { id: 'a', name: 'Ann', color: '#fff' }, { parkKey: 'way/1', clock: () => clock });
  const b = new Session(h.make(), { id: 'b', name: 'Ben', color: '#000' }, { parkKey: 'way/1', clock: () => clock });
  await a.join(); await b.join();
  assert.equal(a.count, 2); assert.equal(b.count, 2);
  const w = createWorld(), s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  for (let i = 0; i < 30; i++) { clock += 1000 / 60; step(w, s, emptyInput(), 1 / 60); a.tick(s); }
  const g = b.ghosts(clock);
  assert.equal(g.length, 1); assert.equal(g[0].name, 'Ann');
  assert.ok(Math.abs(g[0].s.pos.z - s.pos.z) < 1.5, 'ghost within ~100 ms of the real skater');
  a.combo('Kickflip + 50-50 Grind', 2400);
  assert.equal(b.feed[0].name, 'Ann'); assert.equal(b.feed[0].pts, 2400);
  a.leave();
  assert.equal(b.count, 1);
});

test('points from another rider are always a whole number in range', async () => {
  const h = hub(), b = new Session(h.make(), { id: 'b', name: 'Ben' }, { parkKey: 'way/1' });
  await b.join(); b.syncPeers([{ id: 'a', name: 'Ann' }]);
  for (const [sent, kept] of [[2400, 2400], ['2400', 2400], [2400.4, 2400], ['many', 0], [-5, 0], [1e9, 0], [Infinity, 0], [NaN, 0], [null, 0], [undefined, 0], [{}, 0], [['x'], 0]]) {
    b.receive({ type: 'combo', text: 'Kickflip', pts: sent }, 'a');
    assert.strictEqual(b.feed[0].pts, kept, `feed: ${String(sent)}`);
  }
  assert.deepEqual(b.standings().map((r) => [r.id, r.best, r.total]), [['a', 2400, 7200]]);
});

test('rooms, invites and invite links', () => {
  assert.equal(roomFor({ parkKey: 'way/12' }), 'pub-way_12');
  assert.equal(roomFor({ parkKey: 'way/12', invite: 'ABC234' }), 'p-ABC234');
  const code = makeInvite();
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.deepEqual(parseJoin('join/abc234/39.75930,-105.00280/way%2F723835951'), { invite: 'ABC234', lat: 39.7593, lon: -105.0028, key: 'way/723835951' });
  assert.equal(parseJoin('join/nope'), null);
  assert.ok(NAME_RE.test(guestName()));
  assert.ok(!NAME_RE.test('no spaces allowed'));
});

test('session scoreboard, reactions and a two-minute jam stay in sync between riders', async () => {
  const h = hub();
  let clock = 1_000_000;
  const now = () => clock;
  const a = new Session(h.make(), { id: 'a', name: 'Ana' }, { parkKey: 'p', now });
  const b = new Session(h.make(), { id: 'b', name: 'Bo' }, { parkKey: 'p', now });
  await a.join(); await b.join();
  a.combo('Kickflip', 500); b.combo('Tre Flip', 900); a.combo('Smith', 700);
  assert.deepEqual(b.standings().map((r) => [r.name, r.total]), [['Ana', 1200], ['Bo', 900]]);
  assert.equal(a.standings().find((r) => r.you).best, 700);

  a.react('🔥'); a.react('<script>');
  assert.equal(b.feed.filter((f) => f.react).length, 1, 'only known reactions go through');

  a.startJam(120000);
  assert.equal(b.jamState().phase, 'countdown');
  assert.equal(b.jamState().by, 'Ana');
  b.combo('before the start', 5000);           // doesn't count
  clock += 6000;
  assert.equal(a.jamState().phase, 'live');
  a.combo('Kickflip', 400); b.combo('Hardflip', 300); b.combo('Grind', 300);
  b.startJam(30000);                            // a second jam can't start mid-jam
  assert.equal(a.jam.end - a.jam.start, 120000);
  clock += 120000 + 2000;
  let ended = 0; a.onChange = (w) => { if (w === 'jamEnd') ended++; };
  const st = a.jamState(); a.jamState();
  assert.equal(st.phase, 'over'); assert.equal(ended, 1);
  assert.deepEqual(st.results.map((r) => [r.name, r.pts]), [['Bo', 600], ['Ana', 400]]);
  assert.deepEqual(b.jamResults().map((r) => [r.name, r.pts]), [['Bo', 600], ['Ana', 400]]);
});

test('a repeated peer list (heartbeat) does not re-render the crew panel', async () => {
  const h = hub();
  let peerChanges = 0;
  const a = new Session(h.make(), { id: 'a', name: 'Ana' }, { parkKey: 'p', onChange: (w) => { if (w === 'peers') peerChanges++; } });
  const b = new Session(h.make(), { id: 'b', name: 'Bo' }, { parkKey: 'p' });
  await a.join(); await b.join();
  const n = peerChanges;
  a.syncPeers([{ id: 'b', name: 'Bo' }]); a.syncPeers([{ id: 'b', name: 'Bo' }]);
  assert.equal(peerChanges, n);
  a.syncPeers([{ id: 'b', name: 'Bo2' }]);
  assert.equal(peerChanges, n + 1);
  a.syncPeers([{ id: 'b', name: 'Bo2', look: 'deck-sky,hat-crown' }]);
  assert.equal(peerChanges, n + 2);
  assert.equal(a.peers.get('b').look, 'deck-sky,hat-crown');
});
