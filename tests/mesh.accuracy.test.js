// The park-room mesh (src/net/mesh.js): riders link peer to peer, the relay is the fallback.
// Checks the numbers that matter: how many relay messages the free plan would bill, that every
// message arrives exactly once whichever way it went, how fast a dropped link falls back and comes
// back, the retry schedule, and that the round-trip / loss figures on the labels are right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MeshTransport, linkTone, linkLabel, roomTone, CONNECT_MS, RETRY_MS, REDIAL_MS, QUIET_MS, MESH_MAX, SLOW_TRIES, DIAL_GAP, DIAL_SPREAD } from '../src/net/mesh.js';
import { Session, relayHz, relayHzMesh, RELAY_BUDGET, DIRECT_HZ, SEND_HZ } from '../src/net/session.js';
import { rtcNet, relayHub } from './fakertc.js';

const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

// n riders in one park room; ids r0 < r1 < ... so r0 always makes the offers
async function room(n, { blocked = [], lat = 0, relayLat = 0, mesh = true, rng = () => 0, step = 1000 / 60 } = {}) {
  const net = rtcNet(), hub = relayHub();
  net.lat = lat; hub.lat = relayLat;
  for (const [a, b] of blocked) net.block(a, b);
  const w = { net, hub, clock: 1000, ts: [], ss: [] };
  const clock = () => w.clock;
  for (let i = 0; i < n; i++) {
    const id = 'r' + i;
    const t = mesh ? new MeshTransport(hub.make(), { RTC: net.rtcFor(id), clock, auto: false, rng, timers: { set: (f) => { f(); return 0; }, clear() {} } }) : hub.make();
    const s = new Session(t, { id, name: 'R' + i }, { parkKey: 'p', clock });
    await s.join(); w.ts.push(t); w.ss.push(s);
  }
  await settle();
  // advance the fake clock, pumping every transport and flushing both networks
  w.run = async (ms, each) => {
    const end = w.clock + ms;
    while (w.clock < end) {
      w.clock += step;
      net.flush(w.clock); hub.flush(w.clock);
      for (const t of w.ts) if (t.pump) t.pump();
      if (each) each(w.clock);
      await settle();
    }
  };
  return w;
}
const moving = (i, t) => ({ pos: { x: i, y: 0, z: t / 200 }, vel: { x: 0, y: 0, z: 5 }, yaw: 0, grounded: true, crouch: 0, pushPhase: 0 });

test('two riders: the lower id offers, two relay messages set up the link, then states go direct', async () => {
  const w = await room(2);
  assert.equal(w.hub.rtc, 2, 'one offer and one answer, ICE candidates inside (no trickle)');
  assert.equal(w.ts[0].links.get('r1').state, 'open');
  assert.equal(w.ts[1].links.get('r0').state, 'open');
  assert.equal(w.ts[0].link('r1').route, 'direct');
  assert.equal(w.ts[1].link('r0').route, 'direct');
  assert.equal(w.ts[0].direct(), true);
  const before = w.hub.sends;
  await w.run(2000, (now) => { w.ss[0].tick(moving(0, now)); w.ss[1].tick(moving(1, now)); });
  assert.equal(w.hub.sends, before, 'riding together over a direct link sends nothing over the relay');
  const g = w.ss[1].ghosts(w.clock)[0];
  assert.ok(g && !g.lagging, 'the other rider is drawn');
  assert.ok(Math.abs(g.s.pos.z - w.clock / 200) < 1.2, `ghost at z ${g.s.pos.z.toFixed(2)}, rider at ${(w.clock / 200).toFixed(2)}`);
  // full rate peer to peer
  const n0 = w.ss[0].sent;
  await w.run(3000, (now) => w.ss[0].tick(moving(0, now)));
  const hz = (w.ss[0].sent - n0) / 3;
  assert.ok(Math.abs(hz - DIRECT_HZ) < 1.5, `direct send rate ${hz}/s`);
});

