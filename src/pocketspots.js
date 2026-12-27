// Street spots: the places between the parks that skaters find for themselves. A stair set behind the school, banks
// outside the library, a loading dock, a red curb in a car park. Nine of them stand in Kickline City's empty lots,
// a few pushes off a street, with a run-up and room to roll away. Each is laid out along its own line: u is the way
// you ride it, v is across. Pure (tests/pocketspots.accuracy.test.js); spotview.js draws what `look` lists.
import { polyFeature } from './world.js';

export const LOT_DRAIN = 27;          // the drain in the empty lot, so far along it
const TREAD = 0.44, HAND = 0.86;      // depth of a step; a handrail over the step it stands on

// turn: how many quarter turns the spot's own axes are from the world's (0: u runs to +x and v to +z)
const TURN = [(u, v) => [u, v], (u, v) => [-v, u], (u, v) => [-u, -v], (u, v) => [v, -u]];

export class Pocket {
  constructor(id, name, blurb, x, z, turn, size) {
    Object.assign(this, { id, name, blurb, x, z, turn, features: [], rails: [], look: [], trees: [] });
    const [u0, u1, v0, v1] = size, a = this.at(u0, v0), b = this.at(u1, v1);
    this.bounds = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    this.center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  }
  at(u, v) { const p = TURN[this.turn](u, v); return [this.x + p[0], this.z + p[1]]; }
  rect(u0, u1, v0, v1) { const a = this.at(u0, v0), b = this.at(u1, v1); return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]; }
  // paving under it all: only paint
  pad(u0, u1, v0, v1, mat, up = 0) { const [x0, x1, z0, z1] = this.rect(u0, u1, v0, v1); this.look.push({ t: 'pad', x0, x1, z0, z1, mat, up }); return this; }
  // a solid block, y from the ground up to h. grind: the edges that take a board ('u': the two along the run, 'all')
  block(u0, u1, v0, v1, h, mat = 'stone', grind = '', from = 0, tag = '') {
    const [x0, x1, z0, z1] = this.rect(u0, u1, v0, v1);
    this.features.push(polyFeature([{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], h, 'spot'));
    this.look.push({ t: 'block', x0, x1, z0, z1, y0: from, h, mat });
    const e = 0.06, side = (a, b, c, d) => this.rail('ledge', [[a, h, b], [c, h, d]], tag);
    if (grind) { side(u0 + e, v0, u1 - e, v0); side(u0 + e, v1, u1 - e, v1); }
    if (grind === 'all') { side(u0, v0 + e, u0, v1 - e); side(u1, v0 + e, u1, v1 - e); }
    return this;
  }
  // a slope along u from h0 to h1
  bank(u0, u1, v0, v1, h0, h1, mat = 'stone') {
    const [x0, x1, z0, z1] = this.rect(u0, u1, v0, v1), alongX = this.turn % 2 === 0, [a, b] = this.turn > 1 ? [h1, h0] : [h0, h1];
    this.features.push({ type: 'wedge', x0, x1, z0, z1, axis: alongX ? 'x' : 'z', h0: a, h1: b, street: true });
    this.look.push({ t: 'bank', x0, x1, z0, z1, axis: alongX ? 'x' : 'z', h0: a, h1: b, mat });
    return this;
  }
  // tag: what a goal calls it ('hand', 'dock'...). A ledge's iron edge is drawn with the spot, a rail with the others
  rail(kind, pts, tag = '') { this.rails.push({ kind, tag, pts: pts.map(([u, y, v]) => { const [x, z] = this.at(u, v); return [x, y, z]; }), street: true, hidden: kind === 'ledge' }); return this; }
  // steps down from h at u, n of them, with an out-ledge (hubba) down each side and a handrail in the middle
  stairs(u, v0, v1, h, n, { hubba = true, rail = true, mat = 'step' } = {}) {
    const rise = h / n, end = u + (n - 1) * TREAD;
    for (let i = 1; i < n; i++) this.block(u + (i - 1) * TREAD, u + i * TREAD, v0, v1, h - i * rise, mat);
    if (hubba) for (const [a, b] of [[v0 - 0.55, v0], [v1, v1 + 0.55]]) {
      // flat along the top, down with the steps, and a flat tail to land on
      const top = h + 0.42, low = 0.42;
      this.block(u - 2.4, u, a, b, top, 'stone', '', h); this.bank(u, end, a, b, top, low, 'stone'); this.block(end, end + 0.7, a, b, low, 'stone');
      for (const v of [a, b]) this.rail('ledge', [[u - 2.34, top, v], [u, top, v], [end, low, v], [end + 0.64, low, v]]);
    }
    if (rail) { const m = (v0 + v1) / 2; this.rail('rail', [[u - 0.7, h + HAND, m], [u, h + HAND, m], [end + TREAD / 2, HAND, m], [end + TREAD / 2 + 0.8, HAND, m]], 'hand'); }
    return end;
  }
  bench(u, v, along = true) { const a = along ? 1 : 0.24, b = along ? 0.24 : 1; this.block(u - a, u + a, v - b, v + b, 0.46, 'plank', 'all', 0.37).as('bench');
    const [x0, x1, z0, z1] = this.rect(u - a, u + a, v - b, v + b); this.look.push({ t: 'feet', x0, x1, z0, z1, h: 0.37 }); return this; }
  // a low wall of earth with something growing in it
  planter(u0, u1, v0, v1, h = 0.48, tree = false) {
    this.block(u0, u1, v0, v1, h, 'stone', 'all');
    const [x0, x1, z0, z1] = this.rect(u0 + 0.32, u1 - 0.32, v0 + 0.32, v1 - 0.32); this.look.push({ t: 'green', x0, x1, z0, z1, h, tree });
    if (tree) { const [x, z] = this.at((u0 + u1) / 2, (v0 + v1) / 2); this.trees.push({ x, z, r: 1.7 }); }
    return this;
  }
  // the block just made is something to jump over, by name (over.js)
  as(thing) { this.features[this.features.length - 1].thing = thing; return this; }
  table(u, v) {
    this.block(u - 0.95, u + 0.95, v - 0.38, v + 0.38, 0.74, 'plank', 'u', 0.66, 'table').as('table');
    for (const s of [-1, 1]) this.block(u - 0.95, u + 0.95, v + s * 0.72 - 0.14, v + s * 0.72 + 0.14, 0.44, 'plank', '', 0.38);
    const [x0, x1, z0, z1] = this.rect(u - 0.95, u + 0.95, v - 0.86, v + 0.86); this.look.push({ t: 'legs', x0, x1, z0, z1, alongX: this.turn % 2 === 0 });
    return this;
  }
}

