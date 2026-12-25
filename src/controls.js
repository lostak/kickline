// What the game tells you to press, said the way your device works: keys on a keyboard, the on-screen
// buttons and stick on a phone. Bradley, Dec 20 2026, on his phone: "There is no keyboard on mobile
// silly" (the edge-of-map hint said "press V"). Every hint, toast and help line that names a control
// comes from here; tests/controls.accuracy.test.js renders all of them in phone mode and fails on
// any keyboard key name, and scans the sources for key hints written anywhere else.

// on-screen name of each key's control on a phone
export const TOUCH_NAME = {
  W: 'stick up', S: 'stick down', A: 'stick left', D: 'stick right',
  Space: 'OLLIE', J: 'FLIP', L: 'SHOVE', I: 'SPECIAL', K: 'GRAB', Shift: 'SLIDE', E: 'WALK',
  V: 'Return', M: 'Menu', R: 'Restart', B: 'Mark', G: 'Locker', T: 'Tricks', C: 'Cam', P: 'Photo', Z: 'Replay', H: 'Help', N: 'Party', Y: 'Top', X: 'Map',
};
const TOKENS = /\b(W\+A|W\+D|S\+A|S\+D|Space|Shift|[WASDJLIKEVMRBGTCPZHNYX])\b/g;
const DIAG = { 'W+A': 'stick up-left', 'W+D': 'stick up-right', 'S+A': 'stick down-left', 'S+D': 'stick down-right' };

// A move-book input ("S + J", "hold K", "W+A + L", "press Shift while rolling") in phone words.
export function touchInput(input) {
  return String(input).replace(TOKENS, (t) => DIAG[t] || TOUCH_NAME[t] || t);
}

// The help dialog's control list on a keyboard...
export const KEY_ROWS = [['W / ↑', 'Push'], ['S / ↓', 'Brake'], ['A D / ← →', 'Steer on the ground, spin in the air, balance on rails'], ['Space', 'Hold to crouch, release to ollie'], ['Space on a rail', 'Hop: you come down back on it. To get off, lean hard to one side (A or D) as you let go'],
    ['J', 'Flip trick (direction picks which)'], ['L', 'Shove-it or Tre flip family (A + L is the Tre Flip)'], ['Two directions + J / L / I', 'Big flips: hold W+A, W+D, S+A or S+D (stick to a corner on a phone)'], ['I', 'Special flip, or a lip trick at the coping'], ['K', 'Hold: grab in the air, manual on the ground. Press it just before you land and keep holding to land straight into a manual'],
    ['Shift', 'Powerslide: one per press, needs speed, once per combo (brake, or save a crooked landing)'], ['K in a powerslide', 'Bertslide: a hand on the ground, and the board swings round it for as long as you hold K'], ['I in a tuck', 'Coffin: hold it to go down a hill flat on your back'], ['W in a bowl', 'Pump: hold W on the way down a wall for speed'], ['I by a curb', 'Slappy: grind any curb without an ollie'], ['Space at a wall', 'Wallplant: ollie straight at it and press Space again as you get there'], ['Ollie onto a hydrant', 'Natas spin, on trash cans too: steer to stay up, Space to pop off the way the arrow points'], ['Space, then K', 'Boneless: while loading the ollie press and hold K to plant your front foot, let go of Space to jump off it (higher, +200). Hold W too for a No Comply, S for a Fastplant'], ['Space, then A or D + K', 'Hippie jump: you go up, the board rolls on under you. Straight at a bar, you go over it and the board under'], ['Two directions + I at the coping', 'Handplants: Invert, Andrecht, Eggplant, Ho-Ho. Hold I to stay up there'], ['S + Space', 'Nollie: hold S as you pop to pop off the nose (+10%; riding fakie it is a Switch trick, +20%)'], ['Ollie into a wall', 'Wallride: hit a wall at a shallow angle with speed; Space again to wallie off it'], ['T', 'Move book: every trick and its input'], ['X', 'Map of the place: click a point to go there'], ['R', 'Restart the run'], ['B / V', 'Mark a checkpoint / return to it'], ['C', 'Change camera'], ['P', 'Photo'], ['Z', 'Instant replay of your last line from a filmer\'s spot, trick airs in slow motion (Z or Esc skips, C changes the shot)'], ['1 – 6', 'React in a session (🔥 🤙 👏 😮 💀 🙌): shows over your head for the others. On a phone: the 😀 button'], ['M', 'Back to the globe'], ['H', 'This help'],
  ['I, L, J in a manual', 'Flatland: I with a direction for a one-foot, a casper, a railstand, a handstand or a space walk, L to pivot, J to swap ends'], ['Space in the air on foot', 'Caveman: jump onto the board'],
  ['E', 'Step off your board and walk (W walk, Shift run, Space hop, climb out of pools); E again to ride'],
];

