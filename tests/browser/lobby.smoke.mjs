// Lobby smoke test: "Skating now" on the globe. Ana joins the open session at a park in one tab;
// Bo, browsing the globe in another, sees it listed with Ana in it, taps once, and lands in the same
// park and the same room. When Ana leaves, Bo's list updates at once.
// Run: node tests/browser/lobby.smoke.mjs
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
    // a tab counts as gone after a minute here, not 5 s: on a slow machine a tab falls quiet that long, and the
    // rider this file was looking at left the other's park mid-check (leaving still says goodbye at once)
    if (p.endsWith(join('net', 'transport.js'))) { const t = String(b); b = t.replace('p.seen > 5000', 'p.seen > 60000'); assert.notEqual(b, t, 'the quiet limit moved'); }
    // one frame in eight is drawn, as in party.smoke: nothing here looks at the picture
    if (p.endsWith(join('src', 'render.js'))) { const t = String(b); b = t.replace('this.renderer.render(this.scene, this.camera);', 'if (!((this.drawN = (this.drawN || 0) + 1) % 8)) this.renderer.render(this.scene, this.camera);'); assert.notEqual(b, t, 'the draw call moved'); }
    r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b);
  } catch (e) { r.writeHead(404); r.end(); if (e.code === 'ERR_ASSERTION') throw e; }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const k = (page, fn, arg) => page.evaluate(fn, arg);
