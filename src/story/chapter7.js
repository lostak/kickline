// Kickline story, Chapter Seven: The Last Bus. Why the five were never late for it. Same rules for the words as
// chapter1.js; put together in book.js. The bus itself is storybus.js; the stops are where citystreets.js puts them.
import { BAY, LONG } from './storybus.js';

const L = (who, text) => ({ who, text });
const BEV = [-36.4, -46.5], BUS_AT = [BAY.x, BAY.z, BAY.yaw];

export const CAST7 = {
  bev: { name: 'Bev', color: '#ff6b5e', at: BEV, yaw: 0, voice: 210, role: 'Drives the 24', hidden: true, when: [['the-twenty-four', BEV, 0]],
    look: { deck: '#ff6b5e', hoodie: '#1f2a52', pants: '#23262f', hat: '#1f2a52', shoes: '#17171c', skin: '#b98563', hair: '#cfcac0', glasses: true, brow: 0.1 },
    idle: ['Move along the inside, please. Sorry. Habit.', 'Peppermint? They\'re from the glove box. They\'re fine.', 'Forty-one feet long and it still won\'t fit a cello.', 'I can tell the time by who\'s running.'] },
  bus24: { name: 'The 24', the: 'the 24', color: '#ff6b5e', at: BUS_AT, yaw: BAY.yaw, voice: 110, role: 'Runs until ten ten', bus: true, driver: 'bev', hidden: true, when: [['the-twenty-four', BUS_AT, BAY.yaw]], idle: [] },
};

// the 24's round, in its own lane: west, south past the pools, west, north past the library, and east again
const W = -41.4, S = -84.4, B = 116.6, N = -158.6, E = -38.6;
export const LAP = [[-20, W], [S, W], [S, B], [N, B], [N, E], [6, E]];
// everybody at the last stop, with the bus just in
export const LAST_STOP = [10.3, -34.8];
const AT_LAST = { bus24: [5.6, -36.5, Math.PI / 2], bev: [12.6, -33.9, Math.PI], dess: [14.4, -34, Math.PI], marlow: [16, -33.9, Math.PI], vale: [17.6, -34, Math.PI], wen: [19.2, -33.9, Math.PI], finch: [20.8, -34, Math.PI], ro: [22.4, -33.9, Math.PI], juno: [24, -34, Math.PI], ines: [25.6, -33.9, Math.PI], teo: [27.2, -34, Math.PI], pim: [2, -30.6, 0.6] };
const WAITING = { dess: [-38.2, -46.6], juno: [-39.8, -46.4], ro: [-41.4, -46.6], ines: [-43, -46.4], finch: [-44.6, -46.6], marlow: [-46.2, -46.4], vale: [-47.8, -46.6], wen: [-49.4, -46.4], teo: [-51, -46.6] };
const the24 = (v) => ({ who: 'bus24', v, long: LONG });

