// Kickline story, Chapter One: Loose Ends. Everything said, everywhere you go, in order.
// Twenty years ago five friends drew one unbroken line across the whole city and never finished it.
// Original story and characters. Coordinates are Kickline City's (world.js, citystreets.js).
// Texts never name a key or a button: `tip` is said for the device by game.js through controls.js ids.

export const CAST = {
  pim: { name: 'Pim', color: '#58c4ff', at: [-21, -4.2], yaw: -Math.PI / 2, voice: 620, role: 'Films everything',
    look: { deck: '#58c4ff', hoodie: '#f2c14e', pants: '#2c3550', hat: '#58c4ff', shoes: '#f2f2f2', skin: '#a9714d', hair: '#1d1512', glasses: true },
    idle: ['Rolling. Always rolling.', 'Do it again, but like you mean it.', 'Tape two is just pigeons.', 'The light! Look at the LIGHT.'] },
  dess: { name: 'Dess', color: '#ff9a4d', at: [-42.6, 13.5], yaw: Math.PI / 2, voice: 260, role: 'Fixes boards out of a van',
    look: { deck: '#7a3b1e', hoodie: '#5a3d31', pants: '#22252e', hat: '#c4552d', shoes: '#1c1c1e', skin: '#b98060', hair: '#8f8a85', brow: 0.3 },
    idle: ['Bolts are free. Advice costs.', 'If it squeaks, it works.', 'Bend your knees. Everyone. Always.'] },
  marlow: { name: 'Marlow', color: '#4dffc3', at: [-101.5, 18], yaw: -Math.PI / 2, voice: 190, role: 'Keeper of the pools',
    look: { deck: '#1f8f8a', hoodie: '#2f6f6a', pants: '#b59b6b', hat: '#e8e2d0', shoes: '#5a4632', skin: '#8a5c41', hair: '#d9d4c8', beard: true },
    idle: ['Listen to that coping. B flat.', 'Dry pool, happy pool.', 'I once pumped this for an hour. Forgot to stop.'] },
  wen: { name: 'Wen', color: '#ffd84d', at: [57.5, 72.6], yaw: 0, voice: 420, role: 'Dumplings, ramp, rules',
    look: { deck: '#ffd84d', hoodie: '#d8342c', pants: '#f0efe9', hat: '#ffffff', shoes: '#202024', skin: '#e0b48e', hair: '#17151a', brow: 0.25 },
    idle: ['Eat first. Then fall over.', 'Ramp closes when I say.', 'You look like a pork-and-chive.'] },
  ines: { name: 'Ines', color: '#ff5a8a', at: [-50.5, -52.5], yaw: Math.PI, voice: 520, role: 'Fastest down the Skyway',
    look: { deck: '#ff5a8a', hoodie: '#f4f4f6', pants: '#17171c', hat: '#ff5a8a', shoes: '#ff5a8a', skin: '#d09a72', hair: '#6b2f1d', long: true, brow: -0.2 },
    idle: ['Hi! Still faster than you!', 'I counted the cracks. Forty-one.', 'You almost had me. That\'s a lie, but a kind one.'] },
  finch: { name: 'Finch', color: '#f4efe0', at: [198, -217.5], yaw: 0, voice: 330, role: 'The fifth name', hidden: true,
    look: { deck: '#f4efe0', hoodie: '#101014', pants: '#101014', hat: '#101014', shoes: '#f4efe0', skin: '#caa184', hair: '#e8e2d0' }, idle: [] },
};
// Dess's van and Wen's cart: solid, [x, z, half width, half depth, height]
export const PROPS = [
  { kind: 'van', x: -46.2, z: 13.5, hx: 1.15, hz: 2.7, h: 2.3 },
  { kind: 'cart', x: 57.5, z: 70.4, hx: 1.5, hz: 0.75, h: 1.15 },
  // (nobody has ever asked what it is: Chapter Twelve)
  { kind: 'switch', x: 33.2, z: -30.7, hx: 0.55, hz: 0.3, h: 1.35 },
];

