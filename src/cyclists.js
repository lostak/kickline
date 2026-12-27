// People riding bikes: in the lanes the map has for them (bikelanes.js), and along the edge of the street where a lane ends. They are
// among the cars of drive.js, with ways of their own through the same junctions, so they stop for the same lights and everybody gives
// way to everybody. What each looks like comes from its number, as with cars. The rider is one of the people (peopleview.js), sitting
// on a bike (bikeview.js) and pedaling as far as it rolls. Pure, no DOM, no three (tests/cyclists.accuracy.test.js).
import { personLook } from './people.js';
import { HIP, SHOULDER } from './body.js';

export const RIDES = { len: 1.75, wid: 0.5, h: 1.72, v: 5, acc: 1.1, edge: 0.55, apart: 70, most: 8 };   // m, m/s; edge: how far from the parked cars or the curb where there is no lane; apart: m of lane for each of them
const FIRST = 100000;                              // the cars have the numbers below
export const numberOf = (k) => FIRST + k, isBike = (i) => i >= FIRST;
export const PAINTS = ['#1c1f24', '#1c1f24', '#7d8288', '#b9bcc0', '#8f1d1d', '#1d3f6e', '#2f5d46', '#c26a1c', '#4a90a4', '#d8d2c0'];
export function bikeLook(seed, i) {
  const h = (k) => { let t = Math.imul(seed ^ Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k, 0x85ebca6b), 0x2c1b3c6d); t ^= t >>> 15; t = Math.imul(t, 0x297a2d39); return ((t ^ (t >>> 13)) >>> 0) / 4294967296; };
  const who = personLook(seed, i), helmet = h(1) < 0.62;
  return { id: i, bike: true, kind: 'bike', len: RIDES.len, wid: RIDES.wid, h: RIDES.h, suv: false, colour: PAINTS[Math.floor(h(2) * PAINTS.length)], temper: 0.82 + h(3) * 0.42, scale: 0.96 + (who.scale - 0.9) * 0.6, look: { ...who.look, helmet, cap: who.look.cap && !helmet } };
}

/**
 * Where bikes ride on a street, looked at along the way it was drawn: [{ way: 1 along it, -1 against it, off: m to the right of its middle, strip }].
 * side: kerbs() of bikelanes.js; oneway: 1, -1 or 0; left: they drive on the left there
 */
export function bikeWays(side, hw, oneway, left = false) {
  const L = side.lanes, own = [L.left && { s: -1, ...L.left }, L.right && { s: 1, ...L.right }].filter(Boolean), out = [];
  for (const way of [1, -1]) {
    const s = way * (left ? -1 : 1), lane = own.filter((o) => o.dir === way).sort((a, b) => (b.s === s) - (a.s === s))[0];
    if (lane) out.push({ way, off: lane.s * (lane.a + lane.b) / 2, strip: true });
    else if (!oneway || oneway === way) out.push({ way, off: s * Math.max(0, hw - (s > 0 ? side.right : side.left) - RIDES.edge), strip: false });
  }
  return out;
}

// ---- how somebody sits on one ---- all in m, on the bike: z ahead, y up from the street, its middle at 0; for somebody 1.75 tall (the bike grows with them)
export const FIT = {
  wheel: 0.34, rear: -0.52, front: 0.55, crank: 0.17, bottom: [-0.04, 0.29], saddle: [-0.25, 0.9], grip: [0.35, 1.06, 0.25],      // [z, y]; the grip's third: to the side
  hip: [-0.24, 0.985], lean: 0.44, roll: 5.2,                                                                                       // roll: m for once round with the pedals
  foot: [-0.095, 0.095], down: { hip: [-0.1, 0.88], lean: 0.2, foot: [0.06, 0.07], out: 0.13 }                                       // foot: the ankle from the pedal; down: waiting, off the saddle, the curb side's foot on the street
};
/** The two joints of a limb (a: its upper part, b: its lower, m) that puts its end at [z ahead, y up] of where it hangs: how far each swings forward; knee: 1 bends back, -1 forward */
export function reach(z, y, a, b, knee) {
  const d = Math.min(a + b - 0.002, Math.max(Math.abs(a - b) + 0.002, Math.hypot(z, y))), at = Math.atan2(z, -y);
  const up = Math.acos((a * a + d * d - b * b) / (2 * a * d)), mid = Math.PI - Math.acos((a * a + b * b - d * d) / (2 * a * b));
  return [at + knee * up, mid];
}
/** Where a pedal is, [z, y]: turned `ph` round, forward over the top; s: 0 the left one, 1 the right */
export const pedalAt = (ph, s) => { const a = ph + s * Math.PI; return [FIT.bottom[0] + Math.sin(a) * FIT.crank, FIT.bottom[1] + Math.cos(a) * FIT.crank]; };
/** Where hip, foot and shoulder are, [z, y]: riding (ride 1) or waiting (0); s: the leg; foot: 1 if it is the one that goes down */
export function seat(ph, ride, s, foot) {
  const D = FIT.down, mix = (a, b) => b + (a - b) * ride, hip = [mix(FIT.hip[0], D.hip[0]), mix(FIT.hip[1], D.hip[1])], lean = mix(FIT.lean, D.lean), P = pedalAt(ph, s), up = [P[0] + FIT.foot[0], P[1] + FIT.foot[1]];
  return { hip, lean, ankle: foot ? [mix(up[0], D.foot[0]), mix(up[1], D.foot[1])] : up, shoulder: [hip[0] + (SHOULDER - HIP) * Math.sin(lean), hip[1] + (SHOULDER - HIP) * Math.cos(lean)] };
}

const TURN = Math.PI * 2, state = new WeakMap();
/**
 * The people on the bikes among the cars, for the crowd's picture: each one's pedals go round as far as it has rolled since the last time.
 * The same objects all along. After the cars have their heights (trafficview.js: y, and rise, how steep it is there). left: they drive on the left
 */
export function mounted(cars, dt, left = false) {
  const out = [];
  for (const c of cars) {
    if (!c.bike) continue; let m = state.get(c);
    if (!m) { state.set(c, (m = { x: c.x, z: c.z, w: { rides: true, look: c.look, scale: c.scale, colour: c.colour, phase: (c.id * 2.4) % TURN, amp: 1, alarm: left ? 1 : 0, wheel: 0 } })); }
    const w = m.w, d = Math.hypot(c.x - m.x, c.z - m.z), far = d < 3 ? d / c.scale : 0; m.x = c.x; m.z = c.z;
    // (they stop pedaling to brake, and come to rest with the outer foot down)
    if (!c.brake) w.phase = (w.phase + far / FIT.roll * TURN) % TURN; w.wheel = (w.wheel + far / FIT.wheel) % TURN;
    w.amp += ((c.v < 0.35 ? 0 : 1) - w.amp) * Math.min(1, dt * 5);
    w.x = c.x; w.z = c.z; w.dx = c.dx; w.dz = c.dz; w.v = c.v; w.grow = Math.max(0.001, c.grow); w.y = c.y; w.rise = c.rise || 0; out.push(w);
  }
  return out;
}
