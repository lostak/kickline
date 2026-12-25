// Kickline story, Chapter Four: Chalk. Somebody small has been drawing lines of their own, and this time you are
// the one who follows. Same rules for the words as chapter1.js; put together in book.js.
const L = (who, text) => ({ who, text });

export const CAST4 = {
  juno: { name: 'Juno', color: '#c58bff', at: [47, 64], yaw: -Math.PI / 2, voice: 780, role: 'Ten and a half', size: 0.8, hidden: true, when: [['size-two', [47, 64], -Math.PI / 2]],
    look: { deck: '#c58bff', hoodie: '#ff9f1c', pants: '#3a4a6b', hat: '#c58bff', shoes: '#f4f4f6', skin: '#8d5a3c', hair: '#1d1512', long: true, brow: 0.15 },
    idle: ['I\'m drawing. Don\'t stand on it.', 'Eleven falls. New record.', 'Do pigeons know they\'re on roofs?', 'You\'re my second favourite. Gerald\'s first.'] },
};

// Juno's lines. The first two go through things, because that's how you can tell they're Juno's
const HOME = [[42.9, 66], [42.9, 8], [42.9, -41.4], [-6, -41.4], [-40, -41.4], [-40, -8], [-22, 0], [6, 1]];
const RAIN = [[100, 2.6], [60, 2.6], [42.9, 2.6], [42.9, -41.4], [-6, -41.4], [-40, -41.4], [-40, -8], [-22, 0], [6, 1]];
const CROWD = { dess: [44.6, 60], marlow: [44.6, 57.6], vale: [39.4, 60], finch: [39.4, 57.6], ines: [44.6, 62.4], pim: [39.4, 63], juno: [42, 60.5] };

