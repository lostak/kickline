// Reactions and chat float over the rider who sent them (session.js bubble, render.js speechBubble),
// and phones get the same reactions + quick phrases from the HUD button (crew.js quickReact/quickSay).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const texts = [];
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'fillText' ? (s) => texts.push(s) : k === 'measureText' ? (s) => ({ width: s.length * 15 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = globalThis.document || { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
const { Session, REACTIONS, QUICK, BUBBLE_MS, BUBBLE_CHARS } = await import('../src/net/session.js');
const { Scene3D, speechBubble } = await import('../src/render.js');
const { Crew } = await import('../src/crew.js');

function pair() {
  let clock = 1000;
  const hs = { a: [], b: [] };
  const mk = (id) => ({ join: async () => {}, onMessage: (f) => hs[id].push(f), onPeers: () => {}, leave() {}, send: (m) => { for (const f of hs[id === 'a' ? 'b' : 'a']) f(m, id); } });
  const a = new Session(mk('a'), { id: 'a', name: 'Ana' }, { parkKey: 'p', clock: () => clock });
  const b = new Session(mk('b'), { id: 'b', name: 'Bo' }, { parkKey: 'p', clock: () => clock });
  a.joined = b.joined = true;
  a.syncPeers([{ id: 'b', name: 'Bo' }]); b.syncPeers([{ id: 'a', name: 'Ana' }]);
  const st = { t: 0, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, grounded: true };
  b.peers.get('a').interp.push(st, clock);
  return { a, b, at: (ms) => { clock = ms; }, now: () => clock };
}

test('a reaction floats over the sender for BUBBLE_MS, then goes; the newest replaces the last', () => {
  const x = pair();
  x.a.react('🔥');
  let g = x.b.ghosts(x.now())[0];
  assert.deepEqual({ text: g.bubble.text, react: g.bubble.react, age: g.bubble.age }, { text: '🔥', react: true, age: 0 });
  x.at(1000 + BUBBLE_MS - 1);
  assert.ok(x.b.ghosts(x.now())[0].bubble, 'still up just before BUBBLE_MS');
  x.at(1000 + BUBBLE_MS);
  assert.equal(x.b.ghosts(x.now())[0].bubble, null, 'gone at BUBBLE_MS');
  x.a.chat('   that   was   sick  ');
  x.a.react('🙌');
  g = x.b.ghosts(x.now())[0];
  assert.equal(g.bubble.text, '🙌', 'the newest wins');
  assert.equal(g.bubble.n, 3, 'each one is new (the renderer rebuilds on n)');
  // chat: whitespace squeezed, long lines cut with an ellipsis
  x.a.chat('a'.repeat(100));
  g = x.b.ghosts(x.now())[0];
  assert.equal(g.bubble.text.length, BUBBLE_CHARS);
  assert.ok(g.bubble.text.endsWith('…'));
  x.a.chat('   that   was   sick  ');
  assert.equal(x.b.ghosts(x.now())[0].bubble.text, 'that was sick');
  assert.equal(x.b.ghosts(x.now())[0].bubble.react, false);
});

test('the bubble pops in, fades over the last 0.6 s, and is freed when it ends', () => {
  const fake = { scene: { add() {}, remove() {} }, world: { height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) } };
  const pose = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, grounded: true, crouch: 0, pushPhase: 0 };
  const up = (bubble) => Scene3D.prototype.updateGhosts.call(fake, [{ id: 'a', name: 'Ana', color: '#fff', look: '', s: pose, lagging: false, bubble }], 1 / 60, fake.world);
  up({ text: 'Nice!', react: false, age: 0, n: 1 });
  const gh = fake.ghosts.get('a');
  const b1 = gh.bubble;
  assert.equal(b1.parent, gh.sk.root);
  assert.equal(b1.material.opacity, 0, 'pops in from nothing');
  up({ text: 'Nice!', react: false, age: 500, n: 1 });
  assert.equal(gh.bubble, b1, 'same bubble: not rebuilt every frame');
  assert.equal(b1.material.opacity, 1);
  assert.ok(Math.abs(b1.scale.y - b1.userData.h) < 1e-9, 'full size');
  up({ text: 'Nice!', react: false, age: BUBBLE_MS - 300, n: 1 });
  assert.ok(Math.abs(b1.material.opacity - 0.5) < 1e-9, `half faded 0.3 s before the end: ${b1.material.opacity}`);
  let freed = 0; b1.material.dispose = () => { freed++; };
  up({ text: '🔥', react: true, age: 0, n: 2 });
  assert.notEqual(gh.bubble, b1); assert.equal(freed, 1);
  assert.equal(gh.bubble.userData.react, true);
  const b2 = gh.bubble; b2.material.dispose = () => { freed++; };
  up(null);
  assert.equal(gh.bubble, null); assert.equal(freed, 2);
});

test('bubbles size to their text; an emoji is bigger and has no card', () => {
  texts.length = 0;
  const short = speechBubble('gg'), long = speechBubble('Watch this one'), emoji = speechBubble('🔥', true);
  assert.ok(long.userData.w > short.userData.w);
  assert.ok(Math.abs(long.userData.w / long.userData.h - (14 * 15 + 44) / (72 + 18)) < 1e-9, 'width follows the measured text');
  assert.ok(emoji.userData.h > long.userData.h);
  assert.deepEqual(texts, ['gg', 'Watch this one', '🔥']);
});

test('quick reactions: keys 1-6 map to the six, a held key can\'t spam, phrases only from the list', () => {
  const sent = [], toasts = [];
  const me = { session: { react: (e) => sent.push(e), chat: (t) => sent.push(t) }, toast: (t) => toasts.push(t) };
  assert.equal(Crew.prototype.quickReact.call(me, 0), true);
  assert.equal(Crew.prototype.quickReact.call(me, 1), false, 'within 0.4 s');
  me.lastReact -= 400;
  assert.equal(Crew.prototype.quickReact.call(me, 5), true);
  assert.equal(Crew.prototype.quickReact.call(me, 6), false, 'no 7th');
  assert.deepEqual(sent, [REACTIONS[0], REACTIONS[5]]);
  assert.equal(Crew.prototype.quickSay.call(me, QUICK[2]), true);
  assert.equal(Crew.prototype.quickSay.call(me, 'anything else'), false);
  assert.deepEqual(sent.at(-1), 'Follow me');
  assert.equal(Crew.prototype.quickReact.call({ session: null }, 0), false, 'not in a session: nothing');
});