test('every message arrives exactly once, whichever way it went (direct, relay, or both)', async () => {
  // r0-r1 linked; r2 can't reach anyone directly, so r0's combo goes direct to r1 AND on the relay for r2
  const w = await room(3, { blocked: [['r0', 'r2'], ['r1', 'r2']] });
  await w.run(CONNECT_MS + 500);
  assert.equal(w.ts[0].link('r1').route, 'direct');
  assert.equal(w.ts[0].link('r2').route, 'relay');
  w.ss[0].combo('Kickflip', 1200);
  w.ss[0].chat('yo');
  await w.run(100);
  for (const s of [w.ss[1], w.ss[2]]) {
    const got = s.feed.filter((f) => !f.self).map((f) => f.text);
    assert.deepEqual(got.sort(), ['Kickflip', 'yo'], 'once each, no duplicates');
    assert.equal(s.standings().find((r) => r.id === 'r0').total, 1200, 'scored once');
  }
});

test('relay budget with the mesh: all direct costs ~0, all relay stays inside the free plan, mixed rooms too', async () => {
  // what the relay bills per second while everyone rides for 4 s
  const bill = async (n, blocked) => {
    const w = await room(n, { blocked });
    const ride = (now) => { for (let i = 0; i < n; i++) w.ss[i].tick(moving(i, now)); };
    await w.run(CONNECT_MS + 1000, ride);
    const b0 = w.hub.billed;
    await w.run(4000, ride);
    return { perSec: (w.hub.billed - b0) / 4, w };
  };
  const all = (n) => { const out = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push(['r' + i, 'r' + j]); return out; };
  const direct8 = await bill(8, []);
  assert.equal(direct8.perSec, 0, 'a full room on direct links bills the relay nothing');
  const relay8 = await bill(8, all(8));
  assert.ok(relay8.perSec <= 8 * 8 * 1 + 2, `8 riders all on the relay: ${relay8.perSec}/s (1/s each, the floor)`);
  assert.ok(relay8.perSec <= 100, 'under the hard 100/s cap');
  // half the room behind strict NAT: r4..r7 reach nobody directly
  const half = []; for (let i = 4; i < 8; i++) for (let j = 0; j < 8; j++) if (i !== j) half.push(['r' + i, 'r' + j]);
  const mixed = await bill(8, half);
  assert.ok(mixed.perSec <= 100, `mixed room: ${mixed.perSec}/s`);
  assert.equal(mixed.w.ss[0].relayCount(), 4);
  assert.equal(mixed.w.ss[0].sendHz(), relayHzMesh(8, 4));
  // the formula: k riders on the relay; all of them is the old n² rule
  for (let n = 2; n <= 8; n++) assert.equal(relayHzMesh(n, n - 1), relayHz(n));
  assert.equal(relayHzMesh(2, 1), SEND_HZ);
  assert.equal(relayHzMesh(5, 0), 0);
});

test('riders on direct links get 20/s while the relay riders in the same room get their share', async () => {
  const w = await room(3, { blocked: [['r0', 'r2'], ['r1', 'r2']] });
  await w.run(CONNECT_MS + 500);
  const got1 = [], got2 = [];
  w.ts[1].onMessage((m, from) => { if (m.type === 's' && from === 'r0') got1.push(m); });
  w.ts[2].onMessage((m, from) => { if (m.type === 's' && from === 'r0') got2.push(m); });
  await w.run(3000, (now) => w.ss[0].tick(moving(0, now)));
  const d = got1.length / 3, r = got2.length / 3;
  assert.ok(Math.abs(d - DIRECT_HZ) < 1.5, `direct link: ${d}/s`);
  assert.ok(Math.abs(r - relayHzMesh(3, 1)) < 1, `relay rider: ${r}/s (share ${relayHzMesh(3, 1)})`);
});

test('a dropped link falls back to the relay at once and is redialled REDIAL_MS later', async () => {
  const w = await room(2);
  await w.run(500, (now) => w.ss[0].tick(moving(0, now)));
  w.net.cut('r0', 'r1');
  await settle();
  assert.equal(w.ts[0].link('r1').route, 'relay', 'the rider is on the relay the moment the link drops');
  assert.equal(w.ts[1].link('r0').route, 'relay');
  const relayed = w.hub.sends;
  await w.run(1000, (now) => w.ss[0].tick(moving(0, now)));
  assert.ok(w.hub.sends - relayed >= 8, 'states keep coming over the relay');
  assert.equal(w.ss[1].ghosts(w.clock)[0].lagging, false, 'the ghost never went stale');
  await w.run(REDIAL_MS + 300);
  assert.equal(w.ts[0].link('r1').route, 'direct', 'redialled and back on a direct link');
  assert.equal(w.ts[1].link('r0').route, 'direct');
});

