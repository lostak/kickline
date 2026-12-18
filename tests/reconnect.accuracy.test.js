// Staying connected: the relay channel reporting reconnects, healing a channel that stays down,
// and what sessions and parties do when it comes back. Fake Realtime client, fake clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SupabaseTransport, HEAL_MS } from '../src/net/transport.js';
import { Session } from '../src/net/session.js';
import { Party } from '../src/net/party.js';
import { realtimeOpts } from '../src/net/online.js';
import { meshAllowed } from '../src/crew.js';

// a Realtime client whose channels we can knock over: ch.status('CHANNEL_ERROR') etc.
function fakeClient() {
  const client = { channels: [], removed: [] };
  client.channel = (name, opts) => {
    const h = {};
    const ch = { name, opts, sent: [], tracked: 0, untracked: 0,
      on(kind, f, fn) { h[kind + ':' + f.event] = fn; return ch; },
      subscribe(cb) { ch.cb = cb; setTimeout(() => cb('SUBSCRIBED'), 0); return ch; },
      track() { ch.tracked++; }, untrack() { ch.untracked++; }, presenceState: () => ({}),
      send(m) { ch.sent.push(m); }, status(s) { ch.cb(s); }, hear(p) { h['broadcast:m']({ payload: p }); } };
    client.channels.push(ch);
    return ch;
  };
  client.removeChannel = (c) => client.removed.push(c);
  return client;
}
const tick = () => new Promise((r) => setTimeout(r, 2));

test('the relay reports reconnecting and live again, tracks presence again on every rejoin', async () => {
  const c = fakeClient();
  let now = 0;
  const t = new SupabaseTransport(c, { now: () => now, auto: false });
  const seen = [];
  t.onStatus((s) => seen.push(s));
  await t.join('room', { id: 'me' });
  const ch = c.channels[0];
  assert.equal(t.status, 'live');
  assert.equal(ch.tracked, 1);
  ch.status('CHANNEL_ERROR');                    // the socket dropped; supabase-js retries by itself
  assert.equal(t.status, 'reconnecting');
  t.send({ type: 'combo' });
  assert.equal(ch.sent.length, 0, 'nothing is queued into a dead channel (it would arrive stale)');
  ch.status('SUBSCRIBED');                       // the library's own rejoin worked
  assert.equal(t.status, 'live');
  assert.equal(ch.tracked, 2, 'presence tracked again, so the others see us again');
  assert.deepEqual(seen, ['live', 'reconnecting', 'live']);
  t.send({ type: 'combo' });
  assert.equal(ch.sent.length, 1);
  t.leave();
});

test('a channel still down after HEAL_MS is thrown away and joined fresh; the old one is ignored', async () => {
  const c = fakeClient();
  let now = 0;
  const t = new SupabaseTransport(c, { now: () => now, auto: false });
  const got = [];
  t.onMessage((m) => got.push(m.type));
  await t.join('room', { id: 'me' });
  const old = c.channels[0];
  now = 1000; old.status('TIMED_OUT');
  now = 1000 + HEAL_MS - 1; t.check();
  assert.equal(c.channels.length, 1, 'not before HEAL_MS');
  now = 1000 + HEAL_MS; t.check();
  assert.equal(c.channels.length, 2, 'a new channel');
  assert.deepEqual(c.removed, [old]);
  assert.equal(t.heals, 1);
  assert.equal(t.status, 'reconnecting');
  await tick();
  assert.equal(t.status, 'live');
  assert.equal(c.channels[1].name, 'session:room');
  assert.equal(c.channels[1].tracked, 1);
  // the old channel waking up late changes nothing
  old.status('CLOSED'); old.hear({ type: 'ghost', from: 'x' });
  assert.equal(t.status, 'live');
  assert.deepEqual(got, []);
  c.channels[1].hear({ type: 'combo', from: 'x' });
  assert.deepEqual(got, ['combo']);
  // a fresh channel that fails too is retried HEAL_MS later, not in a tight loop
  c.channels[1].status('CHANNEL_ERROR');
  now += 100; t.check();
  assert.equal(c.channels.length, 2);
  now += HEAL_MS; t.check();
  assert.equal(c.channels.length, 3);
  t.leave();
  assert.equal(c.channels[2].untracked, 1);
});

