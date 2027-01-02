// What the game tells you to press, said the way your device works: keys on a keyboard, the on-screen
// buttons and stick on a phone. Bradley, Dec 20 2026, on his phone: "There is no keyboard on mobile
// silly" (the edge-of-map hint said "press V"). Every hint, toast and help line that names a control
// comes from here; tests/controls.accuracy.test.js renders all of them in phone mode and fails on
// any keyboard key name, and scans the sources for key hints written anywhere else.

import { keyed, keyName, capOf } from './keymap.js';

// on-screen name of each key's control on a phone
export const TOUCH_NAME = {
  W: 'stick up', S: 'stick down', A: 'stick left', D: 'stick right',
  Space: 'OLLIE', J: 'FLIP', L: 'SHOVE', I: 'SPECIAL', K: 'GRAB', F: 'SLIDE', Shift: 'SLIDE', E: 'WALK',
  V: 'Return', M: 'Menu', R: 'Restart', B: 'Mark', G: 'Locker', T: 'Tricks', C: 'Cam', P: 'Photo', Z: 'Replay', H: 'Help', N: 'Party', Y: 'Top', X: 'Map',
};
const TOKENS = /\b(W\+A|W\+D|S\+A|S\+D|Space|Shift|[WASDFJLIKEVMRBGTCPZHNYX])\b/g;
const DIAG = { 'W+A': 'stick up-left', 'W+D': 'stick up-right', 'S+A': 'stick down-left', 'S+D': 'stick down-right' };

// A move-book input ("S + J", "hold K", "W+A + L", "press F while rolling") in phone words.
export function touchInput(input) {
  return String(input).replace(TOKENS, (t) => DIAG[t] || TOUCH_NAME[t] || t);
}

// The same input in pieces, so the controls in it can be drawn as key caps: "S + J" is [S] " + " [J]
export function inputParts(input, touch = false) {
  const out = []; let at = 0; const text = String(input);
  for (const m of text.matchAll(TOKENS)) {
    if (m.index > at) out.push({ cap: false, text: text.slice(at, m.index) });
    out.push({ cap: true, text: touch ? touchInput(m[0]) : capOf(m[0]) }); at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ cap: false, text: text.slice(at) });
  return out;
}

// The help dialog's control list on a keyboard...
export const KEY_ROWS = [['W / ↑', 'Push'], ['S / ↓', 'Brake'], ['A D / ← →', 'Steer on the ground, spin in the air, balance on rails'], ['Space', 'Hold to crouch, release to ollie'], ['Space on a rail', 'Hop: you come down back on it. To get off, lean hard to one side (A or D) as you let go'],
    ['J', 'Flip trick (direction picks which)'], ['L', 'Shove-it or Tre flip family (A + L is the Tre Flip)'], ['Two directions + J / L / I', 'Big flips: hold W+A, W+D, S+A or S+D (stick to a corner on a phone)'], ['I', 'Special flip, or a lip trick at the coping'], ['K', 'Hold: grab in the air, manual on the ground. Press it just before you land and keep holding to land straight into a manual'],
    ['F', 'Powerslide: one per press, needs speed, once per combo (brake, or save a crooked landing)'], ['K in a powerslide', 'Bertslide: a hand on the ground, and the board swings round it for as long as you hold K'], ['I in a tuck', 'Coffin: hold it to go down a hill flat on your back'], ['W in a bowl', 'Pump: hold W on the way down a wall for speed'], ['I by a curb', 'Slappy: grind any curb without an ollie'], ['Space at a wall', 'Wallplant: ollie straight at it and press Space again as you get there'], ['Ollie onto a hydrant', 'Natas spin, on trash cans too: steer to stay up, Space to pop off the way the arrow points'], ['Space, then K', 'Boneless: while loading the ollie press and hold K to plant your front foot, let go of Space to jump off it (higher, +200). Hold W too for a No Comply, S for a Fastplant'], ['Space, then A or D + K', 'Hippie jump: you go up, the board rolls on under you. Straight at a bar, you go over it and the board under'], ['Two directions + I at the coping', 'Handplants: Invert, Andrecht, Eggplant, Ho-Ho. Hold I to stay up there'], ['S + Space', 'Nollie: hold S as you pop to pop off the nose (+10%; riding fakie it is a Switch trick, +20%)'], ['Ollie into a wall', 'Wallride: hit a wall at a shallow angle with speed; Space again to wallie off it'], ['T', 'Move book: every trick and its input'], ['X', 'Map of the place: click a point to go there'], ['R', 'Restart the run'], ['B / V', 'Mark a checkpoint / return to it'], ['C', 'Change camera'], ['P', 'Photo'], ['Z', 'Instant replay of your last line from a filmer\'s spot, trick airs in slow motion (Z or Esc skips, C changes the shot)'], ['1 – 6', 'React in a session (🔥 🤙 👏 😮 💀 🙌): shows over your head for the others. On a phone: the 😀 button'], ['M', 'Back to the globe'], ['H', 'This help'],
  ['I, L, J in a manual', 'Flatland: I with a direction for a one-foot, a casper, a railstand, a handstand or a space walk, L to pivot, J to swap ends'], ['Space in the air on foot', 'Caveman: jump onto the board'],
  ['E', 'Step off your board and walk (W walk, F run, Space hop, climb out of pools); E again to ride'],
];

