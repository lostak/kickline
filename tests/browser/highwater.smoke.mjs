// Chapter Eleven, High Water, in the app on a Pixel 10 (upright, then on its side), from a save with the first ten chapters done:
// the 24 goes to a third town, Bev asks which when there is a choice, every mission is played to its end, the river comes down
// behind you, catches you if you stand still and is gone in the morning, and the gate it ran under stays up.
// The game draws only the frames looked at. Run: node tests/browser/highwater.smoke.mjs [portrait|landscape]; STORY_SHOTS=dir for pictures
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
// ten chapters done, and nothing of the eleventh; back in the city
const done = {}; for (const c of CHAPTERS.slice(0, 10)) for (const m of c.missions) done[m.id] = 1;
const SAVE = { v: 1, done, best: {}, stickers: [], seen: ['harbor-plaza', 'arrive:fogline', ...CHAPTERS.slice(1, 10).map((c) => 'opening:' + c.id)], active: null, ease: {}, pos: { x: -24, z: 4, yaw: 0 }, time: 9000, intro: true };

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
  const shot = async (n) => { if (!SHOTS) return; await p.evaluate(() => { window.__draw = 3; }); await p.waitForFunction(() => window.__draw === 0 || !!document.querySelector('.modal:not(.hide)')); await p.waitForTimeout(400); await p.screenshot({ path: `${SHOTS}/highwater-${name}-${n}.png` }); };
  const placed = async (sel, clear = []) => {
    const r = await p.evaluate(([s, clr, ins]) => { const b = document.querySelector(s).getBoundingClientRect(), hit = clr.filter((q) => { const o = document.querySelector(q).getBoundingClientRect(); return o.width && b.left < o.right - 1 && b.right > o.left + 1 && b.top < o.bottom - 1 && b.bottom > o.top + 1; }); return { in: b.width > 0 && b.left >= ins.sal - 0.5 && b.top >= ins.sat - 0.5 && b.right <= innerWidth - ins.sar + 0.5 && b.bottom <= innerHeight - ins.sab + 0.5, hit, box: [b.left, b.top, b.right, b.bottom].map(Math.round) }; }, [sel, clear, view.in]);
    assert.ok(r.in, `${name}: ${sel} inside the safe area ${r.box}`); assert.deepEqual(r.hit, [], `${name}: ${sel} over ${r.hit}`);
  };
  const PADS = ['#stick', '#tbtns', '#tools', '#hud .tl', '#hud .tr'], who = () => p.evaluate(() => { const S = __kickline.story; return Object.keys(S.homes()).filter((id) => S.view.at(id).here).sort(); });
  // what is up there now: the level, the town the story thinks it is in, how far the ground is from your feet
  const where = () => p.evaluate(() => { const S = __kickline.story, s = S.d.s(); return { here: S.here, level: S.d.level().key, off: +(s.pos.y - S.world.height(s.pos.x, s.pos.z)).toFixed(2), y: s.pos.y }; });

  await p.goto(BASE + `?app=android&q=${Q}`, { timeout: 180000 }); await start(); await until(() => !!document.getElementById('stStart')); assert.match(await p.textContent('#stStart'), /Chapter Eleven/); await p.tap('#stStart');
  await until(() => !!__kickline.story.cine && !__kickline.story.fading && __kickline.story.cine.t > 1); await shot('opening-1'); await p.evaluate(() => document.getElementById('stCine').click()); await until(() => __kickline.story.cine.i === 1 && !__kickline.story.fading && __kickline.story.cine.t > 1); await shot('opening-2'); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled();
  assert.equal((await where()).here, 'city'); let W = await who(); assert.ok(W.includes('bev') && W.includes('teo') && !W.includes('odell') && !W.includes('sol'), W.join());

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
      else { const q = st.items ? st.items.find((_, i) => !r.got.includes(i)) : st.pts[r.n]; at(q[0], q[1], st.items ? q[2] : q[3] && q[3] - 1); await wait(40); }
      await wait(20);
    }
    await calm(); return S.log.has(id) || (S.run ? S.run.i : 'dropped');
  }, [id, to]);
  const over = async (key) => { await until((k) => __kickline.story.on && __kickline.story.d.level().key === k && document.getElementById('loading').classList.contains('hide'), key); };

  // the old timetable, and Bev drives: a third town, its own people, your first look at it
  assert.equal(await play('end-of-the-line'), true); await over('city:dryfork'); await until(() => !!__kickline.story.cine && !__kickline.story.fading && __kickline.story.cine.t > 1.5); await shot('over-1'); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled();
  let w = await where(); assert.equal(w.here, 'dryfork'); assert.ok(Math.abs(w.off) < 0.1 && Math.abs(w.y) < 0.3, 'on your feet on Main Street ' + JSON.stringify(w)); assert.deepEqual(await who(), ['bev', 'bus24', 'odell', 'sol']);
  assert.match(await p.textContent('#stCard'), /Find Odell/); await placed('#stCard', PADS); await until(() => __kickline.story.bus()?.parked && __kickline.scene.traffic?.bus.body.count >= 1); await shot('arrived');

  // the map is this town's, with the river in it, and the 24 goes to two places from here
  await p.tap('#tCity'); await placed('#stMap [data-close]'); await placed('#stMapC'); await placed('#stSide'); assert.equal(await p.getAttribute('#stMapC', 'aria-label'), 'Map of Dry Fork'); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#stSide [data-bus]')].map((b) => b.dataset.bus)), ['city', 'fogline']); await shot('map'); await p.tap('#stMap [data-close]');
  // Bev in person asks where to, when nothing is waiting anywhere else; you can stay
  await p.evaluate(() => { const S = __kickline.story; S.armed = false; S.meet('bev'); }); await until(() => __kickline.story.card); await placed('#stResBtns button'); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#stResBtns button')].map((b) => b.textContent)), ['Kickline City', 'Fogline Heights', 'Stay here']); await shot('where-to'); await p.tap('#stResBtns [data-do="done"]'); await settled(); assert.equal((await where()).here, 'dryfork');

  // down into the river to the broom
  await p.evaluate(() => { const S = __kickline.story; S.armed = false; S.meet('odell'); }); await until(() => !!__kickline.story.talk && !__kickline.story.fading && __kickline.story.talk.n > 30); await placed('#stNext'); await shot('odell'); await p.evaluate(() => __kickline.story.endTalk(true)); await settled();
  assert.equal(await play('nothing-to-report'), true); assert.ok(await p.evaluate(() => __kickline.story.view.at('sol').here && __kickline.story.d.s().pos.y < -5), 'in the river');
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.next()); }); await until(() => __kickline.story.run?.live && __kickline.story.run.t > 1); assert.ok(await p.evaluate(() => { const S = __kickline.story, q = S.rival.pose; return Math.abs(S.view.people.get('sol').s.pos.y - S.world.height(q.x, q.z)) < 0.2; }), 'Sol rides on the floor of it');
  // (under Creosote Street, not over it)
  await p.evaluate(() => { __kickline.story.run.t = 12.6; }); await until(() => { const q = __kickline.story.rival?.pose; return q && q.z > -141; }); assert.ok(await p.evaluate(() => __kickline.story.view.people.get('sol').s.pos.y < -4), 'under the bridge'); await p.evaluate(() => __kickline.story.quit()); await settled();
  assert.equal(await play('sunday-sweeping'), true);

  // three gauges, one of them up on the Spur, and there only if you are up there
  assert.equal(await play('three-zeros', 0), 0); assert.deepEqual(await p.evaluate(() => { const S = __kickline.story, r = S.run, [x, z, y] = r.st.items[2], W = S.world; return [r.tick(0.01, { x, y: W.height(x, z), z }, W), S.view.items.filter((m) => m.userData.on).length, r.tick(0.01, { x, y, z }, W)]; }), [null, 3, 'tick']);
  await p.evaluate(() => __kickline.story.quit()); await settled(); assert.equal(await play('three-zeros'), true); W = await who(); assert.ok(W.includes('juno') && W.includes('teo'), W.join());
  assert.equal(await play('smells-like-it'), true); assert.equal(await play('somebody-has-to-say', 1), 1); await until(() => __kickline.scene.weather.rain > 0.2);
  // leave, reload, continue: the same step in the same town
  await p.evaluate(() => { document.getElementById('tMap').click(); }); await p.reload({ timeout: 180000 }); await start(); await until(() => !!document.getElementById('stStart')); await p.tap('#stStart'); await over('city:dryfork'); await settled(); assert.deepEqual(await p.evaluate(() => { const S = __kickline.story; return [S.here, S.run?.m.id, S.run?.i]; }), ['dryfork', 'somebody-has-to-say', 1]); assert.equal(await play('somebody-has-to-say'), true);

  // the river: dry until you go, then behind you, and it takes you if you stay where you are
  assert.ok(await p.evaluate(() => { const S = __kickline.story, f = S.world.storyProps[1]; return !S.water && f.h > -9 && S.view.sluice.userData.rack.position.y === 0; }), 'dry, and the gate is down');
  await p.evaluate(() => { const S = __kickline.story; S.armed = false; S.meet('odell'); }); await until(() => !!__kickline.story.talk && !__kickline.story.fading); await p.evaluate(() => __kickline.story.endTalk(true)); await until(() => __kickline.story.run?.live && !__kickline.story.fading);
  assert.ok(await p.evaluate(() => { const S = __kickline.story; return S.water.mesh.visible && S.run.front < S.d.s().pos.z - 20 && Object.keys(S.run.m.place).every((id) => S.view.at(id).here); })); await until(() => /The river is \d+ m behind you|right behind you/.test(document.getElementById('stCard').textContent)); await placed('#stCard', PADS); await shot('start');
  await until(() => __kickline.story.card); assert.match(await p.textContent('#stResult'), /The river got there first/); await placed('#stResBtns button'); await shot('wet'); await p.tap('#stResBtns [data-do="again"]'); await until(() => __kickline.story.run?.live && !__kickline.story.fading); assert.ok(await p.evaluate(() => { const S = __kickline.story; return S.run.front < S.d.s().pos.z - 20; }), 'and it starts from the top again');
  assert.equal(await play('high-water'), true); await until(() => !!__kickline.story.cine);
  for (const i of [0, 1, 2, 3]) { await until((n) => __kickline.story.cine.i === n && !__kickline.story.fading && __kickline.story.cine.t > 1.5, i); assert.deepEqual(await p.evaluate(() => { const S = __kickline.story; return [S.water.mesh.visible, S.view.at('odell').here]; }), [i < 3, true], 'picture ' + (i + 1)); await shot('end-' + (i + 1)); if (i < 3) await p.evaluate(() => document.getElementById('stCine').click()); }
  await p.evaluate(() => document.getElementById('stCineSkip').click()); await until(() => !document.getElementById('stResult').classList.contains('hide')); await placed('#stResBtns button'); assert.match(await p.textContent('#stResult'), /Chapter Eleven complete/); assert.match(await p.textContent('#stResBtns button'), /Start Chapter Twelve/); await shot('end'); await p.tap('#stResBtns button'); await settled();
  assert.ok(await p.evaluate(() => { const S = __kickline.story; return S.log.next().id === 'nine-oh-four' && S.world.storyProps[1].h < -50 && S.view.sluice.userData.rack.position.y > 4 && !!JSON.parse(localStorage.getItem('kickline.progress')).stats['story-deck-highwater']; }), 'the gate stays up, the deck is yours');
  // over to Fogline Heights from here, and nothing of the river comes along
  await p.tap('#tCity'); await p.tap('#stSide [data-bus="fogline"]'); await until(() => !!__kickline.story.talk && !__kickline.story.fading); await p.evaluate(() => __kickline.story.endTalk(true)); await over('city:fogline'); await settled(); assert.deepEqual(await p.evaluate(() => [__kickline.story.here, !!__kickline.story.water]), ['fogline', false]);
  await p.evaluate(() => { __kickline.openCity('moon-bowl'); }); await p.waitForTimeout(200); assert.deepEqual(await p.evaluate(() => [__kickline.story.on, document.body.classList.contains('story')]), [false, false]);
  assert.deepEqual(errs, [], 'no page errors'); console.log(name + ': the river came, and went'); await c.close();
}
await browser.close(); srv.close(); console.log('highwater smoke ok');
