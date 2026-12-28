// Load time: index.html lists every module the game imports up front (<link rel="modulepreload">), so the browser fetches all of them at once
// instead of finding them one import level at a time (each level costs a round trip, on every visit: the service worker asks after each file).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { needed, withPreloads } from '../scripts/preload.mjs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), listed = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]);

test('every module the game starts with is fetched ahead, and nothing else', () => {
  assert.deepEqual([...listed].sort(), needed().sort(), 'run: node scripts/preload.mjs');
  assert.equal(new Set(listed).size, listed.length, 'no duplicates'); assert.equal(listed[0], 'vendor/three.module.min.js', 'the biggest file starts first');
  assert.ok(!listed.some((f) => /maplibre/.test(f)), 'the globe\'s library has its own rule');
});

test('writing the list twice changes nothing, and the rest of the page stays as it is', () => {
  const once = withPreloads(html, listed); assert.equal(once, html); const none = withPreloads(html, []); assert.ok(!none.includes('modulepreload')); assert.equal(withPreloads(none, listed), html);
});

test('the browser is told to remember all the files it loads (it keeps 250 by itself, and the update check goes by that list)', () => {
  const n = Number((html.match(/setResourceTimingBufferSize\((\d+)\)/) || [])[1]); assert.ok(n >= listed.length + 1000, `${n} for ${listed.length} files and the tiles`);
  assert.ok(html.indexOf('setResourceTimingBufferSize') < html.indexOf('rel="modulepreload"'));
});
