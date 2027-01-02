// Phones have no keyboard: every hint said in phone mode names on-screen controls, never keys.
// Bradley, Dec 20 2026 ("There is no keyboard on mobile silly", the edge hint said "press V").
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { msg, MESSAGES, titled, touchInput, TOUCH_ROWS, TOUCH_NAME, blurbFor, inFeet, said, unitsOf, UNITS } from '../src/controls.js';
import { moveBook } from '../src/tricks.js';
import { moveListHTML } from '../src/moveview.js';
import { createWorld } from '../src/world.js';
import { STEPS } from '../src/tutorial.js';
import { offPhone, literals } from './devicewords.mjs';

// a keyboard key named in prose: a lone capital key letter, Space/Shift/Esc, or "press X" / "(X)"
const KEYISH = /(^|[^A-Za-z+])(W\+A|W\+D|S\+A|S\+D|Space|Shift|Esc|Ctrl|[WASDFJLIKEVMRBGTCPZHNYXU])(?=$|[^A-Za-z])|<kbd>/;
const keyFree = (t, where) => {
  // allowed capitals that are words, not keys: the button names themselves are spelled out in caps
  const stripped = String(t).replace(/\b(OLLIE|FLIP|SHOVE|SPECIAL|GRAB|SLIDE|WALK|RIDE|RUN|HOP)\b/g, '').replace(/\b[AI](?= [a-z0-9])/g, '');
  assert.ok(!KEYISH.test(stripped), `${where}: names a key on a phone: "${t}"`);
};
const PHONE = [{ touch: true, app: true }, { touch: true, app: false }];

test('every message, in phone mode, names buttons (app and web); on a keyboard it names the key', () => {
  for (const ctx of PHONE) for (const id of MESSAGES) keyFree(msg(id, ctx, 'deck'), `msg ${id}`);
  assert.match(msg('edge', { touch: true }), /tap Return/);
  assert.match(msg('edge', {}), /press V/);
  assert.match(msg('tutorialDone', { touch: true, app: true }), /Tap Menu/);
  assert.doesNotMatch(msg('tutorialDone', { app: true }), /globe/, 'the app has no globe');
});

test('the trick list and the controls list on a phone: stick and buttons only', () => {
  for (const r of moveBook()) keyFree(touchInput(r.input), `move "${r.name}" (${r.input})`);
  for (const g of new Set(moveBook().map((r) => r.group))) keyFree(touchInput(g), `move book heading "${g}"`);   // "Rail specials (press I while grinding)" was missed (Bradley Dec 20)
  // the list itself, as a phone draws it (Space Walk is a trick, not a key: names are left out)
  for (const line of moveListHTML(moveBook(), { touch: true }).replace(/<b>.*?<\/b>|<[^>]+>/g, '\n').split('\n').filter(Boolean)) keyFree(line, 'trick list line');
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /moveListHTML\(moveBook\(\), \{ touch: CTL\.touch,.*\}\)/, 'the game draws it for the device');
  assert.equal(touchInput('S + J'), 'stick down + FLIP');
  assert.equal(touchInput('W+A + L'), 'stick up-left + SHOVE');
  assert.equal(touchInput('hold K'), 'hold GRAB');
  for (const [k, v] of TOUCH_ROWS) { keyFree(k, 'controls row'); keyFree(v, 'controls row'); }
  for (const name of Object.values(TOUCH_NAME)) assert.ok(name.length > 1);
});

test('tutorial steps and park blurbs said for a phone', () => {
  for (const st of STEPS) keyFree(st.touch, `tutorial ${st.id}`);
  for (const sp of createWorld().spots) keyFree(blurbFor(sp.blurb, { touch: true }), `blurb ${sp.id}`);
});

