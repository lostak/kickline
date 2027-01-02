// Places made up from the ground, with a neighborhood of their own around them. They are on the menu with the city's parks,
// need no network and are the same for everybody. What the menu needs to know of each; the rest is loaded when it is picked.
// The town of the day (newtown.js) has its number in its id, so whoever joins somebody there gets the same one.
const EPOCH = Date.UTC(2026, 11, 1), ofDay = (t) => Math.max(1, Math.floor((t - EPOCH) / 86400000) + 1);
const town = (n) => ({ id: 'town-' + n, name: 'Town of the Day', kind: 'New every day', special: true, last: 'Naming the streets…', blurb: 'A town nobody has skated before: ditches, plazas and streets laid out new every day, the same for everybody.', load: () => import('./newtown.js').then((m) => m.buildNew(n)) });
export const MADE = [
  town(ofDay(Date.now())),
  { id: 'fogline', name: 'Fogline Heights', kind: 'Hill town', special: true, blurb: 'Seven blocks straight down to a bay, each street a launch if you hit it fast. A winding street, a skate park on the terrace and the water at the bottom.', load: () => import('./hilltown.js').then((m) => m.buildTown) },
  { id: 'dryfork', name: 'Dry Fork', kind: 'Desert town', special: true, last: 'Letting the dust settle…', blurb: 'A desert town with a concrete river through the middle. Drop in anywhere, ride the banks under the street bridges, or take the old freeway over the top.', load: () => import('./drytown.js').then((m) => m.buildDry) },
  { id: 'lanternward', name: 'Lantern Ward', kind: 'Night town', special: true, last: 'Lighting the lanterns…', blurb: 'A Japanese town at night. Long steps down from the shrine, a street of small shops under paper lanterns, a railway overhead and a concrete canal at the bottom.', load: () => Promise.all([import('./lanternward.js'), import('./wardview.js')]).then(([m, v]) => (o) => Object.assign(m.buildWard(o), { drawView: (into, world, geo, o) => v.drawWard(into, world, geo.ward, o) })) },
];
export const madePlace = (id) => MADE.find((m) => m.id === id) || (/^town-[1-9]\d{0,5}$/.test(id || '') ? town(+id.slice(5)) : null);
