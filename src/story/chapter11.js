// Kickline story, Chapter Eleven: High Water. There was an eighty-second stop on the 24 once, with a line through it: Dry Fork,
// two hours into the desert, where a concrete river has been dry for twenty-two years and somebody still reads the gauge at six
// every morning. The first chapter in a third town (towns.js), and the first with water in it (river.js): you ride in front of
// it. Same rules for the words as chapter1.js; put together in book.js.
import { DRY, riverX, riverD } from '../drytown.js';
import { BEV_DRY, COACH, bankAt } from './towns.js';

const L = (who, text) => ({ who, text });
const TOWN = 'dryfork', toE = Math.PI / 2, toW = -Math.PI / 2, one = (v) => +v.toFixed(1);
// in the river, `off` m to the side of its middle; on top of the bank, `back` m from the edge (side: 1 the east one)
const R = (z, off = 0, r = 5) => [one(riverX(z) + off), z, r], on = (z, side = -1, back = 1.8) => [...bankAt(z, side, back), side < 0 ? toE : toW];
const ODELL = on(72, -1, 3), SOL = [one(riverX(34) - 2), 34, Math.PI], JUNO = on(44, -1, 2.2), TEO = on(38.5, -1, 2.6);
const HEAD = { x: one(riverX(-226)), z: -226, yaw: Math.atan2(riverX(-215) - riverX(-226), 11) }, FOOT = { x: one(riverX(222)), z: 222, yaw: Math.PI + Math.atan2(riverX(222) - riverX(211), 11) };
// the whole river, top to bottom: round its ledges, under its four bridges, to the wheel at Agave Street
const DOWN = [R(-196), R(-160, 4), R(-116), R(-80, -4), R(-44), R(-4, -1), R(40), R(88, 3), R(122), R(150, -3), R(186, -3), R(222, 0, 6)];
// one way up and one way down: the freeway nobody finished
const { spur: P } = DRY, UP = 6.5, deck = (x) => [x, P.z, 5, UP + 1];
// everybody along the banks, to see it come
const ALONG = { dess: on(-176, -1), ines: on(-108, 1), marlow: on(-72, -1), wen: on(-22, 1), juno: on(30, -1), teo: on(24, -1), pim: on(90, 1), lou: on(114, -1), odell: ODELL, sol: on(222, -1, 1.7) };
// ...and at the gauge afterward
const BANK = { odell: ODELL, sol: on(75, -1, 2.4), teo: on(77.4, -1, 2), juno: on(79.4, -1, 1.5), dess: on(82, -1, 2.2), marlow: on(84.2, -1, 1.7), wen: on(86.6, -1, 2.3), ines: on(88.8, -1, 1.6), lou: on(91.2, -1, 2.2), pim: on(93.4, -1, 1.7), bev: on(95.8, -1, 2.2) };
const G = ODELL;

export const CAST11 = {
  odell: { name: 'Odell', color: '#7fd6e8', at: ODELL, yaw: ODELL[2], voice: 170, role: 'Reads the river', hidden: true, there: { dryfork: [[null, ODELL, ODELL[2]]] },
    look: { deck: '#7fd6e8', hoodie: '#c9b48a', pants: '#6b5a44', hat: '#e8dcc0', shoes: '#4a3626', skin: '#a8714e', hair: '#d9d4c8', beard: true, glasses: true, brow: 0.05 },
    idle: ['Zero.', 'I like to be here at six. The river wouldn\'t know what to do.', 'Eight thousand pages. I only use the one pencil.', 'You learn a lot about nothing, if you write it down.'] },
  sol: { name: 'Sol', color: '#ffb347', at: SOL, yaw: SOL[2], voice: 330, role: 'The only board in Dry Fork', hidden: true, there: { dryfork: [[null, SOL, SOL[2]]] },
    look: { deck: '#ffb347', hoodie: '#d8572a', pants: '#2f3a44', hat: '#2f3a44', shoes: '#f4f1e8', skin: '#8f5b3d', hair: '#1d1512', long: true, brow: -0.02 },
    idle: ['Four hundred and fifty meters. Swept.', 'It\'s the longest pool in the world, and nobody ever filled it.', 'Sand is just a slam that hasn\'t happened yet.', 'I had a wax once. It melted.'] },
  bev: { there: { dryfork: [[null, BEV_DRY, BEV_DRY[2]]] } },
  bus24: { there: { dryfork: [[null, [COACH.x, COACH.z], COACH.yaw]] } },
  juno: { there: { dryfork: [['three-zeros', JUNO, JUNO[2]]] } },
  teo: { there: { dryfork: [['three-zeros', TEO, TEO[2]]] } },
};

