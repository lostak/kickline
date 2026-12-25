// Kickline story, Chapter Ten: Seven Corners. Somebody across the bay saw Pim's film, from behind, and wrote to it. The first
// chapter in two towns (towns.js): the 24 goes over the bridge to Fogline Heights, a hill nobody has ridden from top to bottom
// in thirty-one years, because there is nobody on the corners. Same rules for the words as chapter1.js; put together in book.js.
import { TOWN } from '../hilltown.js';
import { BEV_THERE, FRONT, hillAt } from './towns.js';

const L = (who, text) => ({ who, text });
const FOG = 'fogline', S = TOWN.streets, M = TOWN.main, toE = Math.PI / 2, toW = -Math.PI / 2, FRONT_Z = S.at(-1);
// somebody on the sidewalk just below a corner of the main avenue, on the side you come down on, looking at the road
const corner = (k) => [M - 6.1, S[k] + (k === S.length - 1 ? -6.6 : 5.1), toE];
const HOLLIS = [33, FRONT_Z + 9.8, Math.PI], MAGS = corner(4), INES = [-71.4, S[1] + 5.1, toW], JUNO = [30.6, FRONT_Z + 10, Math.PI];
const TOP = { x: M - 1.8, z: S[0] + 5.6, yaw: 0 };
// the way down, a ring at every corner
const DOWN = [...S.slice(1, -1).map((z) => [M - 1.8, z, 4]), [M - 1, FRONT_Z, 5]];
// the winding street: its bends, and the line down the middle of it
const W = TOWN.wind, bend = (t) => [+(W.x + W.wide * Math.sin(t * W.turns * Math.PI * 2) * Math.min(1, t * 10, (1 - t) * 10)).toFixed(1), +(W.z0 + (W.z1 - W.z0) * t).toFixed(1)];
const BENDS = [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => [...bend(t), 3.4]), RIBBON = Array.from({ length: 21 }, (_, i) => bend(i / 20));
// one at every corner for the last one, and Mags beside you at the top
const EVERY = { dess: corner(1), ines: corner(2), juno: corner(3), wen: corner(4), lou: corner(5), pim: corner(6), hollis: corner(7) };
// at the water, when it is over
const y = (x, up, z) => [x, hillAt(x, z) + up, z], E0 = FRONT_Z + 9.8;
const AFTER = { marlow: [27.4, E0, toE], hollis: [29.4, E0, toW], mags: [33.4, E0 + 0.6, toW], juno: [35, E0 - 0.2, toW], dess: [36.6, E0 + 0.6, toW], ines: [38.2, E0 - 0.2, toW], wen: [39.8, E0 + 0.6, toW], lou: [41.4, E0 - 0.2, toW], pim: [43, E0 + 0.6, toW], bev: BEV_THERE };

export const CAST10 = {
  hollis: { name: 'Hollis', color: '#ffe08a', at: HOLLIS, yaw: HOLLIS[2], voice: 200, role: 'Keeps the light', hidden: true, there: { fogline: [[null, HOLLIS, HOLLIS[2]]] },
    look: { deck: '#ffe08a', hoodie: '#28405e', pants: '#3a3f4b', hat: '#ffe08a', shoes: '#2a2d35', skin: '#8a5a3c', hair: '#e6e2d8', beard: true, brow: 0.08 },
    idle: ['It goes round. I make sure.', 'You get used to the horn. Then you miss it when it stops.', 'Fog\'s only the sea coming up to see what you\'re doing.', 'I can see your city from the top. It\'s the bit with the bus.'] },
  mags: { name: 'Mags', color: '#ff8fb0', at: MAGS, yaw: MAGS[2], voice: 280, role: 'Seven blocks, two feet', hidden: true, there: { fogline: [[null, MAGS, MAGS[2]]] },
    look: { deck: '#ff8fb0', hoodie: '#6b2f4a', pants: '#2b3a55', hat: '#f4f1e8', shoes: '#ff8fb0', skin: '#e0ac86', hair: '#cfcac0', long: true, brow: -0.04 },
    idle: ['Low. Lower. Your chin should smell the board.', 'I\'ve had this hill longer than it\'s had houses.', 'It\'s not the speed. It\'s the arguing with it.', 'Gloves. I\'m not your mother. Gloves.'] },
  bev: { there: { fogline: [[null, BEV_THERE, BEV_THERE[2]]] } },
  bus24: { there: { fogline: [[null, [FRONT.x, FRONT.z], FRONT.yaw]] } },
  ines: { there: { fogline: [['bring-your-own-brakes', INES, INES[2]]] } },
  juno: { there: { fogline: [['it-was-a-curb', JUNO, JUNO[2]]] } },
};

