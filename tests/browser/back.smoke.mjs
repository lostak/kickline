// The phone's own Back button in the offline app (MainActivity.java asks the page's stepBack): one step out of what is open and never out of the
// park while something is, a second one wanted in the middle of a run that counts, and out of the app only from the list. On a real phone: android/ci/emulator-check.sh presses it over the page of the buttons.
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
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const errors = [], ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.setDefaultTimeout(300000);
  await page.addInitScript(() => { localStorage.setItem('kickline.seen2', '{"v":true}'); localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', appQ: 4, autoRes: false, weather: 'clear' })); });
  await page.goto(`${origin}/index.html?app=android`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'globe', null, T);
  const back = () => page.evaluate(() => window.__kickline.stepBack()), view = () => page.evaluate(() => window.__kickline.g.view), cards = () => page.evaluate(() => [...document.querySelectorAll('.modal:not(.hide)')].map((m) => m.id)), playing = () => page.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.s && window.__kickline.s.grounded && !document.querySelector('.modal:not(.hide)'), null, T);
  const tool = async (id) => { if (!await page.evaluate((id) => document.getElementById(id).offsetWidth, id)) await page.tap('#tMore'); await page.tap('#' + id); };
  // the list: a card on it closes, then the app may go
  assert.equal(await back(), 'list'); await page.evaluate(() => document.getElementById('settings').classList.remove('hide')); assert.equal(await back(), 'modal'); assert.deepEqual(await cards(), []); assert.equal(await back(), 'list');
  // another room of the first page: back to Play first
  await page.tap('#homeTabs [data-tab=parks]'); assert.equal(await back(), 'tab'); assert.equal(await page.evaluate(() => document.getElementById('panel').dataset.tab), 'play'); assert.equal(await back(), 'list');
  await page.evaluate(() => { location.hash = '#harbor-plaza'; }); await page.reload(); await playing();
  // the sheet of tools
  await page.tap('#tMore'); assert.equal(await back(), 'sheet'); assert.equal(await page.evaluate(() => document.getElementById('tools').classList.contains('more')), false); assert.equal(await view(), 'play');
  // building
  await tool('tBuild'); await page.waitForFunction(() => document.body.classList.contains('making'), null, T); assert.equal(await back(), 'back'); assert.equal(await page.evaluate(() => document.body.classList.contains('making')), false, 'back out of building'); assert.equal(await view(), 'play', 'and still in the park');
  // the film of your last line, and the cutting room on top of it
  await page.waitForFunction(() => window.__kickline.g.time > 3, null, T); await tool('tReplay'); await page.waitForFunction(() => window.__kickline.g.replay, null, T); await page.tap('#rEdit'); await page.waitForFunction(() => document.body.classList.contains('editing'), null, T);
  assert.equal(await back(), 'back'); assert.equal(await page.evaluate(() => document.body.classList.contains('editing')), false); assert.equal(await view(), 'play'); if (await page.evaluate(() => !!window.__kickline.g.replay)) await back(); assert.equal(await page.evaluate(() => !!window.__kickline.g.replay), false, 'out of the film'); assert.equal(await view(), 'play', 'not out of the park');
  // a trick shown: back to the list it was picked from, then to the park
  await page.evaluate(() => document.getElementById('tMoves').click()); await page.evaluate(() => document.querySelector('#moveList [data-see]').click()); await page.waitForFunction(() => window.__kickline.school && window.__kickline.school.on, null, T); assert.deepEqual(await cards(), ['lesson']); await back(); assert.deepEqual(await cards(), ['moves']); await back(); assert.deepEqual(await cards(), []); assert.equal(await view(), 'play');
  // in the middle of something that counts it takes two; skating for yourself one
  await page.evaluate(() => { window.__kickline.g.mode = 'daily'; }); assert.equal(await back(), 'ask'); assert.equal(await view(), 'play'); assert.match(await page.textContent('#toast'), /Back again/); await page.waitForTimeout(3000); assert.equal(await back(), 'ask', 'the first one is forgotten after a while'); assert.equal(await back(), 'back'); assert.equal(await view(), 'globe');
  assert.deepEqual(errors, []); await ctx.close();
  console.log('back ok: list, sheet, build, film, lesson, a run that counts');
} finally { await browser.close(); srv.close(); }
