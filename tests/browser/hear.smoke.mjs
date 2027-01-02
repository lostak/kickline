// The sound of a place in the real page, in the offline app with no network: the voices are made, the sea is on its own side, a car that goes by goes from one
// ear to the other, and all of it dies away with the sound switched off. Run: node tests/browser/hear.smoke.mjs
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const ROOT = new URL('../../', import.meta.url).pathname, { chromium } = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (p.endsWith('/')) p += 'index.html'; try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise((k) => srv.listen(0, '127.0.0.1', k)); const origin = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }), errors = [], T = { timeout: 300000 };
try {
  const ctx = await b.newContext({ viewport: { width: 640, height: 360 }, serviceWorkers: 'block' }); await ctx.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await ctx.addInitScript(() => { localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false, sound: true })); localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.tutorial', '{"v":true}'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(`${origin}/?app=android#venice`, { timeout: 180000 }); await p.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play', null, T); await p.evaluate(() => window.__kickline.sound.wake(true));
  await p.waitForFunction(() => { const K = window.__kickline; return K.scape && K.stage && K.stage.ctx === K.sound.ctx && K.scape.seen; }, null, T);
  const got = await p.evaluate(async () => {
    const K = window.__kickline, S = K.scape, { heard } = await import('/src/soundscape.js'), c = K.sound.ctx, ms = []; const sea = S.sea, wet = K.level.world.water(sea.x, sea.z) > -1;
    // what the speakers get of one car on its way past, left and right: the same voices, played into a buffer, so that it is the same on any machine
    // (GitHub's gave its speakers no time at all for minutes: a clock that stands still, and silence)
    const { Stage } = await import('/src/soundstage.js'), none = { riders: [null, null, null], surf: { gain: 0, pan: 0, cut: 900 }, leaves: { gain: 0 }, hum: { gain: 0 }, cricket: { gain: 0, rate: 1 }, room: 0, calls: [], hits: [], bell: null }, of = {}, out = [];
    for (const x of [-12, 12]) {
      const o = new OfflineAudioContext(2, 24000 * 0.3, 24000), m = o.createGain(); m.gain.value = 0.5; m.connect(o.destination); const St = new Stage({ ctx: o, master: m, you: null, noise: K.sound.noise, live: () => true });
      const h = heard({ x: 0, y: 0, z: 0, fx: 0, fz: -1, vx: 0, vz: 0 }, { x, z: -2, vx: 12 }, 5.5, 130); if (!St.play({ ...none, cars: [{ of, ...h, v: 12 }, null, null, null] })) throw new Error('it did not play'); const buf = await o.startRendering(); out.push([0, 1].map((i) => { const d = buf.getChannelData(i).subarray(3600); return Math.sqrt(d.reduce((n, v) => n + v * v, 0) / d.length); }));
    }
    // and what one look round costs the game itself
    K.stage.play = () => true; const play = Object.getPrototypeOf(K.stage).play.bind(K.stage); for (let i = 0; i < 24; i++) { const h = heard({ x: 0, y: 0, z: 0, fx: 0, fz: -1, vx: 0, vz: 0 }, { x: i - 12, z: -2, vx: 12 }, 5.5, 130), t = performance.now(); play({ ...none, cars: [{ of, ...h, v: 12 }, null, null, null] }); ms.push(performance.now() - t); }
    K.sound.enabled(false); return { wet, d: sea.d, trees: S.near.length, out, on: K.sound.live(), ms: ms.sort((a, b) => a - b)[ms.length >> 1], cost: play({ ...none, cars: [null, null, null, null] }) };
  });
  assert.ok(got.wet && got.d > 40 && got.d < 400, JSON.stringify(got)); assert.ok(got.trees > 5); assert.ok(got.out[0][0] > got.out[0][1] * 2 && got.out[0][0] > 0.002, `left first ${got.out[0]}`); assert.ok(got.out[1][1] > got.out[1][0] * 2 && got.out[1][1] > 0.002, `then right ${got.out[1]}`); assert.equal(got.on, false); assert.equal(got.cost, false, 'nothing with the sound off'); assert.ok(got.ms < 4, `${got.ms} ms`);
  assert.deepEqual(errors, []); console.log('hear smoke ok', JSON.stringify(got));
} finally { await b.close(); srv.close(); }
