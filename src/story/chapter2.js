// Kickline story, Chapter Two: The Fifth Name. Where Finch went, why the five stopped talking, and the other
// half of the line. Same rules for the words as chapter1.js. The two chapters are put together in book.js.
const L = (who, text) => ({ who, text });

// New people, and where people move to as the story goes: `when` is [mission done, [x, z], yaw], the last one
// that applies wins; `hidden` people aren't in the city until one does.
export const CAST2 = {
  odette: { name: 'Odette', color: '#b7a4ff', at: [-194, -56], yaw: Math.PI / 2, voice: 300, role: 'Pigeons, mostly',
    look: { deck: '#b7a4ff', hoodie: '#6b6f8f', pants: '#3a3a46', hat: '#b7a4ff', shoes: '#5a4632', skin: '#c78f6c', hair: '#f1ece2', glasses: true, long: true },
    idle: ['That one\'s Gerald. Don\'t stare at Gerald.', 'They always come back. That\'s the whole trick with pigeons.', 'Mind the seed, dear.'] },
  bix: { name: 'Bix', color: '#ff7a5c', at: [8, 135], yaw: 0, voice: 230, role: 'Keeps the Vert Yard book',
    look: { deck: '#ff7a5c', hoodie: '#20242f', pants: '#8a8f7a', hat: '#ff7a5c', shoes: '#f2f2f2', skin: '#74492f', hair: '#120e0c', beard: true },
    idle: ['If it isn\'t in the book, it didn\'t happen.', 'Page forty is all slams. Good page.', 'Got a pen? Never mind. I\'ve got nine.'] },
  vale: { name: 'Vale', color: '#7fb2ff', at: [-73, -50], yaw: Math.PI / 2, voice: 380, role: 'The wave, not the bird', hidden: true, when: [['the-long-wait', [-73, -50], Math.PI / 2], ['the-wave', [181, -72], 0]],
    look: { deck: '#7fb2ff', hoodie: '#23395d', pants: '#d8d3c6', hat: '#7fb2ff', shoes: '#ffffff', skin: '#c98f68', hair: '#5a2a1c', long: true, brow: -0.1 },
    idle: ['Twenty years. They still haven\'t fixed that crack.', 'Ines gets the speed from me. The manners are a mystery.', 'I only came for the weekend. I packed for a month.'] },
  finch: { look: { deck: '#f4efe0', hoodie: '#4a5270', pants: '#2a2e40', hat: '#f4efe0', shoes: '#f4efe0', skin: '#caa184', hair: '#e8e2d0' },
    when: [['the-long-wait', [187, -164], Math.PI / 2]], idle: ['I like it here. You can see everybody.', 'Go left at the second crack. Trust me.', 'I never stopped skating. I just stopped being seen.'] },
};

