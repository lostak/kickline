// Kickline story, Chapter Six: Round and Round. The five had somebody who checked that the lines went, long before you.
// Same rules for the words as chapter1.js; put together in book.js. Hydrants are where citystreets.js puts them.
const L = (who, text) => ({ who, text });

export const CAST6 = {
  ro: { name: 'Ro', color: '#5ab8ff', at: [-28, -31.4], yaw: 0, voice: 300, role: 'Turns the hydrants', hidden: true, when: [['a-turn-and-a-half', [-28, -31.4], 0]],
    look: { deck: '#5ab8ff', hoodie: '#1f4f86', pants: '#2b2f38', hat: '#f2c14e', shoes: '#3a2a1e', skin: '#9c6444', hair: '#2a1a14', long: true },
    idle: ['Four hundred and twelve. I\'ve got a favorite. I\'m not saying.', 'A turn and a half. If it goes, it goes.', 'Righty tighty. Except the one on Gull Street.', 'I don\'t skate. I commute.'] },
};

// The hydrant it all ends on, and who stands where to see it
export const LAST = [-71.9, 43.95];
const AT_LAST = { ro: [-68.6, 46.4, Math.PI], juno: [-67, 46.8, Math.PI], dess: [-65.4, 46.4, Math.PI], marlow: [-63.8, 46.8, Math.PI], vale: [-62.2, 46.4, Math.PI], wen: [-60.6, 46.8, Math.PI], finch: [-59, 46.4, Math.PI], teo: [-57.4, 46.8, Math.PI], ines: [-55.8, 46.4, Math.PI], pim: [-60, 33, 0] };
const WAITING = { juno: [-26.2, -31.2], ines: [-24.6, -31.4], finch: [-23, -31.2], dess: [-29.8, -31.2], marlow: [-31.4, -31.4], vale: [-33, -31.2], wen: [-34.6, -31.4], teo: [-21.4, -31.4] };
// hydrant to hydrant, all the way round the middle
const ROUND = [[42.9, 100], [42.9, 41.4], [42.9, -41.4], [-81.6, -41.4], [-81.6, 38.6], [-70, 41.4]];

