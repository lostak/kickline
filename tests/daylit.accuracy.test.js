// Lawns that lay in the shade when the picture was taken get the color grass has in the sun (daylit.js); everything else stays
import test from 'node:test';
import assert from 'node:assert/strict';
import { DAYLIT, DAYLIT_GLSL, RAMPS, daylit } from '../src/daylit.js';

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
