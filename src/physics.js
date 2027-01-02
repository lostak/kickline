// Skater simulation: rolling on the terrain, airs, grinds and bails.
// Pure module: step() mutates the skater state and returns gameplay events.
import { CURB, findCurb } from './curb.js';
import { crests, hillStep, tucks, windOf } from './hill.js';
import { NATAS, POST_ID, postNear, postPull, startRate, startSide, natasName } from './natas.js';
import { BERT, COFFIN, bertDone, bertStep, coffinOff, coffinStep } from './lowdown.js';
import { FLAT, flatMove, poseNamed } from './flatland.js';
import { WALLRIDE, WALLPLANT, SLAPPY, NATAS_SPIN, flipFor, GRABS, GRAB_SPECIAL, GRINDS, SLIDES, FEEBLE, OVERCROOK, MANUALS, lipFor, TURNED, FOOTJUMPS, GRIND_SPECIALS, HIPPIE_OVER } from './tricks.js';

export const HEAD_ROOM = 1.8;       // m from your feet to the top of your head (what meets a deck overhead)
export const G = 12.5;            // arcade gravity (m/s²)
export const MOON = 0.38;         // moon gravity fun mode: a multiplier on G
const PUSH_ACCEL = 7, PUSH_MAX = 8.5;
const TURN_RATE = 2.4, SPIN_RATE = 6.6;
// Carving: wheels only hold so much sideways force, so the faster you go the wider you turn. Below
// ~5.6 km/h you can still pivot at full lock (kick turns); above that the turn rate is capped so the
// sideways acceleration v·ω stays under CARVE_GRIP, never below CARVE_MIN_RATE.
export const CARVE_GRIP = 13.5;     // m/s²
export const CARVE_MIN_RATE = 1.15; // rad/s, so a flat-out run can still make a park corner
export const CARVE_SCRUB = 0.05;    // fraction of speed lost per radian turned (wheel slip)
export function turnRate(speed, steerScale = 1) {
  const v = Math.abs(speed);
  const cap = v > 1e-6 ? Math.max(CARVE_MIN_RATE, CARVE_GRIP / v) : TURN_RATE;
  return Math.min(TURN_RATE * steerScale, cap);
}
const STEP_UP = 0.27;
// Grind drag (m/s²) by surface: metal rails are fastest, steel coping a little slower, a waxed
// concrete ledge slower again; slides (deck or wood on the edge) drag 1.6× a truck grind.
export const GRIND_DRAG = { rail: 0.5, coping: 0.7, ledge: 0.9 };
export const SLIDE_DRAG = 1.6;
export const grindDrag = (railKind, kind) => (GRIND_DRAG[railKind] || GRIND_DRAG.rail) * (kind === 'slide' ? SLIDE_DRAG : 1);
const LAND_TOLERANCE = 0.5;       // radians off the travel line for a clean landing
const SAVE_TOLERANCE = 1.3;       // up to here a crooked landing turns into a slide save instead of a bail
const CAUGHT = 0.6;               // how far round a flip has to be to be caught on landing
const HARD_IMPACT = 24;           // m/s into the surface = bail
const SLIDE_DECEL = 7.5;           // powerslide braking (m/s²)
export const SLIDE_MIN_SPEED = 3.5;  // m/s (~13 km/h) to kick the board out into a powerslide
export const MANUAL_CATCH = 0.2;    // s: a grab started this close to touchdown, still held, lands as a manual
export const SLIDE_COOLDOWN = 0.8;   // s after one ends before the next can start
const PUMP = 3.4;                 // m/s² gained pumping down a transition
export const COYOTE = 0.12;       // s after rolling off a lip that an ollie release still pops
export const FLIP_BUFFER = 0.15;  // s a flip key pressed on the ground (or on a rail) waits for the pop

const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const len = (a) => Math.hypot(a.x, a.y, a.z);
const scale = (a, k) => v3(a.x * k, a.y * k, a.z * k);
const add = (a, b) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
const sub = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
// (a rider left standing still coasts down to about 1e-308 m/s, where 1 / l is Infinity and the position
// turned into NaN after some 78 s: anything that small has no direction)
const norm = (a) => { const l = len(a); return l > 1e-12 ? scale(a, 1 / l) : v3(); };
const cross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const tangent = (v, n) => sub(v, scale(n, dot(v, n)));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export { v3, dot, len, norm };

export function createSkater(world, at) {
  const s = {
    pos: v3(at.x, 0, at.z), vel: v3(), yaw: at.yaw || 0,
    grounded: true, air: null, grind: null, bail: 0, charge: 0, lastRail: -1, railCooldown: 0,
    flip: null, flipQueue: null, grab: null, lastGrabEnd: -9, manual: null, lip: null, lastVertLand: -9, switchStance: false, time: 0, crouch: 0,
  };
  s.pos.y = world.height(at.x, at.z);
  const f = forward(s.yaw);
  s.vel = scale(f, at.speed || 0);
  return s;
}

export const forward = (yaw) => v3(Math.sin(yaw), 0, Math.cos(yaw));

export function emptyInput() {
  // dir: direction held ('n','u','d','l','r'); press: trick key pressed this step ('flip'|'shove'|'special'|'grab');
  // grab / special: K / I held.
  // diag: two directions held together ('ul','ur','dl','dr') for the big flips, else null
  return { steer: 0, push: false, brake: false, ollie: false, dir: 'n', diag: null, press: null, grab: false, special: false, slide: false };
}

// Advance by dt seconds. inp.ollie is "held"; release pops.
export function step(world, s, inp, dt) {
  const was = world.eye; world.eye = s.pos.y;           // (on the bridge, or under it: world.js height)
  try { return stepOn(world, s, inp, dt); } finally { world.eye = was; }
}
function stepOn(world, s, inp, dt) {
  const ev = [];
  s.time += dt; s.tow = null;       // (holding on to a car is drive.js towStep's, and never lasts past it)
  s.dir = inp.dir || 'n';
  if (s.railCooldown > 0) s.railCooldown -= dt;
  // one powerslide per press of its key: holding it (down a bowl wall, or pushing back up to speed)
  // never starts another, so a held key can't chain slides into an endless combo
  if (inp.slide && !s.prevSlide) s.slideArmed = true;
  if (!inp.slide) s.slideArmed = false;
  s.prevSlide = !!inp.slide;
  if (s.slideCool > 0) s.slideCool -= dt;

  if (s.bail > 0) {
    s.bail -= dt;
    s.vel = scale(s.vel, Math.exp(-3 * dt));
    if (!s.grounded) airMove(world, s, dt, ev, true);
    else { s.pos.x += s.vel.x * dt; s.pos.z += s.vel.z * dt; s.pos.y = world.height(s.pos.x, s.pos.z); }
    if (s.bail <= 0) recover(world, s, ev);
    return ev;
  }

  if (s.lip) lipStep(world, s, inp, dt, ev);
  else if (s.wallplant) plantStep(s, dt, ev);
  else if (s.wallride) wallStep(world, s, inp, dt, ev);
  else if (s.grind) grindStep(world, s, inp, dt, ev);
  else if (s.grounded) groundStep(world, s, inp, dt, ev);
  else airStep(world, s, inp, dt, ev);
  if (!s.grounded || s.bail > 0) { s.tuck = false; coffinOff(s, ev, !(s.bail > 0)); }
  if (hillStep(s, inp, dt, ev)) startBail(s, ev, 'Speed wobble', s.air, { kind: 'wobble', v: Math.hypot(s.vel.x, s.vel.z) });
  softEdge(world, s, dt, ev);
  if (inp.ollie && !s.prevOllie) s.ollieAt = s.time;
  s.prevOllie = inp.ollie;
  return ev;
}

// Real places are a circle. Near the rim a growing pull turns you back; you never hit a wall.
export const EDGE_ZONE = 25;
function softEdge(world, s, dt, ev) {
  // round worlds measure from the centre; the square city measures to its nearest side
  const sq = !world.round, ax = Math.abs(s.pos.x), az = Math.abs(s.pos.z);
  const r = sq ? Math.max(ax, az) : Math.hypot(s.pos.x, s.pos.z), r0 = world.size - EDGE_ZONE;
  if (r <= r0) { s.edgeWarned = false; return; }
  const ux = sq ? (ax >= az ? Math.sign(s.pos.x) : 0) : s.pos.x / r, uz = sq ? (ax >= az ? 0 : Math.sign(s.pos.z)) : s.pos.z / r;
  const k = Math.min(1, (r - r0) / EDGE_ZONE);
  const out = s.vel.x * ux + s.vel.z * uz;
  if (out > 0) {
    const cut = out * Math.min(1, k * k * 6 * dt + k * 0.02);
    s.vel.x -= ux * cut; s.vel.z -= uz * cut;
  }
  s.vel.x -= ux * k * 4 * dt; s.vel.z -= uz * k * 4 * dt;
  // and swing the board round toward the middle, like a gentle hand on the shoulder
  if (s.grounded && !s.grind && !s.manual) {
    const inward = Math.atan2(-ux, -uz), d = s.switchStance ? Math.PI : 0;
    const diff = wrapAngle(inward - (s.yaw + d));
    s.yaw = wrapAngle(s.yaw + Math.sign(diff) * Math.min(Math.abs(diff), k * 1.6 * dt));
  }
  if (r > world.size) {
    if (sq) { s.pos.x = Math.max(-world.size, Math.min(world.size, s.pos.x)); s.pos.z = Math.max(-world.size, Math.min(world.size, s.pos.z)); }
    else { s.pos.x = ux * world.size; s.pos.z = uz * world.size; }
    if (s.grounded && !s.grind) s.pos.y = world.height(s.pos.x, s.pos.z);
  }
  if (!s.edgeWarned) { s.edgeWarned = true; ev.push({ type: 'edge' }); }
}

