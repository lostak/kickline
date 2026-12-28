// Motor scooters, where people get about on them: Bali, Rio, Rome, Barcelona, Paris, Tokyo. They stand side by side at the curb, nose in
// or tail in, in the room a parked car would take; a row is one solid thing. Planned from the street and the place in it alone, so
// everybody sees the same ones. The ones that are ridden are among the cars of drive.js, in the lanes the cars take (`moped`); who sits on
// one is one of the people (moped.js, peopleview.js). Nothing is imported here: carkinds.js needs it before anything else is there. Pure, no DOM, no three (tests/scooters.accuracy.test.js); scooterview.js draws them.
export const SCOOTER = { len: 1.78, wid: 0.68, h: 1.06, seat: 0.78 };       // m; wid: over the bars, h: to the bars
// of a hundred parking places in use, how many have a row of scooters in them (region.js climates; none anywhere else)
export const ROWS = { isles: 0.55, bali: 0.6, med: 0.3, iberia: 0.3, tropic: 0.22, paris: 0.18, luso: 0.14, asia: 0.14, japan: 0.1, africa: 0.1 };
export const ROW = { len: 5.2, wid: 1.9, h: 0.9, apart: 0.86, least: 3, most: 6, slant: [0.1, 0.34], stand: 0.13 };     // m; slant: how far they stand from square to the curb, rad; stand: how far one leans on its side stand, rad
export const PAINTS = ['#e8e8e4', '#e8e8e4', '#16181b', '#16181b', '#2a2d31', '#8f9499', '#9b1b1f', '#1f3f7a', '#5f8f86', '#c9b98f', '#c2571b', '#24513a'];

// Of the cars that drive there, how many are scooters. Everybody in a session works a moving car's looks out from one shared seed, so the
// seed (carkinds.js) says which of these it is: SHARES[RIDDEN[climate]]
export const SHARES = [0.1, 0.2, 0.32, 0.6], RIDDEN = { isles: 3, bali: 3, med: 2, iberia: 1, tropic: 1, paris: 0, luso: 0, asia: 0, japan: 0, africa: 0 };
// How somebody sits on one: m, on the scooter, z ahead, y up from the street, for somebody 1.75 tall. grip: [z, y, to the side]; foot: where the ankle is, on
// the floor or (down) on the street, `out` to the side; tilt: at most this far over in a bend, rad
export const SEAT = { hip: [-0.2, 0.89], lean: 0.18, grip: [0.275, 1.035, 0.3], foot: [0.13, 0.43], down: { foot: [-0.07, 0.075], out: 0.17 }, tilt: 0.42 };
// And how somebody sits behind them (PAIR: the share of scooters with two on them): hands at the waist in front, knees out to either side of it by `out`, feet on the pegs
export const BEHIND = { hip: [-0.53, 0.925], lean: 0.12, grip: [-0.21, 1.1, 0.155], foot: [-0.25, 0.37], out: 0.15 }, PAIR = 0.22;
export const MOPED = { most: 28, wid: 0.62, h: 1.62 };       // most: as many as there are cars on High; h: with whoever sits on it

export const mix = (a, k) => { let t = Math.imul((a ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0, 0x85ebca6b); t ^= t >>> 15; t = Math.imul(t, 0x2c1b3c6d); t ^= t >>> 13; t = Math.imul(t, 0x297a2d39); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
/** Does a row stand in this parking place? roll: the whole number that says which place it is */
export const rowAt = (climate, roll) => mix(roll, 1) < (ROWS[climate] || 0);
/** Which scooter it is: { colour, box: a case behind the seat } */
export const scooterLook = (roll) => ({ colour: PAINTS[Math.floor(mix(roll, 2) * PAINTS.length)], box: mix(roll, 3) < 0.3 });

/**
 * A row at (x, z), the middle of its place; (dx, dz) along the curb, (nx, nz) to the curb. Takes the place of a car in every list of them:
 * { x, z, dx, dz, len, wid, h, colour, row: [{ x, z, dx, dz: where it looks, lean: to its left, rad, colour, box }] }
 */
export function scooterRow(x, z, dx, dz, nx, nz, roll) {
  const n = ROW.least + Math.floor(mix(roll, 4) * (ROW.most - ROW.least + 1)), nose = mix(roll, 5) < 0.45 ? 1 : -1, slant = (ROW.slant[0] + mix(roll, 6) * (ROW.slant[1] - ROW.slant[0])) * (mix(roll, 7) < 0.5 ? 1 : -1);
  const len = n * ROW.apart, room = ROW.len - len, s0 = (mix(roll, 8) - 0.5) * Math.max(0, room), row = [];
  for (let i = 0; i < n; i++) {
    const me = (Math.imul(roll, 31) + i) >>> 0, s = s0 + (i - (n - 1) / 2) * ROW.apart + (mix(me, 9) - 0.5) * 0.08, a = slant + (mix(me, 10) - 0.5) * 0.12, way = nose * (mix(me, 11) < 0.12 ? -1 : 1), c = Math.cos(a) * way, t = Math.sin(a) * way, k = (mix(me, 12) - 0.5) * 0.1;
    row.push({ x: x + dx * s + nx * k, z: z + dz * s + nz * k, dx: nx * c + dx * t, dz: nz * c + dz * t, lean: mix(me, 13) < 0.45 ? ROW.stand : 0, ...scooterLook(me) });
  }
  return { x: x + dx * s0, z: z + dz * s0, dx, dz, len, wid: ROW.wid, h: ROW.h, kind: 'scooters', suv: false, colour: row[0].colour, row };
}
