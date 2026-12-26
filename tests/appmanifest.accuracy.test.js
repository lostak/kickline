// The phone app keeps your run when something about the phone changes (another mobile network, a controller or keyboard, a
// fold, a dock, bigger text), and is built for speed: neither can be seen in the game itself, so they are looked up here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../android/' + f, import.meta.url), 'utf8');

test('no change of the phone starts the app over', () => {
  const m = read('AndroidManifest.xml').match(/android:name="\.MainActivity"[\s\S]*?android:configChanges="([^"]+)"/); assert.ok(m); const has = new Set(m[1].split('|'));
  for (const k of ['mcc', 'mnc', 'locale', 'touchscreen', 'keyboard', 'keyboardHidden', 'navigation', 'orientation', 'screenLayout', 'uiMode', 'screenSize', 'smallestScreenSize', 'density', 'layoutDirection', 'colorMode', 'fontScale']) assert.ok(has.has(k), k);
});
test('what is released is a release build: Android runs a debuggable app without its compiled code', () => {
  assert.ok(!/debuggable="true"/.test(read('AndroidManifest.xml'))); const b = read('build.sh'); assert.ok(!/--debug-mode|debuggable/.test(b)); assert.match(b, /d8[\s\S]*--release/);
});