// (without what only a keyboard has, for a gamepad: the arrows)
export const padRow = (t) => t.replace(/ \/ [↑↓←→ ]+/, '').replace(/^A D/, 'A or D').replace(' (stick to a corner on a phone)', '');

// ...and on a phone.
export const TOUCH_ROWS = [
  ['Left stick up', 'Push'], ['Left stick down', 'Brake'], ['Left stick left / right', 'Steer on the ground, spin in the air, balance on rails'],
  ['OLLIE', 'Hold to crouch, let go to ollie'], ['Flick off OLLIE', 'Each way is a trick: up and left a kickflip, up and right a heelflip, sideways a shove-it. Hold still and they show. Pull your thumb back to one side first for the big ones, or push it up first for a nollie'], ['OLLIE on a rail', 'Hop: you come down back on it. To get off, lean the stick hard to one side as you let go'], ['FLIP', 'Flip trick (the stick picks which)'], ['SHOVE', 'Shove-it or Tre flip family (stick left + SHOVE is the Tre Flip)'],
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
  // written into the page (data-say, dress() below)
  globe: (c) => c.touch ? '<b>Tap a pin</b> to skate a park · zoom right in and <b>tap a street</b> to skate anywhere · <b>drag</b> to spin · <b>two fingers</b> to tilt'
    : '<b>Click a pin</b> to skate a park · zoom right in and <b>click a street</b> to skate anywhere · <b>drag</b> to spin · <b>right-drag</b> to tilt',
  replay: (c) => c.touch ? 'More, then Replay to skip or Cam to change the shot' : 'Z or Esc to skip · C to change the shot · E to edit',
  help: (c) => c.touch ? 'Every trick is a trick button plus the way you hold the stick as you tap it: FLIP alone is a kickflip, stick down + FLIP a hardflip, stick left + SHOVE a 360 flip. Tap the same trick again mid-air for a double. Hold the stick a way as you land on a rail to pick the grind, and tap GRAB or SPECIAL with the stick any way while grinding to switch. Land roughly lined up with your roll, forwards or fakie; a crooked landing skids into a slide save, and only a fully sideways one bails. Tap SLIDE to powerslide. Tap WALK to step off your board and walk (RUN to run, HOP to hop; you can climb out of pools and up ledges), RIDE to ride from there. Keep tricking within 1.6 s of landing (manuals pause the clock) to grow the multiplier.'
    : 'Every trick is a trick key plus the direction you hold as you press it: J alone is a kickflip, S + J a hardflip, A + L a 360 flip. Press the same input again mid-air for a double. Hold a direction as you land on a rail to pick the grind, and press K or I with a direction while grinding to switch. Land roughly lined up with your roll, forwards or fakie; a crooked landing skids into a slide save, and only a fully sideways one bails. Press F to powerslide. Press E to step off your board and walk (W walk, F run, Space hop; you can climb out of pools and up ledges), E again to ride from there. Keep tricking within 1.6 s of landing (manuals pause the clock) to grow the multiplier.',
  moves: (c) => `Hold the ${c.touch ? 'stick that way, then tap the button' : 'direction, then press the key'}. Points are the base value before spins, height, hold time and the combo multiplier. ${c.touch ? 'Tap' : 'Click'} the arrow beside a trick to see it done.`,
  locker: (c) => c.touch ? 'Flick for the next wall · drag to spin your skater · tap gear to try it on' : 'WASD walk · drag to look · click gear to wear it · PgUp/PgDn next wall',
  photo: (c) => c.touch ? 'Drag to orbit · pinch to zoom' : 'Drag to orbit · scroll to zoom',
  parksHere: (c, n) => `${n} skatepark${n > 1 ? 's' : ''} in view. ${c.touch ? 'Tap' : 'Click'} one to skate it.`,
  mapNorth: (c) => `Drag to turn the map, ${c.touch ? 'tap' : 'click'} to face north`,
  mapTilt: (c) => `Drag to turn the map, ${c.touch ? 'tap' : 'click'} to look across it`,      // (it does face north already)
  areaMap: (c) => c.touch ? 'Tap a point to go there. Drag to move, pinch to zoom.' : 'Click a point to go there. Drag to move, scroll to zoom.',
  lineOff: (c) => c.touch ? 'Line off. Restart runs it again' : 'Line off. R runs it again',
  gearEquip: (c, slot) => c.touch ? `New ${slot} · equip it in your Locker` : `New ${slot} · equip it in your Locker (G)`,
  firstRide: (c) => c.touch
    ? 'Left stick steers and pushes. Hold <b>OLLIE</b> and let go to jump, then tap <b>FLIP</b> or hold <b>GRAB</b> in the air.'
    : '<kbd>W</kbd> push, <kbd>A</kbd> <kbd>D</kbd> steer. Hold <kbd>Space</kbd> and let go to jump, then <kbd>J</kbd> to flip or hold <kbd>K</kbd> to grab.',
  flickTip: () => 'Hold OLLIE still a moment: each way you flick your thumb off it is a trick',
  walkHint: (c) => c.touch ? 'On foot: stick to walk, RUN to run, HOP to hop, RIDE to get back on' : 'On foot: W to walk, F to run, Space to hop, E to ride again',
  buildTip: (c) => c.touch ? 'Stick moves it, or tap the ground. Drag to look round.' : 'W A S D moves it, or click the ground. J L turn, I U another piece, Space puts it down, K picks one up, O copies it, Z undoes, Esc skates.',
  skitch: (c) => c.touch ? 'Hold GRAB behind a car to hang on to the bumper' : 'Hold K behind a car to hang on to the bumper',
  hillTip: (c) => c.touch ? 'Hold the stick forward to tuck, and DOWN to lie on your back. If the board shakes, hold SLIDE' : 'Hold W to tuck, and I to lie down. If the board shakes, hold F to slide',
  wobble: (c) => c.touch ? 'Speed wobble! Tuck, or hold SLIDE' : 'Speed wobble! Tuck, or hold F',
  // after a fall: what to do about it (fall.js says which). s: seconds; side: 1 right or back, -1 left or forward
  fallTurn: (c, s) => `Start the turn ${tenths(s)} s sooner, or pop higher`, fallStop: (c, s) => `Let go of the turn ${tenths(s)} s sooner`, fallStraight: () => 'Point the board where you roll before you land',
  fallHigh: (c, s) => `Hold ${c.touch ? 'OLLIE' : 'Space'} longer: it takes ${tenths(s)} s more air`, fallFlip: (c, s) => `${c.touch ? 'Tap FLIP' : 'Flip'} ${tenths(s)} s sooner, right after the pop`,
  fallGrind: (c, side) => `The needle went ${side > 0 ? 'right: steer left' : 'left: steer right'}`, fallManual: (c, side) => (side > 0 ? `You tipped back: ${c.touch ? 'push the stick up' : 'tap W'}` : `You tipped forward: ${c.touch ? 'pull the stick down' : 'tap S'}`), fallWobble: (c) => `Tuck, or hold ${c.touch ? 'SLIDE' : 'F'} as soon as it shakes`,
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
  storySlide: (c) => c.touch ? 'With some speed, tap SLIDE and steer into it. One a line' : 'With some speed, press F and steer into it. One a line',
  storyBert: (c) => c.touch ? 'With some speed, tap SLIDE, then hold HAND. The board comes round it' : 'With some speed, hold F to slide, then hold K to put a hand down',
  storyBrow: (c) => c.touch ? 'Hold the stick forward and stay off OLLIE: the hill does it' : 'Hold W and stay off Space: the hill does it',
  storySpin: (c) => c.touch ? 'Ollie, then hold the stick to one side' : 'Ollie, then hold A or D',
};
const tenths = (s) => Math.max(0.1, Math.ceil(s * 10 - 1e-6) / 10).toFixed(1);
export function msg(id, ctx = {}, ...a) { const t = M[id] ? M[id]({ touch: !!ctx.touch, app: !!ctx.app }, ...a) : ''; return ctx.touch ? t : keyed(t); }
export const MESSAGES = Object.keys(M);