export const CHAPTER6 = {
  id: 'ch6', number: 'Six', title: 'Round and Round', ink: '#5ab8ff',
  shots: [
    { a: [84, 60, 150], b: [70, 46, 126], la: [20, 0, 20], lb: [20, 0, 14], text: 'There are four hundred and twelve fire hydrants in this city. Nobody has ever looked at one.', dur: 5.4, title: '<small>Kickline</small>Story mode' },
    { a: [42.4, 1.4, 60], b: [42.8, 1.2, 55], la: [45.95, 0.5, 49.6], lb: [45.95, 0.5, 49.6], text: 'On Thursday morning, somebody had drawn a line to this one.', dur: 5.4, chalk: 'somebody-blue' },
    { a: [43.4, 2.6, 46.4], b: [42.2, 2.2, 47.4], la: [44, 0.1, 50.4], lb: [44.4, 0.1, 50.2], text: 'In blue. With an arrow that didn\'t go anywhere. It just went round.', dur: 5.6, title: '<small>Chapter Six</small>Round and Round', chalk: 'somebody-blue' },
  ],
  ending: {
    place: AT_LAST,
    shots: [
      { a: [-73.6, 2, 43], b: [-72.8, 1.7, 43.8], la: [-64, 1, 46.6], lb: [-64, 1.05, 46.6], you: [-70, 46.2, 2.6], text: 'Hydrant to hydrant, right round the middle, in {time}. Ro checked it. It goes.', dur: 6.5 },
      { a: [-69.4, 1.5, 42], b: [-70, 1.2, 42.6], la: [-71.9, 0.6, 43.95], lb: [-71.9, 0.6, 43.95], text: 'Dess found a brass tag for it. It says R.O. on the front. There are five names on the back.', dur: 7.5 },
      { a: [-66.6, 1.5, 44], b: [-66.8, 1.35, 44.5], la: [-67.2, 0.95, 46.8], lb: [-67.1, 1, 46.8], text: 'And Juno got a whistle. The whole of Harbor Plaza would like a word with whoever gave Juno a whistle.', dur: 7.5, title: '<small>To be continued</small>A turn and a half' },
    ],
    card: 'The Round and Round deck is in your Locker. Ro is somewhere between hydrants.',
  },
  missions: [
    {
      id: 'somebody-blue', name: 'Somebody Blue', giver: 'juno', xp: 280, chalk: [[43.6, 68], [43.6, 54.5], [45.6, 51.2]], doodles: [['round', 43.4, 49.4, 0]],
      intro: [L('juno', 'BLUE! There\'s a blue one! I\'m purple, they\'re orange, Teo\'s green. Who is BLUE?'), L('juno', 'And it goes straight at a fire hydrant and stops. And then there\'s an arrow, and the arrow just goes round and round. That\'s not a direction!'), L('juno', 'You\'re the checker. Go and check it.')],
      stages: [
        { type: 'go', to: [44, 52], r: 6, text: 'Follow the blue line to the hydrant' },
        { type: 'trick', name: '@natas', text: 'Get up on a fire hydrant and go round', tip: 'storyNatas', done: [L('juno', 'You went ROUND! On the TOP! Does it squirt? It should squirt.')] },
        { type: 'talk', who: 'marlow', text: 'Ask Marlow who spins on hydrants' },
      ],
      outro: [L('marlow', 'Round and round, on top of a hydrant. Well, well. That\'s a Natas. Haven\'t seen one of those since my knees were a pair.'), L('marlow', 'It\'s clever, that. A line can only point one way. A hydrant points every way there is. You get off wherever you\'re facing.'), L('marlow', 'Not one of us could ever do it. So it isn\'t one of us. That\'s annoying. I like it when it\'s one of us.')],
    },
    {
      id: 'brass-tags', name: 'Brass Tags', giver: 'marlow', xp: 280, gear: 'wheels-brass',
      intro: [L('marlow', 'I had a look at the one by the pools. There\'s a brass tag on it, round the back. A date and two letters. Polished.'), L('marlow', 'Nobody polishes a hydrant. Go round the plaza and read me the others.')],
      stages: [
        { type: 'get', items: [[50.2, 1.4], [38.2, -48.8], [-31.6, -36.6], [-74.4, 42.4]], r: 2.8, text: 'Read the tags on four hydrants' },
        { type: 'talk', who: 'teo', text: 'Ask Teo who R.O. is' },
      ],
      outro: [L('teo', 'R.O. on every one? And a date every spring? That\'s not Streets. That\'s Water. We don\'t talk to Water.'), L('teo', 'There\'s one of them goes round and turns every hydrant in the city, once a year. A turn and a half, to see that it still goes. Then back.'), L('teo', 'I\'ve seen the lamp. First light, always moving. I thought it was a bicycle. Bicycles don\'t clatter over the cracks.')],
    },
    {
      id: 'a-turn-and-a-half', name: 'A Turn and a Half', giver: 'teo', xp: 380, mood: 'golden',
      intro: [L('teo', 'I\'ve stayed up. It\'s gone six. I don\'t know what people DO at six. Is it always this bright?'), L('teo', 'There. By the corner. Blue jacket, big wrench, and... that\'s a skateboard. Water has a SKATEBOARD?'), L('teo', 'Go on! Stay with them! I\'d come, but I\'d only wash something.')],
      stages: [
        { type: 'follow', start: { x: 42.9, z: -36, yaw: 0 }, pts: [[42.9, 41.4], [-81.6, 41.4], [-81.6, -41.4], [-44, -41.4]], lead: { who: 'ro', v: 6 }, r: 17, lose: 5, text: 'Stay with the blue jacket', note: 'Close enough to hear the wrench' },
        { type: 'talk', who: 'ro', place: { ro: [-28, -31.4] }, text: 'Catch your breath, and say hello' },
      ],
      outro: [L('ro', 'You followed me round nine hydrants. Nobody follows me round ONE. Are you from the office? Is this about the van?'), L('ro', 'They gave me a van. The van takes three weeks. This takes four mornings, and nobody has to park.'), L('ro', 'The blue? Oh. That\'s only so I know which way to get off. You go round, you see your line, you leave. I\'ve done it like that since I was ten.')],
    },
    {
      id: 'since-ten', name: 'Since I Was Ten', giver: 'ro', xp: 340, chalk: [[-40, -41.4], [-81.6, -41.4], [-81.6, -20]], doodles: [['round', -44, -38.6, -Math.PI / 2], ['arrow', -84.6, -26, 0]],
      intro: [L('ro', 'Look, it\'s easy. Up, round, and don\'t look at your feet. Look at the way OUT. When it comes past, you go.'), L('ro', 'Do me three of those. Then take the blue line out of here before it gets busy. I want to see if it goes.'), L('ro', 'Sorry. Habit. I used to check them for some people.')],
      stages: [
        { type: 'trick', name: '@natas', n: 3, text: 'Three hydrant spins', tip: 'storyNatas' },
        { type: 'gates', pts: [[-44, -40, 6], [-62, -40, 6], [-81, -34, 6], [-82, -8, 6]], text: 'Take the blue line out' },
        { type: 'talk', who: 'ro', text: 'Tell Ro that it goes' },
      ],
      outro: [L('ro', 'It goes. Good. That\'s all a checker does. You don\'t draw it and you don\'t get your name on it. You go first, and you say if it goes.'), L('ro', 'There were five of them. I was ten. They drew one every week, and I got to go before anybody.'), L('ro', 'Then they drew a big one. Right across everything. And they said it was no place for somebody who was ten. So I went home.')],
    },
    {
      id: 'the-whistle', name: 'The Whistle', giver: 'juno', xp: 320,
      intro: [L('juno', 'TEN? They told somebody it was no place for somebody who was TEN?'), L('juno', 'I\'m ten and a half. I am VERY upset. I\'m going to need you to go and ask all of them what they were thinking.'), L('juno', 'Ask them separately. That\'s how you get people.')],
      stages: [
        { type: 'talk', who: 'dess', text: 'Ask Dess', lines: [L('dess', 'Ro. Little Ro, with the whistle. One for stop, two for it goes.'), L('dess', 'We said no because of the Titan. It was the right thing to say. I\'ve never once been happy that I said it.')] },
        { type: 'talk', who: 'vale', text: 'Ask Vale', lines: [L('vale', 'We went round on the Saturday to show off the line. The house was empty. They\'d moved on the Friday. Nobody had thought to tell the big kids.'), L('vale', 'I went back and drew a circle, right at the start of the big one. We told everybody it was where you put your feet.')] },
        { type: 'talk', who: 'wen', text: 'Ask Wen', lines: [L('wen', 'The small one? Eats like six people! I still make one dumpling too many. Every day. Twenty-one years! I thought I was bad at counting!')] },
        { type: 'talk', who: 'finch', place: { finch: [-6, -31.4] }, text: 'Ask Finch' },
      ],
      outro: [L('finch', 'I sat on the Titan every spring, waiting to see if anybody would come back for that line. I was so busy waiting that I never asked who else was.'), L('finch', 'Five names and a circle. We never told anybody what the circle was. We never told RO what the circle was.'), L('finch', 'I\'m not good at this part. You are. Would you mind?')],
    },
    {
      id: 'fits-nothing', name: 'Fits Nothing', giver: 'dess', xp: 400, gear: 'hat-water',
      intro: [L('dess', 'I\'ve had this in the van for twenty-one years. It\'s a wrench with five sides. It fits nothing I own. I\'ve tried it on EVERYTHING.'), L('dess', 'A ten year old lent it to me to fix a truck. It didn\'t fix the truck. I never gave it back.'), L('dess', 'It fits a hydrant, doesn\'t it. Take it to Ro. Quick, before I get my face in order.')],
      stages: [
        { type: 'gates', pts: [[-44, 32, 6], [-64, 39, 6], [-82, 30, 6], [-82, 4, 6], [-82, -28, 6], [-74, -40, 6], [-42, -40, 6]], time: 46, slip: 4, text: 'Get the wrench to Ro', note: 'Drop it and you lose 4 seconds' },
        { type: 'talk', who: 'ro', text: 'Give Ro the wrench', lines: [L('ro', 'That\'s my grandad\'s. That is my GRANDAD\'S. He did this round before me. I told him I\'d lost it down a drain.'), L('ro', '... Dess kept it? All this time? Dess throws out SANDWICHES.')] },
        { type: 'talk', who: 'ro', text: 'Tell Ro about the circle' },
      ],
      outro: [L('ro', 'I came back nine years ago, for the job. I found the big line in my first week. I\'ve been over that circle about two hundred times.'), L('ro', 'I thought it was where you put your feet.'), L('ro', 'Right. Give me a day. I\'ve got four hundred and twelve hydrants and an awful lot of blue.')],
    },
    {
      id: 'round-and-round', name: 'Round and Round', giver: 'ro', xp: 1000, gear: 'deck-round', finale: true, washed: true, meet: WAITING, place: AT_LAST, chalk: ROUND, doodles: [['round', 45.6, 88, Math.PI], ['star', 45.6, 20, Math.PI], ['wave', 45, -14, Math.PI], ['round', 10, -38.6, -Math.PI / 2], ['moon', -50, -38.6, -Math.PI / 2], ['round', -84.4, 0, 0], ['flip', -78.8, 24, 0]],
      intro: [L('ro', 'One line. It doesn\'t start anywhere and it doesn\'t stop anywhere. It goes hydrant to hydrant, and you get off where you like.'), L('juno', 'I checked HALF of it! I did the bit with the shade! It goes!'), L('dess', 'Before anybody sets off. Ro. It was no place for a ten year old. It was no place for us, either. We should\'ve all gone home and drawn a smaller one.'), L('ro', 'I\'m thirty-one, Dess. Am I allowed now?')],
      stages: [
        { type: 'gates', start: { x: 43, z: 98, yaw: Math.PI }, pts: [[43, 78, 6], [43, 50, 6], [42, 24, 6], [42, -8, 6], [41, -34, 6], [20, -40, 6], [-28, -40, 6], [-62, -40, 6], [-82, -28, 6], [-82, 4, 6], [-82, 30, 6], [-74, 39, 5]], time: 82, slip: 3, with: [['ro', 0], ['juno', 0], ['dess', 0], ['finch', 0], ['vale', 0], ['ines', 0]], text: 'Hydrant to hydrant, with everybody', note: 'A slam costs you 3 seconds' },
        { type: 'trick', name: '@natas', text: 'The last one on the round. A turn and a half', tip: 'storyNatas' },
      ],
      outro: [],
      cheer: { ro: 'Two for it GOES!', teo: 'I\'m not washing ANY of this!', pim: 'Which way is everybody FACING?' },
    },
  ],
  jobs: [
    { id: 'job-five-spins', job: true, name: 'Still Goes', giver: 'ro', after: 'a-turn-and-a-half', xp: 240, ask: 'Five of mine are due and I\'ve only got two hands. Up, round, off. If you don\'t get wet, it\'s fine.',
      stages: [{ type: 'trick', name: '@natas', n: 5, time: 150, text: 'Spin on a hydrant five times', tip: 'storyNatas' }], medals: [50, 95, 150], win: 'All five go. That\'s my Thursday back. I might sit down.' },
    { id: 'job-twice-round', job: true, name: 'Twice Round', giver: 'marlow', after: 'somebody-blue', xp: 280, ask: 'Once round, anybody can do. My grandmother could do it. Twice round without stopping, and I\'ll take my hat off. It\'s a good hat.',
      stages: [{ type: 'trick', name: '@natas720', n: 2, time: 140, text: 'Go twice round on a hydrant, two times', tip: 'storyNatas' }], medals: [35, 80, 140], win: 'There. Hat\'s off. Don\'t get used to it, the wind\'s cold.' },
    { id: 'job-water-race', job: true, name: 'Water Pressure', giver: 'ro', after: 'since-ten', xp: 280, ask: 'I\'ve never raced anybody. I\'ve only ever raced the parking people. All the way up to Wen\'s, and I\'m carrying a wrench. Seems fair.',
      stages: [{ type: 'race', start: { x: 42, z: -36, yaw: 0 }, pts: [[42, -8, 6], [42, 24, 6], [43, 50, 6], [43.5, 78, 6]], rival: { who: 'ro', v: 7.1 }, text: 'Beat Ro to Wen\'s' }], medals: [15.5, 17, 18.6], win: 'You\'re quick. Next time I\'m leaving the wrench at home. Maybe. No. I like the wrench.' },
    { id: 'job-blue-ink', job: true, name: 'In the Book: Blue', giver: 'bix', after: 'the-whistle', xp: 280, ask: 'Four colors of ink now. I\'ve had to buy a bigger shelf. A hydrant, a curb and a wall, and I want them all today.',
      stages: [{ type: 'trick', list: ['@natas', '@slappy', '@wallplant'], time: 200, text: 'A hydrant, a curb and a wall', tip: 'storyNatas' }], medals: [70, 125, 200], win: 'I\'ve put it between green and purple. It looks like a very small rainbow. I\'m not crying, it\'s the glue.' },
  ],
};

export const GEAR6 = [
  { id: 'wheels-brass', slot: 'wheels', name: 'Brass Tag', color: '#d9a441', glow: 0.25, how: 'Finish "Brass Tags" in the story' },
  { id: 'hat-water', slot: 'hat', name: 'Water Board', color: '#f2c14e', how: 'Finish "Fits Nothing" in the story' },
  { id: 'deck-round', slot: 'deck', name: 'Round and Round', color: '#5ab8ff', pattern: 'stripes', glow: 0.3, how: 'Finish Chapter Six' },
  { id: 'shoes-hydrant', slot: 'shoes', name: 'Hydrant Red', color: '#c4252d', how: 'Finish every side job in Chapter Six' },
];