test('joining a channel that refuses still rejects, and leaving stops healing', async () => {
  const c = fakeClient();
  c.channel = ((orig) => (n, o) => { const ch = orig(n, o); ch.subscribe = (cb) => { setTimeout(() => cb('CHANNEL_ERROR'), 0); return ch; }; return ch; })(c.channel);
  const t = new SupabaseTransport(c, { auto: false });
  await assert.rejects(t.join('r', { id: 'me' }), /CHANNEL_ERROR/);
  assert.equal(t.status, 'offline');
  t.leave(); t.heal();
  assert.equal(c.channels.length, 1, 'no heal after leaving');
});

test('a session back from a reconnect sends where it is straight away', async () => {
  let clock = 5000;
  const handlers = [], sh = [], sent = [];
  const t = { join: async () => {}, send: (m) => sent.push(m), onMessage: (f) => handlers.push(f), onPeers: () => {}, onStatus: (f) => sh.push(f), leave() {} };
  const s = new Session(t, { id: 'a', name: 'A' }, { parkKey: 'p', clock: () => clock });
  const changes = [];
  s.onChange = (w) => changes.push(w);
  await s.join();
  s.syncPeers([{ id: 'b', name: 'B' }]);
  const still = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, grounded: true, crouch: 0, pushPhase: 0 };
  assert.equal(s.tick(still), true); clock += 100;
  assert.equal(s.tick(still), false, 'standing still: next keep-alive is a second away');
  for (const f of sh) f('reconnecting');
  assert.equal(s.status, 'reconnecting');
  clock += 2000;
  for (const f of sh) f('live');
  clock += 40;
  assert.equal(s.tick(still), true, 'back: the next frame says where we are');
  assert.ok(changes.includes('status'));
});

test('a party back from a reconnect says hi again, and the leader repeats the state first', async () => {
  const sent = [], sh = [];
  const t = { join: async () => {}, send: (m) => sent.push(m.type), onMessage: () => {}, onPeers: () => {}, onStatus: (f) => sh.push(f), leave() {} };
  const p = new Party(t, { id: 'a', name: 'A' }, { create: true, timers: false, now: () => 1000 });
  await p.join();
  assert.equal(p.isLeader, true);
  sent.length = 0;
  for (const f of sh) f('reconnecting');
  assert.deepEqual(sent, [], 'nothing while down');
  for (const f of sh) f('live');
  assert.deepEqual(sent, ['state', 'hi']);
  sent.length = 0;
  for (const f of sh) f('live');
  assert.deepEqual(sent, [], 'only on the way back up');
});

test('background tabs keep their heartbeat (Realtime worker on when the browser has workers); mesh switch', () => {
  assert.deepEqual(realtimeOpts({ Worker: function W() {} }), { worker: true });
  assert.deepEqual(realtimeOpts({}), {});
  const store = new Map();
  const g = { RTCPeerConnection: function P() {}, localStorage: { getItem: (k) => store.get(k) ?? null } };
  assert.equal(meshAllowed(g), true);
  store.set('kickline.mesh', 'off');
  assert.equal(meshAllowed(g), false, 'kickline.mesh=off keeps everything on the relay');
  assert.equal(meshAllowed({}), false, 'no WebRTC: relay only');
});

test('listening on the relay without being listed, then showing up, then stepping out (the lobby)', async () => {
  const c = fakeClient();
  const t = new SupabaseTransport(c, { auto: false });
  await t.join('lobby-v1', { id: 'me', name: 'Me' }, { listen: true });
  const ch = c.channels[0];
  assert.equal(ch.tracked, 0, 'a listener is not in the presence list');
  t.update({ id: 'me', name: 'Me', spot: { room: 'pub-x' } });
  assert.equal(ch.tracked, 1);
  ch.status('CHANNEL_ERROR'); ch.status('SUBSCRIBED');
  assert.equal(ch.tracked, 2, 'listed again after a rejoin');
  t.update(null);
  assert.equal(ch.untracked, 1);
  ch.status('CHANNEL_ERROR'); ch.status('SUBSCRIBED');
  assert.equal(ch.tracked, 2, 'and not re-listed after stepping out');
  t.leave();
  assert.equal(ch.untracked, 1, 'leaving as a listener untracks nothing');
});
