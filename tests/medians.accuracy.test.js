// The green strip between the two halves of a wide street ends in a round nose, and past it lies asphalt (src/medians.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStreets, CURB_H } from '../src/streets.js';
import { medianNoses, noseQuads, goreQuads, NOSE } from '../src/medians.js';
import { featureHeight } from '../src/world.js';
import { makeFrame } from '../src/geo.js';
import { pointInPoly } from '../src/geo.js';

const frame = makeFrame(40, -105, 0);
const way = (id, tags, pts) => ({ type: 'way', id, tags, geometry: pts.map(([x, z]) => frame.toGeo(x, z)) });
const half = { highway: 'secondary', oneway: 'yes', sidewalk: 'no', width: '8' };
const heightAt = (st, x, z) => { for (const f of st.features) { const h = featureHeight(f, x, z); if (h !== null) return h; } return 0; };
// two halves 8 m wide with a strip of 4 m between them (z -2 to 2), and a side street 8 m wide through both at x = 0
const wide = (gap = 4) => buildStreets({ frame, radius: 200, around: [way(1, half, [[-150, -4 - gap / 2], [150, -4 - gap / 2]]), way(2, half, [[150, 4 + gap / 2], [-150, 4 + gap / 2]]), way(3, { highway: 'residential', sidewalk: 'no', width: '8' }, [[0, -120], [0, 120]])] });

test('both ends at a side street get a nose: a curb all the way across the strip, sticking out toward the street and not into it', () => {
  const st = wide(); assert.ok(st.count.nose >= 2, `${st.count.nose} noses`);
  for (const s of [-1, 1]) {
    // walking along the middle of the strip toward the side street you meet the curb once, and it is as high as every curb
    const met = []; for (let x = 40; x > 4; x -= 0.05) { const h = heightAt(st, s * x, 0); if (h > 0) met.push([x, h]); }
    assert.ok(met.length >= 5 && met.length <= 9, `a curb ${(met.length * 0.05).toFixed(2)} m thick`);
    assert.ok(met.every(([, h]) => h === CURB_H)); assert.ok(met.at(-1)[0] > 4.05, `clear of the side street: ${met.at(-1)[0]}`);
    // closed: every way out of the strip crosses it
    for (let z = -1.7; z <= 1.7; z += 0.1) { let hit = false; for (let x = 25; x > 4; x -= 0.05) if (heightAt(st, s * x, z) > 0) hit = true; assert.ok(hit, `open at z ${z.toFixed(1)}`); }
  }
  for (let x = -100; x <= 100; x += 0.5) for (const z of [-9, -6, -3, 3, 6, 9]) assert.equal(heightAt(st, x, z), 0, `the street is clear at ${x}, ${z}`);
});

test('between the nose and the side street lies asphalt without a gap, and none on the green', () => {
  const st = wide(), paved = (x, z) => st.gores.some((q) => pointInPoly(x, z, q)); let tip = 0;
  for (const s of [-1, 1]) for (let z = -1.85; z <= 1.86; z += 0.1) {
    let past = false;      // from the green toward the street: past the curb all of it is paved
    for (let x = 25; x > 4; x -= 0.05) { const h = heightAt(st, s * x, z); if (h > 0) { past = true; continue; } if (past) { tip++; assert.ok(paved(s * x, z), `bare ground at ${(s * x).toFixed(2)}, ${z.toFixed(2)}`); } else if (Math.abs(z) < 1.6 && x > 14) assert.ok(!paved(s * x, z), `asphalt on the green at ${(s * x).toFixed(2)}, ${z.toFixed(2)}`); }
  }
  assert.ok(tip > 100);
});

test('no nose where the halves lie too far apart, and none on a street alone', () => {
  assert.equal(wide(NOSE.WIDE[1] + 2).count.nose, 0);
  const one = buildStreets({ frame, radius: 200, around: [way(1, half, [[-150, 0], [150, 0]]), way(3, half, [[0, -120], [0, 120]])] });
  assert.equal(one.count.nose, 0); assert.equal(one.gores.length, 0);
});

test('a nose is as round as there is room for, and its pieces share their ends', () => {
  const ends = [{ x: 0, z: -2, dx: 1, dz: 0, nx: 0, nz: 1, road: 0 }, { x: 0, z: 2, dx: 1, dz: 0, nx: 0, nz: -1, road: 1 }], out = (room) => medianNoses(ends, (p) => p.x < room)[0].line.reduce((m, p) => Math.max(m, p.x), 0);
  assert.ok(Math.abs(out(9) - 2) < 1e-9); assert.ok(out(1.5) > 1 && out(1.5) < 1.5); assert.ok(out(0.2) < 1e-9);
  assert.equal(medianNoses([ends[0], { ...ends[1], nz: 1 }], () => true).length, 0, 'the curb of the far side of a street is not a partner');
  assert.equal(medianNoses([ends[0], { ...ends[1], dx: -1 }], () => true).length, 0, 'nor one that ends the other way');
  const q = noseQuads(medianNoses(ends, () => true)[0].line); for (let i = 1; i < q.length; i++) { assert.deepEqual(q[i][0], q[i - 1][1]); assert.deepEqual(q[i][3], q[i - 1][2]); }
});

test('a green that runs on into the open is left green', () => {
  const [n] = medianNoses([{ x: 0, z: -2, dx: 1, dz: 0, nx: 0, nz: 1, road: 0 }, { x: 0, z: 2, dx: 1, dz: 0, nx: 0, nz: -1, road: 1 }], () => true), sides = (p) => Math.abs(p.z) > 2.15;
  assert.equal(goreQuads(n, sides).length, 0); assert.ok(goreQuads(n, (p) => sides(p) || p.x > 6).length > 5);
});

test('halves with no room for a curb between them: the slit is asphalt, and nothing else is', () => {
  const st = wide(0.8), paved = (x, z) => st.gores.some((q) => pointInPoly(x, z, q));
  for (let x = -140; x <= 140; x += 0.7) if (Math.abs(x) > 4.2) for (const z of [-0.35, 0, 0.35]) assert.ok(paved(x, z), `bare ground at ${x.toFixed(1)}, ${z}`);
  for (let x = -140; x <= 140; x += 7) for (const z of [-8.8, 8.8]) assert.ok(!paved(x, z), 'behind the curbs');
  assert.ok(st.count.curb > 0);
  // and the line between the halves runs down its middle, all the way but for the side street
  assert.ok(st.middles.every(([a, b]) => Math.abs(a.z) < 0.06 && Math.abs(b.z) < 0.06)); const drawn = st.middles.reduce((m, [a, b]) => m + Math.abs(b.x - a.x), 0); assert.ok(drawn > 270 && drawn < 293, `${drawn} m`);
  assert.equal(wide(4).middles.length, 0, 'a real strip has none');
});
