// A rider who leaves is gone at once (net/session.js gone + GONE_MS): a state of theirs that was still
// on its way must not bring back a frozen, nameless ghost; coming back with a hello works at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session, GONE_MS } from '../src/net/session.js';
import { encodeState } from '../src/net/state.js';

function bo() {
  let clock = 5000;
  const t = { join: async () => {}, onMessage: () => {}, onPeers: () => {}, leave() {}, send() {} };
  const s = new Session(t, { id: 'b', name: 'Bo' }, { parkKey: 'p', clock: () => clock });
  s.joined = true;
  const st = (x) => ({ type: 's', d: encodeState({ t: 0, pos: { x, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, grounded: true }, clock) });
  return { s, st, tick: (ms) => { clock += ms; } };
}

test('a late state from a rider who just left is dropped: no ghost comes back', () => {
  const { s, st, tick } = bo();
  s.syncPeers([{ id: 'a', name: 'Ana' }]);
  s.receive(st(1), 'a'); tick(50);
  assert.equal(s.ghosts().length, 1);
  s.syncPeers([]);                                  // Ana left
  assert.equal(s.ghosts().length, 0);
  tick(120); s.receive(st(2), 'a');                 // her last state arrives late
  assert.equal(s.peers.size, 0, 'not brought back');
  assert.equal(s.ghosts().length, 0);
  tick(GONE_MS - 200); s.receive(st(3), 'a');
  assert.equal(s.peers.size, 0, 'still inside the window');
});

test('coming back: a hello brings them straight back; after the window a state alone does too', () => {
  let { s, st, tick } = bo();
  s.syncPeers([{ id: 'a', name: 'Ana' }]); s.syncPeers([]);
  tick(500); s.syncPeers([{ id: 'a', name: 'Ana' }]);   // rejoined (presence)
  s.receive(st(4), 'a'); tick(50);
  assert.equal(s.ghosts().length, 1);
  assert.equal(s.ghosts()[0].name, 'Ana');
  ({ s, st, tick } = bo());
  s.syncPeers([{ id: 'a', name: 'Ana' }]); s.syncPeers([]);
  tick(GONE_MS + 1); s.receive(st(5), 'a');
  assert.equal(s.peers.size, 1, 'an old departure does not block a new rider forever');
  // and someone we never knew is welcome at once (their state can beat their hello)
  s.receive(st(6), 'c');
  assert.ok(s.peers.has('c'));
});
