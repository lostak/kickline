// Kickline story, Chapter Nine: The Filmer. Pim has filmed this city since the first minute of Chapter One, and on
// Saturday it is all going up on a sheet. What you do in the steps with a `reel` is filmed for real (reel.js) and is what
// the screen shows at the end. Same rules for the words as chapter1.js; put together in book.js.
const L = (who, text) => ({ who, text });
const LOT = 'empty-lot';
// everybody at the end stands along the two long sides of the lot (game.js EDGE), looking at the sheet at its far end
const W = 68.6, E = 82.4, toE = Math.PI / 2, toW = -Math.PI / 2, IN = 0.32;
const SAL = [-114, 139];
const HOUSE = { pim: [W, 180, IN], juno: [W, 177, IN], dess: [W, 174, IN], marlow: [W, 171, IN], wen: [W, 168, IN], lou: [W, 165, IN], bix: [W, 162, IN], finch: [E, 180, -IN], vale: [E, 177, -IN], teo: [E, 174, -IN], ro: [E, 171, -IN], bev: [E, 168, -IN], ines: [E, 165, -IN], sal: [E, 162, -IN] };

export const CAST9 = {
  sal: { name: 'Sal', color: '#ff9ecf', at: SAL, yaw: toW, voice: 260, role: 'One square, since 1981', hidden: true, when: [['four-hundred-hours', SAL, toW]],
    look: { deck: '#ff9ecf', hoodie: '#2f6f6a', pants: '#e8d9b8', hat: '#ff9ecf', shoes: '#f4f1e8', skin: '#c98d63', hair: '#d9d6cf', long: true, glasses: true, brow: 0.05 },
    idle: ['I\'ve been on this square since 1981. It\'s a good square.', 'People ask where I\'m going. I say round.', 'Ramps are fine. If you can\'t think of anything to do where you are.', 'I went to another square once. Didn\'t take.'] },
};