// The surface you ride on, ignoring a wall or a ledge drop right beside you. The world's own normal
// takes the height a few cm either side; at the foot of a wall (or a ledge's edge) one of those
// lands on the wall top, and the "surface" comes out vertical: a rider skating along a building was
// drawn lying on its side and launched up the wall (Bradley's phone video, Dec 18 2026). A sample
// that jumps more than RIDE_DISC from the centre while its opposite doesn't is a wall or an edge,
// not the surface: the plane on the other side is carried across it instead.
export const RIDE_DISC = 0.15, RIDE_FLAT = 0.02, KERB_MIN = 0.06;   // m over the 3 cm sample step (RIDE_FLAT ≈ 34°)
export function rideNormal(world, x, z) {
  const e = 0.03, h0 = world.height(x, z);
  // only beside flat-ish ground (the other side within RIDE_FLAT): on a steep transition running
  // up into vert, the steep sample is the ramp itself and stays
  // (walls only, the sample jumping UP: a drop beside you, a ledge's edge or a quarter pipe's lip
  // seen from the ramp, is real: it's what launches you)
  let wall = false;
  // a kerb (a step of KERB_MIN up to RIDE_DISC with flat ground both before and beyond it) is a step, not a
  // steep bank: read as one it threw you half a metre up whenever you rolled over a sidewalk's edge
  const kerb = (d, o, far) => Math.abs(d) > KERB_MIN && Math.abs(d) <= RIDE_DISC && Math.abs(o) < RIDE_FLAT && Math.abs(far() - h0 - d) < RIDE_FLAT;
  const side = (a, b, dx, dz) => {
    if (kerb(a, b, () => world.height(x + dx * 3, z + dz * 3))) { a = -b; wall = true; }
    else if (kerb(b, a, () => world.height(x - dx * 3, z - dz * 3))) { b = -a; wall = true; }
    if (a > RIDE_DISC && Math.abs(b) < RIDE_FLAT) { a = -b; wall = true; }
    else if (b > RIDE_DISC && Math.abs(a) < RIDE_FLAT) { b = -a; wall = true; }
    return a - b;
  };
  const hx = side(world.height(x + e, z) - h0, world.height(x - e, z) - h0, e, 0);
  const hz = side(world.height(x, z + e) - h0, world.height(x, z - e) - h0, 0, e);
  if (!wall) return world.normal(x, z);           // no wall beside you: the world's own normal
  const l = Math.hypot(hx, 2 * e, hz);
  return { x: -hx / l, y: 2 * e / l, z: -hz / l };
}
// Room round the rider on the ground: a wall (anything over STEP_UP above you) closer than
// WALL_CLEAR pushes you out of it at up to WALL_PUSH_V, so you skate along a wall, never inside its foot.
export const WALL_CLEAR = 0.18, WALL_PUSH_V = 2.4, WALL_SLAM = 7;
function keepClear(world, s, dt, n) {
  if (n.y < 0.9) return;                         // riding a transition: the steep bit ahead is the ramp
  let px = 0, pz = 0, minGap = WALL_CLEAR;
  for (const [dx, dz] of CLEAR_DIRS) {
    if (world.height(s.pos.x + dx * WALL_CLEAR, s.pos.z + dz * WALL_CLEAR) - s.pos.y <= STEP_UP) continue;
    // how close: halve in to find the wall's face
    let lo = 0, hi = WALL_CLEAR;
    for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (world.height(s.pos.x + dx * m, s.pos.z + dz * m) - s.pos.y > STEP_UP) hi = m; else lo = m; }
    // a wall is a jump in height across its face, not a steep ramp rising out of the flat
    if (world.height(s.pos.x + dx * (hi + 0.02), s.pos.z + dz * (hi + 0.02)) - world.height(s.pos.x + dx * Math.max(0, hi - 0.03), s.pos.z + dz * Math.max(0, hi - 0.03)) < RIDE_DISC) continue;
    const need = WALL_CLEAR - hi;
    px -= dx * need; pz -= dz * need; minGap = Math.min(minGap, hi);
  }
  const d = Math.hypot(px, pz);
  if (d < 1e-4) return;
  const k = Math.min(1, WALL_PUSH_V * dt / d);
  const nx = s.pos.x + px * k, nz = s.pos.z + pz * k, h = world.height(nx, nz);
  if (Math.abs(h - s.pos.y) > STEP_UP) return;                     // nowhere better to go
  s.pos.x = nx; s.pos.z = nz; s.pos.y = h;
  // and stop rolling into it: keep only the part of your speed along the wall
  const ux = px / d, uz = pz / d, into = s.vel.x * ux + s.vel.z * uz;
  // right up against it (half the clearance), stop rolling into it; harder than WALL_SLAM, wallHit slams you
  if (into < 0 && -into <= WALL_SLAM && minGap < WALL_CLEAR / 2) { s.vel.x -= into * ux; s.vel.z -= into * uz; }
}
const CLEAR_DIRS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.sin(i * Math.PI / 4), Math.cos(i * Math.PI / 4)]);

// Which way a powerslide swings the board: the way you're turning (Bradley Dec 20: "slide always goes
// the same direction, it should go in the direction of the momentum"). The stick now, else the turn
// you were just carving (steerMem, ~0.6 s memory: on a phone the thumb often comes off the stick to
// hit SLIDE), else frontside (+1). The board is drawn at yaw + side * 1.2 (render.js) and steering
// turns the yaw at -steer * rate, so side = -sign(steer): the swing carries on the way you turn.
export const SLIDE_MEM_TAU = 0.6;
export function slideSide(s, inp) {
  if (Math.abs(inp.steer) > 0.15) return -Math.sign(inp.steer);
  if (Math.abs(s.steerMem || 0) > 0.06) return -Math.sign(s.steerMem);
  return 1;
}
function groundStep(world, s, inp, dt, ev) {
  s.steerMem = (s.steerMem || 0) + (inp.steer - (s.steerMem || 0)) * (1 - Math.exp(-dt / SLIDE_MEM_TAU));
  keepClear(world, s, dt, rideNormal(world, s.pos.x, s.pos.z));
  const n = rideNormal(world, s.pos.x, s.pos.z);
  const steerScale = Math.max(0.65, n.y);         // carve: you can still turn up on the wall
  const w = -inp.steer * (s.coffin ? COFFIN.steer : 1) * turnRate(Math.hypot(s.vel.x, s.vel.y, s.vel.z), steerScale);
  s.yaw = wrapAngle(s.yaw + w * dt);
  // the wheels roll where the board points: a carve turns the velocity with the board instead of
  // scrubbing it sideways (that bled ~25% of your speed per second of turning), minus a little slip
  if (w) {
    const c = Math.cos(w * dt), sn = Math.sin(w * dt), vx = s.vel.x, vz = s.vel.z;
    s.vel.x = vx * c + vz * sn; s.vel.z = -vx * sn + vz * c;
    const k = Math.max(0, 1 - CARVE_SCRUB * Math.abs(w) * dt);
    s.vel.x *= k; s.vel.y *= k; s.vel.z *= k;
  }
  let f = norm(tangent(forward(s.yaw), n)), side = norm(cross(n, f));
  let sp = dot(s.vel, f), sd = dot(s.vel, side);
  const g = v3(0, -G * (s.grav || 1), 0);
  sp += dot(g, f) * dt;
  sd += dot(g, side) * dt;
  sd *= Math.exp(-14 * dt);                       // wheels grip sideways
  manualStep(s, inp, dt, ev, sp, n);
  if (s.bail > 0) return;
  const flat = !!s.manual && !inp.ollie;          // (in a manual the trick buttons are flatland's, and manualStep has had them)
  if (flat) { /* flatland.js */ }
  else if (inp.press === 'shove' && s.time - s.lastVertLand < 0.4) {
    s.yaw = wrapAngle(s.yaw + Math.PI); s.lastVertLand = -9;
    ev.push({ type: 'revert' });
  } else if (inp.press === 'special' && s.tuck) { /* down on your back: coffinStep has it */ }
  else if (inp.press === 'special' && !inp.ollie && !s.manual && trySlappy(world, s, inp, ev)) return;
  else if (inp.press && inp.press !== 'grab') bufferFlip(s, inp);
  // pushing comes in strokes: the foot is on the ground for the first 45% of each 0.62 s cycle
  const canPush = !s.manual && Math.abs(sp) < PUSH_MAX * (s.pace || 1) && n.y > 0.9;
  if ((inp.push && canPush) || (s.pushPhase > 0 && s.pushPhase < 1)) {
    const was = s.pushPhase || 0;
    s.pushPhase = was + dt / 0.62;
    if (s.pushPhase >= 1) s.pushPhase = inp.push && canPush ? s.pushPhase - 1 : 0;
    // the foot hits the ground at the start of each stroke: a scuff for the sound
    if (canPush && s.pushPhase > 0 && (was === 0 || s.pushPhase < was)) ev.push({ type: 'push' });
    if (s.pushPhase > 0 && s.pushPhase < 0.45 && canPush) {
      const dir = Math.abs(sp) > 0.3 ? Math.sign(sp) : 1;
      sp += dir * PUSH_ACCEL * 2.2 * dt;
    }
  } else s.pushPhase = 0;
  // pumping: push (W) while dropping down a transition to gain speed, like unweighting in a pool
  if (inp.push && !s.manual && n.y < 0.985 && n.y > 0.3 && s.vel.y < -0.4 && Math.abs(sp) < 14) {
    sp += Math.sign(sp || 1) * PUMP * dt;
    if (!s.pumping) { s.pumping = true; ev.push({ type: 'pump' }); }
  } else if (n.y >= 0.985) s.pumping = false;
  if (inp.brake && !s.manual && !inp.ollie) sp *= Math.exp(-2.4 * dt);   // (S while loading an ollie sets up a nollie, no braking)
  // powerslide: board kicked sideways, wheels scrubbing. Brakes hard; also how slide saves play out.
  const ps = s.powerslide;
  if (ps || (inp.slide && s.slideArmed && !(s.slideCool > 0) && Math.abs(sp) > SLIDE_MIN_SPEED && !s.manual)) {
    if (!ps) { s.slideArmed = false; s.powerslide = { time: 0, side: slideSide(s, inp) }; ev.push({ type: 'slideStart', name: 'Powerslide' }); }
    const p = s.powerslide;
    p.time += dt;
    // (a hand down: the board swings round it, and keeps more of its speed)
    const was = p.bert, bert = bertStep(s, inp, Math.abs(sp), dt); if (bert) { if (!was) ev.push({ type: 'slideStart', name: BERT.name }); s.yaw = wrapAngle(s.yaw + bert.a); f = norm(tangent(forward(s.yaw), n)); side = norm(cross(n, f)); }
    sp -= Math.sign(sp) * Math.min(Math.abs(sp), (bert ? bert.decel : p.auto ? SLIDE_DECEL * 0.5 : SLIDE_DECEL) * dt);
    const over = p.auto ? p.time >= p.auto : !(inp.slide || p.hand) || Math.abs(sp) < 0.8;
    if (over) { s.powerslide = null; s.slideCool = SLIDE_COOLDOWN; const b = p.bert ? bertDone(p) : null; ev.push({ type: 'slideEnd', name: b ? b.name : p.save ? 'Slide Save' : 'Powerslide', time: p.time, clean: true, pts: b ? b.pts : p.save ? 100 : 150 }); }
  }
  s.tuck = coffinStep(s, inp, Math.abs(sp), n.y, dt, ev) || tucks(s, inp, Math.abs(sp), n.y);     // out of the wind (hill.js, lowdown.js)
  sp -= Math.sign(sp) * Math.min(Math.abs(sp), (0.22 + windOf(s.tuck) * (s.coffin ? COFFIN.air : 1) * sp * sp) * dt);
  const drag = s.manual && s.manual.drag; if (drag && Math.abs(sp) > FLAT.slow) sp -= Math.sign(sp) * Math.min(drag * dt, Math.abs(sp) - FLAT.slow);
  // stopped: pushing always goes the way the board points, so you're back to regular
  s.switchStance = sp < -0.2 ? true : sp > 0.2 ? false : Math.abs(sp) < 0.05 ? false : s.switchStance;
  s.vel = add(scale(f, sp), scale(side, sd));

  // ollie: hold to crouch/charge, release to pop
  // boneless: K pressed while loading the ollie plants your front foot on the ground; keep holding K
  // and the pop is a jump off that foot, BONELESS_POP higher than an ollie
  if (inp.ollie && inp.press === 'grab' && !s.manual) s.bone = FOOTJUMPS[inp.dir] ? inp.dir : 'n';
  if (s.bone && !inp.grab) s.bone = false;
  if (inp.ollie) { s.charge = Math.min(1, s.charge + dt / 0.45); s.crouch = s.charge; }
  else if (s.prevOllie && s.charge > 0) {
    const bone = !!s.bone, kind = bone && FOOTJUMPS[s.bone] ? s.bone : 'n'; s.bone = false;
    const pop = 4.4 + 1.9 * s.charge + (bone ? FOOTJUMPS[kind].pop : 0);
    const up = norm(add(n, v3(0, 1, 0)));
    s.vel = add(s.vel, scale(up, pop));
    s.charge = 0; s.crouch = 0;
    endManual(s, ev, true);
    takeoff(world, s, ev, true);
    s.air.nollie = !!inp.brake && !bone;   // S held as you pop: off the nose
    s.air.boneless = bone; s.air.plant = bone ? kind : null;
    if (kind === 'l' || kind === 'r') { s.air.hippie = true; s.air.nollie = false; s.air.board = { x: s.pos.x, y: s.pos.y, z: s.pos.z }; s.flipBuf = null; }
    fireBufferedFlip(s);
    s.pos.y += 0.02;
    return;
  } else { s.charge = 0; s.crouch = s.tuck ? s.crouch + (0.85 - s.crouch) * (1 - Math.exp(-5 * dt)) : s.crouch * Math.exp(-8 * dt); s.bone = false; }

  moveGrounded(world, s, n, dt, ev);
}

