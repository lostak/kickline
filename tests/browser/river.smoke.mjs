// Outrunning the river in the real page (src/riverrun.js): on a phone, from the button and from the ring at the top, a stage won, one lost
// and ridden again; and a race of two down it, where the water is in the same place on both screens, gets the one who stands still
// and ends the race once it has been all the way. RIVER_SHOTS=dir for pictures, RIVER_LAND=1 for a phone on its side.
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
const inTown = (page, id = 'fogline') => page.waitForFunction((id) => { const k = window.__kickline; return k.g.view === 'play' && k.level && k.level.made === id && document.getElementById('loading').classList.contains('hide'); }, id, { timeout: 300000 });
const SHOTS = process.env.RIVER_SHOTS, k = (p, f, a) => p.evaluate(f, a), hud = (p, re, o) => p.waitForFunction((r) => { const h = document.getElementById('raceHud'); return !h.classList.contains('hide') && new RegExp(r).test(h.textContent); }, re, { timeout: 300000, ...o });
const shot = async (p, n) => { if (SHOTS) { await p.waitForTimeout(400); await p.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 85 }); } };
// down the river a few meters a frame, as if somebody rode it (never slower than the water, and one step a drawn frame: more than 12 m between two of
// them is somebody put somewhere else, which calls the go off)
const glide = (p, to, v = 14) => k(p, ([to, v]) => { const { s, level } = window.__kickline, c = level.geo.course.wet; let t0 = performance.now(), due = false; clearInterval(window.__go); window.__go = setInterval(() => { if (due) return; due = true; requestAnimationFrame(() => { due = false; }); const n = performance.now(), dt = Math.min(0.5, (n - t0) / 1000), W = window.__kickline.river.run, z = Math.min(to, Math.max(s.pos.z + v * dt, W && W.phase === 'live' ? W.front + 9 : -Infinity)); t0 = n; s.pos.x = c.x(z); s.pos.z = z; s.pos.y = -c.deep(z); s.vel.x = 0; s.vel.z = v; s.yaw = 0; s.bail = 0; if (z >= to) clearInterval(window.__go); }, 30); }, [to, v]);
try {
  {
    const { ctx, page } = await open('', '#dryfork', { tutorial: { v: true }, settings: { quality: process.env.RIVER_Q || 'low', autoRes: false, cityMood: 'golden' } }, process.env.RIVER_LAND ? { width: 915, height: 412 } : { width: 412, height: 915 }); await inTown(page, 'dryfork');
    // (it is the water that is looked at here, not the picture: one frame in eight is drawn, or a machine with no GPU is at it all day)
    if (!SHOTS) await k(page, () => { const S = window.__kickline.scene, draw = S.render.bind(S); let n = 0; S.render = () => { if (n++ % 8 === 0) draw(); }; });
    const chip = page.locator('#riverChip'); await chip.waitFor({ state: 'visible' }); assert.equal(await chip.textContent(), 'Outrun the river'); await shot(page, 'chip'); assert.equal(await k(page, () => window.__kickline.river.water), null, 'no water until somebody asks for it');
    await chip.click(); await hud(page, '^[123]Stage 1'); assert.ok(await k(page, () => { const { s, level } = window.__kickline; return Math.hypot(s.pos.x - level.geo.course.wet.x(-226), s.pos.z + 226) < 1; }), 'on the line'); assert.ok(await chip.isHidden()); await shot(page, 'wait');
    await hud(page, 'The river is \\d+ m behind you'); await glide(page, 100, 9); await page.waitForTimeout(3000); await shot(page, 'run');
    const w = await k(page, () => { const { river: r } = window.__kickline; return { front: r.run.front, z: r.run.z, seen: r.water.mesh.visible, tris: r.water.geo.drawRange.count / 3 }; }); assert.ok(w.seen && w.front < w.z && w.front > -262 && w.tris > 0 && w.tris < 2200, JSON.stringify(w));
    const back = await k(page, () => { const { river: r } = window.__kickline, f = r.run.front; r.bank(480); return f - r.run.front; }); assert.ok(back > 0 && back < 6.01, `held back ${back}`); await hud(page, 'Held it back [1-6] m');
    await glide(page, 216.5); await page.waitForFunction(() => window.__kickline.river.run.phase === 'home', null, { timeout: 300000 }); assert.match(await page.locator('#toast').textContent(), /^Stage 1 beaten by \d+ m$/);
    await page.waitForFunction(() => document.getElementById('riverChip').textContent === 'Stage 2: quicker water'); assert.deepEqual(await k(page, () => [window.__kickline.river.rec, window.__kickline.prog.stat('riverStage')]), [{ stage: 2, best: 1, far: 0 }, 1]); await shot(page, 'home');
    // the next, by the restart button; standing still: wet, then up on the bank, and the water runs off
    await k(page, () => { clearInterval(window.__go); document.getElementById('tRestart').click(); }); await hud(page, 'Stage 2'); await page.waitForFunction(() => window.__kickline.river.run.phase === 'caught', null, { timeout: 300000 }); await shot(page, 'caught'); assert.match(await page.locator('#toast').textContent(), /The river got you/);
    await page.waitForFunction(() => { const { river: r, s } = window.__kickline; return !r.climb && !r.inside(s.pos) && s.pos.y > -0.5; }, null, { timeout: 300000 }); await shot(page, 'bank'); assert.match(await chip.textContent(), /^Stage 2 again$/);
    await page.waitForFunction(() => !window.__kickline.river.water.mesh.visible, null, { timeout: 300000 });
    // through the ring, a jump away from it, and another park: all of it gone
    await k(page, () => { const { s, level } = window.__kickline, c = level.geo.course.wet; window.__kickline.teleportTo(c.x(-240), -240); window.__go = setInterval(() => { s.pos.x = c.x(s.pos.z); s.pos.z += 0.4; s.pos.y = -c.deep(s.pos.z); s.bail = 0; if (window.__kickline.river.on) clearInterval(window.__go); }, 40); }); await hud(page, 'Stage 2'); await hud(page, 'behind you');
    await k(page, () => window.__kickline.teleportTo(-130, 0)); await page.waitForFunction(() => !window.__kickline.river.on && document.getElementById('raceHud').classList.contains('hide')); assert.equal((await k(page, () => window.__kickline.river.rec)).stage, 2);
    await page.evaluate(() => { location.hash = '#mini-ramp'; }); await page.waitForFunction(() => window.__kickline.level.key === 'city' && window.__kickline.g.view === 'play'); assert.deepEqual(await k(page, () => [window.__kickline.river.water, window.__kickline.river.course, document.getElementById('tRiver').classList.contains('hide'), document.getElementById('riverChip').classList.contains('hide')]), [null, null, true, true]); await ctx.close();
  }
  if (!process.env.RIVER_LAND) {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 600 } });
    await ctx.route('**/*', (rt) => { const u = rt.request().url(); if (u.endsWith('/src/net/config.js')) return rt.fulfill({ contentType: 'text/javascript', body: "export const SUPABASE_URL = ''; export const SUPABASE_ANON_KEY = ''; export const GOOGLE_AUTH = false; export const online = () => false;" }); return u.startsWith(origin) ? rt.continue() : rt.abort(); });
    await ctx.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 200); if (!localStorage.getItem('kl-profile')) localStorage.setItem('kl-profile', JSON.stringify({ id: 'id-Ana', skater_name: 'Ana', board_color: '#58c4ff', guest: true })); });
    const tab = async (hash) => { const p = await ctx.newPage(), ask = p.waitForFunction.bind(p); p.waitForFunction = (f, a, o) => ask(f, a, { polling: 100, timeout: 300000, ...o }); p.on('pageerror', (e) => errors.push(e.stack || e.message)); await p.goto(`${origin}/${hash}`, { waitUntil: 'commit', timeout: 180000 }); return p; };
    const A = await tab('#mini-ramp'); await A.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.crew.b); await k(A, () => window.__kickline.crew.startParty()); await A.waitForFunction(() => { const p = window.__kickline.crew.party; return p && p.place && p.place.key === 'city:mini-ramp'; });
    const B = await tab('#party/' + await k(A, () => window.__kickline.crew.party.code)); await B.waitForFunction(() => { const q = window.__kickline; return q && q.g.view === 'play' && q.crew.party && q.crew.party.leaderId && !q.crew.party.isLeader; });
    await k(A, () => { window.__kickline.closeAll(); location.hash = '#dryfork'; }); await inTown(A, 'dryfork'); await inTown(B, 'dryfork'); await A.waitForFunction(() => { const p = window.__kickline.crew.party; return p.members().length === 2 && p.members().every((m) => m.at === p.place.seq); });
    // (nobody looks at these two: they draw one frame in ten, or a machine with no GPU falls behind the river; and none at all till
    // their clocks agree: with a picture taking seconds, the quickest message one way was 0.6 s slower than the other way, Dec 26 2026)
    if (!SHOTS) for (const p of [A, B]) await k(p, () => { const S = window.__kickline.scene, draw = S.render.bind(S); let n = 0; window.__blind = true; S.render = () => { if (!window.__blind && n++ % 10 === 0) draw(); }; });
    // (each message between the two makes their clocks agree better, and the water waits for nobody: so first the clocks, which are
    // one and the same clock here, then the race. Afterwards it was too late on a slow machine: still 0.33 s apart ten seconds in)
    for (const p of [A, B]) await p.waitForFunction(() => { const q = window.__kickline.crew.party, o = q.members().filter((m) => m.id !== q.me.id); return o.length === 1 && q.skews.has(o[0].id) && q.backs.has(o[0].id) && Math.abs(q.offset(o[0].id)) < 120; });
    // (a number that makes it a race down the river)
    await k(A, () => { const c = window.__kickline.crew, r = Math.random; c.party.setOpts({ mode: 'race' }); Math.random = () => 0.3; const ok = c.startRound(); Math.random = r; return ok; });
    for (const p of [A, B]) { await hud(p, 'the river right behind you'); await p.bringToFront(); } const why = await k(B, () => window.__kickline.river.start()); assert.equal(why, false, 'no go of your own during a round');
    for (const p of [A, B]) await hud(p, 'The river is \\d+ m behind you', { polling: 100 });
    // (a slow machine asks the two of them up to a second apart: the water has come on in between)
    // (each message between the two makes their clocks agree better: on a machine that is busy drawing both it takes a few)
    const both = () => Promise.all([A, B].map((p) => k(p, () => { const q = window.__kickline.crew.party; return { at: Date.now(), front: -262 + 7.4 * (q.now() - q.round.start) / 1000, wet: q.round.route[0][1] }; }))), agree = (at) => at.every((q) => q.wet === -226) && Math.abs(at[0].front - at[1].front - 7.4 * (at[0].at - at[1].at) / 1000) < 1.5; let at = await both();
    for (let i = 0; i < 40 && !agree(at); i++) { await A.waitForTimeout(500); at = await both(); } assert.ok(agree(at), JSON.stringify(at));
    // (still without a picture: on GitHub's slowest machine the ones in between held Ana up until the river was there, Jan 2 2027)
    // Ana takes the rings, the other one looks at the art
    await k(A, () => { const { s, crew, level } = window.__kickline, R = crew.party.round.route, c = level.geo.course.wet; let i = 1, t0 = performance.now(); window.__go = setInterval(() => { const n = performance.now(), l = 13 * Math.min(0.85, (n - t0) / 1000), g = R[i]; t0 = n; if (!g) return clearInterval(window.__go); const dx = g[0] - s.pos.x, dz = g[1] - s.pos.z, d = Math.hypot(dx, dz); s.pos.x += dx * Math.min(1, l / d); s.pos.z += dz * Math.min(1, l / d); s.pos.y = level.world.height(s.pos.x, s.pos.z); s.vel.x = s.vel.z = 0; s.bail = 0; if (d < 1.5) i++; }, 60); });
    await hud(B, '^The river got you at ring 1. Watch the others$', { polling: 100 }); await hud(A, '^Finish', { polling: 100 });
    for (const p of [A, B]) await p.waitForFunction(() => window.__kickline.crew.party.roundState().phase === 'over'); const res = await k(B, () => window.__kickline.crew.party.results('race').map((r) => [r.place, Math.floor(r.value / 1e7)])); assert.equal(res[0][1], 11); assert.equal(res[1][1], 0); await ctx.close();
  }
  assert.deepEqual(errors, []); console.log('river smoke ok');
} finally { await browser.close(); srv.close(); }
