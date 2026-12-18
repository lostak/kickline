// net/transport.js: what carries a skate session between players. LocalTransport is run for real over Node's
// BroadcastChannel (two "tabs" in one process); SupabaseTransport against a fake Realtime channel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LocalTransport, SupabaseTransport } from '../src/net/transport.js';

const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
// BroadcastChannel delivery is asynchronous: wait (up to 2 s) for a condition instead of a fixed sleep
async function until(fn) { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > 2000) return false; await tick(5); } return true; }
const room = () => 'test-' + Math.random().toString(36).slice(2);

function rig(n, r = room()) {
  const ts = Array.from({ length: n }, () => new LocalTransport());
  const got = ts.map(() => []), peers = ts.map(() => []);
  ts.forEach((t, i) => { t.onMessage((m, from) => got[i].push([m.type, from, m.v])); t.onPeers((l) => { peers[i] = l.map((p) => p.id).sort(); }); });
  return { ts, got, peers, r, async join() { for (let i = 0; i < n; i++) await ts[i].join(r, { id: 'p' + i, name: 'P' + i }); await until(() => peers.every((l) => l.length === n - 1)); }, leave() { for (const t of ts) if (t.ch) t.leave(); } };
}

test('LocalTransport: two tabs find each other (hello + direct reply) and exchange messages', async () => {
  const x = rig(2);
  try {
    await x.join();
    assert.deepEqual(x.peers[0], ['p1']);
    assert.deepEqual(x.peers[1], ['p0'], 'the earlier tab answered the newcomer directly');
    assert.equal(x.ts[0].peers.get('p1').name, 'P1');
    x.ts[0].send({ type: 'pos', v: 7 });
    x.ts[1].send({ type: 'combo', v: 1200 });
    await until(() => x.got[0].length && x.got[1].length);
    assert.deepEqual(x.got[1], [['pos', 'p0', 7]]);
    assert.deepEqual(x.got[0], [['combo', 'p1', 1200]]);
  } finally { x.leave(); }
});

test('LocalTransport: messages addressed to one player reach only that player; own echoes are ignored', async () => {
  const x = rig(3);
  try {
    await x.join();
    assert.deepEqual(x.peers[0], ['p1', 'p2']);
    x.ts[0].send({ type: 'dm', v: 1, to: 'p2' });
    x.ts[0].send({ type: 'all', v: 2 });              // sent after the dm: once p1 has it, p1 would have had the dm
    await until(() => x.got[1].length && x.got[2].length === 2);
    assert.deepEqual(x.got[2], [['dm', 'p0', 1], ['all', 'p0', 2]]);
    assert.deepEqual(x.got[1], [['all', 'p0', 2]]);
    assert.deepEqual(x.got[0], []);
    // a message that claims to be from us is dropped
    x.ts[0].receive({ type: 'pos', from: 'p0', v: 9 });
    assert.deepEqual(x.got[0], []);
  } finally { x.leave(); }
});

test('LocalTransport: leaving says bye; silent peers are reaped after 5 s', async () => {
  const x = rig(3);
  try {
    await x.join();
    x.ts[2].leave();
    await until(() => x.peers[0].length === 1 && x.peers[1].length === 1);
    assert.deepEqual(x.peers[0], ['p1']);
    assert.deepEqual(x.peers[1], ['p0']);
    assert.equal(x.ts[2].peers.size, 0);
    // p1 goes quiet (crashed tab): p0 drops it on the next reap, not before 5 s
    x.ts[0].peers.get('p1').seen = Date.now() - 4900;
    x.ts[0].reap();
    assert.deepEqual(x.peers[0], ['p1']);
    x.ts[0].peers.get('p1').seen = Date.now() - 5001;
    x.ts[0].reap();
    assert.deepEqual(x.peers[0], []);
    // any message from a known peer counts as a sign of life
    x.ts[1].peers.get('p0').seen = 0;
    x.ts[0].send({ type: 'pos', v: 1 });
    await until(() => x.ts[1].peers.get('p0').seen > 0);
    assert.ok(Date.now() - x.ts[1].peers.get('p0').seen < 1000);
  } finally { x.leave(); }
});

