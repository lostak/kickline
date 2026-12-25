// The offline app's starting quality (appmode.appStartQuality) and what it does after a graphics crash
// (crashStep): High for a fresh install, never up for a phone that crashed, never over a player's own pick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { appStartQuality, crashStep, riskyGPU, gpuName, APP_Q, stepDown } from '../src/appmode.js';
import { rungs } from '../src/perf.js';

const GOOD = 'ANGLE (Qualcomm, Vulkan 1.3.128 (Adreno (TM) 740 (0x43050A01)), Qualcomm Technologies Inc. Adreno Vulkan Driver)';
const PIXEL10 = 'ANGLE (Imagination Technologies, Vulkan 1.4.303 (PowerVR D-Series DXT-48-1536 MC1), PowerVR D-Series Vulkan Driver)';
const lost = { at: 1, from: 'medium', to: 'low' };

test('a fresh install starts on High, on Medium where the driver is known to crash or the chip is unknown', () => {
  assert.deepEqual(appStartQuality({ quality: 'high' }, null, { fresh: true, gpu: GOOD }), { quality: 'high', appQ: APP_Q });
  for (const gpu of [PIXEL10, 'PowerVR Rogue GE8320', '']) assert.deepEqual(appStartQuality({ quality: 'high' }, null, { fresh: true, gpu }), { quality: 'medium', appQ: APP_Q }, gpu);
  assert.equal(riskyGPU('ANGLE (ARM, Vulkan 1.3.247 (Mali-G715 (0xB8800030)), Mali)'), false); assert.equal(riskyGPU(undefined), true);
  assert.equal(gpuName({ createElement: () => { throw new Error('no canvas'); } }), '', 'a phone that will not say counts as unknown');
});

test('a phone already on Medium is asked, not moved, and not asked where the driver crashes', () => {
  assert.deepEqual(appStartQuality({ appQ: 3, quality: 'medium' }, null, { gpu: GOOD }), { quality: 'medium', appQ: APP_Q, offer: true });
  assert.deepEqual(appStartQuality({ appQ: 3, quality: 'medium' }, null, { gpu: PIXEL10 }), { quality: 'medium', appQ: APP_Q });
  assert.deepEqual(appStartQuality({ appQ: 2, quality: 'low' }, null, { gpu: GOOD }), { quality: 'medium', appQ: APP_Q, offer: true }, 'Low that the old build forced');
});

test('a quality the player picked, and a phone whose graphics crashed, are never moved up', () => {
  for (const quality of ['low', 'high']) assert.deepEqual(appStartQuality({ appQ: 3, quality }, null, { gpu: GOOD }), { quality, appQ: APP_Q });
  for (const appQ of [undefined, 2, 3]) for (const quality of ['low', 'medium']) assert.deepEqual(appStartQuality({ appQ, quality }, lost, { gpu: GOOD }), { quality, appQ: APP_Q });
  for (const quality of ['low', 'medium', 'high']) assert.equal(appStartQuality({ appQ: APP_Q, quality, picked: true }, null, { gpu: GOOD }).quality, quality);
});

test('each kind of graphics crash steps down once, and never up', () => {
  const order = ['low', 'medium', 'high'];
  for (const quality of order) {
    for (const o of [{ exit: 'native' }, { exit: '', drawing: 1 }, { recovered: true, url: 'medium' }, { recovered: true, url: 'low', exit: 'other', drawing: 1 }]) {
      const c = crashStep({ quality, ...o }); assert.ok(c && order.indexOf(c.to) <= order.indexOf(stepDown(quality)), `${quality} ${JSON.stringify(o)} -> ${JSON.stringify(c)}`); assert.equal(c.from, quality);
    }
  }
  assert.equal(crashStep({ quality: 'high', recovered: true, url: 'medium' }).to, 'medium');
  assert.equal(crashStep({ quality: 'high', recovered: true, url: 'low' }).to, 'low', 'the third in a row');
});

test('closing the app, an update or Android tidying up is not a crash', () => {
  assert.equal(crashStep({ exit: 'other', drawing: 1, quality: 'high' }), null, 'the phone knows better than the note');
  assert.equal(crashStep({ exit: '', drawing: null, quality: 'high' }), null);
  assert.equal(crashStep({}), null);
});

test('in the app only the number of pixels changes while you skate: one kind of picture, its edges always smoothed alike', () => {
  const o = { w: 412, h: 923, dpr: 2.6, cap: 2 }, app = rungs({ ...o, steady: true }), web = rungs(o);
  assert.deepEqual([...new Set(app.map((r) => r.msaa))], [4]); assert.ok(web.some((r) => r.msaa === 2));
  for (let i = 1; i < app.length; i++) assert.ok(app[i].pr < app[i - 1].pr, 'every step draws fewer pixels');
  assert.equal(app.at(-1).pr, web.at(-1).pr);
});

test('MainActivity tells the page once how the last run ended', () => {
  const src = readFileSync(new URL('../android/src/com/lostak/kickline/MainActivity.java', import.meta.url), 'utf8');
  assert.match(src, /REASON_CRASH_NATIVE\) how = "native"/); assert.match(src, /public String lastExit\(\) \{ String e = lastExit; lastExit = "other"; return e; \}/);
});
