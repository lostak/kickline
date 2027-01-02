// Mesh smoke test with REAL WebRTC: two tabs of one Chromium meet over BroadcastChannel (the
// relay stand-in), open a peer-to-peer data channel link, and ride together over it.
// Checks: the link opens (route direct), states flow at the direct rate with the relay quiet, the
// label shows a measured round trip, a dropped link falls back to the relay at once (the ghost
// keeps moving) and the link is redialled, and combos arrive exactly once.
// Run: node tests/browser/mesh.smoke.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }

const PAGE = `<!doctype html><meta charset="utf-8"><title>mesh</title><script type="module">
import { LocalTransport } from './src/net/transport.js';
import { MeshTransport } from './src/net/mesh.js';
import { Session } from './src/net/session.js';
const id = location.hash.slice(1);
const relay = new LocalTransport();
let relayed = 0;
const send = relay.send.bind(relay); relay.send = (m) => { if (m.type === 's') relayed++; send(m); };
const t = new MeshTransport(relay);
const s = new Session(t, { id, name: id }, { parkKey: 'smoke' });
let got = 0;
t.onMessage((m) => { if (m.type === 's') got++; });
window.mesh = { t, s, relayed: () => relayed, got: () => got };
await s.join();
// ride in a circle, 60 frames a second
const t0 = performance.now();
setInterval(() => {
  const a = (performance.now() - t0) / 1000;
  s.tick({ pos: { x: Math.cos(a) * 8, y: 0, z: Math.sin(a) * 8 }, vel: { x: -Math.sin(a) * 8, y: 0, z: Math.cos(a) * 8 }, yaw: a, grounded: true, crouch: 0, pushPhase: 0.3 });
}, 1000 / 60);
window.ready = true;
</script>`;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const srv = createServer(async (q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/mesh.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PAGE); }
  const p = normalize(join(ROOT, u));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch();
const errors = [];
const k = (page, fn, arg) => page.evaluate(fn, arg);
try {
  const ctx = await browser.newContext();
  const open = async (id) => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${id}: ${e.message}`));
    await p.goto(`${origin}/mesh.html#${id}`, { timeout: 180000 });
    await p.waitForFunction(() => window.ready);
    return p;
  };
  const A = await open('a1'), B = await open('b2');          // a1 < b2: a1 makes the offer
  // STUN servers can't be reached from CI: gathering gives up after GATHER_MS, host candidates still work
  await A.waitForFunction(() => window.mesh.t.link('b2').route === 'direct', null, { timeout: 20000 });
  await B.waitForFunction(() => window.mesh.t.link('a1').route === 'direct', null, { timeout: 5000 });
  const linkedIn = await k(A, () => Math.round(performance.now()));
  console.log(`linked (page time ${linkedIn} ms)`);

  // over the link: the relay carries no states, B gets ~20 a second
  // (over a stretch in which neither page stalled: a link that hears nothing for 3 s rightly uses the relay)
  let r1 = 0, rate = 0, over = -1;
  for (let i = 0; i < 16 && !(over === 0 && rate > 15); i++) {
    const r0 = await k(A, () => window.mesh.relayed()), [n0, t0] = await k(B, () => [window.mesh.got(), performance.now()]);
    await B.waitForTimeout(3000);
    r1 = await k(A, () => window.mesh.relayed()); over = r1 - r0;
    const [n1, t1] = await k(B, () => [window.mesh.got(), performance.now()]); rate = (n1 - n0) / (t1 - t0) * 1000;
  }
  assert.equal(over, 0, 'no rider states over the relay while the link is up');
  console.log(`direct rate ${rate.toFixed(1)}/s`);
  assert.ok(rate > 15, `states over the link: ${rate}/s`);
  const lab = await k(B, () => window.mesh.s.link('a1'));
  console.log('label', lab.label, lab.tone);
  assert.match(lab.label, /^Direct · \d+ ms$/);
  assert.ok(lab.rtt >= 0 && lab.rtt < 200, `loopback round trip ${lab.rtt}`);
  const g = await k(B, () => window.mesh.s.ghosts()[0]);
  assert.ok(g && !g.lagging && Math.abs(Math.hypot(g.s.pos.x, g.s.pos.z) - 8) < 0.6, `ghost on the 8 m circle: ${JSON.stringify(g && g.s.pos)}`);

  // the link drops (A's side closes it): both fall back to the relay at once, the ghost keeps moving
  await k(A, () => { const l = window.mesh.t.links.get('b2'); l.pc.close(); window.mesh.t.fail(l, 'test'); });
  await B.waitForFunction(() => window.mesh.t.link('a1').route === 'relay', null, { timeout: 5000 });
  await B.waitForTimeout(1000);
  const g2 = await k(B, () => window.mesh.s.ghosts()[0]);
  assert.ok(g2 && !g2.lagging, 'still moving over the relay');
  assert.ok(await k(A, () => window.mesh.relayed()) > r1, 'states over the relay now');
  // and the link comes back by itself
  await A.waitForFunction(() => window.mesh.t.link('b2').route === 'direct', null, { timeout: 20000 });
  console.log('relinked after a drop');

  // a combo arrives once
  await k(A, () => window.mesh.s.combo('Kickflip', 900));
  await B.waitForFunction(() => window.mesh.s.feed.some((f) => f.text === 'Kickflip'), null, { timeout: 3000 });
  await B.waitForTimeout(500);
  assert.equal(await k(B, () => window.mesh.s.feed.filter((f) => f.text === 'Kickflip').length), 1);
  assert.deepEqual(errors, [], 'no page errors');
  console.log('mesh smoke: ok');
} finally {
  await browser.close();
  srv.close();
}