function moveGrounded(world, s, n, dt, ev) {
  const nx = s.pos.x + s.vel.x * dt, nz = s.pos.z + s.vel.z * dt;
  const predY = s.pos.y + s.vel.y * dt;
  const h = world.height(nx, nz);
  if (h - s.pos.y > STEP_UP) { wallHit(world, s, nx, nz, ev); return; }
  if (predY > h + 0.008) {
    // surface fell away: airborne. On near-vertical walls go straight up and come back.
    s.pos = v3(nx, predY, nz);
    const nh = Math.hypot(n.x, n.z);
    if (nh > 0.82 && s.vel.y > 0) {
      const d = v3(n.x / nh, 0, n.z / nh);
      const out = dot(s.vel, d);
      s.vel = add(s.vel, scale(d, -out + 0.45));
      s.vertAir = true;
    }
    takeoff(world, s, ev, false);
    return;
  }
  if (crests(world, s, G * (s.grav || 1))) { s.pos = v3(nx, Math.max(h, predY), nz); takeoff(world, s, ev, false); s.pos.y += 0.01; return; }     // over the brow of a hill (hill.js)
  const bump = h - s.pos.y > 0.08 && h - predY > 0.1;
  s.pos = v3(nx, h, nz);
  const n2 = rideNormal(world, nx, nz);
  const speed = len(s.vel) * (bump ? 0.88 : 1);
  s.vel = scale(norm(tangent(s.vel, n2)), speed);
}

function wallHit(world, s, nx, nz, ev) {
  const e = 0.2;
  const gx = world.height(nx + e, nz) - world.height(nx - e, nz);
  const gz = world.height(nx, nz + e) - world.height(nx, nz - e);
  const gl = Math.hypot(gx, gz) || 1;
  const w = v3(-gx / gl, 0, -gz / gl);            // points away from the wall
  const into = dot(s.vel, w);
  if (into < 0) {
    if (-into > WALL_SLAM) { startBail(s, ev, 'Slammed into a wall', s.air, { kind: 'wall', v: -into }); s.vel = scale(w, 1.5); return; }
    s.vel = scale(add(s.vel, scale(w, -1.3 * into)), 0.7);
  }
  ev.push({ type: 'bump' });
}

function takeoff(world, s, ev, popped) {
  s.grounded = false;
  s.pushPhase = 0;
  endManual(s, ev, true);
  s.air = newAir(s, popped, !!s.vertAir);
  s.vertAir = false;
  s.flip = null; s.flipQueue = null;
  ev.push({ type: popped ? 'pop' : 'launch' });
}

function airStep(world, s, inp, dt, ev) {
  const a = s.air;
  a.t += dt;
  // coyote pop: let go of the ollie a beat after rolling off a ledge or a kicker's lip and it still
  // pops, off the lip, the way your feet would. Late pops cost what gravity already took.
  if (!a.popped && !a.vert && a.t <= COYOTE && s.prevOllie && !inp.ollie && s.charge > 0) {
    s.vel.y += 4.4 + 1.9 * s.charge;
    s.charge = 0; s.crouch = 0;
    a.popped = true; a.late = a.t; a.nollie = !!inp.brake;
    ev.push({ type: 'pop', late: a.t });
    fireBufferedFlip(s);
  }
  if (a.hippie) { hippieStep(world, s, dt, ev); return; }
  const dy = inp.steer * SPIN_RATE * dt;
  s.yaw = wrapAngle(s.yaw - dy);
  a.spin += dy; if (Math.abs(inp.steer) > 0.1) { a.turn0 ??= a.t - dt; a.turnT = a.t; }      // (when the turn began, and when it was last held: why a landing went wrong)
  airTricks(world, s, inp, dt, ev);
  if (s.lip) return;
  airMove(world, s, dt, ev, false);
  if (!s.grounded || s.grind) return;
}

// ---------- hippie jumps ----------
// You jump straight up off the board and it rolls on along the ground below at your speed, under a bar that you go
// over. Nothing to spin or flip up there: the board has to be under you when you come down. It stops at anything it
// can't roll over, and a bar higher than your feet trips you.
//   step, drop: m of ground up or down at once the board can't take; bar: m a bar must be off the ground to roll under
export const HIPPIE_JUMP = { step: 0.1, drop: 0.5, bar: 0.24 };
function hippieStep(world, s, dt, ev) {
  const a = s.air, from = { ...s.pos }, b = a.board;
  s.vel.y -= G * (s.grav || 1) * dt; s.pos = add(s.pos, scale(s.vel, dt));
  if (world.ceiling && s.vel.y > 0) { const c = world.ceiling(s.pos.x, s.pos.z, world.eye); if (s.pos.y + HEAD_ROOM > c) { s.pos.y = Math.min(s.pos.y, Math.max(from.y, c - HEAD_ROOM)); s.vel.y = -s.vel.y * 0.2; } }
  a.maxY = Math.max(a.maxY, s.pos.y);
  const h = world.height(s.pos.x, s.pos.z), run = Math.hypot(s.pos.x - from.x, s.pos.z - from.z);
  if (!a.lost) { if (h - b.y > Math.max(HIPPIE_JUMP.step, run * 0.9) || b.y - h > Math.max(HIPPIE_JUMP.drop, run * 1.5)) a.lost = true; else { b.x = s.pos.x; b.y = h; b.z = s.pos.z; } }
  // bars on the way
  for (const rail of (world.railsNear ? world.railsNear(s.pos.x, s.pos.z) : world.rails)) {
    if (rail.kind !== 'rail') continue;
    for (let i = 0; i < segCount(rail); i++) {
      const { a: p, b: q } = segOf(rail, i), ex = q.x - p.x, ez = q.z - p.z, k0 = (from.x - p.x) * ez - (from.z - p.z) * ex, k1 = (s.pos.x - p.x) * ez - (s.pos.z - p.z) * ex; if (k0 * k1 > 0 || k0 === k1) continue;
      const f = k0 / (k0 - k1), x = from.x + (s.pos.x - from.x) * f, z = from.z + (s.pos.z - from.z) * f, t = ((x - p.x) * ex + (z - p.z) * ez) / (ex * ex + ez * ez || 1); if (t < 0 || t > 1) continue;
      const y = p.y + (q.y - p.y) * t, feet = from.y + (s.pos.y - from.y) * f; if (y - h < HIPPIE_JUMP.bar || y - h > 1.6) continue;
      if (feet < y - 0.02) { startBail(s, ev, 'Caught your feet on the bar'); return; }
      a.bars = (a.bars || 0) + 1;
    }
  }
  if (s.pos.y > h) return;
  if (h - from.y > 0.45) { s.pos.x = from.x; s.pos.z = from.z; startBail(s, ev, 'Slammed into a wall'); s.vel = v3(-s.vel.x * 0.2, 0, -s.vel.z * 0.2); return; }
  if (a.lost) { s.pos.y = h; s.grounded = true; startBail(s, ev, 'The board stayed behind'); return; }
  const bars = a.bars || 0; land(world, s, h, ev, false);
  if (bars && s.grounded && !(s.bail > 0)) ev.push({ type: 'over', name: HIPPIE_OVER.name, pts: HIPPIE_OVER.pts * bars });
}

