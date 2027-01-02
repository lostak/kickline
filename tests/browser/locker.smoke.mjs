// The Locker (src/garage.js) in a real browser, desktop and Pixel 10 portrait: your skater is actually
// drawn on the turntable (finite pose, on screen, in the free part of the view) and picking gear works.
// Regression: Dec 18 2026 the skater vanished (an unset spin value made every bone NaN).
// Run: npm run test:browser
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { LIGHTS } from '../../src/photo.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;
const OFFLINE = "export const SUPABASE_URL='';export const SUPABASE_ANON_KEY='';export const GOOGLE_AUTH=false;export const online=()=>false;";

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const VIEWS = [['desktop', { viewport: { width: 1280, height: 800 } }], ['phone', { viewport: { width: 412, height: 923 }, isMobile: true, hasTouch: true }]];
try {
  for (const [name, opts] of VIEWS) {
    const page = await browser.newPage(opts);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.stack || e.message));
    await page.route('**/*', (rt) => {
      const u = rt.request().url();
      if (!u.startsWith(origin)) return rt.abort();
      if (u.endsWith('/src/net/config.js')) return rt.fulfill({ contentType: 'text/javascript', body: OFFLINE });
      return rt.continue();
    });
    await page.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })); localStorage.setItem('kickline.deckwear', JSON.stringify({ 'deck-lime': { mid: 90, nose: 30 } })); });
    await page.goto(`${origin}/`, { timeout: 180000 });
    await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); await page.evaluate(() => window.__kickline.lockerReady().then(() => true));
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); document.getElementById('lvlChip').click(); });
    await page.waitForTimeout(1500);
    const sk = await page.evaluate(() => {
      const G = window.__kickline.garage, r = G.sk.root;
      r.updateMatrixWorld(true);
      let meshes = 0, bad = 0, top = -1e9;
      r.traverse((o) => { if (o.isMesh) { meshes++; const e = o.matrixWorld.elements; if (![12, 13, 14].every((i) => Number.isFinite(e[i]))) bad++; else top = Math.max(top, e[13]); } });
      // where the skater's chest lands on screen, against the part of the screen the HUD leaves free
      const v = r.position.clone(); v.y += 1.0; v.project(G.camera);
      const W = G.canvas.clientWidth, H = G.canvas.clientHeight, fr = G.freeRect();
      return { open: G.isOpen(), meshes, bad, top, yaw: G.s.yaw, sx: (v.x + 1) / 2 * W, sy: (1 - v.y) / 2 * H, fr, running: G.running };
    });
    assert.ok(sk.open && sk.running, `${name}: the Locker opens and draws`);
    assert.ok(sk.meshes > 20, `${name}: the skater has its parts`);
    assert.equal(sk.bad, 0, `${name}: every part of the skater has a real position (no NaN)`);
    assert.ok(Number.isFinite(sk.yaw), `${name}: the turntable angle is a number`);
    assert.ok(sk.top > 1.3 && sk.top < 2.6, `${name}: the skater stands on the plinth (top ${sk.top.toFixed(2)} m)`);
    assert.ok(sk.sx > sk.fr.x && sk.sx < sk.fr.x + sk.fr.w && sk.sy > sk.fr.y && sk.sy < sk.fr.y + sk.fr.h, `${name}: the skater is in view (${sk.sx | 0},${sk.sy | 0})`);
    // saved fits: save what you wear into slot 1, change the deck, wear slot 1 again
    const fit = await page.evaluate(() => {
      const G = window.__kickline.garage, p = G.h.prog, $ = (q) => document.querySelector(q);
      $('#gPanel [data-psave="0"]').click();
      const saved = p.preset(0) && p.preset(0).ids.deck;
      const other = ['deck-lime', 'deck-sky', 'deck-hot'].find((id) => id !== saved && p.equip(id));
      const before = p.look().deck.id;
      G.renderPanel(); $('#gPanel [data-wear="0"]').click();
      return { saved, other, before, after: p.look().deck.id, on: p.wearingPreset(), cells: document.querySelectorAll('#gPanel .gpre').length, onCell: !!$('#gPanel .gpre.on'), stored: JSON.parse(localStorage.getItem('kickline.progress') || 'null')?.presets?.length };
    });
    assert.equal(fit.cells, 4, `${name}: four fit slots`);
    assert.ok(fit.saved && fit.other && fit.before === fit.other, `${name}: the deck changed after saving (${JSON.stringify(fit)})`);
    assert.equal(fit.after, fit.saved, `${name}: wearing fit 1 puts its deck back on`);
    assert.ok(fit.on === 0 && fit.onCell, `${name}: fit 1 shows as worn`);
    // a deck that has been slid on shows it, in here and under the board you ride; a new one is clean
    const worn = await page.evaluate(() => {
      const K = window.__kickline, G = K.garage, p = G.h.prog, $ = (q) => document.querySelector(q); $('#gStations [data-st="deck"]').click(); $('#gPanel [data-pick="deck-lime"]').click();
      const under = () => { let m = null; G.sk.root.traverse((o) => { if (Array.isArray(o.material) && o.material.length === 3) m = o.material[2]; }); return m.map; }, map = under(), c = map.image;
      const at = () => { const d = c.getContext('2d').getImageData(0, c.height * 0.4, c.width, c.height * 0.2).data, t = c.getContext('2d').getImageData(0, c.height * 0.84, c.width, c.height * 0.08).data; const sum = (a) => a.reduce((n, v, i) => n + v * (i % 7 + 1), 0); return [sum(d), sum(t)]; };
      const a = at(), v = map.version, says = $('#gPanel .ginfo').innerText, B = $('#gPanel [data-freshdeck]').getBoundingClientRect(), pn = $('#gPanel').getBoundingClientRect(); $('#gPanel [data-freshdeck]').click(); const b = at();
      const out = { deck: p.look().deck.id, a, b, same: under() === map, again: map.version > v, says, h: B.height, inside: B.left >= pn.left && B.right <= pn.right, left: !!$('#gPanel [data-freshdeck]'), kept: localStorage.getItem('kickline.deckwear') }; $('#gStations [data-st="skater"]').click(); return out;
    });
    assert.equal(worn.deck, 'deck-lime'); assert.match(worn.says, /Worn by 2 min of slides/); assert.ok(worn.h >= 40 && worn.inside, `${name}: the button is in the panel and big enough (${worn.h})`);
    assert.ok(worn.a[0] !== worn.b[0] && worn.a[1] === worn.b[1], `${name}: boardslides wear the middle, not the tail (${JSON.stringify(worn)})`); assert.ok(worn.same && worn.again && !worn.left && worn.kept === '{}', `${name}: a new board`);
    // You: face to face, hat off, every swatch big enough for a thumb; what you pick is on the rider, saved and sent to friends
    const you = await page.evaluate(async () => {
      const K = window.__kickline, G = K.garage, p = G.h.prog, $ = (q) => document.querySelector(q), W = G.canvas.clientWidth, H = G.canvas.clientHeight;
      $('#gStations [data-st="you"]').click(); for (let i = 0; i < 80 && (G.glide || i < 5); i++) await new Promise((r) => setTimeout(r, 100));
      G.camera.updateMatrixWorld(true); G.sk.root.updateMatrixWorld(true);
      const at = G.sk.parts.head.getWorldPosition(G.camera.position.clone()), up = at.clone(); up.y += 0.16; at.project(G.camera); up.project(G.camera);
      const px = [(at.x + 1) / 2 * W, (1 - at.y) / 2 * H, (1 - up.y) / 2 * H], fr = G.freeRect(), was = G.sk.parts.hair.geometry, hat = p.look().hat.id;
      for (const id of ['skin-7', 'hair-afro', 'dye-pink']) $(`#gPanel [data-pick="${id}"]`).click();
      const btn = [...document.querySelectorAll('#gPanel .gself button')].map((b) => b.getBoundingClientRect()), pn = $('#gPanel').getBoundingClientRect();
      const T = G.sk.root.userData.tones, bare = G.sk.parts.head.children.every((c) => !c.isGroup || !c.visible);
      const out = { px, fr, bare, cut: G.sk.parts.hair.geometry !== was, skin: T.get('skin'), dye: T.get('hair'), n: btn.length, small: btn.filter((b) => b.width < 32 || b.height < 40).length, wide: btn.filter((b) => b.left < pn.left || b.right > pn.right).length,
        on: [...document.querySelectorAll('#gPanel .gself .on')].map((b) => b.dataset.pick), saved: JSON.parse(localStorage.getItem('kickline.progress') || '{}').look, ids: K.crew ? K.crew.lookIds() : null, hat };
      $('#gStations [data-st="skater"]').click(); out.hatBack = G.sk.parts.head.children.some((c) => c.isGroup && c.visible); return out;
    });
    if (process.env.LOCKER_SHOTS) { await page.evaluate(() => document.querySelector('#gStations [data-st="you"]').click()); await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.LOCKER_SHOTS}/you-${name}.png` }); await page.evaluate(() => document.querySelector('#gStations [data-st="skater"]').click()); await page.waitForTimeout(900); }
    assert.ok(you.px[0] > you.fr.x && you.px[0] < you.fr.x + you.fr.w && you.px[2] > you.fr.y && you.px[1] < you.fr.y + you.fr.h, `${name}: your face is in the free part of the screen (${JSON.stringify([you.px, you.fr])})`);
    assert.ok(you.px[1] - you.px[2] > you.fr.h * 0.12, `${name}: and close up`);
    assert.ok(you.bare && you.cut && you.hatBack, `${name}: hat off in here, a new haircut, hat back on outside`);
    assert.equal(you.skin, 0x6a3f28); assert.equal(you.dye, 0xff5fa8);
    assert.deepEqual(you.on, ['skin-7', 'hair-afro', 'dye-pink']); assert.ok(you.n === 26 && !you.small && !you.wide, `${name}: 26 choices, all easy to hit and inside the panel (${you.n}, ${you.small}, ${you.wide})`);
    if (you.saved) assert.deepEqual([you.saved.skin, you.saved.hair, you.saved.dye], ['skin-7', 'hair-afro', 'dye-pink'], `${name}: saved`);
    if (you.ids) assert.ok(/skin-7,hair-afro,dye-pink$/.test(you.ids), `${name}: friends are told (${you.ids})`);
    // photo mode: the HUD gives way to the photo bar, poses and lights apply, a shot comes out sharp
    const ph = await page.evaluate(async () => {
      const G = window.__kickline.garage, $ = (q) => document.querySelector(q);
      $('#gPhoto').click();
      await new Promise((r) => setTimeout(r, 300));
      const bar = $('#gPhotoBar').getBoundingClientRect(), panel = $('#gPanel').getBoundingClientRect();
      $('#gPhotoBar [data-pose="indy"]').click(); $('#gPhotoBar [data-light="neon"]').click();
      await new Promise((r) => setTimeout(r, 500));
      const s = G.s, r = G.sk.root; r.updateMatrixWorld(true);
      let bad = 0; r.traverse((o) => { if (o.isMesh && !Number.isFinite(o.matrixWorld.elements[13])) bad++; });
      const cam = G.camera.position, inRoom = Math.abs(cam.x) < 7 && Math.abs(cam.z) < 5 && cam.y > 0 && cam.y < 4.2;
      const url = G.snap();
      const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok(null); i.src = url; });
      const shot = !$('#gShot').classList.contains('hide');
      const save = $('#gsSave').getAttribute('download');
      return { photo: G.photo, barH: bar.height, barBottom: bar.bottom, panelHidden: panel.width === 0, grab: s.grab && s.grab.name, air: s.pos.y, bad, inRoom, exp: G.renderer.toneMappingExposure, img, shot, save, W: innerWidth, H: innerHeight };
    });
    assert.ok(ph.photo && ph.barH > 60 && ph.panelHidden, `${name}: photo bar replaces the panel`);
    assert.ok(ph.barBottom <= ph.H, `${name}: photo bar is on screen`);
    assert.equal(ph.grab, 'Indy'); assert.ok(ph.air > 0.8, `${name}: the Indy pose is in the air`);
    assert.equal(ph.bad, 0, `${name}: posed skater has real positions`);
    assert.ok(ph.inRoom, `${name}: the photo camera is inside the room`);
    assert.equal(ph.exp, LIGHTS.find((l) => l.id === 'neon').exp, `${name}: the Neon rig is lit`);
    assert.ok(ph.img && Math.max(...ph.img) === 2560, `${name}: the shot is 2560 px on its long edge (${ph.img})`);
    assert.ok(ph.shot && /^kickline-\d{8}-\d{6}\.jpg$/.test(ph.save), `${name}: the shot is shown with a dated file name`);
    // Escape backs out one step at a time: the shot, then photo mode; the Locker stays open
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    const back = await page.evaluate(() => { const G = window.__kickline.garage; return { open: G.isOpen(), photo: G.photo, exp: G.renderer.toneMappingExposure, grab: G.s.grab }; });
    assert.deepEqual(back, { open: true, photo: false, exp: 1.1, grab: null }, `${name}: back in the Locker with the shop light`);
    assert.deepEqual(errors, [], `${name}: no page errors`);
    console.log(`locker ${name} ok`, JSON.stringify({ meshes: sk.meshes, top: +sk.top.toFixed(2), at: [sk.sx | 0, sk.sy | 0] }));
    await page.close();
  }
  console.log('locker smoke ok');
} finally {
  await browser.close();
  srv.close();
}
