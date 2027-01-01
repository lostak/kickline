// Named gaps: the jumps a map is known for, each with a place you leave from and a place you come down. Clear one and it goes in the book
// with its name; the ones you haven't found show only a hint. Built-in maps only, so the whole hunt works with no network. Every one has been
// cleared by a rider on the real physics (tests/gaps.accuracy.test.js replays all the takes). Pure: main.js feeds it, gapui.js draws the book.
// min: and it has to be that long. Zones: [x0, x1, z0, z1, lowest, highest] in metres of the map. grind: you have to come down in a grind there. back: the other way counts too.
const G = (id, name, points, from, to, hint, o = {}) => ({ id, name, points, from, to, hint, ...o });
export const GAPS = {
  'harbor-plaza': [
    G('five', 'The Five', 600, [8, 20.6, -16, -8, 1], [22.3, 36, -18, -5, -1, 0.5], 'Down the stairs, not one of them touched'),
    G('five-up', 'Wrong Way Up', 1200, [22.3, 30, -18, -5, -1, 1], [8, 20, -16, -8, 1.3], 'The five stairs, from the bottom'),
    G('table', 'Over the Table', 900, [-6, -0.8, 13, 21], [3, 14, 13, 21], 'The funbox, ramp to ramp', { back: true }),
    G('handrail', 'Down the Handrail', 700, [8, 20, -16, -8, 1], [15.9, 23, -14.8, -14.2, 0.5], 'Grind it past the stairs', { grind: true }),
    G('planter', 'Over the Planter', 800, [-26.2, -16, 13, 19], [-40, -29.8, 13, 19], 'Either planter is too low to stop you. Clear this one', { back: true }),
    G('deck-quarter', 'Straight to the Quarter', 1500, [8, 22.5, -16, -8, 1], [28.4, 34, -12, 2, 0.05], 'Off the platform, down in the transition'),
  ],
  'mini-ramp': [
    G('back-west', 'Out the West Door', 800, [52.5, 57, 82, 98, 1], [44, 52.9, 80, 100, -1, 0.4], 'Over the whole deck and onto the ground behind it'),
    G('back-east', 'Out the East Door', 800, [63, 67.5, 82, 98, 1], [67.1, 76, 80, 100, -1, 0.4], 'The other deck, the other way out'),
  ],
  spillway: [
    G('wall-wall', 'Wall to Wall', 900, [140, 146.6, 28, 112], [153.4, 160, 28, 112], 'Bank to bank over the bottom of the ditch', { back: true }),
    G('late', 'Late Drop', 1400, [130, 143.3, 28, 112, -0.3], [151.5, 158, 28, 112, -4, -0.3], 'Off the edge, and down on the far bank', { min: 9 }),
    G('late-east', 'Late Drop, East Side', 1400, [156.7, 172, 28, 112, -0.3], [142, 148.5, 28, 112, -4, -0.3], 'The same from the other edge', { min: 9 }),
  ],
  'kicker-canyon': [
    G('one', 'Pebble', 600, [95, 107, 128, 131.4], [92, 110, 140, 222], 'The first kicker, and 9 m of air'),
    G('two', 'Boulder', 900, [95, 107, 154, 157.4], [92, 110, 170, 222], 'The second one, 13 m'),
    G('three', 'Mesa', 1300, [95, 107, 180, 183.4], [92, 110, 200, 222], 'The third one, 17 m'),
    G('four', 'The Canyon', 1600, [95, 107, 204, 207.4], [86, 116, 226, 250], 'The last one, off the end of the slope'),
    G('skip', 'Kicker to Kicker', 2500, [95, 107, 128, 131.4], [95, 107, 152, 157.5], 'Leave the first, come down on the second'),
    G('skip-two', 'Skip the Mesa', 3500, [95, 107, 154, 157.4], [92, 110, 184, 222], 'From the second kicker to past the third'),
    G('rail-kicker', 'Rail to the Top of the Kicker', 1200, [93, 94.2, 120, 141, 10], [95, 107, 126, 157, 8], 'Off the long rail, onto a kicker beside it'),
  ],
  'skyway-bomb': [
    G('launch', 'End of the Road', 900, [-63.2, -56.8, -67.5, -64.4], [-72, -48, -52, 0], 'The launch at the bottom, 13 m'),
    G('rail-one', 'First Rail', 600, [-66, -54, -185, -143, 6], [-60.5, -59.5, -173, -141.5, 6], 'The one in the middle of the hill', { grind: true, min: 1.5 }),
    G('rail-two', 'Second Rail, Flat Out', 1200, [-66, -52, -150, -106, 2], [-55.5, -54.5, -128.5, -103.5, 2], '7 m through the air to get on it', { grind: true, min: 7 }),
    G('over-side', 'Off the Overpass', 1500, [-68.3, -51.7, -208, -110, 3.5], [-90, -30, -208, -100, -1, 0.5], 'Over the side, all the way to the street'),
  ],
  'moon-bowl': [
    G('kidney', 'Kidney Plunge', 1300, [-132, -90, 14, 46, -0.15], [-128, -94, 18, 42, -4, -1.5], 'Over the coping and 10 m out, into the middle pool', { min: 10 }),
    G('clover', 'Clover Plunge', 1300, [-132, -90, -10, 20, -0.15], [-128, -94, -6, 16, -4, -1.5], '10 m into the pool with three bays', { min: 10 }),
    G('deathbox', 'Deathbox Plunge', 1300, [-132, -90, 40, 70, -0.15], [-128, -94, 44, 66, -4, -1.5], '10 m into the one with the square corner', { min: 10 }),
  ],
  rooftops: [
    G('alley-one', 'First Alley', 900, [-222, -202, -189, -181.6, 11], [-222, -202, -176.2, -144, 10.5], 'Roof to roof, 12 m up'),
    G('alley-two', 'Second Alley', 900, [-222, -202, -151, -143.6, 10.5], [-222, -202, -139.2, -100, 9], 'The next one down'),
    G('alley-rail', 'Alley to Rail', 2200, [-222, -202, -189, -181.6, 11], [-206.6, -205.4, -171.5, -150.5, 11], 'Over the first alley and down on the rail', { grind: true }),
    G('bank', 'Skip the Edge', 1400, [-222, -202, -115, -99.5, 9], [-222, -202, -90, -50, -1, 8], 'Off the last roof and deep into the bank'),
    G('ac', 'Air Conditioned', 1000, [-222, -208.5, -139, -110, 9], [-207, -203.4, -126, -122, 10], 'Up on the box on the last roof'),
  ],
  superpipe: [
    G('back-west', 'Pipe Escape West', 1200, [178, 190, 100, 180, 3], [168, 178.7, 98, 182, -1, 0.5], 'Over the deck and out of the pipe'),
    G('back-east', 'Pipe Escape East', 1200, [196, 208, 100, 180, 3], [207.3, 220, 98, 182, -1, 0.5], 'The other deck, the other way out'),
  ],
  'mega-ramp': [
    G('mega', 'The Skyline Gap', 1500, [106, 112.5, -46, -34], [126, 146, -46, -34], 'The one this ramp was built for'),
    G('mega-long', 'Overshoot', 2500, [106, 112.5, -46, -34], [137, 156, -46, -34], 'The same gap, and then the landing too'),
    G('tower', 'Tower Jump', 1500, [59.5, 66.5, -46.5, -33.5, 15], [50, 96, -70, -10, -1, 0.5], '16 m, without the ramp'),
    G('side', 'Bail Out', 900, [66, 90, -46.5, -33.5, 3], [60, 100, -70, -10, -1, 0.5], 'Over the side of the roll-in'),
    G('back', 'Over the Back Deck', 2000, [155, 165, -46, -34, 4], [165.3, 185, -60, -20, -1, 1], 'The big quarter, and the deck behind it'),
  ],
  'vert-yard': [
    G('back-west', 'Over the West Deck', 1200, [-12.5, -7, 138, 152, 2], [-26, -14.3, 136, 154, -1, 0.5], 'Up, out, and over 3 m of deck'),
    G('back-east', 'Over the East Deck', 1200, [-3, 2.5, 138, 152, 2], [4.3, 18, 136, 154, -1, 0.5], 'The same on the other side'),
  ],
  'titan-mega': [
    G('titan', 'The Titan Gap', 2000, [190, 206, -159, -148.5], [190, 206, -133.3, -99], '16 m to the knuckle'),
    G('titan-long', 'Past the Knuckle', 3500, [190, 206, -159, -148.5], [190, 206, -117, -84], 'The same gap, 30 m'),
    G('rail', 'For the Brave', 1500, [190, 206, -222, -176, 3], [190.6, 191.8, -208.5, -179.5, 3], 'Onto the rail down the side of the roll-in', { grind: true }),
    G('tower', 'The Long Drop', 2000, [189.5, 206.5, -222.5, -200, 18], [170, 222, -235, -170, -1, 0.5], 'Over the side near the top'),
    G('back', 'Titan Escape', 3000, [190, 206, -84, -70, 6], [180, 216, -71.5, -40, -1, 1], 'Over the nine-meter quarter and its deck'),
  ],
  fogline: [
    G('table', 'Terrace Table', 800, [-18, -13.8, -9, -2], [-11.2, -3, -9, -2], 'The funbox in the park', { back: true }),
    G('steps', 'Terrace Steps', 700, [3.5, 8.7, 8.5, 14.5, 1], [10, 24, 6, 17, -1, 0.5], 'The steps in the park, all four'),
    G('second', 'Second Street Air', 1200, [38, 52, -114, -96], [34, 56, -84, -40], 'Fogline Avenue, where Second Street crosses'),
    G('fourth', 'Fourth Street Air', 1200, [38, 52, 26, 44], [34, 56, 56, 104], 'Fogline Avenue, one block below the park'),
    G('fifth', 'Fifth Street Air', 1200, [38, 52, 96, 114], [34, 56, 126, 170], 'The next block down'),
    G('sixth', 'Sixth Street Air', 1500, [38, 52, 166, 184], [34, 56, 194, 232], 'The last crossing before the water'),
    G('long-rail', 'The Long Rail', 1000, [-6, 6, 24, 60], [-1.9, 1.9, 42, 97.6, -12], 'Onto the handrail of the long stairs, from 4 m away', { grind: true, min: 4 }),
  ],
  dryfork: [
    G('table', 'Desert Table', 800, [-22, -17.8, -8, -1], [-15.2, -7, -8, -1], 'The funbox in the park', { back: true }),
    G('steps', 'Dry Steps', 700, [-5.7, -0.8, -14.5, -8.5, 1], [-22, -8, -17, -6, -1, 0.5], 'The steps in the park, all four'),
    G('wash', 'Into the Wash', 1200, [40, 130, -86, 106, -0.3], [50, 120, -86, 106, -9, -4.5], 'Off the edge of town, down to the river bed', { min: 12 }),
    G('out', 'High and Dry', 1500, [50, 120, -86, 106, -5, -0.4], [40, 130, -86, 106, -0.2, 1], 'Up the bank and out of the river'),
    G('weir', 'The Last Step', 1500, [60, 130, 96, 112, -7, -5], [60, 130, 117, 150, -9, -6], 'Where the river drops away for the last time'),
  ],
  lanternward: [
    G('porch', 'Off the Porch', 600, [-51.5, -38.5, -246.9, -237.1, 15.6], [-64, -26, -250, -222, 14, 15.4], 'Off the floor of the shrine, down in its yard', { min: 2.5 }),
    G('landing', 'Over the First Landing', 800, [-48.6, -41.4, -214, -201.4], [-48.6, -41.4, -196.9, -184], 'The long steps, from the first flight to the second', { min: 5 }),
    G('landing-two', 'Over the Second Landing', 1000, [-48.6, -41.4, -199, -186], [-48.6, -41.4, -181.4, -166], 'The same one flight lower, and faster', { min: 5 }),
    G('gate', 'Through the Gate', 1800, [-48.6, -41.4, -182, -165.5], [-48.6, -41.4, -161.5, -130], 'In the air under the red gate at the foot of the steps', { min: 10 }),
    G('handrail', 'Hold the Handrail', 1000, [-48.6, -41.4, -226, -180], [-45.3, -44.7, -213, -168.6, 0.8], 'Onto the rail in the middle of the steps', { grind: true, min: 2 }),
    G('canal', 'Into the Canal', 1200, [-235, 240, 88, 136, -0.3], [-235, 240, 98, 126, -4.6, -2.5], 'Off the edge, down to the floor', { min: 7 }),
    G('canal-out', 'Dry Feet', 1500, [-235, 240, 98, 126, -4.4, -0.4], [-235, 240, 88, 136, -0.2, 1], 'Up the bank and out of the canal'),
  ],
};
export const GAP_MAPS = Object.keys(GAPS);
/** The maps that stand in one city: you can ride from one to the next */
export const CITY_GAPS = GAP_MAPS.filter((m) => !['fogline', 'dryfork', 'lanternward'].includes(m));
export const gapTotal = () => GAP_MAPS.reduce((n, m) => n + GAPS[m].length, 0);
const within = (z, p, pad = 0) => p.x >= z[0] - pad && p.x <= z[1] + pad && p.z >= z[2] - pad && p.z <= z[3] + pad && (z[4] == null || p.y >= z[4] - 0.05) && (z[5] == null || p.y <= z[5] + 0.05);
/** The gaps of these maps that a flight from a to b clears. grind: you came down in a grind. -> [{ map, id, name, points }] */
export function cleared(maps, a, b, grind = false) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), out = [];
  for (const map of maps) for (const q of GAPS[map] || []) if ((!q.grind || grind) && d >= (q.min || 0) && ((within(q.from, a) && within(q.to, b)) || (q.back && within(q.to, a) && within(q.from, b)))) out.push({ map, id: q.id, name: q.name, points: q.points });
  return out;
}
export const gapAt = (map, id) => (GAPS[map] || []).find((q) => q.id === id) || null;
/** What is found, from progress { map: [ids] }: only gaps there are. -> { found, total, at(map): [ids], next(map): the first one missing } */
export function standing(got = {}) {
  const at = (map) => { const have = Array.isArray(got[map]) ? got[map] : []; return (GAPS[map] || []).filter((q) => have.includes(q.id)).map((q) => q.id); };
  return { at, found: GAP_MAPS.reduce((n, m) => n + at(m).length, 0), total: gapTotal(), next: (map) => { const have = at(map); return (GAPS[map] || []).find((q) => !have.includes(q.id)) || null; } };
}
/** One book out of two (another device's): every gap either has */
export function joined(a = {}, b = {}) { const A = standing(a), B = standing(b), out = {}; for (const m of GAP_MAPS) { const ids = GAPS[m].map((q) => q.id).filter((id) => A.at(m).includes(id) || B.at(m).includes(id)); if (ids.length) out[m] = ids; } return out; }
/** Points of the flight: a parabola through both ends with its top where the ride had it. l: LINES entry. -> [[x, y, z]] */
export function arcOf([x0, y0, z0, x1, y1, z1, top], n = 15) {
  const t = Math.max(top, y0, y1) + 0.25, a = Math.sqrt(t - y0 + 0.01), b = Math.sqrt(t - y1 + 0.01), k = a / (a + b), out = [];
  for (let i = 0; i < n; i++) { const u = i / (n - 1), e = u < k ? (k - u) / k : (u - k) / (1 - k), low = u < k ? y0 : y1; out.push([x0 + (x1 - x0) * u, t - (t - low) * e * e + 0.3, z0 + (z1 - z0) * u]); }
  return out;
}