function airMove(world, s, dt, ev, bailing) {
  const prev = { ...s.pos };
  s.vel.y -= G * (s.grav || 1) * dt;            // s.grav: 1 on Earth, MOON on the moon (fun mode)
  s.pos = add(s.pos, scale(s.vel, dt));
  // a bridge deck overhead (world.ceiling, bridges.js): your head meets it and you drop back down
  if (world.ceiling && s.vel.y > 0) {
    const c = world.ceiling(s.pos.x, s.pos.z, world.eye);
    if (s.pos.y + HEAD_ROOM > c && prev.y + HEAD_ROOM <= c + 0.05) { s.pos.y = c - HEAD_ROOM; s.vel.y = -s.vel.y * 0.2; }
  }
  if (s.air) s.air.maxY = Math.max(s.air.maxY, s.pos.y);
  // rolling off a lip (no ollie) drops in; it doesn't lock onto the coping you just rolled over
  const meant = s.air && (s.air.popped || s.air.vert || s.air.t > 0.25);
  if (!bailing && meant && s.railCooldown <= 0 && !s.air.vert && !s.lastPost) { const m = s.air.popped && postPull(world, s.pos, s.vel, G * (s.grav || 1), dt); if (m) { s.pos.x += m.x; s.pos.z += m.z; } if (tryNatas(world, s, prev, ev)) return; }
  if (!bailing && meant && s.railCooldown <= 0) railPull(world, s, dt);
  if (!bailing && meant && s.railCooldown <= 0 && s.vel.y < 2.5 && tryGrind(world, s, prev, ev)) return;
  const h = world.height(s.pos.x, s.pos.z);
  if (s.pos.y > h) return;
  if (h - prev.y > 0.45) {                         // flew into the side of something
    s.pos.x = prev.x; s.pos.z = prev.z;
    if (!bailing && (tryWallride(world, s, prev, ev) || tryWallplant(world, s, ev))) return;
    const e = 0.2, x = s.pos.x + s.vel.x * dt * 2, z = s.pos.z + s.vel.z * dt * 2;
    const gx = world.height(x + e, z) - world.height(x - e, z);
    const gz = world.height(x, z + e) - world.height(x, z - e);
    // the wall's normal from the height gradient; a sheer face can read flat right at the probe, so
    // then push straight back against the way you were flying
    const gl = Math.hypot(gx, gz), hv = Math.hypot(s.vel.x, s.vel.z);
    const w = gl > 1e-6 ? v3(-gx / gl, 0, -gz / gl) : hv > 1e-6 ? v3(-s.vel.x / hv, 0, -s.vel.z / hv) : v3();
    const into = dot(s.vel, w);
    if (into < 0) s.vel = add(s.vel, scale(w, -1.2 * into));
    // slid down the face to the ground in front of it: land there (it used to hang in the gap forever,
    // gravity adding up with nothing to land on)
    const g0 = world.height(s.pos.x, s.pos.z);
    if (s.pos.y <= g0 + 1e-3) { s.pos.y = g0; land(world, s, g0, ev, bailing); return; }
    return;
  }
  land(world, s, h, ev, bailing);
}

// ---------- wallplants ----------
// Fly at a wall head on and press OLLIE as you reach it: a foot goes on the wall, you turn round on it and push off,
// up and away. Any building will do. Another wall in the same air is fine, the same one again isn't.
//   early: s before the wall the press still counts; up, out: m/s you leave with (out: or `keep` of what you came with)
export const PLANT = { time: 0.2, early: 0.3, up: 3.7, out: 3.1, keep: 0.62, minInto: 2, most: 4 };
function tryWallplant(world, s, ev) {
  const a = s.air, ago = s.time - (s.ollieAt ?? -9);
  if (!a || a.vert || s.flip || (a.plants || 0) >= PLANT.most || ago > PLANT.early || ago >= a.t) return false;    // (a press of its own, not the ollie's)
  const w = wallNormalAt(world, s.pos.x + s.vel.x / 60, s.pos.z + s.vel.z / 60, s.vel.x, s.vel.z);
  if (!w) return false;
  const into = -dot(v3(s.vel.x, 0, s.vel.z), w);
  if (into < PLANT.minInto || (a.plantW && dot(a.plantW, w) > 0.7)) return false;
  if (world.height(s.pos.x - w.x * 0.45, s.pos.z - w.z * 0.45) < s.pos.y + 0.7) return false;      // (a wall, not a ledge)
  endGrab(s); s.lastRail = -1; s.flipQueue = null; s.ollieAt = -9;
  const push = Math.max(PLANT.out, into * PLANT.keep), off = v3((s.vel.x + w.x * into) * 0.8 + w.x * push, 0, (s.vel.z + w.z * into) * 0.8 + w.z * push);
  // you leave rolling the way the board points: nose first if you came in nose first
  const back = Math.sin(s.yaw) * s.vel.x + Math.cos(s.yaw) * s.vel.z >= 0 ? 0 : Math.PI;
  s.wallplant = { w, t: 0, off, yaw: s.yaw, turn: wrapAngle(Math.atan2(off.x, off.z) + back - s.yaw), x: s.pos.x, z: s.pos.z };
  a.plants = (a.plants || 0) + 1; a.plantW = w;
  ev.push({ type: 'wallPlant', name: WALLPLANT.name, pts: WALLPLANT.pts, nth: a.plants });
  return true;
}
function plantStep(s, dt, ev) {
  const P = s.wallplant, w = P.w; P.t = Math.min(PLANT.time, P.t + dt);
  const k = P.t / PLANT.time, e = k * k * (3 - 2 * k);
  // the board comes round on the foot, a little off the face
  s.pos.x = P.x + w.x * WALL_GAP * e; s.pos.z = P.z + w.z * WALL_GAP * e; s.pos.y += 0.35 * dt;
  s.yaw = wrapAngle(P.yaw + P.turn * e); s.vel = v3(P.off.x * 0.2, 0.35, P.off.z * 0.2);
  s.air.t += dt; s.air.maxY = Math.max(s.air.maxY, s.pos.y);
  if (k < 1) return;
  s.vel = v3(P.off.x, PLANT.up, P.off.z); s.wallplant = null; s.air.popped = true;
  ev.push({ type: 'plantOff' });
}

// ---------- slappies ----------
// SPECIAL as you roll along a curb: the trucks climb onto its edge without an ollie (curb.js finds it).
function trySlappy(world, s, inp, ev) {
  if (Math.hypot(s.vel.x, s.vel.z) < 2 || s.powerslide) return false;
  const rail = findCurb((x, z) => world.height(x, z), s.pos, s.vel); if (!rail) return false;
  let best = null;
  for (let i = 0; i < segCount(rail); i++) { const { a, b } = segOf(rail, i), { t, q } = closestOnSeg(s.pos, a, b), d = Math.hypot(s.pos.x - q.x, s.pos.z - q.z); if (!best || d < best.d) best = { i, t, q, d, a, b }; }
  const dir = norm(sub(best.b, best.a)), dirH = norm(v3(dir.x, 0, dir.z)), gt = GRINDS[inp.dir] || GRINDS.n, along = s.vel.x * dirH.x + s.vel.z * dirH.z, sgn = along >= 0 ? 1 : -1;
  if (railAhead(rail, best.i, best.t, sgn) < CURB.shortest * 0.6) return false;
  s.grind = { rail, seg: best.i, t: best.t, sgn, speed: Math.max(2.5, Math.abs(along)), bal: grindEntryBal(s.vel, s.yaw, dirH, sgn, 'straight') * 0.6, time: 0, kind: 'straight', name: `${SLAPPY.name} ${gt.name}`, pts: gt.pts + SLAPPY.pts, side: '' };
  const ry = Math.atan2(dirH.x * sgn, dirH.z * sgn); s.yaw = Math.abs(wrapAngle(s.yaw - ry)) < Math.PI / 2 ? ry : wrapAngle(ry + Math.PI);
  s.curb = rail; s.pos = v3(best.q.x, best.q.y, best.q.z); s.grounded = false; s.pushPhase = 0; s.flipBuf = null; s.charge = 0; s.crouch = 0;
  ev.push({ type: 'grindStart', name: s.grind.name, side: '', rail: 'ledge', air: null, height: 0 });
  return true;
}
// ---------- natas spins ----------
// Come down on a hydrant or a trash can and you spin on top of it (natas.js says what there is and how fast). It is
// a grind that goes nowhere: the same balance, the same points for staying on, the same pop to get off, but you leave
// the way you are facing at that moment. One go on each before you touch the ground.
function tryNatas(world, s, prev, ev) {
  if (s.vel.y > 1.5 || !s.air || s.air.vert) return false;
  const p = postNear(world, s.pos.x, s.pos.z); if (!p || p === s.lastPost) return false;
  const top = world.height(p.x, p.z), now = s.pos.y - top, was = prev.y - top; if (now > 0.25 || was < -GRIND.under) return false;
  const speed = Math.hypot(s.vel.x, s.vel.z), a = s.air, side = startSide(a.spin, s.pos, s.vel, p);
  endGrab(s); if (s.flip) { if (s.flip.t / s.flip.dur > 0.7) a.flips.push(s.flip.spec.name); s.flip = null; } s.flipQueue = null;
  s.grind = { post: p, rail: { id: POST_ID, kind: 'post' }, seg: 0, t: 0, sgn: 1, speed, rate: startRate(speed) * side, turn: 0, bal: -side * Math.min(0.3, Math.hypot(p.x - s.pos.x, p.z - s.pos.z) * 0.5), time: 0, kind: 'straight', name: NATAS_SPIN.name, pts: NATAS_SPIN.pts, side: '' };
  s.lastPost = p; s.pos = v3(p.x, top, p.z); s.vel = v3(); s.air = null;
  ev.push({ type: 'grindStart', name: s.grind.name, side: '', rail: 'post', air: a, height: a.maxY - a.startY });
  return true;
}
function natasStep(world, s, inp, dt, ev) {
  const g = s.grind, f = forward(s.yaw), off = (least, up, popped) => { const d = s.switchStance ? -1 : 1, v = Math.max(least, g.speed * NATAS.keep) * d; g.name = natasName(g.turn); s.vel = v3(f.x * v, up, f.z * v); leaveGrind(world, s, ev, popped); };
  g.bal += (g.bal * Math.min(GRIND.tipMax, GRIND.tip * (1 + g.time * GRIND.tipGrow)) + Math.sin(s.time * 3.1) * GRIND.sway) * dt - inp.steer * GRIND.steer * dt;
  if (Math.abs(g.bal) > 1) { endGrind(s, ev, false); s.vel = v3(f.x * 2.4, 0.8, f.z * 2.4); s.pos.y += 0.05; s.grounded = false; s.air = newAir(s, false, false); startBail(s, ev, 'Lost balance', s.air, { kind: 'grind', t: g.time, side: -Math.sign(g.bal) }); return; }
  if (inp.press === 'flip' || inp.press === 'shove') bufferFlip(s, inp, true);
  g.rate *= Math.exp(-NATAS.fade * dt); g.turn += Math.abs(g.rate) * dt; s.yaw = wrapAngle(s.yaw + g.rate * dt);
  if (!inp.ollie && s.prevOllie) { off(NATAS.least, NATAS.up, true); fireBufferedFlip(s); return; }
  if (Math.abs(g.rate) < NATAS.over) off(2.2, 2, false);                         // (spun out: you step off it rolling)
}

