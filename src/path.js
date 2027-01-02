// The way through the trick list: all 83 tricks of the book in six parts, each a little harder than the one before it, and
// which one comes next for you. Nothing is kept but the book itself (progress.js), so what you had already landed counts.
// Pure: tests/path.accuracy.test.js.
export const PARTS = [
  { name: 'First days', of: ['Pop Shove-it', 'Kickflip', 'Manual', '50-50 Grind', 'Boardslide', 'Indy', 'Heelflip', 'Frontside Shove-it', 'Powerslide', 'Revert', 'Nollie', 'Boneless'] },
  { name: 'Street', of: ['5-0 Grind', 'Varial Kickflip', 'Nose Manual', 'Nosegrind', 'Melon', 'Tailslide', 'Noseslide', '360 Shove-it', 'Rock to Fakie', 'No Comply', 'Varial Heelflip', 'Tail Stall', 'Slide Save', 'Hippie Jump', 'Caveman'] },
  { name: 'Park', of: ['Hardflip', 'Crooked Grind', 'Stalefish', 'Smith Grind', 'Tre Flip', 'Lipslide', 'Method', 'Nose Stall', 'One-Foot Manual', 'Pivot', 'Japan', 'Fastplant', 'Bertslide', 'Wallride', 'Slappy', 'Coffin'] },
  { name: 'All round', of: ['Feeble Grind', 'Inward Heelflip', 'Overcrook', 'Impossible', 'Bluntslide', 'Disaster', 'Space Walk', 'Laser Flip', 'Blunt to Fakie', 'Railstand', 'Christ Air', 'Invert', 'Wallplant', 'Acid Drop', 'Natas Spin'] },
  { name: 'Pro', of: ['540 Shove-it', 'Casper', 'Salad Grind', 'Casper Flip', 'Willy Grind', 'Hospital Flip', 'Primo Slide', 'Pressure Flip', 'Handstand', 'Andrecht', 'Dolphin Flip', 'Eggplant'] },
  { name: 'Legend', of: ['Ghetto Bird', 'Hurricane', 'Bigspin Heelflip', 'Nightmare Flip', 'Darkslide', '360 Inward Heelflip', '360 Hardflip', 'Ho-Ho', 'Gazelle Flip', 'Mullet Flip', 'Tre Flip 540', 'Rocket Impossible', 'Double Tre Flip'] },
];
export const PART_XP = 200;                // for a part with every trick landed
/** What a trick is done on, by the stage its lesson is filmed on (lessons.js), in words; '' = anywhere */
export const NEEDS = { rail: 'a rail or a ledge', ramp: 'a ramp with coping', wall: 'a wall to ride along', face: 'a wall to ride at', curb: 'a curb', post: 'a hydrant or a trash can', drop: 'something to drop off', hill: 'a hill' };
const ON = {
  rail: ['50-50 Grind', 'Boardslide', '5-0 Grind', 'Nosegrind', 'Tailslide', 'Noseslide', 'Crooked Grind', 'Smith Grind', 'Lipslide', 'Feeble Grind', 'Overcrook', 'Bluntslide', 'Salad Grind', 'Willy Grind', 'Primo Slide', 'Hurricane', 'Darkslide'],
  ramp: ['Revert', 'Rock to Fakie', 'Tail Stall', 'Nose Stall', 'Disaster', 'Blunt to Fakie', 'Invert', 'Andrecht', 'Eggplant', 'Ho-Ho'],
  wall: ['Wallride'],
  curb: ['Slappy'],
  hill: ['Coffin'],
  face: ['Wallplant'],
  drop: ['Acid Drop'],
  post: ['Natas Spin'],
};
/** The stage a trick is done on */
export const stageFor = (id) => Object.keys(ON).find((k) => ON[k].includes(id)) || 'flat';

/** Is there any of it here? rails: the world's (kind: rail, ledge, coping). Only what can be told for certain says no */
export function isHere(stage, rails) {
  if (!rails || (stage !== 'rail' && stage !== 'ramp')) return true;
  return rails.some((r) => !r.gone && (stage === 'ramp' ? r.kind === 'coping' : r.kind === 'rail' || r.kind === 'ledge'));
}
/** How far you are in each part: [{ name, n, all, left: what is still to land }] */
export const standing = (book) => PARTS.map((p) => { const left = p.of.filter((t) => !book[t]); return { name: p.name, n: p.of.length - left.length, all: p.of.length, left }; });
/** The one to learn next: the first not landed that `can` be done here, after `past` (the one you would rather not); '' when the book is full */
export function nextOf(book, { past = '', can = () => true } = {}) {
  const left = PARTS.flatMap((p) => p.of).filter((t) => !book[t]), all = PARTS.flatMap((p) => p.of), i = all.indexOf(past), from = left.filter((t) => all.indexOf(t) > i), order = [...from, ...left.filter((t) => t !== past && !from.includes(t))];
  return order.find(can) || order[0] || (left.includes(past) ? past : '');
}
/** The parts that just became whole by landing `fresh` (names new in the book) */
export const finished = (book, fresh) => PARTS.filter((p) => p.of.some((t) => fresh.includes(t)) && p.of.every((t) => book[t])).map((p) => p.name);
