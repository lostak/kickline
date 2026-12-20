// The offline app's starting quality (appmode.appStartQuality): Medium once for phones the old build
// forced to Low, never over a player's own pick or after a graphics reset on this phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { appStartQuality, APP_Q, stepDown } from '../src/appmode.js';

test('a fresh install and a phone the old build forced to Low start on Medium, once', () => {
  assert.deepEqual(appStartQuality({}, null), { quality: 'medium', appQ: APP_Q });
  assert.deepEqual(appStartQuality({ appQ: 2, quality: 'low' }, null), { quality: 'medium', appQ: APP_Q });
  // already migrated: whatever is saved stays (a later reset stepped it down to Low: it stays Low)
  assert.deepEqual(appStartQuality({ appQ: APP_Q, quality: 'low' }, null), { quality: 'low', appQ: APP_Q });
  assert.equal(stepDown('medium'), 'low');
});

test('a phone whose graphics already reset, or a quality the player picked, is left alone', () => {
  assert.deepEqual(appStartQuality({ appQ: 2, quality: 'low' }, { at: 1, from: 'medium', to: 'low' }), { quality: 'low', appQ: APP_Q });
  assert.deepEqual(appStartQuality({ appQ: 2, quality: 'high' }, null), { quality: 'high', appQ: APP_Q });
});
