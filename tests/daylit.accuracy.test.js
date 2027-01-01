// Lawns that lay in the shade when the picture was taken get the color grass has in the sun (daylit.js); everything else stays
import test from 'node:test';
import assert from 'node:assert/strict';
import { DAYLIT, DAYLIT_GLSL, RAMPS, daylit, SUMMER, SUMMER_GLSL, SUMMER_RAMPS, summery, wintry, greensMask } from '../src/daylit.js';
import { lawnMask } from '../src/grass.js';

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, of = (r, g, b) => daylit(lin(r), lin(g), lin(b)), light = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
test('a courtyard lawn in Barcelona: more red than blue again, and as light as grass in the sun', () => {
  for (const c of [[102, 119, 111], [51, 71, 62], [64, 84, 73], [53, 68, 63], [32, 44, 34]]) {      // (measured in the picture at MACBA)
    const was = c.map(lin), now = of(...c); assert.ok(now[1] > now[0] && now[0] > now[2] * 1.2, `${c}: ${now.map((v) => v.toFixed(3))}`); assert.ok(light(now) > light(was) * 1.1 || light(was) > 0.17, `${c}: ${light(was).toFixed(3)} to ${light(now).toFixed(3)}`);
    assert.ok(light(now) > 0.075 && light(now) < 0.23, `as light as a lawn in the sun: ${light(now).toFixed(3)}`);
  }
});
test('a pale spot in such a lawn is no blue puddle either', () => { const now = of(155, 171, 160); assert.ok(now[1] > now[0] && now[0] > now[2], now.map((v) => v.toFixed(3)).join()); });
test('lawns in the sun, streets, roofs, courts and sand keep their color', () => {
  for (const [name, ...c] of [['lawn', 104, 122, 66], ['dry lawn', 140, 136, 96], ['asphalt', 96, 98, 101], ['asphalt in the shade', 44, 48, 56], ['concrete', 178, 178, 174], ['blue court', 52, 98, 160], ['pool', 90, 170, 190], ['sand', 201, 180, 150], ['brick', 140, 84, 66]]) {
    const was = c.map(lin), now = of(...c); was.forEach((v, i) => assert.ok(Math.abs(now[i] - v) < 0.012, `${name}: ${was.map((q) => q.toFixed(3))} to ${now.map((q) => q.toFixed(3))}`));
  }
});
test('the shader has the same numbers', () => { for (const v of [...DAYLIT.tint, DAYLIT.least, DAYLIT.more, DAYLIT.most, ...RAMPS.flat()]) assert.ok(DAYLIT_GLSL.includes(v.toFixed(4)), `${v}`); });

test('under bare trees in a winter photo: brown ground turns the green of grass, no lighter than a lawn', () => {
  for (const c of [[67, 60, 44], [76, 70, 48], [84, 72, 58], [42, 34, 21]]) {      // (measured in the pictures of Copenhagen and Berlin)
    const was = c.map(lin), now = summery(...was); assert.ok(wintry(...was) > 0.8, `${c}`); assert.ok(now[1] > now[0] * 1.1 && now[0] > now[2] * 1.4, `${c}: ${now.map((v) => v.toFixed(3))}`); assert.ok(light(now) < 0.14 && light(now) > light(was) * 0.9, `${c}: ${light(now)}`);
  }
  for (const [name, ...c] of [['lawn', 104, 122, 66], ['dry lawn', 140, 136, 96], ['asphalt', 96, 98, 101], ['gravel path', 175, 155, 125], ['earth path', 135, 117, 90], ['brick', 150, 85, 65], ['concrete', 178, 178, 174], ['sand', 201, 180, 150], ['red court', 140, 70, 55], ['black', 9, 9, 9]]) {
    const was = c.map(lin), now = summery(...was); was.forEach((v, i) => assert.ok(Math.abs(now[i] - v) < 0.01, `${name}: ${was.map((q) => q.toFixed(3))} to ${now.map((q) => q.toFixed(3))}`));
  }
  for (const v of [...SUMMER.tint, SUMMER.least, SUMMER.more, ...SUMMER_RAMPS.flat()]) assert.ok(SUMMER_GLSL.includes(v.toFixed(4)), `the shader has ${v}`);
});

test('the parks of the map as a mask: right place, right size, holes of a second ring stay, and blades grow there on brown ground only', () => {
  const n = 128, R = 64, park = [{ x: -40, z: -20 }, { x: 10, z: -20 }, { x: 10, z: 30 }, { x: -40, z: 30 }], tri = [{ x: 30, z: -60 }, { x: 60, z: -60 }, { x: 30, z: -30 }], M = greensMask([park, tri], R, n), at = (x, z) => M[Math.floor(z + R) * n + Math.floor(x + R)];
  assert.equal(at(0, 0), 255); assert.equal(at(-39, 29), 255); assert.equal(at(-42, 0), 0); assert.equal(at(12, 0), 0); assert.equal(at(35, -55), 255); assert.equal(at(55, -35), 0); let sum = 0; for (const v of M) sum += v / 255; assert.ok(Math.abs(sum - 50 * 50 - 450) < 60, `${sum} square meters`);
  assert.deepEqual([...greensMask(null, R, 4)], Array(16).fill(0)); assert.doesNotThrow(() => greensMask([[{ x: -500, z: -500 }, { x: 500, z: -500 }, { x: 0, z: 500 }]], R, n));
  const px = new Uint8Array(n * n * 4), keep = new Uint8Array(n * n).fill(1); for (let k = 0; k < n * n; k++) px.set([67, 60, 44, 255], k * 4); const L = lawnMask(px, keep, n, M), none = lawnMask(px, keep, n); assert.ok(none.every((v) => v === 0)); assert.equal(L[64 * n + 64], 255); assert.equal(L[64 * n + 100], 0);
  keep[64 * n + 64] = 0; assert.equal(lawnMask(px, keep, n, M)[64 * n + 64], 0, 'not where something stands');
});

test('a dark lawn of the picture gets light and green; light grass, earth, paving and water stay', async () => {
  const { lush, LUSH } = await import('../src/daylit.js'), L = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b, green = ([r, g, b]) => (g - Math.max(r, b)) / L([r, g, b]);
  for (const c of [[0.078, 0.094, 0.05], [0.05, 0.065, 0.03], [0.03, 0.05, 0.02]]) { const q = lush(...c); assert.ok(L(q) > L(c) * 1.2 && L(q) < L(c) * 1.6, `${c} -> ${q}`); assert.ok(green(c) > 0.3 || green(q) > green(c) + 0.04, `${green(c)} -> ${green(q)}`); }
  for (const c of [[0.25, 0.3, 0.12], [0.1, 0.08, 0.05], [0.09, 0.09, 0.09], [0.05, 0.07, 0.1], [0.4, 0.39, 0.36]]) assert.deepEqual(lush(...c).map((v) => +v.toFixed(6)), c);
  let was = 0; for (let l = 0.02; l < 0.3; l += 0.005) { const v = L(lush(l * 0.85, l * 1.15, l * 0.5)); assert.ok(v > was, 'a lighter lawn stays lighter'); was = v; } assert.ok(LUSH.gain < 2);
});
