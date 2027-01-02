// Progress: lifetime stats, XP and levels, achievements, and gear you unlock over time.
// Pure (no DOM, no storage) so it can be tested; main.js feeds it game events and saves it.
import { spinDegrees, inBook } from './tricks.js';
import { standing, stopAt } from './circuit.js';
import { TOTAL as STAMPS, joined as joinedStamps, standing as tourStanding, stopOf } from './tour.js';
import { joined as joinedRuns, standing as overStanding, starsFor, secsOf } from './overtime.js';
import { CITY, isCity, joined as joinedOpens, standing as openStanding } from './contest.js';
import { joinedFinals, rankOf, titlesOf } from './ranking.js';
import { RIVALS, standing as rivalStanding } from './rivals.js';
import { dayMark, dayNumber, joinedDays, longestRun } from './daily.js';
import { GAPS, gapAt, gapTotal, joined as joinedGaps, standing as gapStanding } from './gaps.js';

// ---------- levels ----------
export const MAX_LEVEL = 40;
// XP needed to go from level n to n+1: grows gently so early levels come quickly
export const xpToNext = (n) => 150 + 90 * (n - 1);
export function levelFor(xp) {
  let n = 1, left = xp;
  while (n < MAX_LEVEL && left >= xpToNext(n)) { left -= xpToNext(n); n++; }
  return { level: n, into: left, need: n < MAX_LEVEL ? xpToNext(n) : 0 };
}