export const CHAPTER2 = {
  id: 'ch2', number: 'Two', title: 'The Fifth Name',
  shots: [
    { a: [228, 34, -232], b: [221, 31, -226], la: [198, 27, -217], lb: [198, 27, -217], text: '"Skate the first stretch and we\'ll talk," said the note.', dur: 4.8, title: '<small>Kickline</small>Story mode', show: 'finch' },
    { a: [-238, 26, -80], b: [-232, 22, -88], la: [-212, 10, -120], lb: [-212, 10, -130], text: 'You skated it. Three days went by. Nobody talked.', dur: 4.6 },
    { a: [-28.4, 2.2, -7.6], b: [-26.6, 1.8, -6.4], la: [-21, 1.2, -4.2], lb: [-21, 1.3, -4.2], text: 'So Pim watched the tape again. All of it. Even the pigeons.', dur: 4.8, title: '<small>Chapter Two</small>The Fifth Name', at: 'harbor-plaza' },
  ],
  ending: {
    place: { dess: [59.1, 90.8, Math.PI / 2], finch: [60.9, 90.8, -Math.PI / 2], marlow: [51.5, 94], vale: [68.5, 94], ines: [68.5, 86], pim: [51.5, 86] },
    shots: [
      { a: [60, 7.4, 104.6], b: [60, 4.6, 101.4], la: [60, 1.2, 89], lb: [60, 1.2, 90], you: [60, 84.5, 0], text: 'Titan to Wen\'s ramp, in {time}. Both halves of the line, and they meet in the middle.', dur: 6 },
      { a: [60.2, 1.7, 94.8], b: [60, 1.62, 93.9], la: [60, 1.2, 90.8], lb: [60, 1.25, 90.8], text: 'Nobody said sorry. Dess handed Finch a bolt. Finch handed Dess a dumpling.', dur: 7 },
      { a: [-120, 60, 230], b: [-90, 74, 236], la: [40, 0, 20], lb: [30, 0, 0], text: 'Two halves. Five names. Nobody has ever skated the whole thing.', dur: 6.5, title: '<small>Chapter Three</small>One Push' },
    ],
    card: 'The Both Ends hoodie is in your Locker, and Finch has work for you.',
  },
  missions: [
    {
      id: 'no-answer', name: 'No Answer', giver: 'pim', xp: 180,
      intro: [L('pim', 'Okay. So. I watched all my tapes. In every single one, there\'s somebody on a roof.'), L('pim', 'Tuesdays, mostly. Always the same roofs, way out west. I thought it was a chimney!'), L('pim', 'It has a hat, though. Chimneys don\'t have a hat. Go and look?')],
      stages: [
        { type: 'go', to: [-190, -50], r: 9, text: 'Skate out west to the Rooftop Run', done: [L('pim', 'See anybody? I see somebody. That\'s a lot of pigeons.')] },
        { type: 'talk', who: 'odette', text: 'Ask about the roofs' },
      ],
      outro: [L('odette', 'The one with the hat? Oh, that\'s my Tuesday visitor. Brings seed for the birds, never says a name.'), L('odette', 'Draws a little finch on the bag, every time. I assumed that was a hint, dear.'), L('odette', 'Leaves notes up there, too. I don\'t do stairs. You look like you don\'t need them.')],
    },
    {
      id: 'pigeon-post', name: 'Pigeon Post', giver: 'odette', xp: 260, gear: 'hat-pigeon',
      intro: [L('odette', 'Three roofs, three notes, two alleys. Gerald will show you the way. Gerald has never been wrong.'), L('odette', 'If you land in an alley, wave. I\'ll find it charming.')],
      stages: [
        { type: 'get', start: { x: -212, z: -218, yaw: 0 }, items: [[-212, -200], [-208.5, -159], [-212, -118]], r: 3, text: 'Collect the notes, roof to roof', note: 'Land in an alley? Go back up and try again' },
        { type: 'talk', who: 'odette', text: 'Read the notes with Odette' },
      ],
      outro: [L('odette', 'Let\'s see. "I WAS THERE." Then, "ASK BIX." And this one just says "GERALD IS A GOOD BIRD."'), L('odette', 'Well, that\'s true. Bix keeps the book at the Vert Yard. Everybody who ever skated there signs it.')],
    },
    {
      id: 'the-book', name: 'The Book', giver: 'bix', xp: 280,
      intro: [L('bix', 'You want to read the book? Nobody reads the book who isn\'t in the book.'), L('bix', 'Getting in is simple. Leave the ground, come back, do it again. A metre over the coping counts. Less is just standing up fast.')],
      stages: [
        { type: 'air', h: 1, n: 3, zone: 'vert-yard', text: 'Three 1 m airs at the Vert Yard', tip: 'storyPool', done: [L('bix', 'That\'s one line in the book. I write small, though. Give me something worth ink.')] },
        { type: 'score', n: 4000, zone: 'vert-yard', text: 'Bank 4,000 points at the Vert Yard' },
        { type: 'talk', who: 'bix', text: 'Read the book' },
      ],
      outro: [L('bix', 'Twenty years back. Here. Same day, two lines. "Dess Quill, 5 a.m., off to the Skyway. Big day."'), L('bix', '"Finch, 5 a.m., off to the Titan. Big day." Huh. Those are opposite ends of town.'), L('pim', 'Sorry, still filming. Did they both turn up? At DIFFERENT ENDS?')],
    },
    {
      id: 'both-ends', name: 'Both Ends', giver: 'dess', xp: 240,
      intro: [L('dess', 'No. No, we said the Skyway. I said the Skyway. I\'m sure I said it.'), L('dess', 'I waited until noon. You remember a thing like that. Ask Marlow. Marlow drew the thing.')],
      stages: [
        { type: 'talk', who: 'marlow', text: 'Ask Marlow where the line starts', lines: [L('marlow', 'Where it starts? It\'s a line. It has two ends. I never drew an arrow on it.'), L('marlow', 'Oh. Oh no. Twenty years, and it was an ARROW.'), L('marlow', 'Vale\'s kid is still up at the Skyway. Vale stayed latest that day. Vale might know the rest.')] },
        { type: 'talk', who: 'ines', text: 'Ask Ines to call Vale' },
      ],
      outro: [L('ines', 'Hang on, she\'s on speaker. Mom, say it again. Say the thing.'), L('ines', 'She says Finch waited on the Titan. Until it got DARK. And then thought, okay, that\'s my answer.'), L('ines', 'She only found out years later, and by then nobody was talking. She\'s crying. She says she isn\'t. She\'s on her way.')],
    },
    {
      id: 'the-long-wait', name: 'The Long Wait', giver: 'ines', xp: 340, gear: 'wheels-dawn',
      intro: [L('ines', 'So somebody has to go up the Titan and tell them. It can\'t be Dess. Dess would start with shouting.'), L('ines', 'I\'d go. But Finch talks to people who come down the front. And I, um. I looked over the edge once.'), L('ines', 'It\'s twenty-seven metres. Stay straight, let it roll, land like you meant it. You\'ll be fine! Probably!')],
      stages: [
        { type: 'gates', start: { x: 198, z: -219, yaw: 0 }, pts: [[198, -195, 7, 17], [198, -164, 7, 1], [198, -141, 9, 6], [198, -114, 8, 3]], place: { finch: [187, -164] }, text: 'Roll in, clear the gap, ride it out', note: 'Straight down the middle' },
        { type: 'talk', who: 'finch', place: { finch: [187, -164] }, text: 'Talk to Finch' },
      ],
      outro: [L('finch', 'You didn\'t brake. Everybody brakes.'), L('finch', 'I sat up there from five in the morning until I couldn\'t see my own feet. I thought they\'d all decided. Without me.'), L('finch', 'Dess was at the Skyway? The whole time? ... There wasn\'t an arrow, was there.'), L('finch', 'I kept my half painted. Every year. Just in case. Come back when you\'ve got your breath, there\'s work to do.')],
    },
    {
      id: 'wet-paint', name: 'Wet Paint', giver: 'finch', xp: 260,
      intro: [L('finch', 'My half runs from here to Wen\'s ramp. The marks are fading, and I\'m out of paint.'), L('finch', 'I left cans along the way, back when I had a plan. Pick them up as you go. It\'s all downhill, apart from the parts that aren\'t.')],
      stages: [
        { type: 'get', items: [[178, -90], [170, -61], [176, -20], [167, 20], [150, 26]], r: 2.8, time: 55, text: 'Pick up the paint on the way south' },
        { type: 'line', count: 3, zone: 'spillway', text: 'Mark the Spillway: bank a 3-trick line', tip: 'storyLine' },
      ],
      outro: [L('finch', 'That\'ll hold another year. Maybe we won\'t need it to.'), L('finch', 'Dess won\'t come if you ask. Dess never came for asking. Dess came for dumplings. Tell Wen I said so.')],
    },
    {
      id: 'peace-offering', name: 'Peace Offering', giver: 'wen', xp: 300,
      intro: [L('wen', 'Finch said that? Finch is ALIVE? I have been saving a bag for twenty years. Not the same bag. Relax.'), L('wen', 'One order, two stops. Half goes to the Titan. The other half goes to Dess, still warm, so Dess has to ask where the rest went.'), L('wen', 'This is not a delivery. This is diplomacy. Fall over and it is soup.')],
      stages: [
        { type: 'gates', pts: [[42, 60, 7], [42, -10, 7], [42, -54, 7], [128, -61, 8], [176, -64, 8], [187, -160, 6]], time: 80, slip: 5, text: 'Hot dumplings to Finch, on the Titan', note: 'A slam costs you 5 seconds', done: [L('finch', 'Pork and chive. Wen remembered. Give the other half to Dess. Say nothing. Just stand there.')] },
        { type: 'talk', who: 'dess', text: 'Take the other half to Dess' },
      ],
      outro: [L('dess', 'This is half a bag. Who has the other half?'), L('dess', '...'), L('dess', 'Finch always did eat the first half and leave me the good ones. Fine. FINE. Tell everybody. We\'re finishing it.')],
    },
    {
      id: 'the-wave', name: 'The Wave', giver: 'vale', xp: 320,
      intro: [L('vale', 'So you\'re the one who beat Ines. She talked about it the whole drive. The whole drive.'), L('vale', 'I taught her everything she knows. I didn\'t teach her everything I know.'), L('vale', 'From here to the foot of the Titan. If I\'m going to say sorry to Finch, I want to arrive first.')],
      stages: [
        { type: 'race', start: { x: -40, z: -40, yaw: Math.PI / 2 }, pts: [[0, -40, 7], [36, -40, 7], [46, -61, 7], [128, -61, 7], [180, -61, 7]], rival: { who: 'vale', v: 7.5 }, text: 'Beat Vale across town to the Titan' },
      ],
      outro: [L('vale', 'Ha! No, no. That was real. That was good. I\'m going to sit down on this curb now.'), L('vale', 'Go ahead and tell Finch we\'re all here. I\'ll be along when my legs are.')],
    },
    {
      id: 'the-other-half', name: 'The Other Half', giver: 'finch', xp: 600, gear: 'hoodie-ends', finale: true,
      intro: [L('finch', 'The Titan, the Spillway, the bottom of Wen\'s ramp. That\'s where the two halves meet. That\'s where we were all supposed to end up.'), L('finch', 'They\'re down there already. Dess, too. I can see the hat from here.'), L('finch', 'You go first. I\'ll be right behind you. I mean it this time.')],
      stages: [
        { type: 'gates', start: { x: 198, z: -219, yaw: 0 }, pts: [[198, -195, 7, 17], [198, -164, 7, 1], [198, -141, 9, 6], [198, -112, 8, 2.5], [178, -78, 9], [176, -25, 9], [161, -20, 7], [160, 2, 7], [150, 24, 7], [150, 66, 8], [150, 108, 7], [118, 91, 8], [78, 99, 7], [62, 105, 6], [60, 90, 5]], time: 72, slip: 2, text: 'Skate the other half', note: 'Titan to the Spillway to Wen\'s ramp' },
      ],
      outro: [],
      place: { finch: [187, -164], dess: [51.5, 86], marlow: [51.5, 94], vale: [68.5, 86], ines: [68.5, 94], pim: [73, 88] },
      cheer: { finch: 'Don\'t brake!', pim: 'I\'ve got SO MUCH TAPE!', ines: 'Mom! MOM! Look!', vale: 'There they are!', marlow: 'Breathe!', dess: 'KNEES!', wen: 'Mind the cart!' },
    },
  ],
  jobs: [
    { id: 'job-seed', job: true, name: 'Birdseed', giver: 'odette', after: 'pigeon-post', xp: 130, ask: 'Six of my regulars moved out along Tin Street. They\'ll never admit they\'re hungry. A bit of seed on each corner, dear.',
      stages: [{ type: 'get', items: [[-160, -60], [-160, -100], [-140, -140], [-83, -140], [-83, -100], [-83, -60]], r: 2.8, time: 80, text: 'Leave seed for the pigeons on the corners' }], medals: [38, 48, 80], win: 'Gerald says thank you. Gerald is being very brave about the attention.' },
    { id: 'job-bigair', job: true, name: 'In the Book: Big Air', giver: 'bix', after: 'the-book', xp: 180, ask: 'The Superpipe page has been empty since the pen ran out. Three airs, a metre and a half each. I\'ll know. I always know.',
      stages: [{ type: 'air', h: 1.5, n: 3, zone: 'superpipe', time: 120, text: 'Three 1.5 m airs in the Superpipe', tip: 'storyPool' }], medals: [32, 65, 120], win: 'Written down. In pen. That\'s forever.' },
    { id: 'job-coping', job: true, name: 'In the Book: Edges', giver: 'bix', after: 'the-book', xp: 160, ask: 'Everybody signs for airs. Nobody signs for coping. Four tricks on the edge, any pool, any lip in the yard. Do it for the edges.',
      stages: [{ type: 'trick', name: '@coping', n: 4, zone: 'vert-yard', time: 120, text: 'Four coping tricks at the Vert Yard', tip: 'storyCoping' }], medals: [40, 75, 120], win: 'The edges thank you. I speak for the edges.' },
    { id: 'job-canyon', job: true, name: 'Four Kickers', giver: 'finch', after: 'the-long-wait', xp: 200, ask: 'Kicker Canyon. Four jumps, each one ruder than the last. I used to do it before breakfast. Then breakfast got bigger.',
      stages: [{ type: 'gates', start: { x: 101, z: 104, yaw: 0 }, pts: [[101, 120, 7, 20.5], [101, 136, 7, 18], [101, 162, 7, 13], [101, 188, 7, 8], [101, 212, 7, 3.5]], time: 30, slip: 3, text: 'All four kickers, top to bottom', note: 'A slam costs you 3 seconds' }], medals: [9.5, 14, 30], win: 'Told you. Rude.' },
    { id: 'job-ditch', job: true, name: 'The Long Ditch', giver: 'finch', after: 'wet-paint', xp: 200, ask: 'The Spillway is one long sentence. Most people skate it like a list. Give me one line down there worth three thousand.',
      stages: [{ type: 'line', points: 3000, zone: 'spillway', time: 150, text: 'Bank one 3,000 point line in the Spillway', tip: 'storyLine' }], medals: [30, 75, 150], win: 'Now that had commas in it.' },
    { id: 'job-catering', job: true, name: 'Catering', giver: 'wen', after: 'peace-offering', xp: 200, ask: 'Word got out. Now the Titan wants lunch, and so does the van. Both ends of town, one bag, no stopping to admire the view.',
      stages: [{ type: 'gates', pts: [[42, 60, 7], [42, -54, 7], [128, -61, 8], [176, -64, 8], [180, -100, 8], [187, -160, 7], [180, -100, 8], [176, -64, 8], [128, -61, 8], [44, -61, 8], [40, -42, 8], [-20, -40, 8], [-40, 12, 8]], time: 150, slip: 5, text: 'Lunch to the Titan, then to the van', note: 'A slam costs you 5 seconds' }], medals: [86, 102, 150], win: 'Both ends of town. I should buy a second bag.' },
    { id: 'job-wave', job: true, name: 'Rematch: Mother\'s Day', giver: 'vale', after: 'the-wave', xp: 240, ask: 'Ines says you were lucky and I was tired. The Skyway, top to bottom. This time I stretched.',
      stages: [{ type: 'race', start: { x: -62.5, z: -203, yaw: 0 }, pts: [[-62, -170, 7], [-58, -130, 7], [-54, -95, 7], [-52, -62, 7]], rival: { who: 'vale', v: 11 }, text: 'Beat Vale down the Skyway' }], medals: [11.8, 12.7, 13.7], win: 'Don\'t tell Ines the time. Tell her it was close.' },
  ],
};

export const GEAR2 = [
  { id: 'hat-pigeon', slot: 'hat', name: 'Gerald', color: '#8f93a8', how: 'Finish "Pigeon Post" in the story' },
  { id: 'wheels-dawn', slot: 'wheels', name: 'Five A.M.', color: '#ffb38a', glow: 0.4, how: 'Finish "The Long Wait" in the story' },
  { id: 'hoodie-ends', slot: 'hoodie', name: 'Both Ends', color: '#8fd0ff', glow: 0.15, how: 'Finish Chapter Two' },
  { id: 'deck-finch', slot: 'deck', name: 'Little Bird', color: '#f4efe0', pattern: 'stars', how: 'Finish every side job in Chapter Two' },
];
