// The offline app's home-screen update button (Bradley Dec 20 2026: he dismissed Android's update
// prompt by mistake; "let's have a button on the home screen to check for updates and prompt an
// install if one is available"). updateView turns the app updater's state into the button.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { updateView, readUpdate } from '../src/appupdate.js';

test('idle or up to date: the button checks for updates', () => {
  assert.deepEqual(updateView({ state: 'up to date', version: '1.0.31' }).button, { id: 'check', label: 'Check for updates' });
  const u = updateView({ state: 'up to date', version: '1.0.31', latest: '1.0.31' });
  assert.equal(u.line, 'Version 1.0.31 · up to date');
  assert.equal(u.button.id, 'check');
});

test('while checking, downloading or installing there is no button and the page keeps polling', () => {
  for (const info of [{ checking: true }, { state: 'checking' }, { state: 'downloading 1.0.40' }, { state: 'installing' }]) {
    const u = updateView({ version: '1.0.31', ...info });
    assert.equal(u.button, null, JSON.stringify(info)); assert.equal(u.busy, true);
  }
  assert.match(updateView({ state: 'downloading 1.0.40', version: '1.0.31' }).line, /downloading 1\.0\.40/);
  assert.match(updateView({ state: 'installing', version: '1.0.31' }).line, /open it again/);
});

test('an update found: the button installs it, named by its version', () => {
  const u = updateView({ state: 'update 1.0.40 ready', version: '1.0.31', latest: '1.0.40', ready: true });
  assert.deepEqual(u.button, { id: 'install', label: 'Install 1.0.40' });
  assert.equal(u.busy, false);
  // older builds' state text alone still names it
  assert.equal(updateView({ state: 'update 1.0.40 ready', ready: true }).button.label, 'Install 1.0.40');
});

test('offline or a failed install: say so and let him try again', () => {
  assert.equal(updateView({ state: 'offline, will check later' }).button.id, 'check');
  assert.match(updateView({ state: 'offline, will check later' }).line, /no connection/);
  assert.equal(updateView({ state: 'install failed, will retry' }).button.label, 'Try again');
});

test('readUpdate reads the app bridge, and is null on the web', () => {
  assert.equal(readUpdate({}), null);
  assert.deepEqual(readUpdate({ KicklineApp: { updateInfo: () => '{"state":"up to date","ready":false}' } }), { state: 'up to date', ready: false });
  assert.equal(readUpdate({ KicklineApp: { updateInfo: () => 'not json' } }), null);
});

test('the app bridge offers what the page calls, and the button lives on the home screen', () => {
  const java = readFileSync(new URL('../android/src/com/lostak/kickline/MainActivity.java', import.meta.url), 'utf8');
  for (const m of ['checkNow', 'installNow', 'updateInfo']) assert.match(java, new RegExp(`@JavascriptInterface public \\w+ ${m}\\(`), m);
  const upd = readFileSync(new URL('../android/src/com/lostak/kickline/Updater.java', import.meta.url), 'utf8');
  for (const k of ['"state"', '"version"', '"latest"', '"ready"', '"checking"']) assert.ok(upd.includes(k), k);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /<div id="gStatus">[^\n]*\n\s*<div id="appUpd"/, 'right under the panel status line (the brand line is hidden on phones)');
  assert.match(main, /KicklineApp\.installNow\(\)/);
  assert.match(main, /KicklineApp\.checkNow\(\)/);
});

test('nothing in main.js that runs by the clock asks for what is only made after the wait for the story file', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), made = main.indexOf('\nconst g = {'), wait = main.indexOf('await import(\'./story/game.js\')');
  assert.ok(wait > 0 && made > wait, 'g is made after the wait');
  const timers = main.slice(0, wait).split('\n').filter((l) => /setInterval\(|setTimeout\(|requestAnimationFrame\(/.test(l) && /\bg\.\w/.test(l)); assert.deepEqual(timers, []);
  assert.match(main.slice(made), /if \(APP\) setInterval\(\(\) => \{ if \(g\.view !== 'play'\) drawUpdate\(\); \}, 3000\);/, 'and the update button is still looked after');
});