export const CHAPTER7 = {
  id: 'ch7', number: 'Seven', title: 'The Last Bus', ink: '#ff6b5e',
  shots: [
    { a: [-20, 40, -96], b: [-34, 30, -84], la: [-84, 0, 0], lb: [-80, 0, 10], text: 'The 24 has gone round this city every eleven minutes for twenty-six years.', dur: 5.4, title: '<small>Kickline</small>Story mode' },
    { a: [-9, 2.2, -41.6], b: [-5, 1.8, -41], la: [6, 0, -37.4], lb: [9.6, 0.4, -36], text: 'On Saturday morning there was a line on the road to the bus stop. In red.', dur: 5.4, chalk: 'ten-eleven' },
    { a: [12.6, 3, -41.4], b: [13.4, 2.6, -40.8], la: [14.2, 0, -37.6], lb: [14.3, 0, -37.4], text: 'It had a time next to it. Ten eleven. The last bus goes at ten ten.', dur: 5.8, title: '<small>Chapter Seven</small>The Last Bus', chalk: 'ten-eleven' },
  ],
  ending: {
    place: AT_LAST,
    shots: [
      { a: [31, 2.5, -41], b: [28.6, 2.2, -40.4], la: [13, 1.2, -35], lb: [13, 1.25, -35], you: [15, -36.2, 0.2], text: 'All the way round in {time}. The 24 pulled in, and for the first time ever, somebody was already there.', dur: 7, mood: 'night' },
      { a: [18.6, 1.7, -38.4], b: [17.4, 1.55, -37.6], la: [13.6, 1.1, -33.5], lb: [13.4, 1.15, -33.5], you: [23, -36.8, 0.2], text: 'Bev turned the engine off. Peppermints went round. Then Dess paid six years of fares, in dumplings.', dur: 7.5, mood: 'night' },
      { a: [-8, 1.5, -40.4], b: [-6.6, 1.3, -39.8], la: [6, 1.4, -36.4], lb: [7, 1.4, -36.4], text: 'On Monday the new driver left at ten ten, on the dot. Went eleven yards. Stopped. And waited a minute.', dur: 7.5, title: '<small>It\'s in the timetable now</small>Ten eleven', mood: 'night' },
    ],
    card: 'The Last Bus deck is in your Locker. If you run for the 24, it waits.',
  },
  missions: [
    {
      id: 'ten-eleven', name: 'Ten Eleven', giver: 'ro', xp: 300, chalk: [[-24, -38.4], [3, -38.4], [9.4, -36.1]], doodles: [['clock', 14.2, -37.4, 0], ['bus', -10, -36.5, Math.PI / 2]],
      intro: [L('ro', 'That one isn\'t mine. Mine are blue, and they end at something that squirts.'), L('ro', 'This one goes to the bus stop, and it says ten eleven. The last bus goes at ten TEN. I know. I\'ve watched it go.'), L('ro', 'Who draws a line to a bus they\'ve already missed? You\'re the checker. I\'m only the checker\'s checker.')],
      stages: [
        { type: 'go', to: [8, -36.6], r: 5, text: 'Follow the red line to the bus stop' },
        { type: 'trick', name: '@hippie', text: 'Hop off your board and land back on it', tip: 'storyHippie', done: [L('ro', 'You got off, and it WAITED for you. Buses could learn from that.')] },
        { type: 'talk', who: 'dess', text: 'Ask Dess about the last bus' },
      ],
      outro: [L('dess', 'Ten ten. That was our bus. We\'d draw until you couldn\'t see the line, and then all five of us ran for the 24.'), L('dess', 'We never once got there in time. It was ten eleven, every night. And it was always still there.'), L('dess', 'Six years. I thought we were lucky. That\'s a lot of lucky, now I say it out loud.')],
    },
    {
      id: 'lost-property', name: 'Lost Property', giver: 'dess', xp: 300, gear: 'hoodie-peppermint',
      intro: [L('dess', 'There\'s more. Somebody\'s tied a bag to every stop on the route, with red string. I looked in one. I\'m not ready to talk about it.'), L('dess', 'Would you get the others? Go easy. One of them\'s ticking.')],
      stages: [
        { type: 'get', items: [[-76.7, -66.8], [-89.6, -22.4], [-138, -46.5], [-153.4, 19.8]], r: 2.8, text: 'Get the bags off four bus stops' },
        { type: 'talk', who: 'wen', text: 'Show Wen what was in them' },
      ],
      outro: [L('wen', 'My GLOVE! I lost it the winter we did the harbor! Twenty-one years with one cold hand! I had to learn to fold with the OTHER one!'), L('wen', 'And a harmonica. A library book. A clock with tape on it. One shoe. We left all of this on the bus!'), L('wen', 'It smells of peppermint. The driver always had a peppermint. And that driver KEPT it. Who keeps a SHOE?')],
    },
    {
      id: 'the-twenty-four', name: 'The Twenty-Four', giver: 'wen', xp: 400, mood: 'night', gear: 'hat-driver',
      intro: [L('wen', 'It still runs. Same corner, same time. And I bet you the same peppermint.'), L('wen', 'Don\'t wait at the front like a normal person. We were never normal, we were LATE. You catch it from behind, and you hang on.'), L('wen', 'I didn\'t tell you that. I\'m a responsible adult. I have a cart.')],
      stages: [
        { type: 'follow', start: { x: -8, z: W, yaw: -Math.PI / 2 }, pts: LAP.slice(1, 4), lead: the24(6), hold: 8, r: 20, lose: 6, text: 'Hold on to the back of the 24', tip: 'storyHold' },
        { type: 'talk', who: 'bev', place: { bev: BEV, bus24: BUS_AT }, cut: { x: -36.4, z: -43.4, yaw: Math.PI }, text: 'Say sorry to the driver' },
      ],
      outro: [L('bev', 'Twenty-six years I\'ve driven this bus. Twenty-six YEARS, and in all that time five people have hung off the back of it.'), L('bev', 'Six. Get on the sidewalk. Are you hurt? No? Then I\'m furious. Have a peppermint.'), L('bev', 'I\'m Bev. The red? That was me. It\'s my last week, and I wanted to see if I could do one. It only goes where the bus goes. That\'s all I know.')],
    },
    {
      id: 'through-a-windshield', name: 'Through a Windshield', giver: 'bev', xp: 340, place: { finch: [-6, -31.4], vale: [15, -31.4] },
      intro: [L('bev', 'I\'ve watched those lines go by since I was thirty. Orange. Then nothing, for years. Then purple, and green, and blue.'), L('bev', 'Best thing on the route. Never stood on one. You can\'t just get OFF a bus when you\'re the one driving it.'), L('bev', 'Those things belong to somebody. Take them back for me, would you? I\'m on again in nine minutes.')],
      stages: [
        { type: 'talk', who: 'marlow', text: 'Give Marlow the harmonica', lines: [L('marlow', 'B flat. That\'s my B FLAT. I\'ve been looking for that note for twenty-one years. I thought it was in the pools.')] },
        { type: 'talk', who: 'finch', text: 'Give Finch the library book', lines: [L('finch', 'This is twenty-one years late. I got as far as page ninety.'), L('finch', 'Don\'t tell me how it ends. I mean it. I\'ve waited this long.')] },
        { type: 'talk', who: 'vale', text: 'Give Vale the clock', lines: [L('vale', 'My alarm clock. I set it eleven minutes fast, so that I\'d be early for once.'), L('vale', 'I was still late. I was just late with a clock.')] },
        { type: 'talk', who: 'dess', text: 'Give Dess the shoe' },
      ],
      outro: [L('dess', 'I walked home in one shoe. I told everybody it was a style. Two people copied it.'), L('dess', 'I asked at the depot. The 24 left our stop at ten TWELVE, every night, for six years. There were letters. There was a meeting.'), L('dess', 'We weren\'t lucky. Somebody sat there with the engine running, looking in the mirror for five idiots.')],
    },
    {
      id: 'off-the-bus', name: 'Off the Bus', giver: 'dess', xp: 360, chalk: [[S, 26], [S, 119.4], [43.4, 119.4], [43.4, 62]], doodles: [['bus', -81.4, 56, 0], ['star', -40, 116.2, Math.PI / 2], ['clock', 40.2, 104, Math.PI]],
      intro: [L('dess', 'Tomorrow\'s Bev\'s last night. Then there\'s a new driver, and the new driver goes at ten ten. On the dot. It\'s in a letter.'), L('dess', 'So today, Bev gets to stand on a line. I\'ve found a board that\'ll do. I\'ve oiled it twice. I\'ve oiled BEV twice.'), L('bev', 'I\'ve got a license for forty-one feet and eleven tons. I think I can manage a PLANK.')],
      stages: [
        { type: 'gates', start: { x: -84, z: 24, yaw: 0 }, pts: [[-84, 48, 6], [-84, 80, 6], [-82, 112, 6], [-58, 119, 6], [-22, 119, 6], [14, 119, 6], [38, 116, 6], [43, 92, 6], [43, 66, 6]], with: [['bev', 0]], text: 'Take Bev round the red line', note: 'Nice and easy. There\'s no clock on this one' },
        { type: 'talk', who: 'bev', place: { bev: [47, 58] }, text: 'Ask Bev how it was' },
      ],
      outro: [L('bev', 'There was no BUS round me! It was just me, and the road, and the road was RIGHT THERE! Is it always that loud?'), L('bev', 'From up in the seat you only ever see what\'s next. Down there you can see where you\'ve been.'), L('bev', 'One more night, then. Ten ten. Tell them not to be late. Tell them... they can be a bit late.')],
    },
    {
      id: 'the-24-express', name: 'The 24 Express', giver: 'ines', xp: 380, gear: 'wheels-ticket',
      intro: [L('ines', 'I\'ve raced you. I\'ve raced Vale. I\'ve raced a PIGEON. Do you know who I\'ve never beaten? The 24.'), L('ines', 'It doesn\'t even know we\'re racing. That\'s the worst part. It just indicates.'), L('ines', 'It\'s Bev\'s last day tomorrow. I\'ve got a sore knee. Go and do it for both of us.')],
      stages: [{ type: 'race', start: { x: N, z: 92, yaw: Math.PI }, way: [[N, 90], [N, E], [6, E]], pts: [[-161, 60, 7], [-161, 24, 7], [-161, -12, 7], [-154, -39, 8], [-122, -40, 7], [-88, -40, 7], [-54, -40, 7], [-22, -40, 7], [6, -39, 6]], rival: the24(6.8), text: 'Beat the 24 to the bus stop' }],
      outro: [L('ines', 'You beat a BUS. How did it look? Did it look sad? I bet it looked sad.'), L('ines', 'We should let it win tomorrow. As a present.'), L('ines', 'We won\'t, though.')],
    },
    {
      id: 'the-last-bus', name: 'The Last Bus', giver: 'bev', xp: 1000, gear: 'deck-last-bus', finale: true, washed: true, mood: 'night', meet: WAITING, place: { ...AT_LAST, bus24: BUS_AT, bev: BEV, dess: WAITING.dess, juno: WAITING.juno }, chalk: LAP, doodles: [['clock', -50, -37.4, -Math.PI / 2], ['bus', -80.8, 1.5, 0], ['star', -80.8, 85, 0], ['shoe', -120, 120.4, -Math.PI / 2], ['round', -162.6, 60, Math.PI], ['moon', -110, -42.6, Math.PI / 2]],
      intro: [L('bev', 'Ten ten. Last bus. If you\'re getting on, get on.'), L('dess', 'We\'re not getting on, Bev.'), L('bev', 'You\'ve NEVER got on. You\'ve hung off the back, you\'ve left me your shoes, and not one of you has ever bought a ticket.'), L('dess', 'We\'re going to be at the last stop. All of us. Before you are. For once in our lives, somebody\'s going to wait for YOU.')],
      stages: [
        { type: 'race', start: { x: -14, z: -38.2, yaw: -Math.PI / 2 }, way: LAP, side: 0, pts: [[-46, -39, 7], [-76, -40, 7], [-82, -14, 7], [-82, 22, 7], [-82, 58, 7], [-82, 94, 7], [-92, 118, 8], [-124, 118, 7], [-154, 116, 8], [-160, 84, 7], [-160, 48, 7], [-160, 12, 7], [-160, -20, 7], [-146, -39, 8], [-112, -40, 7], [-78, -40, 7], [-44, -40, 7], [-14, -39, 7], [8, -38.6, 6]], rival: the24(7.2), with: [['dess', 0], ['juno', 0]], text: 'Everybody to the last stop, before the 24' },
      ],
      outro: [],
      cheer: { bev: 'Mind the DOORS!', pim: 'I can\'t see ANYTHING! It\'s going to look AMAZING!' },
    },
  ],
  jobs: [
    { id: 'job-hop-on', job: true, name: 'Hop On, Hop Off', giver: 'bev', after: 'the-twenty-four', xp: 240, ask: 'Off and back on again while it\'s moving. Five times. I\'ve told people not to do that for twenty-six years, and I\'d like to see what the fuss is about.',
      stages: [{ type: 'trick', name: '@hippie', n: 5, time: 110, text: 'Hop off and back on five times', tip: 'storyHippie' }], medals: [35, 65, 110], win: 'Perfectly safe, then. Don\'t tell anybody I said so. There\'s a poster with my face on it.' },
    { id: 'job-mind-the-bar', job: true, name: 'Mind the Bar', giver: 'ro', after: 'ten-eleven', xp: 280, ask: 'You go over the rail. The board goes under it. You meet on the other side and act like nothing happened. Twice, please. I want to be sure it wasn\'t luck.',
      stages: [{ type: 'trick', name: '@bar', n: 2, time: 160, text: 'Jump a low rail while your board rolls under it, twice', tip: 'storyHippie' }], medals: [40, 90, 160], win: 'It goes. I\'m writing that down. I don\'t know what I\'m writing down, but it goes.' },
    { id: 'job-night-service', job: true, name: 'Night Service', giver: 'bev', after: 'the-24-express', xp: 300, mood: 'night', ask: 'Nobody aboard, and not a car on Gull Street. I\'ve never once put my foot down in twenty-six years. Last chance for both of us.',
      stages: [{ type: 'race', start: { x: S, z: -206, yaw: 0 }, way: [[S, -204], [S, 100]], pts: [[-81.4, -170, 7], [-81.4, -130, 7], [-81.4, -90, 7], [-81.4, -50, 7], [-81.4, -10, 7], [-81.4, 30, 7], [-81.4, 66, 7], [-82, 100, 7]], rival: the24(7.3), text: 'Race the 24 down the long street' }], medals: [38, 40, 42], win: 'I felt that in my HAT. Twenty-six years, and it goes like that? They never SAID.' },
    { id: 'job-red-ink', job: true, name: 'In the Book: Red', giver: 'bix', after: 'the-24-express', xp: 280, ask: 'A bus driver posted a page through my door. In red. A hop, a hydrant and a handplant. The handwriting is all over the place. It must be the potholes.',
      stages: [{ type: 'trick', list: ['@hippie', '@natas', '@plant'], time: 220, text: 'A hop, a hydrant and a handplant', tip: 'storyHippie' }], medals: [80, 140, 220], win: 'Five colors now. I\'ve put a bus ticket in as the bookmark. It\'s expired. So have most of my bookmarks.' },
  ],
};

export const GEAR7 = [
  { id: 'hoodie-peppermint', slot: 'hoodie', name: 'Peppermint', color: '#d6f2e4', how: 'Finish "Lost Property" in the story' },
  { id: 'hat-driver', slot: 'hat', name: 'Driver\'s Cap', color: '#1f2a52', how: 'Finish "The Twenty-Four" in the story' },
  { id: 'wheels-ticket', slot: 'wheels', name: 'Day Ticket', color: '#ffb7a8', how: 'Finish "The 24 Express" in the story' },
  { id: 'deck-last-bus', slot: 'deck', name: 'The Last Bus', color: '#ff6b5e', pattern: 'stripes', glow: 0.3, how: 'Finish Chapter Seven' },
  { id: 'shoes-lost', slot: 'shoes', name: 'Dess\'s Other Shoe', color: '#8a4b2c', how: 'Finish every side job in Chapter Seven' },
];
