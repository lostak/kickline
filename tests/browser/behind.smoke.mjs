// Skating behind a line (lineup.js, ghostline.js), on a desktop and on a Pixel 10 both ways up:
// 1. a line you bank is your best here, and it's still on the Top sheet after a reload;
// 2. Skate it stands you at its start, its skater ahead of you; you both go when you push; the card is clear of the bars;
// 3. beaten, it says so, and the new one takes its place; Again, Restart and Done do what they say;
// 4. (web) its link brings a friend to the same start, and a friend in your party has it on the sheet.
// The game draws only the frames looked at. Run: node tests/browser/behind.smoke.mjs [view] (BH_SHOTS=dir keeps pictures)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), SHOTS = process.env.BH_SHOTS || '';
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
const newPage = async (c, name) => { const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', (e) => errs.push(`${name}: ${e.stack || e}`)); const ask = p.waitForFunction.bind(p); p.waitForFunction = (fn, arg, o) => ask(fn, arg, { polling: 100, ...o }); return p; };
const ready = async (p) => { await p.waitForFunction(() => !!window.__kickline); await p.evaluate(() => { const S = __kickline.scene, r = S.render.bind(S); window.__draw = 0; S.render = () => { if (window.__draw > 0) { r(); window.__draw--; } }; }); };
const context = async (view) => {
  const c = await browser.newContext({ viewport: { width: view.w, height: view.h }, isMobile: !!view.touch, hasTouch: !!view.touch, deviceScaleFactor: SHOTS ? 2 : 1 });
  await c.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await c.addInitScript((ins) => {
    if (location.protocol === 'about:') return;
    if (!localStorage.getItem('kickline.seen2')) { localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', sound: false, traffic: false, coached: true })); }
    addEventListener('DOMContentLoaded', () => { for (const [k, v] of Object.entries(ins)) document.documentElement.style.setProperty('--' + k, v + 'px'); });
  }, view.in); return c;
};
// a line: rolling along the plaza for a while, then tricks worth so much, banked
const line = (p, pts) => p.evaluate(async (pts) => { const K = __kickline, s = K.s, a = s.yaw; s.vel.x = Math.sin(a) * 5; s.vel.z = Math.cos(a) * 5; const until = (f) => new Promise((ok) => { const go = () => (f() ? ok() : setTimeout(go, 30)); go(); }), t0 = K.g.time; await until(() => K.g.time > t0 + 1.2); K.combo.add({ name: 'Kickflip', points: pts / 4 }); await until(() => K.g.time > t0 + 1.7); K.combo.add({ name: 'Heelflip', points: pts / 4 }); await until(() => !K.combo.tricks.length); return K.g.time - t0; }, pts);
const st = (p) => p.evaluate(() => { const L = __kickline.liner, s = __kickline.s, b = L.run; return { run: !!b, hold: L.hold, t: b ? b.t : 0, me: [s.pos.x, s.pos.z], v: Math.hypot(s.vel.x, s.vel.z), ghost: __kickline.crew.extra ? { x: __kickline.crew.extra.s.pos.x, z: __kickline.crew.extra.s.pos.z, name: __kickline.crew.extra.name } : null, head: document.getElementById('tutStep').textContent, text: document.getElementById('tutText').textContent, card: !document.getElementById('tut').classList.contains('hide'), list: L.list().map((q) => [q.kind, q.line.value, q.line.name]) }; });

for (const [name, view] of Object.entries(VIEWS)) {
  if (only && only !== name) continue;
  const c = await context(view), p = await newPage(c, name), press = (sel) => (view.touch ? p.tap(sel) : p.click(sel));
  const shot = async (n) => { if (!SHOTS) return; await p.evaluate(() => { window.__draw = 3; }); await p.waitForTimeout(1200); await p.screenshot({ path: `${SHOTS}/${name}-${n}.png` }); };
  const start = async () => { await p.goto('about:blank', { timeout: 180000 }); await p.goto(BASE + view.url, { timeout: 180000 }); await ready(p); if (view.touch) await p.evaluate(() => __kickline.openCity('harbor-plaza')); await p.waitForFunction(() => __kickline.g.view === 'play' && __kickline.s.grounded); };
  const sheet = async () => { if (view.touch) { await press('#tMore'); await press('#tBoard'); } else await p.keyboard.press('y'); await p.waitForFunction(() => !document.getElementById('board').classList.contains('hide')); };
  const clear = (list) => p.evaluate(([ins, list]) => list.filter((q) => { const e = document.querySelector(q), b = e.getBoundingClientRect(), t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !(b.width >= 40 && b.height >= 30 && b.left >= ins.sal && b.top >= ins.sat && b.right <= innerWidth - ins.sar && b.bottom <= innerHeight - ins.sab && t && e.contains(t)); }), [view.in, list]);
  await start(); await sheet(); assert.match(await p.textContent('#boardBody'), /1,000 or more here/); await shot('empty'); await p.evaluate(() => __kickline.closeAll());
  await line(p, 3000); let a = await st(p); assert.deepEqual(a.list.map((q) => q.slice(0, 2)), [['mine', 3000]], 'your best line here is kept');
  await start(); await sheet(); assert.match(await p.textContent('#lineRows'), /Your best line3,000/); assert.deepEqual(await clear(['[data-behind="0"]', ...(view.touch ? [] : ['[data-send="0"]'])]), [], `${name}: the row's buttons`); await shot('sheet');
  await press('[data-behind="0"]'); a = await st(p); assert.ok(a.run && a.hold && a.card, JSON.stringify([a, await p.textContent('#toast')])); assert.match(a.head, /Behind your best line/); assert.match(a.text, /3,000 to beat/); assert.equal(a.v, 0, 'you wait'); await p.waitForFunction(() => __kickline.crew.extra);
  a = await st(p); const d = Math.hypot(a.ghost.x - a.me[0], a.ghost.z - a.me[1]); assert.ok(d > 3 && d < 6, `its skater ${d} m ahead`); assert.match(a.ghost.name, /^Your best$/); await shot('ready');
  assert.deepEqual(await clear(['#tutGo', '#tutSkip']), [], `${name}: the card's buttons`); await p.waitForTimeout(400); assert.equal((await st(p)).t, 0, 'and so do they');
  if (view.touch) await press('#tutGo'); else await p.keyboard.down('w'); await p.waitForFunction(() => !__kickline.liner.hold); if (!view.touch) await p.keyboard.up('w'); a = await p.evaluate(() => new Promise((ok) => { const go = () => { const K = __kickline, b = K.liner.run, s = K.s; if (b.t < 0.5) return setTimeout(go, 15); ok({ t: b.t, me: [s.pos.x, s.pos.z], v: Math.hypot(s.vel.x, s.vel.z), ghost: K.crew.extra.s.pos }); }; go(); })); const fr = await p.evaluate(() => __kickline.liner.run.line.frames.map((f) => [f.t, f.pos.x, f.pos.z, f.vel.x, f.vel.z])); const v0 = Math.hypot(fr[0][3], fr[0][4]); assert.ok(v0 > 1 && a.v > v0 * 0.7, `rolling at ${a.v}, the line set off at ${v0} ${JSON.stringify([a, fr])}`); const e = Math.hypot(a.ghost.x - a.me[0], a.ghost.z - a.me[1]); assert.ok(e > 1 && e < 7, `${e} m: ${JSON.stringify([a, fr])}`); await shot('rolling');
  // short of it: told once they are home; Again starts it over; Restart too
  await p.waitForFunction(() => __kickline.liner.run.over); a = await st(p); assert.match(a.head, /Your best is 3,000/); assert.equal(a.ghost, null, 'gone once home'); await shot('short'); await press('#tutGo'); a = await st(p); assert.ok(a.hold && a.t === 0);
  await press('#tutGo'); await p.waitForFunction(() => __kickline.liner.run.t > 0.5); if (view.touch) await press('#tRestart'); else await p.keyboard.press('r'); a = await st(p); assert.ok(a.run && a.hold, 'Restart is the start of the line');
  // beaten
  await press('#tutGo'); await p.waitForFunction(() => !__kickline.liner.hold); await p.evaluate(() => { __kickline.s.yaw = __kickline.liner.run.start.yaw; }); await line(p, 5000); a = await st(p); assert.match(a.head, /New best line: 5,000/); assert.deepEqual(a.list.map((q) => q.slice(0, 2)), [['mine', 5000]]); await shot('won');
  await press('#tutSkip'); a = await st(p); assert.ok(!a.run && !a.card && !a.ghost); await c.close(); console.log(`behind smoke ${name} ok`);
}

if (!only || only === 'party') {
  const c = await context(VIEWS.desktop); await c.addInitScript(() => { globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 40); });
  const A = await newPage(c, 'Ana'); await A.goto(`${BASE}#harbor-plaza`, { timeout: 180000 }); await ready(A); await A.waitForFunction(() => __kickline.g.view === 'play' && __kickline.s.grounded); await line(A, 4000);
  const url = await A.evaluate(() => { const L = __kickline.liner; return L.link(L.list()[0].line); }), at = await A.evaluate(() => { const L = __kickline.liner, f = L.list()[0].line.frames[0].pos; return [f.x, f.z]; }); assert.ok(url.length < 1800, `${url.length} letters`);
  // the friend has an empty shelf of their own
  const B = await newPage(c, 'Bo'); await B.addInitScript(() => { const g = Storage.prototype.getItem, s = Storage.prototype.setItem, own = new Map(), mine = (k) => /kickline\.(lines|linesSent|progress)$/.test(k); Storage.prototype.getItem = function (k) { return mine(k) ? own.get(k) ?? null : g.call(this, k); }; Storage.prototype.setItem = function (k, v) { if (mine(k)) own.set(k, v); else s.call(this, k, v); }; });
  await B.goto(BASE + url.slice(url.indexOf('#')), { timeout: 180000 }); await ready(B); await B.waitForFunction(() => __kickline.liner.run); let b = await st(B); assert.ok(b.hold); assert.ok(Math.hypot(b.me[0] - at[0], b.me[1] - at[1]) < 1.35, 'at the start of it'); assert.match(b.head, /^Behind .+'s line$/); assert.match(b.text, /4,000 to beat/);
  await B.click('#tutGo'); await B.waitForFunction(() => __kickline.liner.run.t > 0.4); await line(B, 6000); b = await st(B); assert.match(b.head, /^You beat .+'s line by 2,000$/); assert.equal(await B.evaluate(() => __kickline.prog.stat('lineBeaten')), 1); await B.click('#tutSkip');
  // a broken link: the reason, and nothing else happens
  await B.evaluate((h) => { location.hash = h; }, url.slice(url.indexOf('#'), -6)); await B.waitForFunction(() => /did not come through whole/.test(document.getElementById('toast').textContent)); assert.equal((await st(B)).run, false);
  // in a party: Bo's best is on Ana's sheet, by name, and gone when they leave
  await A.waitForFunction(() => __kickline.crew.b); await A.click('#tCrew'); await A.click('#ptyNew'); await A.waitForFunction(() => { const q = __kickline.crew.party; return q && q.place; }); const code = await A.evaluate(() => __kickline.crew.party.code);
  await B.evaluate((code) => { location.hash = 'party/' + code; }, code); await A.waitForFunction(() => __kickline.liner.list().some((q) => q.kind === 'party')); const a = await st(A); assert.equal(a.list.find((q) => q[0] === 'party')[1], 6000);
  await A.evaluate(() => { __kickline.closeAll(); const L = __kickline.liner; L.start(L.list().find((q) => q.kind === 'party').line); }); await A.waitForFunction(() => __kickline.crew.extra && __kickline.scene.ghosts && __kickline.scene.ghosts.has('~line')); assert.ok(await A.evaluate(() => !__kickline.scene.ghostSpots().some((q) => q.id[0] === '~')), 'nobody to watch or skate to'); await A.click('#tutSkip');
  assert.equal(await A.evaluate(() => { const s = __kickline.crew.session, n = s.lines.size; s.receive({ type: 'line', v: 5000, t: '<b>'.repeat(30), k: 'city:harbor-plaza' }, 'zz'); return s.lines.size === n; }), true);
  await B.evaluate(() => __kickline.crew.leaveParty()); await A.waitForFunction(() => !__kickline.liner.list().some((q) => q.kind === 'party')); await c.close(); console.log('behind smoke party ok');
}
assert.deepEqual(errs, []); await browser.close(); srv.close(); console.log('behind smoke ok');
