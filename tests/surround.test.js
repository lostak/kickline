import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode, rings, ringArea } from '../src/mvt.js';
import { settle, surroundFromTiles, tilesFor, treesFromTiles } from '../src/surround.js';
import { makeFrame, lonToPx, latToPx } from '../src/geo.js';

// ---- a tiny MVT encoder, just for tests ----
const varint = (n) => { const o = []; while (n > 127) { o.push((n & 127) | 128); n = Math.floor(n / 128); } o.push(n); return o; };
const key = (f, w) => varint(f * 8 + w);
const ld = (f, bytes) => [...key(f, 2), ...varint(bytes.length), ...bytes];
const str = (s) => [...new TextEncoder().encode(s)];
const zig = (n) => (n < 0 ? -2 * n - 1 : 2 * n);
function geom(rs) {
  const out = []; let x = 0, y = 0;
  for (const r of rs) {
    out.push(1 | (1 << 3), zig(r[0][0] - x), zig(r[0][1] - y)); x = r[0][0]; y = r[0][1];
    out.push(2 | ((r.length - 1) << 3));
    for (const p of r.slice(1)) { out.push(zig(p[0] - x), zig(p[1] - y)); x = p[0]; y = p[1]; }
    out.push(7 | (1 << 3));
  }
  return out;
}
function tile(feats, name = 'building') {
  const keys = ['render_height', 'render_min_height', 'colour', 'class', 'subclass'];
  const vals = [], tagsOf = [];
  for (const f of feats) {
    const t = [];
    f.props.forEach(([k, v]) => {
      t.push(keys.indexOf(k), vals.length);
      vals.push(typeof v === 'string' ? ld(1, str(v)) : [...key(5, 0), ...varint(v)]);
    });
    tagsOf.push(t);
  }
  let layer = [...ld(1, str(name))];
  feats.forEach((f, i) => {
    const packedTags = tagsOf[i].flatMap(varint), g = geom(f.rings).flatMap(varint);
    layer.push(...ld(2, [...key(3, 0), 3, ...ld(2, packedTags), ...ld(4, g)]));
  });
  for (const k of keys) layer.push(...ld(3, str(k)));
  for (const v of vals) layer.push(...ld(4, v));
  layer.push(...key(5, 0), ...varint(4096), ...key(15, 0), 2);
  return new Uint8Array(ld(3, layer));
}

test('mvt: decodes polygons, rings and properties', () => {
  const sq = [[100, 100], [300, 100], [300, 300], [100, 300], [100, 100]];
  const L = decode(tile([{ props: [['render_height', 24], ['colour', '#aabbcc']], rings: [sq] }]), ['building']);
  const f = L.building.features[0];
  assert.equal(L.building.extent, 4096);
  assert.equal(f.type, 3);
  assert.equal(f.props.render_height, 24);
  assert.equal(f.props.colour, '#aabbcc');
  assert.deepEqual(f.rings[0][2], [300, 300]);
  assert.equal(Math.abs(ringArea(f.rings[0])), 40000);
  assert.deepEqual(decode(tile([]), ['road']), {});
  assert.equal(rings([9, 4, 4, 18, 2, 0, 0, 2, 15]).length, 1);
});