// The page's own lines and titles, said for the device: data-say="id" gets that message, and on a phone a title loses
// the key it names ("Get off your board and walk (E)").
export const titled = (title, ctx = {}) => ctx.touch ? String(title).replace(/ \((?:[A-Z]|Space|Shift|Esc)\)$/, '') : String(title).replace(/\(([A-Z]|Space)\)$/, (_, k) => `(${keyName(k)})`);
export function dress(doc, ctx = {}) {
  for (const e of doc.querySelectorAll('[data-say]')) e.innerHTML = msg(e.dataset.say, ctx);   // (our own constant words)
  // (the page's own words are kept: the keys in them can change)
  for (const e of doc.querySelectorAll('[title]')) { const t = e.dataset.title || e.title, n = titled(t, ctx); if (n !== e.title) { e.dataset.title = t; e.title = n; } }
  for (const e of doc.querySelectorAll('#tools kbd')) { e.dataset.key ||= e.textContent; e.textContent = keyName(e.dataset.key); }
}

/** Meters in a text of ours as feet, for somebody who rides in miles per hour: "An 80 m channel" -> "A 260 ft channel" */
export function inFeet(text) {
  return String(text).replace(/(?:\b(an?) )?(\d+(?:\.\d+)?) ?(?:m|meters?)\b/gi, (_, a, n) => { const f = n * 3.281, r = f >= 100 ? Math.round(f / 10) * 10 : Math.round(f); return `${a ? a[0] + (/^(8|11$|18$)/.test(String(r)) ? 'n ' : ' ') : ''}${r} ft`; });
}

/** feet: the rider has the speed in miles per hour (main.js sets it). said(): a text of ours with its lengths their way */
export const unitsOf = (language) => (/^en-(US|GB|LR)\b/i.test(language || '') ? 'mph' : 'kmh');      // what a new player starts with
export const UNITS = { feet: false };
export const said = (text) => (UNITS.feet ? inFeet(text) : text);

// park blurbs are written for the keyboard; said for a phone where they name a key, and in feet where you ride in miles
export function blurbFor(text, ctx = {}) {
  text = said(text);
  if (!ctx.touch) return keyed(text);
  return String(text).replace(/hold W on the way down/g, msg('pumpBlurb', ctx));
}