const L = (who, text) => ({ who, text });

export const CHAPTER = {
  id: 'ch1', number: 'One', title: 'Loose Ends',
  // the opening, a picture at a time: camera from a to b, looking from la to lb; `at` puts
  // you at that spot, `you` at [x, z, yaw], `show` is somebody hidden to show
  shots: [
    { a: [-236, 92, 238], b: [-205, 74, 205], la: [-10, 0, -10], lb: [0, 0, 0], text: 'Kickline City. Eleven spots, four hundred corners, one harbor.', dur: 5.2, title: '<small>Kickline</small>Story mode' },
    { a: [-60, 34, -246], b: [-60, 25, -205], la: [-60, 0, -90], lb: [-50, 0, -20], text: 'Twenty years ago, five friends drew a single line across all of it.', dur: 5 },
    { a: [150, 13, -66], b: [166, 17, -76], la: [198, 14, -160], lb: [198, 18, -180], text: 'Nobody has ever skated the whole thing.', dur: 4.6 },
    { a: [-37, 2.6, -5], b: [-34.5, 1.7, -3.4], la: [-26, 0.9, 0], lb: [-29, 1, 0], text: 'You got here on Tuesday.', dur: 4.2, title: '<small>Chapter One</small>Loose Ends', at: 'harbor-plaza' },
  ],
  hail: { who: 'pim', text: 'Hey! You, with the board! Over here!' },
  ending: {
    shots: [
      { a: [52, 9, 112], b: [58, 5, 106], la: [60, 1, 90], lb: [60, 1, 90], text: 'The first stretch, in {time}.', dur: 4.4, show: 'finch' },
      { a: [199.6, 29.4, -221.4], b: [199.1, 28.9, -220.4], la: [150, 14, -120], lb: [140, 12, -110], text: 'One push, no stopping. Skated for the first time in twenty years.', dur: 9, show: 'finch' },
      { a: [205, 29, -209], b: [203, 28.6, -211], la: [198, 28.3, -217.5], lb: [198, 28.3, -217.5], text: 'And somebody on top of the Titan saw all of it.', dur: 6, title: '<small>Chapter Two</small>The Fifth Name', show: 'finch' },
    ],
    card: 'The First Stretch hoodie is in your Locker, and the story isn\'t over.',
  },
  missions: [
    {
      id: 'new-wheels', name: 'New Wheels', giver: 'pim', xp: 120,
      intro: [L('pim', 'Hold it. Don\'t move. Okay, move. I needed the before shot.'), L('pim', 'I\'m Pim. I film this city. You\'re new, and you\'re standing in my frame.'), L('pim', 'Every clip needs an opener. Give me a kickflip, then get on a ledge. Any ledge.')],
      stages: [
        { type: 'trick', list: ['@flip', '@rail'], zone: 'harbor-plaza', text: 'Land a flip and a grind for Pim', tip: 'storyFlip' },
        { type: 'talk', who: 'pim', text: 'Ask Pim how it looked' },
      ],
      outro: [L('pim', 'That\'ll cut together. Not well. But together.'), L('pim', 'Weird thing, though. That planter by the harbor wall sounds hollow. Concrete isn\'t supposed to have an echo.'), L('pim', 'There\'s something wedged behind it. My arm\'s too short. Yours isn\'t.')],
    },
    {
      id: 'in-the-wall', name: 'The Board in the Wall', giver: 'pim', auto: true, xp: 150,
      stages: [
        { type: 'get', items: [[-31.4, 16]], text: 'Look behind the planter', done: [L('pim', 'That\'s a deck. That is an OLD deck. Somebody hid it on purpose.'), L('pim', 'There\'s a line burned into it, end to end, with five marks on it. Is that a map?'), L('pim', 'Take it to Dess, at the van. If it\'s that old, Dess has probably snapped one.')] },
        { type: 'talk', who: 'dess', text: 'Show the old deck to Dess' },
      ],
      outro: [L('dess', 'Where did you get that.'), L('dess', 'It\'s not a map. It\'s a dare. Five of us drew one line across this whole city. One push, no stopping. We called it the Kickline.'), L('dess', 'We never finished it. Then we stopped talking about it. Then we just stopped talking.'), L('dess', 'You want the rest? Show me you can stay on a board.')],
    },
    {
      id: 'prove-it', name: 'Prove It', giver: 'dess', xp: 180, gear: 'deck-fivemark',
      intro: [L('dess', 'The deck\'s split. I can press it flat while you skate.'), L('dess', 'Plaza. One line, three tricks, nothing touches the ground but wheels. I\'ll be watching. I\'ll look like I\'m not.')],
      stages: [
        { type: 'line', count: 3, zone: 'harbor-plaza', text: 'Bank a 3-trick line in the plaza', tip: 'storyLine', done: [L('dess', 'Hm. Lucky. Again, and make it worth something.')] },
        { type: 'score', n: 2500, zone: 'harbor-plaza', text: 'Bank 2,500 points in the plaza' },
      ],
      outro: [L('dess', 'Fine. Board\'s pressed. You ride it, you owe it. It\'s in your Locker.'), L('dess', 'Come by the van. I have an errand, and you have legs.')],
    },
    {
      id: 'special-delivery', name: 'Special Delivery', giver: 'dess', xp: 160,
      intro: [L('dess', 'These bearings belong to Marlow, over at the Moon Pools. Marlow drew the second mark.'), L('dess', 'We haven\'t spoken in nine years, so don\'t make it a thing.'), L('dess', 'And hurry. By noon Marlow gets philosophical.')],
      stages: [
        { type: 'go', to: [-101.5, 18], r: 7, time: 30, text: 'Get the bearings to the Moon Pools' },
        { type: 'talk', who: 'marlow', text: 'Hand Marlow the bearings' },
      ],
      outro: [L('marlow', 'From Dess? Dess Quill sent me something?'), L('marlow', 'Nine years, and it\'s bearings. That\'s practically a love letter.'), L('marlow', 'And that\'s Finch\'s deck under your arm. So you\'re either lucky or a thief. Stick around, I\'ll work out which.')],
    },
    {
      id: 'deep-end', name: 'The Deep End', giver: 'marlow', xp: 200,
      intro: [L('marlow', 'I dropped a wrench in every one of these pools. Three pools, three wrenches, one bad knee.'), L('marlow', 'Fetch them up. Then grind me some coping, so the pools know you.')],
      stages: [
        { type: 'get', items: [[-115.4, 30], [-112.2, 2.8], [-116, 54]], r: 2.4, text: 'Fetch the wrenches from the deep ends', tip: 'storyPool' },
        { type: 'trick', name: '@coping', n: 2, zone: 'moon-bowl', text: 'Land two coping tricks at the pools', tip: 'storyCoping' },
        { type: 'talk', who: 'marlow', text: 'Bring Marlow the wrenches' },
      ],
      outro: [L('marlow', 'There were five of us. Dess, me, Wen, Vale, and Finch. Finch could look at a wall and see a line.'), L('marlow', 'My mark\'s a crescent, under the lip of the clover pool. Faded. So am I.'), L('marlow', 'Next one\'s Wen\'s. Backyard Mini, other side of the plaza. Bring an appetite.')],
    },
    {
      id: 'hot-bag', name: 'Hungry Work', giver: 'wen', xp: 220,
      intro: [L('wen', 'You\'re late. I don\'t know you, but you\'re late.'), L('wen', 'Three bags. Pim, Dess, Marlow. Get there before the steam does.'), L('wen', 'And stay on your feet. Soup dumplings remember everything.')],
      stages: [
        { type: 'gates', pts: [[-21, -4.2, 6], [-42.6, 13.5, 6], [-101.5, 18, 7]], time: 90, slip: 5, text: 'Deliver to Pim, Dess and Marlow', note: 'A slam costs you 5 seconds' },
      ],
      outro: [L('pim', 'Mine\'s still hot! You\'re hired. I don\'t have a job for you, but you\'re hired.'), L('wen', 'Three bags, no complaints. Come back to the ramp. I owe you a mark.')],
    },
    {
      id: 'house-rules', name: 'House Rules', giver: 'wen', xp: 220, gear: 'wheels-steam',
      intro: [L('wen', 'House rules. Nobody skates the mini for free, and nobody leaves without touching the coping.'), L('wen', 'Three tricks up top. Any three. My knees will be the judge.')],
      stages: [
        { type: 'trick', name: '@coping', n: 3, zone: 'mini-ramp', text: 'Land three coping tricks on the mini', tip: 'storyCoping' },
        { type: 'talk', who: 'wen', text: 'Collect from Wen' },
      ],
      outro: [L('wen', 'Good. Knees say yes. My mark\'s the bowl with the steam, there on the deck. Finch drew it while I burned a batch.'), L('wen', 'Vale\'s mark is up on the Skyway. Vale isn\'t. Moved north, never wrote.'), L('wen', 'There\'s a kid up there instead. Fast. Very polite about it. You\'ll hate it.')],
    },
    {
      id: 'nobody-passes', name: 'Nobody Passes', giver: 'ines', xp: 260,
      intro: [L('ines', 'Hi! You\'re the one with the old board. I\'m Ines, and I\'m going to beat you down this hill.'), L('ines', 'It\'s not personal. I do it to everyone.'), L('ines', 'If you win I\'ll show you something. You won\'t, but it\'s a really good something.')],
      stages: [
        { type: 'race', start: { x: -62.5, z: -203, yaw: 0 }, pts: [[-62, -170, 7], [-58, -130, 7], [-54, -95, 7], [-52, -62, 7]], rival: { who: 'ines', v: 10.3 }, text: 'Beat Ines to the bottom of the Skyway' },
        { type: 'talk', who: 'ines', text: 'See what Ines has got' },
      ],
      outro: [L('ines', 'Huh.'), L('ines', 'Okay. That\'s... huh. Nobody\'s ever done that. Do you feel weird? I feel weird.'), L('ines', 'Here. It\'s my mom\'s photo. Five skaters, one can of paint. That\'s her. That\'s Dess. And that one, with the face scratched out, is Finch.'), L('ines', 'She told me her mark was a bird. It\'s a wave. She\'s a terrible liar.')],
    },
    {
      id: 'scratched-out', name: 'Scratched Out', giver: 'dess', xp: 260,
      intro: [L('dess', 'So Vale kept the photo.'), L('dess', 'I did the scratching. Finch was meant to start the run at dawn. We waited until noon. No Finch, no note. That was the end of the five.'), L('pim', 'Um, sorry, filming. But who painted the road? There\'s an arrow out by the plaza, and it\'s still WET.')],
      stages: [
        { type: 'gates', pts: [[-20, -40, 6], [30, -40, 6], [42, -52, 6], [85, -61, 6], [128, -61, 7], [170, -61, 6], [214, -64, 7]], text: 'Follow the wet paint', done: [L('pim', 'They go all the way to the Titan. Nobody skates the Titan.'), L('pim', 'Wait. Zooming in. There\'s somebody up on top.')] },
        { type: 'go', to: [198, -163], r: 9, text: 'Get to the foot of the Titan', shows: 'finch', done: [L('pim', 'They\'re gone. They just... stepped off the back. Did you see that? Tell me you saw that.')] },
        { type: 'get', items: [[193, -161]], text: 'See what they left behind' },
      ],
      outro: [L('pim', 'It\'s a paint can with a note on it. "SKATE THE FIRST STRETCH AND WE\'LL TALK."'), L('dess', 'That\'s Finch\'s handwriting. That\'s Finch\'s nerve, too.'), L('dess', 'Get back here. We\'re doing this properly.')],
    },
    {
      id: 'first-stretch', name: 'The First Stretch', giver: 'dess', xp: 500, gear: 'hoodie-stretch', finale: true,
      intro: [L('dess', 'Top of the Skyway, through the plaza, down to the bottom of Wen\'s ramp. That\'s the first stretch.'), L('dess', 'We did it in a minute flat, once. There may have been a tailwind.'), L('dess', 'Everybody\'s out on the route. Don\'t wave. Skate.')],
      stages: [
        { type: 'gates', start: { x: -60, z: -204, yaw: 0 }, pts: [[-60, -157, 8], [-54, -112, 7], [-53, -70, 6], [-46, -40, 7], [-39, -10, 7], [-16, 0, 7], [14, 1, 7], [32, 16, 7], [42, 30, 7], [42, 66, 7], [60, 90, 5]], time: 70, slip: 2, text: 'Skate the first stretch', note: 'Skyway to the harbor to Wen\'s ramp' },
      ],
      outro: [],
      place: { marlow: [22, 4] },
      cheer: { ines: 'Go go GO! Sorry. Go!', pim: 'I\'m rolling! DON\'T FALL!', dess: 'Knees!', marlow: 'Breathe!', wen: 'Right down the ramp! Mind the cart!' },
    },
  ],
  jobs: [
    { id: 'job-flatbar', job: true, name: 'Clip: Flat Bar Blues', giver: 'pim', after: 'in-the-wall', xp: 90, ask: 'I need three clips for the flat bar part. Ninety seconds of tape left. Quick, before pigeons.',
      stages: [{ type: 'trick', list: ['@flip', '@rail', 'Manual'], zone: 'harbor-plaza', time: 90, text: 'A flip, a grind and a manual in the plaza', tip: 'storyManual' }], medals: [25, 45, 90], win: 'Perfect. Only two pigeons.' },
    { id: 'job-spin', job: true, name: 'Clip: Round Trip', giver: 'pim', after: 'special-delivery', xp: 110, ask: 'Everybody spins. Nobody spins TWICE. Get me a 180, then a 360, anywhere you like.',
      stages: [{ type: 'trick', list: ['180', '360'], time: 120, text: 'Land a 180 and a 360', tip: 'storySpin' }], medals: [25, 60, 120], win: 'I got dizzy holding the camera.' },
    { id: 'job-bolts', job: true, name: 'Loose Bolts', giver: 'dess', after: 'prove-it', xp: 90, ask: 'Box of bolts fell out of the van. Bounced all the way down the street, naturally. Bring them back before a car finds them.',
      stages: [{ type: 'get', items: [[-38, 28], [-30, 40], [-12, 40], [8, 40], [28, 40], [42, 26], [42, 6], [42, -14]], r: 2.6, time: 60, text: 'Pick up the bolts along the street' }], medals: [24, 32, 60], win: 'All eight. I only lost six.' },
    { id: 'job-deepbreath', job: true, name: 'Deep Breath', giver: 'marlow', after: 'deep-end', xp: 120, ask: 'The pools are for going up, not down. Three airs, a metre over your take-off. Breathe out on the way.',
      stages: [{ type: 'air', h: 1, n: 3, zone: 'moon-bowl', time: 120, text: 'Three 1 m airs at the pools', tip: 'storyPool' }], medals: [35, 70, 120], win: 'There. You were a bird for a second. Or a wave.' },
    { id: 'job-guards', job: true, name: 'Hot Bag: Vert Yard', giver: 'wen', after: 'hot-bag', xp: 120, ask: 'The Vert Yard crew ordered six bags and tipped in advance. This never happens. Go. Go!',
      stages: [{ type: 'gates', pts: [[42, 84, 6], [42, 112, 7], [14, 118, 7], [3, 136, 7]], time: 32, slip: 4, text: 'Six bags to the Vert Yard', note: 'A slam costs you 4 seconds' }], medals: [14, 18, 32], win: 'They want six more. I have created a monster.' },
    { id: 'job-superpipe', job: true, name: 'Hot Bag: Long Haul', giver: 'wen', after: 'house-rules', xp: 150, ask: 'Superpipe. Other side of everything. They think it can\'t be done while it\'s hot. I find that insulting.',
      stages: [{ type: 'gates', pts: [[42, 60, 6], [48, 4, 8], [90, 4, 7], [128, 6, 8], [167, 6, 8], [167, 60, 7], [167, 96, 7], [180, 97, 7]], time: 75, slip: 4, text: 'Hot bags to the Superpipe', note: 'A slam costs you 4 seconds' }], medals: [40, 48, 75], win: 'Still steaming. Put that on the menu.' },
    { id: 'job-block', job: true, name: 'Rematch: Round the Block', giver: 'ines', after: 'nobody-passes', xp: 180, ask: 'Hills are basically cheating. Flat ground, once around the harbor block. I\'ll even wait at the end!',
      stages: [{ type: 'race', start: { x: -40, z: -40, yaw: Math.PI / 2 }, pts: [[0, -40, 7], [40, -38, 7], [42, 0, 7], [40, 39, 7], [0, 40, 7], [-46, 40, 7]], rival: { who: 'ines', v: 7.2 }, text: 'Beat Ines around the harbor block' }], medals: [29, 31, 34], win: 'Twice? TWICE? Okay. I\'m telling my mom about you.' },
    { id: 'job-roofs', job: true, name: 'Clip: Over the Alleys', giver: 'pim', after: 'nobody-passes', xp: 200, ask: 'Rooftop Run. Roof to roof to roof. I\'ll film from the ground, where the ground is.',
      stages: [{ type: 'gates', start: { x: -212, z: -218, yaw: 0 }, pts: [[-212, -196, 5], [-212, -162, 8, 12.8], [-212, -120, 8, 11], [-212, -76, 7]], time: 40, text: 'Gap the alleys, roof to roof' }], medals: [16, 20, 40], win: 'I screamed. It\'s on the tape. I\'m leaving it in.' },
  ],
  // the five left stickers all over town: [x, z]; you find them where you skate, climb and fall
  stickers: [
    [30, -21], [-33, -21], [24, -12.6], [-50, 27], [-126, 60], [-107, 47.5], [-66.5, -206], [-60, -60.5], [69.5, 99.5], [-76.5, -112],
    [150, 70], [-13, 190], [18, 178], [-5, 135], [204.5, -219], [193, 176], [-212, -104], [101, 104], [64, -28.5], [-20, -132],
  ],
  stickerGear: { 10: 'hat-five', 20: 'deck-paint' },
};

