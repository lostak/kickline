// The skating round in the real game, on the keys: a kickflip down the plaza's five stairs is counted, named, paid and
// ticked off in the trick list; then a handplant on the quarter pipe.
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
const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const wait = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 300000, polling: 50 });
try {
  const errors = [], page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await page.addInitScript(() => localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 3, autoRes: false, coached: true, shadows: false, traffic: false })));
  await page.goto(`${origin}/index.html?app=android#harbor-plaza`, { timeout: 180000 });
  await wait(page, () => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.level.spot.id === 'harbor-plaza');
  // the keys are pressed from inside the page, by where the rider is: this machine draws a few frames a second
  await page.evaluate(() => {
    const K = window.K0 = window.__kickline; window.key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code === 'Space' ? ' ' : code.slice(-1).toLowerCase(), bubbles: true }));
    window.put = (x, z, yaw, v) => { const s = K.s; K.combo.reset(); Object.assign(s, { grounded: true, air: null, grind: null, manual: null, lip: null, bail: 0, flip: null, yaw, pos: { x, y: K.world.height(x, z), z }, vel: { x: Math.sin(yaw) * v, y: 0, z: Math.cos(yaw) * v } }); };
    window.drive = (f) => { const go = () => { if (f(K.s) !== true) requestAnimationFrame(go); }; go(); };
  });
  // (a picture can be a meter of riding on a crowded machine, and the keys go once a picture. The jump works from x 18.2 to 20: if our own key came later than that, once more. A jump in time counts, however it ends)
  // (every word of it kept: over these stairs is a gap of its own, and its name comes right after)
  await page.evaluate(() => { const el = document.getElementById('toast'); window.told = []; new MutationObserver(() => window.told.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); });
  for (let n = 0; n < 6; n++) {
    await page.evaluate(() => { key('Space', false); put(14, -12, Math.PI / 2, 8); window.late = 0; key('Space', true); let up = false; drive((s) => { if (!up && s.pos.x > 18.2) { key('Space', false); up = true; } if (up && s.air) { late = s.pos.x; key('KeyJ', true); key('KeyJ', false); return true; } return s.pos.x > 40; }); });
    await wait(page, () => window.__kickline.combo.tricks.length >= 2 || window.__kickline.s.bail > 0 || window.__kickline.s.pos.x > 28);
    if (await page.evaluate(() => late > 0 && late < 20)) break;
  }
  await wait(page, () => /New trick/.test(window.told.join()) && /New gap: The Five/.test(window.told.join()));      // (both, one after the other)
  const A = await page.evaluate(() => { const k = window.__kickline; return { tricks: k.combo.tricks.map((t) => [t.name, t.points]), bail: k.s.bail, book: Object.keys(k.prog.d.book), stairs: k.prog.stat('bestStairs'), toast: window.told.join(' | ') }; });
  assert.ok(A.bail <= 0 && A.tricks.some(([n]) => /Kickflip/.test(n)) && A.tricks.some(([n, p]) => n === 'Down 5 stairs' && p === 480), JSON.stringify(A)); assert.ok(A.book.includes('Kickflip')); assert.equal(A.stairs, 5); assert.match(A.toast, /New trick: Kickflip/);
  const list = await page.evaluate(() => { const m = document.getElementById('moves'); m.classList.remove('hide'); const r = { count: document.getElementById('moveCount').textContent, got: [...document.querySelectorAll('#moveList li.got .nm b')].map((e) => e.textContent) }; return r; });
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/book.png` });
  assert.match(list.count, /^\d+ of 83 landed$/); assert.ok(list.got.includes('Kickflip') && !list.got.includes('Heelflip'), JSON.stringify(list)); await page.evaluate(() => document.getElementById('moves').classList.add('hide'));
  await page.evaluate(() => { put(10, 2, Math.PI / 2, 11.5); let on = false; drive((s) => { if (!on && s.air && s.air.vert && s.vel.y < 2.5) { key('KeyW', true); key('KeyA', true); key('KeyI', true); on = true; } return on; }); });
  await wait(page, () => window.__kickline.s.lip && window.__kickline.s.lip.t > 0.7); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/plant.png` });
  const B = await page.evaluate(() => { const k = window.__kickline, p = k.scene.skater.parts, V = k.scene.camera.position.clone(), y = (o) => o.getWorldPosition(V).y; const r = { lip: k.s.lip && k.s.lip.name, over: y(p.board) - y(p.legs[0].hip) }; for (const c of ['KeyI', 'KeyW', 'KeyA']) key(c, false); return r; });
  assert.equal(B.lip, 'Invert'); assert.ok(B.over > 0.05, `feet over your head: ${B.over}`); await wait(page, () => window.__kickline.combo.tricks.some((t) => t.name === 'Invert') || window.__kickline.combo.score > 0);
  await wait(page, () => window.__kickline.s.grounded); assert.ok((await page.evaluate(() => window.__kickline.s.bail)) <= 0, 'and rides away');
  // the city itself: a slappy on a street's curb, then off a building's wall with a foot
  await page.evaluate(async () => {
    const K = window.__kickline, W = K.world, { findCurb } = await import('/src/curb.js'); for (const c of ['KeyW', 'KeyA', 'KeyI']) key(c, false); let at = null;
    for (const r of K.level.town.roads) for (let i = 1; i < r.pts.length && !at; i++) { const p = r.pts[i - 1], q = r.pts[i], L = Math.hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / L, dz = (q.z - p.z) / L;
      for (let m = 16; m < L - 40 && !at; m += 5) { const x = p.x + dx * m - dz * (r.hw - 0.4), z = p.z + dz * m + dx * (r.hw - 0.4), c = Math.abs(x) < 200 && Math.abs(z) < 200 && findCurb((a, b) => W.height(a, b), { x, y: 0, z }, { x: dx * 7, y: 0, z: dz * 7 }); if (c && Math.hypot(c.pts.at(-1)[0] - x, c.pts.at(-1)[2] - z) > 25) at = [x, z, Math.atan2(dx, dz)]; } }
    put(...at, 7); let n = 0; drive(() => { if (++n === 2) key('KeyI', true); if (n === 3) key('KeyI', false); return n > 3; });
  });
  await wait(page, () => window.__kickline.s.grind && window.__kickline.s.grind.time > 0.3); const C = await page.evaluate(() => { const g = window.__kickline.s.grind; return { slappy: g.name, curb: g.rail.curb }; });
  assert.deepEqual(C, { slappy: 'Slappy 50-50 Grind', curb: true }); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/slappy.png` });
  await page.evaluate(() => {
    const K = window.__kickline, W = K.world, b = K.level.blocks.near.filter((q) => q.h > 8).find((q) => [1, 2, 3, 4, 5, 6].every((d) => [-1, 0, 1].every((e) => W.height(q.x + e, q.z + q.sz / 2 + d) < 0.01))), wall = b.z + b.sz / 2;
    window.key('Space', false); K.s.wallplant = null; put(b.x, wall + 5, Math.PI, 6.5); let k = 0; drive((s) => { if (k === 0) { key('Space', true); k = 1; } else if (k === 1 && s.pos.z < wall + 3.4) { key('Space', false); k = 2; } else if (k === 2 && s.air && s.pos.z < wall + 1.1) { key('Space', true); k = 3; } else if (k === 3 && s.air && s.air.plants) { key('Space', false); k = 4; } return k === 4 || s.bail > 0; });
  });
  await wait(page, () => window.__kickline.combo.tricks.some((t) => t.name === 'Wallplant') || window.__kickline.s.bail > 0); await wait(page, () => window.__kickline.s.grounded);
  const D = await page.evaluate(() => { const k = window.__kickline; return { bail: k.s.bail, away: k.s.vel.z > 1, book: ['Slappy', 'Wallplant'].filter((t) => k.prog.d.book[t]) }; }); assert.ok(D.bail <= 0 && D.away, JSON.stringify(D)); assert.ok(D.book.includes('Wallplant'), JSON.stringify(D));
  // and round and round on top of a hydrant: the camera holds still, and you leave the way you face
  await page.evaluate(async () => {
    const K = window.__kickline, W = K.world, { postsIn } = await import('/src/natas.js'), P = [...postsIn(W).values()].flat(), base = (p) => W.height(p.x, p.z + 1.2);
    const p = P.find((q) => [2, 3, 4, 5, 6].every((d) => [-0.6, 0, 0.6].every((e) => Math.abs(W.height(q.x + e, q.z + d) - base(q)) < 0.01))); let k = 0; window.post = p;
    window.key('Space', false); K.s.wallplant = null; put(p.x + 0.1, p.z + 5.5, Math.PI, 6); drive((s) => { const d = s.pos.z - p.z; if (k === 0) { key('Space', true); k = 1; } else if (k === 1 && d < 3.9) { key('Space', false); k = 2; } return s.grind || s.bail > 0 || (k === 2 && s.grounded && d < 1); });
  });
  await wait(page, () => { const s = window.__kickline.s; return (s.grind && s.grind.post && s.grind.turn > 3.2) || s.bail > 0 || s.pos.z < post.z - 1.5; });
  const E = await page.evaluate(() => { const k = window.__kickline, s = k.s, r = { grind: s.grind && s.grind.name, top: s.pos.y - k.world.height(s.pos.x + 1, s.pos.z), at: Math.hypot(s.pos.x - post.x, s.pos.z - post.z), meter: !!document.querySelector('#balance, #bal, .balance'), aim: k.chase ? k.chase.aim.x : null, arrow: k.scene.arrow.material.opacity }; return r; });
  assert.equal(E.grind, 'Natas Spin', JSON.stringify(E)); assert.ok(E.at < 0.01 && E.top > 0.5, JSON.stringify(E)); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/natas.png` });
  // (nobody steers here, and pictures come slowly on a crowded machine: the balance is held until the jump off, which is what this looks at)
  await page.evaluate(() => { window.off = false; drive((s) => { if (s.grind && !off) s.grind.bal = 0; return off || !s.grind; }); });
  await wait(page, () => { const s = window.__kickline.s; return !s.grind || s.grind.turn > 6.6; }); // (off the way you came, where there is room: on a slow machine it was whichever way, a wall's too)
  await page.evaluate(() => { let k = 0; drive((s) => { if (k === 0) { key('Space', true); k = 1; } else if (k === 1 && s.prevOllie && Math.cos(s.yaw) * (s.switchStance ? -1 : 1) > 0.8) { window.face = s.yaw; key('Space', false); k = 2; window.off = true; } return k === 2 || s.bail > 0 || !s.grind; }); });
  await wait(page, () => !window.__kickline.s.grind); const F = await page.evaluate(() => { const k = window.__kickline; return { bail: k.s.bail, tricks: k.combo.tricks.map((t) => t.name), last: k.combo.feed[0] && k.combo.feed[0].names, book: !!k.prog.d.book['Natas Spin'] }; });
  assert.ok(F.bail <= 0 && [...F.tricks, ...(F.last || [])].some((n) => /^Natas Spin \d+$/.test(n)), JSON.stringify(F));
  // flatland: a manual, a handstand, round on two wheels, and out; then off your feet onto the board in the air
  await page.evaluate(() => {
    for (const c of ['Space', 'KeyK', 'KeyI', 'KeyA']) key(c, false); put(0, 60, 0, 6); let k = 0; window.seen = []; const t = (s) => (s.manual ? s.manual.t : -1);
    drive((s) => {
      if (s.manual && seen.at(-1) !== s.manual.name) seen.push(s.manual.name); if (s.manual) s.manual.bal = 0;       // (somebody with perfect balance)
      if (k === 0) { key('KeyK', true); k = 1; } else if (k === 1 && t(s) > 0.4) { key('KeyA', true); key('KeyI', true); k = 2; }
      else if (k === 2 && s.manual && s.manual.name === 'Handstand' && t(s) > 0.9) { const P = K0.scene.skater.parts, V = K0.scene.camera.position.clone(), y = (o) => o.getWorldPosition(V).y; window.over = y(P.legs[0].foot) - y(P.arms[0].userData.hand); key('KeyL', true); key('KeyL', false); k = 3; }
      else if (k === 3 && s.switchStance) { for (const c of ['KeyK', 'KeyI', 'KeyA']) key(c, false); k = 4; }
      return k === 4 && !s.manual;
    });
  });
  await wait(page, () => window.seen.length > 1 && !window.__kickline.s.manual); const H = await page.evaluate(() => { const k = window.__kickline; return { seen, over, tricks: [...k.combo.tricks, ...(k.combo.feed[0] ? k.combo.feed[0].names.map((name) => ({ name })) : [])].map((q) => q.name), bail: k.s.bail, flats: k.prog.stat('flats') }; });
  assert.deepEqual(H.seen, ['Manual', 'Handstand']); assert.ok(H.over > 1.2, `feet ${H.over} m over your hands`); for (const n of ['Manual', 'Handstand', 'Pivot']) assert.ok(H.tricks.includes(n), JSON.stringify(H)); assert.ok(H.bail <= 0 && H.flats === 2, JSON.stringify(H));
  await page.evaluate(() => { put(0, 60, 0, 3); key('KeyE', true); key('KeyE', false); let k = 0; drive((s) => { if (k === 0 && s.walk) { key('KeyW', true); key('Space', true); k = 1; } else if (k === 1 && s.walk && s.walk.air) { key('Space', false); k = 2; } else if (k === 2 && s.walk && s.walk.air) { key('Space', true); k = 3; } else if (k === 3 && !s.walk) { key('Space', false); key('KeyW', false); k = 4; } return k === 4 && s.grounded; }); });
  await wait(page, () => window.__kickline.combo.tricks.some((t) => t.name === 'Caveman') && window.__kickline.s.grounded); assert.ok((await page.evaluate(() => window.__kickline.s.bail)) <= 0);
  // on a phone the buttons say what they do in a manual, and only then; the words fit in them
  const ph = await browser.newPage({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }); ph.on('pageerror', (e) => errors.push(e.stack || e.message)); await ph.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await ph.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 3, autoRes: false, coached: true, shadows: false, traffic: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); });
  await ph.goto(`${origin}/index.html?app=android#harbor-plaza`, { timeout: 180000 }); await wait(ph, () => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s.grounded);
  const words = () => ph.evaluate(() => [...document.querySelectorAll('#tbtns [data-flat]')].map((b) => { const r = document.createRange(); r.selectNodeContents(b); return [b.textContent, r.getBoundingClientRect().width < b.getBoundingClientRect().width - 4]; }));
  const before = await words(); await ph.evaluate(() => { const s = window.__kickline.s; s.vel = { x: 0, y: 0, z: 5 }; Object.assign(s, { pos: { x: 0, y: window.__kickline.world.height(0, 60), z: 60 }, yaw: 0 }); document.querySelector('#tbtns [data-k=grab]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 })); const hold = () => { if (s.manual) s.manual.bal = 0; if (!window.done) requestAnimationFrame(hold); }; hold(); });
  await wait(ph, () => window.__kickline.s.manual && document.querySelector('#tbtns [data-k=special]').textContent === 'POSE'); const during = await words(); if (process.env.SHOTS) await ph.screenshot({ path: `${process.env.SHOTS}/flat-phone.png` });
  const lap = await ph.evaluate(() => { const m = document.getElementById('bal').getBoundingClientRect(); return [...document.querySelectorAll('#tbtns button')].filter((b) => { const r = b.getBoundingClientRect(); return m.left < r.right && r.left < m.right && m.top - 4 < r.bottom && r.top < m.bottom + 4; }).map((b) => b.textContent); }); assert.deepEqual(lap, [], 'the balance bar stands clear of the buttons');
  assert.match(await ph.evaluate(() => document.getElementById('toast').textContent), /POSE/);
  await ph.evaluate(() => { const b = (k, t) => document.querySelector(`#tbtns [data-k=${k}]`).dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 9 })); b('grab', 'pointerup'); b('special', 'pointerdown'); }); await wait(ph, () => window.__kickline.s.manual && window.__kickline.s.manual.name === 'One-Foot Manual');
  await ph.evaluate(() => { document.querySelector('#tbtns [data-k=special]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9 })); }); await wait(ph, () => !window.__kickline.s.manual && document.querySelector('#tbtns [data-k=special]').textContent === 'SPECIAL'); await ph.evaluate(() => { window.done = 1; });
  assert.deepEqual(before.map((w) => w[0]), ['FLIP', 'SHOVE', 'SPECIAL']); assert.deepEqual(during, [['SWAP', true], ['PIVOT', true], ['POSE', true]]);
  // one thumb, from SLIDE onto the button beside it: it reads HAND while you slide, the hand goes down, and up again when you let go (lowdown.js)
  await ph.evaluate(() => { const k = window.__kickline, s = k.s, b = document.querySelector('#tbtns [data-k=slide]'), g = document.querySelector('#tbtns [data-k=grab]').getBoundingClientRect(), at = (t, x = 0, y = 0) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 11, clientX: x, clientY: y })); window.low = { words: [], fits: [] };
    Object.assign(s, { pos: { x: 0, y: k.world.height(0, 60), z: 60 }, yaw: 0, vel: { x: 0, y: 0, z: 9 }, grounded: true, bail: 0, slideCool: 0 }); setTimeout(() => at('pointerdown'), 60); let n = 0;
    const look = () => { if (s.powerslide && !s.powerslide.hand && ++n === 4) at('pointermove', g.left + 8, g.top + 8); if (s.powerslide && s.powerslide.hand) { const q = document.querySelector('#tbtns [data-k=grab]'), r = document.createRange(); r.selectNodeContents(q); low.words.push(q.textContent); low.fits.push(r.getBoundingClientRect().width < q.getBoundingClientRect().width - 4); if (s.powerslide.turned > 1.2) { at('pointerup'); low.up = 1; } } if (!low.up || s.powerslide) requestAnimationFrame(look); else low.done = 1; }; look(); });
  await wait(ph, () => window.low.done && document.querySelector('#tbtns [data-k=grab]').textContent === 'GRAB' && window.__kickline.combo.tricks.concat(window.__kickline.combo.feed[0] ? window.__kickline.combo.feed[0].names.map((name) => ({ name })) : []).some((t) => /^Bertslide/.test(t.name))); const low = await ph.evaluate(() => window.low); assert.ok(low.words.includes('HAND') && low.fits.at(-1), JSON.stringify(low));
  // a fall says by how much, and what to do about it, clear of the buttons (fall.js)
  const fell = await ph.evaluate(() => { const k = window.__kickline, R = (e) => e.getBoundingClientRect(); k.s.bail = 0; k.handle([{ type: 'bail', reason: 'Landed sideways', speed: 6, tried: true, why: { kind: 'sideways', spin: 280 / 57.2958, err: 80 / 57.2958, on: true, began: 0.3, rate: 6.6 } }]); const t = document.getElementById('toast'), q = R(t.querySelector('small')), r = document.createRange(); r.selectNodeContents(t.querySelector('small')); const w = r.getBoundingClientRect(); return { text: t.firstChild.textContent, tip: t.querySelector('small').textContent, on: [...document.querySelectorAll('#tbtns button, #stick, #tools button')].filter((b) => { const c = R(b); return c.width && Math.min(c.right, w.right) > Math.max(c.left, w.left) && Math.min(c.bottom, w.bottom) > Math.max(c.top, w.top); }).length, w: q.width }; });
  assert.match(fell.text, /^80° short of a 360/); assert.equal(fell.tip, 'Start the turn 0.3 s sooner, or pop higher'); assert.equal(fell.on, 0);
  assert.deepEqual(errors, [], 'no page errors'); console.log('tricks smoke ok', JSON.stringify({ ...A, ...list, ...B }));
} finally { await browser.close(); srv.close(); }
