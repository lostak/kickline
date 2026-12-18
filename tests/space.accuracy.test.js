// space.js: where the backdrop planets land behind the globe, hand-worked for a desktop and a phone screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planetScreen, PLANETS, wrap180 } from '../src/space.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);
const START = { lng: -40, lat: 30, zoom: 1.6, bearing: 0, pitch: 0 };       // the globe's opening view

test('wrap180: folds into [-180, 180)', () => {
  assert.deepEqual([0, 179, 180, 181, -180, -181, 360, 540, -540, 725].map(wrap180), [0, 179, -180, -179, -180, 179, 0, -180, -180, 5]);
});

test('planetScreen: Ollie Prime on a 1400 x 900 desktop at the opening view', () => {
  // pxPerDeg = 1400/150; spin = -40*0.6 = -24; x = 700 + (20 + 24*0.55) * 9.333 = 700 + 33.2 * 9.333
  // y = 450 - 0.62*450*0.92 + 30*2.2*0.55 = 450 - 256.68 + 36.3
  const p = planetScreen(PLANETS[0], START, 1400, 900);
  near(p.x, 700 + 33.2 * (1400 / 150), 'x');
  near(p.y, 229.62, 'y');
  near(p.r, 46, 'r (scale 1, width factor 1)');
  assert.equal(p.alpha, 1);
});

test('planetScreen: phones use a 900 px minimum span and never shrink a planet below 70%', () => {
  const p = planetScreen(PLANETS[0], START, 390, 844);
  near(p.x, 195 + 33.2 * 6, 'x (900/150 = 6 px per degree)');
  near(p.y, 422 - 0.62 * 422 * 0.92 + 36.3, 'y');
  near(p.r, 46 * 0.7, 'r');
  // very wide screens cap the size at 125%
  near(planetScreen(PLANETS[0], START, 3000, 900).r, 46 * 1.25, 'r on 3000 px');
});

test('planetScreen: zooming in grows near planets and fades them out between zoom 3.5 and 6', () => {
  const v = { ...START, zoom: 4.75 };
  const p = planetScreen(PLANETS[0], v, 1400, 900);
  near(p.alpha, 0.5, 'alpha half way');
  near(p.r, 46 * (1 + (4.75 - 1.6) * 0.18 * 0.55), 'r');
  near(planetScreen(PLANETS[0], { ...START, zoom: 3.5 }, 1400, 900).alpha, 1, 'still full at 3.5');
  assert.equal(planetScreen(PLANETS[0], { ...START, zoom: 6 }, 1400, 900).alpha, 0);
});

test('planetScreen: the sky wraps, bearing and pitch move planets by their depth', () => {
  // Halfpipe Major (az 335) at lng 0: wrap180(335) = -25 -> left of centre
  const hp = PLANETS.find((p) => p.name === 'Halfpipe Major');
  const v0 = { lng: 0, lat: 0, zoom: 1.6, bearing: 0, pitch: 0 };
  near(planetScreen(hp, v0, 1500, 900).x, 750 - 25 * 10, 'x');
  // bearing 90 shifts the sky by 90 * depth degrees
  near(planetScreen(hp, { ...v0, bearing: 90 }, 1500, 900).x, 750 + wrap180(335 - 90 * 0.7) * 10, 'x with bearing');
  // pitch 10 moves it down by 10 * 3 * depth px
  near(planetScreen(hp, { ...v0, pitch: 10 }, 1500, 900).y - planetScreen(hp, v0, 1500, 900).y, 21, 'pitch');
  // a deeper planet (Wax Moon, depth 0.9) drifts further than a shallow one (Griptape, 0.4) for the same spin
  const drift = (name) => { const p = PLANETS.find((q) => q.name === name); return planetScreen(p, v0, 1500, 900).x - planetScreen(p, { ...v0, lng: 10 }, 1500, 900).x; };
  near(drift('Wax Moon'), 10 * 0.6 * 0.9 * 10, 'Wax Moon drift');
  near(drift('Griptape'), 10 * 0.6 * 0.4 * 10, 'Griptape drift');
});

test('every planet has a distinct sky slot and a valid look', () => {
  assert.equal(new Set(PLANETS.map((p) => p.az)).size, PLANETS.length);
  for (const p of PLANETS) {
    assert.ok(p.depth > 0 && p.depth <= 1, p.name);
    assert.ok(Math.abs(p.el) <= 1, p.name);
    assert.ok(['ringed', 'rocky', 'banded', 'icy', 'lush'].includes(p.kind), p.name);
    assert.equal(p.kind === 'ringed', !!p.ring, `${p.name}: ringed planets carry a ring colour`);
    for (const c of [p.c1, p.c2]) assert.match(c, /^#[0-9a-f]{6}$/);
  }
});