test('no key hint is written outside controls.js: toasts and hints in the sources go through msg()', () => {
  const bad = [];
  for (const f of readdirSync(new URL('../src/', import.meta.url))) {
    if (!f.endsWith('.js') || f === 'controls.js' || f === 'tricks.js' || f === 'tutorial.js' || f === 'lessons.js') continue;
    const src = readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
    src.split('\n').forEach((line, i) => {
      if (/^\s*\/\//.test(line)) return;
      const lits = line.match(/(['`])(?:(?!\1).)*\1/g) || [];
      for (const l of lits) if (/\b[Pp]ress (?:[A-Z]|Space|Shift)\b|\b[Hh]old (?:[A-Z]|Space|Shift)\b(?! *\/)|\((?:[A-Z]|Space|Shift)\)/.test(l)) bad.push(`${f}:${i + 1} ${l.slice(0, 80)}`);
    });
  }
  assert.deepEqual(bad, []);
});

// Bradley, Dec 25 2026: "Check every page, popup and tip and make sure it is applicable to the context of the device."
// Windows lists a file as "story\\ui.js", so the names in SAID never matched there
const slashes = (f) => f.replaceAll('\\', '/');
test('every string in the sources and the page: keys and the mouse are named only where a phone gets its own words', () => {
  const root = new URL('../', import.meta.url), bad = [];
  // what they hold is said for the phone by touchInput() or a touch: twin, checked above (the lessons' in lessons.accuracy.test.js); ui.js's is a style sheet.
  // The page where you choose your keys, and what a computer does with its own, are never shown on a phone (.hands in index.html)
  const SAID = new Set(['controls.js', 'tricks.js', 'tutorial.js', 'lessons.js', 'story/ui.js', 'keyroom.js', 'takenkeys.js']); assert.match(readFileSync(new URL('index.html', root), 'utf8'), /body\.touch \.hands,.*\{display:none!important\}/);
  for (const name of readdirSync(new URL('src/', root), { recursive: true })) {
    const f = slashes(name);
    if (!f.endsWith('.js') || SAID.has(f)) continue;
    for (const l of literals(readFileSync(new URL('src/' + f, root), 'utf8'))) { const w = / /.test(l.text) && offPhone(l.text); if (w) bad.push(`${f}:${l.line} [${w}] ${l.text.slice(0, 100)}`); }
  }
  const html = readFileSync(new URL('index.html', root), 'utf8');
  html.replace(/<(script|style)[\s\S]*?<\/\1>/g, (m) => m.replace(/[^\n]/g, '')).split('\n').forEach((line, i) => {
    const said = line.replace(/ title="([^"]*)"/g, (m, t) => ` title="${titled(t, { touch: true })}"`).replace(/<button id="t\w+"[^>]*>\w+<kbd>\w<\/kbd>/g, '');   // (a tool's key is not drawn on a phone)
    const w = offPhone(said) || [...said.matchAll(/(?:title|placeholder|aria-label)="([^"]*)"/g)].map((m) => offPhone(m[1])).find(Boolean); if (w) bad.push(`index.html:${i + 1} [${w}]`);
  });
  assert.deepEqual(bad, []); assert.ok(SAID.has(slashes('story\\ui.js')) && SAID.has(slashes('story/ui.js')), 'the same file on Windows and Linux');
  for (const m of html.matchAll(/data-say="(\w+)"/g)) assert.ok(MESSAGES.includes(m[1]), `data-say="${m[1]}" has words`);
  assert.equal([...html.matchAll(/data-say="/g)].length, 5);
  assert.match(html, /body\.touch #tools kbd\{display:none\}/);
});

test('titles, the globe and the map: a phone taps, a keyboard and mouse keep theirs', () => {
  const T = { touch: true };
  assert.equal(titled('Get off your board and walk (E)', T), 'Get off your board and walk'); assert.equal(titled('Get off your board and walk (E)', {}), 'Get off your board and walk (E)');
  assert.equal(titled('Save (PNG)', T), 'Save (PNG)');
  assert.equal(msg('parksHere', T, 1), '1 skatepark in view. Tap one to skate it.'); assert.equal(msg('parksHere', {}, 12), '12 skateparks in view. Click one to skate it.');
  assert.match(msg('replay', T), /Replay to skip/); assert.match(msg('replay', {}), /Esc to skip/);
  for (const id of MESSAGES) assert.equal(offPhone(msg(id, T, 'deck')), null, id);
});

test('a rider in miles per hour reads feet, and the words round the number still fit', () => {
  for (const [m, ft] of [['A 16 m roll-in, a 14 m gap and a 6.5 m quarter.', 'A 52 ft roll-in, a 46 ft gap and a 21 ft quarter.'], ['An 80 m concrete channel.', 'A 260 ft concrete channel.'], ['A 27 m tower', 'An 89 ft tower'], ['roof to roof, 12 m up', 'roof to roof, 39 ft up'], ['a 5-stair, 3 miles, 10 mm', 'a 5-stair, 3 miles, 10 mm']]) assert.equal(inFeet(m), ft);
  for (const sp of createWorld().spots) { assert.ok(!/\d m\b/.test((UNITS.feet = true, blurbFor(sp.blurb, {}))), sp.id); UNITS.feet = false; assert.equal(blurbFor(sp.blurb, {}).includes(' ft'), false); }
  assert.equal(inFeet('A Hill Bomb of 10 meters down or more.'), 'A Hill Bomb of 33 ft down or more.'); assert.equal(said('Roll 100 m.'), 'Roll 100 m.'); assert.deepEqual(['en-US', 'en-GB', 'de-DE', 'en-AU', undefined].map(unitsOf), ['mph', 'mph', 'kmh', 'kmh', 'kmh']);
});
