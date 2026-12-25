// Kickline story, Chapter Eight: The Sixth Color. It rains for a week, every line in the city goes down the drain, and
// you build something that doesn't. Same rules for the words as chapter1.js; put together in book.js. The lot it
// happens on is the empty one in pocketspots.js; what you put down there (pieces.js) is where and how you put it.
const L = (who, text) => ({ who, text });
const LOT = 'empty-lot';
// everybody stands along the two long sides of the lot, out of the way of whatever goes in the middle (game.js EDGE)
const W = 68.6, E = 82.4, toE = Math.PI / 2, toW = -Math.PI / 2;
const LOU = [W, 133];
const CROWD = { lou: [W, 141, toE], juno: [W, 145, toE], dess: [W, 149, toE], marlow: [W, 153, toE], wen: [W, 157, toE], vale: [E, 143, toW], finch: [E, 147, toW], teo: [E, 151, toW], ro: [E, 155, toW], bev: [E, 159, toW], ines: [E, 163, toW], pim: [W, 161, toE] };

export const CAST8 = {
  lou: { name: 'Lou', color: '#ffd23f', at: LOU, yaw: toE, voice: 180, role: 'Paints the yellow lines', kit: 'liner', hidden: true, when: [['four-inches', LOU, toE]],
    look: { deck: '#ffd23f', hoodie: '#ffd23f', pants: '#2b2f3a', hat: '#ff7a2e', shoes: '#c9b23a', skin: '#8d5b3f', hair: '#1c1714', beard: true, brow: -0.05 },
    idle: ['Four inches. Not five. I\'ve seen five.', 'Thirty-one years. I\'ve never once been thanked by a road.', 'It isn\'t yellow. It\'s Traffic Yellow. There\'s a form.', 'Wet paint. No, it\'s dry. I just like saying it.'] },
};

