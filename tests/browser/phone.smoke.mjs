// Phone parity (Bradley, Dec 18 2026: "The mobile versions of the projects should be lossless").
// Everything a desktop player can reach must be reachable and usable on his phone, a Pixel 10:
// 412x923 CSS px portrait on the globe and while playing, 923x412 landscape while playing, with
// nothing under the status bar, the camera cutout or the gesture bar.
// 1. Desktop (1280x800): boots the real game offline and inventories what a player can reach:
//    the globe panel's buttons, every HUD tool button, every dialog and the controls inside it,
//    and what each click does (which dialog opens, which screen shows, which toast, camera change).
// 2. Pixel 10 (isMobile, touch, DPR 2.625, safe-area insets simulated through --sat/--sab/--sal/--sar):
//    every one of those controls is visible, inside the viewport and the safe area and not covered
//    (elementFromPoint at its centre is itself), and a real tap does the same as the desktop click.
//    Every dialog fits inside the safe area (long content scrolls) and closes by tap; the touch
//    controls show while playing and cover neither the tools nor the HUD; every desktop hotkey has a
//    touch way (or is in ALLOW below, with the reason). No page errors.
// Run: npm run test:browser
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { offPhone, phoneLines } from '../devicewords.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }

// ---- every desktop hotkey and its touch way ----
// keys handled in src/main.js (keydown, readInput, TRICK_OF / DIR_OF) map to the control a phone
// player uses instead; the test reads the keys from the source, so a new hotkey without a touch way fails.
const TOUCH_FOR = {
  KeyW: '#stick', KeyA: '#stick', KeyS: '#stick', KeyD: '#stick', ArrowUp: '#stick', ArrowDown: '#stick', ArrowLeft: '#stick', ArrowRight: '#stick',
  Space: '#tbtns [data-k="ollie"]', KeyJ: '#tbtns [data-k="flip"]', KeyK: '#tbtns [data-k="grab"]', KeyL: '#tbtns [data-k="shove"]',
  KeyI: '#tbtns [data-k="special"]', KeyE: '#tbtns [data-k="walk"]', KeyF: '#tbtns [data-k="slide"]', ShiftLeft: '#tbtns [data-k="slide"]', ShiftRight: '#tbtns [data-k="slide"]',
  KeyH: '#tHelp', KeyT: '#tMoves', KeyG: '#tLocker', KeyY: '#tBoard', KeyN: '#tCrew', KeyM: '#tMap', KeyR: '#tRestart',
  KeyB: '#tMark', KeyV: '#tBack', KeyC: '#tCam', KeyP: '#tPhoto', KeyZ: '#tReplay', KeyX: '#tArea', KeyU: '#tBuild',
};
// keys with no button of their own, and why that loses nothing on a phone
const ALLOW = {
  Escape: 'closes a dialog (each dialog has its own close button, checked below) or leaves the park (the Globe tool, #tMap)',
  F5: 'refreshes the open list in place (src/keys.js); on a phone the list refreshes each time it is reopened by tap',
  'Ctrl+R': 'same as F5',
  'Ctrl+F': 'focuses the park/city search; on a phone the search field (#q) is on the globe panel, checked below',
  Enter: 'presses the button next to a text field; each of those buttons (Go, Save, Add) is tapped or checked directly',
};

const PHONE = {
  isMobile: true, hasTouch: true, deviceScaleFactor: 2.625,
  userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
};
// Pixel 10 system bars: status bar + camera cutout on top (sides in landscape), gesture bar at the bottom
const VIEWS = {
  desktop: { ctx: { viewport: { width: 1280, height: 800 } }, insets: { sat: 0, sab: 0, sal: 0, sar: 0 } },
  portrait: { ctx: { ...PHONE, viewport: { width: 412, height: 923 } }, insets: { sat: 48, sab: 24, sal: 0, sar: 0 } },
  landscape: { ctx: { ...PHONE, viewport: { width: 923, height: 412 } }, insets: { sat: 0, sab: 24, sal: 48, sar: 48 } },
};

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

