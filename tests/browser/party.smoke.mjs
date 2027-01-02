// Party smoke test: two players in two tabs of one browser (the same BroadcastChannel transport the
// game uses before/without the online backend), driving the real UI.
// Leader starts a party at a park; a friend opens the party link and lands in the same park; the
// leader sets "Most points · 10 min" and starts a round; both see the same clock and standings; the
// leader ends it; the leader moves to another park and the friend follows; the leader hands over.
// Then a third player joins at phone size (412x923) and every party control is visible and tappable.
// Run: npm run test:browser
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

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try {
    let b = await readFile(p);
    // Two of the game's clocks run slower here: three games on one slow machine fall quiet for seconds at a time.
    // A turn lasts 10 minutes, not 45 s, or it ran out between two of this file's own steps; a tab counts as gone
    // after a minute, not 5 s, or the lead hopped to another mid-check. (Turns running out and leaders going
    // quiet are in skate.accuracy and party.accuracy, on clocks those control. Closing a tab still says goodbye.)
    for (const [file, was, now] of [['skate.js', 'SET_MS = 45000, MATCH_MS = 45000', 'SET_MS = 600000, MATCH_MS = 600000'], ['transport.js', 'p.seen > 5000', 'p.seen > 60000'],
      // and each game draws one frame in eight: nothing here looks at the picture (the other checks do), while three
      // games drawn in software left a 2-core runner no time for the page: a tap took over a minute to open a panel
      ['render.js', 'this.renderer.render(this.scene, this.camera);', 'if (!((this.drawN = (this.drawN || 0) + 1) % 8)) this.renderer.render(this.scene, this.camera);']]) {
      if (p.endsWith(join('src', file)) || p.endsWith(join('net', file))) { const t = String(b); b = t.replace(was, now); assert.notEqual(b, t, `${file}: "${was}" moved`); }
    }
    r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b);
  } catch (e) { r.writeHead(404); r.end(); if (e.code === 'ERR_ASSERTION') throw e; }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const k = (page, fn, arg) => page.evaluate(fn, arg);
async function open(ctx, hash, name) {
  const page = await ctx.newPage(); page.setDefaultTimeout(180000);      // (two games at once on a slow machine: a click waits for a frame)
  page.on('pageerror', (e) => errors.push(`${name}: ${e.stack || e.message}`));
  // 'commit', not 'load': the load event waits on the park's start-up downloads and shader compiles,
  // which take 25-40 s in a third software-GL tab on a 2-core runner. The waits below check the real state.
  await page.goto(`${origin}/${hash}`, { waitUntil: 'commit', timeout: 180000 });
  // (three minutes for each: on GitHub's slowest machines a tab that isn't in front goes over a minute without a turn, and what it waits for is there when it wakes)
  // ask on a timer: by default a wait asks once a drawn frame, and with three tabs drawing in software one of
  // them went most of a minute without a frame, what it waited for long since true
  const ask = page.waitForFunction.bind(page); page.waitForFunction = (fn, arg, o) => ask(fn, arg, { polling: 100, ...o });
  // a click that got as far as scrolling and then waited three minutes for the browser (GitHub, Dec 28 2026, on "End round"):
  // (or had not even begun to look for it in a whole minute, Jan 1 2027): it has not touched anything yet, so bring the tab to the front and click again. One that did touch, or found something in its way, fails as ever
  const click = page.click.bind(page); page.click = async (sel, o) => {
    for (let i = 0; ; i++) {
      try { return await click(sel, { timeout: i < 2 ? 60000 : 180000, ...o }); } catch (e) {
        if (i === 2 || !/Timeout/.test(e.message) || !/done scrolling|scrolling into view if needed\s*$|visible, enabled and stable\s*$|waiting for locator\([^\n]*\)\s*$/.test(e.message.replace(/\x1b\[\d+m/g, '').trim()) || /performing click|intercepts/.test(e.message)) throw e;
        console.log(`(${name}: ${sel} stalled before the click, once more)`); await page.bringToFront();
      }
    }
  };
  return page;
}
async function setup(ctx, name) {
  // offline, and the online backend switched off so tabs meet over BroadcastChannel
  await ctx.route('**/*', (rt) => {
    const u = rt.request().url();
    if (u.endsWith('/src/net/config.js')) return rt.fulfill({ contentType: 'text/javascript', body: "export const SUPABASE_URL = ''; export const SUPABASE_ANON_KEY = ''; export const GOOGLE_AUTH = false; export const online = () => false;" });
    return u.startsWith(origin) ? rt.continue() : rt.abort();
  });
  await ctx.addInitScript((n) => {
    localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false }));
    // two pages of software WebGL starve a 2-core CI runner (clicks timed out): 8 frames a second is plenty here
    globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 125);
    localStorage.setItem('kickline.seen2', JSON.stringify({ v: true }));
    localStorage.setItem('kickline.tutorial', JSON.stringify({ v: true }));
    if (!localStorage.getItem('kl-profile')) localStorage.setItem('kl-profile', JSON.stringify({ id: 'id-' + n, skater_name: n, board_color: '#58c4ff', guest: true }));
  }, name);
}
const crewText = (page) => k(page, () => document.getElementById('crewBody').textContent);

