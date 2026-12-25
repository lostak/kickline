// Kickline story, Chapter Five: In Green. Somebody is putting back every line the five ever lost. Same rules for the
// words as chapter1.js; put together in book.js. `mood`: the light a mission or a picture has, whatever light the
// city has been set to.
const L = (who, text) => ({ who, text });

export const CAST5 = {
  teo: { name: 'Teo', color: '#7dff8a', at: [22, -31.2], yaw: 0, voice: 240, role: 'Nights', kit: 'washer', hidden: true, when: [['before-the-birds', [22, -31.2], 0]],
    look: { deck: '#7dff8a', hoodie: '#2f8f6a', pants: '#26352f', hat: '#26352f', shoes: '#15151a', skin: '#7a4a30', hair: '#b9b4a8', beard: true },
    idle: ['Mind the wet bit.', 'Four till six. Best two hours there are.', 'Gum. It\'s always gum.', 'I\'ve never been on one. I\'ve swept up after plenty.'] },
};

// Where the wall is that Dess once went up: the end of the line, twice
const WALL = [-59.02, -13], AT_WALL = { dess: [-53.4, -20.4, 0.4], marlow: [-51.9, -20.8, 0.3], teo: [-50.4, -20.6, 0.2], juno: [-48.4, -20.2, 0], finch: [-47.1, -20.8, -0.1], vale: [-45.6, -20.6, -0.2], wen: [-44.1, -20.4, -0.3], ines: [-54.9, -19.8, 0.6], pim: [-47, -6.6, Math.PI] };
const WAITING = { juno: [19.4, -31.4], ines: [17.8, -31.2], finch: [16.2, -31.4], dess: [25.4, -31.2], marlow: [27, -31.4], vale: [28.6, -31.2], wen: [30.2, -31.4], pim: [21, -28.6] };
// all of them, end to end
const ALL = [[-150, 119.4], [-81.6, 119.4], [-81.6, 38.6], [42.9, 38.6], [42.9, -41.4], [-40, -41.4], [-40, -13], [-57.4, -13]];

