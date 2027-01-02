// Building your own spot, on a desktop and on a Pixel 10 both ways up:
// 1. Build opens from its button (and U), every control is in reach of a thumb and clear of the system bars;
// 2. the stick or the keys, a tap on the ground, a turn: the piece goes there; one press puts it down, solid, with its edges;
// 3. it is there again after a reload; Pick it up and Clear take it away and the ground is as it was;
// 4. (web) a shared link brings the park and the pieces; in a party the friend's game has the same pieces, and loses them
//    when they're taken away; a stranger in an open session can't put anything in your way.
// The game draws only the frames looked at. Run: node tests/browser/build.smoke.mjs [view] (MK_SHOTS=dir keeps pictures)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), SHOTS = process.env.MK_SHOTS || '';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => {
  const p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  // (no online play here: tabs of one browser find each other by themselves)
  if (p.endsWith(join('net', 'config.js'))) { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end("export const SUPABASE_URL = ''; export const SUPABASE_ANON_KEY = ''; export const GOOGLE_AUTH = false; export const online = () => false;"); }
  try { const f = p.endsWith('/') ? p + 'index.html' : p, b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, ok));
const BASE = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const VIEWS = {
  desktop: { w: 1280, h: 800, in: { sat: 0, sab: 0, sal: 0, sar: 0 }, url: '#harbor-plaza' },
  portrait: { w: 412, h: 923, touch: true, in: { sat: 48, sab: 24, sal: 0, sar: 0 }, url: '?app=android&q=low' },
  landscape: { w: 923, h: 412, touch: true, in: { sat: 0, sab: 24, sal: 48, sar: 48 }, url: '?app=android&q=low' },
};
const only = process.argv[2], errs = [];
const newPage = async (c, name) => {
  const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', (e) => errs.push(`${name}: ${e.stack || e}`)); const ask = p.waitForFunction.bind(p); p.waitForFunction = (fn, arg, o) => ask(fn, arg, { polling: 100, ...o }); return p;
};
const ready = async (p) => { await p.waitForFunction(() => !!window.__kickline); await p.evaluate(() => { const S = __kickline.scene, r = S.render.bind(S); window.__draw = 0; S.render = () => { if (window.__draw > 0) { r(); window.__draw--; } }; }); };
const context = async (view) => {
  const c = await browser.newContext({ viewport: { width: view.w, height: view.h }, isMobile: !!view.touch, hasTouch: !!view.touch, deviceScaleFactor: SHOTS ? 2 : 1 });
  await c.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await c.addInitScript((ins) => {
    if (!localStorage.getItem('kickline.seen2')) { localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', sound: false, traffic: false, coached: true })); }
    addEventListener('DOMContentLoaded', () => { for (const [k, v] of Object.entries(ins)) document.documentElement.style.setProperty('--' + k, v + 'px'); });
  }, view.in); return c;
};
const at = (p) => p.evaluate(() => { const m = __kickline.maker, W = __kickline.world, s = __kickline.s; return { on: m.on, k: m.k, x: m.at && m.at.x, z: m.at && m.at.z, yaw: m.at && m.at.yaw, why: m.why, mine: m.text(), up: m.count, h: m.at ? W.height(m.at.x, m.at.z) : 0, me: [s.pos.x, s.pos.z], rails: W.rails.filter((r) => !r.gone).length, stars: __kickline.prog.stat('built') }; });
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} is not ${b}`);

for (const [name, view] of Object.entries(VIEWS)) {
  if (only && only !== name) continue;
  const c = await context(view), p = await newPage(c, name), press = (sel) => (view.touch ? p.tap(sel) : p.click(sel));
  const shot = async (n) => { if (!SHOTS) return; await p.evaluate(() => { window.__draw = 2; }); await p.waitForTimeout(900); await p.screenshot({ path: `${SHOTS}/${name}-${n}.png` }); };
  const start = async () => { await p.goto(BASE + view.url, { timeout: 180000 }); await ready(p); if (view.touch) await p.evaluate(() => __kickline.openCity('harbor-plaza')); await p.waitForFunction(() => __kickline.g.view === 'play' && __kickline.s.grounded); await p.evaluate(() => { const s = __kickline.s; s.vel.x = s.vel.z = 0; }); };
  await start(); const rails = (await at(p)).rails;
  if (view.touch) { await press('#tMore'); await press('#tBuild'); } else await p.keyboard.press('u');
  await p.waitForFunction(() => __kickline.maker.on); let a = await at(p); assert.equal(a.why, '', 'it starts where there is room'); await shot('open');
  // everything there is to press is on the screen, clear of the bars, and not under anything else
  const inReach = (list) => p.evaluate(([ins, list]) => list.map((q) => { const e = document.querySelector(q), b = e.getBoundingClientRect(), t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return b.width >= 40 && b.height >= 40 && b.left >= ins.sal && b.top >= ins.sat && b.right <= innerWidth - ins.sar && b.bottom <= innerHeight - ins.sab && t && (e.contains(t) || t.contains(e)) ? '' : `${q} ${[b.left, b.top, b.right, b.bottom].map(Math.round)} under ${t && (t.id || t.className)}`; }).filter(Boolean), [view.in, list]);
  assert.deepEqual(await inReach(['#mkPut', '#mkLeft', '#mkRight', '#mkDone', '#mkKit button.on', ...(view.touch ? ['#stick'] : [])]), [], `${name}: in reach`);
  // the stick (or W) pushes it away from you, and you stay where you are
  const was = a; if (view.touch) { const b = await p.locator('#stick').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await p.evaluate(([x2, y2]) => { const e = document.getElementById('stick'), f = (t, dy) => e.dispatchEvent(new PointerEvent(t, { pointerId: 5, clientX: x2, clientY: y2 + dy, bubbles: true })); e.setPointerCapture = () => {}; f('pointerdown', 0); f('pointermove', -50); }, [x, y]); await p.waitForTimeout(700); await p.evaluate(() => document.getElementById('stick').dispatchEvent(new PointerEvent('pointerup', { pointerId: 5, bubbles: true }))); } else { await p.keyboard.down('w'); await p.waitForTimeout(700); await p.keyboard.up('w'); }
  a = await at(p); assert.ok(a.x - was.x > 0.8 && Math.abs(a.z - was.z) < 0.5, `pushed ahead: ${was.x} to ${a.x}`); near(a.me[0], was.me[0], 0.01, 'you stand still'); await p.waitForTimeout(300); near((await at(p)).x, a.x, 0.3, 'and it stops when you let go');
  // a tap on the ground: there it is
  await p.waitForTimeout(500); await p.evaluate(() => { window.__draw = 1; }); await p.waitForFunction(() => !window.__draw); const want = [a.me[0] + 8.5, a.me[1] - 1.2], px = await p.evaluate(([x, z]) => __kickline.scene.screenOf({ x, y: __kickline.world.height(x, z), z }), want);
  if (view.touch) await p.touchscreen.tap(px.x, px.y); else await p.mouse.click(px.x, px.y); await p.waitForTimeout(300); a = await at(p); near(a.x, want[0], 0.5, 'tapped, x'); near(a.z, want[1], 0.5, 'tapped, z');
  // choose, turn, put
  await press('#mkKit [data-p=bar]'); const yaw = a.yaw; await press('#mkRight'); a = await at(p); assert.equal(a.k, 'bar'); near(Math.abs(a.yaw - yaw), Math.PI / 12, 0.14, 'turned a step');
  assert.equal(a.why, ''); await press('#mkPut'); let b = await at(p); assert.equal(b.up, 1); assert.equal(b.mine.length, 7); assert.equal(b.rails, rails + 1, 'a bar to grind'); assert.equal(b.stars, 1); assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 3, 'and the next one is in your hand beside it');
  await press('#mkKit [data-p=ledge]'); b = await at(p); assert.equal(b.why, ''); await press('#mkPut'); const on = await p.evaluate(() => { const m = __kickline.maker, q = m.mine[1]; return __kickline.world.height(q.x, q.z); }); near(on, 0.42, 0.01, 'a ledge you can stand on'); await shot('two');
  // what you're standing on: no
  await p.evaluate(() => { const m = __kickline.maker, s = __kickline.s; m.at.x = s.pos.x; m.at.z = s.pos.z; m.look(); }); assert.match(await p.textContent('#mkPut'), /standing here/); assert.ok(await p.locator('#mkPut').isDisabled());
  // skate it, and it's there after a reload
  if (view.touch) await press('#mkDone'); else await p.keyboard.press('Escape'); assert.equal((await at(p)).on, false); assert.equal(await p.evaluate(() => __kickline.g.view), 'play', 'still at the park'); await shot('skate');
  const text = (await at(p)).mine; await p.waitForTimeout(200); await start(); await p.waitForFunction(() => __kickline.maker.count === 2); assert.equal((await at(p)).mine, text, 'remembered');
  // a line on the ledge is the best line on this spot: on the goals card, and it's there next time
  assert.match(await p.textContent('#spotBeat'), /Land a line on what you built/);
  await p.evaluate(() => { const K = __kickline, q = K.maker.mine[1]; K.s.pos.x = q.x; K.s.pos.z = q.z; K.s.pos.y = K.world.height(q.x, q.z); K.s.vel.x = K.s.vel.y = K.s.vel.z = 0; K.combo.add({ name: 'Kickflip', points: 700 }); K.combo.add({ name: 'Heelflip', points: 800 }); });
  await p.waitForFunction(() => __kickline.maker.bestV === 3000); assert.match(await p.textContent('#spotBeat'), /Best line here 3,000/); if (view.touch) assert.match(await p.textContent('#hMini'), /Best 3,000/); await shot('best');
  // the menu has it, and brings you back to it
  if (view.touch) { await press('#tMore'); await press('#tMap'); } else await press('#tMap'); await p.waitForFunction(() => __kickline.g.view === 'globe'); await p.locator('#builtList .spot').scrollIntoViewIfNeeded(); assert.match(await p.textContent('#builtList .spot'), /2 pieces · best line 3,000/); await shot('menu');
  await press('#builtList .spot'); await p.waitForFunction(() => __kickline.g.view === 'play' && __kickline.maker.count === 2 && !__kickline.maker.go); await p.waitForFunction(() => __kickline.s.grounded); assert.equal(await p.evaluate(() => __kickline.maker.bestV), 3000);
  // brought to it when it's far off, facing it
  const seen = await p.evaluate(() => { const K = __kickline, q = K.maker.yard.up[1].p, st = K.level.spot.start; const far = K.world.size * 0.5; K.s.pos.x = st.x > 0 ? st.x - far : st.x + far; K.maker.go = K.maker.key(); return [q.x, q.z]; }); await p.waitForFunction(() => !__kickline.maker.go); const met = await p.evaluate(([x, z]) => { const s = __kickline.s, d = Math.hypot(x - s.pos.x, z - s.pos.z); return [d, ((x - s.pos.x) * Math.sin(s.yaw) + (z - s.pos.z) * Math.cos(s.yaw)) / d]; }, seen); assert.ok(met[0] > 2 && met[0] < 25 && met[1] > 0.5, `next to it, facing it: ${met}`); await shot('met');
  // pick one up: it's in your hand; then clear the rest
  if (view.touch) { await press('#tMore'); await press('#tBuild'); } else await press('#tBuild'); await p.evaluate(() => { const m = __kickline.maker; m.at.x = m.mine[0].x; m.at.z = m.mine[0].z; m.look(true); }); await press('#mkTake'); b = await at(p); assert.deepEqual([b.k, b.up, b.rails], ['bar', 1, rails + 2], 'the bar is in your hand, the ledge has two edges');
  // back a step: it's down again; and another ledge like that one
  assert.deepEqual(await inReach(['#mkUndo', '#mkClear', '#mkDone']), []); await press('#mkUndo'); b = await at(p); assert.equal(b.up, 2); assert.equal(b.mine, text); await p.evaluate(() => { const m = __kickline.maker; m.at.x = m.mine[1].x; m.at.z = m.mine[1].z; m.look(true); }); assert.deepEqual(await inReach(['#mkTake', '#mkCopy', '#mkPut', '#mkLeft']), []); await shot('over'); await press('#mkCopy'); b = await at(p); assert.deepEqual([b.k, b.up, b.why], ['ledge', 2, '']); await press('#mkPut'); assert.equal((await at(p)).up, 3); await press('#mkUndo'); assert.equal((await at(p)).mine, text);
  await p.evaluate(() => { const m = __kickline.maker; m.at.x = m.mine[0].x; m.at.z = m.mine[0].z; m.look(true); }); await press('#mkTake'); assert.equal((await at(p)).up, 1);
  await press('#mkClear'); assert.equal((await at(p)).up, 1, 'asks first'); await press('#mkClear'); b = await at(p); assert.deepEqual([b.up, b.rails, b.mine], [0, rails, ''], 'as it was'); await press('#mkDone');
  assert.equal(await p.evaluate(() => localStorage.getItem('kickline.built')).then((t) => /city/.test(t || '')), false);
  await c.close(); console.log(`build smoke ${name} ok`);
}

if (!only || only === 'party') {
  // (a tab behind another one gets no frames: here both keep going)
  const c = await context(VIEWS.desktop); await c.addInitScript(() => { globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 60); }); const A = await newPage(c, 'Ana'); await A.goto(`${BASE}#spot/city%3Aharbor-plaza//Harbor%20Plaza/${'AGAqY3qEGAqwUKBGAqiQC'}/4200`, { timeout: 180000 }); await ready(A);
  await A.waitForFunction(() => __kickline.g.view === 'play' && __kickline.maker.count === 3); const link = (await at(A)).mine; assert.equal(link.length, 21, 'a link brings the park and what was built'); assert.match(await A.textContent('#spotBeat'), /Beat 4,200 here/); assert.deepEqual(await A.evaluate(() => { const t = __kickline.maker.target(); return [t.v, t.won]; }), [4200, false]);
  await A.waitForFunction(() => __kickline.crew.b); await A.click('#tCrew'); await A.click('#ptyNew'); await A.waitForFunction(() => { const q = __kickline.crew.party; return q && q.place; }); const code = await A.evaluate(() => __kickline.crew.party.code);
  // the friend starts from an empty shelf: each tab has its own store here
  const B = await newPage(c, 'Bo'); await B.addInitScript(() => { const g = Storage.prototype.getItem, s = Storage.prototype.setItem; Storage.prototype.getItem = function (k) { return k === 'kickline.built' ? null : g.call(this, k); }; Storage.prototype.setItem = function (k, v) { if (k !== 'kickline.built') s.call(this, k, v); }; });
  await B.goto(`${BASE}#party/${code}`, { timeout: 180000 }); await ready(B); await B.waitForFunction(() => __kickline.g.view === 'play' && __kickline.crew.session);
  await B.waitForFunction(() => __kickline.maker.count === 3); assert.equal((await at(B)).mine, '', "they're Ana's, not Bo's");
  const same = (p) => p.evaluate(() => { const W = __kickline.world; return __kickline.maker.yard.up.map((u) => [u.key, +W.height(u.p.x, u.p.z).toFixed(3)]).sort(); }); assert.deepEqual(await same(B), await same(A));
  await A.evaluate(() => { const m = __kickline.maker; m.mine.pop(); m.save(); }); await B.waitForFunction(() => __kickline.maker.count === 2); assert.deepEqual(await same(B), await same(A), 'one taken away is gone for both');
  // Ana's best line is what Bo has to beat, by name
  await A.evaluate(() => { const K = __kickline, q = K.maker.yard.up[0].p; K.maker.ride(K.g.time, { pos: { x: q.x, z: q.z } }, true); K.maker.landed(5200); }); const who = await A.evaluate(() => __kickline.crew.session.me.name); await B.waitForFunction(() => __kickline.maker.target().v === 5200); assert.equal(await B.evaluate(() => __kickline.maker.target().name), who); await B.waitForFunction((who) => document.querySelector('#spotBeat')?.textContent.includes(`Beat 5,200 by ${who}`), who);      // (the list is drawn again a moment after)
  // a stranger's wall in an open session is not heard
  assert.equal(await B.evaluate(() => { const s = __kickline.crew.session, f = s.friends; s.friends = false; s.receive({ type: 'build', p: 'MAAAAAA' }, 'zz'); const n = s.builds.has('zz'); s.friends = true; s.receive({ type: 'build', p: '<b>' }, 'zz'); const q = s.builds.has('zz'); s.friends = f; return n || q; }), false);
  await A.evaluate(() => __kickline.crew.leaveParty()); await B.waitForFunction(() => __kickline.maker.count === 0); await c.close(); console.log('build smoke party ok');
}
assert.deepEqual(errs, []); await browser.close(); srv.close(); console.log('build smoke ok');
