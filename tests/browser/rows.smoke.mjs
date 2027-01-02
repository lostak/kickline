// Row heights (Bradley, Dec 18 2026: "consistent height between rows - across everything").
// Loads the real index.html and its CSS (the game script is blocked so nothing boots), fills every
// list with one short and one very long row in the same markup the game renders, then measures:
// every row of a list must be exactly as tall as the others.
// Run: npm run test:browser
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { moveListHTML } from '../../src/moveview.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }

const html = await readFile(ROOT + 'index.html', 'utf8');
const LONG = 'A very long name that keeps going and going well past the width of any list row on a phone or a desktop';
const moves = moveListHTML([{ group: 'Flips', name: 'Kickflip', input: 'J', pts: 500 }, { group: 'Flips', name: LONG, input: `S + J, ${LONG}`, pts: 12000 }]);
const browser = await chromium.launch();
try {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    await page.route('**/*', (r) => (r.request().url() === 'http://kickline.test/' ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort()));
    await page.goto('http://kickline.test/', { timeout: 180000 });
    const res = await page.evaluate(([LONG, moves]) => {
      const $ = (id) => document.getElementById(id);
      // show every list (and its dialog/panel) the way the game does when it opens them
      for (const id of ['spotList', 'crewBody', 'boardBody', 'moveList', 'gPanel', 'profBody', 'rBody']) for (let e = $(id); e; e = e.parentElement) e.classList.remove('hide');
      $('spotList').innerHTML = `<details class="reg" open><summary>Region</summary><div class="regl">
        <button class="spot"><h3>Short</h3><p>City</p></button>
        <button class="spot"><h3>${LONG}</h3><span class="q q-osm">Mapped</span><p>${LONG} · best 12,345</p></button></div></details>`;
      $('crewBody').innerHTML = `<div class="crew-list"><div><i></i>Al</div><div><i></i>${LONG} <span>(you)</span><span style="margin-left:auto">12,345</span><button class="btn" data-goto>Skate to</button></div></div>`;
      $('boardBody').innerHTML = `<ol><li><b>1</b><i></i>Al<span>100</span></li><li class="you"><b>2</b><i></i>${LONG}<span>99,999</span></li></ol>`;
      $('moveList').innerHTML = moves;
      // the Locker's gear and trophy grid (src/garage.js) and the profile's best lines (src/profilepage.js)
      $('gPanel').innerHTML = `<div class="gitems"><button><i></i><span>One</span><small>On</small></button><button class="locked"><i></i><span>${LONG}</span><small>🔒</small></button></div>`;
      $('profBody').innerHTML = `<ol class="pf-list"><li><b>1</b><span>Kickflip<small>Park</small></span><b>1,000</b></li><li><b>2</b><span>${LONG}<small>${LONG}</small></span><b>99,999</b></li></ol>`;
      $('rBody').innerHTML = `<ul class="goals"><li><span>Short goal</span></li><li class="ok"><span>${LONG}</span></li></ul>`;
      const h = (sel) => [...document.querySelectorAll(sel)].map((e) => Math.round(e.getBoundingClientRect().height * 10) / 10);
      return {
        parks: h('#spotList .spot'), crew: h('#crewBody .crew-list>div'), board: h('#boardBody li'),
        moves: h('#moveList li'), gear: h('#gPanel .gitems button'), lines: h('#profBody .pf-list li'), goals: h('#rBody .goals li'),
      };
    }, [LONG, moves]);
    for (const [list, hs] of Object.entries(res)) {
      assert.equal(hs.length, 2, `${list}: both rows rendered`);
      assert.ok(hs[0] > 0, `${list}: rows are visible`);
      assert.equal(hs[1], hs[0], `${list} rows differ in height at ${viewport.width}px: ${hs.join(' vs ')}`);
    }
    console.log(`rows ok at ${viewport.width}px`, JSON.stringify(res));
    await page.close();
  }
} finally {
  await browser.close();
}