// ---------- achievements ----------
// each: id, name, desc, stat it tracks, goal, xp reward, optional gear reward
const A = (id, name, desc, stat, goal, xp, gear) => ({ id, name, desc, stat, goal, xp, gear });
export const ACHIEVEMENTS = [
  A('first-push', 'First Push', 'Roll 100 m.', 'distance', 100, 50),
  A('ollie-10', 'Pop', 'Ollie 10 times.', 'ollies', 10, 60),
  A('flip-1', 'Flip In', 'Land your first flip trick.', 'flips', 1, 60),
  A('flip-100', 'Flip Machine', 'Land 100 flip tricks.', 'flips', 100, 300, 'deck-checker'),
  A('flip-1000', 'Thousand Flips', 'Land 1,000 flip tricks.', 'flips', 1000, 1200, 'deck-holo'),
  A('grind-1', 'Metal', 'Lock into your first grind.', 'grinds', 1, 60),
  A('grind-60', 'Minute on Metal', 'Grind for 60 seconds in total.', 'grindTime', 60, 300, 'wheels-gold'),
  A('grind-500', 'Rail Rat', 'Land 500 grinds.', 'grinds', 500, 900, 'hoodie-rust'),
  A('manual-30', 'Balance', 'Manual for 30 seconds in total.', 'manualTime', 30, 250),
  A('flat-10', 'Flatlander', 'Do 10 flatland tricks: get into a manual and go from there.', 'flats', 10, 250),
  A('flat-250', 'Parking Lot Legend', 'Do 250 flatland tricks.', 'flats', 250, 900),
  A('doubles-1', 'In Sync', 'Doubles: land a trick next to a friend as they land theirs.', 'doubles', 1, 200),
  A('hill-1', 'Hill Bomber', 'A Hill Bomb of 10 meters down or more.', 'hillDrop', 10, 250),
  A('hill-60', 'Terminal', 'Reach 60 km/h on a hill, and get to the bottom of it.', 'hillTop', 60, 900),
  A('river-1', 'High and Dry', 'Outrun the river in Dry Fork, all the way down.', 'riverStage', 1, 250),
  A('river-5', 'Flood Stage', 'Beat stage 5 of outrunning the river.', 'riverStage', 5, 900),
  A('fives-1', 'Up High', 'High five a friend: roll past them, close.', 'fives', 1, 150),
  A('fives-100', 'Hand Stings', 'High five friends 100 times.', 'fives', 100, 900),
  A('doubles-50', 'Mirror Image', 'Land 50 doubles.', 'doubles', 50, 900),
  A('grab-50', 'Grabby', 'Land 50 grabs.', 'grabs', 50, 300, 'hat-cap'),
  A('spin-540', 'Five-Forty', 'Land a 540 or bigger.', 'bestSpin', 540, 400),
  A('spin-900', 'The Nine', 'Land a 900.', 'bestSpin', 900, 1500, 'deck-nine'),
  A('perfect-25', 'Bolts', 'Land 25 perfect landings.', 'perfect', 25, 250),
  A('perfect-250', 'Surgeon', 'Land 250 perfect landings.', 'perfect', 250, 900, 'shoes-gold'),
  A('combo-10k', 'Line', 'Bank a 10,000 point combo.', 'bestCombo', 10000, 300),
  A('combo-50k', 'Big Line', 'Bank a 50,000 point combo.', 'bestCombo', 50000, 800, 'deck-flame'),
  A('combo-250k', 'Endless', 'Bank a 250,000 point combo.', 'bestCombo', 250000, 2000, 'wheels-glow'),
  A('air-3', 'Big Air', 'Get 3 m above where you took off.', 'bestHeight', 3, 300),
  A('air-8', 'Sky High', 'Get 8 m above where you took off.', 'bestHeight', 8, 1000, 'hoodie-sky'),
  A('vert-25', 'Vert Head', 'Air out of a transition 25 times.', 'vertAirs', 25, 400, 'hat-helmet'),
  A('pump-50', 'Pumper', 'Pump 50 walls.', 'pumps', 50, 250),
  A('slide-25', 'Powerslide', 'Powerslide 25 times.', 'slides', 25, 200),
  A('distance-10k', 'Road Trip', 'Roll 10 km.', 'distance', 10000, 800, 'pants-camo'),
  A('parks-5', 'Tourist', 'Skate 5 different parks.', 'parks', 5, 300),
  A('parks-25', 'Globetrotter', 'Skate 25 different parks.', 'parks', 25, 1000, 'deck-globe'),
  A('parks-100', 'Every City', 'Skate 100 different parks.', 'parks', 100, 2500, 'hoodie-world'),
  A('daily-1', 'Daily Grind', 'Finish a daily challenge.', 'dailies', 1, 300),
  A('daily-7', 'Regular', 'Finish 7 daily challenges.', 'dailies', 7, 1000, 'deck-calendar'),
  A('run-7', 'Every Single Day', 'Play the Daily 7 days in a row.', 'dailyRun', 7, 700),
  A('run-30', 'Creature of Habit', 'Play the Daily 30 days in a row.', 'dailyRun', 30, 3000),
  A('full-5', 'Clean Sheet', 'Reach all three goals of 5 Dailies.', 'dailyFull', 5, 700),
  A('crew-1', 'Crew', 'Skate in a session with someone else.', 'sessions', 1, 200),
  A('jam-1', 'Jam Winner', 'Win a jam.', 'jamsWon', 1, 600, 'hat-crown'),
  A('keep-120', 'Life Support', 'Keep it alive for 2 minutes with your party.', 'keptAlive', 120, 500),
  A('built-1', 'DIY', 'Build your own spot: put down a piece.', 'built', 1, 200),
  A('beaten-1', 'Out of Town', 'Beat somebody\'s best line on a spot they built.', 'spotBeaten', 1, 400),
  A('behind-1', 'Right Behind You', 'Beat a line somebody sent you, skating behind it.', 'lineBeaten', 1, 400),
  A('built-25', 'Concrete Crew', 'Put down 25 pieces of your own.', 'built', 25, 700),
  A('bail-50', 'Slam Club', 'Bail 50 times. It happens.', 'bails', 50, 150, 'shoes-taped'),
  A('stars-1', 'Gold Star', 'Earn a park star (each park has three goals).', 'stars', 1, 100),
  A('stars-15', 'Star Chart', 'Earn 15 park stars.', 'stars', 15, 600, 'deck-stars'),
  A('stars-60', 'All-Star', 'Earn 60 park stars.', 'stars', 60, 1800, 'hoodie-star'),
  A('circuit-1', 'On the List', 'Earn a star on the Circuit.', 'circuit', 1, 150),
  A('circuit-39', 'Tour Skater', 'Earn 39 stars on the Circuit.', 'circuit', 39, 900, 'shoes-podium'),
  A('circuit-117', 'Clean Sweep', 'Earn 117 stars on the Circuit.', 'circuit', 117, 3000, 'deck-podium'),
  A('rivals-1', 'First Letters', 'Beat a rival at S.K.A.T.E.', 'rivals', 1, 150),
  A('rivals-5', 'Word Gets Round', 'Beat five rivals at S.K.A.T.E.', 'rivals', 5, 700, 'hat-letter'),
  A('over-1', 'Extra Time', 'Earn a star in Overtime.', 'overtime', 1, 100),
  A('over-20', 'Against the Clock', 'Earn 20 stars in Overtime.', 'overtime', 20, 900, 'wheels-over'),
  A('over-39', 'Out of Time? Never', 'Earn 39 stars in Overtime.', 'overtime', 39, 3000, 'pants-over'),
  A('gaps-1', 'Mind the Gap', 'Clear a named gap.', 'gaps', 1, 100),
  A('gaps-20', 'Gap Reader', 'Clear 20 named gaps.', 'gaps', 20, 700, 'hat-gap'),
  A('gaps-all', 'The Whole Book', 'Clear every named gap there is.', 'gaps', gapTotal(), 3000, 'deck-gap'),
  A('tour-1', 'First Stamp', 'Make the jump of a real park on the World Tour.', 'stamps', 1, 150),
  A('tour-11', 'Frequent Flyer', 'Get 11 stamps in your passport.', 'stamps', 11, 900, 'wheels-jetlag'),
  A('tour-22', 'Round the World', 'Get every stamp of the World Tour.', 'stamps', STAMPS, 3000, 'deck-passport'),
  A('bets-1', 'You\'re On', 'Win a bet with the locals at a real park.', 'bets', 1, 150),
  A('stickers-10', 'Sticker Swap', 'Win the stickers of 10 cities.', 'stickers', 10, 1000),
  A('stickers-45', 'Sticker Bomb', 'Win every city\'s sticker.', 'stickers', STAMPS, 3000, 'deck-stickers'),
  A('again-10', 'Back for More', 'With a city\'s sticker yours, win 10 of the locals\' bets of the day.', 'dayBets', 10, 700),
  A('open-1', 'On the Box', 'Win a medal at an Open.', 'medals', 1, 200),
  A('open-10', 'Crowd Favorite', 'Win medals at 10 Opens.', 'medals', 10, 1200, 'wheels-medal'),
  A('open-gold', 'Gold Everywhere', 'Win every Open of the World Tour.', 'golds', STAMPS, 4000, 'deck-open'),
  A('city-1', 'Hometown Medal', 'Win a medal in the City Series.', 'cityMedals', 1, 100),
  A('city-gold', 'This Is My City', 'Win all eleven Opens of the City Series.', 'cityGolds', CITY.length, 2500, 'deck-city'),
  A('rank-8', 'Top Eight', 'Be among the best eight of the world ranking.', 'rankTop', 4, 500),
  A('cover-1', 'On the Cover', 'Put the trick of the month on the magazine\'s cover.', 'covers', 1, 300, 'shoes-press'),
  A('cover-4', 'Cover Regular', 'Be on the cover in four different months.', 'covers', 4, 1500, 'hat-press'),
  A('final-1', 'Champion', 'Win a Final.', 'titles', 1, 1500, 'hat-final'),
  A('rank-1', 'World Number One', 'Lead the world ranking.', 'rankTop', 11, 3000, 'deck-world'),
  A('rivals-10', 'Unspelled', 'Beat every rival, The Mayor included.', 'rivals', 10, 2500, 'deck-letters'),
  A('clean-5', 'Full Set', 'Earn all three stars at 5 parks.', 'fullParks', 5, 900, 'wheels-star'),
  A('pockets-3', 'Locals Only', 'Find 3 of Kickline City\'s street spots.', 'pockets', 3, 200),
  A('pockets-8', 'Knows Every Ledge', 'Find 8 of Kickline City\'s street spots.', 'pockets', 8, 600, 'shoes-curb'),
  A('owned-8', 'Own the Block', 'Make 8 street spots yours.', 'owned', 8, 1500, 'deck-brick'),
  A('book-20', 'Bag of Tricks', 'Land 20 different tricks from the trick book.', 'book', 20, 300),
  A('book-45', 'Deep Bag', 'Land 45 different tricks from the trick book.', 'book', 45, 900, 'pants-ink'),
  A('book-69', 'Every Trick in the Book', 'Land all 83 tricks in the trick book.', 'book', 83, 3000, 'deck-book'),
  A('stairs-7', 'Down a Seven', 'Clear 7 stairs in one go.', 'bestStairs', 7, 400),
  A('stairs-12', 'El Toro Dreams', 'Clear 12 stairs in one go.', 'bestStairs', 12, 1000),
  A('cars-1', 'Hood Ornament', 'Jump over a car.', 'cars', 1, 300),
  A('overs-100', 'Nothing in the Way', 'Clear 100 things: stairs, benches, cars, gaps.', 'overs', 100, 600, 'shoes-spring'),
  A('tutorial', 'Schooled', 'Finish the tutorial.', 'tutorial', 1, 150),
];

