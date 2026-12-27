// Kickline story, Chapter Three: One Push. The whole line, end to end, with all five on it. Same rules for the
// words as chapter1.js; put together in book.js.
const L = (who, text) => ({ who, text });

export const CAST3 = {
  gerald: { name: 'Gerald', color: '#8f93a8', at: [-192.4, -57.6], yaw: 0, voice: 880, role: 'A pigeon', bird: true, hidden: true, idle: [] },
};

// the five and Pim, waiting at the foot of the Skyway at five in the morning
const DAWN = { dess: [-63, -49], marlow: [-66, -48.5], wen: [-69, -49.5], vale: [-73, -50], finch: [-60, -48], pim: [-57, -46.5] };

export const CHAPTER3 = {
  id: 'ch3', number: 'Three', title: 'One Push',
  shots: [
    { a: [120, 58, -236], b: [92, 66, -226], la: [20, 0, -40], lb: [0, 0, -20], text: 'Two halves, skated. By two people, twenty years apart, going opposite ways.', dur: 5.4, title: '<small>Kickline</small>Story mode' },
    { a: [150, 7, 20], b: [150, 5, 27], la: [150, -1, 70], lb: [150, -1, 80], text: 'The whole line was always meant to be one push. Skyway to Titan. No stopping.', dur: 5.2 },
    { a: [-48.6, 2, 8.4], b: [-47, 1.75, 9.8], la: [-43.4, 1.2, 13.2], lb: [-43, 1.25, 13.4], text: 'Dess bought an alarm clock. Nobody has ever been so frightened of an alarm clock.', dur: 5.2, title: '<small>Chapter Three</small>One Push', at: 'harbor-plaza' },
  ],
  ending: {
    place: { dess: [193.5, -164.2, 0], finch: [194.85, -164.2, 0], marlow: [196.2, -164.2, 0], wen: [197.55, -164.2, 0], vale: [198.9, -164.2, 0], ines: [200.25, -164.2, 0], pim: [195.4, -159.6, Math.PI] },
    shots: [
      { a: [197.5, 7.4, -149.5], b: [197.5, 5.6, -151.4], la: [197.5, 1.2, -164], lb: [197.5, 1.2, -164], you: [201.6, -164.2, 0], text: 'Skyway to Titan, in {time}. One push. No stopping.', dur: 6 },
      { a: [199.2, 1.8, -158.4], b: [198.2, 1.7, -158.6], la: [195.6, 1.3, -160.6], lb: [195.6, 1.3, -160.4], text: 'Pim checked the camera. The battery had died at the plaza. Nobody minded.', dur: 6.5 },
      { a: [-236, 92, 238], b: [-196, 70, 196], la: [0, 0, 0], lb: [10, 0, -10], text: 'Five friends drew a single line across a whole city. It took six to skate it.', dur: 8, title: '<small>The end</small>Of the line' },
    ],
    card: 'The Kickline deck is in your Locker. The whole line is yours now: skate it again from the map whenever you like.',
  },
  missions: [
    {
      id: 'with-an-arrow', name: 'With an Arrow', giver: 'dess', xp: 260,
      intro: [L('dess', 'Tomorrow. Five in the morning. The whole line, in one go, starting at the Skyway. The SKYWAY.'), L('dess', 'I want an arrow on every corner between here and the ramp. Big ones. I\'m not doing another twenty years over punctuation.'), L('pim', 'Can the arrows have little faces?'), L('dess', 'No.')],
      stages: [
        { type: 'get', items: [[-46, -40], [-20, -40], [42, -40], [42, 4], [42, 40], [42, 66]], r: 2.8, time: 60, text: 'Paint an arrow on every corner', done: [L('pim', 'I gave one of them a face. Don\'t tell Dess.')] },
        { type: 'talk', who: 'wen', text: 'Tell Wen: five in the morning', lines: [L('wen', 'Five in the morning is when I start the dough. So I will be late, and you will be grateful.'), L('wen', 'Marlow says no, by the way. Marlow says it\'s the knee. It isn\'t the knee.')] },
        { type: 'talk', who: 'marlow', text: 'Ask Marlow about the knee' },
      ],
      outro: [L('marlow', 'It\'s not the knee. It\'s that I\'m sixty-one, and the last time I tried this I was somebody else.'), L('marlow', 'Remind me what it looks like. Then ask me again.')],
    },
    {
      id: 'not-the-knee', name: 'Not the Knee', giver: 'marlow', xp: 300,
      intro: [L('marlow', 'One line, all the way round my pools. Don\'t make it clever. Make it long.'), L('marlow', 'I\'ll sit here and pretend I\'m not counting.')],
      stages: [
        { type: 'line', count: 4, zone: 'moon-bowl', text: 'Bank a 4-trick line at the Moon Pools', tip: 'storyLine', done: [L('marlow', 'Four. Not that I was counting. Now one off the ground, for the wrench.')] },
        { type: 'air', h: 1.2, n: 1, zone: 'moon-bowl', text: 'One 1.2 m air at the pools', tip: 'storyPool' },
        { type: 'talk', who: 'marlow', text: 'Ask Marlow again' },
      ],
      outro: [L('marlow', 'Hm. My knee just moved on its own. I think it\'s volunteering.'), L('marlow', 'Fine. Five o\'clock. Somebody will have to carry my breathing.'), L('marlow', 'Odette wants you, out west. Something about a guide. I didn\'t ask. You don\'t ask, with Odette.')],
    },
    {
      id: 'gerald', name: 'As the Pigeon Flies', giver: 'odette', xp: 320, gear: 'shoes-gerald',
      intro: [L('odette', 'You\'ll want somebody who knows every street in this city, dear. That\'s Gerald.'), L('odette', 'But Gerald only guides people who can keep up. It\'s a matter of professional pride.'), L('odette', 'To the plaza, the pair of you. I should warn you, he cheats. He flies.')],
      stages: [
        { type: 'race', start: { x: -166, z: -70.5, yaw: 0 }, pts: [[-160, -46, 7], [-120, -40, 7], [-83, -40, 7], [-46, -40, 7], [-39, -8, 7]], rival: { who: 'gerald', v: 7.0 }, text: 'Beat Gerald to the plaza' },
      ],
      outro: [L('odette', 'You won? Oh, he\'ll be unbearable. No, he won\'t. He\'s asleep.'), L('odette', 'He\'ll be at the Skyway at five. He\'s never late. He doesn\'t own a clock, and that\'s the secret, dear.')],
    },
    {
      id: 'keep-it-clear', name: 'Keep It Clear', giver: 'bix', xp: 320,
      intro: [L('bix', 'The line goes straight past the Superpipe, and that crowd stops for nobody. Unless it\'s in the book.'), L('bix', 'So go and put it in the book. Then ride up the Spillway and check it\'s clear, end to end. I\'ll hold the pen.')],
      stages: [
        { type: 'gates', pts: [[42, 128, 7], [42, 108, 7], [62, 106, 7], [80, 98, 7], [122, 94, 8], [168, 96, 8], [181, 98, 7]], time: 48, slip: 4, text: 'Get to the Superpipe', note: 'A slam costs you 4 seconds' },
        { type: 'score', n: 5000, zone: 'superpipe', text: 'Bank 5,000 points in the Superpipe', tip: 'storyPool', done: [L('bix', 'It\'s in the book. "Five a.m., everybody move." They\'ll move.')] },
        { type: 'gates', pts: [[166, 112, 8], [150, 108, 7], [150, 66, 8], [150, 24, 7]], time: 45, slip: 4, text: 'Ride the Spillway, end to end', note: 'A slam costs you 4 seconds' },
      ],
      outro: [L('bix', 'Clear all the way up. That\'s the last bit of the line that wasn\'t.'), L('bix', 'Ines was asking for you, by the way. Tried to sound casual. Wasn\'t.')],
    },
    {
      id: 'eyes-closed', name: 'Eyes Closed', giver: 'ines', xp: 380, gear: 'wheels-arrow',
      intro: [L('ines', 'Hi. So. Tomorrow ends at the Titan, and everyone keeps saying "the Titan" like it\'s a bus stop.'), L('ines', 'I\'ve never gone down it. I\'m the fastest person in this city, and I\'ve never gone down it. Nobody knows. Now you know.'), L('ines', 'Could I just, sort of, go behind you? If you go straight, I\'ll go straight. That\'s all I need.')],
      stages: [
        { type: 'gates', start: { x: 198, z: -219, yaw: 0 }, pts: [[198, -195, 7, 17], [198, -164, 7, 1], [198, -141, 9, 6], [198, -114, 8, 3]], with: [['ines', 0]], text: 'Take Ines down the Titan', note: 'Go straight, and she\'ll go straight' },
        { type: 'talk', who: 'ines', place: { ines: [186.8, -100] }, text: 'Check on Ines' },
      ],
      outro: [L('ines', 'I DID IT! I DID IT! I had my eyes closed the WHOLE way!'), L('ines', 'Was it good? Was I good? Don\'t tell me. Tell me tomorrow. Tomorrow!')],
    },
    {
      id: 'five-am', name: 'Five A.M.', giver: 'dess', xp: 200, meet: DAWN, place: DAWN,
      intro: [L('dess', 'You came. It\'s four minutes to. Marlow\'s here, Wen\'s here with flour on, Vale\'s here.'), L('dess', 'I can\'t see Finch. I\'m not looking. You look.')],
      stages: [
        { type: 'talk', who: 'finch', text: 'Find Finch' },
      ],
      outro: [L('finch', 'I\'ve been here since three. I didn\'t want to be the one who was late.'), L('dess', '...'), L('dess', 'I\'ve been here since two.'), L('finch', 'There\'s an arrow on the road with a face on it.'), L('pim', 'Nobody knows how that got there. Rolling!')],
    },
    {
      id: 'one-push', name: 'One Push', giver: 'dess', xp: 1000, gear: 'deck-kickline', finale: true, meet: DAWN,
      place: { ...DAWN, wen: [57.5, 72.6], marlow: [-34, 3], finch: [-60, -48], pim: [-20, 5] },
      intro: [L('dess', 'Top of the Skyway. Through the plaza, round Wen\'s ramp, up the Spillway, and on to the Titan.'), L('dess', 'You go in front. You\'re the only one of us who has done both halves. We\'ll be right behind you.'), L('finch', 'All of us.'), L('dess', 'One push. No stopping. Bend your knees.')],
      stages: [
        { type: 'gates', start: { x: -60, z: -204, yaw: 0 }, with: [['dess', 0], ['finch', 0], ['vale', 0], ['ines', 0], ['marlow', 5], ['wen', 10], ['gerald', 0]],
          pts: [[-60, -157, 8], [-54, -112, 7], [-53, -70, 6], [-46, -40, 7], [-39, -10, 7], [-16, 0, 7], [14, 1, 7], [32, 16, 7], [42, 30, 7], [42, 66, 7], [60, 90, 5], [62, 105, 6], [78, 99, 7], [118, 91, 8], [150, 108, 7], [150, 66, 8], [150, 24, 7], [160, 2, 7], [161, -20, 7], [176, -25, 7], [178, -78, 9], [187, -156, 7]],
          time: 115, slip: 2, text: 'Skate the whole line', note: 'Skyway to Titan, one push' },
      ],
      outro: [],
      cheer: { pim: 'EVERYBODY IS IN THE SHOT!', wen: 'Wait for me!', marlow: 'Breathe! I\'m coming!' },
    },
  ],
  jobs: [
    { id: 'job-wholeline', job: true, name: 'The Whole Line', giver: 'finch', after: 'one-push', xp: 300, ask: 'Again? Good. I hoped you\'d say again. Skyway to Titan. This time somebody\'s keeping time, and it\'s me.',
      stages: [{ type: 'gates', start: { x: -60, z: -204, yaw: 0 }, pts: [[-60, -157, 8], [-54, -112, 7], [-53, -70, 6], [-46, -40, 7], [-39, -10, 7], [-16, 0, 7], [14, 1, 7], [32, 16, 7], [42, 30, 7], [42, 66, 7], [60, 90, 5], [62, 105, 6], [78, 99, 7], [118, 91, 8], [150, 108, 7], [150, 66, 8], [150, 24, 7], [160, 2, 7], [161, -20, 7], [176, -25, 7], [178, -78, 9], [187, -156, 7]], time: 115, slip: 2, text: 'The whole line, against the clock', note: 'Skyway to Titan, one push' }], medals: [80, 95, 115], win: 'One push. I\'ll never get tired of that.' },
    { id: 'job-gerald', job: true, name: 'Rematch: Gerald', giver: 'odette', after: 'gerald', xp: 200, ask: 'He\'s been practising. He won\'t admit it, but he\'s been practising. All the way round to the Moon Pools this time, dear.',
      stages: [{ type: 'race', start: { x: -166, z: -72, yaw: 0 }, pts: [[-160, -46, 7], [-120, -40, 7], [-86, -36, 7], [-83, 0, 7], [-83, 36, 7], [-92, 62, 7]], rival: { who: 'gerald', v: 7.4 }, text: 'Beat Gerald to the Moon Pools' }], medals: [26, 28.5, 31], win: 'He says the wind was wrong. There was no wind, dear.' },
    { id: 'job-everything', job: true, name: 'Clip: The Lot', giver: 'pim', after: 'with-an-arrow', xp: 220, ask: 'New battery! NEW BATTERY! Give me everything. A flip, a grind, a manual and a 360. Two minutes. Anywhere. Go!',
      stages: [{ type: 'trick', list: ['@flip', '@rail', 'Manual', '360'], time: 120, text: 'A flip, a grind, a manual and a 360', tip: 'storySpin' }], medals: [40, 75, 120], win: 'That\'s the whole video. That\'s the VIDEO.' },
    { id: 'job-ledger', job: true, name: 'In the Book: Ten Thousand', giver: 'bix', after: 'keep-it-clear', xp: 260, ask: 'There\'s a page with one number at the top and nothing under it. Ten thousand points in the yard, two and a half minutes. Fill my page.',
      stages: [{ type: 'score', n: 10000, zone: 'vert-yard', time: 150, text: 'Bank 10,000 points at the Vert Yard' }], medals: [70, 110, 150], win: 'I\'ve had to start a new book.' },
    { id: 'job-nobrakes', job: true, name: 'No Brakes', giver: 'ines', after: 'eyes-closed', xp: 220, ask: 'I want to do it with my eyes OPEN. You first. As fast as it goes. I\'ll time it, because timing is not the same as looking down.',
      stages: [{ type: 'gates', start: { x: 198, z: -219, yaw: 0 }, pts: [[198, -195, 7, 17], [198, -164, 7, 1], [198, -141, 9, 6], [198, -114, 8, 3]], time: 20, text: 'Down the Titan, flat out' }], medals: [6.8, 7.6, 20], win: 'My turn. My turn! Okay. In a minute.' },
  ],
};

export const GEAR3 = [
  { id: 'shoes-gerald', slot: 'shoes', name: 'Pigeon Toes', color: '#ff8f7a', how: 'Finish "As the Pigeon Flies" in the story' },
  { id: 'wheels-arrow', slot: 'wheels', name: 'Arrows', color: '#c8ff2e', glow: 0.5, how: 'Finish "Eyes Closed" in the story' },
  { id: 'deck-kickline', slot: 'deck', name: 'The Kickline', color: '#ff5a36', pattern: 'stripes', glow: 0.35, how: 'Finish Chapter Three' },
  { id: 'hoodie-six', slot: 'hoodie', name: 'The Sixth Name', color: '#f4efe0', glow: 0.1, how: 'Finish every side job in Chapter Three' },
];