export function pocketSpots() {
  const out = [], add = (goal, ...a) => { const p = new Pocket(...a); p.goal = goal; out.push(p); return p; };

  // a long terrace by the avenue: bank up at one end, seven steps down at the other
  let p = add({ type: 'rail', tag: 'hand', label: 'Grind the handrail' }, 'union-steps', 'Union Steps', 'Seven steps, two out-ledges and a handrail at the end of a long run-up.', 92, -13, 0, [0, 71, -9, 9]);
  p.pad(0, 71, -9, 9, 'paver').bank(2, 11, -7, 3, 0, 1.2).block(11, 46, -7, 3, 1.2, 'stone', 'u');
  p.stairs(46, -4, 0, 1.2, 7); p.block(46, 47.2, -7, -4.55, 0.6, 'stone').block(46, 47.2, 0.55, 3, 0.6, 'stone');
  p.block(18, 27, -6.6, -6, 1.62, 'stone', 'u', 1.2);                                         // a ledge up on the terrace
  p.block(12, 24, 6.2, 6.8, 0.45, 'stone', 'u').block(30, 34, 5.4, 7.6, 0.26, 'stone', 'u').bench(40, 7).bench(44, 7);
  p.planter(58, 62, -7.5, -5.5, 0.48).planter(58, 62, 5, 7, 0.48);

  // eight steps behind the school, straight run from the bank to the street
  p = add({ type: 'drop', h: 1.2, label: 'Land a flip trick down the eight steps' }, 'schoolhouse', 'Schoolhouse Eight', 'Eight steps out the back of the school. Bank, run-up, commit.', -42, 148, 1, [-6, 51, -8, 8]);
  p.pad(-6, 51, -8, 8, 'slab').bank(-4, 6, -5, 5, 0, 1.44).block(6, 34, -5, 5, 1.44, 'brick', 'u');
  p.stairs(34, -2, 2, 1.44, 8); p.block(34, 35, -5, -2.55, 0.72, 'brick').block(34, 35, 2.55, 5, 0.72, 'brick');
  p.rail('rail', [[12, 1.44 + 0.5, 3.4], [20, 1.44 + 0.5, 3.4]]).block(40, 46, -7, -6.4, 0.45, 'stone', 'u');

  // brick banks up to a ledge, set back from the avenue
  p = add({ type: 'rail', tag: 'top', label: 'Ride up the bank and grind or slide the top ledge' }, 'library-banks', 'Library Banks', 'Brick banks up to a ledge. Ride up, slide the top, ride out.', -172, 62, 2, [-3, 27, -10, 10]);
  p.pad(-3, 27, -10, 10, 'paver').bank(13, 18, -8, 8, 0, 1.35, 'brick').block(18, 24, -8, 8, 1.35, 'slab');
  p.block(18.4, 19, -6, 6, 1.72, 'stone', '', 1.35).rail('ledge', [[18.4, 1.72, -5.9], [18.4, 1.72, 5.9]], 'top').rail('ledge', [[19, 1.72, -5.9], [19, 1.72, 5.9]], 'top');
  p.planter(2, 4.4, -8, -5.6, 0.48, true).planter(2, 4.4, 5.6, 8, 0.48, true).block(5, 11, -0.35, 0.35, 0.4, 'stone', 'u');

  // trees in square planters round a dry fountain
  p = add({ type: 'edges', n: 4, label: 'Grind four different ledges in one visit' }, 'elm-square', 'Elm Square', 'Four planters and a dry fountain: ledges whichever way you come.', -122.6, 139, 0, [-14, 14, -11, 11]);
  p.pad(-14, 14, -11, 11, 'paver');
  for (const a of [-1, 1]) for (const b of [-1, 1]) p.planter(a * 9 - 1.5, a * 9 + 1.5, b * 6.5 - 1.5, b * 6.5 + 1.5, 0.5, true);
  for (const [a, b, c, d] of [[-3, 3, -3, -2.4], [-3, 3, 2.4, 3], [-3, -2.4, -2.4, 2.4], [2.4, 3, -2.4, 2.4]]) p.block(a, b, c, d, 0.42, 'stone', 'all');
  p.block(-0.5, 0.5, -0.5, 0.5, 1.1, 'stone').bench(0, -8.6).bench(0, 8.6).bench(-12.6, 0, false).bench(12.6, 0, false);

  // a warehouse dock with a sheet of ply up to it
  p = add({ type: 'rail', tag: 'dock', label: 'Grind the edge of the dock' }, 'dock-nine', 'Dock Nine', 'Up the ply, along the dock edge, off the end.', 51, 114, 0, [0, 34, -9, 9]);
  p.pad(0, 34, -9, 9, 'asphalt').bank(10, 14.5, -2.6, 0, 0, 1.05, 'ply').block(14.5, 30, -7, 6, 1.05, 'slab', 'all', 0, 'dock');
  p.block(20, 21.3, 2, 3.3, 1.3, 'plank', 'all', 1.05).block(24, 25.3, 3.4, 4.7, 1.55, 'plank', 'all', 1.05);
  p.rail('rail', [[2, 0.42, 5], [9, 0.42, 5]]).block(3, 6.6, -6.4, -4.6, 0.18, 'plank', 'u');

  // slappy curbs, painted red
  p = add({ type: 'rail', tag: 'long', slide: true, label: 'Slide the long red curb' }, 'red-curb', 'Red Curb Lot', 'An empty car park and the best painted curb in the city.', 176, 86, 0, [0, 35, -8, 8]);
  p.pad(0, 35, -8, 8, 'lot').block(3, 31, 5.4, 5.75, 0.18, 'red', 'u', 0, 'long').block(12, 13, -3, 3, 0.18, 'red', 'all').block(22, 23, -3, 3, 0.18, 'red', 'all');
  for (let u = 4; u < 32; u += 5.6) p.block(u, u + 1.8, -6.2, -5.95, 0.14, 'stone', 'u');
  p.bank(27, 30.5, -3, 3, 0, 0.85, 'ply').block(30.5, 32.5, -3, 3, 0.85, 'ply');

  // lunch tables and something to launch off
  p = add({ type: 'rail', tag: 'table', label: 'Grind a lunch table' }, 'picnic', 'Picnic Corner', 'Three lunch tables and a kicker somebody left behind.', 138.5, 18, 0, [0, 21, -7, 7]);
  p.pad(0, 21, -7, 7, 'slab').table(8.6, -4).table(13.2, -4).table(6.4, 3.6).bank(5, 6.6, -4.7, -3.3, 0, 0.42, 'ply').bank(2.4, 4, 2.9, 4.3, 0, 0.42, 'ply').bench(18, 0, false);

  // DIY concrete in the yard in the middle of a block
  p = add({ type: 'combo', n: 5, label: 'Land a 5-trick combo in the yard' }, 'courtyard', 'The Courtyard', 'Hidden in the middle of the block: banks somebody poured at night.', -16, 78, 0, [-32, 34, -11, 11]);
  p.pad(-32, 34, -11, 11, 'slab').bank(-27, -23, -7, 5, 1.2, 0, 'patch').block(-29.5, -27, -7, 5, 1.2, 'patch').bank(23, 27, -7, 5, 0, 1.2, 'patch').block(27, 29.5, -7, 5, 1.2, 'patch');
  p.bank(-9, -5.5, -5, 1, 0, 0.7, 'patch').block(-5.5, -1.5, -5, 1, 0.7, 'patch', 'u').bank(-1.5, 2, -5, 1, 0.7, 0, 'patch');
  p.rail('rail', [[-4, 0.45, 5], [6, 0.45, 5]]).block(9, 16, 6.4, 7, 0.45, 'stone', 'u').block(9, 14, -8.6, -6.8, 0.28, 'patch', 'u').rail('ledge', [[-27, 1.2, -6.9], [-27, 1.2, 4.9]]).rail('ledge', [[27, 1.2, -6.9], [27, 1.2, 4.9]]);

  // nothing at all, on purpose: a strip of old tarmac behind the houses with a drain in the middle. What goes here is up to you
  p = add({ type: 'build', label: 'Build something here' }, 'empty-lot', 'The Empty Lot', 'Flat, bare and nobody\'s. Build something here.', 75.5, 129, 1, [0, 58, -8, 8]);
  p.pad(0, 58, -8, 8, 'asphalt').pad(LOT_DRAIN - 0.55, LOT_DRAIN + 0.55, -0.55, 0.55, 'edge');
  for (let v = -0.36; v < 0.4; v += 0.24) p.pad(LOT_DRAIN - 0.42, LOT_DRAIN + 0.42, v - 0.045, v + 0.045, 'soil', 0.012);
  p.block(0, 58, -8, -7.82, 0.14, 'stone', 'u').block(0, 58, 7.82, 8, 0.14, 'stone', 'u');
  return out;
}