test('a link that never opens: relay after CONNECT_MS, then redials back off 15 s, 1 min, 3 min, 10 min', async () => {
  const w = await room(2, { blocked: [['r0', 'r1']], step: 50 });
  const dials = [];
  const orig = w.ts[0].dial.bind(w.ts[0]);
  w.ts[0].dial = (id, tries) => { dials.push(w.clock); return orig(id, tries); };
  assert.equal(w.ts[0].link('r1').linking, true, 'shown as linking while the first try runs');
  assert.match(linkLabel(w.ts[0].link('r1')), /^Linking/);
  await w.run(CONNECT_MS + 200);
  assert.equal(w.ts[0].links.get('r1').state, 'failed');
  assert.equal(w.ts[0].link('r1').linking, false);
  assert.equal(linkLabel(w.ts[0].link('r1')), 'Relay');
  const t0 = w.clock;
  await w.run(4 * CONNECT_MS + RETRY_MS.reduce((a, b) => a + b) + 2000);
  const gaps = []; let prev = t0;
  for (const d of dials) { gaps.push(d - prev); prev = d + CONNECT_MS; }
  // each gap = the wait after the previous attempt timed out
  for (let i = 0; i < 4; i++) assert.ok(Math.abs(gaps[i] - RETRY_MS[i]) < 600, `retry ${i + 1} after ${gaps[i]} ms, want ${RETRY_MS[i]}`);
  assert.ok(w.hub.rtc <= 2 * 5, `offers stay rare: ${w.hub.rtc}`);
});

test('a friend whose park is still loading: a dial the busy page missed is tried again soon, with longer to answer', async () => {
  // two pages that get one turn every `step` ms
  const pair = async (step, o = {}) => { const w = await room(2, { step, ...o }); return { hub: w.hub, run: w.run, link: () => w.ts[0].links.get('r1') }; };
  // held 1.5 s at a time, and the answer takes about 13 s to come round: the first dial misses it, the next waits for it
  const slow = await pair(1500, { relayLat: 7000 });
  await slow.run(CONNECT_MS + 2000); assert.equal(slow.link().state, 'failed');
  await slow.run(REDIAL_MS + 1500); assert.equal(slow.link().state, 'connecting', 'redialled after REDIAL_MS, not 15 s');
  await slow.run(16500); assert.equal(slow.link().state, 'open');
  assert.ok(slow.hub.rtc <= 4, `two dials at most: ${slow.hub.rtc} messages`);
  // a page that runs freely keeps the usual schedule: 10 s, then a 15 s wait
  const free = await pair(50, { blocked: [['r0', 'r1']] });
  await free.run(CONNECT_MS + 200); assert.equal(free.link().state, 'failed');
  await free.run(RETRY_MS[0] - 600); assert.equal(free.link().state, 'failed');
  await free.run(1000); assert.equal(free.link().state, 'connecting');
  // slow for good and out of reach: SLOW_TRIES quick redials, then the same schedule, so the relay isn't flooded
  const never = await pair(1500, { blocked: [['r0', 'r1']] });
  await never.run(240000);
  assert.equal(never.link().slow, SLOW_TRIES);
  assert.ok(never.hub.rtc >= 2 * (1 + SLOW_TRIES) && never.hub.rtc <= 2 * (1 + SLOW_TRIES + 3), `offers and answers in 4 min: ${never.hub.rtc}`);
});