// what there is to lock on to near you: the place's rails, and the curb you just popped off
const railsBy = (world, s) => { const r = world.railsNear ? world.railsNear(s.pos.x, s.pos.z) : world.rails; return s.curb && !s.grounded ? [...r, s.curb] : r; };

// ---------- wallrides ----------
// Ollie into a wall at a shallow angle with some speed and the wheels catch it: you roll along the
// face, the wheels' grip holding you up against part of gravity, until you wallie off (Space again),
// run out of speed or wall, or slide down to the ground.
export const WALL_MIN_SPEED = 3;      // m/s along the ground to stick
export const WALL_MAX_INTO = 0.75;    // fraction of your speed heading into the wall (steeper bounces off)
export const WALL_GRAV = 0.45;        // share of gravity you feel on the wall
export const WALL_MAX_T = 1.4;        // s at most on one wall
export const WALL_MIN_RUN = 0.9;      // m of wall ahead of you needed to stick
export const BONELESS_POP = FOOTJUMPS.n.pop;    // m/s more pop than an ollie: you jump off your planted front foot
export const WALL_EASE_V = 2.5;       // m/s the rider eases out to WALL_GAP from the face
export const WALL_GAP = 0.25;         // m from the face to the rider's centre
function wallNormalAt(world, x, z, vx, vz) {
  const e = 0.2;
  const gx = world.height(x + e, z) - world.height(x - e, z), gz = world.height(x, z + e) - world.height(x, z - e);
  const gl = Math.hypot(gx, gz);
  if (gl > 1e-6) return v3(-gx / gl, 0, -gz / gl);
  const hv = Math.hypot(vx, vz);
  return hv > 1e-6 ? v3(-vx / hv, 0, -vz / hv) : null;
}
// Is there WALL_MIN_RUN of face (rising 0.7 m above p) ahead along the ride direction?
export function wallRunsAhead(world, p, w, along) {
  const al = Math.hypot(along.x, along.z) || 1, ax = along.x / al, az = along.z / al;
  for (const d of [0, WALL_MIN_RUN * 0.5, WALL_MIN_RUN]) {
    if (world.height(p.x - w.x * 0.45 + ax * d, p.z - w.z * 0.45 + az * d) < p.y + 0.7) return false;
  }
  return true;
}
function tryWallride(world, s, prev, ev) {
  const a = s.air;
  if (!a || !(a.popped || a.t > 0.25) || a.vert || s.flip) return false;
  const hv = Math.hypot(s.vel.x, s.vel.z);
  if (hv < WALL_MIN_SPEED) return false;
  const w = wallNormalAt(world, s.pos.x + s.vel.x / 120 * 2, s.pos.z + s.vel.z / 120 * 2, s.vel.x, s.vel.z);
  if (!w) return false;
  const into = -dot(v3(s.vel.x, 0, s.vel.z), w);
  if (into <= 0 || into / hv > WALL_MAX_INTO) return false;
  // a real wall: it has to rise well above you (not a ledge you're about to land on)
  const top = world.height(s.pos.x - w.x * 0.45, s.pos.z - w.z * 0.45);
  if (top < s.pos.y + 0.7) return false;
  const along = v3(s.vel.x + w.x * into, 0, s.vel.z + w.z * into);
  // and long enough to ride: the face carries on WALL_MIN_RUN ahead of you (a lamp post or sign pole
  // is a bounce, not a wallride)
  if (!wallRunsAhead(world, s.pos, w, along)) return false;
  endGrab(s); s.lastRail = -1;
  // the wheels are on the face, so your centre rides WALL_GAP out from it (and you leave the wall
  // standing on clear ground, not wedged into its foot). Eased out over the first moments of the
  // ride (WALL_EASE_V), never jumped: a jump is a sideways snap on screen.
  s.wallride = { w, t: 0, name: WALLRIDE.name, pts: WALLRIDE.pts, ease: WALL_GAP };
  s.vel = v3(along.x, Math.max(s.vel.y, -1) + 0.6, along.z);
  alignYaw(s, along);
  ev.push({ type: 'wallStart', name: WALLRIDE.name, air: a, height: a.maxY - a.startY });
  s.air = null; s.flipQueue = null;
  return true;
}
function alignYaw(s, dir) {
  const l = Math.hypot(dir.x, dir.z); if (l < 1e-6) return;
  const fwd = Math.atan2(dir.x / l, dir.z / l), back = wrapAngle(fwd + Math.PI);
  s.yaw = Math.abs(wrapAngle(s.yaw - fwd)) <= Math.abs(wrapAngle(s.yaw - back)) ? fwd : back;
}
function wallStep(world, s, inp, dt, ev) {
  const W = s.wallride, w = W.w;
  W.t += dt;
  s.vel.y -= G * (s.grav || 1) * WALL_GRAV * dt;
  const k = Math.exp(-0.45 * dt); s.vel.x *= k; s.vel.z *= k;
  s.pos = add(s.pos, scale(s.vel, dt));
  if (W.ease > 0) { const m = Math.min(W.ease, WALL_EASE_V * dt); s.pos.x += w.x * m; s.pos.z += w.z * m; W.ease -= m; }
  alignYaw(s, s.vel);
  const hv = Math.hypot(s.vel.x, s.vel.z);
  // wallie: pop off the wall, away from it and up, board turned to the new line
  if (s.prevOllie && !inp.ollie && s.charge > 0) {
    const pop = 3.2 + 1.2 * s.charge;
    s.vel = v3(s.vel.x + w.x * 3, Math.max(s.vel.y, 0) + pop, s.vel.z + w.z * 3);
    s.charge = 0; s.crouch = 0;
    alignYaw(s, s.vel);
    leaveWall(s, ev, true); ev.push({ type: 'pop' });
    return;
  }
  if (inp.ollie) s.charge = Math.min(1, s.charge + dt / 0.45);
  const wallTop = world.height(s.pos.x - w.x * (WALL_GAP + 0.3), s.pos.z - w.z * (WALL_GAP + 0.3));
  const ground = world.height(s.pos.x, s.pos.z);
  if (wallTop < s.pos.y + 0.3 || W.t > WALL_MAX_T || hv < 1.5 || s.pos.y <= ground + 0.05) {
    // out of wall, time or speed: ease off it (a little push away so you don't stick again)
    s.vel = v3(s.vel.x + w.x * 0.9, s.vel.y, s.vel.z + w.z * 0.9);
    s.pos.y = Math.max(s.pos.y, ground + 0.02);
    leaveWall(s, ev, false);
  }
}
function leaveWall(s, ev, popped) {
  const W = s.wallride;
  if (W.ease > 0) { s.pos.x += W.w.x * W.ease; s.pos.z += W.w.z * W.ease; W.ease = 0; }   // off within 0.1 s: clear of the foot
  ev.push({ type: 'wallEnd', name: W.name, time: W.t, pts: W.pts });
  s.wallride = null;
  s.grounded = false;
  s.air = newAir(s, popped, false);
  s.railCooldown = 0.2;
}

