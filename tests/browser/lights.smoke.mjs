// Chapter Twelve, Lights Out, in the app on a Pixel 10 (upright, then on its side), from a save with the first eleven chapters done:
// the city is really dark, lamps wake when you roll under them and are awake after a restart, the light goes out if you stand still,
// the Round brings everything back, and nothing of the dark is left behind.
// The game draws only the frames looked at. Run: node tests/browser/lights.smoke.mjs [portrait|landscape]; STORY_SHOTS=dir for pictures.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { CHAPTERS } from '../../src/story/book.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), SHOTS = process.env.STORY_SHOTS || '', Q = process.env.Q || 'low';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => {
  const p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  try { const f = p.endsWith('/') ? p + 'index.html' : p, b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, ok));
const BASE = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const VIEWS = { portrait: { w: 412, h: 923, in: { sat: 48, sab: 24, sal: 0, sar: 0 } }, landscape: { w: 923, h: 412, in: { sat: 0, sab: 24, sal: 48, sar: 48 } } };
// eleven chapters done, and nothing of the twelfth
const done = {}; for (const c of CHAPTERS.slice(0, 11)) for (const m of c.missions) done[m.id] = 1;
const SAVE = { v: 1, done, best: {}, stickers: [], seen: ['harbor-plaza', 'arrive:fogline', 'arrive:dryfork', ...CHAPTERS.slice(1, 11).map((c) => 'opening:' + c.id)], active: null, ease: {}, pos: { x: -24, z: 4, yaw: 0 }, time: 9000, intro: true };

