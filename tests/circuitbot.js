// A rider for the Circuit's tests: skates one 90-second run on the real physics, scored the way the game scores it
// (main.js handle), with seeded hands, so a goal nobody can reach is found here and not on a plane.
import { createWorld } from '../src/world.js';
import { createSkater, placeSkater, step, emptyInput, wrapAngle } from '../src/physics.js';
import { ComboTracker, scoreAir, scoreGrind, scoreHold, sided, REVERT, flipFor, DIRS, DIAGS, GRABS, GRINDS, SLIDES, LIPS, PLANTS } from '../src/tricks.js';
import { buildTown } from '../src/hilltown.js';
import { buildDry } from '../src/drytown.js';
import { buildWard } from '../src/lanternward.js';
import { checkGoals, rng, SESSION_SECONDS } from '../src/daily.js';
import { stopOf } from '../src/tour.js';
import { parkOf } from './tourbot.js';

const DT = 1 / 120;
const inside = (sp, x, z) => !!sp.bounds && x >= sp.bounds[0] && x <= sp.bounds[1] && z >= sp.bounds[2] && z <= sp.bounds[3];
let city; const towns = {};
export function place(id) {
  const make = { fogline: buildTown, dryfork: buildDry, lanternward: buildWard }[id];
  if (make) { const t = towns[id] || (towns[id] = make()); return { world: t.world, spot: t.spot }; }
  if (stopOf(id)) { const { world, spot } = parkOf(id).level; return { world, spot }; }      // (a real park)
  city = city || createWorld(); return { world: city, spot: city.spot(id) };
}
// what to press for a trick by name
export function find(name) {
  const m = /^(Double )?(.*)$/.exec(name), twice = !!m[1]; let n = m[2], spin = 0;
  const sp = /^(?:Air )?(180|360|540|720)(?: (.*))?$/.exec(n); if (sp && !/^360 Shove/.test(n)) { spin = +sp[1]; n = sp[2] || ''; }
  for (const key of ['flip', 'shove', 'special']) for (const d of [...DIRS, ...DIAGS]) { const f = flipFor(key, d, DIAGS.includes(d) ? d : null); if (f && f.name === n) return { spin, twice, flip: { key, dir: DIAGS.includes(d) ? 'n' : d, diag: DIAGS.includes(d) ? d : null } }; }
  const g = n.replace(/ (Air|Grab)$/, ''); for (const d in GRABS) if (GRABS[d].name === g) return { spin, grab: d };
  if (g === 'Christ Air') return { spin, grab: 'n', christ: true };
  for (const [T, D] of [[LIPS, 0], [PLANTS, 1]]) for (const d in T) if (T[d].name === n) return { spin, lip: D ? { dir: 'n', diag: d } : { dir: d, diag: null } };
  for (const T of [GRINDS, SLIDES]) for (const d in T) if (T[d].name === n) return { spin, rail: d, slide: T === SLIDES };
  if (n === 'Grind' || n === 'Slide' || n === 'Coping 50-50') return { spin, rail: 'n', slide: n === 'Slide', coping: n[0] === 'C' };
  return { spin, grab: n === 'Grab' ? 'n' : null, manual: n === 'Manual', hill: n === 'Hill Bomb' };
}
// what: { trick, line: how long a line it goes for }; seed: whose hands. -> { score, done, t, tricks, bails }
export function run(id, ch, seed, { secs = SESSION_SECONDS, aim = true, sway = 1, once = false, tap = null, banked = null, landed = null, mix = null } = {}) {
  const { world, spot } = place(id), s = createSkater(world, spot.start), r = rng(seed), combo = new ComboTracker(), done = {}, when = {}, names = []; let bails = 0, t = 0;
  placeSkater(world, s, spot.start);
  const T = aim ? find(ch.goals[1].name) : {}, keep = Math.random; Math.random = r;      // (a manual starts off balance by chance)
  const hit = (ev) => { for (const g of checkGoals(ch, done, ev, combo.score)) when[g] = Math.round(t * 10) / 10; };
  const add = (k, o) => { if (!k) return; const got = combo.add(k, o); names.push(k.name); if (got && landed) landed(got); hit({ kind: 'trick', name: k.name, spin: k.spin }); };
  const bank = (res) => { if (res) { hit({ kind: 'bank', count: res.count }); if (banked) banked(res); } };
  // hands: how eager, how long a pop is held, which way to lean
  const H = { pop: 0.25 + r() * 0.6, hold: 0.15 + r() * 0.45, lean: (r() - 0.5) * 0.5, man: r() * 0.6, spin: r() < 0.5 ? 1 : -1, wait: r() * 0.35, more: r() };
  // a ramp with a lip is pumped and flown, not ollied; a rail is steered for; a hill is bombed straight and with nothing else
  const lips = world.rails.some((q) => q.kind === 'coping') && ['mini-ramp', 'moon-bowl', 'vert-yard', 'superpipe', 'mega-ramp', 'titan-mega'].includes(id), flow = lips && r() < 0.75, bomb = T.hill && r() < 0.7;
  const near = (q) => q.pts.some((p) => inside(spot, p[0], p[2])), rails = T.rail && !T.coping ? world.rails.filter((q) => q.kind !== 'coping' && near(q)) : [];
  let goal = null;
  const b = inside(spot, spot.start.x, spot.start.z) ? spot.bounds : null;
  let next = 0.6, charge = 0, plan = null, airT = 0, lastLip = -9, lipT = -9, home = 0, lean = 0, leanT = 0;
  try {
    while (t < secs) {
      const i = emptyInput(), v = Math.hypot(s.vel.x, s.vel.z);
      if (s.grounded && !s.grind && !(s.bail > 0)) {
        i.push = v < 14; plan = null; airT = 0;
        if (t > leanT) { leanT = t + 0.3 + r() * 1.4; lean = r() < 0.5 ? 0 : (r() - 0.5) * 1.4 + H.lean; } i.steer = (flow || bomb ? lean * 0.25 : lean) * sway;
        if (rails.length) {
          if (!goal) { const q = rails[r() * rails.length | 0]; goal = q.pts[r() < 0.5 ? 0 : q.pts.length - 1]; }
          const d = Math.hypot(goal[0] - s.pos.x, goal[2] - s.pos.z); i.steer = Math.max(-1, Math.min(1, -2 * wrapAngle(Math.atan2(goal[0] - s.pos.x, goal[2] - s.pos.z) - Math.atan2(s.vel.x, s.vel.z)))); if (d < 1.5) goal = null;
        }
        // stay on the map that the goals are for: turn back to its middle near the edge
        if (b && (s.pos.x < b[0] + 4 || s.pos.x > b[1] - 4 || s.pos.z < b[2] + 4 || s.pos.z > b[3] - 4)) { const want = Math.atan2(spot.center[0] - s.pos.x, spot.center[1] - s.pos.z); i.steer = Math.max(-1, Math.min(1, -2 * wrapAngle(want - s.yaw))); }
        if (s.manual) { i.grab = true; i.push = false; i.dir = s.manual.bal > 0.12 ? 'u' : s.manual.bal < -0.12 ? 'd' : 'n'; if (s.manual.t > 0.5 + H.man) i.grab = false; }
        else if (charge > 0) { charge -= DT; i.ollie = charge > 0; }
        else if (t > next && !flow && !(bomb && t < 30)) {
          if (r() < H.man * (T.manual ? 1 : 0.4)) { i.grab = true; i.press = 'grab'; next = t + 0.5; }
          else { charge = H.hold; i.ollie = true; next = t + H.hold + 0.2 + H.pop * (1 + r()); }
        }
        // rolled to a stop, or off the bottom of a one-way map: back to the start, as with Mark and Return
        home = v < 0.7 ? home + DT : 0; const out = b ? (s.pos.x < b[0] - 2 || s.pos.x > b[1] + 2 || s.pos.z < b[2] - 2 || s.pos.z > b[3] + 2) : Math.hypot(s.pos.x, s.pos.z) > world.size - 30;
        if ((home > 2 || out) && !combo.tricks.length) { placeSkater(world, s, spot.start); home = 0; goal = null; }
      } else if (s.air) {
        airT += DT;
        if (!plan) {
          const go = mix && r() < 0.85 ? mix[r() * mix.length | 0] : aim && r() < 0.65 ? T : {}, any = r();
          plan = { ...go, at: 0.03 + H.wait * r() * (s.air.vert ? 1.6 : 0.4), n: go.twice ? 2 : 1, side: H.spin };
          if (!go.flip && !go.grab && !go.lip && !go.spin && !go.rail && any < 0.8) { const q = r() * 3 | 0; if (any < 0.45) plan.flip = { key: ['flip', 'shove', 'flip'][q], dir: DIRS[r() * 5 | 0], diag: null }; else if (any < 0.62) plan.grab = DIRS[r() * 5 | 0]; else plan.spin = 180; }
        }
        if (plan.spin && Math.abs(s.air.spin) < plan.spin * Math.PI / 180 - 0.12) i.steer = plan.side;
        if (plan.rail) { i.dir = plan.rail; if (plan.slide && Math.abs(s.air.spin) < 1.3) i.steer = plan.side; }
        if (plan.flip && plan.n && airT > plan.at && !s.flip) { i.press = plan.flip.key; i.dir = plan.flip.dir; i.diag = plan.flip.diag; plan.n--; }
        else if (plan.flip && plan.n && s.flip && s.flip.t > 0.1 && !s.flipQueue) { i.press = plan.flip.key; i.dir = plan.flip.dir; i.diag = plan.flip.diag; plan.n--; }
        if (plan.lip && airT > plan.at && t - lastLip > 0.05 && !(once && t - lipT < 2.5)) { i.press = 'special'; i.special = true; i.dir = plan.lip.dir; i.diag = plan.lip.diag; lastLip = t; }
        if (plan.grab && airT > plan.at && !s.flip) { const fall = s.vel.y < -2.5 - H.more * 3 && !s.air.vert, k = airT - plan.at; i.dir = plan.grab; i.grab = !fall && k < 0.55 + H.more * 0.6 && !(plan.christ && k > 0.14 && k < 0.24); if (s.air.vert && s.vel.y < -4) i.grab = false; }
      } else if (s.lip) { i.special = s.lip.t < 0.35 + H.man; }
      else if (s.grind) { i.dir = T.rail || 'n'; i.steer = Math.max(-1, Math.min(1, -(s.grind.bal || 0) * 3)); if (s.grind.time > 0.7 + H.more * 1.5) { charge = charge > 0 ? charge - DT : 0.25; i.ollie = charge > 0.02; } }
      const evs = step(world, s, i, DT); if (tap && tap(s, t, evs, combo)) break;
      for (const e of evs) {
        if (e.type === 'land') add(scoreAir(e.air, e.height, e.perfect ? 'perfect' : e.sloppy ? 'sloppy' : ''));
        else if (e.type === 'grindStart' || e.type === 'wallStart') { if (e.air && (e.air.popped || e.air.flips.length)) add(scoreAir({ ...e.air, t: 0, endY: s.pos.y }, e.height)); charge = 0; }
        else if (e.type === 'grindEnd') { if (e.clean) add(scoreGrind(sided(e.name, e.side), e.time, e.pts)); }
        else if (e.type === 'wallEnd') { if (e.time > 0.15) add(scoreHold(e.name, e.time, e.pts)); }
        else if (e.type === 'manualStart') combo.hold = true;
        else if (e.type === 'manualEnd') { combo.hold = false; if (e.clean && e.time > 0.3) add(scoreHold(e.name, e.time, e.pts), e.flat || e.link ? { once: true } : undefined); }
        else if (e.type === 'lipStart') { combo.hold = true; lipT = t; }
        else if (e.type === 'lipEnd') { combo.hold = false; add(scoreHold(e.name, e.time, e.pts)); }
        else if (e.type === 'revert') add({ name: REVERT.name, points: REVERT.pts });
        else if (e.type === 'hill') add({ name: e.name, points: e.pts });
        else if (e.type === 'bail') { bails++; combo.hold = false; combo.bail(); plan = null; charge = 0; }
      }
      bank(combo.tick(DT, s.grounded && !s.grind && s.bail <= 0)); hit(null); t += DT;
    }
    bank(combo.bank()); hit(null);
  } finally { Math.random = keep; }
  return { score: combo.score, done, when, bails, names };
}