// ...and on a phone.
export const TOUCH_ROWS = [
  ['Left stick up', 'Push'], ['Left stick down', 'Brake'], ['Left stick left / right', 'Steer on the ground, spin in the air, balance on rails'],
  ['OLLIE', 'Hold to crouch, let go to ollie'], ['OLLIE on a rail', 'Hop: you come down back on it. To get off, lean the stick hard to one side as you let go'], ['FLIP', 'Flip trick (the stick picks which)'], ['SHOVE', 'Shove-it or Tre flip family (stick left + SHOVE is the Tre Flip)'],
  ['Stick to a corner + FLIP / SHOVE / SPECIAL', 'Big flips'], ['SPECIAL', 'Special flip, or a lip trick at the coping (stick to a corner for a handplant)'], ['OLLIE, then GRAB', 'Boneless: jump off your front foot. Stick up for a No Comply, stick down for a Fastplant'], ['Stick to a side, OLLIE, then GRAB', 'Hippie jump: you go up, the board rolls on under you. Straight at a bar, you go over it and the board under'], ['GRAB', 'Hold in the air to grab; hold on the ground for a manual'],
  ['SLIDE', 'Powerslide: one per tap, needs speed, once per combo'], ['Roll your thumb from SLIDE onto HAND', 'Bertslide: a hand on the ground, and the board swings round it for as long as you hold on'], ['DOWN in a tuck (the SPECIAL button)', 'Coffin: hold it to go down a hill flat on your back'], ['Stick up in a bowl', 'Pump: hold it on the way down a wall for speed'],
  ['SPECIAL by a curb', 'Slappy: grind any curb without an ollie'], ['OLLIE at a wall', 'Wallplant: ollie straight at it and tap OLLIE again as you get there'], ['Ollie onto a hydrant', 'Natas spin, on trash cans too: steer to stay up, OLLIE to pop off the way the arrow points'],
  ['In a manual', 'SPECIAL reads POSE: hold it, with the stick any way, for a one-foot, a casper, a railstand, a handstand or a space walk. FLIP swaps ends, SHOVE pivots'],
  ['WALK', 'Step off your board and walk (RUN to run, HOP to hop, climb out of pools); RIDE to get back on. HOP again in the air is a caveman: you land on the board'],
  ['Map', 'See the place from above; tap a point to go there'], ['Return', 'Back to your checkpoint (Mark sets it)'], ['Menu', 'Back to the parks'],
];