function land(world, s, h, ev, bailing) {
  const n = rideNormal(world, s.pos.x, s.pos.z);
  s.pos.y = h;
  const impact = -dot(s.vel, n);
  s.vel = tangent(s.vel, n);
  s.grounded = true;
  s.flipBuf = null; s.lastRail = -1; s.curb = null; s.lastPost = null;
  const a = s.air; s.air = null; if (a) a.endY = h;
  if (bailing) return;
  const f = norm(tangent(forward(s.yaw), n));
  let travel = v3(s.vel.x, 0, s.vel.z);
  if (len(travel) < 1) {
    // slow or vertical landing: judge against the fall line instead
    travel = v3(-n.x, 0, -n.z);
  }
  let reason = null;
  // land into a manual: K pressed in the last moments before touchdown and still held turns into a
  // manual on landing instead of a scrap of a grab (how manuals link lines together)
  const catchManual = !!(s.grab && s.grab.t < MANUAL_CATCH && s.grabHeld && n.y > 0.9);
  // a real grab still held at touchdown counts (you did grab it) but you let go late: sloppy landing
  const lateGrab = !!(s.grab && !catchManual && a);
  if (lateGrab) {
    const last = a.grabs[a.grabs.length - 1];
    if (last && last.name === s.grab.name) last.t += s.grab.t; else a.grabs.push({ ...s.grab });
  }
  endGrab(s);                       // (s.air is already cleared, so endGrab itself scores nothing here)
  let why = null;
  if (s.flip && s.flip.t / s.flip.dur < CAUGHT) { reason = 'Landed mid-flip'; why = { kind: 'flip', name: s.flip.spec.name, left: CAUGHT * s.flip.dur - s.flip.t, began: a ? a.t - s.flip.t : 0 }; }
  if (!reason && impact > HARD_IMPACT) { reason = 'Too much impact'; why = { kind: 'drop', fell: a ? a.maxY - h : 0, v: impact }; }
  let off = 0, save = false, kerb = false;
  if (!reason && len(travel) > 0.2) {
    const fh = norm(v3(f.x, 0, f.z)), th = norm(travel);
    off = Math.acos(Math.min(1, Math.abs(dot(fh, th))));
    // rolling slowly off a kerb while you turn is not a slam: the board stays as it points and scrubs
    // (story mode, Dec 23 2026: crossing the city's streets threw you off at walking pace)
    kerb = off > SAVE_TOLERANCE && !!a && !a.popped && a.t < 0.25 && !s.flip && !s.grab && !a.flips.length && Math.abs(a.spin || 0) < 1.2;
    if (kerb) s.vel = scale(s.vel, 0.4);
    else if (off > SAVE_TOLERANCE) { const d = wrapAngle(s.yaw - Math.atan2(th.x, th.z)); reason = 'Landed sideways'; why = { kind: 'sideways', spin: (a && a.spin) || 0, err: d - Math.PI * Math.round(d / Math.PI), on: !!a && a.turnT !== undefined && a.t - a.turnT < 0.03, began: (a && a.turn0) || 0, rate: SPIN_RATE }; }
    else if (off > LAND_TOLERANCE) save = true;
  }
  if (s.flip && !reason) { a.flips.push(s.flip.spec.name); s.flip = null; }
  s.flipQueue = null;
  if (reason) { startBail(s, ev, reason, a, why); s.flip = null; return; }
  // clean: snap the board to the travel line (forward or fakie)
  const yawLanded = s.yaw;
  if (len(travel) > 0.2 && !kerb) {
    const th = norm(travel);
    const fwd = Math.atan2(th.x, th.z);
    const back = wrapAngle(fwd + Math.PI);
    s.yaw = Math.abs(wrapAngle(s.yaw - fwd)) < Math.abs(wrapAngle(s.yaw - back)) ? fwd : back;
  }
  if (a.vert) s.lastVertLand = s.time;
  // soak up the landing: deeper crouch for bigger drops, a little speed scrubbed off hard ones
  s.crouch = Math.min(1, 0.45 + impact / 14);
  if (impact > 9) s.vel = scale(s.vel, 1 - Math.min(0.25, (impact - 9) * 0.02));
  ev.push({ type: 'land', air: a, height: a.maxY - a.startY, sloppy: save || lateGrab || off > LAND_TOLERANCE * 0.6, perfect: !save && !lateGrab && off < LAND_TOLERANCE * 0.2 && impact < HARD_IMPACT * 0.6, impact });
  if (catchManual && !save && Math.hypot(s.vel.x, s.vel.z) > 1.5) {
    const m = MANUALS[s.grabDir === 'u' ? 'u' : 'n'];
    s.manual = { name: m.name, pts: m.pts, t: 0, bal: 0, caught: true };
    ev.push({ type: 'manualStart', name: m.name, caught: true });
  }
  if (save) {
    // crooked landing: skid it straight instead of slamming
    s.vel = scale(s.vel, 0.82);
    // the board skids straight from the angle it actually landed at, on the side it landed crooked
    // (never whipping across to the other side first)
    const crook = wrapAngle(yawLanded - s.yaw);
    s.powerslide = { time: 0, side: crook < 0 ? -1 : 1, off: Math.abs(crook), auto: 0.45, save: true };
    ev.push({ type: 'slideStart', name: 'Slide Save' });
  }
}

// why: the numbers of it, for fall.js to put into words
function startBail(s, ev, reason, air = s.air, why = null) {
  const speedAt = Math.hypot(s.vel.x, s.vel.y, s.vel.z);
  // going for something (a flip, grab, spin, grind), or just a trip over a kerb?
  const a = air, tried = !!(s.grind || s.flip || s.grab || s.lip || s.wallride || (a && ((a.flips || []).length || (a.grabs || []).length || Math.abs(a.spin || 0) > 1.2)));
  if (s.powerslide) { s.powerslide = null; ev.push({ type: 'slideEnd', clean: false }); } coffinOff(s, ev, false);
  s.bail = 1.5; s.grind = null; s.wallride = null; s.wallplant = null; s.curb = null; s.lastPost = null; s.flip = null; s.flipQueue = null; s.flipBuf = null; s.grab = null; s.manual = null; s.lip = null;
  if (s.air) s.air = null;
  s.grounded = s.grounded && true;
  // how fast you were going when it went wrong (the slam contest scores this)
  ev.push({ type: 'bail', reason, speed: speedAt, tried, ...(why && { why }) });
}

// Run into by something that moves (a car): down you go, thrown the way it pushed. Returns the events.
export function knock(s, reason, push) {
  const ev = []; if (s.bail > 0) return ev;
  startBail(s, ev, reason); s.vel = v3(push.x, 0, push.z);
  return ev;
}

function recover(world, s, ev) {
  s.bail = 0;
  s.vel = v3();
  s.pos.y = world.height(s.pos.x, s.pos.z);
  s.grounded = true;
  s.air = null;
  const n = rideNormal(world, s.pos.x, s.pos.z);
  if (n.y < 0.7) { // don't respawn on a wall: slide to the fall line's bottom direction
    s.yaw = Math.atan2(-n.x, -n.z);
  }
  ev.push({ type: 'recover' });
}

// ---------- grinding ----------
function closestOnSeg(p, a, b) {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1)));
  return { t, q: add(a, scale(ab, t)) };
}

function segOf(rail, i) {
  const pts = rail.pts;
  const a = pts[i], b = pts[(i + 1) % pts.length];
  return { a: v3(a[0], a[1], a[2]), b: v3(b[0], b[1], b[2]) };
}
const segCount = (rail) => (rail.loop ? rail.pts.length : rail.pts.length - 1);

// How forgiving grinds are (Bradley, Dec 23 2026: "grinding ... is just a bit too hard"), all in one place.
//   reach: m to the side of a rail your board still finds it (coping keeps its old reach: airs come down there)
//   under: m below its top on the way in that still counts
//   pull: coming down along a rail (within `pullAt` m of it, and `pullLine` = cos of the angle to it), you
//     drift onto its line at up to this many m/s: aiming roughly right is enough
//   tip, tipGrow, tipMax: how fast you fall off balance, and how that grows with the time on the rail
//   sway: the wobble that starts it; steer: how hard steering brings you back
export const GRIND = { reach: { rail: 0.65, ledge: 0.6, coping: 0.5 }, under: 0.25, pull: 1.3, pullAt: 0.9, pullLine: 0.88, tip: 1.05, tipGrow: 0.1, tipMax: 1.5, sway: 0.2, steer: 2.7 };
// Hop off a rail and you come down back on it (Bradley, Dec 24 2026). It used to stay shut until you had ground
// some other rail. `ahead`: m of rail that must be left in front of you, so a hop near the end clears it.
// To get off instead, lean out as you pop: steer one way until the needle is past `lean` the other way, and the
// hop carries you `side` m/s to that side (never more than `sideOf` of your speed, so you still land straight).
// Steering to catch your balance never does that: it brings the needle back to the middle.
export const REGRIND = { ahead: 0.4, lean: 0.35, side: 1.8, sideOf: 0.28 };
// The rail you just left: open again after a real pop off it, shut for the rest of that air when you ran off
// its end, stalled on it or leaned out. Touching the ground opens it either way.
const sameRail = (s, rail) => rail.id === s.lastRail;
const railShut = (s, rail) => sameRail(s, rail) && !!s.air && (!s.air.popped || !!s.air.leanOut);
// metres of rail left from point t of piece i, going the way sgn says (a loop never ends)
function railAhead(rail, i, t, sgn) {
  if (rail.loop) return Infinity;
  let m = 0;
  for (let k = i; k >= 0 && k < segCount(rail); k += sgn) { const { a, b } = segOf(rail, k); m += len(sub(b, a)) * (k !== i ? 1 : sgn > 0 ? 1 - t : t); }
  return m;
}
// (only on the way down from an ollie, only for rails and ledges, and never faster than the drift it takes)
function railPull(world, s, dt) {
  const hv = Math.hypot(s.vel.x, s.vel.z); if (hv < 2 || s.vel.y > 1 || !s.air || !s.air.popped) return;
  for (const rail of railsBy(world, s)) {
    if (rail.kind === 'coping' || railShut(s, rail)) continue;
    for (let i = 0; i < segCount(rail); i++) {
      const { a, b } = segOf(rail, i), d = norm(v3(b.x - a.x, 0, b.z - a.z)), line = (s.vel.x * d.x + s.vel.z * d.z) / hv;
      if (Math.abs(line) < GRIND.pullLine) continue;
      const { t, q } = closestOnSeg(s.pos, a, b), up = s.pos.y - q.y; if (t <= 0 || t >= 1 || up < -GRIND.under || up > 1.2) continue;
      const off = (q.x - s.pos.x) * -d.z + (q.z - s.pos.z) * d.x; if (Math.abs(off) > GRIND.pullAt) continue;
      const m = Math.sign(off) * Math.min(Math.abs(off), GRIND.pull * dt); s.pos.x -= d.z * m; s.pos.z += d.x * m; return;
    }
  }
}