// ---------- gear ----------
// slot: deck, wheels, hoodie, pants, hat, shoes. color hex; glow makes it emissive.
// unlock: { level } or { ach } (from an achievement). Level 1 items are the starter set.
const G = (id, slot, name, color, unlock, extra = {}) => ({ id, slot, name, color, unlock, ...extra });
export const GEAR = [
  G('deck-own', 'deck', 'Your own', '#121218', { level: 1 }),      // (what you made yourself: owndeck.js. Only look() gives it its picture, so that somebody else's is never shown with yours)
  G('deck-lime', 'deck', 'Lime', '#c8ff2e', { level: 1 }),
  G('deck-sky', 'deck', 'Sky', '#58c4ff', { level: 1 }),
  G('deck-hot', 'deck', 'Hot', '#ff5a36', { level: 1 }),
  G('deck-violet', 'deck', 'Violet', '#a98bff', { level: 3 }),
  G('deck-mint', 'deck', 'Mint', '#4dffc3', { level: 6 }),
  G('deck-gold', 'deck', 'Gold Leaf', '#ffcc33', { level: 12 }, { glow: 0.35 }),
  G('deck-void', 'deck', 'Void', '#121218', { level: 20 }),
  G('deck-checker', 'deck', 'Checker', '#e8e8e8', { ach: 'flip-100' }, { pattern: 'checker' }),
  G('deck-flame', 'deck', 'Flame', '#ff7a1a', { ach: 'combo-50k' }, { pattern: 'flame', glow: 0.3 }),
  G('deck-nine', 'deck', 'Nine', '#ff2e88', { ach: 'spin-900' }, { glow: 0.5 }),
  G('deck-globe', 'deck', 'Globe', '#2e7dff', { ach: 'parks-25' }, { pattern: 'globe' }),
  G('deck-calendar', 'deck', 'Daily', '#ffd84d', { ach: 'daily-7' }, { pattern: 'stripes' }),
  G('deck-holo', 'deck', 'Holo', '#b8f0ff', { ach: 'flip-1000' }, { glow: 0.8, holo: true }),
  G('wheels-white', 'wheels', 'White', '#f4f1e8', { level: 1 }),
  G('wheels-black', 'wheels', 'Black', '#24242a', { level: 2 }),
  G('wheels-red', 'wheels', 'Red', '#e23b3b', { level: 5 }),
  G('wheels-gold', 'wheels', 'Gold', '#ffcc33', { ach: 'grind-60' }, { glow: 0.3 }),
  G('wheels-glow', 'wheels', 'Glow', '#c8ff2e', { ach: 'combo-250k' }, { glow: 1 }),
  G('hoodie-red', 'hoodie', 'Red', '#ff5a36', { level: 1 }),
  G('hoodie-navy', 'hoodie', 'Navy', '#2b3a78', { level: 1 }),
  G('hoodie-grey', 'hoodie', 'Heather', '#8c8f99', { level: 4 }),
  G('hoodie-green', 'hoodie', 'Forest', '#2f7a4a', { level: 8 }),
  G('hoodie-white', 'hoodie', 'White', '#f0efe9', { level: 15 }),
  G('hoodie-rust', 'hoodie', 'Rust', '#b5532a', { ach: 'grind-500' }),
  G('hoodie-sky', 'hoodie', 'Stratosphere', '#7fd3ff', { ach: 'air-8' }, { glow: 0.25 }),
  G('hoodie-world', 'hoodie', 'World Tour', '#ffe14d', { ach: 'parks-100' }, { glow: 0.3 }),
  G('pants-dark', 'pants', 'Dark', '#23263a', { level: 1 }),
  G('pants-khaki', 'pants', 'Khaki', '#b59b6b', { level: 3 }),
  G('pants-denim', 'pants', 'Denim', '#3f5f9a', { level: 7 }),
  G('pants-camo', 'pants', 'Camo', '#5d6b3a', { ach: 'distance-10k' }),
  G('hat-beanie', 'hat', 'Beanie', 'deck', { level: 1 }),
  G('hat-cap', 'hat', 'Cap', '#1f1f24', { ach: 'grab-50' }),
  G('hat-helmet', 'hat', 'Helmet', '#f2f2f2', { ach: 'vert-25' }),
  G('hat-crown', 'hat', 'Crown', '#ffcc33', { ach: 'jam-1' }, { glow: 0.5 }),
  G('hat-none', 'hat', 'No hat', '', { level: 10 }),
  G('shoes-white', 'shoes', 'White', '#f2f2f2', { level: 1 }),
  G('shoes-black', 'shoes', 'Black', '#202024', { level: 6 }),
  G('deck-stars', 'deck', 'Constellation', '#1b2a6b', { ach: 'stars-15' }, { pattern: 'stars' }),
  G('hoodie-star', 'hoodie', 'All-Star', '#ffd84d', { ach: 'stars-60' }, { glow: 0.15 }),
  G('wheels-star', 'wheels', 'Starlight', '#fff4b0', { ach: 'clean-5' }, { glow: 0.6 }),
  // the long road: something new every few levels up to 40
  G('wheels-mint', 'wheels', 'Mint', '#7dffd0', { level: 9 }),
  G('hoodie-teal', 'hoodie', 'Teal', '#1f8f8a', { level: 11 }),
  G('shoes-red', 'shoes', 'Red', '#d8342c', { level: 13 }),
  G('deck-racing', 'deck', 'Racing', '#e8e8e8', { level: 14 }, { pattern: 'stripes' }),
  G('pants-white', 'pants', 'Painter', '#ece8dc', { level: 16 }),
  G('hat-red', 'hat', 'Red Beanie', '#d8342c', { level: 18 }),
  G('hoodie-black', 'hoodie', 'Blackout', '#17171c', { level: 22 }),
  G('wheels-chrome', 'wheels', 'Chrome', '#d9e3ea', { level: 24 }, { glow: 0.15 }),
  G('shoes-neon', 'shoes', 'Neon', '#c8ff2e', { level: 26 }, { glow: 0.35 }),
  G('pants-plum', 'pants', 'Plum', '#5b2a5e', { level: 28 }),
  G('deck-sunset', 'deck', 'Sunset', '#ff8a3d', { level: 30 }, { pattern: 'stripes', glow: 0.25 }),
  G('hoodie-ember', 'hoodie', 'Ember', '#ff6a2a', { level: 33 }, { glow: 0.3 }),
  G('hat-halo', 'hat', 'Halo', '#fff4b0', { level: 36 }, { glow: 0.9 }),
  G('deck-legend', 'deck', 'Legend', '#ff2bd6', { level: 40 }, { pattern: 'flame', glow: 0.6 }),
  G('deck-brick', 'deck', 'Red Curb', '#c4281e', { ach: 'owned-8' }, { pattern: 'stripes' }),
  G('shoes-curb', 'shoes', 'Curb Dust', '#b9a48c', { ach: 'pockets-8' }),
  G('pants-ink', 'pants', 'Ink', '#2a2140', { ach: 'book-45' }),
  G('deck-book', 'deck', 'By the Book', '#7a1f2b', { ach: 'book-69' }, { pattern: 'checker', glow: 0.2 }),
  G('deck-podium', 'deck', 'Podium', '#ffcc33', { ach: 'circuit-117' }, { pattern: 'stars', glow: 0.35 }),
  G('deck-letters', 'deck', 'Five Letters', '#12131a', { ach: 'rivals-10' }, { pattern: 'flame', glow: 0.5 }),
  G('wheels-over', 'wheels', 'Overtime', '#ff8a3d', { ach: 'over-20' }, { glow: 0.8 }),
  G('pants-over', 'pants', 'Extra Time', '#c8502a', { ach: 'over-39' }),
  G('deck-gap', 'deck', 'Mind the Gap', '#0e3b43', { ach: 'gaps-all' }, { pattern: 'stars', glow: 0.5 }),
  G('deck-passport', 'deck', 'Passport', '#16264f', { ach: 'tour-22' }, { pattern: 'globe', glow: 0.35 }),
  G('wheels-jetlag', 'wheels', 'Jet Lag', '#3fd0ff', { ach: 'tour-11' }, { glow: 0.4 }),
  G('wheels-medal', 'wheels', 'Medal', '#ffc93c', { ach: 'open-10' }, { glow: 0.5 }),
  G('deck-stickers', 'deck', 'Sticker Bomb', '#232a4d', { ach: 'stickers-45' }, { pattern: 'stickers', glow: 0.3 }),
  G('deck-city', 'deck', 'Kickline City', '#ff8a3c', { ach: 'city-gold' }, { pattern: 'skyline', glow: 0.35 }),
  G('deck-open', 'deck', 'The Open', '#8c1d2f', { ach: 'open-gold' }, { pattern: 'stars', glow: 0.45 }),
  G('deck-world', 'deck', 'Number One', '#f4f1e6', { ach: 'rank-1' }, { pattern: 'globe', glow: 0.5 }),
  G('hat-final', 'hat', 'Champion', '#e0b12e', { ach: 'final-1' }),
  G('hat-press', 'hat', 'Headline', '#ff5a36', { ach: 'cover-4' }),
  G('hat-gap', 'hat', 'Gap Reader', '#0e7c86', { ach: 'gaps-20' }),
  G('hat-letter', 'hat', 'Letterman', '#7a1f2b', { ach: 'rivals-5' }),
  G('shoes-podium', 'shoes', 'Podium', '#c8ff2e', { ach: 'circuit-39' }),
  G('shoes-spring', 'shoes', 'Springs', '#ff8a3d', { ach: 'overs-100' }),
  G('shoes-taped', 'shoes', 'Taped Up', '#9aa0a8', { ach: 'bail-50' }),
  G('shoes-press', 'shoes', 'Front Page', '#f4efe2', { ach: 'cover-1' }),
  G('shoes-gold', 'shoes', 'Gold', '#ffcc33', { ach: 'perfect-250' }, { glow: 0.3 }),
];
export const SLOTS = ['deck', 'wheels', 'hoodie', 'pants', 'hat', 'shoes'];
// You: skin, haircut and hair colour. Free from the start, not gear, and a saved fit leaves them as they are.
export const BODY = ['skin', 'hair', 'dye'];
export const SELF = [
  ...['#f3d3bd', '#e6b898', '#d9a07a', '#c58c6b', '#a8704c', '#8a5637', '#6a3f28', '#4a2b1c'].map((c, i) => G(`skin-${i + 1}`, 'skin', `Tone ${i + 1}`, c, { level: 1 })),
  ...[['short', 'Short'], ['buzz', 'Buzz'], ['curly', 'Curly'], ['afro', 'Afro'], ['long', 'Long'], ['tail', 'Ponytail'], ['bun', 'Bun'], ['none', 'Shaved']].map(([cut, name]) => G(`hair-${cut}`, 'hair', name, '', { level: 1 }, { cut })),
  ...[['black', 'Black', '#15151a'], ['espresso', 'Dark brown', '#3a2418'], ['brown', 'Brown', '#6b4226'], ['auburn', 'Auburn', '#8a3a1c'], ['blond', 'Blond', '#d9b46a'], ['grey', 'Grey', '#8f9096'], ['white', 'White', '#ece9e2'], ['pink', 'Pink', '#ff5fa8'], ['blue', 'Blue', '#3f7dff'], ['green', 'Green', '#45d06a']].map(([id, name, c]) => G(`dye-${id}`, 'dye', name, c, { level: 1 })),
];
export const DEFAULT_LOOK = { deck: 'deck-lime', wheels: 'wheels-white', hoodie: 'hoodie-red', pants: 'pants-dark', hat: 'hat-beanie', shoes: 'shoes-white', skin: 'skin-4', hair: 'hair-short', dye: 'dye-black' };
export const gearById = (id) => GEAR.find((g) => g.id === id) || SELF.find((g) => g.id === id);

