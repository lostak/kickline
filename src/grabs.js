// What a grab looks like when the hand really has the board: which hand, which edge, and what the body does to get there. In a grab the board comes up
// to you and you fold down to it; between the feet with the back hand on the toe edge is an Indy, the same edge with the other hand is no Indy.
// Pure numbers (render.js poses the rider by them, tests/grabs.accuracy.test.js measures the hand against the board).
// The rider faces +x, the nose is +z; in meters and radians, in the board's upright space:
//   hand   0 the back one (tail side), 1 the front one
//   at     what it holds, in the board's own space: toe edge +x, heel edge -x
//   board  where the board is pulled to, [x, y, z], and its turns [about its width, its height, its length]
//   hip    where the hips are; torso: [side, turn, bend]; free: the other arm (as in render.js: out, twist, forward, elbow)
//   knees  which way they point, and how far apart they open; off: the feet leave the board (to where, in the body's space)
const E = 0.112, Y = 0.098;
export const GRAB_POSE = {
  Indy: { hand: 0, at: [E, Y, -0.07], board: [0, 0.2, 0], turn: [0.06, 0, -0.06], hip: [-0.13, 0.6, 0.02], torso: [-0.26, -0.35, -1.02], free: [-1.15, 0, -0.35, 0.3], knees: [1, 0.15, 0.55] },
  Melon: { hand: 1, at: [-E, Y, 0.08], board: [0.02, 0.22, 0], turn: [-0.1, 0, -0.16], hip: [-0.04, 0.58, -0.04], torso: [0.24, -0.95, -1.0], free: [1.25, 0, -0.3, 0.3], knees: [1, 0.15, -0.1] },
  Stalefish: { hand: 0, at: [-E, Y, -0.05], board: [0.02, 0.26, 0], turn: [0.1, 0, -0.2], hip: [0.02, 0.56, 0.06], torso: [-0.28, 0.55, -1.0], free: [-1.2, 0, 0.5, 0.3], knees: [1, 0.15, -0.05] },
  Method: { hand: 1, at: [-E, Y, 0.1], board: [-0.2, 0.46, 0], turn: [-0.08, 0.1, -1.0], hip: [0.08, 0.78, 0], torso: [0.26, -0.45, 0.22], free: [1.5, 0, 0.5, 0.25], knees: [1, -0.7, 0.12] },
  Japan: { hand: 1, at: [E, Y, 0.1], board: [-0.1, 0.34, 0], turn: [-0.1, 0, -0.5], hip: [0.02, 0.64, -0.02], torso: [0.2, -0.35, -1.1], free: [1.35, 0, -0.5, 0.35], knees: [1, -0.5, -0.1] },
  'Christ Air': { hand: 0, at: [-E, Y, 0], hold: [0.0, 1.36, -0.94], turn: [Math.PI / 2 - 0.15, 0, 0], hip: [0, 0.98, 0], torso: [0, 0, 0.08], free: [-1.5, 0, 0.05, 0.03], knees: [1, 0.15, 0], off: [0.02, 0.1, 0.055] },
};
export const GRAB = { IN: 5.5, OUT: 8 };            // a second: how fast you get there, and how fast the board is under your feet again
/** The pose of a grab by its name ("Indy", "Indy Grab"); one the list does not know is held like an Indy */
export const grabPose = (name = '') => GRAB_POSE[name] || GRAB_POSE[Object.keys(GRAB_POSE).find((k) => name.includes(k.split(' ')[0]))] || GRAB_POSE.Indy;