export const CHAPTER4 = {
  id: 'ch4', number: 'Four', title: 'Chalk',
  shots: [
    { a: [-236, 92, 238], b: [-210, 80, 212], la: [0, 0, 0], lb: [6, 0, -6], text: 'It said "The end." Everybody saw it. There was music.', dur: 5, title: '<small>Kickline</small>Story mode' },
    { a: [-33, 1.5, -46], b: [-30, 1.1, -42.5], la: [-14, 0, -40], lb: [-12, 0, -40], text: 'Then, on Monday, there was another line. In chalk. Going the wrong way round the plaza.', dur: 5.4, chalk: 'not-ours' },
    { a: [6, 3.6, -20], b: [8.5, 3, -18.5], la: [20, 0.4, -11], lb: [21, 0.3, -11], text: 'It went straight off the top of the stairs. It didn\'t slow down.', dur: 5.2, title: '<small>Chapter Four</small>Chalk', chalk: 'not-ours', at: 'harbor-plaza' },
  ],
  ending: {
    place: { juno: [8.4, 3.4, Math.PI], dess: [5, 5, Math.PI], finch: [6.7, 5.4, Math.PI], marlow: [10.1, 5.4, Math.PI], wen: [11.8, 5, Math.PI], vale: [3.4, 4.4, Math.PI], ines: [13.4, 4.4, Math.PI], pim: [8.4, -4, 0] },
    shots: [
      { a: [8.4, 3.4, -7.6], b: [8.4, 2.2, -5.4], la: [8.4, 0.9, 4], lb: [8.4, 0.95, 4], you: [10.4, 2.2, Math.PI], text: 'The whole of Juno\'s line. Juno stopped twice. It still counts. Juno made the rules.', dur: 6 },
      { a: [33, 2.1, -40.6], b: [30.5, 1.7, -40.6], la: [19, 0, -40.4], lb: [16, 0, -40.4], text: 'On Sunday it rained, exactly when Marlow\'s knee had said. By Monday there was nothing there.', dur: 7, rain: true, wash: true, chalk: 'chalk' },
      { a: [33, 2.1, -40.6], b: [22, 52, -100], la: [19, 0, -40.4], lb: [8, 0, -14], text: 'On Tuesday there was a green one.', dur: 8, title: '<small>To be continued</small>In green', ink: '#7dff8a', chalk: 'chalk' },
    ],
    card: 'The Chalk deck is in your Locker. Look down now and then. There may be a line.',
  },
  missions: [
    {
      id: 'not-ours', name: 'Not Our Line', giver: 'pim', xp: 240, chalk: [[-24, -7], [-40, -10], [-40, -41.4], [-6, -41.4], [-6, -11], [4, -11], [28, -11]], doodles: [['arrow', -42, -24, Math.PI], ['star', -20, -38.3, Math.PI / 2], ['arrow', -6, -26, 0]],
      intro: [L('pim', 'Okay, so I went to film some pavement. For texture. And there\'s a LINE on it.'), L('pim', 'It\'s purple. It\'s got a star on it. I asked everybody. Nobody\'s admitting to the star.'), L('pim', 'Follow it? I\'ll film your feet. Your feet are very expressive.')],
      stages: [
        { type: 'gates', pts: [[-39, -14, 6], [-38, -39, 6], [-6, -38, 6], [-6, -14, 5]], text: 'Follow the chalk' },
        { type: 'trick', name: '@stairs', zone: 'harbor-plaza', text: 'Follow it down the stairs', tip: 'storyStairs', done: [L('pim', 'Your feet did a FACE.')] },
        { type: 'talk', who: 'dess', text: 'Ask Dess whose line it is' },
      ],
      outro: [L('dess', 'Not ours. Ours is orange. Ours goes round things.'), L('dess', 'There\'s more of it out by the Spillway. I followed it on foot. It goes through a table.'), L('dess', 'Not round the table. Through it. Who taught this person geometry?')],
    },
    {
      id: 'through-lunch', name: 'Through Lunch', giver: 'dess', xp: 260, chalk: [[118, 2.6], [132, 4.4], [138, 14], [160, 14]], doodles: [['arrow', 126, 7.4, Math.PI / 2], ['sandwich', 142, 16.4, Math.PI / 2], ['star', 156, 12, Math.PI / 2]],
      intro: [L('dess', 'Picnic Corner. There\'s a line, there\'s a lunch table, and there\'s a drawing of a sandwich.'), L('dess', 'Nobody draws a line through a table unless they mean OVER. Go and see if it can be done.')],
      stages: [
        { type: 'go', to: [138.5, 14], r: 6, text: 'Find the line at Picnic Corner' },
        { type: 'trick', name: '@table', text: 'Follow it over a lunch table', tip: 'storyTable', done: [L('dess', 'So it can be done. That\'s worse. That means they KNOW.')] },
        { type: 'talk', who: 'ines', text: 'Show Ines the footprint' },
      ],
      outro: [L('ines', 'That\'s a shoe print. In purple. That\'s a size two. That\'s a TINY person.'), L('ines', 'I had size twos once. I was unstoppable. Hang on. Hang on. Don\'t turn round.'), L('ines', 'There\'s somebody behind that lamp post, and it\'s a very thin lamp post.')],
    },
    {
      id: 'size-two', name: 'Size Two', giver: 'ines', xp: 320, chalk: [[-46, -41.4], [-81.6, -41.4], [-81.6, 41.4], [42.9, 41.4], [42.9, 62]], doodles: [['pigeon', -85.4, -10, Math.PI], ['arrow', -60, 38.6, Math.PI / 2], ['star', 0, 38.6, Math.PI / 2], ['arrow', 44.7, 50, 0]],
      intro: [L('ines', 'They\'re drawing WHILE they ride. Okay, that\'s actually very cool. Be normal.'), L('ines', 'Don\'t race them. I\'d race them, and then they\'d cry, and then I\'d cry. Just keep up.')],
      stages: [
        { type: 'follow', start: { x: -40, z: -41.4, yaw: -Math.PI / 2 }, pts: [[-81.6, -41.4], [-81.6, 41.4], [42.9, 41.4], [42.9, 62]], lead: { who: 'juno', v: 5.8 }, r: 17, lose: 5, text: 'Keep up with whoever that is', note: 'Stay close. No need to overtake' },
        { type: 'talk', who: 'juno', place: { juno: [47, 64] }, text: 'Say hello' },
      ],
      outro: [L('juno', 'You\'re the one from the line! I saw you! That\'s my window! It was five in the MORNING!'), L('juno', 'There were six of you and a pigeon. I counted. So now I\'m making one. It\'s better than yours. It\'s got a table in it.'), L('juno', 'I can\'t do any of it. I only know how to go and how to fall. That\'s why I need a checker. You\'re the checker.')],
    },
    {
      id: 'upside-down', name: 'Upside Down', giver: 'juno', xp: 340, gear: 'wheels-chalk', chalk: [[-83, 24], [-90, 28], [-97, 30]], doodles: [['flip', -89.6, 25.4, -Math.PI / 2], ['flip', -89.6, 31.4, -Math.PI / 2]],
      intro: [L('juno', 'Next bit\'s at the pools. I drew a person, but I drew them the wrong way up by accident.'), L('juno', 'Then I thought, wait. CAN people be the wrong way up? On purpose? Can you check?')],
      stages: [
        { type: 'trick', name: '@plant', zone: 'moon-bowl', text: 'One handplant at the Moon Pools', tip: 'storyPlant', done: [L('juno', 'THEY CAN! PEOPLE CAN BE UPSIDE DOWN!')] },
        { type: 'talk', who: 'marlow', text: 'Explain yourself to Marlow' },
      ],
      outro: [L('marlow', 'Upside down, on my coping. Before noon. I haven\'t seen that since I had hair on the top part.'), L('marlow', 'Tell the kid it\'s good work. Tell the kid something else, too. My knee says rain. Sunday.'), L('marlow', 'Chalk and rain. I don\'t need a knee to tell me how that goes.')],
    },
    {
      id: 'for-keeps', name: 'For Keeps', giver: 'dess', xp: 300,
      intro: [L('dess', 'Rain on Sunday, and the whole thing\'s in chalk. No. Not again. I\'m not watching another line go nowhere.'), L('dess', 'Take the kid this. Real paint. Twenty years, guaranteed. I should know.')],
      stages: [
        { type: 'talk', who: 'juno', text: 'Give Juno the paint that lasts', lines: [L('juno', 'It never comes off? Ever? Then where do I put the next one?'), L('juno', 'You guys had paint, and it took you twenty years. Mine\'s gone on Sunday, so everybody has to hurry up. It\'s a FEATURE.'), L('juno', 'Tell Dess thank you. Can you get my chalk, though? I had a bag. The bag had a hole. I found the hole at the end.')] },
        { type: 'get', items: [[42, 50], [42, 24], [42, 2], [42, -24], [28, -38], [8, -38]], r: 2.8, time: 38, text: 'Pick up the chalk Juno dropped' },
        { type: 'talk', who: 'dess', text: 'Give Dess the paint back' },
      ],
      outro: [L('dess', '"Then where do I put the next one."'), L('dess', '...'), L('dess', 'Ten and a half. I\'m fifty-eight. Don\'t tell Finch that made me sit down.')],
    },
    {
      id: 'eleven', name: 'Eleven', giver: 'juno', xp: 300, gear: 'hat-juno', chalk: [[42.9, 66], [42.9, 8], [42.9, -40]], doodles: [['arrow', 44.7, 28, Math.PI], ['star', 44.7, -12, Math.PI]],
      intro: [L('juno', 'It\'s my line, so I have to do it. That\'s the rule. I just made it up, but it\'s a rule.'), L('juno', 'Will you go in front? If you bend your knees, I\'ll bend my knees. I don\'t know what it does yet.')],
      stages: [
        { type: 'gates', start: { x: 42, z: 66, yaw: Math.PI }, pts: [[42, 40, 6], [42, 8, 6], [42, -20, 6], [36, -36, 6]], with: [['juno', 0]], text: 'Take Juno down Harbor Street', note: 'No clock. No hurry', done: [L('juno', 'I didn\'t fall! I fell once! It was quiet, though!')] },
        { type: 'trick', name: 'Manual', text: 'Show Juno a manual', tip: 'storyManual' },
        { type: 'talk', who: 'juno', place: { juno: [47, 64] }, text: 'See how Juno got on' },
      ],
      outro: [L('juno', 'Eleven! I fell off ELEVEN times! And then one time I didn\'t!'), L('juno', 'The one looks bigger if you write it next to the eleven. I wrote it on the wall. In chalk. Relax.')],
    },
    {
      id: 'the-rude-bit', name: 'The Rude Bit', giver: 'finch', xp: 360, chalk: [[-212, -218], [-212, -188]], doodles: [['pigeon', -208, -210, 0], ['arrow', -208, -196, 0]],
      intro: [L('finch', 'Come and look at this. No, up. The kid\'s drawn it across the roofs. Across my ROOFS.'), L('finch', 'It gets to the edge, it stops, and it starts again on the next one. There\'s an alley in the middle with a sad face in it.'), L('finch', 'I sat up there every Tuesday for years. Never once thought of drawing on it. Go on, then. Check it.')],
      stages: [
        { type: 'trick', start: { x: -212, z: -218, yaw: 0 }, name: '@gap', n: 2, text: 'Clear two alleys, roof to roof', note: 'Land in an alley? Restart puts you back on the roof' },
        { type: 'talk', who: 'odette', text: 'Ask Odette how it looked from the bench' },
      ],
      outro: [L('odette', 'Gerald watched the whole thing, dear. He says it\'s the first line in this city that makes sense from above.'), L('odette', 'He also ate some of it. He\'s got a purple beak. I haven\'t told him.')],
    },
    {
      id: 'faster-than-weather', name: 'Faster than Weather', giver: 'marlow', xp: 380, chalk: RAIN, doodles: [['rain', 80, 2.2, -Math.PI / 2], ['arrow', 44.7, -16, Math.PI], ['star', 10, -38.3, -Math.PI / 2]],
      intro: [L('marlow', 'Knee was wrong. It isn\'t Sunday. Well, it is Sunday. It\'s today. Today\'s Sunday.'), L('marlow', 'There\'s a cloud over the Spillway the size of a mistake. The kid\'s still drawing the last bit.'), L('marlow', 'Run the end of it, before it\'s wet. Somebody has to say it goes. Breathe on the corners.')],
      stages: [
        { type: 'gates', start: { x: 118, z: 4, yaw: -Math.PI / 2 }, pts: [[100, 4, 6], [60, 4, 6], [42, 0, 6], [42, -30, 6], [28, -39, 6], [-6, -40, 6], [-37, -39, 6], [-39, -9, 6], [-20, 0, 6], [6, 1, 6]], time: 44, slip: 3, text: 'Outrun the rain to the plaza', note: 'A slam costs you 3 seconds' },
        { type: 'talk', who: 'pim', text: 'Tell Pim it goes' },
      ],
      outro: [L('pim', 'It GOES? The whole thing goes? Through the table, off the stairs, over the ROOFS?'), L('pim', 'Then we need everybody. Wen\'s ramp, right now. Somebody go and wake up Dess. Not me. Not again.')],
    },
    {
      id: 'chalk', name: 'Chalk', giver: 'juno', xp: 900, gear: 'deck-chalk', finale: true, washed: true, meet: CROWD, place: { pim: [-24, 4], wen: [57.5, 72.6] }, chalk: HOME, doodles: [['arrow', 44.7, 40, Math.PI], ['star', 44.7, 16, Math.PI], ['pigeon', 44.7, -20, Math.PI], ['arrow', 10, -38.3, -Math.PI / 2], ['sandwich', -20, -38.3, -Math.PI / 2], ['star', -37.8, -18, 0]],
      intro: [L('juno', 'You all came! You\'re all so OLD! Okay. These are the rules.'), L('juno', 'I go in front. Everybody stays behind me. Nobody overtakes. If I stop, it\'s because I\'m looking at something.'), L('dess', 'We go behind the ten-year-old.'), L('juno', 'And a HALF.'), L('dess', '... Knees, everybody. Bend them.')],
      stages: [
        { type: 'follow', start: { x: 42.9, z: 68, yaw: Math.PI }, pts: HOME.slice(1), lead: { who: 'juno', v: 5.2 }, r: 18, lose: 6, with: [['dess', 0], ['finch', 0], ['ines', 0], ['vale', 0], ['marlow', 0]], text: 'Follow Juno', note: 'This time, you\'re behind' },
      ],
      outro: [],
      cheer: { pim: 'I\'ve got TWO batteries!', wen: 'Soup! After! All of you!' },
    },
  ],
  jobs: [
    { id: 'job-steps', job: true, name: 'Clip: Stairs', giver: 'pim', after: 'not-ours', xp: 200, ask: 'People love stairs. I don\'t know why. They\'re just a floor that gave up. Three sets, two minutes, and I\'ll cut it to something sad.',
      stages: [{ type: 'trick', name: '@stairs', n: 3, time: 120, text: 'Clear three sets of stairs', tip: 'storyStairs' }], medals: [32, 65, 120], win: 'I put a cello on it. I cried at a FLOOR.' },
    { id: 'job-tables', job: true, name: 'Clear the Tables', giver: 'wen', after: 'through-lunch', xp: 200, ask: 'Three lunch tables, out by the Spillway. When I say clear the tables, I mean plates. But I have seen what you people do. Fine. Three.',
      stages: [{ type: 'trick', start: { x: 137.5, z: 14, yaw: Math.PI / 2 }, name: '@table', n: 3, time: 90, text: 'Jump three lunch tables', tip: 'storyTable' }], medals: [22, 45, 90], win: 'Nobody spilled. You are hired. You are not paid, but you are hired.' },
    { id: 'job-ink', job: true, name: 'In the Book: Upside Down', giver: 'bix', after: 'upside-down', xp: 240, ask: 'A kid came in and drew in the book. In CHALK. It\'s a person upside down with a question mark. Answer it. Three times, on my coping.',
      stages: [{ type: 'trick', name: '@plant', n: 3, zone: 'vert-yard', time: 150, text: 'Three handplants at the Vert Yard', tip: 'storyPlant' }], medals: [40, 80, 150], win: 'I wrote "yes" next to it. In pen.' },
    { id: 'job-feet', job: true, name: 'Best Foot Forward', giver: 'dess', after: 'eleven', xp: 200, ask: 'Before anybody could ollie, we put a foot down and jumped. Three kinds: front foot, back foot, no hurry. Show the kid. Show me, a bit.',
      stages: [{ type: 'trick', list: ['No Comply', 'Fastplant', 'Boneless'], time: 120, text: 'One of each foot jump', tip: 'storyFoot' }], medals: [25, 55, 120], win: 'That\'s how old I am. That one. The middle one.' },
    { id: 'job-weather', job: true, name: 'Rematch: Weather', giver: 'marlow', after: 'faster-than-weather', xp: 260, ask: 'Clouds are back. Different clouds. Same knee. Go again, and this time don\'t look up at it.',
      stages: [{ type: 'gates', start: { x: 118, z: 4, yaw: -Math.PI / 2 }, pts: [[100, 4, 6], [60, 4, 6], [42, 0, 6], [42, -30, 6], [28, -39, 6], [-6, -40, 6], [-37, -39, 6], [-39, -9, 6], [-20, 0, 6], [6, 1, 6]], time: 44, slip: 3, text: 'Outrun the rain to the plaza', note: 'A slam costs you 3 seconds' }], medals: [29, 34, 44], win: 'Dry as a pool. A dry one.' },
  ],
};

export const GEAR4 = [
  { id: 'wheels-chalk', slot: 'wheels', name: 'Chalk Dust', color: '#e7d3ff', glow: 0.25, how: 'Finish "Upside Down" in the story' },
  { id: 'hat-juno', slot: 'hat', name: 'Ten and a Half', color: '#c58bff', how: 'Finish "Eleven" in the story' },
  { id: 'deck-chalk', slot: 'deck', name: 'Chalk', color: '#c58bff', pattern: 'stars', glow: 0.2, how: 'Finish Chapter Four' },
  { id: 'shoes-chalk', slot: 'shoes', name: 'Size Two', color: '#d9b8ff', how: 'Finish every side job in Chapter Four' },
];