export const CHAPTER5 = {
  id: 'ch5', number: 'Five', title: 'In Green', ink: '#7dff8a',
  shots: [
    { a: [-120, 74, 190], b: [-96, 62, 168], la: [0, 0, 10], lb: [4, 0, 0], text: 'On Sunday the rain took Juno\'s line. By Monday there was nothing there.', dur: 5, title: '<small>Kickline</small>Story mode' },
    { a: [47.6, 1.5, 52], b: [46.8, 1.2, 44], la: [44, 0, 34], lb: [44, 0, 28], text: 'On Tuesday there was a green one. Very neat. Not one wobble.', dur: 5.4, chalk: 'green-one' },
    { a: [41.4, 1.1, 17], b: [42.6, 0.8, 15.2], la: [45.2, 0.1, 21], lb: [45.3, 0.1, 21], text: 'It went along, minding its own business, and then it climbed up on the curb.', dur: 5.4, title: '<small>Chapter Five</small>In Green', chalk: 'green-one' },
  ],
  ending: {
    place: AT_WALL,
    shots: [
      { a: [-55.5, 2.1, -10.2], b: [-54.4, 1.7, -11.6], la: [-49, 1, -20.5], lb: [-49, 1.05, -20.5], you: [-49.2, -18.4, 0.5], text: 'Every line they ever lost, end to end, in {time}. Teo didn\'t sit down once.', dur: 6.5, mood: 'night' },
      { a: [31, 2, 37.4], b: [28, 1.7, 37.6], la: [16, 0, 38.8], lb: [13, 0, 38.8], text: 'At six, Teo washed it all off again. That\'s the job. The corners took a bit longer than usual.', dur: 7.5, wash: true, chalk: 'in-green', mood: 'golden' },
      { a: [-54, 1.3, -11.2], b: [-57, 1.05, -12.6], la: [-59, 1.05, -13], lb: [-59, 1.12, -13], text: 'There\'s one footprint left. Something about a broken brush.', dur: 7.5, title: '<small>To be continued</small>Mind the wet bit', marks: [['shoe', ...WALL, Math.PI / 2, 0.95]], mood: 'golden' },
    ],
    card: 'The In Green deck is in your Locker. Teo is on from four.',
  },
  missions: [
    {
      id: 'green-one', name: 'The Green One', giver: 'juno', xp: 260, chalk: [[44, 58], [44, 27], [45.42, 22], [45.42, 10]], doodles: [['arrow', 44, 61, Math.PI], ['moon', 47.4, 27, -Math.PI / 2]],
      intro: [L('juno', 'It isn\'t MINE! I don\'t have green. I asked for green and I got a scarf.'), L('juno', 'And look at it. It\'s got no wobbles. I have a LOT of wobbles. A grown up did this, and they did it slowly.'), L('juno', 'You\'re still the checker. Can you check it? It does something funny by the curb.')],
      stages: [
        { type: 'gates', pts: [[43.6, 48, 5], [43.6, 28, 5]], text: 'Follow the green line' },
        { type: 'trick', name: '@slappy', text: 'Go up the curb where the line does', tip: 'storySlappy', done: [L('juno', 'You didn\'t JUMP! You just sort of argued with it!')] },
        { type: 'talk', who: 'marlow', text: 'Ask Marlow who skates curbs like that' },
      ],
      outro: [L('marlow', 'No jump, just lean on it and mean it? That\'s a slappy. That\'s not a trick, that\'s my entire youth.'), L('marlow', 'And there\'s a crescent next to it. That\'s my mark. That\'s not LIKE one of mine. I drew that. The summer before the big one.'), L('marlow', 'It was washed off by the next morning. That\'s twenty-one years. So who\'s been carrying it about?')],
    },
    {
      id: 'one-foot-up', name: 'One Foot Up', giver: 'marlow', xp: 300, gear: 'wheels-green', chalk: [[-37, -13], [-57.4, -13]], doodles: [['arrow', -46, -10, -Math.PI / 2], ['shoe', ...WALL, Math.PI / 2, 0.95]],
      intro: [L('marlow', 'There\'s another one, this side of the plaza. Goes straight at a building and stops. There\'s a footprint on the bricks.'), L('marlow', 'Waist high. So either that\'s a wallplant, or somebody lost an argument with an office.')],
      stages: [
        { type: 'go', to: [-44, -13], r: 6, text: 'Find the footprint on the wall' },
        { type: 'trick', name: '@wallplant', text: 'Put a foot on the wall and come back off it', tip: 'storyWall', done: [L('marlow', 'Ha! The wall lost.')] },
        { type: 'talk', who: 'dess', text: 'Ask Dess about the shoe' },
      ],
      outro: [L('dess', 'That\'s my shoe. That is my actual shoe. I had that heel done in the spring, look at it.'), L('dess', 'I drew that on a Thursday. Friday morning, gone. I blamed Marlow. For eight months.'), L('dess', '... Marlow never touched it. Oh, I\'m going to have to be nice to Marlow.')],
    },
    {
      id: 'everybodys', name: 'Everybody\'s', giver: 'dess', xp: 280, chalk: [[31, 32.6], [-36, 32.6]], also: [[[34, -31.6], [6, -31.6]], [[-10, -31.6], [-52, -31.6]]], doodles: [['wave', 14, 30, Math.PI / 2], ['star', -30, 30, Math.PI / 2], ['moon', 30, -29, -Math.PI / 2], ['flip', -20, -29, -Math.PI / 2]],
      intro: [L('dess', 'If there\'s mine and there\'s Marlow\'s, there\'ll be more. We did one a week that summer, the five of us. None of them lasted a day.'), L('dess', 'Go right round the plaza. Look down. Tell me how many somebody\'s put back.')],
      stages: [
        { type: 'get', items: [[-28, 32.6], [14, 32.6], [35, -26], [6, -31.6], [-40, -31.6]], r: 2.8, text: 'Find the green marks round the plaza' },
        { type: 'talk', who: 'vale', place: { vale: [-73, -50] }, text: 'Show Vale what you found' },
      ],
      outro: [L('vale', 'That\'s all of them. Every line we lost that summer. I\'d forgotten half of these. I\'d forgotten MINE.'), L('vale', 'And they\'re right. Every corner. You\'d have to look at a line for a very long time to get it that right. Up close. On your knees.'), L('vale', 'Nobody\'s about at that hour except Odette. And Odette only talks if you ask after the pigeon.')],
    },
    {
      id: 'before-the-birds', name: 'Before the Birds', giver: 'odette', xp: 360, mood: 'night',
      intro: [L('odette', 'Gerald is very well, dear, thank you for asking. He saw the whole thing. He doesn\'t sleep. He just closes one eye at a time.'), L('odette', 'Four in the morning, he says. There\'s an orange light and a hum. A tidy sort of hum. It goes up toward the plaza, and behind it the road is wet.'), L('odette', 'And sometimes, behind the wet, the road is green. Go tonight. Take a jumper.')],
      stages: [
        { type: 'gates', start: { x: -84, z: 108, yaw: Math.PI }, pts: [[-83, 78, 6], [-82, 48, 6], [-64, 39, 6], [-20, 38.6, 6], [28, 38.6, 6], [42, 24, 6], [42, -8, 6], [41, -33, 6], [26, -38, 6]], time: 52, slip: 3, text: 'Follow the hum to the plaza', note: 'A slam costs you 3 seconds' },
        { type: 'talk', who: 'teo', place: { teo: [22, -31.2] }, text: 'See who is out at four' },
      ],
      outro: [L('teo', 'Mind the wet bit. No. That\'s the wet bit. Everybody stands on the wet bit.'), L('teo', 'Teo. Nights. I wash the streets. Thirty years, four till six. Every line anybody ever drew on them, I\'m the one who took it off.'), L('teo', 'You can\'t scrub a thing on your knees for an hour and not learn it. So I started putting them back. The office only buys green.')],
    },
    {
      id: 'what-its-for', name: 'What It\'s For', giver: 'teo', xp: 360, gear: 'hat-teo',
      intro: [L('teo', 'Can I ask you something daft? You\'ll laugh. What are they FOR?'), L('teo', 'I know every one of them by heart. I\'ve just never seen anybody do anything with one. I\'m in bed by seven.'), L('teo', 'There\'s one climbs up on the curb. I always thought whoever drew it had been nudged.')],
      stages: [
        { type: 'trick', list: ['@slappy', '@wallplant', 'Manual'], text: 'Show Teo what the lines mean', tip: 'storyGreen' },
        { type: 'talk', who: 'teo', text: 'Ask Teo if that helped' },
      ],
      outro: [L('teo', 'So the curb is a curb. And the foot is a foot. And that long bit, where I thought the pen had run out...'), L('teo', 'They\'re not pictures. They\'re DIRECTIONS.'), L('teo', 'Thirty years. I\'ve been washing off directions.')],
    },
    {
      id: 'five-in-a-breath', name: 'Five in a Breath', giver: 'wen', xp: 360, chalk: [[43.8, 100], [43.8, 70]], doodles: [['star', 46.9, 82, Math.PI]],
      intro: [L('wen', 'The one outside my window is MINE. Nobody believes me. I was quick! I had knees! I had a smaller pot!'), L('wen', 'Five tricks in one breath. That was the Wen line. No stopping. Not even for soup. Do it once, where Ines can hear about it.')],
      stages: [
        { type: 'line', count: 5, text: 'Bank one line with 5 tricks in it', tip: 'storyLine' },
        { type: 'talk', who: 'wen', text: 'Tell Wen it\'s true' },
      ],
      outro: [L('wen', 'FIVE! You see? I told Ines. Ines laughed. Ines has had soup taken away.'), L('wen', 'This Teo. At four in the morning, who feeds them? Who is open? Nobody is open! Thirty years of nobody!'), L('wen', 'I am putting a pot on. Do not try to stop me. Nobody was going to stop me. Good.')],
    },
    {
      id: 'the-broken-brush', name: 'The Broken Brush', giver: 'finch', xp: 400, mood: 'night', meet: { finch: [-6, -31.4] },
      intro: [L('finch', 'Yes, I came down. Don\'t make a thing of it. There\'s something I need asked, and I can\'t be the one asking.'), L('finch', 'Every line we drew was gone in a day. The big one lasted twenty years. I always said it was good paint.'), L('finch', 'It wasn\'t good paint. I bought that paint. Ask Teo. And get some of Wen\'s soup first. You don\'t ask a person that without soup.')],
      stages: [
        { type: 'talk', who: 'wen', text: 'Fetch a pot of soup from Wen', lines: [L('wen', 'It is hot, it is full, and it has no lid, because somebody has my lid. Dess has my lid.'), L('wen', 'So. Smooth. Like you are carrying a baby, and the baby is soup.')] },
        { type: 'gates', pts: [[43, 58, 6], [42, 24, 6], [42, -8, 6], [41, -33, 6], [26, -38, 6]], time: 28, slip: 4, text: 'Get the soup to Teo while it\'s hot', note: 'Spill it and you lose 4 seconds' },
        { type: 'talk', who: 'teo', text: 'Ask Teo about the orange line', lines: [L('teo', 'Is that soup? At four in the morning? For ME?'), L('teo', '... The orange one. No, that\'s not the paint. That paint\'s rubbish. That\'d come up in an hour.'), L('teo', 'Five in the morning, I had the brush out. And there was a person sat right up on top of the Titan, in the cold, waiting for somebody. You can tell.'), L('teo', 'So I told the office the brush was broken. I\'ve told them every spring since. They think I\'m terrible with brushes.')] },
        { type: 'talk', who: 'finch', place: { finch: [-6, -31.4] }, text: 'Tell Finch' },
      ],
      outro: [L('finch', 'Somebody saw me.'), L('finch', 'Twenty years. I thought I was the only one in the whole city who knew it was there.'), L('finch', 'Right. Wake them up. All of them. Teo knows every line we ever drew, and has never once seen one skated. That stops tonight.')],
    },
    {
      id: 'in-green', name: 'In Green', giver: 'teo', xp: 1000, gear: 'deck-green', finale: true, washed: true, mood: 'night', meet: WAITING, place: AT_WALL, chalk: ALL, doodles: [['arrow', -120, 122, Math.PI / 2], ['moon', -84.8, 80, Math.PI], ['wave', -30, 35.4, Math.PI / 2], ['arrow', 20, 35.4, Math.PI / 2], ['star', 44.7, 0, Math.PI], ['flip', 10, -38.3, -Math.PI / 2], ['arrow', -37, -27, 0], ['shoe', ...WALL, Math.PI / 2, 0.95]],
      intro: [L('teo', 'I did them all. End to end. I\'ve never done them end to end. I got a bit carried away on the corners.'), L('juno', 'It\'s FOUR! I\'m allowed UP! I\'ve never seen four before! It\'s just like night!'), L('dess', 'There was never more than one of these at a time. We\'d draw it, we\'d skate it, it\'d be gone.'), L('teo', 'I\'ve got soup and I\'ve got a wall to lean on. Go on, then. Show me what it says.')],
      stages: [
        { type: 'gates', start: { x: -148, z: 118.6, yaw: Math.PI / 2 }, pts: [[-116, 118.6, 6], [-86, 116, 6], [-82, 88, 6], [-82, 48, 6], [-64, 39, 6], [-20, 38.6, 6], [28, 38.6, 6], [42, 24, 6], [42, -8, 6], [41, -34, 6], [20, -40, 6], [-28, -40, 6], [-40, -26, 6], [-44, -13, 5]], time: 84, slip: 3, with: [['juno', 0], ['dess', 0], ['finch', 0], ['vale', 0], ['marlow', 0], ['ines', 0]], text: 'Skate every line there ever was', note: 'A slam costs you 3 seconds' },
        { type: 'trick', name: '@wallplant', text: 'One foot, right where Dess put it', tip: 'storyWall' },
      ],
      outro: [],
      cheer: { teo: 'That\'s the corner! I KNOW that corner!', pim: 'I\'m filming in the DARK!' },
    },
  ],
  jobs: [
    { id: 'job-curbs', job: true, name: 'Lean On It', giver: 'marlow', after: 'green-one', xp: 220, ask: 'Everybody jumps now. Jump, jump, jump. Like the ground\'s rude. Give me five curbs, no jumping. Just lean on them.',
      stages: [{ type: 'trick', name: '@slappy', n: 5, time: 110, text: 'Five slappies, any curb', tip: 'storySlappy' }], medals: [32, 65, 110], win: 'My knees felt every one of those. In a good way. Mostly.' },
    { id: 'job-walls', job: true, name: 'Eight Months', giver: 'dess', after: 'one-foot-up', xp: 240, ask: 'I owe Marlow eight months of being nice, and I\'m not doing it alone. Four walls. Tell them they\'re from me.',
      stages: [{ type: 'trick', name: '@wallplant', n: 4, time: 130, text: 'Four wallplants, any wall', tip: 'storyWall' }], medals: [38, 75, 130], win: 'I told Marlow it was a lovely crescent. Marlow asked if I was dying.' },
    { id: 'job-round', job: true, name: 'The Round', giver: 'teo', after: 'before-the-birds', xp: 260, mood: 'night', ask: 'This is the round. Right round the middle, back to here. Takes me two hours, but I stop for gum. See what you get.',
      stages: [{ type: 'gates', start: { x: 24, z: -38.6, yaw: -Math.PI / 2 }, pts: [[-6, -39, 6], [-42, -40, 6], [-74, -40, 6], [-82, -28, 6], [-82, 4, 6], [-82, 30, 6], [-66, 39, 6], [-20, 38.6, 6], [28, 38.6, 6], [42, 24, 6], [42, -8, 6], [41, -33, 6], [26, -38, 6]], time: 75, slip: 3, text: 'Once round, and back to Teo', note: 'A slam costs you 3 seconds' }], medals: [41, 52, 75], win: 'You missed all the gum. Quick, though.' },
    { id: 'job-lights', job: true, name: 'Lights Out', giver: 'ines', after: 'before-the-birds', xp: 260, mood: 'night', ask: 'Gull Street, four in the morning, all green lights, nobody about. You and me. Don\'t tell my mom. My mom does this too.',
      stages: [{ type: 'race', start: { x: 48, z: -61, yaw: Math.PI / 2 }, pts: [[88, -61, 6], [128, -61, 7], [172, -61, 6]], rival: { who: 'ines', v: 7 }, text: 'Beat Ines under the street lights' }], medals: [15, 16.5, 18.5], win: 'Okay. Okay! Again tomorrow. I\'m getting proper lights.' },
    { id: 'job-green-ink', job: true, name: 'In the Book: Green', giver: 'bix', after: 'what-its-for', xp: 260, ask: 'Somebody posted a page through my door. Green ink, very neat. Three things on it: a curb, a wall, a lip. It says "please". Go on, it says PLEASE.',
      stages: [{ type: 'trick', list: ['@slappy', '@wallplant', '@plant'], time: 200, text: 'A curb, a wall and a lip', tip: 'storyGreen' }], medals: [60, 115, 200], win: 'I stuck the page in. First one in thirty years I haven\'t had to spell check.' },
  ],
};

export const GEAR5 = [
  { id: 'wheels-green', slot: 'wheels', name: 'Wet Bit', color: '#7dff8a', glow: 0.4, how: 'Finish "One Foot Up" in the story' },
  { id: 'hat-teo', slot: 'hat', name: 'Four till Six', color: '#26352f', how: 'Finish "What It\'s For" in the story' },
  { id: 'deck-green', slot: 'deck', name: 'In Green', color: '#7dff8a', pattern: 'stripes', glow: 0.3, how: 'Finish Chapter Five' },
  { id: 'shoes-green', slot: 'shoes', name: 'Heel Done in Spring', color: '#4fae62', how: 'Finish every side job in Chapter Five' },
];