function tryGrind(world, s, prev, ev) {
  for (const rail of railsBy(world, s)) {
    if (railShut(s, rail)) continue;
    const again = sameRail(s, rail);
    for (let i = 0; i < segCount(rail); i++) {
      const { a, b } = segOf(rail, i);
      const { t, q } = closestOnSeg(s.pos, a, b);
      const dh = Math.hypot(s.pos.x - q.x, s.pos.z - q.z);
      const dyNow = s.pos.y - q.y, dyPrev = prev.y - q.y;
      if (dh < (GRIND.reach[rail.kind] || GRIND.reach.rail) && dyNow < 0.25 && dyPrev > (rail.kind === 'coping' ? -0.15 : -GRIND.under) && Math.hypot(s.vel.x, s.vel.z) > 1.5) {
        const dir = norm(sub(b, a));
        const along = dot(s.vel, dir);
        const dirH = norm(v3(dir.x, 0, dir.z));
        // back on the same rail: the hop keeps the speed you left with, no more and no less (the usual
        // little boost for locking on would let you hop yourself faster and faster)
        const flat = s.vel.x * dirH.x + s.vel.z * dirH.z, level = Math.hypot(dir.x, dir.z);
        if (again && railAhead(rail, i, t, flat >= 0 ? 1 : -1) < REGRIND.ahead) continue;
        const fh = forward(s.yaw);
        const align = Math.abs(dot(fh, dirH));
        const kind = align > 0.6 ? 'straight' : 'slide';
        const gt = (kind === 'straight' ? GRINDS : SLIDES)[s.dir || 'n'];
        const sgn = (again ? flat : along) >= 0 ? 1 : -1;
        s.grind = { rail, seg: i, t, sgn, speed: again ? Math.abs(flat) / Math.max(0.2, level) : Math.max(2.5, Math.abs(along) + 0.3), bal: grindEntryBal(s.vel, s.yaw, dirH, sgn, kind), time: 0, kind, name: prefixName(rail.kind, gt.name), pts: gt.pts };
        s.grind.side = again ? s.lastSide || '' : grindSide(s.air, q, dirH);
        // snap yaw to the rail (straight) or across it (slide)
        const ry = Math.atan2(dirH.x * s.grind.sgn, dirH.z * s.grind.sgn);
        if (kind === 'straight') s.yaw = Math.abs(wrapAngle(s.yaw - ry)) < Math.PI / 2 ? ry : wrapAngle(ry + Math.PI);
        else { const p = wrapAngle(ry + Math.PI / 2); s.yaw = Math.abs(wrapAngle(s.yaw - p)) < Math.PI / 2 ? p : wrapAngle(p + Math.PI); }
        endGrab(s);
        if (s.flip) { if (s.flip.t / s.flip.dur > 0.7) s.air.flips.push(s.flip.spec.name); s.flip = null; }
        s.flipQueue = null;
        s.pos = v3(q.x, q.y, q.z);
        const name = s.grind.name;
        ev.push({ type: 'grindStart', name, side: s.grind.side, rail: rail.kind || 'rail', air: s.air, height: s.air ? s.air.maxY - s.air.startY : 0 });
        s.air = null;
        return true;
      }
    }
  }
  return false;
}

// Frontside or backside, the way skaters say it: was the rail in front of you (your chest) or behind you when you
// popped? '' when you were rolling right along its line. a: the air; q: where you locked on; dirH: along the rail
export const SIDE_MIN = 0.2;        // m off the line before it has a side
export function grindSide(a, q, dirH) {
  if (!a || !a.from) return '';
  const { x, z, yaw } = a.from, off = (q.x - x) * -dirH.z + (q.z - z) * dirH.x; if (Math.abs(off) < SIDE_MIN) return '';
  const chest = (Math.cos(yaw) * -dirH.z - Math.sin(yaw) * dirH.x) * Math.sign(off);          // (the rider faces the board's +x side)
  return Math.abs(chest) < 0.3 ? '' : chest > 0 ? 'FS' : 'BS';
}

// Balance on lock-on comes from the approach, not a dice roll: sideways momentum across the rail
// carries you toward that side (the needle starts there), and a board that comes in crooked to the
// rail (or to square, for a slide) adds to it. Lined up straight = starts centred.
export const ENTRY_LAT_K = 0.8, ENTRY_YAW_K = 0.35, ENTRY_BAL_MAX = 0.5;
export function grindEntryBal(vel, yaw, dirH, sgn, kind) {
  const tx = dirH.x * sgn, tz = dirH.z * sgn;               // direction of travel along the rail
  const sp = Math.hypot(vel.x, vel.z);
  const lat = sp > 1e-6 ? (vel.x * -tz + vel.z * tx) / sp : 0;   // + = across toward the rider's right
  // crooked board: angle from the rail line (straight) or from square to it (slide), folded to ±90°
  const rail = Math.atan2(tx, tz) + (kind === 'straight' ? 0 : Math.PI / 2);
  let crook = wrapAngle(yaw - rail);
  if (crook > Math.PI / 2) crook -= Math.PI; else if (crook < -Math.PI / 2) crook += Math.PI;
  const b = ENTRY_LAT_K * lat - ENTRY_YAW_K * Math.sin(crook);
  return Math.max(-ENTRY_BAL_MAX, Math.min(ENTRY_BAL_MAX, b));
}

function prefixName(railKind, name) { return railKind === 'coping' ? 'Coping ' + name : name; }

export function grindName(railKind, kind) {
  if (railKind === 'coping') return kind === 'straight' ? 'Coping 50-50' : 'Coping Slide';
  if (railKind === 'ledge') return kind === 'straight' ? '5-0 Grind' : 'Noseslide';
  return kind === 'straight' ? '50-50 Grind' : 'Boardslide';
}

function grindStep(world, s, inp, dt, ev) {
  const g = s.grind;
  g.time += dt;
  if (g.post) { natasStep(world, s, inp, dt, ev); return; }
  let { a, b } = segOf(g.rail, g.seg);
  let dir = scale(norm(sub(b, a)), g.sgn);
  g.speed += -G * (s.grav || 1) * dir.y * dt - grindDrag(g.rail.kind, g.kind) * dt;
  // balance drifts away from centre; steer to correct
  g.bal += (g.bal * Math.min(GRIND.tipMax, GRIND.tip * (1 + g.time * GRIND.tipGrow)) + Math.sin(s.time * 3.1 + g.seg) * GRIND.sway) * dt - inp.steer * GRIND.steer * dt;
  if (Math.abs(g.bal) > 1) { endGrind(s, ev, false); s.vel = add(scale(dir, g.speed * 0.5), v3(0, -1, 0)); s.pos.y += 0.05; s.grounded = false; s.air = newAir(s, false, false); startBail(s, ev, 'Lost balance', s.air, { kind: 'grind', t: g.time, side: -Math.sign(g.bal) }); return; }
  if (inp.press === 'grab' || inp.press === 'special') {   // switch grinds mid-rail
    const nt = inp.press === 'special' ? GRIND_SPECIALS[inp.dir] : g.kind === 'straight' ? (inp.dir === 'u' ? FEEBLE : inp.dir === 'd' ? OVERCROOK : GRINDS[inp.dir]) : SLIDES[inp.dir];
    const name = prefixName(g.rail.kind, nt.name);
    if (name !== g.name) {
      ev.push({ type: 'grindEnd', name: g.name, side: g.side, time: g.time, clean: true, pts: g.pts, on: g.rail.id });
      g.name = name; g.pts = nt.pts; g.time = 0;
      ev.push({ type: 'grindStart', name, side: g.side, rail: g.rail.kind || 'rail', air: null, height: 0 });
    }
  }
  // flip out of a grind: a flip or shove pressed on the rail waits for the pop off it
  if (inp.press === 'flip' || inp.press === 'shove') bufferFlip(s, inp, true);
  const segLen = len(sub(b, a));
  g.t += (g.speed * dt / segLen) * g.sgn;
  while (g.t > 1 || g.t < 0) {
    const over = g.t > 1 ? (g.t - 1) * segLen : -g.t * segLen;
    const next = g.seg + g.sgn;
    if (g.rail.loop || (next >= 0 && next < segCount(g.rail))) {
      g.seg = (next + segCount(g.rail)) % segCount(g.rail);
      ({ a, b } = segOf(g.rail, g.seg));
      const sl = len(sub(b, a));
      g.t = g.sgn > 0 ? over / sl : 1 - over / sl;
      dir = scale(norm(sub(b, a)), g.sgn);
    } else {
      g.t = Math.max(0, Math.min(1, g.t));
      s.pos = add(a, scale(sub(b, a), g.t));
      s.vel = scale(dir, g.speed);
      s.vel.y = Math.max(s.vel.y, 0.8);
      leaveGrind(world, s, ev);
      return;
    }
  }
  s.pos = add(a, scale(sub(b, a), g.t));
  s.vel = scale(dir, g.speed);
  const dirH = norm(v3(dir.x, 0, dir.z));
  if (g.kind === 'straight') {
    const ry = Math.atan2(dirH.x, dirH.z);
    s.yaw = Math.abs(wrapAngle(s.yaw - ry)) < Math.PI / 2 ? ry : wrapAngle(ry + Math.PI);
  }
  if (!inp.ollie && s.prevOllie) {          // pop off the rail
    s.vel = add(scale(dir, g.speed), v3(0, 4.8, 0));
    // leaning out (steering away from a needle already tipped the other way) hops you off to that side;
    // any other pop goes straight up the line, and you come down back on it
    const lean = Math.abs(inp.steer) > 0.5 && -g.bal * Math.sign(inp.steer) > REGRIND.lean ? Math.sign(inp.steer) : 0;
    if (lean) { const v = lean * Math.min(REGRIND.side, g.speed * REGRIND.sideOf); s.vel.x -= dirH.z * v; s.vel.z += dirH.x * v; }
    leaveGrind(world, s, ev, true);
    s.air.leanOut = !!lean;
    fireBufferedFlip(s);
    return;
  }
  if (g.speed < 0.8) { s.vel = add(scale(dir, 0.8), v3(-dirH.z, 0, dirH.x)); s.vel.y = 1; leaveGrind(world, s, ev); }
}

