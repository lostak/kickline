// What you jumped: the stairs, counted; the bench, the café table, the car (parked or going by); the drop off a roof
// and the gap between two. Read from the ground under your flight, so it works at any park on Earth and says what was
// really there. Pure (tests/over.accuracy.test.js); main.js feeds it the flight and adds what it returns to the combo.
import { pointInPoly } from './geo.js';

export const OVER = {
  step: 0.03,              // m between looks at the ground
  rise: [0.07, 0.34],      // m: how high one stair can be
  tread: 1.6,              // m: and how deep, before the next one is another set
  stairs: 3,               // fewer is a kerb
  sheer: 0.9,              // m of ground gone at once: a real edge
  gap: 2, air: 0.25,       // the shortest gap; and the shortest flight worth looking at, s
};
const THINGS = {
  car: ['Over a parked car', 500], scooters: ['Over a row of scooters', 450], bench: ['Over a bench', 250], table: ['Over a lunch table', 350], cafe: ['Over a café table', 350], planter: ['Over a planter', 200], tub: ['Over a flower tub', 200],
  board: ['Over a sandwich board', 300], stand: ['Over a market stand', 400], rack: ['Over a bike rack', 400], news: ['Over the news boxes', 450], mail: ['Over a mailbox', 450],
  barrier: ['Over a barrier', 350], stoop: ['Over a stoop', 250], gwall: ['Over a garden wall', 200], bwall: ['Over a compound wall', 700], muro: ['Over a yard wall', 1200], portao: ['Over an iron gate', 1200], hedge: ['Over a hedge', 450], picket: ['Over a picket fence', 400], fence: ['Over a back fence', 700], shed: ['Over a shed', 900], chainlink: ['Over a court fence', 2000], tennisnet: ['Over a tennis net', 500], pickleballnet: ['Over a pickleball net', 450],
};
export const MOVING = ['Over a moving car', 900];
export const stairPoints = (n, up = false) => Math.round((50 * Math.pow(n, 1.4) * (up ? 1.5 : 1)) / 10) * 10;

// The ground along a path of { x, z }: [{ d, h, x, z }], a look every OVER.step metres
export function groundUnder(path, height, step = OVER.step) {
  const out = []; let d = 0, next = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1e-9) continue;
    for (; next <= d + l; next += step) { const t = (next - d) / l, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t; out.push({ d: next, h: height(x, z, y), x, z, y }); }
    d += l;
  }
  return out;
}

// The longest set of stairs in it: { n, up }. A stair is a sudden small step with flat ground each side of it
export function countStairs(G) {
  let best = { n: 0, up: false }, run = 0, dir = 0, last = -1;
  for (let i = 2; i < G.length - 1; i++) {
    const s = G[i].h - G[i - 1].h, r = Math.abs(s), sg = Math.sign(s);
    if (r > OVER.rise[1]) { run = 0; dir = 0; continue; }                             // a wall, not a stair
    if (r < OVER.rise[0] || Math.abs(G[i - 1].h - G[i - 2].h) > 0.012 || Math.abs(G[i + 1].h - G[i].h) > 0.012) continue;
    run = sg === dir && G[i].d - last <= OVER.tread ? run + 1 : 1; dir = sg; last = G[i].d;
    if (run > best.n) best = { n: run, up: dir > 0 };
  }
  return best;
}

export class Flight {
  constructor() { this.on = false; }
  start(p) { this.on = true; this.t = 0; this.path = [{ x: p.x, y: p.y, z: p.z }]; this.cars = new Set(); this.last = null; }
  stop() { this.on = false; }
  // each physics step in the air. cars: the ones driving; carY(c): the street under them
  move(p, dt, cars = null, carY = (c) => c.y || 0) {
    if (!this.on) return; this.t += dt;
    const e = this.path[this.path.length - 1]; if (Math.hypot(p.x - e.x, p.z - e.z) > 0.05) this.path.push({ x: p.x, y: p.y, z: p.z });
    if (cars) for (const c of cars) {
      const ex = p.x - c.x, ez = p.z - c.z; if (ex * ex + ez * ez > 16) continue;
      if (Math.abs(ex * c.dx + ez * c.dz) < c.len / 2 && Math.abs(-ex * c.dz + ez * c.dx) < c.wid / 2 && p.y > carY(c) + c.h * 0.9 && p.y < carY(c) + c.h + 4) this.cars.add(c);
    }
  }
  // you're down: everything you cleared, as tricks. world: height() and cellAt(); unit: 'm' | 'ft'
  land(p, world, { vert = false, popped = true, unit = 'm' } = {}) {
    if (!this.on) return []; this.on = false;
    if (vert || this.t < OVER.air) return [];
    this.path.push({ x: p.x, y: p.y, z: p.z });
    const out = [], add = (name, points) => { if (!out.some((o) => o.name === name)) out.push({ name, points }); }, G = groundUnder(this.path, (x, z, y) => world.height(x, z, false, y)), deck = (q) => !!world.tops && world.tops(q.x, q.z, q.y) !== null; if (G.length < 8) return [];
    const st = countStairs(G), size = (m) => (unit === 'ft' ? `${Math.round(m * 3.281)} ft` : `${Math.round(m)} m`);
    if (st.n >= OVER.stairs) add(`${st.up ? 'Up' : 'Down'} ${st.n} stairs`, stairPoints(st.n, st.up));
    // things standing in the way, unless you came down on them or took off from them
    const a = G[0], z = G[G.length - 1], under = (q) => (world.cellAt && !deck(q) ? world.cellAt(q.x, q.z).pos : []).filter((f) => f.type === 'poly' && f.h > 0.3 && THINGS[f.thing || f.kind] && pointInPoly(q.x, q.z, f.pts)), ends = new Set([...under(a), ...under(z)]), seen = new Set();
    for (let i = 3; i < G.length; i += 3) for (const f of under(G[i])) if (!ends.has(f) && !seen.has(f)) { seen.add(f); const T = THINGS[f.thing || f.kind]; add(T[0], T[1]); }
    if (this.cars.size) { const moving = [...this.cars].some((c) => (c.v || 0) > 1); add(...(moving ? MOVING : THINGS.car)); }
    // a hole with ground on both sides, or one long way down
    let from = -1, gap = 0, edge = 0;
    for (let i = 1; i < G.length; i++) {
      const s = G[i].h - G[i - 1].h; if (s < -OVER.sheer) { if (from < 0) from = i; edge = Math.max(edge, -s); }
      else if (s > OVER.sheer && from >= 0) { if (Math.abs(G[i].h - G[from - 1].h) < 1.6) gap = Math.max(gap, G[i].d - G[from].d); from = -1; }
    }
    const fall = a.h - z.h;
    if (gap >= OVER.gap) add(`${size(gap)} gap`, Math.round(gap) * 100);
    else if (popped && edge > 0 && fall >= 1.5 && st.n < OVER.stairs) add(`${size(fall)} drop`, Math.round(fall * 120));
    return out;
  }
}