export const CHAPTER9 = {
  id: 'ch9', number: 'Nine', title: 'The Filmer', ink: '#cfd8ff',
  shots: [
    { a: [-46, 30, 46], b: [-34, 24, 38], la: [0, 0, -6], lb: [4, 0, -8], text: 'Everything that ever happened in this city happened twice. Once when it happened. And once on tape.', dur: 6.4, title: '<small>Kickline</small>Story mode' },
    { a: [-14.6, 2.3, -11], b: [-15.8, 1.9, -9.4], la: [-21, 1.2, -4.2], lb: [-21, 1.25, -4.2], text: 'Four hundred and eleven hours of it. Nobody had ever asked Pim what it was for.', dur: 6 },
    { a: [-24.4, 1.5, -5.6], b: [-24, 1.45, -5.1], la: [-21, 1.38, -4.2], lb: [-21, 1.4, -4.2], text: 'On Wednesday there was a poster on every lamp post. "SATURDAY. EIGHT. THE LOT. BRING A JACKET."', dur: 6.4, title: '<small>Chapter Nine</small>The Filmer' },
  ],
  ending: {
    place: HOUSE,
    shots: [
      { a: [75.5, 3, 164], b: [75.5, 2.7, 170], la: [75.5, 3.9, 188.6], lb: [75.5, 3.9, 188.6], you: [75.5, 173, 0], film: 'all', text: 'Four hundred and eleven hours, cut down to nine minutes. Every slam was in it. Some of them twice.', dur: 8.5, mood: 'night' },
      { a: [71.5, 1.7, 180.6], b: [71.3, 1.62, 178.9], la: [68.9, 1.36, 173], lb: [68.9, 1.36, 172], you: [75.5, 171, 0], lit: true, text: 'Dess said "Knees" out loud. Marlow cried at the echo. Finch had brought a book, and didn\'t open it.', dur: 7.5, mood: 'night' },
      { a: [75.5, 2.9, 171], b: [75.5, 3.3, 176.5], la: [75.5, 3.9, 188.6], lb: [75.5, 3.9, 188.6], you: [80.4, 170, 0], film: 'pim', text: 'And then the last tape. Shaky, and a bit orange. Somebody going home down the middle of the road, pushing with the wrong foot.', dur: 9, mood: 'night' },
      { a: [71.5, 1.55, 183.4], b: [70.9, 1.5, 182.7], la: [W, 1.36, 180], lb: [W, 1.38, 180], you: [75.5, 171, 0], lit: true, text: 'It went very quiet. It was the only time all year that something happened, and Pim forgot to film it.', dur: 7.5, mood: 'night' },
      { a: [75.5, 7, 152], b: [75.5, 13, 140], la: [75.5, 3, 186], lb: [75.5, 4, 186], you: [75.5, 171, 0], film: 'end', text: 'The poster said eight till ten. The last ones went home when Teo came to wash the street, and Teo was one of them.', dur: 8, title: '<small>A film by Pim, with Pim</small>The Filmer', mood: 'night' },
    ],
    card: 'The Last Reel deck is in your Locker. The sheet stays up on the lot, and it plays whatever you filmed.',
  },
  missions: [
    {
      id: 'four-hundred-hours', name: 'Four Hundred Hours', giver: 'pim', xp: 320, gear: 'hat-viewfinder',
      intro: [L('pim', 'Hold it. Don\'t move. Okay, move. It\'s all going in the FILM.'), L('pim', 'There\'s a film! Saturday, eight o\'clock, the lot. I put posters up. I\'ve told everybody. I haven\'t told everybody there isn\'t a film yet.'), L('pim', 'I\'ve got four hundred and eleven hours. I lent six tapes out, and people put things DOWN. Could you? I\'d go, but I\'m logging.')],
      stages: [
        { type: 'get', items: [[-31.4, -16], [-60, -41], [-55, 20], [-40, 31], [-20, 80], [20, -31]], r: 2.4, text: 'Get Pim\'s six tapes back', note: 'Left lying about, all round the plaza' },
        { type: 'talk', who: 'pim', text: 'Take them to Pim' },
      ],
      outro: [L('pim', 'Six! This one\'s been used as a coaster. This one\'s been used as a WHEEL CHOCK. That\'s Dess.'), L('pim', 'I\'ve got everything now. Everything except good bits. I need somebody to hold a camera who isn\'t me, and somebody to point it at.'), L('pim', 'It\'s easy. You look at the thing, and you don\'t fall off. I\'ve only ever done the first one.')],
    },
    {
      id: 'hold-it-steady', name: 'Hold It Steady', giver: 'pim', xp: 340, place: { dess: [-45.4, 41.4, toE] },
      intro: [L('pim', 'Right. The red light means it\'s on. It\'s always on, I don\'t know how to turn it off.'), L('dess', 'Is that thing pointing at me? I\'ve got one line in me before lunch. You\'d better keep up with it.'), L('pim', 'Stay close! Close is GOOD! Far away it just looks like somebody going to work!')],
      stages: [
        { type: 'follow', reel: 'dess', start: { x: -42, z: 40, yaw: toE }, pts: [[-24, 40], [8, 40], [34, 41], [44.6, 52], [44.6, 72], [44.6, 98]], lead: { who: 'dess', v: 5.4 }, r: 13, lose: 6, text: 'Film Dess all the way', note: 'Stay close enough to see the wheels' },
      ],
      outro: [L('dess', 'Did you get my good side? I don\'t have one. Did you get a side?'), L('pim', 'I\'ve got it! It\'s wobbly! It\'s wobbly in a way that\'s ART!'), L('pim', 'Now it needs a beginning. Who was here before EVERYBODY? Go to Elm Square. Somebody\'s been there since 1981.'), L('pim', 'I don\'t mean every day. I mean since.')],
    },
    {
      id: 'one-square', name: 'One Square', giver: 'sal', xp: 380, gear: 'shoes-square', cheer: { sal: 'Small feet! Big hands!' },
      intro: [L('sal', 'You\'re the one with the camera. I don\'t do ramps. I don\'t do stairs. I\'ll do you this square.'), L('sal', 'Before anybody jumped off anything there was a parking lot, and a radio, and nowhere to go. So we didn\'t go. We stayed, and did things to the board.'), L('sal', 'Get it up on two wheels and hold it there. Then don\'t put it down. Do something else INSTEAD of putting it down.')],
      stages: [
        { type: 'trick', reel: 'sal', name: '@flat', zone: 'elm-square', text: 'A flatland trick inside a manual', tip: 'storyFlat', done: [L('sal', 'There. You\'ve gone nowhere, and it was worth the trip.')] },
        { type: 'trick', reel: 'sal', list: ['One-Foot Manual', 'Space Walk', '@pivot'], zone: 'elm-square', text: 'Three more. Take your time', tip: 'storyFlatMore' },
        { type: 'talk', who: 'sal', text: 'See what Sal thinks' },
      ],
      outro: [L('sal', 'Not bad. You looked at your feet. I looked at my feet until 1986.'), L('sal', 'I knew a kid who used to come here and film me. Eight years old, camera bigger than the kid. Never said a word. Just stood there being all elbows.'), L('sal', 'Came every Sunday. I always wondered what for.')],
    },
    {
      id: 'the-other-way-up', name: 'The Other Way Up', giver: 'sal', xp: 380,
      intro: [L('sal', 'One more, then I\'m busy. I\'m going round at four.'), L('sal', 'You all start on the board and jump. We used to start on our feet. You run, you jump, and you put the board under yourself on the way down. It\'s only frightening if you think.'), L('sal', 'We called it a caveman. The cavemen were furious.')],
      stages: [
        { type: 'trick', reel: 'sal2', name: 'Caveman', n: 2, text: 'Jump on the board from your feet, twice', tip: 'storyCave', done: [L('sal', 'Good. Now off something. Something as high as you are proud.')] },
        { type: 'trick', reel: 'sal2', name: 'Acid Drop', text: 'The same, off something high', tip: 'storyDrop' },
      ],
      outro: [L('sal', 'I heard that from here. That\'s how you know.'), L('pim', 'I got it on the long lens! You were TINY! You were tiny and then you were LOUD!')],
    },
    {
      id: 'every-film-needs-one', name: 'Every Film Needs One', giver: 'ines', xp: 380, gear: 'wheels-reel',
      intro: [L('ines', 'I\'ve read the posters. I\'ve got one note. Where\'s the CHASE?'), L('ines', 'Every film has a chase. It goes: somebody fast, somebody behind them, some boxes. We don\'t have boxes. I\'m the somebody fast.'), L('ines', 'I win at the end. I\'ve written it. I\'ve got a last line and everything.')],
      stages: [{ type: 'race', reel: 'ines', start: { x: -60, z: -40, yaw: toE }, pts: [[-30, -40, 6], [0, -40, 6], [30, -40, 6], [42, -28, 6], [42, 0, 6], [42, 30, 6]], rival: { who: 'ines', v: 7.2 }, text: 'Don\'t stick to the script: beat Ines' }],
      outro: [L('ines', 'CUT! That\'s not how it goes! You\'re in the wrong PLACE! You\'re in FRONT!'), L('ines', 'Fine. Leave it in. But put sad music on it. Mine was a really good last line.')],
    },
    {
      id: 'whos-not-in-it', name: 'Who\'s Not In It', giver: 'juno', xp: 380,
      intro: [L('juno', 'I watched it. ALL of it. Pim let me log it. It took nine days, and I had a chart.'), L('juno', 'Finch, two hours. Ines, forty hours, and thirty-one of those are Ines talking. I counted the PIGEON. And there\'s one person who\'s in it none.'), L('juno', 'None hours! None minutes! Go and ask everybody. Ask if they\'ve got one. Even a small one.')],
      stages: [
        { type: 'talk', who: 'wen', text: 'Ask Wen for a picture of Pim', lines: [L('wen', 'Pim? Of course I have. Pim\'s at my cart every day. Here, this one\'s... no, that\'s Vale. This is by Pim. They\'re all BY Pim.'), L('wen', 'Hm. That\'s not right, is it? That\'s not right at all.')] },
        { type: 'talk', who: 'teo', text: 'Ask Teo', lines: [L('teo', 'I see everybody go home. I see Pim go home. Last one, every night, down the middle of the road, when there\'s nobody left to film.'), L('teo', 'Pushes with the wrong foot. I never said anything. It\'s nice, watching somebody who thinks nobody is.')] },
        { type: 'talk', who: 'juno', text: 'Tell Juno' },
      ],
      outro: [L('juno', 'I found one bit. Hour ninety-two. It\'s an ELBOW. It\'s in the corner of a window, and it\'s holding a camera.'), L('juno', 'You can\'t have a film with everybody in it and then not have everybody in it.'), L('juno', 'So we\'re going to film Pim. And Pim can\'t know. And Pim notices EVERYTHING. So you\'ll have to be good.')],
    },
    {
      id: 'dont-look-round', name: 'Don\'t Look Round', giver: 'juno', xp: 420, mood: 'golden', gear: 'hoodie-longlens', place: { pim: [42, 24.6, 0] },
      intro: [L('juno', 'It\'s nearly dark. Pim\'s packing up. I\'ve borrowed the OTHER camera. It was in the box marked "other camera".'), L('juno', 'Don\'t talk. Don\'t ollie. Don\'t do anything COOL. If you do something cool Pim will turn round and film it.'), L('juno', 'Go!')],
      stages: [
        { type: 'follow', reel: 'pim', start: { x: 42, z: 28, yaw: 0 }, pts: [[44.6, 40], [44.6, 68], [44.6, 98], [48, 113], [58, 122.4], [70, 126], [75.5, 134]], lead: { who: 'pim', v: 4.2 }, r: 15, lose: 6, text: 'Film Pim going home', note: 'Quietly. Pim hasn\'t noticed' },
        { type: 'talk', who: 'juno', place: { juno: [W, 137, toE] }, text: 'Give Juno the tape' },
      ],
      outro: [L('juno', 'It\'s shaky. It\'s a bit orange. Your thumb\'s in it.'), L('juno', 'It\'s the best one. It\'s the best one of ALL of them. Look, there\'s a bit where Pim\'s singing.'), L('juno', 'Don\'t tell. I\'m going to put it at the end. I\'ve written "blank" on it, so Pim won\'t look.')],
    },
    {
      id: 'saturday-night', name: 'Saturday, Eight O\'Clock', giver: 'pim', xp: 1000, gear: 'deck-reel', finale: true, mood: 'night', meet: HOUSE, place: HOUSE,
      intro: [L('pim', 'Everybody\'s here. EVERYBODY\'S here. That\'s Teo\'s good sheet, and Lou\'s two poles, and somebody\'s brought a PIGEON.'), L('pim', 'It\'s got a beginning, that\'s Sal. It\'s got a chase. It\'s got nine minutes of middle. It hasn\'t got an end. I couldn\'t find one. I looked through all of it.'), L('juno', 'There\'s a tape that says "blank". You could put that one on last.'), L('pim', 'There\'s one minute left in the camera. Do me one line. Then I\'ll run it. Then we\'ll see.')],
      stages: [
        { type: 'line', reel: 'you', count: 4, zone: LOT, text: 'The last minute of tape: four tricks in one line', note: 'It goes up on the sheet as you skate it' },
      ],
      outro: [],
      cheer: { pim: 'I\'m rolling! I\'m always ROLLING!', juno: 'You\'re on the SCREEN! Don\'t look at the screen!', sal: 'You could do all that on one square.', ines: 'Is that my GOOD side?', dess: 'Knees!', teo: 'I ironed that.', lou: 'The poles are straight. I checked.' },
    },
  ],
  jobs: [
    { id: 'job-posters', job: true, name: 'Clip: Put Up Posters', giver: 'pim', after: 'four-hundred-hours', xp: 280, ask: 'I\'ve got eight posters left and the paste is drying. Round from the plaza and up past Wen\'s. Don\'t stop. Slap it on and keep rolling.',
      stages: [{ type: 'gates', start: { x: -60, z: 40, yaw: toE }, pts: [[-40, 40, 2.6], [-24, 40, 2.6], [-8, 40, 2.6], [8, 40, 2.6], [24, 40, 2.6], [42, 46, 2.6], [42, 62, 2.6], [42, 78, 2.6]], time: 45, slip: 3, text: 'A poster on every post', note: 'A slam costs you 3 seconds' }], medals: [17, 22, 45], win: 'One of them\'s upside down. That\'s the one everybody\'s going to remember.' },
    { id: 'job-square-four', job: true, name: 'Without Putting It Down', giver: 'sal', after: 'one-square', xp: 320, ask: 'A casper, a railstand and a handstand. All on the square. I did them in that order in 1983, and a man dropped his shopping.',
      stages: [{ type: 'trick', list: ['Casper', 'Railstand', 'Handstand'], zone: 'elm-square', time: 200, text: 'Three of the hard ones, on Sal\'s square', tip: 'storyFlatMore' }], medals: [50, 100, 200], win: 'I\'d drop my shopping. If I went shopping.' },
    { id: 'job-one-take', job: true, name: 'Clip: One Take', giver: 'pim', after: 'every-film-needs-one', xp: 320, ask: 'Nobody does one take anymore. Everybody does forty and says it was one. Give me one line with six things in it. I\'ll KNOW.',
      stages: [{ type: 'line', count: 6, time: 240, text: 'Six tricks in one line, anywhere', tip: 'storyLine' }], medals: [40, 90, 240], win: 'That was one take. I believe you. I was watching. I\'m always watching.' },
    { id: 'job-silver-ink', job: true, name: 'In the Book: Silver', giver: 'bix', after: 'the-other-way-up', xp: 300, ask: 'A page came. It\'s a photo, not writing. It\'s of somebody\'s feet. On the back it says "caveman, natas, anything flat". I think it\'s Pim\'s. The feet aren\'t.',
      stages: [{ type: 'trick', list: ['Caveman', '@natas', '@flat'], time: 240, text: 'A caveman, a natas spin and something flat' }], medals: [80, 150, 240], win: 'I\'ll stick it in. It\'s the first picture in the book. The book\'s going to be unbearable about it.' },
  ],
};

export const GEAR9 = [
  { id: 'hat-viewfinder', slot: 'hat', name: 'Viewfinder', color: '#2a2d35', how: 'Finish "Four Hundred Hours" in the story' },
  { id: 'shoes-square', slot: 'shoes', name: 'One Square', color: '#ff9ecf', how: 'Finish "One Square" in the story' },
  { id: 'wheels-reel', slot: 'wheels', name: 'Reel to Reel', color: '#cfd8ff', how: 'Finish "Every Film Needs One" in the story' },
  { id: 'hoodie-longlens', slot: 'hoodie', name: 'Long Lens', color: '#3b3f63', how: 'Finish "Don\'t Look Round" in the story' },
  { id: 'deck-reel', slot: 'deck', name: 'The Last Reel', color: '#cfd8ff', pattern: 'film', how: 'Finish Chapter Nine' },
  { id: 'hat-director', slot: 'hat', name: 'Final Cut', color: '#c8ff2e', how: 'Finish every side job in Chapter Nine' },
];