test('link labels: round trip and loss measured on the direct link, round trip on the relay from echoes', async () => {
  const w = await room(2, { lat: 40, step: 5 });
  await w.run(6000);
  const l = w.ts[0].link('r1');
  assert.equal(l.route, 'direct');
  assert.ok(Math.abs(l.rtt - 80) < 20, `rtt ${l.rtt} ≈ 80 ms (40 each way)`);
  assert.equal(l.loss, 0);
  assert.equal(linkTone(l), 'good');
  assert.match(linkLabel(l), /^Direct · (6\d|7\d|8\d|9\d) ms$/);
  // 30% of unreliable messages lost
  w.net.lossU = 0.3;
  await w.run(15000);
  const lossy = w.ts[0].link('r1');
  assert.ok(lossy.loss > 0.25 && lossy.loss < 0.8, `loss ${lossy.loss}`);   // a ping or its pong can be lost: 1-0.7² = 0.51, over 10 pings
  assert.equal(linkTone(lossy), 'weak');
  assert.match(linkLabel(lossy), /% lost$/);
  // relay riders: the echo table inside ordinary messages gives the round trip (no pings on the relay)
  const r = await room(2, { blocked: [['r0', 'r1']], relayLat: 60, step: 5 });
  await r.run(CONNECT_MS + 500);
  const before = r.hub.sends;
  await r.run(6000, (now) => { r.ss[0].tick(moving(0, now)); r.ss[1].tick(moving(1, now)); });
  const rl = r.ts[0].link('r1');
  assert.equal(rl.route, 'relay');
  assert.ok(Math.abs(rl.rtt - 120) < 25, `relay rtt ${rl.rtt} ≈ 120 ms`);
  const extra = r.hub.sends - before - (r.ss[0].sent + r.ss[1].sent - 0);
  assert.ok(extra <= 0, 'the echo rides on messages that were going anyway');
});

test('a link that goes quiet uses the relay until it speaks again', async () => {
  const w = await room(2);
  w.net.freeze = true;
  await w.run(QUIET_MS + 200, (now) => w.ss[0].tick(moving(0, now)));
  assert.equal(w.ts[0].link('r1').route, 'relay');
  assert.ok(w.ts[0].relayPeers() === 1);
  assert.equal(w.ss[1].ghosts(w.clock)[0].lagging, false, 'the relay kept the rider moving');
  w.net.freeze = false;
  await w.run(1500, (now) => w.ss[0].tick(moving(0, now)));
  assert.equal(w.ts[0].link('r1').route, 'direct');
});

test('the relay drops: riders with a direct link stay in the room and keep moving; it comes back', async () => {
  const w = await room(3, { blocked: [['r0', 'r2'], ['r1', 'r2']] });
  await w.run(CONNECT_MS + 500);
  w.hub.down(['r0']);
  await settle();
  assert.equal(w.ss[0].status, 'reconnecting');
  assert.deepEqual([...w.ss[0].peers.keys()], ['r1'], 'r1 kept (direct link), r2 only reachable by relay is gone');
  await w.run(2000, (now) => { w.ss[0].tick(moving(0, now)); w.ss[1].tick(moving(1, now)); });
  assert.equal(w.ss[1].ghosts(w.clock).find((g) => g.id === 'r0').lagging, false, 'r1 still sees r0 move');
  assert.equal(w.ss[0].ghosts(w.clock).find((g) => g.id === 'r1').lagging, false);
  assert.equal(w.ss[0].tone(), 'weak', 'HUD dot: amber while only the direct links work');
  w.hub.up(['r0']);
  await w.run(200);
  assert.equal(w.ss[0].status, 'live');
  assert.deepEqual([...w.ss[0].peers.keys()].sort(), ['r1', 'r2']);
});

test('a direct message can\'t pretend to be from someone else', async () => {
  const w = await room(3);
  const got = [];
  w.ts[2].onMessage((m, from) => got.push([m.type, from]));
  // r1 sends over its link to r2 a message claiming to be r0
  w.ts[1].sendLink(w.ts[1].links.get('r2'), { type: 'chat', text: 'hi', from: 'r0', n: 999 });
  assert.deepEqual(got, [['chat', 'r1']]);
});