export const CHAPTER10 = {
  id: 'ch10', number: 'Ten', title: 'Seven Corners', ink: '#ffe08a',
  shots: [
    { a: [75.5, 7, 152], b: [75.5, 11, 143], la: [75.5, 3, 186], lb: [75.5, 5, 186], text: 'You can see the lot from a long way off, at night, with a light on it. From further than Pim thought.', dur: 6.4, mood: 'night', title: '<small>Kickline</small>Story mode' },
    { a: [-24.4, 1.5, -5.6], b: [-24, 1.45, -5.1], la: [-21, 1.38, -4.2], lb: [-21, 1.4, -4.2], text: 'On Monday there was a letter. It wasn\'t to anybody. It said "To the Film."', dur: 6.4, title: '<small>Chapter Ten</small>Seven Corners' },
  ],
  ending: {
    place: AFTER,
    shots: [
      { a: y(M, 3.4, 203), b: y(M, 5.2, 197), la: y(M - 9, 1, 222), lb: y(M - 9, 1, 222), you: [M - 1, 216.5, toW], text: 'Top to bottom, in {time}. Seven corners, seven whistles. You didn\'t look once. That was the whole idea.', dur: 7.5, mood: 'golden' },
      { a: y(21.4, 1.7, 228.4), b: y(22.6, 1.62, 227.6), la: y(28, 1.3, E0), lb: y(28.2, 1.3, E0), you: [M - 1, 216.5, toW], text: 'The 24 had brought one more. Right at the back, both hands on the seat in front, all the way over the water.', dur: 7.5, mood: 'golden' },
      { a: y(28.4, 1.75, 228.7), b: y(28.4, 1.65, 228.1), la: y(28.4, 1.36, E0), lb: y(28.4, 1.36, E0), you: [M - 1, 216.5, toW], text: '"So it was a curb," said Hollis. "Big one," said Marlow. "It barked."', dur: 7.5, mood: 'golden' },
      { a: y(86, 6, 226), b: y(92, 9, 224), la: [215, -6, 668], lb: [215, -2, 668], you: [M - 1, 216.5, toW], text: 'The light goes round every ten seconds. Around midnight it went round once the other way. From the city, eleven people waved.', dur: 8.5, title: '<small>One for clear</small>Seven Corners', mood: 'night' },
    ],
    card: 'The Seven Whistles deck is in your Locker. The 24 goes over the bridge whenever you like: ask Bev.',
  },
  missions: [
    {
      id: 'the-wrong-way-round', name: 'The Wrong Way Round', giver: 'pim', xp: 340, off: true,
      intro: [L('pim', 'There\'s a LETTER! For the film! Not for me. For the FILM. It says "Dear film".'), L('pim', '"I watched you from over the water, from behind. Everybody was the wrong way round. The tall one by the pools still stands with the weight on the left."'), L('pim', '"We have a hill. Nobody rides it. Come and see. H., at the light." Who\'s H? Who\'s TALL? Is it Marlow? Go and ask Marlow!')],
      stages: [
        { type: 'talk', who: 'marlow', text: 'Ask Marlow who H is', lines: [L('marlow', 'H. No. Couldn\'t tell you. Lots of people begin with H.'), L('marlow', 'That\'s Fogline Heights, that light. Over the bay. I wouldn\'t bother. It\'s all hill.'), L('marlow', '... On the left, does it say?')] },
        { type: 'talk', who: 'bev', text: 'Ask Bev how to get over the water' },
      ],
      outro: [L('bev', 'Over the bridge. Thirty years I drove up to that bridge, and turned round. It\'s not on the route.'), L('bev', 'I always wondered what the other end was like. Never had a reason to be late for.'), L('bev', 'Well. I\'m retired, it\'s Sunday, and I know where they leave the 24. Get on. Don\'t tell the depot.')],
    },
    {
      id: 'down-is-easy', name: 'Down Is Easy', town: FOG, giver: 'hollis', xp: 360, gear: 'hat-lamplight',
      intro: [L('hollis', 'You\'re the right way round. That\'ll take me a minute. I only ever saw you from behind the sheet.'), L('hollis', 'Hollis. I keep the light. It goes round, I make sure. That\'s the whole job.'), L('hollis', 'And that\'s the hill. Bev can run you up, the bus likes it. Come down any way you want. Down is easy.')],
      stages: [
        { type: 'gates', start: TOP, pts: DOWN, slip: 0, text: 'Get down to the water, any way you like', tip: 'hillTip' },
        { type: 'talk', who: 'hollis', text: 'Tell Hollis how it was' },
      ],
      outro: [L('hollis', 'I saw you look. Left, right, every corner, all the way down. Good. That\'s what you do, when there\'s nobody on them.'), L('hollis', 'There used to be. Seven corners, seven people, seven whistles. One for clear, two for wait. You didn\'t look. You just went.'), L('hollis', 'Thirty-one years since anybody did. Go and see Mags, on Fourth. Tell Mags the light sent you.')],
    },
    {
      id: 'bring-your-own-brakes', name: 'Bring Your Own Brakes', town: FOG, giver: 'mags', xp: 380, gear: 'shoes-gumsole', cheer: { mags: 'SIDEWAYS! That\'s it! Argue with the ROAD!' },
      intro: [L('mags', 'There are two ways to stop on this hill. One of them is the bay.'), L('mags', 'The other one is sideways. Turn the board, sit into it, and let the road do the shouting.'), L('mags', 'Three of those. Then let it run, one long one, and show me you know when.')],
      stages: [
        { type: 'trick', name: 'Powerslide', n: 3, text: 'Three powerslides', tip: 'storySlide', done: [L('mags', 'There. You frightened yourself, and then you dealt with it. That\'s all it is.')] },
        { type: 'trick', name: 'Hill Bomb', start: { x: TOP.x, z: S[1] + 3, yaw: 0 }, text: 'Now let it run: a hill bomb', tip: 'hillTip' },
        { type: 'talk', who: 'mags', text: 'See what Mags says' },
      ],
      outro: [L('mags', 'I\'m sixty-eight. I\'d go top to bottom tomorrow. But I can\'t stand on seven corners and whistle for myself.'), L('mags', 'Get me some people. People with lungs.'), L('mags', 'There\'s one of yours up by the Ribbon already. Fast. Very polite about it. Has been up and down that thing all morning.')],
    },
    {
      id: 'the-ribbon', name: 'The Ribbon', town: FOG, giver: 'ines', xp: 380, gear: 'wheels-ribbon',
      intro: [L('ines', 'I came on the BUS! Bev let me ring the bell! There\'s a street with BENDS in it! On PURPOSE!'), L('ines', 'It\'s got flowers down the middle, and you\'re not allowed to touch them. I\'ve touched them a bit.'), L('ines', 'Round the corner, down the Ribbon, and on to Third. Ready? I\'ve been ready since breakfast.')],
      stages: [{ type: 'race', start: { x: -100, z: S[1], yaw: toE }, pts: [[-84, S[1], 5], ...BENDS, [W.x, S[2], 5], [-56, S[2], 5], [-45, S[2] + 12, 5], [-45, S[3] - 5, 6]], way: [[-100, S[1]], [W.x, S[1]], ...RIBBON, [W.x, S[2]], [-45, S[2]], [-45, S[3] - 5]], rival: { who: 'ines', v: 5.6 }, text: 'Beat Ines down the Ribbon' }],
      outro: [L('ines', 'There are PETALS in my BEARINGS.'), L('ines', 'I heard about the corners. I\'ll do one. I can whistle with two fingers, or with four, or with an apple.'), L('ines', 'Hollis says they hung the old whistles up when they stopped. They\'re still THERE. On NAILS.')],
    },
    {
      id: 'on-a-nail', name: 'On a Nail', town: FOG, giver: 'hollis', xp: 400,
      intro: [L('hollis', 'The whistles. Yes. There was a last day. Nobody said it was the last day. Everybody just hung theirs up, and went in.'), L('hollis', 'One on every corner, top to bottom. They\'ll be stiff. Bring them down, would you? I\'ve got oil.')],
      stages: [
        { type: 'talk', who: 'bev', text: 'Ask Bev for a lift up', lines: [L('bev', 'Up the hill? That\'s not on the route either. I\'m starting to think I had a very small route.')] },
        { type: 'get', cut: { ...TOP }, items: [1, 2, 4, 5, 6, 7].map((k) => [k === 4 ? M + 6.1 : M - 6.1, corner(k)[1]]), r: 2.6, text: 'Bring the whistles down', note: 'One on every corner of Fogline Avenue' },
        { type: 'talk', who: 'hollis', text: 'Take them to Hollis' },
      ],
      outro: [L('hollis', 'Six. No, that\'s right. There isn\'t one on Third. Third\'s was mine. I\'ve got it here. I\'ve had it here for thirty-one years.'), L('hollis', 'My best friend was coming down. I looked both ways, and I whistled one for clear. And it was clear. And then there was a dog.'), L('hollis', 'The dog was fine. The knee wasn\'t. I got as far as the hospital door, every day for a week. Then there was nobody in there to visit.'), L('hollis', 'I saw that film, and there was the weight, on the left. I\'d know it anywhere. I\'d know it backwards.')],
    },
    {
      id: 'it-was-a-curb', name: 'It Was a Curb', giver: 'marlow', xp: 420, gear: 'hoodie-harbor',
      board: [L('bev', 'Back over? You\'ve got a face like the last stop.'), L('bev', 'Marlow, is it? I\'ll keep the engine running. I\'m good at that.')],
      intro: [L('marlow', 'You\'ve been over. You\'ve got hill on your shoes.'), L('marlow', 'It was a curb. The knee. I tell everybody. It was a curb.'), L('marlow', '... How\'s the dog?'), L('marlow', 'Thirty-one years. Right. No. Of course. Do me a line in the pool, would you, while I think.')],
      stages: [
        { type: 'line', count: 3, zone: 'moon-bowl', text: 'Three tricks in one line, in the Moon Bowl', tip: 'storyLine' },
        { type: 'talk', who: 'marlow', text: 'Go and stand with Marlow' },
      ],
      outro: [L('marlow', 'I never rode a street again. I went where the walls are round. Nothing ever crosses a pool.'), L('marlow', 'That whistle was right. The road WAS clear. The dog hadn\'t thought of it yet.'), L('marlow', 'I said it was a curb so nobody would ask who was on the corner. I thought that was the kind thing. Then I never said it to the one person who needed it.'), L('marlow', 'You tell Hollis. Tell Hollis it was a curb. Hollis will know what that means.')],
    },
    {
      id: 'one-for-clear', name: 'One for Clear', town: FOG, giver: 'hollis', xp: 420, place: { juno: corner(3) }, cheer: { juno: 'ONE! That\'s one! ONE IS CLEAR! GO!' },
      board: [L('bev', 'All aboard. Juno, sit down. Juno. SIT.'), L('juno', 'There\'s a corner with nobody ON it! And I\'ve got a WHISTLE! I\'ve had it for AGES and nobody has EVER wanted me to blow it!')],
      intro: [L('hollis', 'A curb? Told everybody it was a curb? All this time?'), L('hollis', '... So nobody would ask. Well. The light can go round by itself for a minute.'), L('juno', 'Is this a bad time? Dess says ask if it\'s a bad time. I\'ve got a WHISTLE.'), L('hollis', 'Is it loud?'), L('juno', 'There have been LETTERS.'), L('hollis', 'Then you\'re on Third. One for clear, two for wait. You look twice. And then you look for dogs. Let\'s try it. Somebody go up, and don\'t slow down.')],
      stages: [
        { type: 'air', start: TOP, brow: 0.3, n: 3, text: 'Take off at three of the corners', tip: 'storyBrow' },
        { type: 'talk', who: 'juno', text: 'Ask Juno what Third is like' },
      ],
      outro: [L('juno', 'You went right PAST! You didn\'t even LOOK! Because I\'d LOOKED!'), L('juno', 'I did one. I nearly did two. There was a cat. It was only a cat thinking about it.'), L('juno', 'It\'s the best job in the WORLD. You stand still, and somebody else goes fast.')],
    },
    {
      id: 'seven-corners', name: 'Seven Corners', town: FOG, giver: 'mags', xp: 1100, gear: 'deck-seven', finale: true, mood: 'golden', meet: { ...EVERY, mags: [25.4, FRONT_Z + 6.8, 0] }, place: EVERY,
      intro: [L('mags', 'That\'s seven. Dess, Ines, the loud one, soup, yellow paint, the camera, and the light. I\'ve counted twice. I haven\'t slept.'), L('mags', 'You in front. Me behind. If I say something, it won\'t be a word.'), L('bev', 'Up you get. I\'ll come down after you. Slowly. In first. And there\'s one more to fetch, so don\'t wait for me.'), L('mags', 'You hear one whistle, you go. You don\'t look. That\'s not being brave. That\'s having friends.')],
      stages: [
        { type: 'gates', start: TOP, pts: DOWN, time: 52, slip: 4, with: [['mags', 0]], text: 'Top to bottom. Don\'t look, just go', note: 'A slam costs you 4 seconds' },
      ],
      outro: [],
      cheer: { dess: 'CLEAR! Knees!', ines: 'Clear clear CLEAR!', juno: 'ONE! ONE! IT\'S ONE!', wen: 'Clear! There is soup!', lou: 'Clear! Mind the paint!', pim: 'I can\'t whistle AND film! CLEAR!', hollis: 'Clear. ... Clear.' },
    },
  ],
  jobs: [
    { id: 'job-letterbox', job: true, name: 'Second Class', town: FOG, giver: 'hollis', after: 'down-is-easy', xp: 300, ask: 'The post stops at the light, and the light doesn\'t have a letterbox. Nine letters, all for people up there. Would you? One of them is only a menu.',
      stages: [{ type: 'gates', start: { x: -108.6, z: S[1] + 4, yaw: 0 }, pts: [[-108.6, -140, 3], [-107, S[2], 4], [W.x, S[2], 3], [-46.6, S[2], 4], [-46.6, -70, 3], [-45, S[3], 4], [0, S[3], 3], [43.4, S[3], 4], [43.4, 0, 3]], time: 75, slip: 3, text: 'Nine letters, one street after another', note: 'A slam costs you 3 seconds' }], medals: [34, 50, 75], win: 'All nine. Somebody has already written back. It says "wrong house".' },
    { id: 'job-petals', job: true, name: 'Without Touching the Flowers', town: FOG, giver: 'ines', after: 'the-ribbon', xp: 320, ask: 'Just the bendy bit. Top to bottom. I\'ve done it so fast that I got to the end before I\'d finished saying it.',
      stages: [{ type: 'gates', start: { x: W.x, z: S[1] + 4, yaw: 0 }, pts: [...BENDS, [W.x, S[2], 5]], time: 24, slip: 2, text: 'Down the Ribbon, through every bend', note: 'A slam costs you 2 seconds' }], medals: [10.5, 14, 24], win: 'I found a petal on you. I\'m not saying anything. I\'m just HOLDING it.' },
    { id: 'job-foghorn', job: true, name: 'In the Square', town: FOG, giver: 'mags', after: 'the-ribbon', xp: 300, ask: 'Everybody thinks we only went down. We had a square, too. A rail, a flip and a manual, before the horn goes.',
      stages: [{ type: 'trick', list: ['@rail', '@flip', 'Manual'], zone: 'fog-square', time: 120, text: 'A rail, a flip and a manual in Foghorn Square' }], medals: [35, 65, 120], win: 'That rail\'s got my initials in it. Underneath. Don\'t ask how I got underneath.' },
    { id: 'job-half-past', job: true, name: 'Half Past Mags', town: FOG, giver: 'mags', after: 'one-for-clear', xp: 340, ask: 'Three bombs before my tea\'s cold. Any street that points down. They all point down.',
      stages: [{ type: 'trick', name: 'Hill Bomb', n: 3, time: 240, text: 'Three hill bombs', tip: 'hillTip' }], medals: [75, 130, 240], win: 'Still warm. The tea. You\'re smoking a bit.' },
  ],
};

export const GEAR10 = [
  { id: 'hat-lamplight', slot: 'hat', name: 'Lamplight', color: '#ffe08a', how: 'Finish "Down Is Easy" in the story' },
  { id: 'shoes-gumsole', slot: 'shoes', name: 'Own Brakes', color: '#ff8fb0', how: 'Finish "Bring Your Own Brakes" in the story' },
  { id: 'wheels-ribbon', slot: 'wheels', name: 'Petals', color: '#c2577f', how: 'Finish "The Ribbon" in the story' },
  { id: 'hoodie-harbor', slot: 'hoodie', name: 'Harbor Fog', color: '#8fa9b8', how: 'Finish "It Was a Curb" in the story' },
  { id: 'deck-seven', slot: 'deck', name: 'Seven Whistles', color: '#ffe08a', pattern: 'stripes', how: 'Finish Chapter Ten' },
  { id: 'hat-spotter', slot: 'hat', name: 'Spotter', color: '#28405e', how: 'Finish every side job in Chapter Ten' },
];