// in-page helpers: probe a control, snapshot what the screen shows, reset between taps
function helpers(ins) {
  const px = (v) => v + 'px';
  for (const k of Object.keys(ins)) document.documentElement.style.setProperty('--' + k, px(ins[k]));
  const shown = (el) => {
    if (!el || !el.isConnected) return false;
    const d = el.closest('details:not([open])');   // inside a closed region: only its summary shows
    if (d && !(el.tagName === 'SUMMARY' && el.parentElement === d)) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return false;
    }
    return true;
  };
  const name = (el) => el.id ? '#' + el.id : `${el.tagName.toLowerCase()}${el.dataset.k ? `[data-k="${el.dataset.k}"]` : el.dataset.id ? `[data-id="${el.dataset.id}"]` : ''} "${(el.textContent || el.value || el.getAttribute('aria-label') || '').trim().slice(0, 30)}"`;
  window.__shown = shown;
  window.__name = name;
  // reachability of one control: shown, inside the viewport and the safe area, and the top element at its centre
  window.__probe = (el) => {
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) return ['missing'];
    if (!shown(el)) return ['not shown'];
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (scrollX || scrollY) { const s = [scrollX, scrollY]; scrollTo(0, 0); return [`scrolled the page ${s}`]; }
    const r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight, bad = [];
    const box = `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} in ${W}x${H}`;
    if (r.left < -0.5 || r.top < -0.5 || r.right > W + 0.5 || r.bottom > H + 0.5) bad.push(`off screen (${box})`);
    else if (r.left < ins.sal - 0.5 || r.top < ins.sat - 0.5 || r.right > W - ins.sar + 0.5 || r.bottom > H - ins.sab + 0.5) bad.push(`under a system bar (${box})`);
    const cx = Math.min(W - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(H - 1, Math.max(0, r.top + r.height / 2));
    const top = document.elementFromPoint(cx, cy);
    if (top && !el.contains(top) && !(el.tagName === 'INPUT' && el.labels && [...el.labels].some((l) => l.contains(top)))) bad.push(`covered by ${name(top)}`);
    return bad;
  };
  window.__overlap = (a, b) => {
    const r = a.getBoundingClientRect(), s = b.getBoundingClientRect();
    return r.left < s.right - 0.5 && s.left < r.right - 0.5 && r.top < s.bottom - 0.5 && s.top < r.bottom - 0.5;
  };
  window.__sig = () => {
    const k = window.__kickline;
    return {
      modals: [...document.querySelectorAll('.modal:not(.hide)')].map((m) => m.id).sort().join(','),
      view: k.g.view, cam: k.g.camMode, building: k.maker.on,
      loading: !document.getElementById('loading').classList.contains('hide'),
      tut: !document.getElementById('tut').classList.contains('hide'),
      toast: document.getElementById('toast').textContent,
    };
  };
  window.__reset = () => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); document.getElementById('toast').textContent = ''; if (window.__kickline.maker.on) window.__kickline.maker.close(); };
}

async function boot(browser, view, hash, errors) {
  const V = VIEWS[view];
  const ctx = await browser.newContext(V.ctx);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${view}: ${e.stack || e.message}`));
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await page.addInitScript(() => {
    localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false }));
    // Software WebGL on a 2-core CI runner spends every cycle drawing frames, which starved the
    // clicks (the job ran past its time limit). This test checks layout and taps, not motion:
    // 8 frames a second is plenty and leaves the CPU to the page.
    globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 125);
    const T = Date.UTC(2026, 11, 18, 12), RealDate = Date;
    globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } };
    let a = 12345;
    Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  });
  await page.goto(`${origin}/${hash ? '#' + hash : ''}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); await page.evaluate(() => window.__kickline.lockerReady().then(() => true));
  await page.evaluate(helpers, V.insets);
  return { page, ctx, ins: V.insets };
}

const sig = (page) => page.evaluate(() => window.__sig());
const effect = (a, b) => ({ modals: b.modals, view: b.view, building: b.building, cam: b.cam !== a.cam, loading: b.loading, tut: b.tut, toast: b.toast });

// a control's id, or a selector unique to it
const idsOf = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => window.__shown(e)).map((e) => {
  if (e.id) return '#' + e.id;
  if (e.dataset.id) return `${sel.split(' ')[0]} [data-id="${e.dataset.id}"]`;
  if (e.tagName === 'SUMMARY') return `details[data-r="${e.parentElement.dataset.r}"] > summary`;
  return null;
}).filter(Boolean), sel);

// the controls inside a dialog, by text (they rarely have ids)
const modalControls = (page, id) => page.evaluate((id) => [...document.getElementById(id).querySelectorAll('button,input,select,textarea,summary,a[href]')]
  .filter((e) => window.__shown(e)).map((e) => window.__name(e)), id);

// phones keep three quick tools on screen; the rest sit in the More sheet (src/phonehud.js), so open it first
async function reach(page, sel) {
  const need = await page.evaluate((s) => { const e = document.querySelector(s); return !!(e && e.closest('#toolMore') && document.body.classList.contains('touch') && !document.getElementById('tools').classList.contains('more')); }, sel);
  if (need) { await page.locator('#tMore').tap({ timeout: 20000 }); await page.waitForFunction(() => getComputedStyle(document.getElementById('toolMore')).opacity === '1', null, { timeout: 20000 }); }
}
async function press(page, sel, how) {
  if (how === 'tap') await reach(page, sel);
  const loc = page.locator(sel).first();
  // CI runners render with slow software GL: a busy frame can hold the click for seconds, so allow 20 s
  if (how === 'tap') await loc.tap({ timeout: 20000 }); else await loc.click({ timeout: 20000 });
}

