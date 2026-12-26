// Where a spot on the ground lies in the photo of it (geodata.js imageryUV), against the map's own formula, from the equator to
// the north of Norway and out to the edge of the largest photo; and what a building looks like (facade.js), worked out once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFrame, lonToPx, latToPx, metersPerPx } from '../src/geo.js';
import { imageryUV } from '../src/geodata.js';
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => null }) };
const { buildingLook } = await import('../src/facade.js');

test('a spot is found in the photo to within a millimeter', () => {
  for (const lat of [0, 45, -33, 69.6]) {
    const z = 18, f = makeFrame(lat, 10, 0.4), tx0 = Math.floor(lonToPx(10, z) / 256) - 6, ty0 = Math.floor(latToPx(lat, z) / 256) - 6, W = 3328, H = 3072, uv = imageryUV(f, z, tx0, ty0, W, H), mpp = metersPerPx(lat, z); let worst = 0;
    for (let x = -1500; x <= 1500; x += 100) for (let y = -1500; y <= 1500; y += 100) {
      const p = f.toGeo(x, y), [u, v] = uv(x, y); worst = Math.max(worst, Math.abs(u * W + tx0 * 256 - lonToPx(p.lon, z)) * mpp, Math.abs((1 - v) * H + ty0 * 256 - latToPx(p.lat, z)) * mpp);
    }
    assert.ok(worst < 0.001, `${lat}: ${worst} m off`);
  }
});

test('the looks of a building are kept until something they go by changes', () => {
  const b = { id: 41, h: 12, kind: 'apartments', pts: [] }, a = buildingLook(b, 'brick'); assert.equal(buildingLook(b, 'brick'), a);
  const same = (climate) => { const { col, ...l } = buildingLook(b, climate), { col: c, ...m } = buildingLook({ ...b }, climate); assert.deepEqual(l, m); assert.equal(col.getHex(), c.getHex()); };
  same('euro'); same('brick'); b.shops = [{ name: 'BAKERY' }]; assert.equal(buildingLook(b, 'brick').shopfront, true); same('brick');
  b.h = 60; assert.equal(buildingLook(b, 'brick').style, 'tower'); b.colour = '#336699'; same('brick'); b.kind = 'house'; b.h = 8; b.roof = 'flat'; assert.equal(buildingLook(b, 'brick').pitched, false); same('brick');
});