test('an older build that never answers: everything stays on the relay, unnumbered messages still arrive', async () => {
  const net = rtcNet(), hub = relayHub();
  let clock = 0;
  const a = new MeshTransport(hub.make(), { RTC: net.rtcFor('a'), clock: () => clock, auto: false });
  const old = hub.make();                  // no mesh: ignores 'rtc' messages
  const got = [];
  old.onMessage((m) => got.push(m.type));
  const sa = new Session(a, { id: 'a', name: 'A' }, { parkKey: 'p', clock: () => clock });
  const so = new Session(old, { id: 'b', name: 'B' }, { parkKey: 'p', clock: () => clock });
  await sa.join(); await so.join(); await settle();
  for (let i = 0; i <= CONNECT_MS / 500 + 1; i++) { clock += 500; a.pump(); } await settle();
  assert.equal(a.link('b').route, 'relay');
  sa.combo('Ollie', 100);
  assert.ok(got.includes('combo'));
  old.send({ type: 'combo', text: 'Old', pts: 5 });
  assert.equal(sa.feed[0].text, 'Old');
});

test('a newcomer to a full room is linked within seconds without flooding the relay', async () => {
  let seed = 42; const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const w = await room(7, { rng });
  await w.run(10000);
  assert.ok(w.ts.every((t) => t.relayPeers() === 0), 'the first 7 are all linked');
  // r7 sorts last, so all 7 riders offer to it: those offers must be spread out
  const t = new MeshTransport(w.hub.make(), { RTC: w.net.rtcFor('r7'), clock: () => w.clock, auto: false, rng });
  const s = new Session(t, { id: 'r7', name: 'R7' }, { parkKey: 'p', clock: () => w.clock });
  w.ts.push(t); w.ss.push(s);
  const b0 = w.hub.billed, t0 = w.clock, perSec = [];
  let linkedAt = null;
  await s.join(); await settle();
  await w.run(8000, (now) => {
    const i = Math.floor((now - t0) / 1000); perSec[i] = w.hub.billed - b0 - perSec.slice(0, i).reduce((a, b) => a + (b || 0), 0);
    if (linkedAt == null && t.relayPeers() === 0) linkedAt = now - t0;
  });
  assert.ok(linkedAt != null && linkedAt <= DIAL_SPREAD * 9 + 200, `the newcomer had direct links to all 7 after ${linkedAt} ms`);
  const worst = Math.max(...perSec.map((x) => x || 0));
  assert.ok(worst <= 50, `signalling peak ${worst} relay messages in one second (free plan: 100/s for the whole project)`);
});

test('no more than MESH_MAX links are dialled', async () => {
  const w = await room(MESH_MAX + 2);
  await w.run((MESH_MAX + 2) * DIAL_GAP);
  const open = [...w.ts[0].links.values()].filter((l) => l.state === 'open').length;
  assert.equal(open, MESH_MAX);
});

test('tones and labels', () => {
  assert.equal(linkTone({ route: 'direct', rtt: 40, loss: 0 }), 'good');
  assert.equal(linkTone({ route: 'direct', rtt: 89, loss: 0.02 }), 'good');
  assert.equal(linkTone({ route: 'relay', rtt: 150, loss: 0 }), 'ok');
  assert.equal(linkTone({ route: 'direct', rtt: 60, loss: 0.12 }), 'weak');
  assert.equal(linkTone({ route: 'relay', rtt: 400 }), 'weak');
  assert.equal(linkTone({ route: 'relay', rtt: 30, stale: true }), 'bad');
  assert.equal(linkTone({ route: 'direct' }), 'good');
  assert.equal(linkTone({ route: 'relay' }), 'ok');
  assert.equal(linkLabel({ route: 'direct', rtt: 23.4, loss: 0 }), 'Direct · 23 ms');
  assert.equal(linkLabel({ route: 'relay', rtt: 140, loss: 0.08 }), 'Relay · 140 ms · 8% lost');
  assert.equal(linkLabel({ route: 'relay', linking: true }), 'Linking');
  assert.equal(linkLabel({ route: 'relay', stale: true }), 'No signal');
  assert.equal(roomTone('live', []), 'good');
  assert.equal(roomTone('live', [{ route: 'direct', rtt: 30 }, { route: 'relay', rtt: 300 }]), 'weak');
  assert.equal(roomTone('reconnecting', [{ route: 'direct', rtt: 30 }]), 'weak');
  assert.equal(roomTone('reconnecting', [{ route: 'relay' }]), 'bad');
});
