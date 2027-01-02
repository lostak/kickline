// Chapter Ten, Seven Corners, in the app on a Pixel 10 (upright, then on its side), from a save with the first nine chapters
// done: the 24 takes you over the bridge into another town and back, people and lights are in the right one, the map is that
// town's, every mission is played to its end, and leaving, reloading and continuing puts you back in the town you were in.
// The game draws only the frames looked at. Run: node tests/browser/corners.smoke.mjs [portrait|landscape]; STORY_SHOTS=dir for pictures
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { BOOK, CHAPTERS } from '../../src/story/book.js';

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
// nine chapters done, and nothing of the tenth
const done = {}; for (const c of CHAPTERS.slice(0, 9)) for (const m of c.missions) done[m.id] = 1;
const SAVE = { v: 1, done, best: {}, stickers: [], seen: ['harbor-plaza', ...CHAPTERS.slice(1, 9).map((c) => 'opening:' + c.id)], active: null, ease: {}, pos: { x: -24, z: 4, yaw: 0 }, time: 9000, intro: true };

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
  const shot = async (n) => { if (!SHOTS) return; await p.evaluate(() => { window.__draw = 3; }); await p.waitForFunction(() => window.__draw === 0 || !!document.querySelector('.modal:not(.hide)')); await p.waitForTimeout(400); await p.screenshot({ path: `${SHOTS}/corners-${name}-${n}.png` }); };
  const placed = async (sel, clear = []) => {
    const r = await p.evaluate(([s, clr, ins]) => { const b = document.querySelector(s).getBoundingClientRect(), hit = clr.filter((q) => { const o = document.querySelector(q).getBoundingClientRect(); return o.width && b.left < o.right - 1 && b.right > o.left + 1 && b.top < o.bottom - 1 && b.bottom > o.top + 1; }); return { in: b.width > 0 && b.left >= ins.sal - 0.5 && b.top >= ins.sat - 0.5 && b.right <= innerWidth - ins.sar + 0.5 && b.bottom <= innerHeight - ins.sab + 0.5, hit, box: [b.left, b.top, b.right, b.bottom].map(Math.round) }; }, [sel, clear, view.in]);
    assert.ok(r.in, `${name}: ${sel} inside the safe area ${r.box}`); assert.deepEqual(r.hit, [], `${name}: ${sel} over ${r.hit}`);
  };
  const PADS = ['#stick', '#tbtns', '#tools', '#hud .tl', '#hud .tr'], who = () => p.evaluate(() => { const S = __kickline.story; return Object.keys(S.homes()).filter((id) => S.view.at(id).here).sort(); });
  // what is up there now: the level, the town the story thinks it is in, how far the ground is from your feet
  const where = () => p.evaluate(() => { const S = __kickline.story, s = S.d.s(); return { here: S.here, level: S.d.level().key, off: +(s.pos.y - S.world.height(s.pos.x, s.pos.z)).toFixed(2), y: s.pos.y }; });

  await p.goto(BASE + `?app=android&q=${Q}`, { timeout: 180000 }); await start(); await until(() => !!document.getElementById('stStart')); assert.match(await p.textContent('#stStart'), /Chapter Ten/); await p.tap('#stStart');
  await until(() => !!__kickline.story.cine && !__kickline.story.fading && __kickline.story.cine.t > 1); await shot('opening-1'); await p.evaluate(() => document.getElementById('stCine').click()); await until(() => __kickline.story.cine.i === 1 && !__kickline.story.fading && __kickline.story.cine.t > 1); await shot('opening-2'); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled();
  assert.deepEqual((await where()).here, 'city'); let W = await who(); assert.ok(W.includes('bev') && W.includes('pim') && !W.includes('hollis') && !W.includes('mags'), W.join()); assert.match(await p.textContent('#hMode'), /Chapter Ten/);

  // play a mission through the game's own doors, up to its step `to`
  const play = (id, to = 99) => p.evaluate(async ([id, to]) => {
    const S = __kickline.story, wait = (ms) => new Promise((r) => setTimeout(r, ms)), at = (x, z) => { const s = S.d.s(); s.pos.x = x; s.pos.z = z; s.pos.y = S.world.height(x, z); s.vel = { x: 0, y: 0, z: 0 }; s.bail = 0; s.grounded = true; };
    const calm = async () => { for (let i = 0; i < 900 && (S.fading || S.count > 0 || (S.run && S.run.st.start && !S.run.live)); i++) await wait(10); }, talk = async () => { for (let i = 0; i < 90 && (S.talk || S.fading); i++) { if (S.talk && !S.fading) S.endTalk(true); await wait(40); } await calm(); };
    const m = S.log.find(id); if (!S.run) { if (S.log.next() !== m) return 'next is ' + S.log.next()?.id; for (let i = 0; i < 20 && !S.run && !S.log.has(id); i++) { S.armed = false; S.meet(m.giver); await wait(30); await talk(); if (!S.run) await wait(150 * i); } }
    for (let guard = 0; S.run && S.run.m.id === id && S.run.i < to && guard < 90; guard++) {
      await calm(); if (!S.run) break; const r = S.run, st = r.st;
      if (st.type === 'talk') { S.armed = false; S.meet(st.who); await wait(30); await talk(); }
      else if (st.type === 'trick') S.trick({ name: st.list ? st.list[r.got.length] : st.name, spin: 0, flips: [] });
      else if (st.type === 'line') { const z = S.world.spot(st.zone).start; at(z.x, z.z); S.bank({ count: 5, value: 2600 }); }
      else if (st.type === 'air') S.event({ type: 'land', height: 0.01, air: { t: 0.6, popped: false } });
      else { const q = st.items ? st.items.find((_, i) => !r.got.includes(i)) : st.pts[r.n]; at(q[0], q[1]); await wait(40); }
      await wait(20);
    }
    await calm(); return S.log.has(id) || (S.run ? S.run.i : 'dropped');
  }, [id, to]);
  const over = async (key) => { await until((k) => __kickline.story.on && __kickline.story.d.level().key === k && document.getElementById('loading').classList.contains('hide'), key); };

  // the letter, and Bev drives: another town, its own people, your first look at it
  assert.equal(await play('the-wrong-way-round'), true); await over('city:fogline'); await until(() => !!__kickline.story.cine && !__kickline.story.fading && __kickline.story.cine.t > 1.5); await shot('over-1');
  await p.evaluate(() => document.getElementById('stCine').click()); await until(() => __kickline.story.cine.i === 1 && !__kickline.story.fading && __kickline.story.cine.t > 1.5); await shot('over-2'); await p.evaluate(() => document.getElementById('stCine').click()); await until(() => __kickline.story.cine.i === 2 && !__kickline.story.fading && __kickline.story.cine.t > 1.5); await shot('over-3'); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled();
  let w = await where(); assert.equal(w.here, 'fogline'); assert.ok(Math.abs(w.off) < 0.1 && w.y < -26, 'on your feet by the water ' + JSON.stringify(w)); assert.deepEqual(await who(), ['bev', 'bus24', 'hollis', 'mags']);
  assert.match(await p.textContent('#stCard'), /Find Hollis/); await placed('#stCard', PADS); await until(() => __kickline.story.bus()?.parked && __kickline.scene.traffic?.bus.body.count >= 1); await shot('arrived');
  assert.ok(await p.evaluate(() => { const S = __kickline.story; return !S.view.sheet || !S.view.sheet.root.visible; }), 'the sheet stays on the lot');

  // face to face, on ground that slopes
  await p.evaluate(() => { const S = __kickline.story; S.armed = false; S.meet('hollis'); }); await until(() => !!__kickline.story.talk && !__kickline.story.fading && __kickline.story.talk.n > 30); await placed('#stNext'); await shot('hollis'); await p.evaluate(() => __kickline.story.endTalk(true));
  await until(() => __kickline.story.run?.live); assert.equal(await p.evaluate(() => __kickline.story.run.m.id), 'down-is-easy'); w = await where(); assert.ok(w.y > 40 && Math.abs(w.off) < 0.1, 'at the top ' + JSON.stringify(w)); await shot('top');
  assert.ok(await p.evaluate(() => { const S = __kickline.story, r = S.view.rings[0]; return r.visible && Math.abs(r.position.y - S.world.height(r.position.x, r.position.z) - 1.6) < 0.3; }), 'the ring stands on the road');
  assert.equal(await play('down-is-easy'), true); await p.waitForTimeout(100);

  // the map is this town's; the part the bus came down is lit
  await p.tap('#tCity'); await placed('#stMap [data-close]'); await placed('#stMapC'); await placed('#stSide'); assert.equal(await p.getAttribute('#stMapC', 'aria-label'), 'Map of Fogline Heights'); assert.match(await p.textContent('#stSide'), /Mags is waiting/); assert.ok(await p.evaluate(() => [...document.querySelectorAll('#stSide .st-it')].filter((e) => /In Kickline City/.test(e.textContent)).length > 40)); await shot('map');
  await p.evaluate(() => { const S = __kickline.story, c = document.getElementById('stMapC'), r = c.getBoundingClientRect(), z = Math.min(r.width, r.height); S.mapTap({ clientX: r.left + (r.width - z) / 2 + z * (43 + 300) / 600, clientY: r.top + (r.height - z) / 2 + z * (-105 + 300) / 600 }); }); await until(() => !__kickline.story.fading && document.getElementById('stMap').classList.contains('hide'));
  w = await p.evaluate(() => { const S = __kickline.story, q = S.d.s().pos; return [q.x, q.z, q.y - S.world.height(q.x, q.z), document.getElementById('hSpot').textContent]; }); assert.ok(Math.hypot(w[0] - 43, w[1] + 105) < 6 && Math.abs(w[2]) < 0.1, 'a tap on Second Street ' + w); assert.match(w[3], /Fogline Avenue|Second Street/);

  assert.equal(await play('bring-your-own-brakes'), true); assert.ok((await who()).includes('ines'), 'Ines came on the bus'); assert.equal(await play('the-ribbon'), true);
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('the-ribbon')); }); await until(() => __kickline.story.run?.live && __kickline.story.run.t > 4.5); await shot('ribbon'); assert.ok(await p.evaluate(() => { const S = __kickline.story, q = S.rival.pose; return Math.abs(S.view.people.get('ines').s.pos.y - S.world.height(q.x, q.z)) < 0.2; })); await p.evaluate(() => __kickline.story.quit()); await settled();
  // leave in the middle, reload, continue: the same mission in the same town
  assert.equal(await play('on-a-nail', 1), 1); await until(() => !__kickline.story.fading); w = await where(); assert.ok(w.y > 40, 'Bev ran you up'); await shot('nails'); await p.evaluate(() => { document.getElementById('tMap').click(); }); await p.reload({ timeout: 180000 }); await start(); await until(() => !!document.getElementById('stStart')); await p.tap('#stStart'); await over('city:fogline'); await settled();
  assert.deepEqual(await p.evaluate(() => { const S = __kickline.story; return [S.here, S.run && S.run.m.id, S.run && S.run.i, !!S.cine]; }), ['fogline', 'on-a-nail', 1, false], 'and no first look a second time'); assert.equal(await play('on-a-nail'), true);

  // back over for one: the light is over Bev, and so is the way
  assert.match(await p.textContent('#stCard'), /Take the 24 to Kickline City/); assert.deepEqual(await p.evaluate(() => { const S = __kickline.story, a = S.aim(), b = S.view.at('bev'); return [a.x === b.x, S.markOf('bev'), S.markOf('marlow')]; }), [true, 'main', null]);
  await p.evaluate(() => { const S = __kickline.story; S.armed = false; S.meet('bev'); }); await until(() => !!__kickline.story.talk && !__kickline.story.fading); assert.match(await p.evaluate(() => __kickline.story.talk.lines[0].text), /Back over/); await p.evaluate(() => __kickline.story.endTalk(true)); await over('city'); await settled();
  w = await where(); assert.equal(w.here, 'city'); assert.ok(Math.abs(w.y) < 0.4, JSON.stringify(w)); W = await who(); assert.ok(W.includes('marlow') && !W.includes('hollis')); await shot('back'); assert.equal(await play('it-was-a-curb'), true);
  // and over again: any time, by asking
  await p.evaluate(() => { const S = __kickline.story; S.armed = false; S.meet('bev'); }); await until(() => !!__kickline.story.talk && !__kickline.story.fading); await p.evaluate(() => __kickline.story.endTalk(true)); await over('city:fogline'); await settled(); assert.ok((await who()).includes('juno'));
  assert.equal(await play('one-for-clear', 1), 1); await p.evaluate(() => { const S = __kickline.story; S.armed = false; S.put({ ...S.beside('juno', null, 5), speed: 0 }); }); await until(() => __kickline.story.view.people.get('juno')?.sk.root.visible); await shot('juno'); assert.equal(await play('one-for-clear'), true);

  // all seven corners, and Mags behind you
  assert.deepEqual(await p.evaluate(() => { const S = __kickline.story; return ['dess', 'juno', 'wen', 'hollis', 'lou', 'pim', 'ines'].every((id) => S.view.at(id).here); }), true); await p.evaluate(() => { const S = __kickline.story; S.put({ x: 43.2, z: -108, yaw: 0, speed: 0 }); }); await until(() => __kickline.story.view.people.get('ines')?.sk.root.visible); await shot('corner');
  await p.evaluate(() => { const S = __kickline.story; S.armed = false; S.meet('mags'); }); await until(() => !!__kickline.story.talk && !__kickline.story.fading); await p.evaluate(() => __kickline.story.endTalk(true)); await until(() => __kickline.story.run?.live && !__kickline.story.fading); assert.equal(await p.evaluate(() => __kickline.scene.mood), 'golden'); assert.ok(await p.evaluate(() => { const c = __kickline.story.crew; return c.length === 1 && c[0].who === 'mags' && !!c[0].pose; })); await shot('start');
  assert.equal(await play('seven-corners'), true); await until(() => !!__kickline.story.cine);
  for (const i of [0, 1, 2, 3]) { await until((n) => __kickline.story.cine.i === n && !__kickline.story.fading && __kickline.story.cine.t > 1.5, i); assert.equal(await p.evaluate(() => __kickline.scene.fence.visible), false, 'no edge of the map in it'); if (i < 3) assert.ok(await p.evaluate(() => ['marlow', 'hollis'].every((id) => __kickline.story.view.at(id).here))); await shot('end-' + (i + 1)); if (i < 3) await p.evaluate(() => document.getElementById('stCine').click()); }
  await p.evaluate(() => document.getElementById('stCineSkip').click()); await until(() => !document.getElementById('stResult').classList.contains('hide')); await placed('#stResBtns button'); assert.match(await p.textContent('#stResult'), /Chapter Ten complete/); assert.match(await p.textContent('#stResBtns button'), /Start Chapter Eleven/); await shot('end'); await p.tap('#stResBtns button'); await settled(); await until(() => __kickline.scene.fence.visible);
  assert.ok(await p.evaluate(() => __kickline.story.log.next().id === 'end-of-the-line' && !!JSON.parse(localStorage.getItem('kickline.progress')).stats['story-deck-seven'])); assert.equal(await p.evaluate(() => __kickline.scene.mood === (__kickline.story.d.settings.cityMood || 'dusk')), true, 'the light is as it was');
  // out to the city's parks: nothing of it left
  await p.evaluate(() => { __kickline.openCity('moon-bowl'); }); await p.waitForTimeout(200); assert.deepEqual(await p.evaluate(() => [__kickline.story.on, document.body.classList.contains('story')]), [false, false]);
  assert.deepEqual(errs, [], 'no page errors'); console.log(name + ': over the bridge, and back'); await c.close();
}
await browser.close(); srv.close(); console.log('corners smoke ok');