// does `sel` do the same thing here as on desktop?
async function act(page, sel, how) {
  await page.evaluate(() => window.__reset());
  const a = await sig(page);
  await press(page, sel, how);
  if (sel === '#tTour') await page.waitForSelector('#passport:not(.hide)', { timeout: 60000 });      // (its stamps are fetched when they are wanted)
  await page.waitForTimeout(350);
  // a button that opens a park: what it does is what you see once the park is up, however slow the machine
  if (await page.evaluate(() => !document.getElementById('loading').classList.contains('hide'))) {
    await page.waitForFunction(() => document.getElementById('loading').classList.contains('hide'), null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(200);
  }
  return effect(a, await sig(page));
}

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const gaps = [];
let checks = 0;
const gap = (view, what, why) => gaps.push(`${view}: ${what}: ${why}`);
// every line in the page, its titles and hints too, shown or waiting in a dialog: no keys, no mouse, no "this computer" (devicewords.mjs)
const read = new Set();
async function words(page, view, when) {
  for (const l of await page.evaluate(phoneLines, '#tools kbd')) { checks++; read.add(l.text); const bad = offPhone(l.text); if (bad) gap(view, `${l.at} (${when})`, `says "${bad}": ${l.text.slice(0, 120)}`); }
}
const ok = (cond, view, what, why) => { checks++; if (!cond) gap(view, what, why); return cond; };

// check a dialog that is open: fits inside the safe area, its content scrolls when long,
// every control the desktop shows is there and reachable, and a tap closes it
async function checkModal(page, view, ins, id, desk, how) {
  const fit = await page.evaluate(([id, ins]) => {
    // the map runs edge to edge under the bars on purpose: there it is the bar with the words and the button that has to clear them
    const g = document.querySelector(`#${id} > .glass`), r = (id === 'area' ? g.querySelector('.ahead') : g).getBoundingClientRect(), cs = getComputedStyle(g);
    return { r: [r.left, r.top, r.right, r.bottom].map(Math.round), W: innerWidth, H: innerHeight, over: g.scrollHeight > g.clientHeight + 1, scrolls: /auto|scroll/.test(cs.overflowY), ins };
  }, [id, ins]);
  ok(fit.r[0] >= ins.sal && fit.r[1] >= ins.sat && fit.r[2] <= fit.W - ins.sar && fit.r[3] <= fit.H - ins.sab, view, `#${id} dialog`, `box ${fit.r} not inside the safe area of ${fit.W}x${fit.H}`);
  ok(!fit.over || fit.scrolls, view, `#${id} dialog`, 'content is taller than the dialog and does not scroll');
  if (view !== 'desktop') await words(page, view, `#${id} open`);
  const here = await modalControls(page, id);
  // (a phone may have more: what is only about thumbs, its buttons and its vibration; and it has no keys to choose)
  if (desk) { const both = here.filter((q) => !["#hPads", "#sPads", "#sBuzz", "#sFlick"].includes(q)); ok(JSON.stringify(both) === JSON.stringify(desk.filter((q) => !["#hKeys", "#sKeys"].includes(q))), view, `#${id} controls`, `desktop ${JSON.stringify(desk)} vs ${JSON.stringify(here)}`); }
  const bad = await page.evaluate((id) => [...document.getElementById(id).querySelectorAll('button,input,select,textarea,summary,a[href]')]
    .filter((e) => window.__shown(e)).map((e) => [window.__name(e), window.__probe(e)]).filter(([, b]) => b.length), id);
  checks += here.length;
  for (const [n, b] of bad) gap(view, `#${id} ${n}`, b.join('; '));
  await page.evaluate((id) => { const g = document.querySelector(`#${id} > .glass`); g.scrollTop = 0; }, id);
  // close it the way a player would
  const closer = await page.evaluate((id) => { const m = document.getElementById(id); const c = m.querySelector('[data-close]') || m.querySelector('#rMap'); return c ? (c.id ? '#' + c.id : null) : null; }, id);
  const sel = closer || `#${id} [data-close]`;
  await page.locator(sel).first().scrollIntoViewIfNeeded();
  await press(page, sel, how);
  await page.waitForTimeout(150);
  ok(await page.evaluate((id) => document.getElementById(id).classList.contains('hide'), id), view, `#${id} dialog`, `a ${how} on its close button leaves it open`);
}

try {
  // ---------------- desktop: the inventory ----------------
  const D = {};
  {
    const { page, ctx, ins } = await boot(browser, 'desktop', '', errors);
    D.welcomeShown = await page.evaluate(() => !document.getElementById('welcome').classList.contains('hide'));
    D.modals = {};
    D.modals.welcome = await modalControls(page, 'welcome');
    await checkModal(page, 'desktop', ins, 'welcome', null, 'click');
    D.panel = await idsOf(page, '#panel button, #panel summary, #panel input');
    D.panelFx = {};
    for (const sel of ['#skBtn', '#lvlChip', '#mHelp', '#mMoves', '#mProf', '#mSet']) {
      D.panelFx[sel] = await act(page, sel, 'click');
      const m = D.panelFx[sel].modals;
      if (m) { D.modals[m] = await modalControls(page, m); await checkModal(page, 'desktop', ins, m, null, 'click'); }
    }
    // the daily (its park ships with the game), then back to the globe
    D.panelFx['#playDaily'] = await act(page, '#playDaily', 'click');
    await press(page, '#tMap', 'click');
    // the loading screen a park shows while it loads (shown by hand: offline loads are too quick to catch)
    await page.evaluate(() => document.getElementById('loading').classList.remove('hide'));
    D.loading = await modalControls(page, 'loading');
    await press(page, '#lCancel', 'click');
    // Kickline City: into the park
    D.panelFx['#specialList [data-city="harbor-plaza"]'] = await act(page, '#specialList [data-city="harbor-plaza"]', 'click');
    await page.waitForFunction(() => window.__kickline.g.view === 'play', null, { timeout: 300000 });
    D.tools = await idsOf(page, '#tools button');
    D.toolFx = {};
    for (const sel of D.tools.filter((t) => t !== '#tMap')) {
      D.toolFx[sel] = await act(page, sel, 'click');
      const m = D.toolFx[sel].modals;
      if (m && !D.modals[m]) { D.modals[m] = await modalControls(page, m); await checkModal(page, 'desktop', ins, m, null, 'click'); }
      await page.evaluate(() => window.__reset());
      if (sel === '#tLink') await page.waitForTimeout(1700);   // the button says Copied for a moment
    }
    D.toolFx['#tMap'] = await act(page, '#tMap', 'click');
    await ctx.close();
    ok(D.welcomeShown, 'desktop', '#welcome', 'not shown on the first visit');
    ok(D.tools.length >= 12, 'desktop', '#tools', `only ${D.tools.length} tool buttons: ${D.tools}`);
    console.log(`desktop inventory: ${D.panel.length} panel controls, ${D.tools.length} tools (${D.tools.join(' ')}), dialogs ${Object.keys(D.modals).join(' ')}`);
  }

  // ---------------- hotkeys: each one has a touch way ----------------
  const src = await readFile(ROOT + 'src/main.js', 'utf8');
  const hot = new Set();
  const KEY = /^(Key[A-Z]|Digit\d|Arrow\w+|Space|Shift\w*|Escape|Enter|Tab|Backspace|F\d+)$/;
  for (const m of src.matchAll(/k === '(\w+)'/g)) if (KEY.test(m[1])) hot.add(m[1]);
  for (const m of src.matchAll(/has\(([^)]*)\)/g)) for (const k of m[1].matchAll(/'(\w+)'/g)) hot.add(k[1]);
  for (const m of src.matchAll(/const (?:DIR_OF|TRICK_OF) = \{([^}]*)\}/g)) for (const k of m[1].matchAll(/(\w+):/g)) hot.add(k[1]);
  for (const k of hot) ok(TOUCH_FOR[k] || ALLOW[k], 'hotkeys', k, 'desktop hotkey with no touch control and no ALLOW reason');
  ok(hot.size >= 25, 'hotkeys', 'parse', `found only ${hot.size} hotkeys in src/main.js`);

  // ---------------- phone portrait: globe, panel, dialogs, then the park ----------------
  for (const view of ['portrait', 'landscape']) {
    const { page, ctx, ins } = await boot(browser, view, view === 'portrait' ? '' : 'city', errors);
    ok(await page.evaluate(() => document.body.classList.contains('touch')), view, 'body.touch', 'touch layout is off');
    // phones start on the adaptive frame rate (full 120 Hz while smooth, 60 when not)
    ok(await page.evaluate(() => document.getElementById('sFps').value === 'auto'), view, '#sFps', 'phone frame rate is not Auto by default');
    if (view === 'portrait') {
      ok(await page.evaluate(() => !document.getElementById('welcome').classList.contains('hide')), view, '#welcome', 'not shown on the first visit');
      await checkModal(page, view, ins, 'welcome', D.modals.welcome, 'tap');
      // every panel control the desktop shows: reachable (the bottom sheet scrolls)
      for (const sel of D.panel) { const b = await page.evaluate((s) => window.__probe(s), sel); ok(!b.length, view, sel, b.join('; ')); }
      // the bottom sheet scrolls instead of squeezing its cards: no card's text spills over the next one
      const squeezed = await page.evaluate(() => [...document.querySelectorAll('#panel > *')].filter((e) => window.__shown(e) && e.scrollHeight > e.getBoundingClientRect().height + 1)
        .map((e) => `${window.__name(e)} is ${Math.round(e.getBoundingClientRect().height)}px for ${e.scrollHeight}px of content`));
      checks++; for (const q of squeezed) gap(view, '#panel', q);
      // a closed region opens by tap and its parks are reachable
      const reg = D.panel.find((p) => p.startsWith('details') && p !== D.panel.find((q) => q.startsWith('details')));
      if (reg) {
        await page.locator(reg).tap();
        const first = await page.evaluate((r) => { const e = document.querySelector(r).parentElement.querySelector('.spot'); return e && window.__shown(e) ? window.__probe(e) : ['not shown after tapping its region']; }, reg);
        ok(!first.length, view, `${reg} first park`, first.join('; '));
      }
      for (const [sel, fx] of Object.entries(D.panelFx)) {
        if (sel === '#specialList [data-city="harbor-plaza"]' || sel === '#playDaily') continue;   // checked below
        const got = await act(page, sel, 'tap');
        ok(JSON.stringify(got) === JSON.stringify(fx), view, sel, `tap does ${JSON.stringify(got)}, desktop click ${JSON.stringify(fx)}`);
        if (got.modals) await checkModal(page, view, ins, got.modals, D.modals[got.modals], 'tap');
      }
      // settings: each control reachable and a tap on a switch flips it
      await page.locator('#mSet').tap();
      for (const id of ['sBeacons', 'sSound', 'sAutoRes']) {
        const before = await page.evaluate((id) => document.getElementById(id).checked, id);
        await page.locator('#' + id).tap();
        ok(await page.evaluate(([id, b]) => document.getElementById(id).checked !== b, [id, before]), view, '#' + id, 'a tap does not flip it');
        await page.locator('#' + id).tap();
      }
      await page.evaluate(() => window.__reset());
      // the daily, then back to the globe by tap
      const fx = await act(page, '#playDaily', 'tap');
      ok(JSON.stringify(fx) === JSON.stringify(D.panelFx['#playDaily']), view, '#playDaily', `tap does ${JSON.stringify(fx)}, desktop click ${JSON.stringify(D.panelFx['#playDaily'])}`);
      await press(page, '#tMap', 'tap');
      ok(await page.evaluate(() => window.__kickline.g.view === 'globe'), view, '#tMap', 'tap does not go back to the globe');
      // the loading screen: Cancel by tap
      await page.evaluate(() => document.getElementById('loading').classList.remove('hide'));
      ok(JSON.stringify(await modalControls(page, 'loading')) === JSON.stringify(D.loading), view, '#loading', 'controls differ from desktop');
      const lb = await page.evaluate(() => window.__probe('#lCancel')); ok(!lb.length, view, '#lCancel', lb.join('; '));
      await page.locator('#lCancel').tap();
      ok(await page.evaluate(() => document.getElementById('loading').classList.contains('hide')), view, '#lCancel', 'tap leaves the loading screen up');
      const city = await act(page, '#specialList [data-city="harbor-plaza"]', 'tap');
      ok(city.view === 'play', view, 'Kickline City', `tap does ${JSON.stringify(city)}`);
    }
    await page.waitForFunction(() => window.__kickline.g.view === 'play', null, { timeout: 300000 });
    await page.waitForTimeout(300);
    await words(page, view, 'skating');

    // touch controls: shown, reachable, and clear of the tools and the HUD
    ok(await page.evaluate(() => !document.getElementById('touch').classList.contains('hide')), view, '#touch', 'touch controls hidden while playing');
    const pads = ['#stick', ...['flip', 'shove', 'special', 'grab', 'slide', 'walk', 'ollie'].map((k) => `#tbtns [data-k="${k}"]`)];
    for (const sel of pads) { const b = await page.evaluate((s) => window.__probe(s), sel); ok(!b.length, view, sel, b.join('; ')); }
    for (const sel of new Set(Object.values(TOUCH_FOR))) { await reach(page, sel); const b = await page.evaluate((s) => window.__probe(s), sel); ok(!b.length, view, `${sel} (touch way for a hotkey)`, b.join('; ')); }
    // the More sheet: four columns or fewer rows than the screen, every button inside the safe area,
    // clear of the thumb controls and the place and score cards; a tap elsewhere folds it
    const sheet = await page.evaluate((ins) => {
      document.getElementById('tRiver').classList.remove('hide');                     // (only there in Dry Fork: the sheet has to have room for it)
      const b = [...document.querySelectorAll('#toolMore button')], out = [];
      if (!document.getElementById('tools').classList.contains('more')) out.push('More does not open it');
      const r = document.getElementById('toolMore').getBoundingClientRect();
      if (r.left < ins.sal || r.top < ins.sat || r.right > innerWidth - ins.sar || r.bottom > innerHeight - ins.sab) out.push(`outside the safe area: ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
      for (const e of b) { const q = e.getBoundingClientRect(); if (q.width < 44 || q.height < 44) out.push(`${window.__name(e)} is ${Math.round(q.width)}x${Math.round(q.height)}, under 44 px`); if (e.scrollWidth > e.clientWidth + 1) out.push(`${window.__name(e)} label is cut off`); }
      for (const o of [document.getElementById('stick'), ...document.querySelectorAll('#tbtns button'), ...document.querySelectorAll('#hud .tl, #hud .tr')]) if (window.__overlap(document.getElementById('toolMore'), o)) out.push(`overlaps ${window.__name(o)}`);
      return out;
    }, ins);
    await page.evaluate(() => document.getElementById('tRiver').classList.add('hide'));
    checks++; for (const c of sheet) gap(view, '#toolMore', c);
    await page.touchscreen.tap(view === 'portrait' ? 150 : 300, view === 'portrait' ? 560 : 330);
    ok(await page.evaluate(() => !document.getElementById('tools').classList.contains('more')), view, '#toolMore', 'a tap on the park leaves it open');
    // what is left on screen while you skate: More + three quick tools, and the goals card folded to a pill
    // (it folds by itself after READ_MS; this page's Date is frozen but performance.now is not)
    await page.waitForFunction(() => document.getElementById('hCenter').classList.contains('mini'), null, { timeout: 20000 }).catch(() => gap(view, '#hCenter', 'the goals card never folds away'));
    const free = await page.evaluate(() => {
      const t = [...document.querySelectorAll('#tools button')].filter((e) => window.__shown(e)).map((e) => e.id);
      const boxes = [...document.querySelectorAll('#hud .tl, #hud .tr, #hCenter, #tools > button')].filter((e) => window.__shown(e)).map((e) => e.getBoundingClientRect());
      const cut = [...document.querySelectorAll('#tools > button, #tbtns button')].filter((e) => window.__shown(e) && e.scrollWidth > e.clientWidth + 1).map((e) => window.__name(e));
      return { t, share: boxes.reduce((a, r) => a + r.width * r.height, 0) / (innerWidth * innerHeight), mini: document.getElementById('hMini').textContent, cut };
    });
    ok(free.t.join() === 'tMore,tRestart,tArea,tMark,tBack', view, '#tools', `on screen while skating: ${free.t}`);
    ok(free.share < 0.16, view, 'HUD', `covers ${(free.share * 100).toFixed(1)}% of the view above the thumb controls`);
    ok(/^[★☆]{3}$/.test(free.mini), view, '#hMini', `says "${free.mini}"`);
    ok(!free.cut.length, view, 'buttons', `label cut off on ${free.cut}`);
    await page.locator('#hCenter').tap();
    // (it opens on the next drawn frame, which a software-GL runner can take a second over)
    ok(await page.waitForFunction(() => window.__shown(document.getElementById('dgoals')), null, { timeout: 15000 }).then(() => true, () => false), view, '#hCenter', 'a tap on the pill does not open the goals');
    const clash = await page.evaluate(() => {
      const out = [];
      const tools = [...document.querySelectorAll('#tools button')].filter((e) => window.__shown(e));
      const others = [document.getElementById('stick'), ...document.querySelectorAll('#tbtns button'), ...document.querySelectorAll('#hud .tl, #hud .tr, #hCenter')].filter((e) => window.__shown(e));
      for (const t of tools) for (const o of others) if (window.__overlap(t, o)) out.push(`${window.__name(t)} overlaps ${window.__name(o)}`);
      // and the thumb controls keep the HUD (spot, timer and goals, score) readable
      const hud = [...document.querySelectorAll('#hud .tl, #hud .tr, #hCenter')].filter((e) => window.__shown(e));
      for (const p of [document.getElementById('stick'), ...document.querySelectorAll('#tbtns button')]) for (const o of hud) if (window.__overlap(p, o)) out.push(`${window.__name(p)} overlaps ${window.__name(o)}`);
      return out;
    });
    checks++; for (const c of clash) gap(view, 'layout', c);
    // one thumb on the stick, a tap with the other: each presses its button once, and a tap just after a drag too
    // (Chrome makes no click of a second finger's tap: src/taps.js). The taps carry their own times: this page draws slowly.
    {
      const at = await page.evaluate(() => {
        window.__clicks = {}; const mid = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
        for (const id of ['tMark', 'tMore', 'hCenter']) { window.__clicks[id] = 0; document.getElementById(id).addEventListener('click', (e) => { window.__clicks[id]++; }); }
        return { stick: mid('stick'), tMark: mid('tMark'), tMore: mid('tMore'), hCenter: mid('hCenter') };
      });
      const cdp = await page.context().newCDPSession(page); let now = Date.now() / 1000;
      const touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, timestamp: now += 0.05, touchPoints: pts }), up = { id: 0, x: at.stick.x, y: at.stick.y - 40 };
      const pressed = async (id, n, what) => {
        await page.waitForFunction(([k, m]) => window.__clicks[k] >= m, [id, n], { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(400);
        const got = await page.evaluate((k) => window.__clicks[k], id); ok(got === n, view, `#${id}`, `${what}: pressed ${got} times, wanted ${n}`);
      };
      await touch('touchStart', { id: 0, ...at.stick }); await touch('touchMove', up);
      for (const id of ['tMark', 'hCenter', 'tMore']) { await touch('touchStart', up, { id: 1, ...at[id] }); await touch('touchEnd', { id: 1, ...at[id] }); await pressed(id, 1, 'a tap while steering'); }
      ok(await page.evaluate(() => document.getElementById('knob').style.transform !== ''), view, '#stick', 'the tap let go of the stick');
      await touch('touchEnd'); await page.evaluate(() => document.getElementById('tools').classList.remove('more'));
      await page.touchscreen.tap(at.tMark.x, at.tMark.y); await pressed('tMark', 2, 'a tap right after letting go of the stick');
      await page.waitForTimeout(700); await page.touchscreen.tap(at.tMark.x, at.tMark.y); await pressed('tMark', 3, 'a plain tap');
    }
    // in a session: the session pill (a long party-round line) and the react button stay clear of
    // the place card, run clock, score, tools and thumb controls (the pill sat across the clock on phones)
    const sclash = await page.evaluate(() => {
      const tag = document.getElementById('crewTag'), rb = document.getElementById('reactBar'), was = [tag.className, tag.innerHTML, rb.className];
      tag.classList.remove('hide'); tag.innerHTML = '<i class="nd good"></i>Points 1:23 · you 1st · 12,500'; rb.classList.remove('hide');
      const out = [], mine = [tag, rb];
      const others = [...document.querySelectorAll('#hud .tl, #hud .tr, #hCenter, #tools button, #stick, #tbtns button')].filter((e) => window.__shown(e));
      for (const m of mine) for (const o of others) if (window.__overlap(m, o)) out.push(`${window.__name(m)} overlaps ${window.__name(o)}`);
      if (window.__overlap(tag, rb)) out.push('#crewTag overlaps #reactBar');
      // the open react list (6 reactions + quick phrases) stays clear of the tools and thumb controls
      const list = document.getElementById('rbList'), lw = list && list.className, lh = list && list.innerHTML;
      if (list) {
        list.classList.remove('hide');
        if (!list.children.length) list.innerHTML = '<button class="rb-e">🔥</button>'.repeat(6) + ['Nice!', 'Again!', 'Follow me', 'Watch this', 'Race you', 'gg'].map((q) => `<button class="rb-q">${q}</button>`).join('');
        for (const o of [...document.querySelectorAll('#tools button, #stick, #tbtns button')].filter((e) => window.__shown(e))) if (window.__overlap(list, o)) out.push(`#rbList overlaps ${window.__name(o)} ${JSON.stringify([list.getBoundingClientRect(), o.getBoundingClientRect()].map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round)))}`);
        const lr = list.getBoundingClientRect(); if (lr.right > innerWidth) out.push('#rbList off screen');
        list.className = lw; list.innerHTML = lh;
      }
      const r = tag.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth) out.push('#crewTag off screen');
      tag.className = was[0]; tag.innerHTML = was[1]; rb.className = was[2];
      return out;
    });
    checks++; for (const c of sclash) gap(view, 'session pill', c);
    // the tutorial names the touch controls, and a long combo written while its card is up (or not) is
    // clear of the card, the tools and the place and score cards. Seen Dec 23 2026 on the app's test
    // phone: "press J" over a touch pad, and the combo running in under the lesson and the Restart button.
    const lesson = await page.evaluate(async (view) => {
      const k = window.__kickline, out = [], el = (id) => document.getElementById(id);
      const frames = (n) => new Promise((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); });
      const clear = (when) => {
        const c = el('combo'), was = [el('cLbl').textContent, el('cVal').textContent];
        el('cLbl').textContent = '+14 · Switch Frontside 360 Shove-it + Backside Smith Grind + Caballerial Kickflip'; el('cVal').textContent = '123,933 × 17';
        for (const o of [el('tut'), ...document.querySelectorAll('#hud .tl, #hud .tr, #tools > button, #stick, #tbtns button')].filter((e) => window.__shown(e)))
          for (const part of [el('cLbl'), el('cVal')]) if (window.__overlap(part, o)) out.push(`${when}: the combo overlaps ${window.__name(o)} ${JSON.stringify([part.getBoundingClientRect(), o.getBoundingClientRect()].map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round)))}`);
        if (c.getBoundingClientRect().right > innerWidth) out.push(`${when}: the combo runs off the screen`);
        [el('cLbl').textContent, el('cVal').textContent] = was;
      };
      clear('skating');
      // the app is told when a run starts and ends, so its update banner never lies over the Ollie button
      const told = [], had = window.KicklineApp;
      window.KicklineApp = { playing: (on) => told.push(on) };
      el('tMap').click(); await frames(2);
      if (told.at(-1) !== false) out.push(`back at the list the app was told playing = ${told}`);
      el('wTut').click();
      while (k.g.view !== 'play' || !window.__shown(el('tut'))) await frames(1);
      await frames(3);
      if (el('tutText').querySelector('kbd')) out.push(`the lesson names a key: ${el('tutText').textContent}`);
      clear('in the tutorial');
      if (told.at(-1) !== true) out.push(`in a run the app was told playing = ${told}`);
      if (had) window.KicklineApp = had; else delete window.KicklineApp;
      el('tutSkip').click(); await frames(3);
      clear('after the tutorial');
      return out;
    }, view);
    checks++; for (const c of lesson) gap(view, 'tutorial', c);
    // the Link tool on a phone opens the share sheet with this spot's link (desktop copies it)
    const shared = await page.evaluate(async () => {
      const had = Object.getOwnPropertyDescriptor(navigator, 'share'); let got = null;
      Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { got = d; } });
      document.getElementById('tLink').click();
      await new Promise((r) => setTimeout(r, 50));
      if (had) Object.defineProperty(navigator, 'share', had); else delete navigator.share;
      return { got, label: document.getElementById('tLink').textContent, hash: location.hash };
    });
    checks++;
    if (!shared.got || !/^https?:.*#\S+/.test(shared.got.url || '') || !/with me on Kickline/.test(shared.got.text || '')) gap(view, '#tLink', `share sheet got ${JSON.stringify(shared.got)}`);
    else if (!/Sent/.test(shared.label)) gap(view, '#tLink', `button says ${shared.label}`);
    await page.waitForTimeout(1700);

    // every HUD tool: shown, reachable, and a tap does what the desktop click does
    await reach(page, '#tMap');
    const tools = (await idsOf(page, '#tools button')).filter((t) => t !== '#tMore');
    ok(JSON.stringify(tools) === JSON.stringify(D.tools), view, '#tools', `desktop ${D.tools} vs ${tools}`);
    for (const sel of D.tools) {
      await reach(page, sel);
      const b = await page.evaluate((s) => window.__probe(s), sel);
      if (!ok(!b.length, view, sel, b.join('; '))) continue;
      if (sel === '#tMap') continue;
      const got = await act(page, sel, 'tap');
      ok(JSON.stringify(got) === JSON.stringify(D.toolFx[sel]), view, sel, `tap does ${JSON.stringify(got)}, desktop click ${JSON.stringify(D.toolFx[sel])}`);
      if (got.modals) await checkModal(page, view, ins, got.modals, D.modals[got.modals], 'tap');
      await page.evaluate(() => window.__reset());
      if (sel === '#tLink') await page.waitForTimeout(1700);
    }

    // the tutorial (Help > Tutorial): its card and Skip button clear of everything
    await page.evaluate(() => document.getElementById('help').classList.remove('hide'));   // Help itself is checked above
    await page.locator('#hTut').tap();
    await page.waitForTimeout(300);
    for (const sel of ['#tut', '#tutSkip']) { const b = await page.evaluate((s) => window.__probe(s), sel); ok(!b.length, view, `${sel} (tutorial)`, b.join('; ')); }
    const tclash = await page.evaluate(() => [...document.querySelectorAll('#tools button, #stick, #tbtns button')].filter((e) => window.__shown(e) && window.__overlap(e, document.getElementById('tut'))).map((e) => window.__name(e)));
    ok(!tclash.length, view, '#tut', `overlaps ${tclash}`);
    await page.locator('#tutSkip').tap();
    ok(await page.evaluate(() => document.getElementById('tut').classList.contains('hide')), view, '#tutSkip', 'tap leaves the tutorial up');

    // the daily's result card (the daily needs the network, so it is filled the way endDaily fills it)
    await page.evaluate(() => {
      document.getElementById('rTitle').textContent = 'Daily #42 done';
      document.getElementById('rScore').textContent = '12,345';
      document.getElementById('rBody').innerHTML = '<ul class="goals">' + Array.from({ length: 4 }, (_, i) => `<li class="${i % 2 ? 'ok' : ''}"><span>Goal number ${i + 1} with a longer label</span></li>`).join('') + '</ul>';
      document.getElementById('rShare').textContent = 'Kickline Daily #42\n12,345 pts\n★★☆\nhttps://kickline.example/#daily';
      document.getElementById('result').classList.remove('hide');
    });
    await checkModal(page, view, ins, 'result', null, 'tap');
    ok(await page.evaluate(() => window.__kickline.g.view === 'globe'), view, '#rMap', 'tap does not go back to the globe');
    await ctx.close();
  }
  for (const e of errors) gap('page', 'error', e);
  ok(read.size > 300, 'phone', 'words', `only ${read.size} lines read`);
} finally {
  await browser.close();
  srv.close();
}
if (gaps.length) {
  console.error(`phone parity: ${gaps.length} gap(s)\n  ` + gaps.join('\n  '));
  process.exit(1);
}
console.log(`phone parity ok: ${checks} checks at 1280x800, 412x923 and 923x412, ${read.size} lines read`);
