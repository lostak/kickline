// linequeue.js: a banked line is owed to the park board until the server has it, across sign-ins, reloads and lost connections.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LineQueue, refused, waitingText } from '../src/linequeue.js';
import { CloudBackend } from '../src/net/online.js';
import { fakeSupabase, withStorage } from './fakesupa.js';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };
const err = (message, code) => Object.assign(new Error(message), { code });

test('a guest\'s lines survive the reload a sign-in makes, then post once each, biggest first', async () => {
  const st = mem(), sent = [];
  let q = new LineQueue(st);
  q.add('osm:1', 4000.4, 5); q.add('osm:1', 2500, 3); q.add('osm:2', 9000, 12);
  assert.equal(await q.flush(null, () => sent.push('guest')), null, 'signed out: nothing is sent');
  assert.equal(q.waiting(null), 2);
  q = new LineQueue(st);                                   // the page came back signed in
  const post = async (...a) => { sent.push(a); };
  assert.equal(await q.flush('u1', post), 'posted');
  q = new LineQueue(st);                                   // and reloaded once more between the two
  await q.flush('u1', post);
  assert.equal(await q.flush('u1', post), null);
  assert.deepEqual(sent, [['osm:2', 9000, 12], ['osm:1', 4000, 5]]);
  assert.equal(new LineQueue(st).list.length, 0);
});

test('one account\'s waiting line never goes up under another', async () => {
  const q = new LineQueue(mem());
  q.add('osm:1', 5000, 4, 'u1'); q.add('osm:1', 3000, 2, 'u2');
  assert.deepEqual(q.due('u2').map((l) => l.value), [3000]);
  await q.flush('u2', async () => {});
  assert.deepEqual(q.list.map((l) => [l.user, l.value]), [['u1', 5000]]);
});

test('offline or "slow down" keeps the line; a refusal for good drops only that one', async () => {
  const st = mem(), q = new LineQueue(st);
  q.add('a', 9000, 1, 'u'); q.add('b', 2000, 1, 'u');
  assert.equal(await q.flush('u', async () => { throw err('TypeError: Failed to fetch'); }), 'waiting');
  assert.equal(new LineQueue(st).list.length, 2);
  const order = [];
  await q.flush('u', async (p) => { order.push(p); throw err('slow down', 'P0001'); });
  assert.deepEqual(order, ['b'], 'the one that failed lets the other by');
  await q.flush('u', async (p) => { order.push(p); });
  assert.deepEqual(order, ['b', 'b'], '"slow down" doesn\'t cost it its turn');
  assert.equal(await q.flush('u', async () => { throw err('implausible score', 'P0001'); }), 'refused');
  assert.equal(new LineQueue(st).list.length, 0);
  assert.deepEqual([err('slow down', 'P0001'), err('sign in first', 'P0001'), err('x', '23503'), err('x', '22003'), null].map(refused), [false, false, true, true, false]);
});

test('a better line banked while one is posting still goes up; two flushes at once send one', async () => {
  const q = new LineQueue(mem()), sent = [];
  q.add('a', 3000, 2, 'u');
  let go; const gate = new Promise((r) => { go = r; });
  const post = async (p, v) => { sent.push(v); await gate; };
  const f = q.flush('u', post), g = q.flush('u', post);
  q.add('a', 7000, 6, 'u'); go(); await Promise.all([f, g]);
  assert.deepEqual(sent, [3000]);
  await q.flush('u', post);
  assert.deepEqual(sent, [3000, 7000]);
});

test('bests from before are adopted once, and only when signed out', () => {
  const bests = { 'osm:1': 4000, 'osm:2': 999, 'osm:3': 400001, 'osm:4': 'x' }, st = mem();
  const q = new LineQueue(st); q.adopt(bests, null);
  assert.deepEqual(q.list.map((l) => [l.park, l.value, l.user]), [['osm:1', 4000, null]]);
  const again = new LineQueue(st); again.list = []; again.adopt(bests, null);
  assert.equal(again.list.length, 0);
  const s2 = mem(), signed = new LineQueue(s2); signed.adopt(bests, 'u1');
  assert.equal(signed.list.length, 0, 'an account\'s bests were posted as they were skated');
  const after = new LineQueue(s2); after.adopt(bests, null);
  assert.equal(after.list.length, 0, 'and signing out later doesn\'t hand them to the next account');
});

test('damaged or missing storage starts empty', () => {
  assert.equal(new LineQueue(null).add('a', 5000), true);
  for (const raw of ['{', '{}', 'null', '[null,{"park":"a","value":"9"},{"park":"a","value":5}]']) assert.equal(new LineQueue({ getItem: () => raw, setItem() {} }).list.length, 0, raw);
  const full = new LineQueue({ getItem: () => null, setItem() { throw new Error('quota'); } });
  assert.equal(full.add('a', 5000), true); assert.equal(full.list.length, 1);
});

test('through the real backend: the submitted row is the guest\'s line', () => withStorage(async () => {
  const q = new LineQueue(globalThis.localStorage), b = new CloudBackend();
  try {
    b.client = fakeSupabase(() => ({ data: null, error: null }));
    b.keepLine('osm:7', 6100); q.add('osm:7', 6100, 9);
    b.user = { id: 'me' };
    assert.equal(await q.flush('me', (p, v, n) => b.postLine(p, v, n)), 'posted');
    assert.deepEqual(b.client.log, [{ rpc: 'submit_score', args: { p_park: 'osm:7', p_score: 6100, p_combo: 6100, p_tricks: 9 } }]);
    assert.deepEqual(b.localLines(), { 'osm:7': 6100 });
  } finally { if (b.bc) b.bc.close(); }
}));

test('the board says how many are waiting', () => {
  assert.equal(waitingText(0, true), '');
  assert.equal(waitingText(1, false), 'Your best line at 1 park goes up when you do.');
  assert.equal(waitingText(3, false), 'Your best lines at 3 parks go up when you do.');
  assert.equal(waitingText(1, true), '1 line still to post: one goes up a minute.');
});