for (const [name, view] of Object.entries(VIEWS)) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const errs = [], c = await browser.newContext({ viewport: { width: view.w, height: view.h }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 }), p = await c.newPage(); p.setDefaultTimeout(90000);
  p.on('pageerror', (e) => errs.push(String(e.stack || e))); await c.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await p.addInitScript(([ins, save]) => {
    if (!localStorage.getItem('kickline.seen2')) { localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.story', JSON.stringify(save)); }
    addEventListener('DOMContentLoaded', () => { for (const [k, v] of Object.entries(ins)) document.documentElement.style.setProperty('--' + k, v + 'px'); });
  }, [view.in, SAVE]);
  const start = async () => { await p.waitForFunction(() => !!window.__kickline); await p.evaluate(() => { const S = __kickline.scene, r = S.render.bind(S); window.__draw = 0; S.render = () => { if (window.__draw > 0) { r(); window.__draw--; } }; }); };
  const until = async (f, a) => { try { return await p.waitForFunction(f, a, { timeout: 300000 }); } catch { throw new Error(`${name}: waited for ${f} ` + await p.evaluate(() => { const S = __kickline.story; return JSON.stringify({ on: S.on, here: S.here, fading: !!S.fading, card: S.card, cine: S.cine && [S.cine.i, S.cine.t], talk: S.talk && S.talk.who, run: S.run && [S.run.m.id, S.run.i, S.run.live], next: S.log.next()?.id, step: document.getElementById('lStep').textContent }); }) + errs.join()); } };
  const settled = () => until(() => __kickline.story.on && !__kickline.story.fading && !__kickline.story.cine && !__kickline.story.talk);
  const shot = async (n) => { if (!SHOTS) return; await p.evaluate(() => { window.__draw = 3; }); await p.waitForFunction(() => window.__draw === 0 || !!document.querySelector('.modal:not(.hide)')); await p.waitForTimeout(400); await p.screenshot({ path: `${SHOTS}/lights-${name}-${n}.png` }); };
  const placed = async (sel, clear = []) => {
    const r = await p.evaluate(([s, clr, ins]) => { const b = document.querySelector(s).getBoundingClientRect(), hit = clr.filter((q) => { const o = document.querySelector(q).getBoundingClientRect(); return o.width && b.left < o.right - 1 && b.right > o.left + 1 && b.top < o.bottom - 1 && b.bottom > o.top + 1; }); return { in: b.width > 0 && b.left >= ins.sal - 0.5 && b.top >= ins.sat - 0.5 && b.right <= innerWidth - ins.sar + 0.5 && b.bottom <= innerHeight - ins.sab + 0.5, hit, box: [b.left, b.top, b.right, b.bottom].map(Math.round) }; }, [sel, clear, view.in]);
    assert.ok(r.in, `${name}: ${sel} inside the safe area ${r.box}`); assert.deepEqual(r.hit, [], `${name}: ${sel} over ${r.hit}`);
  };
  const PADS = ['#stick', '#tbtns', '#tools', '#hud .tl', '#hud .tr'], who = () => p.evaluate(() => { const S = __kickline.story; return Object.keys(S.homes()).filter((id) => S.view.at(id).here).sort(); });
  // what is up there now: the level, the town the story thinks it is in, how far the ground is from your feet
  const where = () => p.evaluate(() => { const S = __kickline.story, s = S.d.s(); return { here: S.here, level: S.d.level().key, off: +(s.pos.y - S.world.height(s.pos.x, s.pos.z)).toFixed(2), y: s.pos.y }; });

  await p.goto(BASE + `?app=android&q=${Q}`, { timeout: 180000 }); await start(); await until(() => !!document.getElementById('stStart')); assert.match(await p.textContent('#stStart'), /Chapter Twelve/); await p.tap('#stStart');
  await until(() => !!__kickline.story.cine && !__kickline.story.fading && __kickline.story.cine.t > 1); await shot('opening-1'); await p.evaluate(() => document.getElementById('stCine').click()); await until(() => __kickline.story.cine.i === 1 && !__kickline.story.fading && __kickline.story.cine.t > 1); await shot('opening-2'); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled();
  // (the streets go up a kind of thing a frame, so let it draw until they are there)
  const built = async () => { await p.evaluate(() => { window.__draw = 1e9; }); await until(() => !!__kickline.scene.dark && !(__kickline.scene.townSteps || []).length); await p.evaluate(() => { window.__draw = 0; }); };
  const dark = () => p.evaluate(() => { const S = __kickline.scene; return { mood: S.mood, on: S.dark ? S.dark.shown.length : -1, heads: S.dark ? S.dark.heads.count : -1 }; });
  await built(); assert.deepEqual(await dark(), { mood: 'dark', on: 0, heads: 0 }); assert.ok(!(await who()).includes('tilda'), 'nobody has ever noticed anybody by that box');
  // (no window has any light in it, and the lamps' own light is nowhere)
  await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled(); assert.equal((await dark()).mood, 'dark', 'and it stays dark while you skate about'); assert.match(await p.textContent('#stCard'), /Find Dess/); await placed('#stCard', PADS); await shot('dark');

  // play a mission through the game's own doors, up to its step `to`
  const play = (id, to = 99) => p.evaluate(async ([id, to]) => {
    const S = __kickline.story, wait = (ms) => new Promise((r) => setTimeout(r, ms)), at = (x, z, y = S.world.height(x, z)) => { const s = S.d.s(); s.pos.x = x; s.pos.z = z; s.pos.y = y; s.vel = { x: 0, y: 0, z: 0 }; s.bail = 0; s.grounded = true; };
    const calm = async () => { for (let i = 0; i < 900 && (S.fading || S.count > 0 || (S.run && S.run.st.start && !S.run.live)); i++) await wait(10); }, talk = async () => { for (let i = 0; i < 90 && (S.talk || S.fading); i++) { if (S.talk && !S.fading) S.endTalk(true); await wait(40); } await calm(); };
    const m = S.log.find(id); if (!S.run) { if (S.log.next() !== m) return 'next is ' + S.log.next()?.id; for (let i = 0; i < 20 && !S.run && !S.log.has(id); i++) { S.armed = false; S.meet(m.giver); await wait(30); await talk(); if (!S.run) await wait(150 * i); } }
    for (let guard = 0; S.run && S.run.m.id === id && S.run.i < to && guard < 90; guard++) {
      await calm(); if (!S.run) break; const r = S.run, st = r.st;
      if (st.type === 'talk') { S.armed = false; S.meet(st.who); await wait(30); await talk(); }
      else if (st.type === 'trick') S.trick({ name: st.list ? st.list[r.got.length] : st.name, spin: 0, flips: [] });
      else if (st.type === 'line') { const z = (S.spots.find((q) => q.id === st.zone) || S.world.spot(st.zone)).start; at(z.x, z.z); S.bank({ count: 5, value: 2600 }); }
      else if (st.type === 'air') S.event({ type: 'land', height: 0.01, air: { t: 0.6, popped: false } });
      else if (st.type === 'wake') { const q = st.pts.find((_, i) => !r.got.includes(i)); at(q[0], q[1]); S.d.spark.k = 1; await wait(30); }
      else { const q = st.items ? st.items.find((_, i) => !r.got.includes(i)) : st.pts[r.n]; at(q[0], q[1], st.items ? q[2] : q[3] && q[3] - 1); await wait(40); }
      S.d.spark.k = Math.max(S.d.spark.k, 0.5); await wait(20);
    }
    await calm(); return S.log.has(id) || (S.run ? S.run.i : 'dropped');
  }, [id, to]);
  const over = async (key) => { await until((k) => __kickline.story.on && __kickline.story.d.level().key === k && document.getElementById('loading').classList.contains('hide'), key); };

  // (a step for each picture of the game's own, never more than it would skate in one: by the clock, a busy machine went past a lamp between two of them)
  // the first three lamps, by rolling under them: too slow and nothing happens, at a push they come on and stay on
  await p.evaluate(() => { const S = __kickline.story; S.armed = false; S.meet('dess'); }); await until(() => !!__kickline.story.talk && !__kickline.story.fading && __kickline.story.talk.n > 30); await placed('#stNext'); await p.evaluate(() => __kickline.story.endTalk(true)); await settled();
  assert.match(await p.textContent('#stCard'), /fast enough to shine/); const roll = (v, x0, x1) => p.evaluate(async ([v, x0, x1]) => { const s = __kickline.s, W = __kickline.story.world; let x = x0, was = performance.now(); await new Promise((ok) => { const go = () => { const t = performance.now(), dt = Math.min(0.06, (t - was) / 1000); was = t; x += v * dt * Math.sign(x1 - x0); s.pos.x = x; s.pos.z = -40; s.pos.y = W.height(x, -40); s.vel = { x: v * Math.sign(x1 - x0), y: 0, z: 0 }; s.bail = 0; s.grounded = true; s.powerslide = null; if ((x1 - x) * (x1 - x0) <= 0) ok(); else requestAnimationFrame(go); }; requestAnimationFrame(go); }); return __kickline.story.d.spark.k; }, [v, x0, x1]);
  assert.ok(await roll(1.2, 10, 5) < 0.5); assert.equal((await dark()).on, 0, 'walking pace wakes nobody'); const k = await roll(6, 26, -14); assert.ok(k > 0.7, `they shine ${k}`); await until(() => __kickline.scene.dark.shown.length >= 2 && __kickline.scene.dark.heads.count >= 2); let D = await dark(); assert.ok(D.on >= 2 && D.on === D.heads, JSON.stringify(D)); assert.ok(await p.evaluate(() => __kickline.story.run.got.length === 1), 'one of the three');
  const lit = await p.evaluate(async () => { const { LAMPS } = await import('./src/nightlight.js'); return { w: LAMPS.beam.value.w, x: LAMPS.dir.value.x, k: LAMPS.k.value, dark: LAMPS.dark.value }; });
  assert.ok(lit.w > 0.4 && lit.x < -0.9 && lit.k > 0 && lit.dark === 1, 'and light the road ahead ' + JSON.stringify(lit)); await shot('lamps');
  assert.equal(await play('nine-oh-four'), true); assert.equal((await dark()).on >= 4, true); assert.ok((await who()).includes('tilda')); assert.ok(await p.evaluate(() => !!JSON.parse(localStorage.getItem('kickline.progress')).stats['story-wheels-dynamo']), 'the wheels are yours');
  assert.equal(await play('the-gray-box'), true); await until(() => !__kickline.story.frozen); await p.evaluate(() => { const S = __kickline.story; S.fade(() => S.put({ ...S.beside('tilda', null, 2.4), speed: 0 })); }); await settled(); await shot('tilda');
  // leave, reload, continue: as dark as it was, and the lamps you woke are awake
  const n = (await dark()).on; await p.evaluate(() => { document.getElementById('tMap').click(); }); await until(() => __kickline.scene.mood !== 'dark'); assert.equal((await dark()).on, -1, 'the menu and the parks have their power'); await p.reload({ timeout: 180000 }); await start(); await until(() => !!document.getElementById('stStart')); await p.tap('#stStart'); await until(() => __kickline.story.on && __kickline.scene.mood === 'dark'); await built(); await settled(); assert.equal((await dark()).on, n);
  // Juno rides with you, and stands in the dark with you if you stop
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.next()); }); await until(() => __kickline.story.run?.live && !__kickline.story.fading); assert.ok(await p.evaluate(() => __kickline.story.riders.some((q) => q.who === 'juno')));
  await until(() => __kickline.story.card); assert.match(await p.textContent('#stResult'), /The light went out/); await placed('#stResBtns button'); await shot('out'); await p.tap('#stResBtns [data-do="quit"]'); await settled(); assert.equal(await play('not-scared'), true);
  for (const id of ['the-first-moth', 'eleven-names']) assert.equal(await play(id), true, id);
  const woke = await dark(); assert.ok(woke.on >= 4, JSON.stringify(woke)); assert.equal(await play('all-at-once'), true); await until(() => __kickline.scene.dark && __kickline.scene.dark.shown.length === 0); assert.deepEqual(await p.evaluate(() => [__kickline.story.log.d.lamps, __kickline.story.grid.on.length]), [undefined, 0], 'too much at once, and all of it is out');
  // the Round, and everything comes back
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.next()); }); await until(() => __kickline.story.run?.live && !__kickline.story.fading); assert.ok(await p.evaluate(() => { const S = __kickline.story; return Object.keys(S.run.m.place).every((id) => S.view.at(id).here); })); await placed('#stCard', PADS); await shot('round');
  assert.equal(await play('the-round'), true); await until(() => !!__kickline.story.cine);
  await until(() => __kickline.story.cine.i === 0 && !__kickline.story.fading && __kickline.story.cine.t > 2); const a = (await dark()).on; await until(() => __kickline.story.cine.i !== 0 || __kickline.story.cine.t > 6); const b = (await dark()).on; assert.ok(a > 16 && b > a + 30, `street by street: ${a}, ${b}`); await shot('end-1');
  for (const i of [1, 2, 3]) { await until((n) => __kickline.story.cine.i === n && !__kickline.story.fading && __kickline.story.cine.t > 1.5, i); assert.deepEqual(await dark(), { mood: 'night', on: -1, heads: -1 }, 'the power is back'); assert.ok(await p.evaluate(() => __kickline.scene.halos.visible && __kickline.scene.lampBase === 1)); await shot('end-' + (i + 1)); }
  await p.evaluate(() => document.getElementById('stCineSkip').click()); await until(() => !document.getElementById('stResult').classList.contains('hide')); await placed('#stResBtns button'); assert.match(await p.textContent('#stResult'), /Chapter Twelve complete/); assert.match(await p.textContent('#stResBtns button'), /Keep skating/); await p.tap('#stResBtns button'); await settled(); assert.ok(await p.evaluate(async () => { await new Promise((r) => setTimeout(r, 500)); return !__kickline.story.talk; }), 'nobody talks at you the moment it is over');
  await until(() => __kickline.scene.mood === 'golden' && !__kickline.scene.dark); assert.ok(await p.evaluate(() => __kickline.story.log.finished && !__kickline.story.log.d.lamps));
  // a job in the dark after that: off for just that, and a second try starts with all of them asleep
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('job-moths')); }); await until(() => __kickline.story.run?.live && !__kickline.story.fading && !!__kickline.scene.dark); assert.equal((await dark()).on, 0); await p.evaluate(() => { __kickline.story.grid.wake(5); }); await until(() => __kickline.scene.dark.shown.length === 1);
  await p.evaluate(() => __kickline.story.again()); await until(() => __kickline.scene.dark.shown.length === 0 && __kickline.story.run.live); await p.evaluate(() => __kickline.story.quit()); await until(() => __kickline.scene.mood === 'golden' && !__kickline.scene.dark);
  // the wheels shine at night anywhere: on your board, with the lamps on
  assert.deepEqual(await p.evaluate(async () => { const K = __kickline, { LAMPS } = await import('./src/nightlight.js'); K.prog.check(); if (!K.prog.equip('wheels-dynamo')) return 'not yours'; K.story.leave(); K.scene.holdMood('night'); const on = setInterval(() => { K.s.vel = { x: 0, y: 0, z: 6 }; }, 10); const sees = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 100)); return f(); }, lit = await sees(() => LAMPS.beam.value.w > 0.4); K.scene.holdMood('golden'); const out = await sees(() => LAMPS.beam.value.w === 0); clearInterval(on); return [lit, out]; }), [true, true]);      // (a slow machine draws a frame a second: it is given the time to)
  assert.deepEqual(errs, [], 'no page errors'); console.log(name + ': all of them awake'); await c.close();
}
await browser.close(); srv.close(); console.log('lights smoke ok');