function endGrind(s, ev, clean) {
  const g = s.grind;
  if (!g) return;
  ev.push({ type: 'grindEnd', name: g.name, side: g.side, time: g.time, clean, pts: g.pts, on: g.rail.id });
  s.lastRail = g.rail.id; s.lastSide = g.side; s.railCooldown = 0.25;
  s.grind = null;
}

function leaveGrind(world, s, ev, popped = false) {
  endGrind(s, ev, true);
  s.grounded = false;
  s.pos.y += 0.06;
  s.air = newAir(s, popped, false);
  if (popped) ev.push({ type: 'pop' });
}

// Put the skater somewhere fresh (spot start, checkpoint or clicked point).
export function placeSkater(world, s, at) {
  s.pos = v3(at.x, world.height(at.x, at.z, false, at.y), at.z);       // (at.y: up on a bridge)
  s.yaw = at.yaw || 0;
  s.vel = scale(forward(s.yaw), at.speed || 0);
  s.grounded = true; s.air = null; s.grind = null; s.wallride = null; s.wallplant = null; s.curb = null; s.lastPost = null; s.bail = 0; s.flip = null; s.flipQueue = null; s.charge = 0; s.grab = null; s.manual = null; s.lip = null;
  s.lastRail = -1; s.railCooldown = 0; s.flipBuf = null;
}

// ---------- tricks ----------
export function newAir(s, popped, vert) {
  // fakie: rolling tail-first at takeoff (names the trick Fakie …, Half Cab, Full Cab)
  return { from: { x: s.pos.x, z: s.pos.z, yaw: s.yaw }, t: 0, spin: 0, startY: s.pos.y, maxY: s.pos.y, popped, flips: [], grabs: [], vert, fakie: !!s.switchStance };
}

// A flip key pressed before the pop isn't lost. Pressed while loading the ollie (Space held) or while
// grinding, it waits as long as you hold; otherwise it waits FLIP_BUFFER seconds. Then it fires on the pop.
function bufferFlip(s, inp, held = false) {
  s.flipBuf = { key: inp.press, dir: inp.dir || 'n', diag: inp.diag || null, t: s.time, held: held || s.charge > 0 || !!inp.ollie };
}
function fireBufferedFlip(s) {
  const b = s.flipBuf; s.flipBuf = null;
  if (!b || !s.air || s.flip) return;
  if (b.held || s.time - b.t <= FLIP_BUFFER + 1e-9) startFlip(s, b.key, b.dir, b.diag);
}

function startFlip(s, key, dir, diag) {
  const spec = flipFor(key, dir, diag);
  s.flip = { spec, kind: key, t: 0, dur: spec.dur };
}

function airTricks(world, s, inp, dt, ev) {
  const a = s.air;
  s.grabHeld = !!inp.grab; s.grabDir = inp.dir;
  // lip tricks: I near the coping on the way up or at the peak of a vert air
  if (inp.press === 'special' && a.vert && !s.flip) {
    const lip = nearestCoping(world, s);
    if (lip) {
      const L = lipFor(inp.dir, inp.diag);
      endGrab(s);
      s.lip = { name: L.name, pts: L.pts, t: 0, at: lip, yaw: s.yaw };
      if (TURNED.has(L.name)) s.yaw = wrapAngle(s.yaw + Math.PI);      // (you ride out of every one of them this way round)
      s.pos = v3(lip.x, lip.y, lip.z); s.vel = v3();
      ev.push({ type: 'lipStart', name: L.name });
      return;
    }
  }
  if (inp.press && inp.press !== 'grab') {
    if (!s.flip) startFlip(s, inp.press, inp.dir, inp.diag);
    else s.flipQueue = { key: inp.press, dir: inp.dir, diag: inp.diag };
  }
  if (s.flip) {
    s.flip.t += dt;
    if (s.flip.t >= s.flip.dur) {
      a.flips.push(s.flip.spec.name);
      ev.push({ type: 'flip', name: s.flip.spec.name });
      s.flip = null;
      if (s.flipQueue) { startFlip(s, s.flipQueue.key, s.flipQueue.dir, s.flipQueue.diag); s.flipQueue = null; }
    }
  }
  // grabs: hold K; the direction when you start picks the grab; tap twice for the special one
  if (inp.grab && !s.flip) {
    if (!s.grab) {
      const special = s.time - s.lastGrabEnd < 0.3;
      const g = special ? GRAB_SPECIAL : GRABS[inp.dir] || GRABS.n;
      s.grab = { name: g.name, pts: g.pts, t: 0 };
    }
    s.grab.t += dt;
  } else endGrab(s);
  s.crouch += ((s.grab ? 1 : 0.35) - s.crouch) * Math.min(1, dt * 10);
}

function endGrab(s) {
  if (!s.grab) return;
  if (s.air) {
    const last = s.air.grabs[s.air.grabs.length - 1];
    if (last && last.name === s.grab.name) last.t += s.grab.t; else s.air.grabs.push({ ...s.grab });
  }
  s.lastGrabEnd = s.time;
  s.grab = null;
}

function nearestCoping(world, s) {
  let best = null, bd = 1.3;
  for (const rail of (world.railsNear ? world.railsNear(s.pos.x, s.pos.z) : world.rails)) {
    if (rail.kind !== 'coping') continue;
    for (let i = 0; i < segCount(rail); i++) {
      const { a, b } = segOf(rail, i);
      const { q } = closestOnSeg(s.pos, a, b);
      const dh = Math.hypot(s.pos.x - q.x, s.pos.z - q.z), dy = s.pos.y - q.y;
      if (dh < bd && dy > -0.6 && dy < 2) { bd = dh; best = q; }
    }
  }
  return best;
}

function lipStep(world, s, inp, dt, ev) {
  const L = s.lip;
  L.t += dt;
  s.pos = v3(L.at.x, L.at.y, L.at.z); s.vel = v3();
  s.crouch = 0.5;
  if (!inp.special || L.t > 2.5) {
    // drop back in fakie
    const n = world.normal(L.at.x - 0.6 * Math.sin(L.yaw), L.at.z - 0.6 * Math.cos(L.yaw));
    const nh = Math.hypot(n.x, n.z) || 1;
    s.lip = null;
    s.yaw = wrapAngle(L.yaw + Math.PI);
    s.pos = v3(L.at.x + (n.x / nh) * 0.35, L.at.y + 0.05, L.at.z + (n.z / nh) * 0.35);
    s.vel = v3((n.x / nh) * 0.8, -0.5, (n.z / nh) * 0.8);
    s.grounded = false;
    s.air = newAir(s, false, true);
    s.railCooldown = 0.6;
    ev.push({ type: 'lipEnd', name: L.name, time: L.t, pts: L.pts });
  }
}

// Manuals: hold K while rolling; W/S balance. The combo clock pauses while you hold one.
function manualStep(s, inp, dt, ev, sp, n) {
  if (!s.manual) {
    if (inp.grab && inp.press === 'grab' && !inp.ollie && !s.powerslide && !s.coffin && Math.abs(sp) > 1.5 && n.y > 0.9) {
      const m = MANUALS[inp.dir === 'u' ? 'u' : 'n'];
      s.manual = { name: m.name, pts: m.pts, t: 0, bal: (Math.random() - 0.5) * 0.2 };
      ev.push({ type: 'manualStart', name: m.name });
    }
    return;
  }
  const m = s.manual;
  // flatland (flatland.js): the next trick, as soon as this one has been held long enough to be one
  if (inp.press && !inp.ollie) { m.next = { press: inp.press, dir: inp.dir }; if (!inp.grab && !inp.special) m.free = -FLAT.tap; }
  if (m.next && m.t >= FLAT.gap) {
    const go = flatMove(m.name, m.next.press, m.next.dir); m.next = null;
    if (go && go.pivot) { s.yaw = wrapAngle(s.yaw + Math.PI); m.tire = (m.tire || 0) + FLAT.tire; ev.push({ type: 'pivot', name: go.pivot.name, pts: go.pivot.pts }); }
    else if (go) {
      endManual(s, ev, true);
      const p = go.to; s.manual = { name: p.name, pts: p.pts, t: 0, bal: m.bal * 0.6, free: m.free, tire: (m.tire || 0) + m.t + FLAT.tire, link: (m.link || 0) + 1, wob: p.wob || 1, drag: p.drag || 0 };
      ev.push({ type: 'manualStart', name: p.name, link: s.manual.link });
      return;
    }
  }
  // holding nothing: you have a moment to get your thumb to the next button, and nothing moves in it
  if (!inp.grab && !inp.special) {
    if (!m.free) m.t += dt;            // (the step you let go in still counts)
    m.free = (m.free || 0) + dt;
    if (inp.ollie || m.free > FLAT.grace) endManual(s, ev, true);
    return;
  }
  m.free = 0;
  m.t += dt;
  const lean = (inp.push ? 1 : 0) - (inp.brake ? 1 : 0);
  m.bal += (m.bal * 1.6 * (m.wob || 1) * (1 + (m.t + (m.tire || 0)) * 0.2) + Math.sin(s.time * 2.7) * 0.4) * dt - lean * 2.4 * dt;
  if (Math.abs(m.bal) > 1) { s.manual = null; startBail(s, ev, `Lost the ${m.name.toLowerCase()}`, s.air, { kind: 'manual', t: m.t, side: Math.sign(m.bal) }); return; }
}

function endManual(s, ev, clean) {
  if (!s.manual) return;
  ev.push({ type: 'manualEnd', name: s.manual.name, time: s.manual.t, pts: s.manual.pts, clean, link: s.manual.link || 0, flat: !!poseNamed(s.manual.name) });
  s.manual = null;
}
