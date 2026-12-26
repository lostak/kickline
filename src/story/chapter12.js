// Kickline story, Chapter Twelve: Lights Out. The lamps come on at four minutes past nine, and nobody has ever wondered why.
// One night they don't. The first chapter in the dark (dynamo.js, blackout.js): dynamo wheels shine as brightly as you roll,
// and a lamp wakes when they go by under it. Same rules for the words as chapter1.js; put together in book.js.
const L = (who, text) => ({ who, text });
const toE = Math.PI / 2, toW = -Math.PI / 2;
const TILDA = [33.1, -31.75], BOX = [36, -39.4];
// The Round: the one way past every quarter, and back to the box. (corners cut the way you would ride them)
export const ROUND = [[20, -40], [-83, -40], [-83, -140], [-160, -140], [-160, 118], [42, 118], [42, -40]];
const ROUNDS = [[-30, -40, 6], [-77, -40.5, 6], [-83, -60, 6], [-83, -100, 6], [-88, -138, 6], [-120, -140, 6], [-158, -134, 6], [-160, -80, 6], [-160, -20, 6], [-160, 40, 6], [-158, 112, 6], [-120, 118, 6], [-60, 118, 6], [0, 118, 6], [40, 112, 6], [42, 60, 6], [42, 10, 6], [40, -30, 6]];
// where they wait for you to come by, on the sidewalks of it, and round the box when it is over
const ALONG = { ines: [-72, -46.4, 0], juno: [-76, -84, toW], ro: [-76, -122, toW], marlow: [-120, -133.6, Math.PI], wen: [-153, -60, toW], teo: [-153, 36, toW], lou: [-100, 124.4, Math.PI], bev: [-20, 124.4, Math.PI], pim: [35.4, 70, toE], dess: [36, 24, toE] };
const AFTER = { tilda: [33.1, -32, Math.PI], dess: [30.6, -32.2, Math.PI], juno: [29.2, -32.6, Math.PI], ro: [27.8, -32.2, Math.PI], ines: [26.2, -32.6, Math.PI], marlow: [24.6, -32.2, Math.PI], wen: [35, -32.5, Math.PI], teo: [36.4, -32.8, Math.PI], pim: [31.8, -33.4, Math.PI], lou: [37.8, -32.6, Math.PI], bev: [23.2, -32.6, Math.PI] };

export const CAST12 = {
  tilda: { name: 'Tilda', color: '#ffe27a', at: TILDA, yaw: 0, voice: 250, role: 'Turns the lamps on', hidden: true, when: [['nine-oh-four', TILDA, 0]],
    look: { deck: '#ffe27a', hoodie: '#d9772b', pants: '#2c3140', hat: '#ffe27a', shoes: '#2a2320', skin: '#7d4e34', hair: '#c9c4ba', long: true, glasses: true, brow: 0.06 },
    idle: ['Nobody looks at a gray box. That\'s what the gray is for.', 'Four minutes past nine. Three minutes past, if I\'m cold.', 'You can hear them, just before. They sort of breathe in.', 'A hundred and forty-one. I know most of them by their moths.'] },
};

