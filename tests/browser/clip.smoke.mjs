// Save a replay as a video, in the real game on a phone's screen: skate a trick, open the replay, film it, and look at the
// file that comes out: its length, its shape, that it moves, that the trick is written on it, and that Save and Share hand
// all of it to the app. Then a photo goes the same way.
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`, T = { timeout: 300000, polling: 50 };
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  for (const [name, w, h] of [['portrait', 412, 915], ['landscape', 915, 412]]) {
    const errors = [], page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    page.on('pageerror', (e) => errors.push(e.stack || e.message)); await page.route('**/*', (rt) => (/^blob:|^data:/.test(rt.request().url()) || rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
    await page.addInitScript(() => {
      localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 3, autoRes: false, coached: true, shadows: false, traffic: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}');
      window.sent = []; window.KicklineApp = { version: () => 't', update: () => '', updateInfo: () => '{}', checkNow() {}, installNow() {}, playing() {}, lastExit: () => 'other', insets: () => '{"t":0,"r":0,"b":0,"l":0}', mediaBegin: (n, t) => { sent.push({ n, t, size: 0 }); return sent.length; }, mediaChunk: (id, b) => { sent[id - 1].size += atob(b).length; return true; }, mediaEnd: (id, share) => { sent[id - 1].share = share; return true; } };
    });
    await page.goto(`${origin}/index.html?app=android#harbor-plaza`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s.grounded, null, T);
    // a card and the button that replays a trick show at the same moment (both follow a landed trick): one never lies on the other, nor on the thumb stick
    const apart = await page.evaluate(async () => {
      const el = document.getElementById('unlock'), chip = document.getElementById('clipChip'), was = [el.className, el.innerHTML, el.style.transition]; el.style.transition = 'none';
      el.innerHTML = '<small>Level up</small><b>Level 2</b><span>New gear may be waiting in your Locker</span>'; el.className = 'show level'; chip.classList.remove('hide');
      const a = el.getBoundingClientRect(), b = chip.getBoundingClientRect(), out = { w: a.width, x: Math.min(a.right, b.right) - Math.max(a.left, b.left), y: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) };
      chip.classList.add('hide'); [el.className, el.innerHTML, el.style.transition] = was; return out;
    });
    assert.ok(apart.w > 100 && Math.min(apart.x, apart.y) <= -4, `${name}: card and button apart ${JSON.stringify(apart)}`);
    if (name === 'portrait') {
      // the first grind earns a card: it waits for the end of the grind, and even then it stands clear of the bar (they had one place on an upright phone once)
      const both = await page.evaluate(async () => {
        const K = window.__kickline, s = K.s, el = document.getElementById('unlock'), bar = document.getElementById('bal'), box = (e) => e.getBoundingClientRect(), far = (r) => Math.hypot(...[0, 1, 2].map((i) => r.pts[1][i] - r.pts[0][i]));
        const r = K.world.rails.filter((q) => !q.loop).sort((x, y) => far(y) - far(x))[0], a = r.pts[0], out = { ground: 0, clash: 0, waited: 0, over: false, text: '' }; K.combo.reset();
        const hold = () => { Object.assign(s, { grounded: false, air: null, manual: null, bail: 0, pos: { x: a[0], y: a[1], z: a[2] } }); s.grind = { rail: r, seg: 0, t: 0.02, sgn: 1, speed: 1, bal: 0, time: 0, kind: 'straight', name: '50-50 Grind', pts: 250 }; };
        hold(); K.prog.add('grinds'); const t0 = performance.now(); let end = 0;
        while (performance.now() - t0 < 240000) {
          await new Promise((ok) => setTimeout(ok, 60)); const on = !bar.classList.contains('hide'), up = el.classList.contains('show');
          if (on) { out.ground++; if (up) { out.clash++; } const x = box(el), y = box(bar); if (x.bottom > y.top && x.top < y.bottom) out.over = true; }
          if (!end) { if (!s.grind) hold(); s.grind.bal = 0; s.grind.t = 0.3; }
          if (!end && out.ground >= 25 && K.prog.has('grind-1') && performance.now() - t0 > 3000) { end = 1; out.waited = 1; Object.assign(s, { grind: null, grounded: true, pos: { x: 0, y: K.world.height(0, 60), z: 60 }, vel: { x: 0, y: 0, z: 0 } }); }
          if (end && !on && up) { out.text = el.innerText; break; }
        }
        return out;
      });
      assert.ok(both.waited && !both.over, `a card earned in the grind, card and bar each in a place of their own: ${JSON.stringify(both)}`); assert.equal(both.clash, 0, `no card over the bar: ${JSON.stringify(both)}`); assert.match(both.text, /achievement|level|gear/i); console.log('cards wait', JSON.stringify(both));
    }
    // a kickflip on the open flat, on the buttons (again if it is missed: a busy machine draws a few pictures a second)
    await page.evaluate(() => { const K = window.__kickline, s = K.s, b = (k, t) => document.querySelector(`#tbtns [data-k=${k}]`).dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 7 })); let k = 0, at = 0; const start = () => { Object.assign(s, { pos: { x: 0, y: K.world.height(0, 60), z: 60 }, yaw: 0, vel: { x: 0, y: 0, z: 6 } }); k = 0; at = K.g.time; }; start(); const go = () => { if (K.combo.score > 0) return; if (K.g.time - at > 5 && !(s.bail > 0)) { b('ollie', 'pointerup'); start(); } if (k === 0 && K.g.time - at > 0.8) { b('ollie', 'pointerdown'); k = 1; } else if (k === 1 && s.charge > 0.9) { b('ollie', 'pointerup'); k = 2; } else if (k === 2 && s.air) { b('flip', 'pointerdown'); b('flip', 'pointerup'); k = 3; } requestAnimationFrame(go); }; go(); });
    await page.waitForFunction(() => window.__kickline.combo.score > 0, null, T); const trick = await page.evaluate(() => { const f = window.__kickline.combo.feed[0]; return { label: f.label, value: f.value }; }); assert.match(trick.label, /Kickflip/);
    if (name === 'portrait') await page.evaluate(() => document.getElementById('tReplay').click());
    else {
      // a line worth seeing again offers its replay by itself, in a free corner, for a few seconds
      assert.equal(await page.evaluate(() => !!document.getElementById('clipChip').offsetParent), false, 'one kickflip is not that');
      await page.evaluate(() => { const c = window.__kickline.combo; for (const n of ['Tre Flip', 'Manual', 'Handstand']) c.add({ name: n, points: 900 }); }); await page.waitForFunction(() => document.getElementById('clipChip').offsetParent, null, T);
      const lap = await page.evaluate(() => { const c = document.getElementById('clipChip').getBoundingClientRect(); return [['h', c.height >= 44 && c.left >= 0 && c.bottom <= innerHeight], ...['#stick', '#tbtns', '#tools', '#hud .tl', '#hud .tr', '#unlock'].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [q, r.right <= c.left || r.left >= c.right || r.bottom <= c.top || r.top >= c.bottom]; })].filter((q) => !q[1]); }); assert.deepEqual(lap, []); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/clip-chip.png` });
      await page.evaluate(() => document.getElementById('clipChip').click());
    }
    await page.waitForFunction(() => window.__kickline.g.replay && document.getElementById('rSave').offsetParent, null, T);
    const box = await page.evaluate(() => { const r = document.getElementById('rSave').getBoundingClientRect(), t = document.getElementById('rTag').getBoundingClientRect(); return { l: r.left, r: innerWidth - r.right, b: innerHeight - r.bottom, h: r.height, apart: r.left > t.right || r.bottom < t.top || r.top > t.bottom, top: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).id }; });
    // at any size it lies clear of the tools, which stay up while a replay plays (it covered three of them at 1280 by 800)
    for (const [width, height, touch] of [[1280, 800, false], [1024, 700, false], [w, h, true]]) { await page.setViewportSize({ width, height }); await page.evaluate((on) => document.body.classList.toggle('touch', on), touch); const under = await page.evaluate(() => { const e = document.getElementById('rSave'), a = e.getBoundingClientRect(); return [...document.querySelectorAll('button')].filter((b) => b !== e && b.offsetParent && getComputedStyle(b).visibility !== 'hidden').filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.x < a.right && r.right > a.x && r.y < a.bottom && r.bottom > a.y; }).map((b) => b.id); }); assert.deepEqual(under, [], width + ' wide'); }
    // (the picture follows the window a frame later: what is filmed is the size it has when you tap)
    await page.waitForFunction((r) => { const c = window.__kickline.scene.renderer.domElement; return innerWidth / innerHeight < 1 === r < 1 && Math.abs(c.width / c.height / r - 1) < 0.02; }, w / h, T);
    assert.ok(box.l > 8 && box.r > 8 && box.b > 8 && box.h >= 44 && box.apart && box.top === 'rSave', JSON.stringify(box));
    if (name === 'portrait') {      // the words beside it wrap on the narrowest phone too
      await page.setViewportSize({ width: 360, height: 740 });
      const gap = await page.evaluate(() => document.getElementById('rSave').getBoundingClientRect().left - document.getElementById('rTag').getBoundingClientRect().right); assert.ok(gap > 4, `${gap} px between the replay's words and Save video`);
      await page.setViewportSize({ width: w, height: h });
    }
    const long = await page.evaluate(() => { const f = window.__kickline.g.replay.f; return f.at(-1).t - f[0].t; }), t0 = Date.now(); await page.evaluate(() => document.getElementById('rSave').click()); await page.waitForFunction(() => document.body.classList.contains('filming')); if (process.env.SHOTS) { await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.SHOTS}/clip-film-${name}.png` }); }
    await page.waitForFunction(() => !document.getElementById('clip').classList.contains('hide'), null, { timeout: 300000 }); const took = (Date.now() - t0) / 1000;
    const v = await page.evaluate(async () => {
      const el = document.getElementById('clipV'); el.pause(); el.loop = false; el.muted = true; if (el.readyState < 1) await new Promise((ok) => { el.onloadedmetadata = ok; });
      if (!Number.isFinite(el.duration)) { el.currentTime = 1e6; await new Promise((ok) => { el.onseeked = ok; }); }                 // (WebM out of a recorder does not say how long it is until it has been to its end)
      const D = Number.isFinite(el.duration) ? el.duration : el.currentTime, cv = document.createElement('canvas'), W = cv.width = el.videoWidth, H = cv.height = el.videoHeight, x = cv.getContext('2d'), P = [];
      for (const k of [0.25, 0.6, 0.97]) { el.currentTime = D * k; await new Promise((ok) => { el.onseeked = ok; }); x.drawImage(el, 0, 0); P.push(x.getImageData(0, 0, W, H).data); if (k === 0.97) window.shot = cv.toDataURL('image/jpeg'); }
      const lime = (d, y0, y1) => { let n = 0; for (let y = Math.floor(H * y0); y < H * y1; y++) for (let q = 0; q < W; q++) { const i = (y * W + q) * 4; if (d[i] > 150 && d[i + 1] > 200 && d[i + 2] < 110) n++; } return n; }, mean = (d) => { let s = 0; for (let i = 0; i < d.length; i += 40) s += d[i]; return s / (d.length / 40); };
      let moved = 0; for (let i = 0; i < P[0].length; i += 40) if (Math.abs(P[0][i] - P[1][i]) > 12) moved++; return { D, W, H, bright: P.map(mean), moved: moved / (P[0].length / 40), mark: lime(P[2], 0.9, 1), total: lime(P[2], 0.1, 0.45) };
    });
    if (process.env.SHOTS) { const { writeFile } = await import('node:fs/promises'); await writeFile(`${process.env.SHOTS}/clip-${name}.jpg`, Buffer.from((await page.evaluate(() => window.shot)).split(',')[1], 'base64')); await page.screenshot({ path: `${process.env.SHOTS}/clip-card-${name}.png` }); }
    assert.ok(Math.abs(v.W / v.H / (w / h) - 1) < 0.02 && Math.max(v.W, v.H) >= 900, `${v.W}x${v.H}`); assert.ok(v.D > long * 0.9 && v.D < took + 1, `${v.D} s of video for a ${long} s line filmed in ${took} s`); assert.ok(v.bright.every((b) => b > 30), 'a picture, not black'); assert.ok(v.moved > 0.15, `it moves: ${v.moved}`); assert.ok(v.mark > 60, `the mark: ${v.mark}`); assert.ok(v.total > 60, `the total on it at the end: ${v.total}`);
    const card = await page.evaluate(() => { const g = document.querySelector('#clip .glass').getBoundingClientRect(); return { in: g.top >= 0 && g.bottom <= innerHeight && g.left >= 0 && g.right <= innerWidth, words: [...document.querySelectorAll('#clip .row .btn')].filter((b) => b.offsetParent).map((b) => b.textContent), rows: [...document.querySelectorAll('#clip .row .btn')].every((b) => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; }) }; });
    assert.deepEqual(card, { in: true, words: ['Share', 'Save', 'Close'], rows: true });
    await page.waitForFunction(() => document.querySelector('#clip [data-out=save]').onclick); for (const how of ['save', 'share']) { await page.evaluate((k) => document.querySelector(`#clip [data-out=${k}]`).click(), how); await page.waitForFunction((k) => window.sent.some((q) => q.share === (k === 'share')), how, T); }
    const out = await page.evaluate(async () => ({ sent, size: (await (await fetch(document.getElementById('clipV').src)).blob()).size })); for (const q of out.sent) { assert.equal(q.size, out.size); assert.match(q.n, /^kickline-[a-z-]+-\d{8}-\d{6}\.(mp4|webm)$/); assert.match(q.t, /^video\/(mp4|webm)$/); }
    await page.evaluate(() => { document.querySelector('#clip [data-close]').click(); window.sent.length = 0; document.getElementById('tPhoto').click(); }); await page.waitForFunction(() => { const b = document.querySelector('#photo [data-out=save]'); return b.onclick && !document.querySelector('#photo [data-out=share]').classList.contains('hide'); }, null, T);
    await page.evaluate(() => document.querySelector('#photo [data-out=save]').click()); await page.waitForFunction(() => window.sent[0] && window.sent[0].share === false, null, T); const ph = await page.evaluate(() => window.sent[0]); assert.ok(ph.size > 5000 && ph.t === 'image/jpeg' && /\.jpg$/.test(ph.n), JSON.stringify(ph));
    // and back to skating: nothing is still filming, playing or in the way
    await page.evaluate(() => document.querySelector('#photo [data-close]').click()); assert.deepEqual(await page.evaluate(() => [document.getElementById('clipV').paused, document.body.classList.contains('filming'), document.body.classList.contains('replaying'), !!document.getElementById('rSave').offsetParent, !!window.__kickline.g.replay]), [true, false, false, false, false]);
    assert.deepEqual(errors, []); console.log(`${name} ok`, JSON.stringify({ secs: +v.D.toFixed(1), size: out.size, w: v.W, h: v.H })); await page.close();
  }
  console.log('clip smoke ok');
} finally { await browser.close(); srv.close(); }