// Gear only the story gives (game.js adds it to the Locker in the app). `ach` ids are the story's own.
export const STORY_GEAR = [
  { id: 'deck-fivemark', slot: 'deck', name: 'Five Mark', color: '#b9824f', pattern: 'stripes', how: 'Finish "Prove It" in the story' },
  { id: 'wheels-steam', slot: 'wheels', name: 'Steam', color: '#fff1c9', glow: 0.25, how: 'Finish "House Rules" in the story' },
  { id: 'hoodie-stretch', slot: 'hoodie', name: 'First Stretch', color: '#ff9a4d', glow: 0.12, how: 'Finish Chapter One' },
  { id: 'hat-five', slot: 'hat', name: 'The Five', color: '#f4efe0', how: 'Find 10 stickers around the city' },
  { id: 'deck-paint', slot: 'deck', name: 'Wet Paint', color: '#ff5a36', pattern: 'flame', glow: 0.35, how: 'Find all 20 stickers' },
  { id: 'shoes-courier', slot: 'shoes', name: 'Courier', color: '#ffd84d', how: 'Finish every side job in Chapter One' },
];

// what the streets are called, by citystreets.js LINES order
export const STREETS = ['Foundry Way', 'Pulley Street', 'Pigeon Row', 'Harbor Street', 'Lantern Avenue', 'Lantern Avenue', 'Sluice Lane', 'Tin Street', 'Tin Street', 'Skyway Road', 'Gull Street', 'Noodle Street', 'Dockside', 'Long Haul Road', 'Last Street', 'Last Street'];