export const CHAPTER12 = {
  id: 'ch12', number: 'Twelve', title: 'Lights Out', ink: '#ffe27a', mood: 'dark',
  shots: [
    { a: [70, 62, -150], b: [52, 54, -128], la: [-10, 0, 0], lb: [-10, 0, 6], text: 'Every evening, at four minutes past nine, the lamps come on. All hundred and forty-one of them. Nobody has ever wondered why.', dur: 7, mood: 'night', title: '<small>Kickline</small>Story mode' },
    { a: [52, 54, -128], b: [46, 51, -120], la: [-10, 0, 6], lb: [-10, 0, 9], text: 'On Thursday they didn\'t.', dur: 5.4, mood: 'dark', power: [0, 0], title: '<small>Chapter Twelve</small>Lights Out' },
  ],
  ending: {
    place: AFTER,
    shots: [
      { a: [64, 78, -156], b: [30, 70, -150], la: [-50, 0, -10], lb: [-52, 0, 0], text: 'All the way round, in {time}. From up on the hill they saw it come on a street at a time, like somebody going through a house.', dur: 9, mood: 'dark', power: [0.12, 1] },
      { a: [40.4, 1.7, -36.4], b: [39.4, 1.62, -36], la: [33, 1.15, -31.4], lb: [32.8, 1.15, -31.4], you: [29.8, -34.6, 0.3], place: { ...AFTER, tilda: [33.1, -31.75, 0] }, text: 'Then Tilda put the switch up. It went clunk. Nothing else happened. Everything was already on.', dur: 7, mood: 'night' },
      { a: [31.4, 1.55, -36.2], b: [31.9, 1.5, -35.4], la: [33, 1.3, -31.6], lb: [33, 1.32, -31.8], you: [29.8, -34.6, 0.3], text: '"Is that what it looks like?" said Tilda. "I\'ve always got my back to it."', dur: 7.5, mood: 'night' },
      { a: [50, 8, -52], b: [56, 13, -60], la: [16, 1, -30], lb: [8, 0, -26], you: [29.8, -34.6, 0.3], text: 'On Friday, at four minutes past nine, the lamps came on. And the whole street stopped, turned round, and said good evening to a gray box.', dur: 9, title: '<small>Four minutes past nine</small>Lights Out', mood: 'night' },
    ],
    card: 'The Nine Oh Four deck is in your Locker. Your dynamo wheels still shine after dark, anywhere you ride.',
  },
  missions: [
    {
      id: 'nine-oh-four', name: 'Nine Oh Four', giver: 'dess', xp: 360, gear: 'wheels-dynamo', mood: 'dark',
      intro: [L('dess', 'Who\'s that? Oh, it\'s you. I know your bearings. I can\'t see a thing.'), L('dess', 'The whole city. No lamps, no windows. I was halfway through a wheel.'), L('dess', 'Here, put these on. I made them for Ines, so I could see where to be worried. There\'s a little dynamo in each one. You roll, it shines. You stop, it doesn\'t.')],
      stages: [
        { type: 'wake', pts: [[-59, -46.9], [-44, -33.1], [1, -46.9]], text: 'Roll along the street, fast enough to shine', note: 'The faster you roll, the brighter your wheels', done: [L('dess', 'Did that LAMP just come on? Do it again! No, don\'t. Come here and tell me how you did it.')] },
        { type: 'talk', who: 'dess', text: 'Tell Dess about the lamps' },
      ],
      outro: [L('dess', 'It shouldn\'t do that. I only wanted it to light up your feet.'), L('dess', 'So they\'re not broken. They\'re asleep. You go by underneath with a dynamo, and it\'s like tapping somebody on the shoulder.'), L('dess', 'But somebody turns them on. Every night. Somebody must. I\'ve lived here forty years, and I\'ve never once asked who.')],
    },
    {
      id: 'the-gray-box', name: 'The Gray Box', giver: 'teo', xp: 360, gear: 'hat-switch', mood: 'dark',
      intro: [L('teo', 'I like the dark. But I like it with edges.'), L('teo', 'Who turns them on? No idea. I\'m always filling the tank. There\'s a clunk, and then there they are.'), L('teo', 'It comes from along there, by the corner. I\'ve looked. There\'s nothing there. There\'s only a gray box.')],
      stages: [{ type: 'talk', who: 'tilda', text: 'Look for a gray box, by the corner of the plaza' }],
      outro: [L('tilda', 'You can see me? Sorry. People don\'t, as a rule.'), L('tilda', 'Tilda. That\'s the switch. It goes down in the morning, and it goes up at four minutes past nine. Nineteen years. That\'s the whole of it.'), L('tilda', 'Tonight it went up, and nothing came on. So I put it down, and up again. I\'ve been doing that ever since.'), L('tilda', 'You woke THREE? By going PAST? ... Then they\'re all right. Oh, thank goodness. They only want somebody to go round. And I\'ve got a stool.')],
    },
    {
      id: 'not-scared', name: 'Not Scared', giver: 'juno', xp: 380, gear: 'hoodie-lantern', mood: 'dark',
      intro: [L('juno', 'I\'m NOT scared. I\'m just saying that first, so we don\'t have to do it later.'), L('juno', 'It\'s only that I know where everything is when it\'s light. And now it might have MOVED.'), L('juno', 'Ro has a flashlight as big as my leg. I\'m going there. I could go by myself. But you could come. In front. With the shining.')],
      stages: [
        { type: 'gates', start: { x: 42, z: 62, yaw: Math.PI }, pts: [[42, 44, 5], [30, 40, 5], [-20, 40, 5.5], [-76, 40, 5.5], [-83, 30, 5.5], [-83, -10, 5.5], [-80, -38, 6], [-50, -40, 6], [-28, -38.4, 6]], keep: 2.5, with: [['juno', 0]], text: 'Take Juno to Ro, and don\'t let the light go out', note: 'Stop, and it goes dark' },
        { type: 'talk', who: 'ro', place: { juno: [-29.6, -32.6, 0.6] }, text: 'Ro is right here' },
      ],
      outro: [L('ro', 'Juno! In the pitch dark? On your own?'), L('juno', 'NOT on my own. That lamp came on. And that one! They came on when I went PAST! That was partly ME!'), L('juno', 'And nothing had moved. I checked all of it.'), L('juno', '... I was a bit scared. But it was behind me, and you were in front.')],
    },
    {
      id: 'the-first-moth', name: 'The First Moth', giver: 'ines', xp: 380, mood: 'dark', cheer: { ines: 'Those are MY WHEELS!' },
      intro: [L('ines', 'Those are MY WHEELS! Dess was making those for ME! They were a SURPRISE! I\'d found them already!'), L('ines', 'It\'s fine. I\'ve got the ones that were halfway. One of them whistles.'), L('ines', 'Everybody\'s waking them up so GENTLY. I want to do a whole block so fast they think it\'s morning. Round the back of the Skyway. Go!')],
      stages: [{ type: 'race', start: { x: -83, z: -58, yaw: Math.PI }, pts: [[-83, -95, 6], [-83, -132, 6], [-92, -140, 6], [-150, -140, 6], [-160, -130, 6], [-160, -85, 6], [-160, -46, 6]], rival: { who: 'ines', v: 6.7 }, text: 'Beat Ines round the block' }],
      outro: [L('ines', 'I\'d have won. I stopped. One of them flickered, and I wasn\'t going to just LEAVE it.'), L('ines', 'And there was a moth. It must have been going round in the dark for hours. It went straight to it. I\'ve never seen anybody so pleased.'), L('ines', 'Don\'t tell people I stopped.')],
    },
    {
      id: 'eleven-names', name: 'Eleven Names', giver: 'dess', xp: 400, mood: 'dark',
      intro: [L('dess', 'I\'ve been thinking about those dynamos. Rolling makes a bit. Sideways makes a LOT.'), L('dess', 'Get right down in it. One hand on the ground, and let the board come round. Two of those, and I want to see it from here.'), L('dess', 'Then go and see your friend with the switch. Take some soup. Nobody\'s taken that person any soup in nineteen years.')],
      stages: [
        { type: 'trick', name: 'Bertslide', n: 2, text: 'Two bertslides: slide, with a hand down', tip: 'storyBert', done: [L('dess', 'I saw THAT. They saw that in Dry Fork.')] },
        { type: 'talk', who: 'wen', text: 'Get some soup from Wen', lines: [L('wen', 'For the lamps? Somebody does the LAMPS? On purpose? Every NIGHT?'), L('wen', 'Take two. Take the lid. Tell them I thought it was the moon.')] },
        { type: 'talk', who: 'tilda', text: 'Take the soup to Tilda' },
      ],
      outro: [L('tilda', 'For me? ... It\'s still hot.'), L('tilda', 'Look, inside the lid of the box. Eleven names. The first one had a ladder, and a pole with a flame on the end. One lamp, and then the next, all the way round. An hour and ten.'), L('tilda', 'I\'m the last one there. Nobody ever thanked any of us. I\'m not complaining. It\'s how you know you did it right.'), L('tilda', 'If anybody ever noticed the lamps, you see, it would be because it was dark.')],
    },
    {
      id: 'all-at-once', name: 'All at Once', giver: 'tilda', xp: 400, mood: 'dark', gear: 'shoes-fuse', blows: true,
      intro: [L('tilda', 'I\'ve had an idea, and I\'ve had soup. There are four fuses, one in each quarter. If they\'re all in tight, I could try the switch again.'), L('tilda', 'They\'re on the poles, down low. Give each of them a turn. You\'ll feel it.')],
      stages: [
        { type: 'get', items: [[-76.2, -56], [-153.2, 57], [-19.4, 124.8], [48, 11.4]], r: 3.4, text: 'Turn the four fuses', note: 'One in each quarter of the city' },
        { type: 'talk', who: 'tilda', text: 'Tell Tilda they\'re in' },
      ],
      outro: [L('tilda', 'All four? Right. Everybody stand back. There\'s nobody here. You stand back.'), L('tilda', 'Here goes. All of them, all at once ...'), L('tilda', '... Oh. That\'s even the ones you did.'), L('tilda', 'Well, there. I should know better. You don\'t wake a whole house by shouting in the hall. You go round. One door, and then the next.')],
    },
    {
      id: 'the-round', name: 'The Round', giver: 'tilda', xp: 1200, gear: 'deck-ninefour', finale: true, mood: 'dark', hear: 20, place: ALONG,
      intro: [L('tilda', 'The first one of us did it with a ladder. All the way round, one after the other, and home before it could cool. It has to be one go.'), L('dess', 'I\'ve made some more wheels. I\'ve made ten more sets. Don\'t look in the van.'), L('dess', 'We\'ll be along the way. You come by, we come with you. The more of us there are, the brighter it gets.'), L('tilda', 'Don\'t let it go out. I\'ll be here, with my hand on it. I\'ll hear you coming.')],
      stages: [{ type: 'gates', start: { x: 20, z: -40, yaw: toW }, pts: ROUNDS, keep: 3, time: 205, slip: 3, with: [['ines', 1], ['juno', 3], ['ro', 4], ['marlow', 5], ['wen', 7], ['teo', 9], ['lou', 11], ['bev', 13], ['pim', 15]], text: 'The whole round, and don\'t let it go out', note: 'A slam costs you 3 seconds' }],
      outro: [],
      cheer: { ines: 'I SAW YOU FROM THE SKYWAY!', juno: 'You\'re doing it! It\'s all coming ON!', ro: 'Look BEHIND you! No, don\'t!', marlow: 'Listen to them hum. B flat.', wen: 'It is NOT the moon!', teo: 'There are the edges!', lou: 'I can see my LINES!', bev: 'Room for one more?', pim: 'I can film again! I can film EVERYTHING!', dess: 'Knees! Nearly there!', tilda: 'I can hear you!' },
    },
  ],
  jobs: [
    { id: 'job-batteries', job: true, name: 'Batteries', giver: 'ro', after: 'not-scared', xp: 300, mood: 'dark', ask: 'This thing eats batteries like Wen eats batteries. That came out wrong. Can you get these to Wen, before the soup goes cold in the dark?',
      stages: [{ type: 'gates', start: { x: -24, z: -40, yaw: toE }, pts: [[10, -40, 6], [38, -38, 6], [42, -10, 5], [42, 30, 5], [42, 62, 5], [48, 74, 6]], keep: 2.5, time: 60, slip: 3, text: 'Batteries for Wen, and keep your light on', note: 'A slam costs you 3 seconds' }], medals: [19, 27, 60], win: 'Wen sent some back. They\'re dumplings. They\'re the same size.' },
    { id: 'job-glow', job: true, name: 'Only What Shines', giver: 'pim', after: 'eleven-names', xp: 320, mood: 'dark', ask: 'I can only film what shines, and tonight that\'s you. A grind, a flip, and one of those with the hand down. In the plaza. I\'ll follow the sparks.',
      stages: [{ type: 'trick', list: ['@rail', '@flip', 'Bertslide'], zone: 'harbor-plaza', time: 120, text: 'A grind, a flip and a bertslide in the plaza' }], medals: [35, 65, 120], win: 'It\'s mostly black. It\'s the best thing I\'ve ever shot.' },
    { id: 'job-moths', job: true, name: 'Before the Moths Notice', giver: 'ines', after: 'the-round', xp: 340, mood: 'dark', ask: 'Tilda can turn it all off again for five minutes, if you ask nicely. I asked nicely! Every lamp on the long street, before the moths notice. Any way round.',
      stages: [{ type: 'wake', start: { x: -160, z: -150, yaw: 0 }, pts: [-123, -108, -93, -78, -63, -18, -3, 12, 27, 42, 57, 72, 87, 102].map((z) => [[-108, -78, -18, 12, 42, 72, 102].includes(z) ? -166.8 : -153.2, z]), time: 90, slip: 3, text: 'Wake every lamp on the long street', note: 'A slam costs you 3 seconds' }], medals: [34, 50, 90], win: 'One of them noticed. It\'s fine. It\'s a friend of mine.' },
    { id: 'job-round-again', job: true, name: 'An Hour and Ten', giver: 'tilda', after: 'the-round', xp: 420, mood: 'dark', ask: 'The first name in the lid took an hour and ten, with a ladder. I\'d like to write a time next to yours. I\'ll put them out. You go round.',
      stages: [{ type: 'gates', start: { x: 20, z: -40, yaw: toW }, pts: ROUNDS, keep: 3, time: 190, slip: 3, text: 'The whole round, against the clock', note: 'A slam costs you 3 seconds' }], medals: [100, 128, 190], win: 'I\'ve written it in the lid. Twelve names, now. Yours has got a little moth next to it.' },
  ],
};

export const GEAR12 = [
  { id: 'wheels-dynamo', slot: 'wheels', name: 'Dynamo', color: '#ffe9a0', how: 'Finish "Nine Oh Four" in the story' },
  { id: 'hat-switch', slot: 'hat', name: 'Gray Box', color: '#9aa1a8', how: 'Finish "The Gray Box" in the story' },
  { id: 'hoodie-lantern', slot: 'hoodie', name: 'Lantern', color: '#e0a03c', how: 'Finish "Not Scared" in the story' },
  { id: 'shoes-fuse', slot: 'shoes', name: 'Fuse', color: '#ff6a3c', how: 'Finish "All at Once" in the story' },
  { id: 'deck-ninefour', slot: 'deck', name: 'Nine Oh Four', color: '#ffe27a', pattern: 'dots', how: 'Finish Chapter Twelve' },
  { id: 'hat-moth', slot: 'hat', name: 'Moth', color: '#d8cdb4', how: 'Finish every side job in Chapter Twelve' },
];
