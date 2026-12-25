// Places made up from the ground, with a neighborhood of their own around them. They are on the menu with the city's parks,
// need no network and are the same for everybody. What the menu needs to know of each; the rest is loaded when it is picked.
export const MADE = [
  { id: 'fogline', name: 'Fogline Heights', kind: 'Hill town', special: true, blurb: 'Seven blocks straight down to a bay, each street a launch if you hit it fast. A winding street, a skate park on the terrace and the water at the bottom.', load: () => import('./hilltown.js').then((m) => m.buildTown) },
  { id: 'dryfork', name: 'Dry Fork', kind: 'Desert town', special: true, last: 'Letting the dust settle…', blurb: 'A desert town with a concrete river through the middle. Drop in anywhere, ride the banks under the street bridges, or take the old freeway over the top.', load: () => import('./drytown.js').then((m) => m.buildDry) },
];
export const madePlace = (id) => MADE.find((m) => m.id === id) || null;