const COUNTERS = ['fives', 'doubles', 'flats', 'spotBeaten', 'lineBeaten', 'distance', 'ollies', 'flips', 'grinds', 'grindTime', 'manualTime', 'grabs', 'perfect', 'vertAirs', 'pumps', 'slides', 'dailies', 'sessions', 'jamsWon', 'bails', 'tutorial', 'built', 'combos', 'points', 'overs', 'cars', 'covers', 'dayBets'];
const BESTS = ['bestSpin', 'bestCombo', 'bestHeight', 'bestStairs', 'keptAlive', 'hillDrop', 'hillTop', 'riverStage', 'coverMonth'];

/** Bets won with the locals, { park: which of the three, as bits }: what either has */
export function joinedBets(a, b) { const out = {}; for (const d of [a, b]) for (const [id, m] of Object.entries(d && typeof d === 'object' ? d : {})) if (Number.isInteger(m) && m & 7 && stopOf(id)) out[id] = (out[id] || 0) | (m & 7); return out; }
/** The bet of the day, { park: the last day it was won there }: the later of both */
export function joinedAgain(a, b) { const out = {}; for (const d of [a, b]) for (const [id, n] of Object.entries(d && typeof d === 'object' ? d : {})) if (Number.isInteger(n) && n > 0 && n < 1e6 && stopOf(id)) out[id] = Math.max(out[id] || 0, n); return out; }
export function freshProgress() {
  const s = {}; for (const k of COUNTERS) s[k] = 0; for (const k of BESTS) s[k] = 0;
  return { v: 1, xp: 0, stats: s, parks: [], done: [], stars: {}, circuit: {}, rivals: {}, gaps: {}, tour: {}, bets: {}, again: {}, overtime: {}, opens: {}, finals: {}, days: {}, look: { ...DEFAULT_LOOK }, top: [], presets: [], follows: [], pockets: {}, book: {}, updated: 0 };
}

