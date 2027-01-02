// Your part in the real game on a phone, upright and on its side: lines that were skated are kept, the button turns up in the replay, nothing is cut off,
// it plays to a song of its own from line to line with the words on it, a line can be left out, and the video comes out in the shape that was asked for.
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
  const kinds = {}; for (const [name, w, h] of [['upright', 412, 915], ['sideways', 800, 360], ['desk', 1280, 800]]) {
    const errors = [], page = await browser.newPage({ viewport: { width: w, height: h }, ...(name === 'desk' ? {} : { isMobile: true, hasTouch: true }) }); page.on('pageerror', (e) => errors.push(e.stack || e.message)); await page.route('**/*', (rt) => (/^blob:|^data:/.test(rt.request().url()) || rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
    await page.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, coached: true, shadows: false, traffic: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); });
    await page.goto(`${origin}/index.html${name === 'desk' ? '' : '?app=android'}#harbor-plaza`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s.grounded, null, T);
    await page.mouse.click(w / 2, h / 3); await page.waitForFunction(() => window.__kickline.sound.live(), null, T);
    // four lines, each on the tape as it is skated (a slow machine would take minutes to skate them), called, banked and kept by the game itself
    const LINES = [[900, ['Kickflip']], [4200, ['Heelflip', 'Kickflip']], [12500, ['Tre Flip', 'Hardflip', 'Laser Flip']], [2600, ['Varial Kickflip', 'Ollie']]];
    for (const [k, [value, names]] of LINES.entries()) {
      const was = await page.evaluate(async ({ value, names, k }) => {
        const K = window.__kickline, { snapRide } = await import('./src/replay.js'), s = K.s, at = { ...s.pos }, T0 = K.g.time, n = names.length, long = 2.4 + n * 1.9; K.replays.clear(); K.sheet.clear();
        for (let i = 0; i <= long * 60; i++) { const u = i / 60, j = Math.floor((u - 1.6) / 1.9), v = u - 1.6 - j * 1.9, a = j >= 0 && j < n && v < 0.8 ? v / 0.8 : 0, f = snapRide(s, T0 + u); Object.assign(f, { pos: { x: at.x, y: at.y + 1.2 * Math.sin(Math.PI * a), z: at.z - 3 * (long - u) }, vel: { x: 0, y: 0, z: 3 }, yaw: 0, grounded: !a }); if (!a && i && !K.replays.f.at(-1).grounded) K.sheet.push(T0 + u, { name: names[j], points: value / n / n }); K.replays.push(f); }
        K.g.time = T0 + long; const c = K.combo, res = { value, label: names.join(' + '), names, count: n, mult: 1, base: value }; const tick = c.tick.bind(c); c.tick = (...q) => { c.tick = tick; return res; }; return K.takes.list.length;
      }, { value, names, k }); await page.waitForFunction((n) => window.__kickline.takes.list.length === n + 1, was, T);
    }
    assert.deepEqual(await page.evaluate(() => window.__kickline.takes.list.map((t) => t.value)), [12500, 4200, 2600, 900]); await page.evaluate(() => document.getElementById('tReplay').click()); await page.waitForFunction(() => window.__kickline.g.replay && document.getElementById('rPart').offsetParent, null, T); assert.equal(await page.textContent('#rPart'), 'Your part · 4 lines');
    await page.waitForFunction(() => document.getElementById('rSave').offsetParent, null, T); const on = await page.evaluate(() => { const ids = ['rPart', 'rEdit', 'rSave', 'rTag'], R = ids.map((i) => document.getElementById(i).getBoundingClientRect()), bad = []; R.forEach((a, i) => { if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) bad.push([ids[i], 'off']); R.slice(0, i).forEach((b, j) => { if (Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top)) bad.push([ids[i], ids[j]]); }); }); return bad; }); assert.deepEqual(on, [], name); if (process.env.PART_SHOT) await page.screenshot({ path: `${process.env.PART_SHOT}-${name}-0.png` });
    await page.click('#rPart'); await page.waitForFunction(() => window.__kickline.room && window.__kickline.room.on && window.__kickline.g.replay.part, null, T);
    const lay = await page.evaluate(() => { const box = document.getElementById('partRoom'), R = (e) => e.getBoundingClientRect(), all = [...box.querySelectorAll('button')], bad = []; for (const b of all) { const r = R(b); if (r.height < 44 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight + 1) bad.push([b.id || b.textContent, r.width, r.height, b.scrollWidth, b.clientWidth]); for (const c of all) if (c !== b) { const q = R(c); if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) bad.push([b.id, 'on', c.id]); } } return { bad, n: all.length, share: R(box).height / innerHeight, under: ['tools', 'rBars', 'rTag', 'rPart', 'rEdit', 'rSave'].filter((i) => document.getElementById(i).offsetParent && document.getElementById(i).offsetWidth) }; });
    assert.deepEqual(lay.bad, [], name); assert.equal(lay.n, 10); assert.ok(lay.share < (h > w ? 0.3 : 0.45), `${name}: ${lay.share} of the screen`); assert.deepEqual(lay.under, []);
    // it waits for its song, then keeps time with it
    const at = await page.waitForFunction(() => { const q = window.__kickline.g.replay; if (q.held || q.s <= 1.2) return false; const R = window.__kickline.room, r = R.play, c = R.clock(); r.advance(0); return { off: c - r.s, song: document.getElementById('prSong').textContent, lines: R.part.lines, beat: R.part.beat, long: R.part.long }; }, null, T).then((q) => q.jsonValue());
    // (the opening title, where it is up for sure: a slow machine's one long frame went right past it)
    Object.assign(at, await page.evaluate(async () => { const R = window.__kickline.room; R.halt(); R.play.seek(1.3); for (let i = 0; i < 3; i++) await new Promise((ok) => requestAnimationFrame(ok)); const px = R.over.getContext('2d').getImageData(0, 0, R.over.width, R.over.height).data; let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 200) n++; return { n, card: R.words().card }; }));
    assert.ok(Math.abs(at.off) < 0.35, JSON.stringify(at)); assert.ok(at.n > 300 && at.card.big.length > 1 && at.card.small.length > 2, JSON.stringify(at)); assert.equal(at.song, 'Night Bus'); assert.equal(at.lines, 4); if (process.env.PART_SHOT) await page.screenshot({ path: `${process.env.PART_SHOT}-${name}-1.png` });
    // the skater is in the free part of the picture in every scene, the calls on it are that line's
    const scenes = await page.evaluate(async () => {
      const K = window.__kickline, R = K.room, out = [], two = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); R.halt(); for (const S of R.part.scenes) { R.play.seek(S.from + Math.min(S.long - 0.2, S.hit + 0.15)); await two(); await two(); const c = K.scene.camera, f = R.play.advance(0).frame, v = c.position.clone().set(f.pos.x, f.pos.y + 0.8, f.pos.z); c.updateMatrixWorld(); v.project(c); const w = R.words(); out.push({ x: (v.x + 1) / 2, y: ((1 - v.y) / 2) * innerHeight / document.getElementById('partRoom').getBoundingClientRect().top, calls: w.calls && w.calls.names, names: S.take.names, again: !!S.again, near: Math.hypot(c.position.x - f.pos.x, c.position.z - f.pos.z) }); } return out;
    }); assert.equal(scenes.length, 5); for (const q of scenes) { assert.ok(q.x > 0.1 && q.x < 0.9 && q.y > 0.03 && q.y < 0.97 && q.near < 30, `${name} ${JSON.stringify(q)}`); if (q.again) assert.equal(q.calls, null); else assert.deepEqual(q.calls, q.names.slice(0, q.calls.length)); } assert.deepEqual(scenes.at(-2).names, LINES[2][1]);
    // a line left out, another song, no music
    await page.click('#prLines button:nth-child(2)'); assert.deepEqual(await page.evaluate(() => [window.__kickline.room.part.lines, document.querySelectorAll('#prLines [aria-pressed=false]').length]), [3, 1]); const cams = () => page.evaluate(() => JSON.stringify(window.__kickline.room.part.scenes.map((s) => s.edit.shots.map((q) => q.cam)))); const c0 = await cams(); await page.click('#prTurn'); assert.notEqual(await cams(), c0); await page.click('#prSong'); await page.waitForFunction(() => document.getElementById('prSong').textContent === 'Concrete Jungle', null, T); await page.click('#prSong'); await page.waitForFunction(() => document.getElementById('prSong').textContent === 'No music' && !window.__kickline.g.replay.held && window.__kickline.room.radio === null, null, T);
    if (name === 'upright') {
      // the video, square, with the music, from the top to the end
      await page.evaluate(() => { const R = window.__kickline.room; R.station = 'nightbus'; for (const t of window.__kickline.takes.list.slice(1)) R.without.add(t.id); R.make(); while (document.getElementById('prShape').textContent !== 'Square') { document.getElementById('prShape').click(); R.draw(); } });
      const long = await page.evaluate(() => window.__kickline.room.part.long); await page.evaluate(() => { const B = document.body; new MutationObserver((l, o) => { if (B.classList.contains('filming')) { o.disconnect(); window.__from = window.__kickline.room.play.s; } }).observe(B, { attributes: true }); }); await page.click('#prSave'); await page.waitForFunction(() => document.body.classList.contains('filming') && window.__from !== undefined, null, T); assert.equal(await page.evaluate(() => document.getElementById('partRoom').offsetHeight), 0, 'no panel in the picture'); assert.ok(await page.evaluate(() => window.__from < 0.5), 'from the top');
      await page.waitForFunction(() => document.querySelector('.modal:not(.hide) video') && document.querySelector('.modal:not(.hide) video').videoWidth, null, T); const v = await page.evaluate(async () => { const q = document.querySelector('.modal:not(.hide) video'), K = window.__kickline, buf = await (await fetch(q.src)).arrayBuffer(); let end = 0, peak = 0; try { const a = await new AudioContext().decodeAudioData(buf.slice(0)); end = a.duration; const d = a.getChannelData(0); for (let i = 0; i < d.length; i += 7) peak = Math.max(peak, Math.abs(d[i])); } catch { /* this browser can't */ } return { w: q.videoWidth, h: q.videoHeight, end, peak, size: buf.byteLength, open: K.room.on, held: K.g.replay.held, s: K.g.replay.s, filming: document.body.classList.contains('filming') }; });
      assert.ok(Math.abs(v.w - v.h) <= 16, JSON.stringify(v)); assert.ok(v.open && v.held && !v.filming && v.s === 0 && v.size > 20000, JSON.stringify(v)); if (v.end) { assert.ok(v.end > long - 1.5 && v.end < long + 3, `${v.end} s for ${long}`); assert.ok(v.peak > 0.02, `music in it: ${v.peak}`); } kinds.video = v; await page.evaluate(() => window.__kickline.closeAll());
    }
    await page.click('#prDone'); await page.waitForFunction(() => !window.__kickline.g.replay && !document.body.classList.contains('parting') && window.__kickline.scene.camera.view?.enabled !== true && window.__kickline.room.radio === null, null, T); assert.deepEqual(errors, [], name); console.log('part', name, JSON.stringify({ ...at, card: undefined, cams: scenes.length, share: +lay.share.toFixed(2) })); await page.close();
  }
  console.log('part OK', JSON.stringify(kinds));
} finally { await browser.close(); srv.close(); }
