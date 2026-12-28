// Motor scooters in traffic: which of the cars are scooters, and the people on them (as cyclists.js has it for bikes). Pure, no DOM, no
// three (tests/scooters.accuracy.test.js); scooterview.js draws the scooters, peopleview.js who sits on them.
import { personLook } from './people.js';
import { MOPED, PAIR, SCOOTER, SEAT, mix, scooterLook } from './scooters.js';

/** What number i of a seed's cars looks like when it is one of the `share` that are scooters, or null. car: carLook without this */
export function mopedLook(seed, i, share, car) {
  if (!share || mix((seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0, 21) >= share) return null;
  const roll = (seed ^ Math.imul(i + 1, 0x2c1b3c6d)) >>> 0, who = personLook(seed, i);
  // (some take somebody along: nobody rides with a bag on their back between them)
  const pair = mix(roll, 23) < PAIR, two = pair ? { mate: { ...personLook(seed ^ 0x51ed27, i).look, helmet: mix(roll, 24) < 0.8, cap: false } } : null;
  return { ...car, ...two, moped: true, kind: 'scooter', suv: false, len: SCOOTER.len, wid: MOPED.wid, h: MOPED.h, ...scooterLook(roll), scale: 0.96 + (who.scale - 0.9) * 0.6, look: { ...who.look, helmet: mix(roll, 22) < 0.85, cap: false, ...(pair ? { bag: false } : null) } };
}

const state = new WeakMap();
/** The people on the scooters among the cars, as mounted() of cyclists.js has the ones on bikes. The same objects all along: { moped, tilt: the sine of how far over to its left, … } */
export function astride(cars, dt, left = false) {
  const out = [];
  for (const c of cars) {
    if (!c.moped) continue; let m = state.get(c);
    if (!m) state.set(c, (m = { dx: c.dx, dz: c.dz, w: { rides: true, moped: true, look: c.look, scale: c.scale, colour: c.colour, box: c.box, phase: 0, amp: 1, alarm: left ? 1 : 0, tilt: 0 } }));
    // over into the bend, as far as its speed and how fast it turns ask for
    const w = m.w, turn = c.dx * m.dz - c.dz * m.dx, lean = dt > 0 && Math.abs(turn) < 0.5 ? Math.max(-SEAT.tilt, Math.min(SEAT.tilt, Math.atan(turn / dt * c.v / 9.81))) : 0; m.dx = c.dx; m.dz = c.dz;
    if (dt > 0) { w.tilt += (Math.sin(lean) - w.tilt) * Math.min(1, dt * 4); w.amp += ((c.v < 0.35 ? 0 : 1) - w.amp) * Math.min(1, dt * 5); }
    w.x = c.x; w.z = c.z; w.dx = c.dx; w.dz = c.dz; w.v = c.v; w.brake = c.brake; w.grow = Math.max(0.001, c.grow); w.y = c.y; w.rise = c.rise || 0; out.push(w);
    if (c.mate) { const b = m.b || (m.b = { rides: true, moped: true, behind: true, look: c.mate, scale: c.scale, phase: 0, amp: 1, alarm: 0 }); b.x = w.x; b.z = w.z; b.dx = w.dx; b.dz = w.dz; b.v = w.v; b.grow = w.grow; b.y = w.y; b.rise = w.rise; b.tilt = w.tilt; w.mate = b; }
  }
  return out;
}
/** With whoever sits behind them: all the people on them */
export function withMates(on) { const out = []; for (const w of on) { out.push(w); if (w.mate) out.push(w.mate); } return out; }
