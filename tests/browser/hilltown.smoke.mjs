// Fogline Heights and Dry Fork (drytown.js) in the real page: picked from the app's menu with no network at all, ridden down, left for a city park and
// come back to; on the web by its link, on Low, with the map and the light working there; and a party that follows its
// leader into it and races down its streets.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [], asked = [];
async function open(query, hash, stored, size) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: size.width < 600, isMobile: size.width < 600 }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error' && /Kickline: could not|WebGLProgram|shader/i.test(m.text())) errors.push(m.text().slice(0, 600)); });
  await page.route('**/*', (rt) => { const u = rt.request().url(); if (u.startsWith(origin) || u.startsWith('blob:') || u.startsWith('data:')) return rt.continue(); asked.push([query, u]); return rt.abort(); });
  await page.addInitScript((stored) => { localStorage.setItem('kickline.seen2', '{"v":true}'); for (const [k, v] of Object.entries(stored)) localStorage.setItem('kickline.' + k, JSON.stringify(v)); }, stored);
  await page.goto(`${origin}/${query}${hash}`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); return { ctx, page };
}
const inTown = (page, id = 'fogline') => page.waitForFunction((id) => { const k = window.__kickline; return k && k.g.view === 'play' && k.level && k.level.made === id && document.getElementById('loading').classList.contains('hide'); }, id, { timeout: 300000 });
try {
  {
    const { ctx, page } = await open('?app=android', '', { settings: { quality: 'medium', appQ: 4, autoRes: false, cityMood: 'golden' } }, { width: 412, height: 915 });
    await page.locator('#homeTabs [data-tab=parks]').click(); const first = page.locator('#specialList .sec', { hasText: 'Fun maps' }).locator('xpath=following-sibling::*[1]/button[1]'); assert.match(await first.textContent(), /Town of the Day.*New every day/); await first.click();
    // the town of the day, from the menu: today's, with a name of its own, plazas you can skate and ditches, and nothing of another place's view
    const today = await page.evaluate(async () => { const n = await import('./src/newtown.js'); return n.townId(n.townOfDay()); }); await inTown(page, today);
    const t = await page.evaluate(async () => { const k = window.__kickline, S = k.scene, n = await import('./src/newtown.js'), p = n.townPlan(n.townOfDay()); return { hash: location.hash, hud: document.getElementById('hSpot').textContent, name: p.name, b: k.level.geo.buildings.length, view: !!S.view, tris: S.groundMesh.geometry.index.count / 3, y: k.s.pos.y, ditch: p.ditches.map((d) => k.level.world.height(d.line[1].x, d.line[1].z)) }; });
    assert.equal(t.hash, '#' + today); assert.equal(t.hud, t.name); assert.ok(t.b > 200 && !t.view && t.tris < 260000 && Math.abs(t.y) < 2 && t.ditch.length && t.ditch.every((y) => y < -3), JSON.stringify(t));
    await page.evaluate(() => { location.hash = '#fogline'; }); await inTown(page);
    const a = await page.evaluate(() => { const k = window.__kickline, S = k.scene; return { b: k.level.geo.buildings.length, view: !!S.view, mood: S.mood, real: S.realPlace, named: ['bridge', 'steps', 'sails', 'lighthouse', 'fogbank'].map((n) => !!S.L.getObjectByName(n)), hud: document.getElementById('hSpot').textContent, kind: document.getElementById('hMode').textContent, y: k.s.pos.y, z: k.s.pos.z, hash: location.hash }; });
    assert.ok(a.b > 450 && a.view && a.named.every(Boolean), JSON.stringify(a)); assert.equal(a.mood, 'golden'); assert.equal(a.real, null); assert.equal(a.hud, 'Fogline Heights'); assert.equal(a.kind, 'Hill town'); assert.equal(a.hash, '#fogline');
    // down the first block with the push button held
    await page.evaluate(() => { const k = window.__kickline; k.s.vel.z = 12; k.s.pos.z = -224; }); await page.waitForFunction((y) => window.__kickline.s.pos.y < y - 5, a.y, { timeout: 300000 });
    await page.evaluate(() => { location.hash = '#mini-ramp'; }); await page.waitForFunction(() => { const k = window.__kickline; return k.level && k.level.key === 'city' && k.g.view === 'play' && !k.scene.view; }, null, { timeout: 300000 });
    await page.evaluate(() => { location.hash = '#fogline'; }); await inTown(page);
    // Dry Fork: over the edge of the bank and down into the river, with the desert round it
    await page.evaluate(() => { location.hash = '#dryfork'; }); await inTown(page, 'dryfork');
    const d = await page.evaluate(() => { const k = window.__kickline, S = k.scene; return { named: ['mesas', 'saguaros', 'watertower', 'tumbleweeds'].map((n) => !!S.L.getObjectByName(n)), bay: !!S.L.getObjectByName('bridge'), tris: S.groundMesh.geometry.index.count / 3, hud: document.getElementById('hSpot').textContent, water: !!k.level.world.water, y: k.s.pos.y }; });
    assert.ok(d.named.every(Boolean) && !d.bay && !d.water, JSON.stringify(d)); assert.equal(d.hud, 'Dry Fork'); assert.ok(d.tris < 160000, `${d.tris} triangles of ground`); assert.ok(Math.abs(d.y) < 0.1);
    await page.evaluate(() => { const s = window.__kickline.s; s.vel.x = 6; }); await page.waitForFunction(() => window.__kickline.s.pos.y < -4, null, { timeout: 300000 });
    assert.deepEqual(asked.filter(([q, u]) => q.includes('android') && !u.startsWith('https://fonts.googleapis.com/')), [], 'the app asked the network for something'); await ctx.close();
  }
  {
    const { ctx, page } = await open('', '#fogline', { settings: { quality: 'low', autoRes: false, cityMood: 'night' } }, { width: 1280, height: 720 }); await inTown(page);
    const b = await page.evaluate(() => { const k = window.__kickline, S = k.scene; return { far: k.level.geo.surround.R, mood: S.mood, lamps: S.lampBase, name: k.level.spot.name }; }); assert.equal(b.far, 800); assert.equal(b.mood, 'night'); assert.equal(b.lamps, 1); assert.equal(b.name, 'Fogline Heights');
    await page.keyboard.press('KeyX'); await page.waitForFunction(() => !document.getElementById('area').classList.contains('hide') && document.getElementById('areaTitle').textContent === 'Fogline Heights', null, { timeout: 20000 });
    await page.evaluate(() => window.__kickline.closeAll()); await page.waitForTimeout(200); await ctx.close();
  }
  {
    // two riders in one browser meet over BroadcastChannel; the pictures are drawn a few times a second, there are two of them
    const ctx = await browser.newContext({ viewport: { width: 900, height: 600 } });
    await ctx.route('**/*', (rt) => { const u = rt.request().url(); if (u.endsWith('/src/net/config.js')) return rt.fulfill({ contentType: 'text/javascript', body: "export const SUPABASE_URL = ''; export const SUPABASE_ANON_KEY = ''; export const GOOGLE_AUTH = false; export const online = () => false;" }); return u.startsWith(origin) ? rt.continue() : rt.abort(); });
    await ctx.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 200); if (!localStorage.getItem('kl-profile')) localStorage.setItem('kl-profile', JSON.stringify({ id: 'id-Ana', skater_name: 'Ana', board_color: '#58c4ff', guest: true })); });
    const tab = async (hash) => { const p = await ctx.newPage(), ask = p.waitForFunction.bind(p); p.waitForFunction = (f, a, o) => ask(f, a, { polling: 100, timeout: 300000, ...o }); p.on('pageerror', (e) => errors.push(e.stack || e.message)); await p.goto(`${origin}/${hash}`, { waitUntil: 'commit', timeout: 180000 }); return p; };
    const A = await tab('#mini-ramp'); await A.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.crew.b); await A.evaluate(() => window.__kickline.crew.startParty()); await A.waitForFunction(() => { const p = window.__kickline.crew.party; return p && p.place && p.place.key === 'city:mini-ramp'; });
    const B = await tab('#party/' + await A.evaluate(() => window.__kickline.crew.party.code)); await B.waitForFunction(() => { const k = window.__kickline; return k && k.g.view === 'play' && k.crew.party && k.crew.party.leaderId && !k.crew.party.isLeader; });
    await A.evaluate(() => { window.__kickline.closeAll(); location.hash = '#fogline'; }); await inTown(A); await inTown(B);
    await A.waitForFunction(() => { const p = window.__kickline.crew.party; return p.members().length === 2 && p.members().every((m) => m.at === p.place.seq); });
    await A.evaluate(() => { const c = window.__kickline.crew; c.party.setOpts({ mode: 'race' }); return c.startRound(); });
    const R = []; for (const p of [A, B]) { await p.waitForFunction(() => { const r = window.__kickline.crew.party.roundState(); return r && r.mode === 'race' && /down the hill|Ring/.test(document.getElementById('raceHud').textContent); }); R.push(await p.evaluate(() => { const k = window.__kickline, r = k.crew.party.round.route, w = k.level.world; return { r, drop: w.natural(...r[0]) - w.natural(...r.at(-1)), off: Math.hypot(k.s.pos.x - r[0][0], k.s.pos.z - r[0][1]) }; })); }
    assert.deepEqual(R[0].r, R[1].r, 'the same rings'); assert.ok(R[0].drop > 30 && Math.abs(R[0].drop - R[1].drop) < 1e-6, 'down the same hill'); assert.ok(R.every((q) => q.off < 6), `on the line: ${R.map((q) => q.off)}`); await ctx.close();
  }
  assert.deepEqual(errors, []); console.log('hilltown smoke ok');
} finally { await browser.close(); srv.close(); }
