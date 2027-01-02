// Story mode in the app, played on a Pixel 10 (portrait, then landscape) and on the web page:
// 1. the web page doesn't load a byte of it;
// 2. the menu card starts it, the opening plays and can be skipped, the first mission is played to its end
//    with real board events, dialogue advances by tap, the city map opens, jobs and medals are shown;
// 3. nothing of it lies under the status bar, the camera or the gesture bar, or over the thumb controls;
// 4. leaving, reloading and continuing puts you back in the same mission; the free parks are as before.
// The game draws only the frames looked at, so it runs at full speed on a machine with no GPU.
// Run: npm run test:browser
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), SHOTS = process.env.STORY_SHOTS || '';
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

async function open(view, url, errs, asked) {
  const c = await browser.newContext({ viewport: { width: view.w, height: view.h }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
  const p = await c.newPage(); p.setDefaultTimeout(60000);
  p.on('pageerror', (e) => errs.push(String(e.stack || e)));
  await c.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  p.on('request', (r) => asked.push(r.url()));
  await p.addInitScript((ins) => {
    if (!localStorage.getItem('kickline.seen2')) localStorage.setItem('kickline.seen2', '{"v":true}');
    addEventListener('DOMContentLoaded', () => { for (const [k, v] of Object.entries(ins)) document.documentElement.style.setProperty('--' + k, v + 'px'); });
  }, view.in);
  const start = async () => {
    await p.waitForFunction(() => !!window.__kickline);
    await p.evaluate(() => { const S = __kickline.scene, r = S.render.bind(S); window.__draw = 0; S.render = () => { if (window.__draw > 0) { r(); window.__draw--; } }; });
  };
  await p.goto(BASE + url, { timeout: 180000 }); await start();
  return { c, p, start };
}
const until = async (p, f, a, ms = 60000) => {
  try { return await p.waitForFunction(f, a, { timeout: Math.max(ms, +process.env.WAIT || 0) }); } catch (e) {
    const S = await p.evaluate(() => { const S = __kickline.story; return JSON.stringify({ on: S.on, view: __kickline.g.view, fading: S.fading, count: S.count, card: S.card, cine: S.cine && [S.cine.i, S.cine.t], talk: S.talk && [S.talk.who, S.talk.i, S.talk.n], run: S.run && [S.run.m.id, S.run.i, S.run.t], modal: [...document.querySelectorAll('.modal:not(.hide)')].map((m) => m.id) }); });
    throw new Error('waited for ' + f + ' ' + S);
  }
};
// the rest of a conversation, look and tap in one go (a slow machine may close it between the two)
const through = (p) => p.evaluate(async () => { for (let i = 0; i < 2000 && __kickline.story.talk; i++) { if (!__kickline.story.fading) document.getElementById('stNext').click(); await new Promise((r) => setTimeout(r, 30)); } });
const settled = (p) => until(p, () => !__kickline.story.fading && !__kickline.story.cine);

// ---- the web page ----
{
  const errs = [], asked = [], { c, p } = await open({ w: 1280, h: 800, in: {} }, '', errs, asked);
  assert.equal(await p.evaluate(() => __kickline.story), null, 'no story on the web page');
  assert.ok(!asked.some((u) => u.includes('/story/')), 'and none of its files asked for');
  await c.close(); console.log('web page: not loaded');
}

const only = process.argv[2];
for (const [name, view] of Object.entries(VIEWS)) {
  if (only && only !== name) continue;
  const errs = [], { c, p, start } = await open(view, '?app=android&q=low', errs, []);
  const shot = async (n) => { if (!SHOTS) return; await p.evaluate(() => { window.__draw = 2; }); await p.waitForFunction(() => window.__draw === 0 || !!document.querySelector('.modal:not(.hide)') || __kickline.g.view !== 'play'); await p.screenshot({ path: `${SHOTS}/story-${name}-${n}.png` }); };
  // inside the safe area, on top where it is, and not over any of `clear`
  const placed = async (sel, clear = []) => {
    const r = await p.evaluate(([s, clr, ins]) => {
      const e = document.querySelector(s), b = e.getBoundingClientRect(), t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      const hit = clr.filter((q) => { const o = document.querySelector(q).getBoundingClientRect(); return o.width && b.left < o.right - 1 && b.right > o.left + 1 && b.top < o.bottom - 1 && b.bottom > o.top + 1; });
      return { in: b.width > 0 && b.left >= ins.sal - 0.5 && b.top >= ins.sat - 0.5 && b.right <= innerWidth - ins.sar + 0.5 && b.bottom <= innerHeight - ins.sab + 0.5, top: !!t && (e.contains(t) || t.contains(e)), hit, box: [b.left, b.top, b.right, b.bottom].map(Math.round) };
    }, [sel, clear, view.in]);
    assert.ok(r.in, `${name}: ${sel} inside the safe area ${r.box}`); assert.ok(r.top || sel === '#stRadio', `${name}: ${sel} not covered`); assert.deepEqual(r.hit, [], `${name}: ${sel} over ${r.hit}`);
  };
  const PADS = ['#stick', '#tbtns', '#tools', '#hud .tl', '#hud .tr'];

  await placed('#stStart'); await shot('menu');
  await p.tap('#stStart'); await until(p, () => !!__kickline.story.cine);
  await placed('#stCineSkip'); await shot('opening');
  await until(p, () => __kickline.story.cine.t > 0.4 && !__kickline.story.fading); await p.tap('#stCine'); await until(p, () => __kickline.story.cine.i >= 1);
  await until(p, () => !__kickline.story.fading); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled(p);
  await placed('#stCard', PADS); await until(p, () => !document.getElementById('stRadio').classList.contains('off')); await placed('#stRadio', PADS); await shot('start');

  // over to Pim: stop beside them and the conversation starts by itself
  await p.evaluate(() => { const S = __kickline.story; S.fade(() => S.put({ ...S.beside('pim', null, 5.5), speed: 0 })); }); await settled(p);
  await until(p, () => !document.getElementById('stTalk').classList.contains('hide')); await placed('#stTalk', PADS); await shot('near');
  await p.evaluate(() => { const S = __kickline.story; S.put({ ...S.beside('pim', null, 3), speed: 0 }); });
  await until(p, () => !!__kickline.story.talk && !__kickline.story.fading); await placed('#stNext'); await placed('#stSkip');
  await until(p, () => __kickline.story.talk.n > 20); await shot('talk');
  const seen = await p.evaluate(() => { const S = __kickline.story, q = S.view.people.get('pim'), a = S.d.s().pos; return { n: q.sk.root.visible, me: Math.hypot(a.x - q.s.pos.x, a.z - q.s.pos.z) }; });
  assert.ok(seen.n && seen.me > 1.4 && seen.me < 3, 'face to face ' + JSON.stringify(seen));
  await p.tap('#stNext'); await until(p, () => { const t = __kickline.story.talk; return !t || t.i > 0 || t.n >= t.lines[0].text.length; }); await through(p);
  await until(p, () => !!__kickline.story.run && !__kickline.story.frozen);
  assert.equal(await p.evaluate(() => __kickline.story.run.m.id), 'new-wheels'); await placed('#stCard', PADS); await shot('mission');

  // the first step with the board itself: an ollie into a kickflip, then a grind, through the game's own scoring
  await p.evaluate(() => { const S = __kickline.story; S.trick({ name: 'Kickflip', flips: ['Kickflip'], spin: 0 }); });
  await until(p, () => document.querySelectorAll('#stCard .chips .ok').length === 1);

  // leave mid-mission, reload, continue: same mission
  await p.evaluate(() => { document.getElementById('tMap').click(); }); assert.equal(await p.evaluate(() => [__kickline.story.on, document.body.classList.contains('story')].join()), 'false,false');
  await p.reload({ timeout: 180000 }); await start(); await until(p, () => !!document.getElementById('stStart')); assert.match(await p.textContent('#stStart'), /Continue/);
  await p.tap('#stStart'); await until(p, () => !!__kickline.story.run); assert.equal(await p.evaluate(() => __kickline.story.run.m.id), 'new-wheels', 'picked up where it was left');

  // a whole chapter, every step met through the same doors the game uses
  const playChapter = (ch) => p.evaluate(async (ch) => {
    const S = __kickline.story, wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = [], C = (await import('./src/story/book.js')).CHAPTERS[ch], mine = (m) => m && C.missions.includes(m);
    const calm = async () => { for (let i = 0; i < 400 && (S.fading || S.count > 0 || (S.run && S.run.st.start && !S.run.live)); i++) await wait(10); };
    const talk = async () => { for (let i = 0; i < 60 && (S.talk || S.fading); i++) { if (S.talk && !S.fading) S.endTalk(true); await wait(40); } await calm(); };
    const T = { '@flat': { name: 'Casper' }, '@pivot': { name: 'Pivot' }, '@flip': { name: 'Kickflip', flips: ['Kickflip'] }, '@rail': { name: '50-50 Grind' }, '@coping': { name: 'Rock to Fakie' }, '@stairs': { name: 'Down 5 stairs' }, '@table': { name: 'Over a lunch table' }, '@gap': { name: '4 m gap' }, '@slappy': { name: 'Slappy 50-50 Grind' }, '@wallplant': { name: 'Wallplant' }, '@plant': { name: 'Invert' }, '@natas': { name: 'Natas Spin 720' }, '@bench': { name: 'Over a bench' }, '@hippie': { name: 'Hippie Jump' }, '@bar': { name: 'Over a rail, board under it' } };
    const at = (x, z) => { const s = S.d.s(); s.pos.x = x; s.pos.z = z; s.pos.y = S.world.height(x, z); s.vel = { x: 0, y: 0, z: 0 }; };
    const play = async () => {
      for (let guard = 0; S.run && guard < 80; guard++) {
        await calm(); if (!S.run) break; const r = S.run, st = r.st, sp = st.zone && S.world.spot(st.zone), lot = st.zone && !sp && S.world.pockets.find((q) => q.id === st.zone), z = sp ? sp.start : lot && { x: lot.center[0], z: lot.center[1] }; if (z) at(z.x, z.z);
        if (st.type === 'talk') { S.armed = false; S.meet(st.who); await wait(30); await talk(); }
        else if (st.type === 'trick') { const k = st.list ? st.list[r.got.length] : st.name; S.trick(T[k] || { name: k, spin: +k || 0, flips: [] }); }
        else if (st.type === 'follow' && st.hold) { r.held = st.hold; const q = r.rider(); at(q.x - Math.sin(q.yaw) * 7, q.z - Math.cos(q.yaw) * 7); await wait(60); }
        else if (st.type === 'follow') { r.d = r.track.len; const q = r.rider(); at(q.x, q.z); await wait(60); }
        else if (st.type === 'build') { const M = __kickline.maker; S.d.s().grounded = true; if (!M.on) S.build(); if (M.on) { M.at.x = 76; M.at.z = 134 + 9 * (S.pieces().length / 7); M.at.yaw = 0; M.put(); if (M.on) throw new Error('cannot put it down: ' + M.why); } }
        else if (st.type === 'line' || st.type === 'score') S.bank({ count: 5, value: 2600 });
        else if (st.type === 'air') S.event({ type: 'land', height: st.h + 0.2 });
        else { const q = st.to || (st.items ? st.items.find((_, i) => !r.got.includes(i)) : st.pts[r.n]); at(q[0], q[1]); if (q[3] !== undefined) S.d.s().pos.y = q[3] - 1; await wait(40); }
        await wait(20);
      }
    };
    await play();
    for (let guard = 0; mine(S.log.next()) && guard < 12; guard++) { const m = S.log.next(); if (!S.run) { for (let i = 0; i < 20 && !S.run && !S.log.has(m.id); i++) { S.armed = false; S.meet(m.giver); await wait(30); await talk(); if (!S.run) await wait(150 * i); } } await play(); log.push(m.id); await calm(); }
    return { done: Object.keys(S.log.d.done).filter((id) => C.missions.some((m) => m.id === id)), cine: !!S.cine, all: C.missions.map((m) => m.id) };
  }, ch);
  const ending = async (n0) => { for (let i = 0; i < 3; i++) { await until(p, (n) => { const S = __kickline.story; return !S.cine || (!S.fading && S.cine.i >= n && S.cine.t > 0.6); }, i); await shot(n0 + (i + 1)); await p.evaluate(() => document.getElementById('stCine').click()); } };
  const one = await playChapter(0); assert.deepEqual(one.done, one.all, 'every mission, in order'); assert.ok(one.cine, 'then the ending plays'); await ending('ending');
  await until(p, () => !document.getElementById('stResult').classList.contains('hide')); await placed('#stResBtns button'); await shot('chapter-end'); assert.match(await p.textContent('#stResBtns button'), /Chapter Two/); await p.tap('#stResBtns button');
  assert.ok(await p.evaluate(() => { const L = JSON.parse(localStorage.getItem('kickline.progress')); return !!L.stats['story-hoodie-stretch']; }), 'the hoodie is in the Locker');

  // Chapter Two opens by itself; a save made by the version before it (Chapter One done, nothing else) gets there too
  await until(p, () => !!__kickline.story.cine && __kickline.story.cine.t > 1 && !__kickline.story.fading); await shot('two-opening');
  await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled(p); assert.match(await p.textContent('#stCard'), /Find Pim/); assert.match(await p.textContent('#hMode'), /Chapter Two/);
  assert.deepEqual(await p.evaluate(() => ['finch', 'vale', 'odette', 'bix'].map((id) => __kickline.story.view.at(id).here)), [false, false, true, true], 'who is in town');
  await p.evaluate(() => { const S = __kickline.story; S.fade(() => { S.put({ ...S.beside('odette', null, 4), speed: 0 }); S.armed = false; }); }); await settled(p); await until(p, () => __kickline.story.view.people.has('odette')); await shot('odette');
  const two = await playChapter(1); assert.deepEqual(two.done, two.all, 'Chapter Two, every mission, in order'); assert.ok(two.cine); await ending('two-ending');
  await until(p, () => !document.getElementById('stResult').classList.contains('hide')); await placed('#stResBtns button'); await shot('two-end'); assert.match(await p.textContent('#stResBtns button'), /Chapter Three/); await p.tap('#stResBtns button');
  assert.deepEqual(await p.evaluate(() => { const S = __kickline.story, a = S.view.at('finch'); return [a.here, a.x, a.z, S.log.finished, S.ch.id]; }), [true, 187, -164, false, 'ch3'], 'Finch lives at the foot of the Titan now');
  // Chapter Three: its opening, every mission, and the whole line with everybody behind you
  await until(p, () => !!__kickline.story.cine && __kickline.story.cine.t > 1 && !__kickline.story.fading); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled(p); await shot('three');
  const three = await playChapter(2); assert.deepEqual(three.done, three.all, 'Chapter Three, every mission, in order'); assert.ok(three.cine); await ending('three-ending');
  await until(p, () => !document.getElementById('stResult').classList.contains('hide')); await placed('#stResBtns button'); await shot('three-end'); assert.match(await p.textContent('#stResBtns button'), /Chapter Four/); await p.tap('#stResBtns button');
  // Chapter Four: chalk on the street, somebody small who leads, and the rain that takes it all
  await until(p, () => !!__kickline.story.cine && __kickline.story.cine.i === 1 && __kickline.story.cine.t > 0.6 && !__kickline.story.fading); assert.ok(await p.evaluate(() => { const c = __kickline.story.view.chalk; return c.visible && c.geometry.index.count > 500; }), 'the first line is on the street'); await shot('four-opening');
  await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled(p); assert.ok(await p.evaluate(() => __kickline.story.view.chalk.visible), 'and still there when you go to look');
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('size-two')); }); await until(p, () => !!__kickline.story.run.live && __kickline.story.run.t > 2);
  const lead = await p.evaluate(() => { const S = __kickline.story, a = S.rival, s = S.d.s().pos, q = S.view.people.get('juno').sk.root; return { who: a.who, v: a.pose.v, far: Math.hypot(a.pose.x - s.x, a.pose.z - s.z), size: q.scale.x, drawn: q.visible }; }); assert.ok(lead.who === 'juno' && lead.v > 4 && lead.far > 8 && lead.size === 0.8 && lead.drawn, JSON.stringify(lead)); await shot('four-follow');
  await until(p, () => __kickline.story.run.losing !== null); await until(p, () => /Too far back/.test(document.getElementById('stCard').textContent)); await until(p, () => !document.getElementById('stResult').classList.contains('hide')); assert.match(await p.textContent('#stResult'), /You lost Juno/); await p.tap('#stResBtns [data-do="quit"]'); await settled(p);
  const four = await playChapter(3); assert.deepEqual(four.done, four.all, 'Chapter Four, every mission, in order'); assert.ok(four.cine);
  await until(p, () => __kickline.story.cine.i === 1 && !__kickline.story.fading && __kickline.story.cine.t > 3); const wet = await p.evaluate(() => { const v = __kickline.story.view; return [__kickline.scene.weather.rain, v.chalk.material.opacity, v.chalk.visible]; }); assert.ok(wet[0] > 0.8 && wet[2] && wet[1] > 0.05 && wet[1] < 0.7, 'it rains and the chalk goes ' + wet); await shot('four-rain');
  await until(p, () => __kickline.story.cine.i === 2 && !__kickline.story.fading && __kickline.story.cine.t > 2); assert.deepEqual(await p.evaluate(() => { const v = __kickline.story.view; return [__kickline.scene.weather.rain, v.chalk.visible, v.chalk.material.color.getHexString()]; }), [0, true, '7dff8a'], 'dry, and green'); await shot('four-green'); await p.evaluate(() => document.getElementById('stCineSkip').click());
  await until(p, () => !document.getElementById('stResult').classList.contains('hide')); await shot('four-end'); assert.match(await p.textContent('#stResBtns button'), /Chapter Five/); await p.tap('#stResBtns button');
  // Chapter Five: green lines by day, Teo and the washing cart by night, and the light back as it was after
  const light = () => p.evaluate(() => { const S = __kickline.story; return [S.d.scene.mood, S.d.settings.cityMood, S.view.chalk.material.color.getHexString()]; }), own = await p.evaluate(() => __kickline.story.d.settings.cityMood);
  await until(p, () => !!__kickline.story.cine && __kickline.story.cine.i === 1 && __kickline.story.cine.t > 0.6 && !__kickline.story.fading); assert.deepEqual(await light(), [own, own, '7dff8a'], 'green, in the city\'s own light'); await shot('five-opening');
  await until(p, () => __kickline.story.cine.i === 2 && __kickline.story.cine.t > 3 && !__kickline.story.fading); await shot('five-curb');
  await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled(p);
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('before-the-birds'), 1); }); await until(p, () => __kickline.story.d.scene.mood === 'night' && !__kickline.story.fading); assert.deepEqual(await light(), ['night', own, '7dff8a'], 'night, and the setting is untouched');
  await p.evaluate(() => { const S = __kickline.story; S.fade(() => { S.put({ ...S.beside('teo', null, 4.6), speed: 0 }); S.armed = false; }); }); await settled(p); await until(p, () => !!__kickline.story.view.people.get('teo')?.sk.root.visible);
  assert.ok(await p.evaluate(() => { const S = __kickline.story, q = S.view.people.get('teo'), k = q.kit.root.position; return q.kit.root.visible && Math.hypot(k.x - q.s.pos.x, k.z - q.s.pos.z) < 1.6 && Math.abs(k.y - q.s.pos.y) < 0.2; }), 'with the cart beside them'); await shot('five-teo');
  // a change of settings in the middle of the night keeps the night
  await p.evaluate(() => { const S = __kickline.story; S.d.scene.applySettings(S.d.settings); }); assert.equal((await light())[0], 'night'); await p.evaluate(() => __kickline.story.quit()); await settled(p); assert.equal((await light())[0], own, 'and day again when you drop it');
  const five = await playChapter(4); assert.deepEqual(five.done, five.all, 'Chapter Five, every mission, in order'); assert.ok(five.cine);
  await until(p, () => __kickline.story.cine.i === 0 && !__kickline.story.fading && __kickline.story.cine.t > 2); assert.equal((await light())[0], 'night'); await shot('five-end-1');
  await until(p, () => __kickline.story.cine.i === 1 && !__kickline.story.fading && __kickline.story.cine.t > 4); const off = await p.evaluate(() => { const v = __kickline.story.view; return [__kickline.scene.weather.rain > 0, v.chalk.material.opacity]; }); assert.ok(!off[0] && off[1] > 0.02 && off[1] < 0.6, 'Teo\'s brush, not the rain ' + off); await shot('five-end-2');
  await until(p, () => __kickline.story.cine.i === 2 && !__kickline.story.fading && __kickline.story.cine.t > 3); assert.deepEqual(await p.evaluate(() => { const v = __kickline.story.view, g = v.chalk.geometry; g.computeBoundingBox(); return [v.chalk.visible, g.index.count, g.boundingBox.min.y > 0.5, v.chalk.material.opacity]; }), [true, 6, true, 0.92], 'one footprint, on the wall'); await shot('five-end-3'); await p.evaluate(() => document.getElementById('stCineSkip').click());
  await until(p, () => !document.getElementById('stResult').classList.contains('hide')); await shot('five-end'); assert.match(await p.textContent('#stResBtns button'), /Chapter Six/); await p.tap('#stResBtns button');
  // Chapter Six: a blue line to a hydrant, and Ro, who is only there once you have caught up
  await until(p, () => !!__kickline.story.cine && __kickline.story.cine.i === 1 && __kickline.story.cine.t > 2 && !__kickline.story.fading); assert.deepEqual(await light(), [own, own, '5ab8ff'], 'blue, by day'); await shot('six-opening');
  await until(p, () => __kickline.story.cine.i === 2 && __kickline.story.cine.t > 2 && !__kickline.story.fading); await shot('six-round'); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled(p);
  const ro = () => p.evaluate(() => { const q = __kickline.story.view.people.get('ro'); return !!q && q.sk.root.visible; }); assert.equal(await ro(), false, 'nobody has met Ro');
  const six = await playChapter(5); assert.deepEqual(six.done, six.all, 'Chapter Six, every mission, in order'); assert.ok(six.cine);
  await until(p, () => __kickline.story.cine.i === 0 && !__kickline.story.fading && __kickline.story.cine.t > 2); assert.equal(await ro(), true); await shot('six-end-1');
  await until(p, () => __kickline.story.cine.i === 1 && !__kickline.story.fading && __kickline.story.cine.t > 2); await shot('six-end-2'); await until(p, () => __kickline.story.cine.i === 2 && !__kickline.story.fading && __kickline.story.cine.t > 2); await shot('six-end-3'); await p.evaluate(() => document.getElementById('stCineSkip').click());
  await until(p, () => !document.getElementById('stResult').classList.contains('hide')); await shot('six-end'); assert.match(await p.textContent('#stResBtns button'), /Chapter Seven/); await p.tap('#stResBtns button');
  // Chapter Seven: a red line to a bus stop, and a real bus: caught from behind, held on to, raced, and parked with Bev beside it
  await until(p, () => !!__kickline.story.cine && __kickline.story.cine.i === 1 && __kickline.story.cine.t > 2 && !__kickline.story.fading); assert.deepEqual(await light(), [own, own, 'ff6b5e'], 'red, by day'); await shot('seven-opening');
  await until(p, () => __kickline.story.cine.i === 2 && __kickline.story.cine.t > 2 && !__kickline.story.fading); await shot('seven-clock'); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled(p);
  const coach = () => p.evaluate(() => { const S = __kickline.story, c = S.bus(), T = __kickline.scene.traffic, q = S.view.people.get('bev'); return { c: c && { x: c.x, z: c.z, v: c.v, parked: c.parked, y: c.y }, drawn: !!T && T.bus.body.count, cars: T ? T.body.count : 0, bev: !!q && q.sk.root.visible, tag: !!S.view.busTag && S.view.busTag.visible }; });
  assert.equal((await coach()).c, null, 'no bus of the story\'s own yet');
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('the-twenty-four')); }); await until(p, () => !!__kickline.story.run.live && __kickline.story.run.t > 1); let bus = await coach();
  assert.ok(bus.c && !bus.c.parked && bus.c.v > 1 && bus.drawn === 1 && bus.cars === 1 && bus.tag && !bus.bev, 'the 24, with the street to itself: ' + JSON.stringify(bus)); assert.equal((await light())[0], 'night'); await shot('seven-bus');
  // up behind it, and GRAB (K) held: the game's own bumper
  await p.evaluate(() => { const K = __kickline, S = K.story; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK' })); window.__up = setInterval(() => { const c = S.bus(), s = K.s; if (K.tow || !c || c.parked) return; s.pos.x = c.x - c.dx * 6.4; s.pos.z = c.z - c.dz * 6.4; s.pos.y = 0; s.yaw = Math.atan2(c.dx, c.dz); s.vel = { x: c.dx * c.v, y: 0, z: c.dz * c.v }; s.grounded = true; s.bail = 0; }, 10); });
  await until(p, () => !!__kickline.tow && __kickline.story.run.held > 2); await placed('#stCard', PADS); assert.match(await p.textContent('#stCard'), /\d\/8 s/); await shot('seven-hold');
  assert.ok(await p.evaluate(() => { const c = __kickline.story.bus(), s = __kickline.s; return __kickline.tow.car === c && Math.abs(Math.hypot(c.x - s.pos.x, c.z - s.pos.z) - 6.22) < 0.5; }), 'on its bumper');
  await until(p, () => __kickline.story.run.i === 1 && !__kickline.story.fading); await p.evaluate(() => { clearInterval(window.__up); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyK' })); }); await until(p, () => !!__kickline.story.view.people.get('bev')?.sk.root.visible); bus = await coach();
  assert.ok(bus.c.parked && bus.c.v === 0 && Math.abs(bus.c.z + 43.5) < 0.01 && bus.bev && !bus.tag, 'and you are at the curb with it and Bev ' + JSON.stringify(bus)); assert.ok(!(await p.evaluate(() => !!__kickline.tow)), 'let go');
  await until(p, () => !!__kickline.story.talk && !__kickline.story.fading && __kickline.story.talk.n > 20); await shot('seven-bev'); await p.evaluate(() => { const S = __kickline.story; S.endTalk(false); }); await settled(p); await p.evaluate(() => { if (__kickline.story.run) __kickline.story.quit(); }); await settled(p);
  // the street without its traffic: the bus still comes
  await p.evaluate(() => { const S = __kickline.story; S.d.settings.traffic = false; S.start(S.log.find('the-24-express')); }); await until(p, () => !!__kickline.story.run.live && __kickline.story.run.t > 1); bus = await coach(); assert.ok(bus.drawn === 1 && bus.cars === 1, 'street life off ' + JSON.stringify(bus)); await shot('seven-race');
  await p.evaluate(() => { const S = __kickline.story; S.quit(); }); await settled(p); await until(p, () => __kickline.story.bus()?.parked && __kickline.scene.traffic?.body.count === 1); await p.evaluate(() => { __kickline.story.d.settings.traffic = true; }); await until(p, () => !!__kickline.scene.traffic && __kickline.scene.traffic.body.count > 3);
  await p.evaluate(() => { delete __kickline.story.log.d.done['the-twenty-four']; });
  const seven = await playChapter(6); assert.deepEqual(seven.done, seven.all, 'Chapter Seven, every mission, in order'); assert.ok(seven.cine);
  for (const i of [0, 1, 2]) { await until(p, (n) => __kickline.story.cine.i === n && !__kickline.story.fading && __kickline.story.cine.t > 2, i); bus = await coach(); assert.ok(bus.c.parked && Math.abs(bus.c.x - 5.6) < 0.01 && bus.drawn >= 1 && bus.bev, 'at the last stop ' + JSON.stringify(bus)); await shot('seven-end-' + (i + 1)); }
  await p.evaluate(() => document.getElementById('stCineSkip').click());
  await until(p, () => !document.getElementById('stResult').classList.contains('hide')); await shot('seven-end'); assert.match(await p.textContent('#stResBtns button'), /Chapter Eight/); await p.tap('#stResBtns button');
  // Chapter Eight: the red goes down the drain in real rain, and what you build stays
  const sky = () => p.evaluate(() => { const w = __kickline.scene.weather, b = __kickline.scene.rainbow; return { rain: w.rain, wet: w.wet, grey: w.grey, bow: !!b && b.mesh.visible }; });
  await until(p, () => !!__kickline.story.cine && __kickline.story.cine.i === 1 && __kickline.story.cine.t > 3 && !__kickline.story.fading); const red = await p.evaluate(() => { const c = __kickline.story.view.chalk; return [c.visible, c.material.color.getHexString(), c.material.opacity]; }); assert.ok(red[0] && red[1] === 'ff6b5e' && red[2] > 0.02 && red[2] < 0.6, 'washing off ' + red); assert.ok((await sky()).rain > 0.8); await shot('eight-opening');
  await until(p, () => __kickline.story.cine.i === 2 && __kickline.story.cine.t > 2 && !__kickline.story.fading); await shot('eight-drain'); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled(p);
  assert.equal(await p.evaluate(() => __kickline.story.view.chalk.visible), false, 'washed off'); assert.equal((await light())[0], own); assert.ok((await sky()).rain > 0.4, 'and still raining');
  // the build screen, opened by the game's own button: one piece, nothing to choose, only on the lot, and "Not now" leaves it for later
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('something-that-stays'), 1); S.armed = false; S.put({ x: 60, z: 118, yaw: 0, speed: 0 }); S.near = 'teo'; document.getElementById('stTalk').classList.remove('hide'); }); await until(p, () => document.getElementById('stTalk').classList.contains('hide')); assert.equal(await p.evaluate(() => __kickline.story.near), null, 'nothing to do off the lot');
  await p.evaluate(() => { __kickline.story.put({ x: 75.5, z: 150, yaw: 0, speed: 0 }); __kickline.story.armed = false; }); await until(p, () => !document.getElementById('stTalk').classList.contains('hide') && document.getElementById('stTalk').textContent === 'Put the ledge down'); await placed('#stTalk', PADS); await shot('eight-lot');
  await p.tap('#stTalk'); await until(p, () => __kickline.maker.on); assert.deepEqual(await p.evaluate(() => [document.querySelector('#make b').textContent, ...['mkKit', 'mkClear', 'mkShare', 'stTop'].map((id) => getComputedStyle(document.getElementById(id)).display)]), ['Ledge', 'none', 'none', 'none', 'none']); await placed('#mkPut'); await placed('#mkDone'); await shot('eight-build');
  await p.evaluate(() => { __kickline.maker.at.x = 60; __kickline.maker.at.z = 160; }); await until(p, () => document.getElementById('mkPut').disabled); await p.tap('#mkDone'); await until(p, () => !__kickline.maker.on); assert.equal(await p.evaluate(() => __kickline.story.pieces()), ''); assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('mkPut')).display !== 'none' && __kickline.story.run.st.type), 'build');
  await until(p, () => !document.getElementById('stTalk').classList.contains('hide')); await p.tap('#stTalk'); await until(p, () => __kickline.maker.on); await p.evaluate(() => { __kickline.maker.at.x = 73; __kickline.maker.at.z = 152; __kickline.maker.at.yaw = 0; }); await until(p, () => !document.getElementById('mkPut').disabled); await p.tap('#mkPut'); await until(p, () => __kickline.story.run.i === 2 && !__kickline.maker.on);
  await until(p, () => __kickline.maker.count === 1 && __kickline.world.height(73, 152) > 0.3); assert.equal(await p.evaluate(() => __kickline.story.pieces().length), 7); assert.ok(!(await p.evaluate(() => localStorage.getItem('kickline.built'))), 'not one of your own'); await shot('eight-ledge'); await p.evaluate(() => { const S = __kickline.story; S.quit(); S.log.d.yard = ''; }); await settled(p); await until(p, () => __kickline.maker.count === 0);
  // Lou's machine goes in front of them while they work
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('four-inches')); }); await until(p, () => !!__kickline.story.run.live && __kickline.story.run.t > 2); const lou = await p.evaluate(() => { const S = __kickline.story, q = S.view.people.get('lou'), a = S.rival.pose, k = q.kit.root.position; return { on: q.kit.root.visible, ahead: (k.x - a.x) * Math.sin(a.yaw) + (k.z - a.z) * Math.cos(a.yaw), v: a.v }; }); assert.ok(lou.on && lou.ahead > 1.2 && lou.ahead < 1.5 && lou.v > 3, JSON.stringify(lou)); await shot('eight-lou'); await p.evaluate(() => __kickline.story.quit()); await settled(p);
  const eight = await playChapter(7); assert.deepEqual(eight.done, eight.all, 'Chapter Eight, every mission, in order'); assert.ok(eight.cine); assert.equal(await p.evaluate(() => __kickline.story.pieces().length), 35, 'five pieces');
  for (const i of [0, 1, 2]) { await until(p, (n) => __kickline.story.cine.i === n && !__kickline.story.fading && __kickline.story.cine.t > 2, i); const w = await sky(); assert.ok(w.rain === 0 && w.bow, 'the sun, and a rainbow ' + JSON.stringify(w)); assert.equal((await light())[0], 'golden'); await shot('eight-end-' + (i + 1)); }
  await p.evaluate(() => document.getElementById('stCineSkip').click()); await until(p, () => !document.getElementById('stResult').classList.contains('hide')); await shot('eight-end'); assert.match(await p.textContent('#stResBtns button'), /Chapter Nine/); await p.tap('#stResBtns button');
  // Chapter Nine: Pim's camera gets what you really skate, and the sheet on the lot shows it
  await until(p, () => !!__kickline.story.cine && __kickline.story.cine.i === 0 && __kickline.story.cine.t > 1 && !__kickline.story.fading); await shot('nine-opening'); await p.evaluate(() => document.getElementById('stCineSkip').click()); await settled(p);
  await p.evaluate(() => { window.__draw = 1e9; const S = __kickline.story; S.start(S.log.find('hold-it-steady')); }); await until(p, () => !!__kickline.story.run.live && __kickline.story.run.t > 0.5, null, 180000);      // (every frame drawn from here: seconds each on GitHub's slowest machines)
  await p.evaluate(() => { const S = __kickline.story; window.__on = setInterval(() => { const q = S.run && S.run.rider(), s = S.d.s(); if (!q) return; s.pos.x = q.x - Math.sin(q.yaw) * 6; s.pos.z = q.z - Math.cos(q.yaw) * 6; s.pos.y = S.world.height(s.pos.x, s.pos.z); s.yaw = q.yaw; }, 40); }); await until(p, () => __kickline.story.reel.pics('dess').length >= 4);
  const got = await p.evaluate(() => { clearInterval(window.__on); window.__draw = 0; const P = __kickline.story.reel.pics('dess'), look = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lo = 255, hi = 0, sum = 0; for (let i = 0; i < d.length; i += 4) { lo = Math.min(lo, d[i + 1]); hi = Math.max(hi, d[i + 1]); sum += d[i + 1]; } return [c.width, c.height, hi - lo, sum]; }, a = look(P[0]), b = look(P.at(-1)); return { a, moved: a[3] !== b[3] }; });
  assert.deepEqual(got.a.slice(0, 2), [192, 108]); assert.ok(got.a[2] > 90 && got.moved, 'real pictures of it ' + JSON.stringify(got)); await p.evaluate(() => __kickline.story.quit()); await settled(p);
  assert.ok(await p.evaluate(() => { const v = __kickline.story.view; return !v.sheet || !v.sheet.root.visible; }), 'no sheet on the lot yet');
  const nine = await playChapter(8); assert.deepEqual(nine.done, nine.all, 'Chapter Nine, every mission, in order'); assert.ok(nine.cine);
  const sheet = () => p.evaluate(() => { const S = __kickline.story, q = S.view.sheet; return { up: !!q && q.root.visible, film: S.film, pic: q && q.sig instanceof HTMLCanvasElement }; });
  await until(p, () => __kickline.story.cine.i === 0 && !__kickline.story.fading && __kickline.story.filmT > 2.6 && __kickline.story.view.sheet && __kickline.story.view.sheet.sig instanceof HTMLCanvasElement); assert.deepEqual(await sheet(), { up: true, film: 'all', pic: true }); assert.equal((await light())[0], 'night'); await shot('nine-end-1');
  await until(p, () => __kickline.story.cine.i === 2 && !__kickline.story.fading && __kickline.story.cine.t > 1); assert.equal((await sheet()).film, 'pim'); await shot('nine-end-3');
  await p.evaluate(() => document.getElementById('stCineSkip').click()); await until(p, () => !document.getElementById('stResult').classList.contains('hide')); await shot('nine-end'); assert.match(await p.textContent('#stResBtns button'), /Chapter Ten/); await p.tap('#stResBtns button');
  // (Chapters Ten and Eleven, in the other towns, and Twelve, in the dark, have tests of their own: corners, highwater and lights.smoke.mjs)
  await until(p, () => !!__kickline.story.cine && !__kickline.story.fading); await p.evaluate(async () => { const S = __kickline.story; for (const c of (await import('./src/story/book.js')).CHAPTERS.slice(9)) for (const m of c.missions) S.log.finish(m.id, 1); S.gather(); document.getElementById('stCineSkip').click(); }); await settled(p);
  assert.equal((await light())[0], own); assert.equal((await sky()).rain, 0); assert.equal(await p.evaluate(() => __kickline.maker.count), 5, 'and it is still there');
  bus = await coach(); assert.ok(bus.c.parked && Math.abs(bus.c.x + 27.4) < 0.01, 'the 24 lives in its bay now');
  assert.ok(await p.evaluate(() => __kickline.story.log.finished && !__kickline.story.run)); await until(p, () => !__kickline.story.frozen);
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('one-push')); }); await until(p, () => __kickline.story.count > 0 && !__kickline.story.fading && __kickline.story.riders.length === 5); assert.ok(await p.evaluate(() => { const S = __kickline.story, c = S.d.scene.camera.position, q = S.d.s().pos; return c.y > q.y + 1.2 && Math.hypot(c.x - q.x, c.z - q.z) < 8; }), 'the camera is up there with you from the first moment'); await shot('line-up');
  await until(p, () => !!__kickline.story.run.live);
  // you go down the middle at 9 m/s: they drop in behind, one by one, on the ground, never on top of you or each other
  const crew = await p.evaluate(() => {
    const S = __kickline.story, s = S.d.s(), W = S.world; let jump = 0, near = 9, off = 0; const was = {}; s.pos = { x: -60, y: W.height(-60, -204), z: -204 }; s.yaw = 0; S.lineUp();
    for (let i = 0; i < 900; i++) {
      const z = -204 + i * 9 / 60, x = -60 + Math.sin(i / 90) * 2; s.pos = { x, y: W.height(x, z), z }; s.vel = { x: 0, y: 0, z: 9 }; s.grounded = true; S.follow(1 / 60);
      const R = S.riders.filter((q) => q.who !== 'gerald');
      for (const q of R) { const a = was[q.who]; if (a) jump = Math.max(jump, Math.hypot(q.pose.x - a.x, q.pose.z - a.z)); was[q.who] = q.pose; off = Math.max(off, Math.abs(q.pose.y - W.height(q.pose.x, q.pose.z))); near = Math.min(near, Math.hypot(q.pose.x - x, q.pose.z - z), ...R.filter((o) => o !== q).map((o) => Math.hypot(q.pose.x - o.pose.x, q.pose.z - o.pose.z))); }
    }
    return { jump, near, off, behind: S.riders.filter((q) => q.who !== 'gerald').map((q) => +(s.pos.z - q.pose.z).toFixed(1)), v: S.riders[0].pose.v };
  });
  assert.ok(crew.jump < 0.45 && crew.near > 1.2 && crew.off < 0.3, 'they ride smoothly, apart, on the ground ' + JSON.stringify(crew)); assert.ok(crew.behind.every((d) => d > 0.2 && d < 3), 'at your shoulders ' + crew.behind);
  await shot('crew'); await p.evaluate(() => __kickline.story.quit());
  // two misses, and it offers more time
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('job-wholeline')); });
  for (const n of [1, 2]) { await until(p, () => !!__kickline.story.run.live && !__kickline.story.frozen); assert.equal(await p.evaluate(() => __kickline.story.run.st.time), 115); await p.evaluate(() => { __kickline.story.run.t = 114.99; }); await until(p, () => !document.getElementById('stResult').classList.contains('hide')); assert.equal(await p.evaluate(() => !!document.querySelector('#stResBtns [data-do="ease"]')), n === 2, 'miss ' + n); if (n === 1) await p.tap('#stResBtns [data-do="again"]'); }
  await placed('#stResBtns [data-do="ease"]'); await placed('#stResBtns [data-do="quit"]'); await shot('easier'); await p.tap('#stResBtns [data-do="ease"]'); await until(p, () => !!__kickline.story.run.live && !__kickline.story.frozen); assert.equal(await p.evaluate(() => __kickline.story.run.st.time), 138); await p.evaluate(() => __kickline.story.quit());
  // Gerald, in the air
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('job-gerald')); }); await until(p, () => !!__kickline.story.run.live && __kickline.story.run.t > 1.2); await shot('gerald'); await p.evaluate(() => __kickline.story.quit());
  // face to face with Finch, and up on the Titan's start line
  await until(p, () => !__kickline.story.frozen); await p.evaluate(() => __kickline.story.meet('finch')); await p.evaluate(() => { const S = __kickline.story; S.chat('finch', [{ who: 'finch', text: 'You didn\'t brake. Everybody brakes.' }], () => {}); });
  await until(p, () => !!__kickline.story.talk && !__kickline.story.fading && __kickline.story.talk.n > 30); await shot('finch'); await through(p); await settled(p);
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('the-long-wait')); }); await until(p, () => __kickline.story.count > 0 && !__kickline.story.fading); await shot('titan'); assert.ok(await p.evaluate(() => document.getElementById('stTalk').classList.contains('hide')), 'nobody to talk to on a start line'); assert.equal(await p.textContent('#hSpot'), 'Titan Mega'); await until(p, () => !!__kickline.story.run.live); await p.evaluate(() => __kickline.story.quit());

  // the map: people, jobs, a medal, and going to a job from it
  await until(p, () => !__kickline.story.frozen); await p.tap('#tCity'); await placed('#stMap [data-close]'); await placed('#stMapC'); await placed('#stSide');
  assert.deepEqual(await p.evaluate(() => [document.querySelectorAll('#stSide [data-job]').length, (document.getElementById('stSide').textContent.match(/In Fogline Heights/g) || []).length, (document.getElementById('stSide').textContent.match(/In Dry Fork/g) || []).length]), [50, 4, 5]); await shot('map');
  await p.tap('#stSide [data-job="job-guards"]'); await until(p, () => !!__kickline.story.talk && !__kickline.story.fading); await until(p, () => __kickline.story.talk.n > 10); await through(p);
  await until(p, () => !!__kickline.story.run && !__kickline.story.frozen); await placed('#stCard', PADS); await shot('job');
  await p.evaluate(() => { __kickline.story.run.t = 31.9; }); await until(p, () => !document.getElementById('stResult').classList.contains('hide')); assert.match(await p.textContent('#stResult'), /Out of time/); await placed('#stResBtns button'); await shot('late');
  await p.tap('#stResBtns [data-do="again"]'); await until(p, () => !!__kickline.story.run && !__kickline.story.frozen && __kickline.story.run.t < 5);
  await p.evaluate(() => { const S = __kickline.story; S.run.n = 3; const q = S.run.st.pts[3], s = S.d.s(); s.pos = { x: q[0], y: S.world.height(q[0], q[1]), z: q[1] }; });
  await until(p, () => !!document.querySelector('#stResult .medal.gold')); await shot('gold'); await p.tap('#stResBtns [data-do="done"]');

  // a race: 3, 2, 1, and the rival rides
  await p.evaluate(() => { const S = __kickline.story; S.start(S.log.find('job-block')); });
  await until(p, () => !document.getElementById('stCount').classList.contains('hide') && __kickline.story.count > 0); await shot('count');
  await until(p, () => __kickline.story.run.live && __kickline.story.run.t > 1.5); await shot('race');
  assert.ok(await p.evaluate(() => { const a = __kickline.story.rival.pose; return a.x > -38 && a.v > 6; }), 'Ines is on her way');
  // out to a normal park: the story is gone from the screen and from the streets
  await p.evaluate(() => { __kickline.openCity('moon-bowl'); }); await p.waitForTimeout(200);
  assert.deepEqual(await p.evaluate(() => [__kickline.story.on, getComputedStyle(document.getElementById('stTop')).display, getComputedStyle(document.getElementById('hCenter')).display !== 'none', __kickline.world.height(-46.2, 13.5) < 0.5]), [false, 'none', true, true]);
  assert.deepEqual(errs, [], 'no page errors'); console.log(name + ': played the chapter through'); await c.close();
}
await browser.close(); srv.close();