// Waits that cross between tabs allow 20 s: three software-GL game tabs on a 2-core runner can go
// seconds without a frame. They return as soon as the state shows up, so a healthy run is no slower.
try {
  // tabs of one browser share BroadcastChannel (and the guest profile); each tab is its own skater
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await setup(ctx, 'Ana');
  const A = await open(ctx, '#city', 'Ana');
  await A.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play', null, { timeout: 300000 });
  await A.waitForFunction(() => window.__kickline.crew.b, null, { timeout: 10000 });
  // the leader starts a party from the Party tool
  await A.click('#tCrew');
  await A.click('#ptyNew');
  await A.waitForFunction(() => { const p = window.__kickline.crew.party; return p && p.place && p.place.key === 'city:harbor-plaza'; }, null, { timeout: 300000 });
  const code = await k(A, () => window.__kickline.crew.party.code);
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(await k(A, () => location.hash), `#party/${code}`, 'the page link is the party link');
  assert.match(await crewText(A), new RegExp(`Party ${code}`));
  assert.match(await crewText(A), /Skating Harbor Plaza/);
  assert.equal(await k(A, () => document.getElementById('ptyLink').value), `${origin}/#party/${code}`);

  // a friend opens the link: same park, in the party's park room, sees Ana lead
  const B = await open(ctx, `#party/${code}`, 'Bo');
  await B.waitForFunction(() => { const k2 = window.__kickline; return k2 && k2.g.view === 'play' && k2.crew.party && k2.crew.party.at === 1 && k2.crew.session; }, null, { timeout: 300000 });
  // (on a slow machine Ana's tab can stall long enough for Bo to step up; she takes the lead back
  // as soon as she wakes, so wait for the party to agree)
  await B.waitForFunction(() => window.__kickline.crew.party.leaderId && !window.__kickline.crew.party.isLeader, null, { timeout: 300000 });
  const bState = await k(B, () => { const c = window.__kickline.crew; return { spot: window.__kickline.level.spot.id, room: c.session.room, leader: c.party.isLeader, count: c.party.count }; });
  assert.deepEqual(bState, { spot: 'harbor-plaza', room: `pt-${code}-1`, leader: false, count: 2 });
  await A.waitForFunction(() => window.__kickline.crew.party.members().every((m) => m.at === 1), null, { timeout: 300000 });

  // riders see each other: Ana pushes off, and Bo's copy of her follows her within a few metres,
  // and moves with her
  const aStart = await k(A, () => ({ x: window.__kickline.s.pos.x, z: window.__kickline.s.pos.z }));
  await A.keyboard.down('KeyW');
  await A.waitForTimeout(1500);
  await B.waitForFunction(() => { const s = window.__kickline.scene; return s.ghosts && s.ghosts.size === 1; }, null, { timeout: 300000 });
  const track = await k(B, () => new Promise((done) => {
    const out = []; const ses = window.__kickline.crew.session;
    const t0 = performance.now();
    const f = () => { const g = ses.ghosts()[0]; if (g) out.push({ t: performance.now(), x: g.s.pos.x, z: g.s.pos.z }); if (performance.now() - t0 < 1500) setTimeout(f, 10); else done(out); };
    f();
  }));
  const aNow = await k(A, () => { const s = window.__kickline.s; return { x: s.pos.x, z: s.pos.z, v: Math.hypot(s.vel.x, s.vel.z) }; });
  await A.keyboard.up('KeyW');
  assert.ok(track.length >= 2, `ghost samples ${track.length}`);   // software GL: two game tabs run a few frames a second here
  const g = track.at(-1);
  assert.ok(Math.hypot(g.x - aNow.x, g.z - aNow.z) < Math.max(3, aNow.v * 0.6), `ghost ${g.x.toFixed(1)},${g.z.toFixed(1)} vs Ana ${aNow.x.toFixed(1)},${aNow.z.toFixed(1)}`);
  // (on a starved CPU the game may barely advance: only demand movement when Ana really moved)
  if (Math.hypot(aNow.x - aStart.x, aNow.z - aStart.z) > 0.5) assert.ok(Math.hypot(g.x - track[0].x, g.z - track[0].z) > 0.05 || Math.hypot(track[0].x - aStart.x, track[0].z - aStart.z) > 0.3, 'and moves with her');

  // the two tabs link peer to peer (real WebRTC, BroadcastChannel as the relay): the party list
  // shows each rider's link, the HUD tag carries the connection dot
  await A.waitForFunction(() => { const ses = window.__kickline.crew.session; const id = ses && [...ses.peers.keys()][0]; return id && ses.link(id).route === 'direct'; }, null, { timeout: 300000 });   // two starved software-GL tabs: long enough for the game's own redials (15 s, then 1 min, after a dial that missed)
  await B.click('#tCrew');
  await B.waitForFunction(() => [...document.querySelectorAll('#crewBody .lk')].some((e) => /^Direct/.test(e.textContent)), null, { timeout: 300000 });
  assert.ok(await k(B, () => !!document.querySelector('#crewTag .nd')), 'connection dot on the HUD tag');
  assert.match(await k(B, () => document.getElementById('netLine') ? document.getElementById('netLine').textContent : 'none'), /none|1 direct/);
  await k(B, () => document.getElementById('crew').classList.add('hide'));

  // Doubles: a trick each, side by side and within a moment, goes into both lines and floats over the friend
  await k(B, () => { const K = window.__kickline, id = [...K.crew.session.peers.keys()][0], g = K.crew.liveGhosts().find((q) => q.id === id); Object.assign(K.s.pos, { x: g.s.pos.x + 2, y: g.s.pos.y, z: g.s.pos.z }); });
  await A.waitForFunction(() => { const K = window.__kickline; return K.crew.liveGhosts().some((g) => Math.hypot(g.s.pos.x - K.s.pos.x, g.s.pos.z - K.s.pos.z) < 6); }, null, { timeout: 300000 });
  for (const p of [A, B]) await k(p, () => { const K = window.__kickline; K.was = K.prog.stat('doubles') || 0; K.got = []; K.told = []; const T = document.getElementById('toast'); new MutationObserver(() => K.told.push(T.textContent)).observe(T, { childList: true, characterData: true, subtree: true }); const f = K.crew.onDoubles; K.crew.onDoubles = (h) => { f(h); K.got.push([h.name, h.who, h.same, document.getElementById('toast').textContent, K.crew.session.peers.get(h.id).bubble.text, K.combo.tricks.some((t) => t.name === 'Doubles') || !!K.s.bail, K.prog.stat('doubles')]); K.crew.onDoubles = f; }; });
  // (each lands one every 0.6 s until it has happened: these tabs draw 2 or 3 pictures a second)
  await Promise.all([A, B].map((p) => k(p, () => { const K = window.__kickline, i = setInterval(() => { if (K.got.length) return clearInterval(i); K.crew.land('Kickflip', K.s.pos); }, 600); })));
  for (const p of [A, B]) { await p.waitForFunction(() => window.__kickline.got.length, null, { timeout: 300000 }); const [name, who, same, , bubble, inLine, stat] = await k(p, () => window.__kickline.got[0]); assert.equal(name, 'Doubles'); assert.ok(same && inLine && stat >= 1, JSON.stringify([same, inLine, stat])); await p.waitForFunction((w) => window.__kickline.told.some((t) => t.startsWith(w)), `Doubles with ${who}: the same trick! +`, { timeout: 300000 });      // (two pieces of good news at once come one after the other)
    assert.equal(bubble, 'Doubles! Kickflip'); }

  // a high five: rolling along side by side, a hand each, and both phones count it
  for (const [p, off] of [[A, 0], [B, 1.2]]) await k(p, (off) => { const K = window.__kickline, st = K.level.spot.start, x = st.x + off, z = st.z; K.combo.bail(); window.__pin = setInterval(() => { Object.assign(K.s.pos, { x, y: K.level.world.height(x, z), z }); Object.assign(K.s.vel, { x: 0, y: 0, z: 2 }); K.s.bail = 0; }, 8); }, off);
  for (const p of [A, B]) await p.waitForFunction(() => window.__kickline.prog.stat('fives') >= 1, null, { timeout: 300000 }); for (const p of [A, B]) await k(p, () => clearInterval(window.__pin));

  // options: only the leader has the pickers; members see them read-only
  await A.selectOption('#ptyMode', 'points');
  // (ten minutes, for the next one too: a minute can be over before a slow machine has looked at both screens)
  await A.selectOption('#ptyLen', '10');
  await B.waitForFunction(() => { const o = window.__kickline.crew.party.opts; return o.mode === 'points' && o.minutes === 10; }, null, { timeout: 300000 });
  await B.click('#tCrew');
  assert.equal(await k(B, () => !!document.getElementById('ptyMode')), false);
  assert.match(await crewText(B), /Most points\s*10 min/);
  assert.match(await crewText(B), /Waiting for .+ to start the round/);
  await k(B, () => document.getElementById('crew').classList.add('hide'));

  // the round: same countdown, same standings, the HUD tag shows your place
  // (the lines the Doubles went into end here: on a slow machine they were banked in the middle of the round)
  for (const p of [A, B]) await k(p, () => window.__kickline.combo.bail());
  // (everything the tag says is written down: on a slow machine a look at each picture can miss the five seconds of the countdown)
  await k(B, () => { const el = document.getElementById('crewTag'); window.__said = []; new MutationObserver(() => window.__said.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); let was = performance.now(); window.__gap = 0; (function turn() { const t = performance.now(); window.__gap = Math.max(window.__gap, t - was); was = t; requestAnimationFrame(turn); })(); });
  await A.click('#ptyStart');
  // (a tab that gets no picture for the whole countdown has none to show it in: GitHub, Jan 1 2027. One that had its turns must have said it)
  await B.waitForFunction(() => window.__said.some((t) => /Points starts in [1-5]/.test(t)) || (window.__gap > 3000 && window.__kickline.crew.party.roundState().phase === 'live'), null, { timeout: 300000, polling: 200 });
  await A.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'live', null, { timeout: 300000 });
  await B.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'live', null, { timeout: 300000 });
  await k(A, () => window.__kickline.crew.bank({ label: 'Kickflip + 50-50 Grind', value: 1200, names: ['Kickflip', '50-50 Grind'] }));
  await k(B, () => window.__kickline.crew.bank({ label: 'Ollie', value: 800, names: ['Ollie'] }));
  const rows = (page) => k(page, () => window.__kickline.crew.party.roundState().results.map((r) => [r.you, r.value, r.place]));
  await B.waitForFunction(() => window.__kickline.crew.party.roundState().results[0].value === 1200, null, { timeout: 300000 });
  assert.deepEqual(await rows(A), [[true, 1200, 1], [false, 800, 2]]);
  assert.deepEqual(await rows(B), [[false, 1200, 1], [true, 800, 2]]);
  await B.waitForFunction(() => /^Points (10|[0-9]):[0-5]\d · you 2nd · 800$/.test(document.getElementById('crewTag').textContent), null, { timeout: 300000 });
  // when each tab thinks the round ends, on the machine's one wall clock (reading the two tabs one
  // after the other took up to ~0.8 s on a starved runner, which made "time left" look different)
  const endAt = (page) => k(page, () => Date.now() + window.__kickline.crew.party.roundState().left);
  const endA = await endAt(A), endB = await endAt(B);
  const skewB = await k(B, () => JSON.stringify([...window.__kickline.crew.party.skews]));
  assert.ok(Math.abs(endA - endB) < 600, `clocks agree: rounds end ${endB - endA} ms apart (Bo's clock links ${skewB})`);
  // the leader ends it; after the grace both have the final standings, and Bo's panel shows them
  await k(A, () => window.__kickline.crew.open());
  await A.click('#ptyEnd');
  await B.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'over', null, { timeout: 300000 });
  await B.waitForFunction(() => !document.getElementById('crew').classList.contains('hide') && /Most points · final/.test(document.getElementById('crewBody').textContent), null, { timeout: 300000 });
  assert.deepEqual(await rows(B), [[false, 1200, 1], [true, 800, 2]]);
  await k(B, () => document.getElementById('crew').classList.add('hide'));

  // Own the spot: Ana banks a line over a ledge and it turns her colour in both games; Bo hears whose it is when he
  // grinds it, banks a bigger one and takes it, and Ana is told. The next round starts with bare metal
  await A.selectOption('#ptyMode', 'own');
  await B.waitForFunction(() => window.__kickline.crew.party.opts.mode === 'own', null, { timeout: 300000 });
  assert.match(await crewText(A), /Most spots wins/);
  await A.click('#ptyStart');
  for (const p of [A, B]) {
    await k(p, () => { document.getElementById('crew').classList.add('hide'); const c = window.__kickline.crew, t = c.toast; window.__said = []; c.toast = (m, ...r) => { window.__said.push(m); return t(m, ...r); }; });
    await p.waitForFunction(() => { const r = window.__kickline.crew.party.roundState(); return r.mode === 'own' && r.phase === 'live'; }, null, { timeout: 300000 });
  }
  const rail = await k(A, () => window.__kickline.level.world.rails.find((r) => r.kind === 'rail').id);
  const line = (p, value) => k(p, ([id, value]) => { const { combo, crew } = window.__kickline; combo.bail(); combo.add({ name: 'Boardslide', points: value }); combo.onRail(id); crew.bank(combo.bank()); }, [rail, value]);
  // the colour of the paint on it, in each game's own picture ('' = none)
  const paint = (p) => k(p, () => { const m = window.__kickline.scene.scene.getObjectByName('owned'); if (!m) return ''; const c = m.geometry.getAttribute('color'), hex = '#' + m.material.color.clone().setRGB(c.getX(0), c.getY(0), c.getZ(0)).getHexString(); return ([...window.__kickline.crew.tints()].find(([, c]) => c.toLowerCase() === hex) || [hex])[0]; });
  const id = (p) => k(p, () => window.__kickline.crew.party.me.id), ana = await id(A), bo = await id(B), owner = (p) => k(p, () => [...window.__kickline.crew.party.owned().values()].map((o) => [o.id, o.pts]));
  await line(A, 900); await B.waitForFunction(() => window.__kickline.crew.party.owned().size === 1, null, { timeout: 300000 });
  for (const p of [A, B]) { assert.deepEqual(await owner(p), [[ana, 900]]); assert.equal(await paint(p), ana, 'painted in her colour'); }
  // (the round's clock may have the next word already on a slow machine: any line since then)
  const heard = await k(B, (id) => { const n = window.__said.length; window.__kickline.crew.onEdge(window.__kickline.level.world.rails[id]); return n; }, rail), lines = (await k(B, () => window.__said)).slice(heard); assert.ok(lines.some((t) => /'s\. Beat 900$/.test(t)), JSON.stringify(lines));
  await line(B, 700); assert.deepEqual(await owner(B), [[ana, 900]], 'a smaller line takes nothing');
  await line(B, 1500); await A.waitForFunction((bo) => [...window.__kickline.crew.party.owned().values()][0].id === bo, bo, { timeout: 300000 });
  for (const p of [A, B]) { assert.deepEqual(await owner(p), [[bo, 1500]]); assert.equal(await paint(p), bo); }
  assert.match((await k(A, () => window.__said)).join('|'), /That spot is yours\|.*took a spot off you with 1,500/);
  await B.waitForFunction(() => /^Own the spot .* · you 1st · 1 spot$/.test(document.getElementById('crewTag').textContent), null, { timeout: 300000 });
  await k(A, () => window.__kickline.crew.open()); await A.click('#ptyEnd');
  for (const p of [A, B]) await p.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'over', null, { timeout: 300000 });
  assert.deepEqual((await rows(A)), [[false, 1, 1], [true, 0, 2]]);
  await k(B, () => document.getElementById('crew').classList.add('hide'));

  // Race: both are put on the line, side by side, and held there; the same rings in both games; Bo gets home first and it says so
  // (ten minutes for it: it ends when both are home, and one minute ran out before a slow machine had read the third ring)
  await A.selectOption('#ptyLen', '10'); await A.selectOption('#ptyMode', 'race'); await B.waitForFunction(() => { const o = window.__kickline.crew.party.opts; return o.mode === 'race' && o.minutes === 10; }, null, { timeout: 300000 }); assert.match(await crewText(A), /First one through them all wins/);
  // (a slow machine may draw no picture at all during the three seconds of the countdown: nobody has moved by then either)
  await A.click('#ptyStart'); await Promise.all([A, B].map((p) => p.waitForFunction(() => { const r = window.__kickline.crew.party.roundState(); return r && r.mode === 'race' && (r.phase === 'countdown' || r.phase === 'live') && !document.getElementById('raceHud').classList.contains('hide'); }, null, { timeout: 300000, polling: 50 }))); for (const p of [A, B]) { await k(p, () => document.getElementById('crew').classList.add('hide')); }
  const line2 = await Promise.all([A, B].map((p) => k(p, () => { const { s, crew } = window.__kickline, r = crew.party.round.route; return { r, d: Math.hypot(s.pos.x - r[0][0], s.pos.z - r[0][1]), x: s.pos.x, z: s.pos.z }; })));
  assert.deepEqual(line2[0].r, line2[1].r); assert.ok(line2.every((q) => q.d < 3)); assert.ok(Math.hypot(line2[0].x - line2[1].x, line2[0].z - line2[1].z) > 0.8, 'side by side');
  for (const p of [A, B]) await p.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'live', null, { timeout: 300000 });
  if (process.env.RACE_SHOT) { await B.waitForTimeout(600); await B.screenshot({ path: process.env.RACE_SHOT }); }
  // (rides by being put in one ring after another, as many as `n`)
  const rings = (p, n) => k(p, async (n) => { const K = window.__kickline, P = K.crew.party, r = P.round.route, read = () => Math.floor(P.mine.race / 1e7); while (read() < Math.min(n, r.length - 1)) { const [x, z] = r[read() + 1], y = K.level.world.height(x, z); Object.assign(K.s.pos, { x, y, z }); await new Promise((ok) => setTimeout(ok, 60)); } return [read(), r.length - 1]; }, n);
  await rings(A, 2); await A.waitForFunction(() => /of \d+ · \d+ m$/.test(document.getElementById('raceHud').textContent) && /Ring 3/.test(document.getElementById('raceHud').textContent), null, { timeout: 300000 });
  const [got, all8] = await rings(B, 99); assert.equal(got, all8); await B.waitForFunction(() => /Home/.test(document.getElementById('raceHud').textContent), null, { timeout: 300000 });
  await A.waitForFunction(() => { const r = window.__kickline.crew.party.results('race'); return !r[0].you && r[0].value > r[1].value && r[1].you; }, null, { timeout: 300000 });
  await rings(A, 99); for (const p of [A, B]) await p.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'over' && document.getElementById('raceHud').classList.contains('hide'), null, { timeout: 300000 });
  await B.waitForFunction(() => /Race · final/.test(document.getElementById('crewBody').textContent), null, { timeout: 300000 }); assert.match(await crewText(B), /Race · final\s*1\. \S+ \(you\)\s*\d+:\d\d\.\d/);
  await k(B, () => document.getElementById('crew').classList.add('hide')); await k(A, () => window.__kickline.crew.open());

  // Tag: the same one is it in both games, who pushes faster for it; a rail is safe, a touch is not, and both hear about it
  // (ten minutes of it: one ran out before a slow machine was through)
  await A.selectOption('#ptyLen', '10'); await A.selectOption('#ptyMode', 'tag'); await B.waitForFunction(() => { const o = window.__kickline.crew.party.opts; return o.mode === 'tag' && o.minutes === 10; }, null, { timeout: 300000 }); assert.match(await crewText(A), /Longest free wins/); for (const p of [A, B]) await k(p, () => { window.__said.length = 0; });
  // (stood where a test wants them: U in the open, I beside them)
  // (both step 2 m aside and back every 5 s, together: whoever is it and does not move for 20 s has put the phone down, and the game hands the tag on. On a slow machine that came first)
  // (away: where to go the moment the tag has passed on. Told from here, it took a slow machine over 3 s, and by then they were tagged straight back)
  const stand = (p, off, away = null) => p.evaluate(([off, away]) => { const K = window.__kickline, st = K.level.spot.start, at = st.x + off, z = st.z, tag = () => { const r = K.crew.party.round; return r && r.tag && r.tag.it; }, was = tag(); let x = at; clearInterval(window.__stand); window.__stand = setInterval(() => { if (away !== null && tag() !== was) x = st.x + away; const zz = z + 2 * (Math.floor(Date.now() / 5000) % 2); Object.assign(K.s.pos, { x, y: K.level.world.height(x, zz), z: zz }); Object.assign(K.s.vel, { x: 0, y: 0, z: 0 }); }, 8); }, [off, away]);
  // (and even so: GitHub's slowest machine drew a frame every few seconds, nobody seemed to move, and the tag was handed on at 85 s before the touch this waits for. That rule has a test of its own)
  // (nor may they be tagged straight back: at a frame every few seconds nobody had moved away in the 3 s of the rule, and the tag had come and gone before a screen showed it)
  for (const p of [A, B]) await k(p, async () => { const { TAG } = await import('./src/net/tag.js'); window.__idle = TAG.idle; TAG.idle = 1e9; window.__head = TAG.head; TAG.head = 12000; });
  await stand(A, 0); await stand(B, 14);
  await A.click('#ptyStart'); for (const p of [A, B]) { await p.waitForFunction(() => { const r = window.__kickline.crew.party.roundState(); return r && r.mode === 'tag' && r.phase === 'live' && !document.getElementById('raceHud').classList.contains('hide'); }, null, { timeout: 300000 }); await k(p, () => document.getElementById('crew').classList.add('hide')); }
  const itOf = (p) => k(p, () => { const P = window.__kickline.crew.party; return { it: P.round.tag.it, me: P.me.id, pace: window.__kickline.s.pace || 1 }; });
  const t0 = await itOf(A); assert.equal((await itOf(B)).it, t0.it); const [I, U] = t0.it === t0.me ? [A, B] : [B, A]; await I.waitForFunction(() => window.__kickline.s.pace > 1, null, { timeout: 300000 }); assert.equal((await itOf(U)).pace, 1);
  // (it goes well clear before the other one moves: put down where it stood, they were touched the moment a slow machine took 12 s over this, GitHub, Dec 28 2026)
  await stand(I, 28); await stand(U, 0);
  // (and it sees them there: on GitHub's slowest machine, Jan 1 2027, its game still had them on the spot it was sent to next, and that was a touch)
  await I.waitForFunction((id) => { const K = window.__kickline, st = K.level.spot.start, o = K.crew.liveGhosts(K.level.world).find((q) => q.id === id); return !!o && o.s && Math.abs(o.s.pos.x - st.x) < 4; }, (await itOf(U)).me, { timeout: 300000 });
  await stand(I, 14); await I.waitForFunction(() => /You're it · \S.* · \d+ m$/.test(document.getElementById('raceHud').textContent), null, { timeout: 300000 }); await U.waitForFunction(() => / is it · \d+ m$/.test(document.getElementById('raceHud').textContent), null, { timeout: 300000 });
  if (process.env.TAG_SHOT) { await stand(I, 5); await U.waitForTimeout(800); await U.screenshot({ path: process.env.TAG_SHOT.replace('.', '-u.') }); await I.screenshot({ path: process.env.TAG_SHOT.replace('.', '-i.') }); await stand(I, 14); await I.waitForTimeout(3500); }
  // (an arrow over whoever is it; waited for, as a slow machine may not have heard of them for a moment, and then nobody knows where to put it)
  await U.waitForFunction(() => { const v = window.__kickline.scene.scene.getObjectByName('tag'); return !!v && v.visible && v.children[1].visible; }, null, { timeout: 300000 });
  await stand(I, 1, 30); for (const p of [I, U]) await p.waitForFunction((was) => window.__kickline.crew.party.round.tag.it !== was, t0.it, { timeout: 300000 });
  await U.waitForFunction(() => window.__said.some((t) => /got you. You're it$/.test(t)), null, { timeout: 300000 }); assert.ok((await k(I, () => window.__said)).some((t) => /^Got \S.*\. Go!$/.test(t))); await U.waitForFunction(() => /head start|You're it/.test(document.getElementById('raceHud').textContent), null, { timeout: 300000 });
  for (const p of [A, B]) await k(p, () => clearInterval(window.__stand)); await I.waitForFunction(() => /^Tag .* s free$/.test(document.getElementById('crewTag').textContent), null, { timeout: 300000 });
  for (const p of [A, B]) await k(p, async () => { const { TAG } = await import('./src/net/tag.js'); TAG.idle = window.__idle; TAG.head = window.__head; });
  await k(A, () => window.__kickline.crew.open()); await A.click('#ptyEnd'); for (const p of [A, B]) await p.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'over' && document.getElementById('raceHud').classList.contains('hide') && !window.__kickline.scene.scene.getObjectByName('tag').visible, null, { timeout: 300000 });
  const ends = await Promise.all([A, B].map((p) => k(p, () => window.__kickline.crew.party.results('tag').map((r) => [r.id, r.value]).sort()))); assert.deepEqual(ends[0], ends[1], 'the same table in both'); for (const p of [A, B]) { await k(p, () => document.getElementById('crew').classList.add('hide')); await p.waitForFunction(() => window.__kickline.s.pace === 1, null, { timeout: 300000 }); } await k(A, () => window.__kickline.crew.open()); await A.selectOption('#ptyLen', '1');

  // Keep it alive: one clock on both screens, no length to pick; a line from either puts time on it, a slam takes some off, and it runs out for both at once
  await A.selectOption('#ptyMode', 'keep'); await B.waitForFunction(() => window.__kickline.crew.party.opts.mode === 'keep', null, { timeout: 300000 }); assert.match(await crewText(A), /against one clock/); assert.ok(await k(A, () => !document.getElementById('ptyLen').offsetParent), 'no length to pick'); for (const p of [A, B]) await k(p, () => { window.__said.length = 0; });
  // (both bank one after another, or the clock ran out when one of the two got no turn for a minute, and each writes down what its own screen
  // showed while it was on: asked from here, one thing after the other, the round was over before the last question, GitHub, Dec 28 2026)
  for (const p of [A, B]) await k(p, async () => { const { KEEP } = await import('./src/net/keep.js'); window.__keep = { ...KEEP }; KEEP.first = KEEP.most = 60000; });
  for (const p of [A, B]) await k(p, (first) => {
    const c = window.__kickline.crew, saw = window.__saw = {}, text = (id) => document.getElementById(id).textContent; if (!first) document.getElementById('crew').classList.add('hide');
    window.__up = setInterval(() => c.bank({ value: 4000, count: 3, label: 'Kickflip', names: ['Kickflip'] }), 2500);
    window.__look = setInterval(() => {
      const r = c.party.roundState(), h = document.getElementById('raceHud'); if (!r || r.mode !== 'keep' || r.phase !== 'live' || h.classList.contains('hide')) return;
      if (Number(h.querySelector('b').textContent) > 5 && r.keep.lines > 1) saw.clock = true;
      if (/\+\d+\.\d s$/.test(text('raceHud'))) saw.plus = true;
      if (/^Keep it alive \d+:\d\d · \d+:\d\d left$/.test(text('crewTag'))) saw.tag = true;
      if (first && saw.clock && saw.plus && saw.tag && !saw.fell) { saw.fell = true; c.note('slam', 6); }      // (Ana falls once)
    }, 50);
  }, p === A);
  await A.click('#ptyStart');
  for (const p of [A, B]) await p.waitForFunction(() => window.__saw.clock && window.__saw.plus && window.__saw.tag, null, { timeout: 300000 }); if (process.env.KEEP_SHOT) await A.screenshot({ path: process.env.KEEP_SHOT });
  for (const p of [A, B]) await p.waitForFunction(() => Object.values(window.__kickline.crew.party.round.keep.by).some((v) => v[1] === 1), null, { timeout: 300000 });
  for (const p of [A, B]) await k(p, () => { clearInterval(window.__up); clearInterval(window.__look); }); for (const p of [A, B]) await p.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'over' && document.getElementById('raceHud').classList.contains('hide'), null, { timeout: 300000 });
  const kept = await Promise.all([A, B].map((p) => k(p, () => { const P = window.__kickline.crew.party; return [P.round.keep.due, P.results('keep').map((r) => [r.id, r.value]).sort()]; }))); assert.deepEqual(kept[0], kept[1], 'the same end and the same table in both');
  for (const p of [A, B]) { assert.ok((await k(p, () => window.__said)).some((t) => /^You kept it alive for \d+:\d\d\. Your best yet!$/.test(t))); assert.match(await crewText(p), /Keep it alive · you lasted \d+:\d\d/); assert.equal(await k(p, () => window.__kickline.prog.stat('keptAlive')), Math.floor(kept[0][0] / 1000)); }
  for (const p of [A, B]) await k(p, async () => { Object.assign((await import('./src/net/keep.js')).KEEP, window.__keep); });
  await k(B, () => document.getElementById('crew').classList.add('hide')); await k(A, () => window.__kickline.crew.open());

  // Judged runs: the judges of the Opens watch both; a trick starts a run, and the one that is still on when the round's clock runs out counts as it is
  await A.selectOption('#ptyMode', 'judged'); await A.selectOption('#ptyLen', '1'); await B.waitForFunction(() => window.__kickline.crew.party.opts.mode === 'judged', null, { timeout: 300000 }); for (const p of [A, B]) await k(p, () => { window.__said.length = 0; });
  for (const p of [A, B]) await k(p, async (n) => {
    const { flipFor } = await import('/src/tricks.js'), K = window.__kickline, D = ['n', 'u', 'd'], saw = window.__saw = {}; document.getElementById('crew').classList.add('hide'); let i = 0;
    window.__up = setInterval(() => { const r = K.crew.party.roundState(); if (!r || r.mode !== 'judged' || r.phase !== 'live') return; if (i < n) K.handle([{ type: 'land', height: 1 + n * 0.1, impact: 2, perfect: false, sloppy: false, air: { t: 0.8, spin: 0, flips: [flipFor('flip', D[i++ % 3], null)], grabs: [], popped: true, startY: 0, endY: 0 } }]); if (/^Judged \d+:\d\d · you \d\w\w · [\d.]+ · run \d: \d+ s, [\d.]+ so far$/.test(document.getElementById('crewTag').textContent)) saw.tag = true; if (n === 1 && saw.tag && r.left < 1200 && !saw.slept) { saw.slept = true; const t = performance.now(); while (performance.now() - t < 7000); } }, 300);      // (the other one's phone stalls just as the clock runs out)
  }, p === A ? 6 : 1);
  await k(A, () => window.__kickline.crew.open()); await A.click('#ptyStart'); await k(A, () => document.getElementById('crew').classList.add('hide')); for (const p of [A, B]) await p.waitForFunction(() => window.__saw.tag, null, { timeout: 300000 }); if (process.env.JUDGE_SHOT) await A.screenshot({ path: process.env.JUDGE_SHOT });
  for (const p of [A, B]) await p.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'over', null, { timeout: 300000 }); for (const p of [A, B]) await k(p, () => clearInterval(window.__up));
  const judged = await Promise.all([A, B].map((p) => k(p, () => window.__kickline.crew.party.results('judged').map((r) => [r.id, r.value])))); assert.deepEqual(judged[0], judged[1], 'the same table in both'); assert.ok(judged[0][0][1] > judged[0][1][1] && judged[0][1][1] > 0, JSON.stringify(judged)); for (const [p, say] of [[A, '^Run 1: [\\d.]+, your best yet\\. '], [A, '^You won Judged runs · \\d+\\.\\d$'], [B, '^Run 1: [\\d.]+, your best yet\\. ']]) await p.waitForFunction((w) => window.__said.some((t) => new RegExp(w).test(t)), say, { timeout: 60000 }).catch(async () => assert.fail(`what the judges say: ${JSON.stringify(await k(p, () => window.__said))}`));      // (said on the next frame, which a slow machine takes a second for)
  await k(A, () => window.__kickline.crew.open());

  // Bingo: one card on both screens, a square lights up when a line with it is banked, a dot shows what the other one has, and three in a row ends it
  await A.selectOption('#ptyMode', 'bingo'); await B.waitForFunction(() => window.__kickline.crew.party.opts.mode === 'bingo', null, { timeout: 300000 }); await A.selectOption('#ptyLen', '10');      // (a minute was over before the slowest machine had looked at both screens)
  for (const p of [A, B]) await k(p, () => { window.__said.length = 0; });
  await A.click('#ptyStart'); await k(B, () => document.getElementById('crew').classList.add('hide')); for (const p of [A, B]) await p.waitForFunction(() => { const r = window.__kickline.crew.party.roundState(); return r && r.mode === 'bingo' && r.phase === 'live' && document.querySelectorAll('#bingo:not(.hide) > div').length === 9 && document.getElementById('raceHud').classList.contains('hide'); }, null, { timeout: 300000 });
  const words = (p) => k(p, () => [...document.querySelectorAll('#bingo span')].map((e) => e.textContent)); assert.deepEqual(await words(A), await words(B)); assert.deepEqual(await k(A, async () => { const { SQUARES } = await import('/src/net/bingo.js'), box = document.getElementById('bingo'), d = box.firstElementChild.cloneNode(true), out = []; box.append(d); for (const q of Object.values(SQUARES)) { d.firstElementChild.textContent = q.text; if (d.scrollHeight > d.clientHeight + 1 || d.scrollWidth > d.clientWidth + 1) out.push(q.text); } d.remove(); return out; }), [], 'every square there is can be read');
  const DO = { flip: 'Kickflip', shove: 'Pop Shove-it', spin180: 'FS 180', manual: 'Manual', grab: 'Indy', slide: 'Powerslide', jump: 'Boneless', grind: '50-50 Grind', heel: 'Heelflip', spin360: 'FS 360', nose: 'Nose Manual', stance: 'Nollie', bert: 'Bertslide', feet: 'No Comply', board: 'Boardslide', lip: 'Invert', flat: 'Pivot' };
  // (one square of a row from A, then a line with all it takes from B)
  await k(A, (D) => { const c = window.__kickline.crew, i = c.party.round.card.findIndex((q) => D[q]); window.__sq = i; c.bank({ value: 100, count: 1, label: 'x', names: [D[c.party.round.card[i]]] }); }, DO); const sq = await k(A, () => window.__sq);
  await A.waitForFunction((i) => document.querySelectorAll('#bingo > div')[i].classList.contains('on'), sq, { timeout: 300000 }); await B.waitForFunction((i) => document.querySelectorAll('#bingo > div')[i].querySelectorAll('u i').length === 1, sq, { timeout: 300000 }); assert.ok((await k(A, () => window.__said)).some((t) => /^(Marked: |[2-9] squares marked$)/.test(t)), 'said, one square or (a nose manual is a manual too) more');
  if (process.env.BINGO_SHOT) await B.screenshot({ path: process.env.BINGO_SHOT });
  await k(B, (D) => window.__kickline.crew.bank({ value: 9000, count: 17, label: 'x', names: Object.values(D) }), DO); for (const p of [A, B]) await p.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'over' && document.getElementById('bingo').classList.contains('hide'), null, { timeout: 300000 });
  const tab = await Promise.all([A, B].map((p) => k(p, () => window.__kickline.crew.party.results('bingo').map((r) => [r.id, r.value])))); assert.deepEqual(tab[0], tab[1]); assert.ok(tab[0][0][1] > 1e7); assert.ok((await k(B, () => window.__said)).some((t) => /^You won Bingo · three in a row at \d+:\d\d$/.test(t))); assert.match(await crewText(A), /three in a row at \d+:\d\d/);
  await k(B, () => document.getElementById('crew').classList.add('hide')); await k(A, () => window.__kickline.crew.open()); await A.selectOption('#ptyLen', '1');

  // the leader moves the party: Bo follows to the new park, into the new park room
  await A.click('#ptyPick');
  assert.equal(await k(A, () => window.__kickline.g.view), 'globe', 'Move the party opens the globe');
  assert.equal(await k(A, () => location.hash), `#party/${code}`);
  await k(A, () => window.__kickline.openCity('mini-ramp'));
  await B.waitForFunction((c) => { const k2 = window.__kickline; return k2.level.spot.id === 'mini-ramp' && k2.crew.party.at === 2 && k2.crew.session && k2.crew.session.room === `pt-${c}-2`; }, code, { timeout: 300000 });

  // hand over the lead
  await k(A, () => window.__kickline.crew.open());
  await A.click('[data-lead]');
  await B.waitForFunction(() => window.__kickline.crew.party.isLeader, null, { timeout: 300000 });
  assert.equal(await k(A, () => window.__kickline.crew.party.isLeader), false);
  assert.equal(await k(A, () => !!document.getElementById('ptyMode')), false, 'the pickers moved to the new leader');

  // the panel is redrawn in place: whatever it showed before, it ends up exactly as a fresh one would, and
  // everything with an id that is still wanted is the same element (300 random redraws, in a real page)
  const wrong = await k(B, async () => {
    const { patch } = await import('/src/patch.js');
    let seed = 7; const rnd = (n) => { seed = (seed * 48271) % 2147483647; return Math.floor(seed / 2147483647 * n); };
    const row = (i) => [`<div class="row r${rnd(3)}"><button id="b${i}"${rnd(3) ? '' : ' disabled'}>Go ${rnd(4)}</button></div>`, `<p>${rnd(9)} here</p>`, `<div><b>${rnd(5)}</b> text ${rnd(5)}</div>`,
      `<input id="i${i}" value="${rnd(3)}">`, `<select id="s${i}"><option>a</option><option${rnd(2) ? ' selected' : ''}>b</option></select>`, `<label><input type="checkbox" id="c${i}"${rnd(2) ? ' checked' : ''}> on</label>`, 'loose words '][rnd(7)];
    const page = () => Array.from({ length: 12 }, (_, i) => (rnd(4) ? row(i) : '')).join('');
    const live = document.createElement('div'), out = [];
    for (let t = 0; t < 300 && !out.length; t++) {
      const html = page(), fresh = document.createElement('div'); fresh.innerHTML = html;
      const before = new Map([...live.querySelectorAll('[id]')].map((e) => [e.id, e]));
      patch(live, html);
      if (live.innerHTML !== fresh.innerHTML) out.push(`${t}: ${live.innerHTML} is not ${fresh.innerHTML}`);
      for (const e of live.querySelectorAll('[id]')) {
        const was = before.get(e.id), f = fresh.querySelector(`#${e.id}`);
        if (was && was !== e) out.push(`${t}: ${e.id} was replaced`);
        if (e.type === 'checkbox' ? e.checked !== f.checked : e.nodeName === 'SELECT' ? e.value !== f.value : e.nodeName === 'INPUT' && e.value !== f.value) out.push(`${t}: ${e.id} shows ${e.value}`);
        if (e.type === 'checkbox') e.checked = !!rnd(2); else if (e.nodeName === 'SELECT') e.selectedIndex = rnd(2);      // the player fiddles with it
      }
    }
    // people come and go: a row's button stays that person's, or goes with them
    let list = ['ann', 'bo', 'cy', 'di'];
    for (let t = 0; t < 300 && !out.length; t++) {
      patch(live, `<div>${list.map((n) => `<div data-key="${n}"><button data-lead="${n}">Lead</button></div>`).join('')}</div>`);
      if ([...live.querySelectorAll('button')].map((e) => e.dataset.lead).join() !== list.join()) out.push(`list ${list}`);
      for (const e of live.querySelectorAll('button')) { if (e.who && e.who !== e.dataset.lead) out.push(`${e.who}'s button became ${e.dataset.lead}'s`); e.who = e.dataset.lead; }
      list = ['ann', 'bo', 'cy', 'di', 'ed'].filter(() => rnd(3)).sort(() => rnd(3) - 1);
    }
    return out;
  });
  assert.deepEqual(wrong, [], 'redrawing in place gives the same panel');
  // Bo is typing to the party, thumb on a button, while someone joins: the words, the focus and the button stay
  await k(B, () => { window.__kickline.crew.open(); const c = document.getElementById('chatIn'); c.value = 'meet at the'; c.focus(); window.__held = ['chatIn', 'ptyLink', 'ptyCopy', 'ptyLeave'].map((id) => document.getElementById(id)); });

  // a third player at phone size: lands in the same park, every party control fits and answers a tap
  // (a third tab of the same browser at phone size: BroadcastChannel only reaches tabs of one profile)
  // (three games drawn in software on one small machine: the newest once got no turn at all for a minute and was taken for
  // gone. The first two draw a picture every 1.5 s from here on; everything else in them goes on as ever)
  for (const p of [A, B]) await k(p, () => { const S = window.__kickline.scene, draw = S.render.bind(S); let last = -1e9; S.render = (...a) => { const t = performance.now(); if (t - last > 1500) { last = t; draw(...a); } }; });
  const C = await ctx.newPage(); C.setDefaultTimeout(180000);
  C.on('pageerror', (e) => errors.push(`Cy: ${e.stack || e.message}`));
  await C.addInitScript(() => { window.ontouchstart = null; });      // a phone: the touch HUD
  await C.setViewportSize({ width: 412, height: 923 });
  await C.goto(`${origin}/#party/${code}`, { waitUntil: 'commit', timeout: 180000 });
  await C.waitForFunction(() => { const k2 = window.__kickline; return k2 && k2.g.view === 'play' && k2.level.spot.id === 'mini-ramp' && k2.crew.party.at === 2; }, null, { timeout: 300000 });
  // the newest of three software-GL tabs on two cores can wait a long time for a frame: put it in
  // front (as a real phone would be) before tapping, and give the tap time to find it stable
  await C.bringToFront();
  // (an in-page tap: Playwright's click waits on the starved tab's frames, which CI ran out of; the
  // check below still proves every party control is visible and tappable at phone size)
  await k(C, () => document.getElementById('tCrew').click());
  await C.waitForFunction(() => !document.getElementById('crew').classList.contains('hide'), null, { timeout: 300000 });
  const bad = await k(C, () => {
    const out = [];
    for (const el of document.querySelectorAll('#crewBody button, #crewBody input, #crewBody select')) {
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) { out.push(`${el.id || el.textContent} outside`); continue; }
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (hit !== el && !el.contains(hit)) out.push(`${el.id || el.textContent} covered by ${hit && (hit.id || hit.className)}`);
    }
    return out;
  });
  assert.deepEqual(bad, [], 'every party control is visible and tappable on the phone');
  // presence from the two background tabs can lag on a starved runner (CI saw 2 for a moment): wait for it
  await C.waitForFunction(() => window.__kickline.crew.party.count === 3, null, { timeout: 300000 });
  await B.waitForFunction(() => /3 of 8/.test(document.getElementById('crewBody').textContent), null, { timeout: 300000 });
  assert.deepEqual(await k(B, () => { const c = document.getElementById('chatIn'); return { same: window.__held.map((e) => !!e && e.isConnected && e === document.getElementById(e.id)), typed: c.value, focus: document.activeElement === c }; }),
    { same: [true, true, true, true], typed: 'meet at the', focus: true }, 'someone joining leaves what you were doing alone');
  await k(B, () => { document.getElementById('chatIn').value = ''; document.getElementById('crew').classList.add('hide'); });

  // Game of S.K.A.T.E. with all three: Bo starts it, the first setter lands a kickflip, and everyone's
  // HUD shows the same trick, clock and letters; the phone's fits under the other pieces of the HUD
  await k(C, () => document.getElementById('crew').classList.add('hide'));
  await B.waitForFunction(() => window.__kickline.crew.party.members().filter((m) => m.at === 2).length === 3, null, { timeout: 300000 });
  // (whoever leads: a leader whose tab stalls passes the lead on, by design, so ask each until one does it)
  const leader = async (what, f) => { for (const t0 = Date.now(); Date.now() - t0 < 60000; await A.waitForTimeout(300)) for (const p of [B, A, C]) if (await k(p, f)) return p; assert.fail(`no leader could ${what}`); };
  await leader('choose the game', () => window.__kickline.crew.party.setOpts({ mode: 'skate' }));
  await leader('press Start', () => {
    const c = window.__kickline.crew; if (!c.party.isLeader || c.party.opts.mode !== 'skate') return false;
    c.open(); const b = document.getElementById('ptyStart'); if (!b || b.disabled) return false;
    b.click(); return !!c.party.game;
  });
  await k(C, () => document.getElementById('crew').classList.add('hide'));
  const pages = { Ana: A, Bo: B, Cy: C };
  for (const p of [A, B, C]) await p.waitForFunction(() => { const r = window.__kickline.crew.party.roundState(); return r && r.phase === 'live' && r.game && document.getElementById('skBar').textContent; }, null, { timeout: 300000 });
  // (every tab here shares one guest profile, so find the riders by id, not by name)
  const ids = {}; for (const [n, p] of Object.entries(pages)) ids[await k(p, () => window.__kickline.crew.party.me.id)] = n;
  const game = (p) => k(p, () => window.__kickline.crew.party.game);
  const first = (await game(B)).players[0].id, setP = pages[ids[first]], rest = Object.values(pages).filter((p) => p !== setP);
  assert.match(await k(setP, () => document.getElementById('skBar').textContent), /Your set/);
  // the other two answer the way riders do, from inside their own game: once the set has been on their screen
  // for 2 s (a trick already under way when it lands doesn't count). Clicked through from out here, the
  // moment a go is too soon, or not, is up to how busy the machine is
  const state = async (p) => JSON.stringify(await k(p, () => { const c = window.__kickline.crew, q = c.party; return { me: q.me.id, lead: q.isLeader, party: q.status, count: q.count, round: q.roundState() && q.roundState().phase, due: q.roundState() && q.roundState().due, setAgo: Math.round(performance.now() - c.skateAt), goes: window.__goes, game: q.game }; }));
  const answer = (p, kind, name) => k(p, ([kind, name]) => {
    const c = window.__kickline.crew, t0 = performance.now(), log = window.__goes = []; let early = null;
    const real = c.skate.bind(c);
    c.skate = (...a) => { const g2 = c.party.game, r = real(...a); if (g2) log.push([Math.round(performance.now() - t0), ...a.slice(0, 2), g2.phase, r]); return r; };
    const iv = setInterval(() => {
      const g2 = c.party.game; if (!g2 || g2.phase !== 'match') return;
      const age = performance.now() - c.skateAt;
      if (kind === 'miss' && early === null && age < 1800) early = c.skate(kind);      // too soon to count against you
      if (age < 2050) return;
      clearInterval(iv); window.__went = { early, ok: c.skate(kind, name) };
    }, 50);
  }, [kind, name]);
  // (who missed is on screen for 3.5 s: every tab notes it as it comes in, a slow one can't be asked in time)
  for (const p of [A, B, C]) await k(p, () => { const c = window.__kickline.crew, real = c.partyChanged.bind(c); c.partyChanged = (q, w) => { const g2 = q.game; if (g2 && g2.msg && g2.msg.kind === 'match' && !window.__verdict) window.__verdict = JSON.parse(JSON.stringify(g2)); return real(q, w); }; });
  await answer(rest[0], 'land', 'Switch Kickflip'); await answer(rest[1], 'miss');
  assert.equal(await k(setP, () => window.__kickline.crew.skate('land', 'Kickflip')), true);
  for (const p of rest) await p.waitForFunction(() => window.__went, null, { timeout: 300000 }).catch(async () => assert.fail(`nobody asked for this rider's go: ${(await Promise.all([setP, ...rest].map(state))).join('\n')}`));
  await C.bringToFront();
  const fit = () => k(C, () => {
    const box = (q) => { const e = document.querySelector(q); const r = e && e.getBoundingClientRect(); return r && r.width && getComputedStyle(e).visibility !== 'hidden' ? r : null; };
    const b = box('#hCenter'), out = [];
    if (!b) return ['the game is not on the screen'];
    if (b.left < 0 || b.right > innerWidth || b.top < 0) out.push('off the screen');
    if (b.bottom > innerHeight * 0.4) out.push(`covers the rider: down to ${Math.round(b.bottom)} of ${innerHeight}`);
    for (const q of ['#hud .tl', '#hud .tr', '#crewTag', '#tools', '#reactBar', '#stick', '#tbtns']) { const o = box(q); if (o && b.left < o.right && o.left < b.right && b.top < o.bottom && o.top < b.bottom) out.push(`over ${q}`); }
    return out;
  });
  for (const p of rest) assert.equal(await k(p, () => !!window.__went.ok && !window.__went.early), true, `a go counts, a slam as the set lands doesn't: ${await state(p)}`);
  for (const p of [A, B, C]) await p.waitForFunction(() => window.__verdict, null, { timeout: 300000 }).catch(async () => assert.fail(`nobody told this rider who missed: ${(await Promise.all([A, B, C].map(state))).join('\n')}`));
  const said = await Promise.all([A, B, C].map((p) => k(p, () => window.__verdict))), missed = await k(rest[1], () => window.__kickline.crew.party.me.id);
  for (const v of said) assert.deepEqual([v.msg.by, v.msg.miss, v.players.filter((q) => q.l === 1).map((q) => q.id)], [first, [missed], [missed]]);
  const ls = said.map((v) => v.players.map((q) => [q.id, q.l]));
  assert.deepEqual(ls[1], ls[0]); assert.deepEqual(ls[2], ls[0], 'everyone has the same letters');
  // the next set, with nobody racing its clock while the phone tries every screen size (a slow machine used
  // up the whole go on that when it came first)
  await setP.waitForFunction(() => /Your set/.test(document.getElementById('skBar').textContent) && window.__kickline.crew.skate('land', 'Heelflip'), null, { timeout: 300000 });
  await C.waitForFunction(() => /Heelflip/.test(document.getElementById('skBar').textContent), null, { timeout: 300000 });
  for (const [w, h] of [[360, 740], [412, 923], [915, 412], [740, 360]]) {
    await C.setViewportSize({ width: w, height: h }); await C.waitForTimeout(700);
    if (process.env.SHOT) await C.screenshot({ path: `${process.env.SHOT}-${w}.png` });
    assert.deepEqual(await fit(), [], `the game fits a ${w}x${h} phone screen`);
  }
  await C.setViewportSize({ width: 412, height: 923 });
  await leader('end the round', () => window.__kickline.crew.party.endRound());
  for (const p of [A, B, C]) await p.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'over' && !document.getElementById('hCenter').classList.contains('skgame'), null, { timeout: 300000 });
  await k(C, () => document.getElementById('crew').classList.add('hide'));

  // leaving: the others carry on
  await k(A, () => window.__kickline.crew.leaveParty());
  await B.waitForFunction(() => window.__kickline.crew.party.count === 2, null, { timeout: 300000 });
  assert.equal(await k(A, () => location.hash.startsWith('#party/')), false, 'out of the party: the link is the park again');
  assert.deepEqual(errors, [], 'no page errors');
  console.log('party smoke ok', JSON.stringify({ code, members: 3 }));
} catch (e) {
  // what every tab thinks is going on: a bare "Timeout" from a slow machine says nothing
  for (const c of browser.contexts()) for (const p of c.pages()) console.log('tab', await p.evaluate(() => {
    const c2 = window.__kickline && window.__kickline.crew, q = c2 && c2.party; if (!q) return 'no party';
    const r = q.roundState(); return JSON.stringify({ me: q.me.id, view: window.__kickline.g.view, hidden: document.hidden, link: q.status, at: q.at, v: q.state && q.state.v, leader: q.leaderId, took: q.state && q.state.took, place: q.place && q.place.seq, opts: q.opts, members: q.members().map((m) => [m.id, m.at]), round: r && { ...r, results: undefined }, tag: document.getElementById('crewTag').textContent, links: c2.session && c2.session.links().map((l) => [l.id, l.route, l.stale]), bar: document.getElementById('skBar').textContent, panel: !document.getElementById('crew').classList.contains('hide') });
  }).catch((x) => String(x)));
  throw e;
} finally {
  await browser.close();
  srv.close();
}
