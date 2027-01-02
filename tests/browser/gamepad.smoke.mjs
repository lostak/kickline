// A gamepad in the real game, on a desktop and on a phone: it rides, flips, marks and returns, walks, looks round; its buttons go through the menus and the hints
// name them; it shakes as hard as you land; and the keyboard (or a finger) takes over again the moment it is used. The gamepad itself is a stand-in the browser
// is told about: what a button sends is the browser's own standard.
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
const shot = process.env.PAD_SHOT;
try {
  const go = async (name, w, h, touch, id) => {
    const errors = [], ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.setDefaultTimeout(300000);
    await page.addInitScript((id) => {
      const P = window.__pad = { id, connected: false, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), felt: [], vibrationActuator: { playEffect: (k, o) => { P.felt.push(o); return Promise.resolve('complete'); } } }; navigator.getGamepads = () => [null, P.connected ? P : null];
      if (localStorage.getItem('kickline.settings')) return; localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, coached: true, shadows: false, traffic: false, sound: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}');
    }, id);
    const until = (f, a) => page.waitForFunction(f, a, T), put = (i, on) => page.evaluate(([i, on]) => { const b = window.__pad.buttons[i]; b.pressed = on; b.value = on ? 1 : 0; }, [i, on]), frames = (n = 2) => page.evaluate((n) => new Promise((ok) => { const f = () => (n-- ? requestAnimationFrame(f) : ok()); f(); }), n);
    const tap = async (i) => { await put(i, true); await frames(3); await put(i, false); await frames(3); }, stick = async (x, y, k = 0) => { await page.evaluate(([x, y, k]) => { window.__pad.axes[k] = x; window.__pad.axes[k + 1] = y; }, [x, y, k]); await frames(2); }, open = () => page.evaluate(() => (document.querySelector('.modal:not(.hide)') || {}).id || ''), k = (f) => page.evaluate(f);
    await page.goto(`${origin}/index.html?app=android#harbor-plaza`, { timeout: 180000 }); await until(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s.grounded); const touchNow = () => k(() => getComputedStyle(document.getElementById('touch')).visibility === 'visible' && !document.getElementById('touch').classList.contains('hide'));
    assert.equal(await k(() => window.__kickline.padOn), false); await k(() => { window.__pad.connected = true; }); await frames(4); assert.equal(await k(() => window.__kickline.padOn), false, 'lying there it changes nothing'); assert.equal(await touchNow(), touch);
    // it rides, and every hint names it
    await stick(0, -1); await until(() => Math.hypot(window.__kickline.s.vel.x, window.__kickline.s.vel.z) > 3); await stick(0, 0); assert.equal(await k(() => window.__kickline.padOn), true); assert.equal(await touchNow(), false, 'the buttons on the glass are gone'); assert.equal(await k(() => document.querySelector('#tBack kbd').textContent), 'D-pad up');
    // ollie, flip, land: felt in the hands
    await put(0, true); await until(() => window.__kickline.s.charge > 0.5); await put(0, false); await until(() => window.__kickline.s.air); await tap(2); await until(() => window.__kickline.s.grounded && window.__pad.felt.length >= 3); const felt = await k(() => window.__pad.felt); assert.ok(felt[0].strongMagnitude < Math.max(...felt.map((q) => q.strongMagnitude)), JSON.stringify(felt)); assert.equal(await k(() => window.__kickline.prog.d.book.Kickflip), 1, 'a kickflip');
    // mark, ride on, return; the camera; on foot and back
    await until(() => window.__kickline.s.grounded && !(window.__kickline.s.bail > 0)); await tap(13); const at = await k(() => ({ ...window.__kickline.g.check })); await stick(0.6, -1); await until((a) => Math.hypot(window.__kickline.s.pos.x - a.x, window.__kickline.s.pos.z - a.z) > 4, at); await stick(0, 0); await tap(12); await until((a) => Math.hypot(window.__kickline.s.pos.x - a.x, window.__kickline.s.pos.z - a.z) < 1.5, at);
    const cam = await k(() => window.__kickline.g.camMode); await tap(11); assert.notEqual(await k(() => window.__kickline.g.camMode), cam); await tap(11); await tap(11); await tap(11); await until(() => window.__kickline.s.grounded); await tap(15); await until(() => window.__kickline.s.walk); await tap(15); await until(() => !window.__kickline.s.walk);
    // the other stick looks round, and lets go again
    const side = () => { const c = window.__kickline.scene.camera.position, s = window.__kickline.s, f = window.__kickline.chase.dir; return -((c.x - s.pos.x) * f.x + (c.z - s.pos.z) * f.z); }, lies = (a, b) => page.waitForFunction(([f, a, b]) => { const v = (0, eval)(`(${f})`)(); return v > a && v < b; }, [String(side), a, b], T); await lies(2, 9); await stick(1, 0, 2); await lies(-9, 0); await stick(0, 0, 2); await lies(2, 9); await stick(0, 0, 2);
    // the menus: Controls, down to a button, press it, and back; what is chosen can be seen
    await tap(9); assert.equal(await open(), 'help'); assert.match(await page.textContent('#keyList'), /stick upPush/); const seen = []; for (let n = 0; n < 12; n++) { await tap(13); const q = await k(() => { const a = document.activeElement, r = a.getBoundingClientRect(), g = document.querySelector('#help .glass').getBoundingClientRect(); return [a.id || a.textContent, r.top >= g.top - 1 && r.bottom <= g.bottom + 1, getComputedStyle(a).outlineStyle]; }); assert.deepEqual(q.slice(1), [true, 'solid'], JSON.stringify(q)); if (!seen.includes(q[0])) seen.push(q[0]); }
    for (let n = 0; n < 6; n++) { await tap(15); const q = await k(() => document.activeElement.id || document.activeElement.textContent); if (!seen.includes(q)) seen.push(q); } if (shot) await page.screenshot({ path: `${shot}/${name}-help.png` }); assert.ok(seen.length >= 2, JSON.stringify(seen));
    await k(() => document.getElementById('hSet').focus()); await tap(0); assert.equal(await open(), 'settings'); await k(() => document.getElementById('sFov').focus()); const fov = await k(() => Number(document.getElementById('sFov').value)); await tap(15); assert.ok(await k(() => Number(document.getElementById('sFov').value)) > fov); await k(() => document.getElementById('sBuzz').focus()); const on = await k(() => document.getElementById('sBuzz').checked); await tap(0); assert.equal(await k(() => document.getElementById('sBuzz').checked), !on); await tap(0);
    await put(1, true); await frames(3); assert.equal(await open(), '', 'B closes it'); assert.equal(await k(() => window.__kickline.combo.label || ''), '', 'and does no trick'); await put(1, false); await frames(3);
    if (shot) await page.screenshot({ path: `${shot}/${name}-game.png` });
    // the keyboard, or a finger, takes over at once
    if (touch) { const c = await ctx.newCDPSession(page); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: w / 2, y: h * 0.4 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else await page.keyboard.press('Comma');
    await until(() => !window.__kickline.padOn); assert.equal(await touchNow(), touch); if (!touch) assert.equal(await k(() => document.querySelector('#tBack kbd').textContent), 'V'); await stick(0, -1); await until(() => window.__kickline.padOn); await stick(0, 0); await k(() => { window.__pad.connected = false; }); await until(() => !window.__kickline.padOn);
    assert.deepEqual(errors, [], name); await ctx.close(); console.log(name, 'ok');
  };
  await Promise.all([go('desktop', 1280, 760, false, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)'), go('phone', 800, 360, true, 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')]);
  console.log('gamepad ok');
} finally { await browser.close(); srv.close(); }
