// The real sun over real places (src/sun.js) and the renderer applying it (render.js updateSky).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { moonPosition, sunPosition, skyVector, skyAt, realSky, SKY_KEYS } from '../src/sun.js';
import { makeFrame } from '../src/geo.js';
import { Scene3D, WINDOW_GLOW } from '../src/render.js';

const LA = [34.05, -118.25];
const highest = (day, lat, lon) => {
  let best = { elev: -99 };
  for (let m = 0; m < 1440; m += 2) { const p = sunPosition(new Date(Date.parse(day) + m * 60000), lat, lon); if (p.elev > best.elev) best = { ...p, m }; }
  return best;
};
const rise = (from, lat, lon) => {
  for (let m = 0; m < 1440; m++) { const t = Date.parse(from) + m * 60000, p = sunPosition(new Date(t), lat, lon); if (p.elev > -0.833) return { t, ...p }; }
  return null;
};

test('sun position: noon heights at the equinox and solstices, sunrise time and direction in Los Angeles', () => {
  // noon height = 90 - latitude + declination (0, +23.44, -23.44)
  const eq = highest('2026-03-20T00:00:00Z', ...LA), su = highest('2026-06-21T00:00:00Z', ...LA), wi = highest('2026-12-21T00:00:00Z', ...LA);
  assert.ok(Math.abs(eq.elev - (90 - 34.05)) < 0.5, `equinox noon ${eq.elev}`);
  assert.ok(Math.abs(su.elev - (90 - 34.05 + 23.44)) < 0.2, `June noon ${su.elev}`);
  assert.ok(Math.abs(wi.elev - (90 - 34.05 - 23.44)) < 0.2, `December noon ${wi.elev}`);
  for (const b of [eq, su, wi]) assert.ok(Math.abs(b.az - 180) < 2.5, 'due south at noon');
  // solar noon in LA is about 19:55 UTC (12:55 PDT): longitude 118.25 W = 7 h 53 min, plus the equation of time
  assert.ok(Math.abs(su.m / 60 - 19.9) < 0.15, `June solar noon ${su.m / 60} h UTC`);
  // sunrise June 21: 05:42 PDT (12:42 UTC), azimuth ~60 deg; March 20: 06:57 PDT, due east
  const r6 = rise('2026-06-21T10:00:00Z', ...LA), r3 = rise('2026-03-20T12:00:00Z', ...LA);
  assert.ok(Math.abs((r6.t - Date.parse('2026-06-21T12:42:00Z')) / 60000) <= 3, `June sunrise ${new Date(r6.t).toISOString()}`);
  assert.ok(Math.abs(r6.az - 60) < 1.5);
  assert.ok(Math.abs((r3.t - Date.parse('2026-03-20T13:57:00Z')) / 60000) <= 3, `March sunrise ${new Date(r3.t).toISOString()}`);
  assert.ok(Math.abs(r3.az - 90) < 1.5);
  // southern hemisphere: noon sun is due north
  assert.ok(Math.abs(highest('2026-06-21T00:00:00Z', -33.87, 151.21).az % 360) < 3 || Math.abs(highest('2026-06-21T00:00:00Z', -33.87, 151.21).az - 360) < 3);
});

test('sky directions match the level frame: east is +x, south is +z, the park frame turns them the same way', () => {
  const e = skyVector(0, 90), s = skyVector(0, 180), up = skyVector(90, 0);
  assert.ok(Math.abs(e.x - 1) < 1e-9 && Math.abs(e.z) < 1e-9);
  assert.ok(Math.abs(s.z - 1) < 1e-9 && Math.abs(s.x) < 1e-9);
  assert.ok(Math.abs(up.y - 1) < 1e-9);
  // a point due east (and up a little) of the frame origin, in a turned frame, lies along skyVector(.., 90, rot)
  const rot = 0.6, f = makeFrame(34, -118, rot), p = f.toLocal(34, -118 + 0.01), v = skyVector(0, 90, rot);
  const l = Math.hypot(p.x, p.z);
  assert.ok(Math.abs(p.x / l - v.x) < 1e-6 && Math.abs(p.z / l - v.z) < 1e-6);
});

test('sky keyframes: night is dark with lamps on, day is bright with lamps off, the blend is in between', () => {
  const lum = (h) => ((h >> 16) & 255) * 0.3 + ((h >> 8) & 255) * 0.59 + (h & 255) * 0.11;
  const night = skyAt(-30), day = skyAt(60), mid = skyAt(9.5);
  assert.equal(night.lamps, 1); assert.equal(day.lamps, 0);
  assert.ok(lum(night.top) < 30 && lum(day.mid) > 150);
  assert.ok(night.sunI < day.sunI && night.hemiI < day.hemiI);
  // exactly on a keyframe, and half way between the 4 and 15 degree keys
  assert.equal(skyAt(SKY_KEYS[2].elev).sun, SKY_KEYS[2].sun);
  assert.ok(Math.abs(mid.sunI - (SKY_KEYS[2].sunI + SKY_KEYS[3].sunI) / 2) < 1e-9);
  let prev = -1;
  for (let el = -15; el <= 30; el += 1) { const k = skyAt(el); assert.ok(k.sunI >= prev - 1e-9, `sun brightens as it rises (${el})`); prev = k.sunI; }
});