test('surround: buildings land in the local frame, skip the roamable box, nearest first', () => {
  const lat = 39.7593, lon = -105.0028, fr = makeFrame(lat, lon, 0);
  const [k] = tilesFor(fr, 10);
  const E = 4096, fx = (lonToPx(lon, 14) / 256 - k.x) * E, fy = (latToPx(lat, 14) / 256 - k.y) * E;
  const box = (cx, cy, s) => [[cx - s, cy - s], [cx + s, cy - s], [cx + s, cy + s], [cx - s, cy + s], [cx - s, cy - s]].map(([a, b]) => [Math.round(a), Math.round(b)]);
  const near = box(fx, fy, 15), far = box(fx + 600, fy, 15), hole = box(fx + 600, fy, 5).reverse();
  const L = decode(tile([
    { props: [['render_height', 12]], rings: [near] },
    { props: [['render_height', 40], ['render_min_height', 10]], rings: [far, hole] },
    { props: [], rings: [box(fx - 600, fy, 15)] },                       // no height: dropped
  ]), ['building']);
  const out = surroundFromTiles([{ ...k, layers: L }], fr, { R: 2000, skip: (x, z) => Math.abs(x) < 50 && Math.abs(z) < 50 });
  assert.equal(out.length, 1);
  const b = out[0];
  assert.equal(b.h, 40); assert.equal(b.h0, 0, 'nothing carries it: it stands on the ground');
  assert.ok(b.pts.every((p) => p.x > 50), 'east of the park');
  assert.ok(b.d > 100 && b.d < 1000, `distance ${b.d}`);
  assert.match(b.colour, /^#[0-9a-f]{6}$/);
  const all = surroundFromTiles([{ ...k, layers: L }], fr, { R: 2000 });
  assert.equal(all.length, 2); assert.ok(all[0].d < all[1].d);
  assert.equal(surroundFromTiles([{ ...k, layers: L }], fr, { R: 2000, max: 1 }).length, 1);
});

test('no part of a tower hangs in the air: it rests on what is under it, else it goes down to it', () => {
  const sq = (x, z, s, h, h0 = 0) => { const pts = [[-s, -s], [s, -s], [s, s], [-s, s]].map(([a, b]) => ({ x: x + a, z: z + b })); return { pts, h, h0, d: Math.hypot(x, z) }; };
  const run = (...l) => settle(l.sort((a, b) => a.d - b.d)); let top;
  run(top = sq(300, 0, 10, 200, 60)); assert.equal(top.h0, 0, 'nothing at all under it');
  run(top = sq(300, 0, 10, 200, 60), sq(302, 3, 25, 60)); assert.equal(top.h0, 60, 'on its podium');
  run(top = sq(300, 0, 10, 200, 60), sq(302, 3, 25, 58)); assert.equal(top.h0, 60, 'a podium measured a little low still carries it');
  run(top = sq(300, 0, 10, 200, 60), sq(302, 3, 25, 20)); assert.equal(top.h0, 19, 'down to the low house under it');
  run(top = sq(300, 0, 10, 200, 60), sq(360, 0, 25, 60)); assert.equal(top.h0, 0, 'the house beside it carries nothing');
  const three = [sq(300, 0, 20, 40), sq(301, 0, 15, 90, 40), sq(302, 0, 10, 160, 90)]; run(...three); assert.deepEqual(three.map((b) => b.h0), [0, 40, 90], 'a tower in three steps');
  run(top = sq(300, 0, 10, 12, 4)); assert.equal(top.h0, 4, 'a passage under a house is left alone');
  run(top = sq(300, 0, 10, 80), sq(302, 3, 25, 12)); assert.equal(top.h0, 12, 'a tower that was drawn through its base begins on it'); run(top = sq(300, 0, 10, 80), sq(302, 3, 9, 12)); assert.equal(top.h0, 0, 'a small house under a part of it is no base'); run(top = sq(300, 0, 10, 20), sq(302, 3, 25, 12)); assert.equal(top.h0, 0);
  const wide = sq(300, 0, 30, 120, 30); run(wide, sq(285, 0, 25, 30)); assert.equal(wide.h0, 30, 'half of it carried: an overhang');
});

test('trees: scattered inside mapped woods, none in the roamable circle', () => {
  const lat = 39.7593, lon = -105.0028, fr = makeFrame(lat, lon, 0);
  const [k] = tilesFor(fr, 10);
  const E = 4096, fx = (lonToPx(lon, 14) / 256 - k.x) * E, fy = (latToPx(lat, 14) / 256 - k.y) * E;
  const sq = (cx, cy, s) => [[cx - s, cy - s], [cx + s, cy - s], [cx + s, cy + s], [cx - s, cy + s], [cx - s, cy - s]].map(([a, b]) => [Math.round(a), Math.round(b)]);
  const lc = decode(tile([{ props: [['class', 'wood']], rings: [sq(fx + 1200, fy, 150)] }, { props: [['class', 'farmland']], rings: [sq(fx - 1200, fy, 150)] }], 'landcover'));
  const t = treesFromTiles([{ ...k, layers: lc }], fr, { R: 2000, skip: (x, z) => Math.hypot(x, z) < 300 });
  assert.ok(t.length > 20, `got ${t.length}`);
  assert.ok(t.every((p) => p.x > 300), 'only in the wood, east of the park');
  assert.deepEqual(t, treesFromTiles([{ ...k, layers: lc }], fr, { R: 2000, skip: (x, z) => Math.hypot(x, z) < 300 }));
});
