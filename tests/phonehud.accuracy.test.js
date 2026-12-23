// The phone HUD (src/phonehud.js): which tools stay on screen, what the goals pill says and when the card folds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PINNED, KEEP_OPEN, READ_MS, goalLine, GoalCard } from '../src/phonehud.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const tools = html.slice(html.indexOf('<div id="tools">'), html.indexOf('<div id="touch"'));

test('goals pill counts what is done, never more than there is', () => {
  assert.equal(goalLine({ kind: 'stars', done: 0, total: 3 }), '☆☆☆');
  assert.equal(goalLine({ kind: 'stars', done: 2, total: 3 }), '★★☆');
  assert.equal(goalLine({ kind: 'stars', done: 9, total: 3 }), '★★★');
  assert.equal(goalLine({ kind: 'daily', done: 1, total: 4 }), '1/4 goals');
  assert.equal(goalLine({ kind: 'daily', done: 0, total: 0 }), '');
});

test('the card opens for a read, folds, and a tap wins over the clock', () => {
  const c = new GoalCard();
  assert.equal(c.open(0), false);
  c.start(1000);
  assert.equal(c.open(1000 + READ_MS - 1), true);
  assert.equal(c.open(1000 + READ_MS), false);
  c.tap(20000); assert.equal(c.open(1e9), true, 'opened by hand: stays open');
  c.tap(1e9); assert.equal(c.open(1e9), false, 'and folds by hand');
  c.show(2e9); assert.equal(c.open(2e9 + 1), true, 'a goal ticked off opens it again');
  c.tap(2e9 + 2); assert.equal(c.open(2e9 + 3), false, 'a tap while it shows folds it at once');
  c.tap(3e9); c.start(4e9); assert.equal(c.open(4e9 + READ_MS + 1), false, 'a new run forgets the pin');
});

test('every tool is on a phone once: pinned or in the More sheet, each with an icon', () => {
  const ids = [...tools.matchAll(/<button id="(\w+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  const sheet = [...tools.slice(tools.indexOf('id="toolMore"')).matchAll(/<button id="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((i) => !sheet.includes(i)), ['tMore', ...PINNED]);
  for (const i of KEEP_OPEN) assert.ok(sheet.includes(i), `${i} is in the sheet`);
  for (const i of ids) assert.match(html, new RegExp(`#${i}\\{--i:url\\("data:image/svg\\+xml,`), `${i} has an icon`);
});
