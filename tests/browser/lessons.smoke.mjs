// "Show me" in the real game, on a phone upright and on its side and on a desktop: the button in the trick list opens the studio, nothing of it is
// cut off or too small to hit, the keys light up when the skater is doing it, every kind of place is drawn with somebody in it, and "Try it" goes back.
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
const shot = process.env.LESSON_SHOT;
try {
  const go = async (name, w, h) => {
    const errors = [], touch = name !== 'desk', page = await browser.newPage({ viewport: { width: w, height: h }, ...(touch ? { isMobile: true, hasTouch: true } : {}) }); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.setDefaultTimeout(300000);
    await page.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, coached: true, shadows: false, traffic: false, sound: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '"done"'); });
    await page.goto(`${origin}/index.html${touch ? '?app=android' : ''}#harbor-plaza`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s.grounded, null, T);
    // a phone with a notch on every side
    if (touch) await page.evaluate(() => { const r = document.documentElement.style; r.setProperty('--sat', '30px'); r.setProperty('--sab', '24px'); if (innerWidth > innerHeight) { r.setProperty('--sal', '34px'); r.setProperty('--sar', '20px'); } });
    await page.evaluate(() => document.getElementById('tMoves').click()); const list = await page.evaluate(() => { const all = [...document.querySelectorAll('#moveList li')], see = [...document.querySelectorAll('#moveList .see')]; return { rows: all.length, see: see.length, small: see.filter((b) => b.getBoundingClientRect().height < 44).length, over: all.filter((l) => { const b = l.querySelector('.see'); if (!b) return false; const r = b.getBoundingClientRect(); return [...l.children].some((c) => c !== b && c.getBoundingClientRect().right > r.left + 1); }).length }; });
    assert.equal(list.see, 87); assert.equal(list.small, 0); assert.equal(list.over, 0); assert.ok(list.rows - list.see <= 3, `${list.rows - list.see} without one`);
    await page.evaluate(() => document.querySelector('[data-see="Tre Flip"]').click()); await page.waitForFunction(() => window.__kickline.school && window.__kickline.school.on, null, T);
    const IDS = name === 'upright' || name === 'desk' ? ['Tre Flip', 'Boardslide', 'Invert', 'Wallride', 'Wallplant', 'Slappy', 'Natas Spin', 'Acid Drop', 'Coffin', 'Casper', 'Hippie Jump'] : ['Tre Flip', 'Invert', 'Casper'];
    for (const id of IDS) {
      const q = await page.evaluate(async (id) => {
        const S = window.__kickline.school, L = await import('./src/lessons.js'); S.show(id); S.held = true; const f = S.f, mid = f.marks.find((m) => /^(grindStart|lipStart|wallStart|wallPlant|coffinStart)$/.test(m.type)), k = f.keys.filter((a) => 'JLIK'.includes(a[0])).at(-1), t = mid ? mid.t + 0.25 : k ? k[1] + 0.06 : f.end / 2;
        for (let i = 1; i <= 40; i++) { S.t = (t * i) / 40; S.play(0); } await new Promise((r) => requestAnimationFrame(r)); S.play(0);
        const gl = S.canvas, c = document.createElement('canvas'); c.width = 96; c.height = 96; const x = c.getContext('2d', { willReadFrequently: true }); S.play(0); x.drawImage(gl, 0, 0, 96, 96); const px = x.getImageData(0, 0, 96, 96).data, seen = new Set(); for (let i = 0; i < px.length; i += 4) seen.add(`${px[i] >> 3},${px[i + 1] >> 3},${px[i + 2] >> 3}`);
        S.sk.root.updateMatrixWorld(true); const head = S.sk.parts.head.getWorldPosition(S.camera.position.clone()).project(S.camera), foot = S.sk.parts.board.getWorldPosition(S.camera.position.clone()).project(S.camera);
        const R = (e) => e.getBoundingClientRect(), css = getComputedStyle(document.documentElement), v = (n) => parseFloat(css.getPropertyValue(n)) || 0, box = S.box.querySelector('.glass'), bad = []; for (const e of box.querySelectorAll('button,h2,small,#lsSay,#lsKeys b')) { if (!e.offsetParent || !e.textContent) continue; const r = R(e); if (r.left < v('--sal') || r.right > innerWidth - v('--sar') + 0.5 || r.top < v('--sat') || r.bottom > innerHeight - v('--sab') + 0.5) bad.push(`${e.id || e.textContent} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) bad.push(`${e.id || e.textContent} is cut`); if (e.tagName === 'BUTTON' && r.height < 44) bad.push(`${e.id} ${r.height}`); }
        const lit = [...S.box.querySelectorAll('#lsKeys .on b')].map((e) => e.textContent); return { id, lit, held: L.heldAt(f, S.t), say: S.say.textContent, colours: seen.size, head: [head.x, head.y], foot: [foot.x, foot.y], pic: [R(S.pic).width, R(S.pic).height], bad, title: S.title.textContent };
      }, id);
      if (shot) await page.screenshot({ path: `${shot}/${name}-${id.replace(/\W/g, '')}.png` });
      assert.deepEqual(q.bad, [], `${name} ${id}`); assert.equal(q.title, id); assert.ok(q.colours > 60, `${name} ${id}: a picture (${q.colours})`); for (const [x, y] of [q.head, q.foot]) assert.ok(Math.abs(x) < 0.85 && Math.abs(y) < 0.86, `${name} ${id}: the skater is in it ${q.head} ${q.foot}`); assert.ok(q.pic[1] > 190, `${q.pic}`);
      if (id === 'Tre Flip') { assert.deepEqual(q.held, ['A', 'L']); assert.deepEqual(q.lit, touch ? ['STICK', 'SHOVE'] : ['A', 'L']); if (touch) assert.ok(/stick left/i.test(q.say) && /SHOVE/.test(q.say), q.say); } if (touch) assert.ok(!/\b(Space|[WASDJLIKF])\b/.test(q.say), `${id}: ${q.say}`);
    }
    // it plays by itself and goes round, a tap holds it, a drag along the keys goes through it, next and back
    await page.evaluate(() => { const S = window.__kickline.school; S.show('Kickflip'); S.slow = false; }); await page.waitForFunction(() => window.__kickline.school.now.t > 1.2, null, T); await page.waitForFunction(() => window.__kickline.school.now.t < 0.8, null, T);
    const p = await page.evaluate(() => { const r = document.getElementById('lsPic').getBoundingClientRect(), k = document.querySelector('#lsHead').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, kx: k.left, kw: k.width, ky: k.top + k.height / 2 }; });
    await page.mouse.click(p.x, p.y); assert.equal(await page.evaluate(() => window.__kickline.school.held), true); await page.mouse.move(p.kx + 4, p.ky); await page.mouse.down(); await page.mouse.move(p.kx + p.kw * 0.5, p.ky, { steps: 4 }); const half = await page.evaluate(() => window.__kickline.school.t / window.__kickline.school.f.end); await page.mouse.up(); assert.ok(Math.abs(half - 0.5) < 0.02, `${half}`);
    await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 80, p.y, { steps: 4 }); await page.mouse.up(); assert.ok(Math.abs(await page.evaluate(() => window.__kickline.school.turn)) > 0.5, 'looked at from another side');
    await page.click('#lsNext'); assert.equal(await page.evaluate(() => window.__kickline.school.f.id), 'Heelflip'); await page.keyboard.press('ArrowLeft'); assert.equal(await page.evaluate(() => window.__kickline.school.f.id), 'Kickflip');
    await page.click('#lsDone'); const back = await page.evaluate(() => ({ list: !document.getElementById('moves').classList.contains('hide'), on: window.__kickline.school.on, gl: !!window.__kickline.school.renderer })); assert.deepEqual(back, { list: true, on: false, gl: false });
    await page.evaluate(() => document.querySelector('[data-see="Manual"]').click()); await page.waitForFunction(() => window.__kickline.school.on); await page.click('#lsTry'); const out = await page.evaluate(() => ({ open: document.querySelectorAll('.modal:not(.hide)').length, view: window.__kickline.g.view, said: document.body.innerText })); assert.equal(out.open, 0); assert.equal(out.view, 'play'); assert.match(out.said, touch ? /Manual: hold GRAB/ : /Manual: hold K/);
    assert.deepEqual(errors, [], name); await page.close(); console.log(name, 'ok');
  };
  await Promise.all([go('upright', 412, 915), go('small', 360, 640), go('sideways', 800, 360), go('desk', 1280, 800)]);
  console.log('lessons ok');
} finally { await browser.close(); srv.close(); }