export const CHAPTER8 = {
  id: 'ch8', number: 'Eight', title: 'The Sixth Color', ink: '#ffd23f', rain: 0.6,
  shots: [
    { a: [-20, 42, -100], b: [-32, 32, -88], la: [-84, 0, 0], lb: [-80, 0, 12], text: 'It rained on Monday. It rained on Tuesday. On Wednesday it started to enjoy it.', dur: 5.6, title: '<small>Kickline</small>Story mode', rain: 0.9 },
    { a: [-70, 1.6, -44.6], b: [-64, 1.4, -44.2], la: [-52, 0, -41], lb: [-46, 0, -41], text: 'Red went first. By Thursday there wasn\'t a line left in the whole city. Not one.', dur: 6, rain: true, chalk: 'the-last-bus', ink: '#ff6b5e', wash: true },
    { a: [73.6, 2.1, 152.4], b: [74.4, 1.5, 153.6], la: [75.5, 0.1, 156.4], lb: [75.5, 0.2, 156.4], text: 'And all of it went to the same place.', dur: 5.4, title: '<small>Chapter Eight</small>The Sixth Color', rain: true },
  ],
  ending: {
    place: CROWD,
    shots: [
      { a: [81.6, 4.6, 124], b: [81.2, 3.6, 127], la: [69.4, 5.4, 150], lb: [69, 6.6, 151], you: [76.4, 140.5, -0.6], text: 'At ten past four it stopped. Nobody said anything. Then everybody said it at once.', dur: 7, mood: 'golden', bow: 1 },
      { a: [79.6, 1.5, 148.6], b: [78.6, 1.45, 149.4], la: [68.6, 1.35, 142.6], lb: [68.6, 1.4, 143], you: [75.5, 141.6, -1.2], text: 'Juno counted them. Orange, purple, green, blue, red. And then the one that had been down the middle of every street the whole time.', dur: 8, mood: 'golden', bow: 1 },
      { a: [75.5, 7, 128], b: [75.5, 12, 121], la: [73, 2, 154], lb: [70, 7, 160], you: [75.5, 153, 2.6], text: 'In spring the city sent somebody to see who had built it. They stayed four hours. The report says: "Drains well."', dur: 8, title: '<small>It\'s still there</small>The Empty Lot', mood: 'golden', bow: 0.7 },
    ],
    card: 'The Six Colors deck is in your Locker. What you built stays on the lot.',
  },
  missions: [
    {
      id: 'down-the-drain', name: 'Down the Drain', giver: 'juno', xp: 300, gear: 'hat-rain', place: { teo: [E, 154, toW] },
      intro: [L('juno', 'It\'s GONE. All of it. Mine and Teo\'s and Ro\'s and the bus one. I\'ve been round twice. I\'ve been round in RAIN BOOTS.'), L('juno', 'It went purple, and then it went down the side of the road. So it went somewhere. Things don\'t just go. They go SOMEWHERE.'), L('juno', 'Follow the water. I can\'t, I\'ve got a boot full.')],
      stages: [
        { type: 'gates', start: { x: 44.6, z: 68, yaw: 0 }, pts: [[44.6, 82, 5], [44.6, 98, 5], [48, 113, 5], [58, 122.4, 4.5], [70, 126, 4.5], [75.5, 138, 5], [75.5, 153, 5]], text: 'Follow the water', note: 'Downhill all the way. There\'s no clock on this one' },
        { type: 'talk', who: 'teo', text: 'Ask Teo where it goes' },
      ],
      outro: [L('teo', 'Here. Everything ends up here. It\'s the lowest place in the city. I checked it with a marble once. Took all night. Nice marble.'), L('teo', 'I stood and watched it go. Purple, then green, then blue, then red. All my nights, down one hole. It was pretty, though.'), L('teo', 'That\'s what chalk\'s for. It comes off. If you want something that stays, you don\'t want chalk.')],
    },
    {
      id: 'something-that-stays', name: 'Something That Stays', giver: 'teo', xp: 320, meet: { teo: [E, 154, toW] }, place: { teo: [E, 154, toW], juno: [W, 150, toE] },
      intro: [L('teo', 'I\'ve washed this city for nineteen years. I know what stays. Gum stays. Paint stays, if it\'s good paint. And concrete.'), L('teo', 'I had the jet on a ledge for an hour once. It just sat there. I respected it.'), L('teo', 'This lot\'s nobody\'s. There\'s four bags of concrete left over from somebody\'s patio. I never saw you. I never see anybody. I work nights.')],
      stages: [
        { type: 'get', items: [[60.5, 104], [47, 90], [64, 124.6], [81, 126.4]], r: 2.6, text: 'Get the four bags of concrete' },
        { type: 'build', k: 'ledge', zone: LOT, text: 'Put a ledge down on the lot', note: 'Anywhere you like, any way round. It\'s your lot now', done: [L('juno', 'It\'s a LUMP! It\'s the best lump I\'ve ever seen! Get ON it!')] },
        { type: 'trick', name: '@rail', zone: LOT, text: 'Grind it or slide it' },
        { type: 'talk', who: 'juno', text: 'See what Juno thinks' },
      ],
      outro: [L('juno', 'It\'s raining on it. It\'s raining right ON it, and it\'s STILL THERE.'), L('juno', 'Nobody told me about concrete. I\'m ten and a half. I\'ve wasted YEARS.'), L('juno', 'We need more of it. We need all of it. Who else has got some?')],
    },
    {
      id: 'four-inches', name: 'Four Inches', giver: 'ro', xp: 360, mood: 'night', gear: 'hoodie-hivis', rain: 0.75,
      intro: [L('ro', 'I went out to check it\'s all gone. I\'m the checker, so I check. Blue, gone. Green, gone. Purple, gone. Red, gone.'), L('ro', 'There\'s one left. It\'s yellow. It goes down the middle of the road, and I followed it, and it goes down the middle of the NEXT road.'), L('ro', 'It goes down ALL of them. It didn\'t wash off. And I\'ll tell you something else. Last night I saw somebody doing it.')],
      stages: [
        { type: 'follow', start: { x: -150, z: 118, yaw: toE }, pts: [[-120, 118], [-83, 118], [-40, 118], [36, 118]], lead: { who: 'lou', v: 4.8 }, r: 17, lose: 6, text: 'Follow whoever is doing the yellow one' },
        { type: 'talk', who: 'lou', place: { lou: [48.6, 121.6, -1.9] }, text: 'Ask what the yellow line is for' },
      ],
      outro: [L('lou', 'It\'s for not driving into each other. What did you think it was? ART?'), L('lou', 'I\'m Lou. Thirty-one years on the yellow. Four inches wide, three hundred miles of it. People have been skating round me since you were a bump.'), L('lou', 'Orange, purple, green, blue, red. I\'ve driven round every one of them. It rains, they go. Mine\'s still here. I never like to mention it.')],
    },
    {
      id: 'everybody-brings-one', name: 'Everybody Brings One', giver: 'lou', xp: 380, rain: 0.7, place: { vale: [E, 146, toW], marlow: [W, 152, toE], finch: [E, 160, toW] },
      intro: [L('lou', 'So you\'ve got a lot and one lump. I\'ve seen worse. I\'ve seen Fourth and Harbor.'), L('lou', 'I put the word out. I\'ve got a radio in the machine. Nobody ever answers it, but they all listen.'), L('lou', 'Three of them turned up. In the rain. With things. You\'d better go and say where you want it.')],
      stages: [
        { type: 'talk', who: 'vale', text: 'See what Vale brought', lines: [L('vale', 'A ramp. It\'s a small one. Everything looks small next to the Titan.'), L('vale', 'Point it at something. Or at nothing. Nothing\'s good too.')] },
        { type: 'build', k: 'ramp', zone: LOT, text: 'Put Vale\'s ramp down' },
        { type: 'talk', who: 'marlow', text: 'See what Marlow brought', lines: [L('marlow', 'Nine feet of steel. I had to try eleven of them. Knock on it.'), L('marlow', 'B flat. Now there\'s two of them in this city, and one of them\'s over a DRAIN. The echo! You\'ll cry.')] },
        { type: 'build', k: 'bar', zone: LOT, text: 'Put Marlow\'s bar down' },
        { type: 'talk', who: 'finch', text: 'See what Finch brought', lines: [L('finch', 'It\'s a bench. It\'s for sitting on.'), L('finch', 'I\'m on page ninety-one. I need somewhere to sit. Please don\'t do anything to it. I know you will.')] },
        { type: 'build', k: 'bench', zone: LOT, text: 'Put Finch\'s bench down' },
      ],
      outro: [L('finch', 'It\'s a good spot. You can see everybody.'), L('lou', 'One lump, one ramp, one bar, one bench. That\'s not a lot. That\'s a PLACE.')],
    },
    {
      id: 'it-goes', name: 'It Goes', giver: 'juno', xp: 360, meet: { juno: [W, 137, toE] }, place: { juno: [W, 137, toE], finch: [E, 160, toW], marlow: [W, 152, toE] },
      intro: [L('juno', 'I\'m checking it. You skate, I check. I\'ve got a clipboard. It\'s wet, but it\'s a clipboard.'), L('juno', 'Something on the lump or the bar. Then over the bench. I asked Finch. Finch said no. Then Finch said "how high?"'), L('juno', 'And then go UP. I want to see underneath your shoes.')],
      stages: [
        { type: 'trick', list: ['@rail', '@bench'], zone: LOT, text: 'A grind, and over the bench', note: 'Pop an ollie across the bench', done: [L('finch', 'I felt that on my page.')] },
        { type: 'air', h: 1.7, zone: LOT, text: 'Get 1.7 m of air off the ramp', note: 'Go at it with some speed, and pop at the top' },
        { type: 'talk', who: 'juno', text: 'See what Juno wrote down' },
      ],
      outro: [L('juno', 'It goes. The lump goes, the bar goes, the bench goes, the ramp REALLY goes. I\'ve ticked everything. I\'ve ticked things that weren\'t on it.'), L('juno', 'And you know what I didn\'t need? Any chalk. It\'s just HERE. You could come tomorrow. You could come when I\'m eleven.'), L('juno', 'I\'d still like a bit of color, though. It\'s very gray. It\'s gray on gray, with gray falling on it.')],
    },
    {
      id: 'wet-race', name: 'Wet Race', giver: 'ines', xp: 380, gear: 'wheels-wet', rain: 1,
      intro: [L('ines', 'Everybody says you can\'t race in the rain. You know who says that? People who aren\'t WINNING in the rain.'), L('ines', 'Two hundred yards and a corner. I\'ve got a hood. The hood makes me faster. It\'s aerodynamics, look it up.'), L('ines', 'If I win I get to name the lot. I\'m calling it Ines.')],
      stages: [{ type: 'race', start: { x: 167, z: 14, yaw: 0 }, pts: [[167, 40, 6], [167, 74, 6], [167, 108, 6], [167, 142, 6], [167, 176, 6], [162, 201, 6], [140, 205, 6]], rival: { who: 'ines', v: 7.1 }, text: 'Beat Ines in the wet' }],
      outro: [L('ines', 'I had water in my EYES! You had water in your eyes too? Well, I had MORE.'), L('ines', 'Fine. It stays "the lot". It\'s a terrible name. Ines was a great name.')],
    },
    {
      id: 'after-the-rain', name: 'After the Rain', giver: 'lou', xp: 1000, gear: 'deck-six', finale: true, mood: 'golden', rain: 0.8, meet: CROWD, place: CROWD,
      intro: [L('lou', 'I had some left over. I don\'t only do yellow, you know. I just only get ASKED for yellow.'), L('lou', 'There\'s orange in the shed from when they did the bridge. Purple from a dentist. Green, blue. Red, for the curbs. I\'ve bent it myself.'), L('juno', 'It\'s got ALL of them. It\'s got every line we ever did. And it\'s got yours! In the MIDDLE!'), L('lou', 'Well. That\'s where it goes.')],
      stages: [
        { type: 'build', k: 'rainbow', zone: LOT, text: 'Put Lou\'s rail down', note: 'The last piece. Take your time', done: [L('pim', 'Wait. WAIT. Is it... has it stopped?')] },
        { type: 'line', count: 4, zone: LOT, rain: 0, bow: 1, text: 'One line on your lot: four tricks, no stopping', note: 'Land each one and go straight into the next. Everybody\'s watching' },
      ],
      outro: [],
      cheer: { juno: 'Look UP! No, don\'t! Look where you\'re GOING! But look UP!', lou: 'Four inches. Lovely.', bev: 'I\'d have waited for this.', pim: 'I\'m getting ALL of it!', finch: 'Page ninety-one. Still.', ines: 'It should\'ve been called Ines!' },
    },
  ],
  jobs: [
    { id: 'job-puddles', job: true, name: 'Every Puddle', giver: 'juno', after: 'down-the-drain', xp: 260, rain: 0.8, ask: 'There\'s eight good puddles between here and the plaza. I\'m not allowed. You\'re not me. Get ALL of them, and tell me how deep.',
      stages: [{ type: 'get', items: [[44.8, 52], [44.6, 38], [42.4, 24], [41.6, 10], [24, 40], [8, 40], [-8, 40], [-24, 40]], r: 2.4, time: 50, text: 'Through all eight puddles' }], medals: [17, 24, 50], win: 'How deep was the third one? That deep? I KNEW it.' },
    { id: 'job-on-the-line', job: true, name: 'On the Line', giver: 'lou', after: 'four-inches', xp: 300, ask: 'My line\'s four inches wide. I\'ll give you six feet, because I\'m soft. Go down the middle of it, all the way, and don\'t wander. Wandering is how you get curves.',
      stages: [{ type: 'gates', start: { x: 42, z: 200, yaw: Math.PI }, pts: [[42, 184, 2], [42, 168, 2], [42, 152, 2], [42, 136, 2], [42, 118, 2], [42, 100, 2], [42, 82, 2], [42, 64, 2], [42, 46, 2], [42, 28, 2]], time: 60, text: 'Down the middle, start to finish' }], medals: [26, 34, 60], win: 'Straight. Dead straight. You\'d be amazed how many people can\'t do straight.' },
    { id: 'job-page-ninety-one', job: true, name: 'Page Ninety-One', giver: 'finch', after: 'it-goes', xp: 280, ask: 'Over the bench, three times. I\'ll be reading. I won\'t look up. That isn\'t because I\'m not scared. It\'s a very good page.',
      stages: [{ type: 'trick', name: '@bench', n: 3, time: 120, text: 'Over a bench, three times', note: 'Yours will do, or any in the city' }], medals: [30, 60, 120], win: 'Page ninety-two. I read a whole page. Under those conditions.' },
    { id: 'job-yellow-ink', job: true, name: 'In the Book: Yellow', giver: 'bix', after: 'wet-race', xp: 280, ask: 'A page came. In yellow. Very straight handwriting. A bench, some stairs and a slappy, "in that order or any order, I\'m not the boss of you". It\'s signed with a form number.',
      stages: [{ type: 'trick', list: ['@bench', '@stairs', '@slappy'], time: 220, text: 'A bench, some stairs and a slappy' }], medals: [80, 140, 220], win: 'That\'s six colors. The book\'s full of colors. I started it in pencil. I feel a bit silly now.' },
  ],
};

export const GEAR8 = [
  { id: 'hat-rain', slot: 'hat', name: 'Rain Hat', color: '#ffd23f', how: 'Finish "Down the Drain" in the story' },
  { id: 'hoodie-hivis', slot: 'hoodie', name: 'High Visibility', color: '#e6ff3a', glow: 0.25, how: 'Finish "Four Inches" in the story' },
  { id: 'wheels-wet', slot: 'wheels', name: 'Wet Weather', color: '#6fb7d6', how: 'Finish "Wet Race" in the story' },
  { id: 'deck-six', slot: 'deck', name: 'Six Colors', color: '#ffd23f', pattern: 'six', how: 'Finish Chapter Eight' },
  { id: 'shoes-paint', slot: 'shoes', name: 'Wet Paint', color: '#ffcf1f', how: 'Finish every side job in Chapter Eight' },
];
