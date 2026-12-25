// Flatland: tricks done balancing on flat ground. Any manual opens them up: SPECIAL (I) and a direction strikes
// a pose, FLIP (J) swaps ends, SHOVE (L) pivots you round, GRAB (K) goes back to the plain manual. It is all one
// balance: every change leaves you a little less steady, so a run ends when you stop in time or fall off.
// Pure: physics.js rides it, render.js draws it from the numbers in FLAT_POSE, tests/flatland.accuracy.test.js checks both.
import { MANUALS, FLATS, PIVOT } from './tricks.js';

export const FLAT = {
  gap: 0.35,       // s in one trick before the next one takes (a press that comes earlier waits for it)
  grace: 0.24,     // s you can hold nothing: a thumb has to get from GRAB to another button
  tap: 0.45,       // s more of that after FLIP or SHOVE, which are taps
  tire: 1.3,       // s of balancing that every change is worth in wobble
  slow: 1.6,       // m/s: a pose that drags never drags you below this
};

export const poseNamed = (name) => Object.values(FLATS).find((p) => p.name === name) || null;

// What a button does from the trick you are in: { pivot } or { to } (the next trick), or null for nothing.
export function flatMove(name, press, dir) {
  if (press === 'shove') return { pivot: PIVOT };
  const to = press === 'special' ? FLATS[dir] || FLATS.n
    : press === 'flip' ? (name === MANUALS.u.name ? MANUALS.n : MANUALS.u)
      : press === 'grab' && poseNamed(name) ? MANUALS[dir === 'u' ? 'u' : 'n'] : null;
  return to && to.name !== name ? { to } : null;
}

// How each one sits, board first: pitch (+ nose down), roll and height of the board in m and rad; `body` how far
// the rider comes down and across; `feet` = [tail foot, nose foot], each [x, y, z] on the ground's own frame, or
// null for "on the deck". upside: hands on the deck, feet in the air. swing: the nose sweeps side to side.
export const FLAT_POSE = {
  'Manual': { pitch: -0.25, y: 0.05 },
  'Nose Manual': { pitch: 0.25, y: 0.05 },
  'One-Foot Manual': { pitch: -0.27, y: 0.055, feet: [null, [0.2, 0.42, 0.52]], body: [0, -0.05] },
  'Casper': { pitch: -0.28, roll: Math.PI, y: 0.29, feet: [[0, 0.13, -0.38], [0.01, 0.05, 0.2]], body: [0, -0.1] },
  'Railstand': { roll: Math.PI / 2, y: 0.11, feet: [[-0.07, 0.225, -0.27], [-0.07, 0.225, 0.27]], body: [-0.07, 0.03] },
  'Handstand': { upside: 1 },
  'Space Walk': { pitch: -0.25, y: 0.05, swing: 0.5, body: [0, -0.06] },
};
export const SWING_RATE = 5.2;      // rad/s of the space walk's sweep
