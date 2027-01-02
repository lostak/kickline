// Custom graphics (src/graphics.js, src/graphicspanel.js) in the real game on a phone's screen: every setting can be reached and pressed, does what
// it says at once or after Apply now, which leaves you where you were, and is still there after a reload. Run: npm run test:browser
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); } if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`, SHOTS = process.env.SHOTS;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: SHOTS ? 2 : 1, hasTouch: true, isMobile: true });
  await ctx.route('**/*', (rt) => { const u = rt.request().url(); if (u.endsWith('/src/net/config.js')) return rt.fulfill({ contentType: 'text/javascript', body: "export const SUPABASE_URL = ''; export const SUPABASE_ANON_KEY = ''; export const GOOGLE_AUTH = false; export const online = () => false;" }); return u.startsWith(origin) ? rt.continue() : rt.abort(); });
  await ctx.addInitScript(() => { if (!localStorage.getItem('kickline.settings')) localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', highV: 1, coached: true, traffic: false, units: 'kmh', steer: 1, fov: 72, beacons: true, sound: false, cityMood: 'day' })); });
  // how many graphics programs are made between two frames: each is a wait of 20 to 200 ms on a phone, and all of them at once stopped the game for seconds
  await ctx.addInitScript(() => { const L = window.__links = { now: 0, most: 0, all: 0, frames: 0 }, link = WebGL2RenderingContext.prototype.linkProgram; WebGL2RenderingContext.prototype.linkProgram = function (p) { L.now++; L.all++; L.most = Math.max(L.most, L.now); return link.call(this, p); }; const go = () => { L.now = 0; L.frames++; requestAnimationFrame(go); }; requestAnimationFrame(go); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|net::|Failed to load/.test(m.text())) errors.push(m.text().slice(0, 500)); });
  const open = async () => { await p.waitForFunction(() => window.__kickline && __kickline.g.view === 'play' && __kickline.scene.builtWith && !(__kickline.scene.townSteps || []).length, null, { timeout: 300000 }); }, settings = () => p.evaluate(() => { document.getElementById('mSet').click(); });
  await p.goto(origin + '/index.html#harbor-plaza', { timeout: 180000 }); await open();
  // the clouds' shadows are worked out in plain numbers (cloudshade.js): the same clouds as the ones the graphics chip has painted, and the sun is down to what gets through
  const clouds = await p.evaluate(async () => {
    const M = await import('/src/cloudshade.js'), B = await import('/src/clouds.js'), sc = __kickline.scene, u = sc.sky.material.uniforms; for (let i = 0; i < 300 && !u.uCloudsAt.value.z; i++) await new Promise((r) => setTimeout(r, 200));
    const T = sc.clouds && sc.clouds.target; if (!T) return null; const n = T.width, b = new Uint8Array(4); let most = 0; for (let i = 0; i < 40; i++) { const x = (i * 37 + 11) % n, y = (i * 91 + 5) % n, at = (v, k) => (k ? u.uCloudsAt.value.y : u.uCloudsAt.value.x) + ((v + 0.5) / n * 2 - 1) * B.HALF; sc.renderer.readRenderTargetPixels(T, x, y, 1, 1, b); most = Math.max(most, Math.abs(b[0] / 255 - M.cover(at(x, 0), at(y, 1), 5))); }
    return { most, share: sc.sun.intensity / sc.sunFull, start: sc.cloudShade.over(0, 0) };
  });
  assert.ok(clouds && clouds.most < 0.012, `the clouds' shadows are those of other clouds: ${JSON.stringify(clouds)}`); assert.ok(clouds.share > 0.99, `a ride begins in the sun: ${JSON.stringify(clouds)}`);
  const now = () => p.evaluate(() => { const c = __kickline.scene, P = c.picture; return { P, ratio: +c.renderer.getPixelRatio().toFixed(3), shadows: c.renderer.shadowMap.enabled, map: c.sun.shadow.mapSize.x, soft: c.sun.shadow.radius < 0, sky: !!c.scene.environment, post: c.post ? { glow: c.post.bloom, color: c.post.grade, rays: c.post.rays, samples: c.post.main.samples } : null, light: +(c.renderer.toneMappingExposure / c.light).toFixed(3) }; });
  const AT_ONCE = 12, spread = [];
  const settled = () => p.waitForFunction(() => !__kickline.scene.swap, null, { timeout: 300000 }), fresh = () => p.evaluate(() => { Object.assign(__links, { now: 0, most: 0, all: 0, frames: 0 }); });
  const change = async (name, f) => { await fresh(); await f(); await settled(); const L = await p.evaluate(() => ({ ...__links })); spread.push([name, L.all, L.most]); assert.ok(L.most <= AT_ONCE, `${name}: ${L.most} programs between two frames`); return L; };
  const set = (k, v) => change(`${k} ${v}`, () => p.tap(`#gfx [data-gfx="${k}"] [data-v="${v}"]`)), waits = () => p.evaluate(() => !document.getElementById('gfxApply').classList.contains('hide') && !document.querySelector('.gfxbar').classList.contains('hide'));
  await settings(); assert.equal(await p.isVisible('#gfx'), false, 'a ready mix needs no list'); await p.selectOption('#sQuality', 'custom'); assert.ok(await p.isVisible('#gfx'));

  // every row on the screen of a phone: nothing cut off at the side, every button big enough for a thumb
  const rows = await p.evaluate(() => [...document.querySelectorAll('#gfx .seg')].map((s) => ({ k: s.dataset.gfx || 'from', in: s.getBoundingClientRect().left >= 0 && s.getBoundingClientRect().right <= innerWidth, wide: s.parentElement.scrollWidth <= s.parentElement.clientWidth + 1, small: Math.min(...[...s.children].map((b) => Math.min(b.offsetHeight, b.offsetWidth))), v: [...s.children].map((b) => b.dataset.v) })));
  assert.equal(rows.length, 19); for (const r of rows) assert.ok(r.in && r.wide && r.small >= 34, JSON.stringify(r));

  // the picture and the light change at once
  let a = await now(); assert.equal(a.shadows, false); assert.equal(a.sky, false);
  
  // shadows want nearly every program anew. Until they are there the picture stays as it was and goes on, Settings says so, and thinking better of it is free
  await fresh(); await p.tap('#gfx [data-gfx="shadows"] [data-v="soft"]'); await p.waitForFunction(() => __kickline.scene.swap && __kickline.scene.swap.started > 2);
  assert.equal((await now()).shadows, false, 'still the picture there was'); assert.ok(await p.isVisible('#sMaking')); await p.tap('#gfx [data-gfx="shadows"] [data-v="off"]');
  assert.equal(await p.evaluate(() => __kickline.scene.swap), null); assert.equal(await p.isVisible('#sMaking'), false); assert.equal((await now()).shadows, false);
  const begun = await p.evaluate(() => __links.all), many = await set('shadows', 'soft'); assert.ok(begun + many.all > AT_ONCE && many.frames > many.all / 4, JSON.stringify([begun, many])); assert.equal(await p.isVisible('#sMaking'), false); a = await now(); assert.deepEqual([a.shadows, a.map, a.soft], [true, 1024, false]); await set('shadows', 'full'); a = await now(); assert.deepEqual([a.shadows, a.map, a.soft], [true, 2048, true]);
  const sky = (on) => p.waitForFunction((on) => !!__kickline.scene.scene.environment === on, on, { timeout: 20000 }); await set('reflect', '1'); await sky(true); await set('reflect', '0'); await sky(false);
  await set('glow', '1'); a = await now(); assert.equal(a.post.glow, true); assert.equal(a.post.color, false); assert.equal(a.post.rays, true); await set('beams', '0'); assert.equal((await now()).post.rays, false); await set('smooth', '2'); assert.equal((await now()).post.samples, 2); await set('smooth', '0'); assert.equal((await now()).post.samples, 0);
  await set('bright', 'bright'); assert.equal((await now()).light, 1.28); await set('bright', 'normal'); await set('res', '50'); const half = (await now()).P.cap; await set('res', '100'); assert.equal((await now()).P.cap, half * 2); await set('res', '50');
  assert.equal(await waits(), false, 'nothing to wait for so far');

  // the world waits for Apply now; every option of every such row can be had
  for (const r of rows.filter((q) => ['ground', 'hills', 'houses', 'street', 'trees', 'plants', 'life', 'clouds', 'ao', 'air'].includes(q.k))) { await set(r.k, 'high'); assert.ok(await waits(), `${r.k} waits`); await set(r.k, 'low'); assert.equal(await waits(), false, `${r.k} is back`); }
  await set('trees', 'medium'); await set('plants', 'high'); await set('street', 'medium'); if (SHOTS) { await p.locator('#gfxApply').scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOTS + '/gfx-panel.png' }); await p.locator('#sQuality').scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOTS + '/gfx-top.png' }); }
  const was = await p.evaluate(() => { const { s, level } = __kickline; s.pos.x += 6; s.pos.z += 4; s.pos.y = level.world.height(s.pos.x, s.pos.z); s.vel.x = s.vel.z = 0; const L = __kickline.scene.L; L.mine = true; return [s.pos.x, s.pos.z]; });
  await p.tap('#gfxApply'); await p.waitForFunction(() => !__kickline.scene.L.mine); await open(); assert.equal(await p.isVisible('#settings'), false);
  const is = await p.evaluate(() => { const { s, scene } = __kickline; return { at: [s.pos.x, s.pos.z], trees: scene.builtWith.trees, plants: scene.builtWith.plants }; });
  assert.ok(Math.hypot(is.at[0] - was[0], is.at[1] - was[1]) < 1.5, `${is.at} was ${was}`); assert.deepEqual([is.trees, is.plants], ['medium', 'high']);

  // it is still there after a reload, and after a visit to High
  await p.reload({ timeout: 180000 }); await open(); await settings(); assert.equal(await p.inputValue('#sQuality'), 'custom'); assert.equal(await p.getAttribute('#gfx [data-gfx="plants"] [data-v="high"]', 'aria-pressed'), 'true'); assert.equal(await waits(), false);
  await change('High', () => p.selectOption('#sQuality', 'high')); await sky(true); a = await now(); assert.deepEqual([a.post.glow, a.post.color, a.shadows, a.map, a.sky], [true, true, true, 2048, true]); assert.equal(await p.isVisible('#gfx .set'), false); assert.ok(await waits(), 'High has more to build');
  await change('Low', () => p.selectOption('#sQuality', 'low')); a = await now(); assert.deepEqual([a.shadows, a.sky], [false, false]); const back = await change('High again', () => p.selectOption('#sQuality', 'high')); assert.ok(back.all <= AT_ONCE, `${back.all}: the programs of a picture you had before are kept`);
  await change('Custom', () => p.selectOption('#sQuality', 'custom')); assert.equal(await p.getAttribute('#gfx [data-gfx="shadows"] [data-v="full"]', 'aria-pressed'), 'true'); await change('from Medium', () => p.tap('#gfx [data-from] [data-v="medium"]')); a = await now(); assert.deepEqual([a.P.shadows, a.P.reflect, a.P.glow, a.P.samples], [true, true, false, 4]);
  // and what has nothing to do with the programs makes none at all
  const fov = await change('field of view', () => p.evaluate(() => { const e = document.getElementById('sFov'); e.value = '84'; e.dispatchEvent(new Event('input', { bubbles: true })); })); assert.ok(fov.all <= 2, `${fov.all}`);
  assert.equal(await p.evaluate(() => __kickline.scene.renderer.getContext().getError()), 0);
  assert.deepEqual(errors, []); console.log('graphics smoke ok', rows.length - 1, 'settings; most programs between two frames', Math.max(...spread.map((q) => q[2])), spread.filter((q) => q[1] > 9).map((q) => q.join(' ')).join(', '));
} finally { if (errors.length) console.log(errors.slice(0, 5)); await browser.close(); srv.close(); }
