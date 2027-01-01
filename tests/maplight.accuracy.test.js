// The light over the maps we made (src/maplight.js): one setting for all, but a map made for the night stays in it until you
// pick another light for that map, and picking one there changes no other map.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIGHTS, lightFor, pickLight } from '../src/maplight.js';

test('one light for every map, but a map with a light of its own keeps it', () => {
  const s = { cityMood: 'golden' }; assert.equal(lightFor(s, 'dryfork'), 'golden'); assert.equal(lightFor(s), 'golden'); assert.equal(lightFor(s, 'lanternward', 'night'), 'night'); assert.equal(lightFor({}, 'x'), 'dusk'); assert.equal(lightFor(undefined, 'lanternward', 'night'), 'night');
});
test('what you pick there is for that map alone, and the other way round', () => {
  const s = { cityMood: 'golden' }; Object.assign(s, pickLight(s, 'day', 'lanternward', 'night')); assert.equal(s.cityMood, 'golden'); assert.equal(lightFor(s, 'lanternward', 'night'), 'day'); assert.equal(lightFor(s, 'fogline'), 'golden');
  Object.assign(s, pickLight(s, 'dusk', 'fogline')); assert.equal(s.cityMood, 'dusk'); assert.equal(lightFor(s, 'lanternward', 'night'), 'day'); Object.assign(s, pickLight(s, 'golden', 'other', 'day')); assert.deepEqual(s.mapLight, { lanternward: 'day', other: 'golden' });
});
test('a light nobody knows is not used, and the choices are those of the settings', async () => {
  assert.equal(lightFor({ mapLight: { lanternward: 'disco' } }, 'lanternward', 'night'), 'night'); const html = await import('node:fs').then((f) => f.readFileSync(new URL('../index.html', import.meta.url), 'utf8')), row = html.slice(html.indexOf('<select id="sCity">')).split('</select>')[0];
  assert.deepEqual([...row.matchAll(/value="(\w+)"/g)].map((m) => m[1]).sort(), [...LIGHTS].sort());
});