// Two copies of progress (this device and the account) merge without losing anything:
// counters and bests take the larger, sets take the union, the newer look wins.
export function mergeProgress(a, b) {
  if (!a) return b; if (!b) return a;
  const out = freshProgress();
  out.xp = Math.max(a.xp || 0, b.xp || 0);
  for (const k of [...COUNTERS, ...BESTS]) out.stats[k] = Math.max(a.stats?.[k] || 0, b.stats?.[k] || 0);
  out.parks = [...new Set([...(a.parks || []), ...(b.parks || [])])];
  out.done = [...new Set([...(a.done || []), ...(b.done || [])])];
  for (const src of [a.stars || {}, b.stars || {}]) for (const [k, ids] of Object.entries(src)) out.stars[k] = [...new Set([...(out.stars[k] || []), ...ids])];
  for (const src of [a.circuit || {}, b.circuit || {}]) for (const [n, ids] of Object.entries(src)) { const c = stopAt(+n); if (c && Array.isArray(ids)) out.circuit[n] = c.goals.map((x) => x.id).filter((id) => ids.includes(id) || (out.circuit[n] || []).includes(id)); }
  for (const r of RIVALS) { const v = Math.max(...[a, b].map((d) => { const n = (d.rivals || {})[r.id]; return Number.isInteger(n) ? Math.min(3, n) : 0; })); if (v > 0) out.rivals[r.id] = v; }
  out.gaps = joinedGaps(a.gaps || {}, b.gaps || {}); out.overtime = joinedRuns(a.overtime, b.overtime); out.tour = joinedStamps(a.tour, b.tour); out.bets = joinedBets(a.bets, b.bets); out.opens = joinedOpens(a.opens, b.opens); out.finals = joinedFinals(a.finals, b.finals); out.days = joinedDays(a.days, b.days); out.again = joinedAgain(a.again, b.again);
  for (const src of [a.pockets || {}, b.pockets || {}]) for (const [k, v] of Object.entries(src)) out.pockets[k] = Math.max(out.pockets[k] || 0, v === 2 ? 2 : 1);
  for (const src of [a.book || {}, b.book || {}]) for (const k of Object.keys(src)) out.book[k] = 1;
  const newer = (a.updated || 0) >= (b.updated || 0) ? a : b;
  out.look = { ...DEFAULT_LOOK, ...(newer.look || {}) };
  out.top = mergeTop(a.top, b.top);
  out.presets = mergePresets(a.presets, b.presets);
  out.follows = mergeFollows(a.follows, b.follows);
  out.updated = Math.max(a.updated || 0, b.updated || 0);
  return out;
}