test('LocalTransport: a quiet heartbeat from a new peer adds it without a reply storm', async () => {
  const t = new LocalTransport();
  const sent = [];
  t.me = { id: 'me' };
  t.ch = { postMessage: (m) => sent.push(m), close() {} };
  t.receive({ type: 'hello', from: 'z', me: { id: 'z' }, quiet: true });
  assert.ok(t.peers.has('z'));
  assert.deepEqual(sent, [], 'heartbeats are not answered');
  t.receive({ type: 'hello', from: 'y', me: { id: 'y' } });
  assert.deepEqual(sent, [{ type: 'hello', me: { id: 'me' }, to: 'y', from: 'me' }], 'a first hello gets one direct answer');
  t.receive({ type: 'hello', from: 'y', me: { id: 'y' } });
  assert.equal(sent.length, 1, 'a known peer saying hello again is not answered');
  t.leave();
  assert.equal(sent.at(-1).type, 'bye');
});

// ---------- SupabaseTransport ----------

function fakeRealtime(status = 'SUBSCRIBED') {
  const handlers = {};
  const ch = { sent: [], tracked: [], untracked: 0, state: {}, name: null, opts: null,
    on(kind, filter, fn) { handlers[kind + ':' + filter.event] = fn; return ch; },
    subscribe(cb) { setTimeout(() => cb(status), 0); return ch; },
    track(me) { ch.tracked.push(me); }, untrack() { ch.untracked++; },
    presenceState() { return ch.state; }, send(m) { ch.sent.push(m); } };
  const client = { removed: [], channel(name, opts) { ch.name = name; ch.opts = opts; return ch; }, removeChannel(c) { client.removed.push(c); } };
  return { client, ch, handlers };
}

test('SupabaseTransport: joins the session channel with presence keyed by player and tracks itself once subscribed', async () => {
  const { client, ch } = fakeRealtime();
  const t = new SupabaseTransport(client);
  await t.join('pub-osm_1', { id: 'me', name: 'Me' });
  assert.equal(ch.name, 'session:pub-osm_1');
  assert.deepEqual(ch.opts, { config: { presence: { key: 'me' }, broadcast: { self: false } } });
  assert.deepEqual(ch.tracked, [{ id: 'me', name: 'Me' }]);
  t.leave();
  assert.equal(ch.untracked, 1);
  assert.deepEqual(client.removed, [ch]);
  assert.equal(t.ch, null);
  t.leave();                                                     // twice is harmless
  assert.equal(client.removed.length, 1);
});

test('SupabaseTransport: a refused channel rejects the join', async () => {
  for (const s of ['CHANNEL_ERROR', 'TIMED_OUT']) {
    const { client } = fakeRealtime(s);
    await assert.rejects(new SupabaseTransport(client).join('r', { id: 'me' }), new RegExp(s));
  }
});

test('SupabaseTransport: broadcasts carry "from", addressed ones are filtered, presence lists everyone but me', async () => {
  const { client, ch, handlers } = fakeRealtime();
  const t = new SupabaseTransport(client);
  const got = [], lists = [];
  t.onMessage((m, from) => got.push([m.type, from]));
  t.onPeers((l) => lists.push(l.map((p) => p.id)));
  await t.join('r', { id: 'me' });
  t.send({ type: 'pos', v: 1 });
  assert.deepEqual(ch.sent, [{ type: 'broadcast', event: 'm', payload: { type: 'pos', v: 1, from: 'me' } }]);
  handlers['broadcast:m']({ payload: { type: 'pos', from: 'a' } });
  handlers['broadcast:m']({ payload: { type: 'dm', from: 'a', to: 'me' } });
  handlers['broadcast:m']({ payload: { type: 'dm', from: 'a', to: 'someone-else' } });
  assert.deepEqual(got, [['pos', 'a'], ['dm', 'a']]);
  ch.state = { me: [{ id: 'me' }], a: [{ id: 'a' }], b: [{ id: 'b' }, { id: 'b' }], ghost: [] };
  handlers['presence:sync']();
  assert.deepEqual(lists, [['a', 'b']]);
  t.leave();
  t.send({ type: 'pos' });
  assert.equal(ch.sent.length, 1, 'nothing sent after leaving');
});