// One message, said for the device. ctx: { touch, app }
const M = {
  edge: (c) => c.touch ? 'Edge of the map. Turn back toward the park, or tap Return.' : 'Edge of the map. Turn back toward the park, or press V to return.',
  tutorialDone: (c) => c.app
    ? (c.touch ? 'Tutorial done. Tap Menu for every park and fun map.' : 'Tutorial done. Press M for every park and fun map.')
    : (c.touch ? 'Tutorial done. Tap Globe and skate any park on Earth.' : 'Tutorial done. Press M for the globe and skate any park on Earth.'),
  areaMap: (c) => c.touch ? 'Tap a point to go there. Drag to move, pinch to zoom.' : 'Click a point to go there. Drag to move, scroll to zoom.',
  lineOff: (c) => c.touch ? 'Line off. Restart runs it again' : 'Line off. R runs it again',
  gearEquip: (c, slot) => c.touch ? `New ${slot} · equip it in your Locker` : `New ${slot} · equip it in your Locker (G)`,
  firstRide: (c) => c.touch
    ? 'Left stick steers and pushes. Hold <b>OLLIE</b> and let go to jump, then tap <b>FLIP</b> or hold <b>GRAB</b> in the air.'
    : '<kbd>W</kbd> push, <kbd>A</kbd> <kbd>D</kbd> steer. Hold <kbd>Space</kbd> and let go to jump, then <kbd>J</kbd> to flip or hold <kbd>K</kbd> to grab.',
  walkHint: (c) => c.touch ? 'On foot: stick to walk, RUN to run, HOP to hop, RIDE to get back on' : 'On foot: W to walk, Shift to run, Space to hop, E to ride again',
  buildTip: (c) => c.touch ? 'Stick moves it, or tap the ground. Drag to look round.' : 'W A S D moves it, or click the ground. J L turn, I U another piece, Space puts it down, K picks one up, O copies it, Z undoes, Esc skates.',
  skitch: (c) => c.touch ? 'Hold GRAB behind a car to hang on to the bumper' : 'Hold K behind a car to hang on to the bumper',
  hillTip: (c) => c.touch ? 'Hold the stick forward to tuck, and DOWN to lie on your back. If the board shakes, hold SLIDE' : 'Hold W to tuck, and I to lie down. If the board shakes, hold Shift to slide',
  wobble: (c) => c.touch ? 'Speed wobble! Tuck, or hold SLIDE' : 'Speed wobble! Tuck, or hold Shift',
  flatTip: (c) => c.touch ? 'Hold POSE, with the stick, for a trick. PIVOT and SWAP too' : 'Still holding K: I with a direction for a trick, L pivots, J swaps ends',
  pumpBlurb: (c) => c.touch ? 'push the stick up on the way down' : 'hold W on the way down',
  // story mode (story/chapter*.js)
  storyFlip: (c) => c.touch ? 'Let go of OLLIE, then tap FLIP. Ollie at a ledge to grind it.' : 'Let go of Space, then tap J. Ollie at a ledge to grind it.',
  storyLine: (c) => c.touch ? 'Link tricks before the bar runs out: hold GRAB on landing for a manual, and keep going' : 'Link tricks before the bar runs out: hold K on landing for a manual, and keep going',
  storyPool: (c) => c.touch ? 'Drop in and hold the stick up on the way down each wall for speed' : 'Drop in and hold W on the way down each wall for speed',
  storyCoping: (c) => c.touch ? 'Ride up to the lip and hold SPECIAL as you reach it' : 'Ride up to the lip and hold I as you reach it',
  storyManual: (c) => c.touch ? 'Hold GRAB on flat ground for the manual' : 'Hold K on flat ground for the manual',
  storyStairs: (c) => c.touch ? 'Roll at the top step and let go of OLLIE just before it' : 'Roll at the top step and let go of Space just before it',
  storyTable: (c) => c.touch ? 'Take the little ramp and let go of OLLIE at the top' : 'Take the little ramp and let go of Space at the top',
  storyPlant: (c) => c.touch ? 'Ride up to the lip with the stick in a top corner and hold SPECIAL' : 'Ride up to the lip holding W and A, then hold I',
  storyFoot: (c) => c.touch ? 'Hold OLLIE, hold GRAB, let go of OLLIE. Stick up or down: the other two' : 'Hold Space, hold K, let go of Space. Add W or S for the other two',
  storySlappy: (c) => c.touch ? 'Roll along beside a curb and hold SPECIAL' : 'Roll along beside a curb and hold I',
  storyNatas: (c) => c.touch ? 'Ollie onto a fire hydrant and steer to stay up. OLLIE again to leave the way you face' : 'Ollie onto a fire hydrant and steer to stay up. Space again to leave the way you face',
  storyHippie: (c) => c.touch ? 'Hold OLLIE with the stick to one side, hold GRAB too, then let go of OLLIE' : 'Hold Space and A, hold K too, then let go of Space',
  storyHold: (c) => c.touch ? 'Ride up to the back bumper and hold GRAB' : 'Ride up to the back bumper and hold K',
  storyWall: (c) => c.touch ? 'Ollie straight at the wall, then tap OLLIE again as you get there' : 'Ollie straight at the wall, then tap Space again as you get there',
  storyGreen: (c) => c.touch ? 'SPECIAL by a curb. OLLIE at a wall, and OLLIE again as you reach it' : 'I by a curb. Space at a wall, and Space again as you reach it',
  storyFlat: (c) => c.touch ? 'Hold GRAB for a manual, then hold POSE with the stick any way' : 'Hold K for a manual, then I with a direction',
  storyFlatMore: (c) => c.touch ? 'In a manual: POSE with the stick up, down, left or right, and PIVOT' : 'In a manual: I with W, A, S or D for four different ones, and L to pivot',
  storyCave: (c) => c.touch ? 'Tap WALK, run, then HOP and HOP again in the air' : 'E to step off, run, then Space and Space again in the air',
  storyDrop: (c) => c.touch ? 'Walk up something taller than your waist, HOP off it, and HOP again in the air' : 'Walk up something taller than your waist, hop off it with Space, and Space again in the air',
  storySlide: (c) => c.touch ? 'With some speed, tap SLIDE and steer into it. One a line' : 'With some speed, press Shift and steer into it. One a line',
  storyBert: (c) => c.touch ? 'With some speed, tap SLIDE, then hold HAND. The board comes round it' : 'With some speed, hold Shift to slide, then hold K to put a hand down',
  storyBrow: (c) => c.touch ? 'Hold the stick forward and stay off OLLIE: the hill does it' : 'Hold W and stay off Space: the hill does it',
  storySpin: (c) => c.touch ? 'Ollie, then hold the stick to one side' : 'Ollie, then hold A or D',
};
export function msg(id, ctx = {}, ...a) { return M[id] ? M[id]({ touch: !!ctx.touch, app: !!ctx.app }, ...a) : ''; }
export const MESSAGES = Object.keys(M);

// park blurbs are written for the keyboard; said for a phone where they name a key
export function blurbFor(text, ctx = {}) {
  if (!ctx.touch) return text;
  return String(text).replace(/hold W on the way down/g, msg('pumpBlurb', ctx));
}