// Your best lines (the profile's highlight reel): the TOP_N biggest banked combos, each with its tricks,
// park and day. Small on purpose: it syncs with the account and shows on your public profile.
export const TOP_N = 5;
export const TOP_MIN = 1000;
const clip = (t, n) => String(t || '').slice(0, n);
export function mergeTop(...lists) {
  const seen = new Set(), all = [];
  for (const L of lists) for (const h of L || []) {
    if (!h || !(h.v > 0)) continue;
    const k = `${Math.round(h.v)}|${h.t || 0}`; if (seen.has(k)) continue; seen.add(k);
    all.push({ v: Math.round(h.v), l: clip(h.l, 120), p: clip(h.p, 48), n: h.n | 0, t: h.t || 0 });
  }
  return all.sort((x, y) => y.v - x.v || x.t - y.t).slice(0, TOP_N);
}

// Gear presets: PRESET_N saved fits you swap in one tap. Each slot is { ids: {slot: gearId}, t } or a
// cleared slot { ids: null, t }; between devices the slot saved (or cleared) last wins.
export const PRESET_N = 4;
export function cleanFit(ids) {
  if (!ids || typeof ids !== 'object') return null;
  const out = {};
  for (const slot of SLOTS) { const g = gearById(ids[slot]); if (g && g.slot === slot) out[slot] = g.id; }
  return Object.keys(out).length ? out : null;
}
export function mergePresets(a, b) {
  const out = [];
  for (let i = 0; i < PRESET_N; i++) {
    const x = (a || [])[i], y = (b || [])[i];
    const w = !x ? y : !y ? x : (y.t || 0) > (x.t || 0) ? y : x;
    out.push(w ? { ids: cleanFit(w.ids), t: w.t || 0 } : null);
  }
  while (out.length && !out[out.length - 1]) out.pop();     // no trailing empties: a fresh save stays []
  return out;
}

// Skaters you follow (by name). Unfollowing keeps a dated marker so another device can't bring the
// name back; newest wins per name. Private: the public card never includes it.
export const FOLLOW_MAX = 100;
const FOLLOW_RE = /^[A-Za-z0-9_-]{3,16}$/;
export function mergeFollows(...lists) {
  const by = new Map();
  for (const L of lists) for (const f of L || []) {
    if (!f || !FOLLOW_RE.test(f.n || '')) continue;
    const k = f.n.toLowerCase(), cur = by.get(k);
    if (!cur || (f.t || 0) > (cur.t || 0)) by.set(k, { n: f.n, t: f.t || 0, ...(f.off ? { off: 1 } : {}) });
  }
  const all = [...by.values()].sort((x, y) => y.t - x.t);
  const on = all.filter((f) => !f.off).slice(0, FOLLOW_MAX), off = all.filter((f) => f.off).slice(0, FOLLOW_MAX);
  return [...on, ...off];
}