export const CHAPTER11 = {
  id: 'ch11', number: 'Eleven', title: 'High Water', ink: '#7fd6e8',
  shots: [
    { a: [-44.5, 2.3, -37.2], b: [-43, 2.1, -37.6], la: [-31, 1.5, -43], lb: [-31, 1.5, -43], text: 'The 24 has eighty-one stops. Bev can say them backward. It\'s how Bev gets to sleep.', dur: 6.4, mood: 'golden', title: '<small>Kickline</small>Story mode' },
    { a: [-41.6, 1.7, -42.6], b: [-41.2, 1.62, -42.7], la: [-36.4, 1.4, -45], lb: [-36.4, 1.4, -45], text: 'On Tuesday the depot threw out a box of old paper. There was an eighty-second.', dur: 6.4, title: '<small>Chapter Eleven</small>High Water' },
  ],
  ending: {
    place: BANK,
    shots: [
      { a: [one(riverX(258) + 6), 1.6, 258], b: [one(riverX(257) + 4), 2.2, 256.5], la: [riverX(240) - 5, -0.6, 240], lb: [riverX(240) - 7, -0.2, 240], you: [...on(224.6, -1, 1.7)], place: { ...BANK, sol: ALONG.sol }, water: 2.3, text: '{time}, top to bottom, with a river behind you. It took two of you to turn the wheel. The grate went up, and the water went under it, and on.', dur: 8, mood: 'golden' },
      { a: [G[0] - 3.4, 2.1, 69.4], b: [G[0] - 3, 1.95, 69.8], la: [G[0] + 3, 0.7, 75], lb: [G[0] + 3, 0.7, 75], you: [...on(98.2, -1, 1.7)], place: BANK, water: 2.9, text: 'Odell had the book open, and the pencil out, and didn\'t write anything for a long time.', dur: 7.5, mood: 'golden' },
      { a: [one(riverX(104) - 9), 2.5, 104], b: [one(riverX(103) - 10), 2.2, 102.5], la: [G[0] + 1.6, 0.3, 82], lb: [G[0] + 1.6, 0.4, 82], you: [...on(98.2, -1, 1.7)], water: 2.9, bow: 1, text: 'Nobody else said anything either. Juno had the boots on, and stood exactly as near as you\'re allowed.', dur: 7.5, mood: 'golden' },
      { a: [G[0] - 2.6, 2.05, 69.6], b: [G[0] - 2.3, 1.9, 69.9], la: [G[0] + 3, 0.35, 73.6], lb: [G[0] + 3, 0.35, 73.6], you: [...on(98.2, -1, 1.7)], place: { odell: ODELL }, text: 'By six the next morning it was gone. Odell looked at the gauge. Odell looked at the page. Then, very neatly, Odell wrote: "Yes."', dur: 9, title: '<small>Six o\'clock</small>High Water', mood: 'day' },
    ],
    card: 'The High Water deck is in your Locker. Teo can open the gate at the top, if you want to be chased again.',
  },
  missions: [
    {
      id: 'end-of-the-line', name: 'End of the Line', giver: 'bev', xp: 340, off: true,
      intro: [L('bev', 'Come here. Look at this. It\'s the first timetable they ever printed for the 24. Somebody was going to put it in a BIN.'), L('bev', 'Harbor Plaza, eighty-one. I know that one. And then under it, look. Eighty-two. Somebody\'s put a line through it.'), L('bev', '"Dry Fork." Thirty years I\'ve been turning round one stop early, and nobody SAID.')],
      stages: [
        { type: 'talk', who: 'teo', text: 'Ask Teo about Dry Fork', lines: [L('teo', 'Dry Fork? It\'s on the pump. In brass. DRY FORK WATER COMPANY. I polish it.'), L('teo', 'That\'s where the water used to come from. Before the big pipe. Every line I ever washed off this city, I washed off with that river.'), L('teo', 'I never thought to ask if it had any left.')] },
        { type: 'talk', who: 'bev', text: 'Tell Bev what it says on the pump' },
      ],
      outro: [L('bev', 'A river! With a stop! And it\'s been sat there all this time, with a line through it.'), L('bev', 'Two hours. Dead straight. There isn\'t a corner in it. I\'ll have to talk to somebody.'), L('bev', 'Sit at the front. If I start saying the stops, say them with me.')],
    },
    {
      id: 'nothing-to-report', name: 'Nothing to Report', town: TOWN, giver: 'odell', xp: 360, gear: 'hat-zero',
      intro: [L('odell', 'Is that a BUS? We had one of those. It went away the same summer the river did.'), L('odell', 'Odell. That\'s the gauge, and this is the book. Every morning at six I read the one and write it in the other. Look.'), L('odell', 'Zero. Zero. Zero. Zero. Twenty-two years of it. It\'s very restful, once you stop expecting anything.'), L('odell', 'You\'ve got one of those boards. There\'s another one of you, down there, with a broom. I don\'t see it. It\'s not allowed. Go and say I didn\'t see it.')],
      stages: [{ type: 'talk', who: 'sol', text: 'Drop into the river, and find the broom', note: 'Roll in over the edge. The bank does the rest' }],
      outro: [L('sol', 'Odell didn\'t see me? That\'s nice. Odell didn\'t see me yesterday, either. Odell left me a sandwich.'), L('sol', 'Sol. I\'ve got the only board in Dry Fork, and four hundred and fifty meters of pool, and nobody to say "after you" to.'), L('sol', 'I sweep it. Every Sunday, end to end. It\'s only sand. But at seven meters deep, you really don\'t want to meet any.')],
    },
    {
      id: 'sunday-sweeping', name: 'After You', town: TOWN, giver: 'sol', xp: 380, gear: 'wheels-gravel',
      intro: [L('sol', 'I\'ve timed myself down it eleven hundred times. I always win. I always come last, too.'), L('sol', 'From the top. Bank to bank, to where I left the broom. Don\'t steer round the corners. Go UP them.'), L('sol', 'After you. ... I\'ve been waiting to say that since I was nine.')],
      stages: [{ type: 'race', start: HEAD, pts: [R(-196), R(-164, 6), R(-116, 6), R(-80, -6), R(-44, 2), R(-12, -5), R(28, 0, 6)], way: [[HEAD.x, HEAD.z], [riverX(-196), -196], [riverX(-180) + 2, -180], [riverX(-168) + 4, -168], [riverX(-150) + 2, -150], ...[-130, -110, -90, -70, -50, -30, -10, 10, 28].map((z) => [riverX(z), z])], rival: { who: 'sol', v: 6.9 }, text: 'Beat Sol down the river' }],
      outro: [L('sol', 'I LOST! Did you see that? I lost! To a PERSON!'), L('sol', 'That\'s the best thing that\'s happened down here since the shopping cart.'), L('sol', 'Go up and tell Odell. You can say it was a leaf.')],
    },
    {
      id: 'three-zeros', name: 'Three Zeros', town: TOWN, giver: 'odell', xp: 400, gear: 'shoes-rainboot',
      intro: [L('odell', 'A leaf. Going quite fast. I\'ll put it in the remarks.'), L('odell', 'There are three more gauges. One at the top, one at the bottom, and one on the Old Spur, from when that was going to be a road. My knees gave up on them. The book has gaps in it.'), L('odell', 'Would you? You only have to look. If it says zero, it\'s zero. I know what it\'ll say. I\'d just like somebody to have looked.')],
      stages: [
        { type: 'get', items: [R(-214).slice(0, 2), R(212, -2).slice(0, 2), [100, P.z, UP]], r: 3, text: 'Read the other three gauges', note: 'Top of the river, bottom of the river, and up on the Old Spur, off Ocotillo Avenue' },
        { type: 'talk', who: 'odell', text: 'Tell Odell what they say' },
      ],
      outro: [L('odell', 'Bottom, zero. Spur, zero, and a nest. And the top ... what do you mean, damp?'), L('odell', 'Damp isn\'t a number. I haven\'t got a column for damp.'), L('odell', 'It came once. Twenty-two years ago, in the night. Two in the morning, up to the third mark, and gone by five. I came down at six, and the banks were wet. I\'d slept through it.'), L('odell', 'The only river I was ever going to have. And I wrote "zero". Because by then, you see, it was.')],
    },
    {
      id: 'smells-like-it', name: 'It Smells Like It', town: TOWN, giver: 'juno', xp: 400, gear: 'hoodie-monsoon', rain: 0.12, cheer: { juno: 'My BOOTS are ON!' },
      intro: [L('juno', 'We came on the bus! I brought my BOOTS! Bev said it\'s a desert, and I said, you never KNOW!'), L('juno', 'Smell it. SMELL it. That\'s not dust. That\'s RAIN. It smells like a penny!'), L('teo', 'It\'s up on the hills already. It won\'t fall here, much. It\'ll fall there, all of it at once. And then it\'ll come and find the lowest place.'), L('juno', 'That\'s HERE! You\'re going to have to do it NOW! Do a big one! For the river! So it knows somebody was IN it!')],
      stages: [
        { type: 'line', count: 3, zone: 'dry-river', text: 'Three tricks in one line, down in the river', tip: 'storyLine' },
        { type: 'talk', who: 'teo', text: 'Ask Teo how long you have' },
      ],
      outro: [L('teo', 'Hear that? No. That\'s it. No birds.'), L('teo', 'I\'ve pushed water about for thirty years. Thirty liters at a time. That up there is not thirty liters.'), L('teo', 'There\'s people down along that river. There always are. It\'s been the safest place in town for twenty-two years. Go and find Sol.')],
    },
    {
      id: 'somebody-has-to-say', name: 'Somebody Has to Say', town: TOWN, giver: 'sol', xp: 420, rain: 0.4,
      intro: [L('sol', 'My broom\'s wet. My broom has never been wet.'), L('sol', 'There\'s the two who paint under Creosote Street. There\'s the couch club. There\'s the man who practices the trombone, because of the echo.'), L('sol', 'I\'ll clear the floor. You do the doors, all the way round to Odell. Knock, shout, don\'t stop to explain. "Water" is enough. Nobody here has said it for so long, they\'ll come out just to hear it.')],
      stages: [
        { type: 'gates', start: { x: one(riverX(-214) + DRY.levee), z: -214, yaw: Math.atan2(riverX(-196) - riverX(-214), 18) }, pts: [[one(riverX(-180) + DRY.levee), -180, 5], [one(riverX(-140) + DRY.levee), -140, 5.5], [one(riverX(-140) - DRY.levee), -140, 5], [-52, -140, 5.5], [-52, -100, 5], [-52, -62, 5], [-52, -10, 5], [-52, 62, 5.5], [10, 62, 5], [one(riverX(62) - DRY.levee), 62, 6]], time: 90, slip: 3, text: 'Knock on every door on the way round', note: 'A slam costs you 3 seconds' },
        { type: 'talk', who: 'odell', text: 'Tell Odell' },
      ],
      outro: [L('odell', 'Water. Say it again.'), L('odell', 'I heard. I only wanted to hear it again.'), L('odell', 'There\'s a grate, at Agave Street. It\'s been down since the day they shut the river. If that gets there and it\'s shut, it\'ll go up Main Street instead, and sit in the shops.'), L('odell', 'It wants two people on the wheel. Sol\'s one. And I\'m ... I\'m going to be standing here. I\'m going to be AWAKE.')],
    },
    {
      id: 'high-water', name: 'High Water', town: TOWN, giver: 'odell', xp: 1200, gear: 'deck-highwater', finale: true, mood: 'dusk', rain: 0.8, hear: 24, place: ALONG,
      intro: [L('odell', 'Sol\'s gone down to the wheel. The streets are running already, you\'d never keep your feet. There\'s only one road in this town that goes straight there.'), L('bev', 'I\'ve been back for the others. They\'re all along the top. Nobody wanted to be told about it afterward.'), L('teo', 'It\'ll come round the top bend like a wall. Brown, and a lot of noise. It\'s not fast. It just doesn\'t get tired.'), L('odell', 'Then go down it. In front. Somebody ought to see that river from the inside, once, on the day.')],
      stages: [{ type: 'gates', start: HEAD, pts: DOWN, flood: { z0: -262, v: 6, near: 40, deep: 2.3 }, text: 'Stay in front of the river, all the way to Agave Street', note: 'Don\'t look round' }],
      outro: [],
      cheer: { dess: 'It\'s BEHIND you! Knees!', ines: 'Faster than ME! GO!', marlow: 'Weight! LEFT! Good!', wen: 'Do not stop for ANYTHING!', juno: 'It\'s got STICKS in it! GO GO GO!', odell: 'I SEE IT! I can SEE it!', pim: 'I\'m getting it! I\'m getting ALL of it!', lou: 'Mind the wet!', sol: 'The WHEEL! Get on the WHEEL!' },
    },
  ],
  jobs: [
    { id: 'job-broom', job: true, name: 'Both Sides', town: TOWN, giver: 'sol', after: 'sunday-sweeping', xp: 300, ask: 'You have to do the banks as well, or it all slides back down. Left, right, left, right. You be the broom. I\'ll be the one with the watch.',
      stages: [{ type: 'gates', start: { x: one(riverX(-92)), z: -92, yaw: Math.atan2(riverX(-80) - riverX(-92), 12) }, pts: [-78, -62, -46, -30, -14, 2, 18, 34, 50].map((z, i) => R(z, (i % 2 ? -1 : 1) * (z === -46 ? 7 : 8), 3.6)), time: 50, slip: 3, text: 'Sweep both banks, side to side', note: 'A slam costs you 3 seconds' }], medals: [24, 34, 50], win: 'Spotless. You missed a bit. I\'m joking. I\'ve never had anybody to joke with down here.' },
    { id: 'job-upstream', job: true, name: 'The Way the Fish Went', town: TOWN, giver: 'odell', after: 'nothing-to-report', xp: 320, ask: 'There were fish. They\'d go up it every spring, the hard way. I\'d like to know how long it took them. Bottom to top, if you would.',
      stages: [{ type: 'gates', start: FOOT, pts: [[200, 1], [174, 0], [140, -2], [96, 2], [50, 0], [28, 0], [-32, 1], [-76, 0], [-120, 0], [-152, 3], [-208, 0]].map(([z, off]) => R(z, off)), time: 100, slip: 3, text: 'The whole river, bottom to top', note: 'A slam costs you 3 seconds' }], medals: [46, 62, 100], win: 'I\'ve written it in the remarks. "One fish. Quick."' },
    { id: 'job-spur', job: true, name: 'Two Ramps and No Road', town: TOWN, giver: 'teo', after: 'three-zeros', xp: 300, ask: 'They built the on, and the off, and the bit in the middle, and then the money went. Somebody should use it. Once over, and don\'t look down.',
      stages: [{ type: 'gates', start: { x: -46, z: P.z, yaw: toE }, pts: [[-10, P.z, 5], ...[45, 80, 115, 150].map(deck), [214, P.z, 6]], time: 60, slip: 3, text: 'Over the Old Spur, one end to the other', note: 'A slam costs you 3 seconds' }], medals: [27, 36, 60], win: 'That\'s more traffic than it\'s had since it was built.' },
    { id: 'job-ledges', job: true, name: 'Things in a River', town: TOWN, giver: 'sol', after: 'smells-like-it', xp: 320, ask: 'I put all the ledges in myself. One a summer. A grind, a flip and a manual, before I\'ve finished my sandwich.',
      stages: [{ type: 'trick', list: ['@rail', '@flip', 'Manual'], zone: 'dry-river', time: 120, text: 'A grind, a flip and a manual, down in the river' }], medals: [35, 65, 120], win: 'That one took me all of August. The ledge, not the grind. The grind I never got.' },
    { id: 'job-topgate', job: true, name: 'The Top Gate', town: TOWN, giver: 'teo', after: 'high-water', xp: 400, ask: 'There\'s a gate at the top. Quite a big gate. Odell signed for it. If you wanted it to come after you again, a bit quicker this time, I could just happen to lean on it.',
      stages: [{ type: 'gates', start: HEAD, pts: DOWN, flood: { z0: -254, v: 6.8, near: 26, deep: 2.3 }, time: 80, text: 'Stay in front of the river again', note: 'It is quicker this time' }], medals: [48, 58, 80], win: 'Odell wants to know if we can do it at six tomorrow.' },
  ],
};

export const GEAR11 = [
  { id: 'hat-zero', slot: 'hat', name: 'Zero', color: '#e8dcc0', how: 'Finish "Nothing to Report" in the story' },
  { id: 'wheels-gravel', slot: 'wheels', name: 'Swept', color: '#ffb347', how: 'Finish "After You" in the story' },
  { id: 'shoes-rainboot', slot: 'shoes', name: 'Rain Boots', color: '#ffd23f', how: 'Finish "Three Zeros" in the story' },
  { id: 'hoodie-monsoon', slot: 'hoodie', name: 'Monsoon', color: '#4a6f8a', how: 'Finish "It Smells Like It" in the story' },
  { id: 'deck-highwater', slot: 'deck', name: 'High Water', color: '#7fd6e8', pattern: 'wave', how: 'Finish Chapter Eleven' },
  { id: 'hat-gauge', slot: 'hat', name: 'Third Mark', color: '#7fd6e8', how: 'Finish every side job in Chapter Eleven' },
];