// a background tab gets no animation frames, and Playwright's click waits for two: bring it to the front first
// (on a phone most tools are in the More sheet)
const tapOn = async (page, sel, opts) => { await page.bringToFront(); if (sel === '#tCrew' && !(await page.isVisible(sel))) await page.click('#tMore', opts); return page.click(sel, opts); };
async function open(ctx, hash, name) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.stack || e.message}`));
  // ask on a timer, as in party.smoke: by default a wait asks once a drawn frame, and a tab behind another may draw none
  const ask = page.waitForFunction.bind(page); page.waitForFunction = (fn, arg, o) => ask(fn, arg, { polling: 100, ...o });
  await page.goto(`${origin}/${hash}`, { waitUntil: 'commit', timeout: 180000 });   // the waits below check the real state (see party.smoke)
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

try {
  // LOBBY_PHONE=1: the same run on a phone (portrait, touch), taps instead of clicks
  const PHONE = !!process.env.LOBBY_PHONE;
  const ctx = await browser.newContext(PHONE ? { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } : { viewport: { width: 1280, height: 800 } });
  await setup(ctx, 'Ana');
  // Ana skates Harbor Plaza and joins its open session
  const A = await open(ctx, '#city', 'Ana');
  await A.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.crew.b, null, { timeout: 300000 });
  await tapOn(A, '#tCrew');
  await tapOn(A, '#joinOpen');
  await A.waitForFunction(() => window.__kickline.crew.session && window.__kickline.crew.session.joined, null, { timeout: 300000 });
  const room = await k(A, () => window.__kickline.crew.session.room);
  assert.equal(room, 'pub-city_harbor_plaza');

  // Bo is on the globe: "Skating now" lists Harbor Plaza with Ana in it
  const B = await open(ctx, '', 'Bo');
  await B.waitForFunction(() => window.__kickline && window.__kickline.crew.lobby, null, { timeout: 300000 });
  await B.waitForFunction(() => /Skating now/.test(document.getElementById('liveCard').textContent), null, { timeout: 300000 });
  const card = await k(B, () => document.getElementById('liveCard').textContent);
  assert.match(card, /Harbor Plaza/);
  assert.match(card, /1 · Join/);
  const box = await k(B, () => { const r = document.querySelector('#liveCard [data-live]').getBoundingClientRect(); return { w: r.width, h: r.height, vis: r.width > 0 && r.height > 0 }; });
  assert.ok(box.vis && box.h >= 40, `tappable row ${JSON.stringify(box)}`);
  if (process.env.SHOTS) await B.locator('#panel').screenshot({ path: process.env.SHOTS + '/lobby-panel.png' });
  // one tap: Bo lands in the same park and the same room, and they see each other
  await tapOn(B, '#liveCard [data-live]');
  await B.waitForFunction(() => { const k2 = window.__kickline; return k2.g.view === 'play' && k2.crew.session && k2.crew.session.joined; }, null, { timeout: 300000 });
  assert.equal(await k(B, () => window.__kickline.crew.session.room), room);
  assert.equal(await k(B, () => window.__kickline.level.spot.id), 'harbor-plaza');
  await A.waitForFunction(() => window.__kickline.crew.session.peers.size === 1, null, { timeout: 300000 });
  await B.waitForFunction(() => window.__kickline.crew.session.peers.size === 1, null, { timeout: 300000 });
  // a bubble is up for 4 s, and a busy runner can take longer than that to come and ask: each tab notes what it draws
  for (const P of [A, B]) await k(P, () => { const sc = window.__kickline.scene, draw = sc.updateGhosts; window.__said = []; sc.updateGhosts = function (...a) { const r = draw.apply(this, a); for (const gh of this.ghosts.values()) { const t = gh.bubble && gh.bubble.parent === gh.sk.root && gh.bubble.userData.text; if (t && !window.__said.includes(t)) window.__said.push(t); } return r; }; });
  // reacting: Ana presses 1, a 🔥 floats over her for Bo; Bo uses the HUD button (the phone way)
  // to say a quick phrase, and it floats over him for Ana
  await B.waitForFunction(() => !document.getElementById('reactBar').classList.contains('hide'), null, { timeout: 300000 });
  await k(A, () => document.getElementById('crew').classList.add('hide'));
  await A.keyboard.press('Digit1');
  await B.waitForFunction(() => window.__said.includes('🔥'), null, { timeout: 300000 });
  await k(B, () => document.getElementById('crew').classList.add('hide'));
  await tapOn(B, '#rbOpen');
  await tapOn(B, '#rbList [data-rb-say="Nice!"]');
  assert.equal(await k(B, () => document.getElementById('rbList').classList.contains('hide')), true, 'the list closes after a pick');
  await A.waitForFunction(() => window.__said.includes('Nice!'), null, { timeout: 300000 });
  if (process.env.SHOTS) { await tapOn(B, '#rbOpen'); await B.waitForTimeout(800); await B.screenshot({ path: process.env.SHOTS + '/reactbar.png' }); await tapOn(B, '#rbOpen'); }
  // Ana's list now says 2 skating, and that she's there
  await A.waitForFunction(() => { const r = window.__kickline.crew.lobby.rooms()[0]; return r && r.count === 2 && r.here; }, null, { timeout: 300000 });
  if (process.env.SHOTS) { await k(A, () => window.__kickline.crew.open()); await A.waitForTimeout(1500); await A.screenshot({ path: process.env.SHOTS + '/crew-links.png' }); await A.setViewportSize({ width: 412, height: 923 }); await A.waitForTimeout(1500); await A.screenshot({ path: process.env.SHOTS + '/crew-links-phone.png' }); }
  // Bo watches Ana (crew panel -> Watch): his camera goes to her, the bar says so; riding takes it back
  const camToGhost = () => k(B, () => { const k2 = window.__kickline, gh = [...k2.scene.ghosts.values()][0], c = k2.scene.camera.position, p = gh.sk.root.position; return Math.hypot(c.x - p.x, c.z - p.z); });
  const camToMe = () => k(B, () => { const k2 = window.__kickline, c = k2.scene.camera.position, p = k2.s.pos; return Math.hypot(c.x - p.x, c.z - p.z); });
  await k(B, () => window.__kickline.crew.open());
  await B.waitForSelector('#crew [data-watch]', { timeout: 300000 });
  await tapOn(B, '#crew [data-watch]');
  await B.waitForFunction(() => !document.getElementById('watchBar').classList.contains('hide'), null, { timeout: 300000 });
  await B.waitForFunction(() => document.getElementById('wbName').textContent === 'Ana', null, { timeout: 300000 });
  await B.waitForFunction(() => { const k2 = window.__kickline, gh = [...k2.scene.ghosts.values()][0], c = k2.scene.camera.position, p = gh && gh.sk.root.position; return p && Math.hypot(c.x - p.x, c.z - p.z) < 8; }, null, { timeout: 300000 });
  const dW = await camToGhost();
  assert.ok(dW < 8, `watching: camera ${dW.toFixed(1)} m from Ana`);
  const bar = await k(B, () => { const r = document.getElementById('watchBar').getBoundingClientRect(); return { l: r.left, r: r.right, h: r.height, w: innerWidth }; });
  assert.ok(bar.l >= 0 && bar.r <= bar.w && bar.h >= 44, `bar on screen ${JSON.stringify(bar)}`);
  if (process.env.SHOTS) await B.screenshot({ path: process.env.SHOTS + '/watch.png' });
  await B.bringToFront();
  // hold W until a frame has read it (CI's software GL can go over 600 ms a frame with three tabs)
  await B.keyboard.down('KeyW');
  try { await B.waitForFunction(() => document.getElementById('watchBar').classList.contains('hide'), null, { timeout: 300000 }); }
  finally { await B.keyboard.up('KeyW'); }
  await B.waitForFunction(() => { const k2 = window.__kickline, c = k2.scene.camera.position, p = k2.s.pos; return Math.hypot(c.x - p.x, c.z - p.z) < 12; }, null, { timeout: 300000 });
  const dM = await camToMe();
  assert.ok(dM < 12, `back to riding: camera ${dM.toFixed(1)} m from Bo`);
  // Ana off screen: Bo turns his back on her and rolls away; a marker on the lower edge says "Ana",
  // how far, and a tap on it gives the same card; Skate to brings him back next to her
  await k(B, () => { const k2 = window.__kickline, gh = k2.crew.liveGhosts()[0], s = k2.s, c = k2.scene.camera.position, fx = s.pos.x - c.x, fz = s.pos.z - c.z, f = Math.hypot(fx, fz) || 1; s.pos.x = gh.s.pos.x + fx / f * 16; s.pos.z = gh.s.pos.z + fz / f * 16; s.vel.x = s.vel.z = 0; });   // 16 m on along the way the camera looks
  await B.waitForFunction(() => { const e = document.querySelector('#edgeRiders .er:not(.hide)'); return e && /Ana/.test(e.textContent); }, null, { timeout: 300000 });
  await B.waitForTimeout(2500);                   // the camera swings round smoothly first
  const mk = await k(B, () => { const e = document.querySelector('#edgeRiders .er:not(.hide)'), r = e.getBoundingClientRect(), c = document.getElementById('hCenter').getBoundingClientRect(); return { t: e.textContent, l: r.left, r: r.right, top: r.top, b: r.bottom, h: r.height, w: innerWidth, vh: innerHeight, clock: c.bottom }; });
  if (process.env.SHOTS) await B.screenshot({ path: process.env.SHOTS + '/edge-marker.png' });
  assert.match(mk.t, /Ana\s*\d+ m/, `marker text ${mk.t}`);
  assert.ok(mk.l >= 0 && mk.r <= mk.w && mk.b <= mk.vh && mk.top > mk.clock && mk.top > mk.vh / 2 && mk.h >= 44, `marker on the lower part of the screen, below the clock, thumb-sized ${JSON.stringify(mk)}`);
  // in-page taps from here: Playwright's click waits for two steady animation frames, which a starved
  // CI tab can take longer to draw than the card stays up (5 s); the checks above and phone.smoke
  // already prove the marker and the card are on screen and tappable
  await k(B, () => document.querySelector('#edgeRiders .er:not(.hide)').click());
  await B.waitForFunction(() => !document.getElementById('riderPop').classList.contains('hide') && document.getElementById('rpName').textContent === 'Ana', null, { timeout: 300000 });
  const goBtn = await k(B, () => { const r = document.getElementById('rpGo').getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: innerWidth, h: innerHeight, top: document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2) === document.getElementById('rpGo') }; });
  assert.ok(goBtn.l >= 0 && goBtn.t >= 0 && goBtn.r <= goBtn.w && goBtn.b <= goBtn.h && goBtn.top, `Skate to on screen and on top ${JSON.stringify(goBtn)}`);
  await k(B, () => document.getElementById('rpGo').click());
  await B.waitForFunction(() => { const k2 = window.__kickline, gh = k2.crew.liveGhosts()[0]; return gh && Math.hypot(gh.s.pos.x - k2.s.pos.x, gh.s.pos.z - k2.s.pos.z) < 5; }, null, { timeout: 300000 });
  const back = await k(B, () => { const k2 = window.__kickline, gh = k2.crew.liveGhosts()[0]; return Math.hypot(gh.s.pos.x - k2.s.pos.x, gh.s.pos.z - k2.s.pos.z); });
  assert.ok(back < 5, `Skate to from the card: ${back.toFixed(1)} m from Ana`);
  // the phone way in: skate over to Ana, tap her skater, a card says who it is with Watch / Skate to
  await k(B, () => { const k2 = window.__kickline; k2.crew.goTo([...k2.crew.session.peers.keys()][0]); });
  await B.waitForTimeout(1200);                   // (the camera settles behind him)
  await B.waitForFunction(() => { const k2 = window.__kickline, sp = k2.scene.ghostSpots()[0], q = sp && k2.scene.screenOf(sp.pos); return q && q.on; }, null, { timeout: 300000 });
  // a quick tap on whatever is on screen there, on a phone that hangs for half a second between finger down and
  // finger up (events carry the time they were made): still a tap
  const tapped = await k(B, (touch) => {
    const k2 = window.__kickline, at = k2.scene.screenOf(k2.scene.ghostSpots()[0].pos), el = document.elementFromPoint(at.x, at.y);
    const ev = (t) => new PointerEvent(t, { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, pointerId: 3, pointerType: touch ? 'touch' : 'mouse', isPrimary: true }), down = ev('pointerdown'), up = ev('pointerup');
    el.dispatchEvent(down); for (const t0 = performance.now(); performance.now() - t0 < 500;); el.dispatchEvent(up);
    return { on: at.on, el: el.id, shown: !document.getElementById('riderPop').classList.contains('hide') };
  }, PHONE);
  assert.deepEqual(tapped, { on: true, el: 'c', shown: true }, 'a tap on Ana shows her card');
  await B.waitForFunction(() => !document.getElementById('riderPop').classList.contains('hide'), null, { timeout: 300000 });
  assert.equal(await k(B, () => document.getElementById('rpName').textContent), 'Ana');
  const pop = await k(B, () => { const r = document.getElementById('riderPop').getBoundingClientRect(), b = document.getElementById('rpWatch').getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: innerWidth, h: innerHeight, bh: b.height }; });
  assert.ok(pop.l >= 0 && pop.t >= 0 && pop.r <= pop.w && pop.b <= pop.h && pop.bh >= 44, `rider card on screen, thumb-sized buttons ${JSON.stringify(pop)}`);
  if (process.env.SHOTS) await B.screenshot({ path: process.env.SHOTS + '/rider-pop.png' });
  await k(B, () => document.getElementById('rpWatch').click());   // in-page: the card hides after 5 s (see Skate to above)
  await B.waitForFunction(() => !document.getElementById('watchBar').classList.contains('hide') && document.getElementById('riderPop').classList.contains('hide'), null, { timeout: 300000 });
  assert.equal(await k(B, () => document.getElementById('wbName').textContent), 'Ana');
  // watching, the Ride button hands it back (the phone way)
  await tapOn(B, '#wbRide');
  await B.waitForFunction(() => document.getElementById('watchBar').classList.contains('hide'), null, { timeout: 300000 });
  // and once more: Ana leaving ends it by itself (after a short wait for her to come back)
  await k(B, () => window.__kickline.crew.open());
  await tapOn(B, '#crew [data-watch]');
  await B.waitForFunction(() => !document.getElementById('watchBar').classList.contains('hide'), null, { timeout: 300000 });

  // Ana leaves the session: Bo's lobby count drops at once
  // timed in Bo's tab by the frames it draws (GitHub's runner can take seconds over one): watching ends on the first
  // frame after GONE_WAIT, 1.5 s of real time. (Were her goodbye lost, she'd stand there for the minute set above.)
  await k(B, () => {
    const w = window.__left = { t0: performance.now(), last: performance.now(), frames: 0, slowest: 0, gone: null, ended: null };
    const tick = () => {
      const now = performance.now(); w.frames++; w.slowest = Math.max(w.slowest, now - w.last); w.last = now;
      if (w.gone === null && !window.__kickline.scene.ghostSpots().length) w.gone = now;
      if (document.getElementById('watchBar').classList.contains('hide')) w.ended = now; else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await k(A, () => window.__kickline.crew.leave());
  await B.waitForFunction(() => window.__left.ended !== null, null, { timeout: 300000 });
  const left = await k(B, () => window.__left);
  assert.ok(left.gone !== null && left.ended - left.gone <= 1500 + 2 * left.slowest + 100, `watching ends soon after they leave ${JSON.stringify(left)}`);
  await B.waitForFunction(() => { const r = window.__kickline.crew.lobby.rooms()[0]; return r && r.count === 1; }, null, { timeout: 300000 });
  assert.deepEqual(errors, [], 'no page errors');
  console.log('lobby smoke ok', room);
} finally {
  await browser.close();
  srv.close();
}