test('real sky: light from the sun by day (held 14 deg up when low), moonlight at night; mood follows', () => {
  const noon = realSky(new Date('2026-06-21T19:55:00Z'), ...LA), low = realSky(new Date('2026-06-21T02:50:00Z'), ...LA), night = realSky(new Date('2026-06-22T07:00:00Z'), ...LA);
  assert.equal(noon.mood, 'day'); assert.equal(noon.lamps, 0);
  assert.ok(noon.lightDir.y > 0.97);
  assert.ok(low.elev > 0 && low.elev < 8, `evening sun ${low.elev}`);
  assert.equal(low.mood, 'dusk');
  assert.ok(Math.abs(Math.asin(low.lightDir.y) * 180 / Math.PI - 14) < 1e-6, 'shadows never stretch past 14 deg');
  assert.ok(low.sunDir.x < 0, 'evening sun in the west');
  assert.ok(night.elev < -12 && night.lamps === 1);
  // Jun 22 2026 07:00Z in LA: the first-quarter moon is low in the west, so the light comes from it
  assert.ok(night.sunI < noon.sunI / 3);
  // a full moon high up lights the night from where it really is; a new moon leaves the dim overhead glow
  const full = realSky(new Date('2026-03-03T09:00:00Z'), ...LA), m = moonPosition(new Date('2026-03-03T09:00:00Z'), ...LA);
  assert.ok(m.elev > 30 && m.illum > 0.99);
  const v = skyVector(m.elev, m.az); assert.ok(v.x * full.lightDir.x + v.y * full.lightDir.y + v.z * full.lightDir.z > 0.9999, 'moonlight from the moon');
  const dark = realSky(new Date('2026-08-12T09:00:00Z'), ...LA);
  assert.ok(dark.sunI < full.sunI * 0.5, `new moon ${dark.sunI} vs full ${full.sunI}`);
  assert.ok(Math.abs(Math.asin(dark.lightDir.y) * 180 / Math.PI - 62) < 1e-6);
});

test('renderer: updateSky lights a real place for the time there, once a minute, and Settings can turn it off', () => {
  const uniforms = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, cloud: { value: 0 } };
  let moods = [], invalid = 0;
  const ctx = {
    sky: { material: { uniforms } }, scene: { fog: new THREE.Fog(0, 1, 2) },
    hemi: new THREE.HemisphereLight(), sun: new THREE.DirectionalLight(), rim: new THREE.DirectionalLight(),
    renderer: { toneMappingExposure: 1 }, bakeEnvironment() {}, shadowCache: { invalidate() { invalid++; } },
    setMood(m) { moods.push(m); }, settings: { realSun: true }, realPlace: { lat: LA[0], lon: LA[1], rot: 0 },
    lampGlass: { emissiveIntensity: 0 }, applySky: Scene3D.prototype.applySky, expose: Scene3D.prototype.expose,
  };
  const noon = Date.parse('2026-06-21T19:55:00Z');
  const k = Scene3D.prototype.updateSky.call(ctx, true, noon);
  assert.equal(ctx.mood, 'day');
  assert.ok(ctx.sunOffset.y / ctx.sunOffset.length() > 0.97, 'sun overhead at noon');
  assert.equal(ctx.renderer.toneMappingExposure, k.exposure);
  ctx.picture = { bright: 1.28 }; ctx.expose(k.exposure); assert.equal(ctx.renderer.toneMappingExposure, k.exposure * 1.28, 'brighter, if you ask for it (graphics.js)'); assert.equal(ctx.light, k.exposure); ctx.picture = null;
  assert.ok(ctx.lampGlass.emissiveIntensity < 0.1, 'lamps off by day');
  assert.ok(WINDOW_GLOW.value < 0.05, 'windows dark by day');
  assert.equal(invalid, 1, 'cached shadows redrawn for the new sun');
  // within the minute nothing changes; after it the sky is recomputed
  assert.equal(Scene3D.prototype.updateSky.call(ctx, false, noon + 30000), null);
  const night = Date.parse('2026-06-22T07:00:00Z');
  assert.ok(Scene3D.prototype.updateSky.call(ctx, false, night));
  assert.equal(ctx.mood, 'dusk');
  assert.ok(ctx.lampGlass.emissiveIntensity > 2, 'street lamps on at night');
  assert.ok(WINDOW_GLOW.value > 1, 'windows lit at night');
  assert.ok(ctx.renderer.toneMappingExposure >= 1);
  // Settings: always day
  ctx.settings.realSun = false;
  Scene3D.prototype.updateSky.call(ctx, true, night);
  assert.deepEqual(moods, ['day']);
  assert.equal(ctx.skyLive, null);
});
