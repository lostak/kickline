// Kickline Offline (Android app): app-mode detection and the offline menu groups
import test from 'node:test';
import assert from 'node:assert/strict';
import { isApp, isFun, offlineGroups } from '../src/appmode.js';
import { buildSpots } from '../src/world.js';

test('app mode comes from ?app=android or the app WebView user agent only', () => {
  assert.equal(isApp({ search: '?app=android' }, { userAgent: 'Mozilla/5.0' }), true);
  assert.equal(isApp({ search: '?x=1&app=android' }, { userAgent: '' }), true);
  assert.equal(isApp({ search: '' }, { userAgent: 'Mozilla/5.0 (Linux; Android 16) KicklineAndroid/3' }), true);
  assert.equal(isApp({ search: '' }, { userAgent: 'Mozilla/5.0 (Linux; Android 16) Chrome/140' }), false);
  assert.equal(isApp({ search: '?app=androidx' }, { userAgent: '' }), false);
  assert.equal(isApp(undefined, undefined), false);
});

test('offline menu: every Kickline City spot appears exactly once, normal parks then fun maps', () => {
  const spots = buildSpots();
  const { parks, fun } = offlineGroups(spots);
  assert.equal(parks.length + fun.length, spots.length);
  assert.deepEqual(new Set([...parks, ...fun].map((s) => s.id)).size, spots.length);
  assert.deepEqual(parks.map((s) => s.id), ['harbor-plaza', 'moon-bowl', 'mini-ramp', 'spillway', 'vert-yard']);
  // the big specials lead, then the rest of the fun maps in world order
  assert.deepEqual(fun.map((s) => s.id), ['titan-mega', 'superpipe', 'rooftops', 'kicker-canyon', 'mega-ramp', 'skyway-bomb']);
  assert.ok(fun.some((s) => s.kind === 'Mega ramp'));
  for (const s of parks) assert.equal(isFun(s), false, s.id);
  for (const s of fun) assert.equal(isFun(s), true, s.id);
});

test('offline spots are built without any network data', () => {
  for (const s of buildSpots()) { assert.equal(s.lat, undefined, s.id); assert.ok(s.name && s.blurb, s.id); }
});

test('GPU safety: a lost context steps quality down one level and stops at low; ?q= is read only for real values', async () => {
  const { stepDown, urlQuality } = await import('../src/appmode.js');
  assert.equal(stepDown('high'), 'medium');
  assert.equal(stepDown('medium'), 'low');
  assert.equal(stepDown('low'), 'low');
  assert.equal(urlQuality({ search: '?app=android&q=low' }), 'low');
  assert.equal(urlQuality({ search: '?app=android&q=medium&recovered=1' }), 'medium');
  assert.equal(urlQuality({ search: '?app=android&q=ultra' }), null);
  assert.equal(urlQuality({ search: '?app=android' }), null);
});

test('Pixel 10 workaround: deleteProgram/deleteShader are swallowed and counted, once per prototype', async () => {
  const { keepPrograms } = await import('../src/appmode.js');
  let real = 0;
  class GL { deleteProgram() { real++; } deleteShader() { real++; } }
  const kept = keepPrograms([GL, undefined]);
  const gl = new GL();
  gl.deleteProgram({}); gl.deleteProgram({}); gl.deleteShader({});
  assert.equal(real, 0);
  assert.deepEqual(kept, { programs: 2, shaders: 1 });
  const again = keepPrograms([GL]);           // already patched: left alone
  gl.deleteProgram({});
  assert.equal(kept.programs, 3); assert.deepEqual(again, { programs: 0, shaders: 0 });
});

test('GPU losses: the third within 3 minutes gives up instead of reloading forever', async () => {
  const { lossLog } = await import('../src/appmode.js');
  const t = 1_000_000;
  assert.equal(lossLog([], t).giveUp, false);
  assert.equal(lossLog([t - 60000], t).giveUp, false);
  assert.equal(lossLog([t - 120000, t - 60000], t).giveUp, true);
  const old = lossLog([t - 400000, t - 200000], t);          // older than 3 min: forgotten
  assert.equal(old.giveUp, false); assert.deepEqual(old.list, [t]);
});