// the street spot a point is on, or null
export function pocketAt(list, x, z) {
  for (const p of list || []) { const b = p.bounds; if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]) return p; }
  return null;
}

// Finding them and making them yours. Ride onto one and it is found; do what it asks for, there, and it is yours.
// Fed by main.js: at() every frame, event() with what the physics reports, bank() with every combo banked.
export class PocketTour {
  constructor(list, prog) { this.list = list; this.prog = prog; this.here = null; this.fresh(); }
  fresh() { this.edges = new Set(); this.rail = null; }
  // where you are now. { here, entered, found } when that changed, else null
  at(x, z) {
    const b = this.here && this.here.bounds;
    if (b && x > b[0] - 3 && x < b[1] + 3 && z > b[2] - 3 && z < b[3] + 3) return null;       // (a step over the line and back is not leaving)
    const p = pocketAt(this.list, x, z);
    if (p === this.here) return null;
    this.here = p; this.fresh();
    return { here: p, found: !!p && this.prog.pocket(p.id) };
  }
  // drop: how far below the take-off you landed; rail: the one you are on
  event(ev, { rail = null, y = 0 } = {}) {
    const p = this.here, G = p && p.goal; if (!p) return null;
    if (ev.type === 'bail') { this.fresh(); return null; }
    if (ev.type === 'grindStart') this.rail = rail;
    let ok = false;
    if (ev.type === 'grindEnd' && ev.clean && ev.time >= 0.25 && this.rail && p.rails.includes(this.rail)) {      // (a touch of the last hand's breadth is not a grind)
      if (G.type === 'rail') ok = this.rail.tag === G.tag && (!G.slide || /slide/i.test(ev.name));
      if (G.type === 'edges') { this.edges.add(this.rail); ok = this.edges.size >= G.n; }
    }
    if (ev.type === 'land' && G.type === 'drop') ok = !!ev.air && ev.air.flips.length > 0 && ev.air.startY - y >= G.h;
    return ok ? this.own() : null;
  }
  built() { const G = this.here && this.here.goal; return G && G.type === 'build' ? this.own() : null; }
  bank(res) { const G = this.here && this.here.goal; return res && G && G.type === 'combo' && res.count >= G.n ? this.own() : null; }
  own() { return this.prog.pocket(this.here.id, true) ? this.here : null; }
}