export class Progress {
  constructor(data, now = () => Date.now()) {
    this.d = mergeProgress(freshProgress(), data || null);
    this.now = now;
    this.pending = [];     // unlock notices for the UI: { kind: 'ach'|'level'|'gear', ... }
    this.dirty = false;
  }
  get xp() { return this.d.xp; }
  get level() { return levelFor(this.d.xp); }
  stat(k) {
    if (k === 'parks') return this.d.parks.length;
    if (k === 'stars') return Object.values(this.d.stars).reduce((n, ids) => n + ids.length, 0);
    if (k === 'circuit') return standing(this.d.circuit).stars;
    if (k === 'gaps') return gapStanding(this.d.gaps).found;
    if (k === 'bets' || k === 'stickers') { const M = Object.values(joinedBets(this.d.bets)); return k === 'stickers' ? M.filter((m) => m === 7).length : M.reduce((n, m) => n + (m & 1) + (m >> 1 & 1) + (m >> 2), 0); }
    if (k === 'dailyRun') return longestRun(this.d.days);
    if (k === 'dailyFull') return Object.values(joinedDays(this.d.days)).filter((m) => m === 15).length;
    if (k === 'stamps') return tourStanding(this.d.tour).got;
    if (k === 'overtime') return overStanding(this.d.overtime).stars;
    if (k === 'medals') return openStanding(this.d.opens).medals;
    if (k === 'rankTop') return this.d.opens && Object.keys(this.d.opens).length ? RIVALS.length + 2 - rankOf(this.d.opens) : 0;      // how many of the eleven you are level with or ahead of, you among them
    if (k === 'titles') return titlesOf(this.d.finals);
    if (k === 'cityMedals') return openStanding(this.d.opens).city.medals;
    if (k === 'cityGolds') return openStanding(this.d.opens).city.golds;
    if (k === 'golds') return openStanding(this.d.opens).golds;
    if (k === 'rivals') return rivalStanding(this.d.rivals).beaten;
    if (k === 'fullParks') return Object.values(this.d.stars).filter((ids) => ids.length >= 3).length;
    if (k === 'book') return Object.keys(this.d.book).length;
    if (k === 'pockets') return Object.keys(this.d.pockets).length;
    if (k === 'owned') return Object.values(this.d.pockets).filter((v) => v === 2).length;
    return this.d.stats[k] || 0;
  }
  /** A Daily played, with the goals done: whether that is new */
  day(key, done) { const n = dayNumber(key), m = dayMark(done), had = joinedDays(this.d.days)[n] || 0; if (!(n >= 1) || (had | m) === had) return false; this.d.days = joinedDays(this.d.days, { [n]: m }); this.touch(); return true; }
  // a magazine cover (covers.js): of every month, '2027-01', only the first that went on the front counts
  cover(month) { const m = +month.replace('-', ''); if (!(m > (this.d.stats.coverMonth || 0))) return false; this.best('coverMonth', m); this.add('covers'); return true; }
  // a street spot found (1), or made yours (2): true the first time
  pocket(id, own = false) {
    const was = this.d.pockets[id] || 0, now = own ? 2 : 1; if (was >= now) return false;
    this.d.pockets[id] = now; this.addXp(own ? 150 : 60); return true;
  }
  // the trick book: which of its tricks a landed one is, the first time each: [names]
  learn(name) {
    const fresh = inBook(name).filter((k) => !this.d.book[k]); for (const k of fresh) { this.d.book[k] = 1; this.addXp(25); }
    return fresh;
  }
  // something you jumped (over.js)
  over(name) { this.add('overs'); if (/car$/.test(name)) this.add('cars'); const n = /^(?:Up|Down) (\d+) stairs$/.exec(name); if (n) this.best('bestStairs', +n[1]); }
  starsAt(key) { return this.d.stars[key] || []; }
  // a park goal met: returns true the first time (40 XP, +150 for the third)
  star(key, goalId) {
    if (!key) return false;
    const have = this.d.stars[key] || (this.d.stars[key] = []);
    if (have.includes(goalId)) return false;
    have.push(goalId); this.addXp(have.length === 3 ? 190 : 40);
    return true;
  }
  // a goal of a Circuit stop met (circuit.js): true the first time
  circuit(stop, goalId) {
    const have = this.d.circuit[stop] || (this.d.circuit[stop] = []); if (have.includes(goalId)) return false;
    have.push(goalId); this.addXp(have.length === 3 ? 190 : 60); return true;
  }
  // a game of S.K.A.T.E. won against a rival (rivals.js), with so many stars: the stars you gained
  beat(id, stars) { const was = this.d.rivals[id] || 0; if (stars <= was) return 0; this.d.rivals[id] = stars; this.addXp((was ? 0 : 200) + (stars - was) * 60); return stars - was; }
  // a named gap cleared (gaps.js): true the first time
  gap(map, id) {
    if (!gapAt(map, id)) return false; const have = this.d.gaps[map] || (this.d.gaps[map] = []); if (have.includes(id)) return false;
    have.push(id); this.addXp(have.length === GAPS[map].length ? 280 : 80); return true;
  }
  // the jump of a stop of the World Tour made, on that day (tour.js): true the first time
  /** The k-th bet with the locals of a park is won (bets.js); false when it was before */
  betWon(id, k) { const m = joinedBets(this.d.bets)[id] || 0; if (!stopOf(id) || !(k >= 0 && k < 3) || m >> k & 1) return false; this.d.bets = joinedBets(this.d.bets, { [id]: 1 << k }); this.addXp(100); return true; }
  /** The bet of day n won at a park: once a day each */
  againWon(id, n) { if (!stopOf(id) || !(n > 0) || (joinedAgain(this.d.again)[id] || 0) >= n) return false; this.d.again = joinedAgain(this.d.again, { [id]: n }); this.add('dayBets'); this.addXp(60); return true; }
  stamp(id, day) { if (!stopOf(id) || tourStanding(this.d.tour).day(id)) return false; this.d.tour = joinedStamps(this.d.tour, { [id]: day }); if (!this.d.tour[id]) return false; this.addXp(150); return true; }
  // a contest skated to the end (contest.js): true when that is a better place than you had there
  opened(id, place, score) {
    const had = openStanding(this.d.opens).at(id), was = had ? had[0] : 9, pay = (p) => (p === 1 ? 400 : p === 2 ? 250 : p === 3 ? 150 : p <= 8 ? 40 : 0) * (isCity(id) ? 0.5 : 1);
    this.d.opens = joinedOpens(this.d.opens, { [id]: [place, score] }); if (place < was) this.addXp(pay(place) - pay(was)); else this.touch(); return place < was;
  }
  // a Final skated to the end (ranking.js): true when that is a better place than you had that month
  finaled(month, place, score) {
    const had = this.d.finals && this.d.finals[month], was = had ? had[0] : 9, pay = (p) => (p === 1 ? 1000 : p === 2 ? 600 : p === 3 ? 400 : p <= 8 ? 100 : 0);
    this.d.finals = joinedFinals(this.d.finals, { [month]: [place, score] }); if (place < was) this.addXp(pay(place) - pay(was)); else this.touch(); return place < was;
  }
  // a run of Overtime (overtime.js) that lasted so many seconds: { had, hadStars, stars } at this place, before and now
  lasted(key, secs) {
    const had = this.d.overtime[key] || 0, now = Math.max(had, secsOf(secs)), hadStars = starsFor(had), stars = starsFor(now);
    if (now > had) { this.d.overtime = joinedRuns({ ...this.d.overtime, [key]: now }); if (stars > hadStars) this.addXp((stars - hadStars) * 80 + (stars === 3 ? 100 : 0)); else this.touch(); }
    return { had, hadStars, stars };
  }
  has(achId) { return this.d.done.includes(achId); }
  unlocked(g) {
    if (!g) return false;
    return g.unlock.level ? this.level.level >= g.unlock.level : this.has(g.unlock.ach);
  }
  gear(slot) { return GEAR.filter((g) => g.slot === slot); }
  look() {
    const out = {};
    for (const slot of [...SLOTS, ...BODY]) { const g = gearById(this.d.look[slot]); out[slot] = this.unlocked(g) ? g : gearById(DEFAULT_LOOK[slot]); }
    if (out.deck.id === 'deck-own') out.deck = this.ownBase ? { ...out.deck, color: this.ownBase, pattern: 'own' } : gearById(DEFAULT_LOOK.deck);      // (ownBase: its color, '' while there is none on this device)
    out.deck = { ...out.deck, mine: true };      // (it wears: deckface.js)
    return out;
  }
  equip(id) {
    const g = gearById(id);
    if (!g || !this.unlocked(g)) return false;
    this.d.look[g.slot] = id; this.touch(); return true;
  }

