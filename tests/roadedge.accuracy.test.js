// The broken edge of a street without a curb (src/roadedge.js), and which streets get one
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EDGE_OF, BARE, NONE, EDGE_GLSL, brokenAt, filmAt } from '../src/roadedge.js';

test('the asphalt is gone unevenly, never farther in than BROKEN, and in places not at all', () => {
  assert.equal(brokenAt(0), 0); assert.equal(brokenAt(0.3), 0); assert.ok(Math.abs(brokenAt(1) - EDGE_OF.BROKEN) < 1e-12);
  for (let n = 0.3; n < 0.99; n += 0.05) assert.ok(brokenAt(n + 0.05) > brokenAt(n)); assert.ok(EDGE_OF.BROKEN < 0.8, 'the wheels still run on asphalt');
});
test('the film of earth is thickest at the edge and has gone where the wheels run', () => {
  let was = Infinity; for (let d = 0; d <= EDGE_OF.FILM; d += 0.1) { const k = filmAt(d, 0.5); assert.ok(k <= was && k >= 0 && k < 1, `${d}: ${k}`); was = k; } assert.equal(filmAt(EDGE_OF.FILM, 1), 0); assert.equal(filmAt(3, 1), 0); assert.ok(filmAt(0, 1) < 1);
});
test('earth is lighter and warmer than asphalt, and still no brighter than sand', () => { const [r, g, b] = EDGE_OF.EARTH; assert.ok(r > g && g > b); assert.ok(r > 0.2 && r < 0.4); });
test('a bare edge, a curb and none at all can be told apart in one number, also half way between two of them', () => {
  assert.ok(BARE < 0 && BARE > -20); assert.ok(NONE < -20); assert.ok((BARE + NONE) / 2 < -20, 'it ends where streets meet, not in the middle of them');
});
test('only streets with no curb on either side have it, and nothing of it is worked out farther in', () => {
  const r = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'); assert.match(r, /curbed = kind \|\| \(rd\.back && rd\.back\.lined\) \|\| \(gutter && \(gutter\.left\.length \|\| gutter\.right\.length\)\)/); assert.match(r, /curbed \|\| inJunction\(p\.x, p\.z\) \? NONE : BARE/);
  assert.match(EDGE_GLSL, /if \(d > [\d.]+\) return c;/); assert.ok(EDGE_GLSL.indexOf('return c;') < EDGE_GLSL.indexOf('kN('), 'before the first look at the noise');
});
