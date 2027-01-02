// Tricks off the end of your thumb, in the real game: on two phones a thumb holds OLLIE, the names stand round it (none cut, none on another), change as it pulls back,
// and the way it is flicked is the trick that lands; let go as ever it is an ollie, and switched off a flick is one too. Then the same on a gamepad's right stick.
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
const origin = `http://127.0.0.1:${srv.address().port}`, T = { timeout: 300000, polling: 30 };
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), shot = process.env.FLICK_SHOT;
try {
  const go = async (name, w, h, pad) => {
    const errors = [], ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(!pad && { isMobile: true, hasTouch: true }) }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.setDefaultTimeout(300000);
    await page.addInitScript((pad) => {
      if (!localStorage.getItem('kickline.settings')) { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, coached: true, shadows: false, traffic: false, sound: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tut', '{"done":true}'); }
      if (pad) { const P = window.__pad = { id: 'Xbox', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [P]; }
    }, pad);
    await page.goto(`${origin}/index.html?app=android#harbor-plaza`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s.grounded, null, T);
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); const r = document.documentElement.style; if (innerWidth > innerHeight) r.setProperty('--sar', '30px'); r.setProperty('--sab', '20px'); });
    // what was landed last: from the combo's own list
    const fresh = () => page.evaluate(() => { const k = window.__kickline; k.combo.tick(99, true); window.__had = k.combo.tricks.length; window.__names = []; if (!window.__tap) { window.__tap = true; const add = k.combo.add.bind(k.combo); k.combo.add = (q, ...a) => { window.__names.push(q.name); return add(q, ...a); }; } k.s.vel.x = Math.sin(k.s.yaw) * 3; k.s.vel.z = Math.cos(k.s.yaw) * 3; });
    const landed = () => page.waitForFunction(() => window.__names.length && window.__kickline.s.grounded && window.__names, null, T).then((q) => q.jsonValue());
    const frames = (n) => page.evaluate((n) => new Promise((ok) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : ok()); f(); }), n);
    const names = () => page.evaluate(() => { const on = document.querySelector('#flk.on'); if (!on) return null; const R = [...on.children].map((e) => [e.textContent, e.getBoundingClientRect()]), bad = []; R.forEach(([n, r], i) => { if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push(`${n} cut`); for (const [m, q] of R.slice(i + 1)) if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 0.5 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 0.5) bad.push(`${n} on ${m}`); }); return { list: R.map((q) => q[0]), bad }; });
    const back = () => page.evaluate(() => { const k = window.__kickline; if (k.s.bail > 0) k.s.bail = 0.01; });
    if (!pad) {
      const C = await page.evaluate(() => { const r = document.querySelector('#tbtns [data-k=ollie]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), cdp = await ctx.newCDPSession(page), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      const flick = async (pull, way, look) => {
        await back(); await fresh(); let [x, y] = C; await touch('touchStart', x, y); if (pull) for (let i = 1; i <= 4; i++) { await touch('touchMove', x + (pull[0] * i) / 4, y - (pull[1] * i) / 4); await page.waitForTimeout(60); } if (pull) { x += pull[0]; y -= pull[1]; await page.waitForTimeout(80); await touch('touchMove', x + 1, y); }
        await page.waitForFunction(() => window.__kickline.s.charge > 0.25, null, T); await page.waitForTimeout(300); await frames(2); let at = null; if (look) { await page.waitForFunction(() => document.querySelector('#flk.on'), null, T); at = await names(); assert.deepEqual(at.bad, [], `${name}: ${at.list}`); if (shot) await page.screenshot({ path: `${shot}/flick-${name}-${look}.png` }); }
        // (sent one on another's heels, as a finger does it: waiting for each to be seen took a slow browser a second)
        const q = []; if (way) for (let i = 1; i <= 5; i++) q.push(touch('touchMove', x + way[0] * 15 * i, y - way[1] * 15 * i)); q.push(touch('touchEnd')); await Promise.all(q); return [(await landed()).join(' '), at && at.list];
      };
      let [did, list] = await flick(null, [-0.7, 0.7], 'plain'); assert.match(did, /Kickflip/); assert.deepEqual([...list].sort(), ['FS Shove-it', 'Heelflip', 'Kickflip', 'Ollie', 'Pop Shove-it']);
      [did, list] = await flick([-34, -18], [0.8, 0.8], 'pulled'); assert.match(did, /Tre Flip/, `${list}`); assert.ok(list.includes('Tre Flip') && list.includes('Hardflip'), `${list}`);
      [did] = await flick(null, null); assert.doesNotMatch(did, /flip|shove/i, 'let go as ever'); assert.match(did, /Ollie|Air|cm|Gap|Down/i);
      await page.waitForFunction(() => !document.querySelector('#flk.on'), null, T);
      await page.evaluate(() => { const i = document.getElementById('sFlick'); i.checked = false; i.dispatchEvent(new Event('input')); }); [did] = await flick(null, [-0.7, 0.7]); assert.doesNotMatch(did, /flip/i, 'switched off');
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('kickline.settings')).flick), false, 'kept');
    } else {
      const put = (x, y) => page.evaluate(([x, y]) => { window.__pad.axes[2] = x; window.__pad.axes[3] = -y; }, [x, y]); await page.evaluate(() => { window.__pad.axes[0] = 0.9; }); await page.waitForFunction(() => document.body.classList.contains('pad'), null, T); await page.evaluate(() => { window.__pad.axes[0] = 0; });
      // as it comes the stick looks around
      await fresh(); await put(0, -1); await frames(8); assert.equal(await page.evaluate(() => window.__kickline.s.charge), 0, 'it looks, and does not crouch'); await put(0, 0);
      await page.evaluate(() => { const i = document.getElementById('sStick'); i.checked = true; i.dispatchEvent(new Event('input')); });
      const fling = async (from, to, look) => { await back(); await fresh(); await put(...from); await page.waitForFunction(() => window.__kickline.s.charge > 0.25, null, T); let at = null; if (look) { await page.waitForFunction(() => document.querySelector('#flk.on'), null, T); at = await names(); assert.deepEqual(at.bad, [], `${at.list}`); if (shot) await page.screenshot({ path: `${shot}/flick-${name}.png` }); } await put(...to); await frames(4); await put(0, 0); return (await landed()).join(' '); };
      assert.match(await fling([0, -1], [-0.7, 0.7], true), /Kickflip/); assert.match(await fling([-0.72, -0.69], [0.7, 0.7]), /Tre Flip/); assert.match(await fling([0, 1], [0.7, -0.7]), /Nollie.*Heelflip|Heelflip/);
    }
    // a fall: the body goes down by itself (tumble.js, fetched once the place stands), and you stand on your board again after it
    await back(); await fresh(); const low = () => page.evaluate(() => { const T = window.__kickline.scene.skater.fallen(); return T ? T.p[13] - window.__kickline.s.pos.y : 9; });
    await page.waitForFunction(() => { const K = window.__kickline, s = K.s; if (K.scene.skater.fallen()) return true; if (!(s.bail > 0)) s.bail = 1.5; return false; }, null, T);
    await page.evaluate(() => { window.__kickline.s.bail = 1.5; }); let least = 9; for (let i = 0; i < 400 && least > 0.6; i++) { least = Math.min(least, await low()); await frames(1); } assert.ok(least < 0.6, `the head comes down to ${least.toFixed(2)} m`);
    await page.waitForFunction(() => !(window.__kickline.s.bail > 0) && !window.__kickline.scene.skater.fallen(), null, T);
    assert.deepEqual(errors, [], name); await ctx.close(); console.log(name, 'ok');
  };
  const all = { portrait: [390, 844], landscape: [844, 390], gamepad: [1280, 720, true] }, only = process.env.FLICK_ONLY; for (const [n, a] of Object.entries(all)) if (!only || only === n) await go(n, ...a);
} finally { await browser.close(); srv.close(); }