  // presets
  preset(i) { const p = this.d.presets[i]; return p && p.ids ? p : null; }
  savePreset(i) {
    if (!(i >= 0 && i < PRESET_N)) return false;
    const L = this.look(), ids = {}; for (const slot of SLOTS) ids[slot] = L[slot].id;
    this.d.presets[i] = { ids, t: this.now() }; this.touch(); return true;
  }
  clearPreset(i) { if (!this.preset(i)) return false; this.d.presets[i] = { ids: null, t: this.now() }; this.touch(); return true; }
  // wear a saved fit: every piece you own goes on; returns { changed: [slots], locked: [gear] }
  wearPreset(i) {
    const p = this.preset(i), out = { changed: [], locked: [] };
    if (!p) return out;
    for (const slot of SLOTS) {
      const g = gearById(p.ids[slot]); if (!g) continue;
      if (!this.unlocked(g)) { out.locked.push(g); continue; }
      if (this.d.look[slot] !== g.id || this.look()[slot].id !== g.id) { this.d.look[slot] = g.id; out.changed.push(slot); }
    }
    if (out.changed.length) this.touch();
    return out;
  }
  // which preset (if any) is what you are wearing now
  wearingPreset() {
    const L = this.look();
    for (let i = 0; i < PRESET_N; i++) { const p = this.preset(i); if (p && SLOTS.every((s) => !p.ids[s] || p.ids[s] === L[s].id)) return i; }
    return -1;
  }
  // follows
  following() { return this.d.follows.filter((f) => !f.off).map((f) => f.n); }
  isFollowing(name) { const k = String(name || '').toLowerCase(); return this.d.follows.some((f) => !f.off && f.n.toLowerCase() === k); }
  follow(name, on = true) {
    if (!FOLLOW_RE.test(name || '')) return false;
    if (on === this.isFollowing(name)) return false;
    if (on && this.following().length >= FOLLOW_MAX) return false;
    this.d.follows = mergeFollows(this.d.follows, [{ n: name, t: Math.max(this.now(), ...this.d.follows.map((f) => f.t + 1)), ...(on ? {} : { off: 1 }) }]);
    this.touch(); return true;
  }

  touch() { this.d.updated = this.now(); this.dirty = true; }
  addXp(n) {
    const before = this.level.level;
    this.d.xp += Math.max(0, Math.round(n));
    const after = this.level.level;
    for (let l = before + 1; l <= after; l++) {
      this.pending.push({ kind: 'level', level: l });
      for (const g of GEAR) if (g.unlock.level === l) this.pending.push({ kind: 'gear', gear: g });
    }
    this.touch();
  }
  add(k, n = 1) { this.d.stats[k] = (this.d.stats[k] || 0) + n; this.touch(); }
  best(k, v) { if (v > (this.d.stats[k] || 0)) { this.d.stats[k] = v; this.touch(); } }
  visit(parkId) { if (parkId && !this.d.parks.includes(parkId)) { this.d.parks.push(parkId); this.touch(); } }

  // check every achievement; returns the ones just earned (also queued in pending)
  check() {
    const got = [];
    for (const a of ACHIEVEMENTS) {
      if (this.has(a.id) || this.stat(a.stat) < a.goal) continue;
      this.d.done.push(a.id); got.push(a);
      this.pending.push({ kind: 'ach', ach: a });
      if (a.gear) this.pending.push({ kind: 'gear', gear: gearById(a.gear) });
      this.addXp(a.xp);
    }
    return got;
  }

  // ---- feed from the game ----
  event(ev) {
    switch (ev.type) {
      case 'pop': this.add('ollies'); break;
      case 'land': {
        const a = ev.air || {};
        if ((a.flips || []).length) this.add('flips', a.flips.length);
        const held = (a.grabs || []).some((g) => g.t > 0.12);   // same rule as scoreAir: a tapped grab is no trick
        if (held) this.add('grabs');
        if (a.vert) this.add('vertAirs');
        if (ev.perfect && ((a.flips || []).length || held || spinDegrees(a.spin || 0) >= 180)) this.add('perfect');
        this.best('bestSpin', spinDegrees(a.spin || 0));
        this.best('bestHeight', Math.round((ev.height || 0) * 10) / 10);
        break;
      }
      case 'grindStart': this.add('grinds'); break;
      case 'grindEnd': if (ev.time) this.add('grindTime', ev.time); break;
      case 'manualEnd': if (ev.time) this.add('manualTime', ev.time); if (ev.flat && ev.clean && ev.time > 0.3) this.add('flats'); break;
      case 'pivot': this.add('flats'); break;
      case 'slideStart': this.add('slides'); break;
      case 'pump': this.add('pumps'); break;
      case 'bail': this.add('bails'); break;
    }
  }
  // a banked combo: XP is a slice of the points, so bigger lines level you faster
  // info: { label, park, count } for the highlight reel
  combo(value, info) {
    this.add('combos'); this.add('points', value);
    this.best('bestCombo', value);
    if (info && value >= TOP_MIN && (this.d.top.length < TOP_N || value > this.d.top[this.d.top.length - 1].v)) {
      this.d.top = mergeTop(this.d.top, [{ v: value, l: info.label, p: info.park, n: info.count, t: this.now() }]);
    }
    this.addXp(Math.min(2000, 5 + value / 60));
  }
  roll(metres) { if (metres > 0 && metres < 50) { this.d.stats.distance += metres; this.dirty = true; } }
  take() { const p = this.pending; this.pending = []; return p; }
  toJSON() { return this.d; }
}
