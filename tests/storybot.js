// A plain rider for the story tests: finds a rollable way across the city and skates it with the game's own
// physics (push and steer only, no tricks), so a mission's clock is checked against real riding, not a guess.
import { createSkater, step, emptyInput, wrapAngle } from '../src/physics.js';
import { at, bumper, towStep } from '../src/drive.js';
import { StoryBus } from '../src/story/storybus.js';
import { walkStep, startWalk, STEP_UP } from '../src/walk.js';

const N = 480, half = N / 2, ci = (v) => Math.max(0, Math.min(N - 1, Math.round(v + half))), key = (i, j) => i * N + j;
export function heights(world) {
  const h = new Float32Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) h[key(i, j)] = world.height(i - half, j - half);
  return h;
}
// the same with poles, hydrants, bins and parked cars filled in: a metre grid steps right over them
export function solidHeights(world, h = heights(world)) {
  const b = Float32Array.from(h);
  for (const f of world.features) if (f.type === 'poly' && !f.street && f.h > 0.3) for (let i = ci(f.bx0 - 0.4); i <= ci(f.bx1 + 0.4); i++) for (let j = ci(f.bz0 - 0.4); j <= ci(f.bz1 + 0.4); j++) b[key(i, j)] = Math.max(b[key(i, j)], f.h);
  return b;
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// everywhere you can get to on foot from a point: up steps a walker climbs, down any drop
export function reach(world, h, x, z) {
  const seen = new Uint8Array(N * N), q = [key(ci(x), ci(z))]; seen[q[0]] = 1;
  while (q.length) {
    const k = q.pop(), i = Math.floor(k / N), j = k % N;
    for (const [a, b] of DIRS) {
      const I = i + a, J = j + b; if (I < 8 || J < 8 || I >= N - 8 || J >= N - 8) continue;
      const m = key(I, J); if (seen[m] || h[m] - h[k] > STEP_UP - 0.1) continue;
      seen[m] = 1; q.push(m);
    }
  }
  return (px, pz) => !!seen[key(ci(px), ci(pz))];
}
// a rollable way (grid A*, kept a metre and a half off walls, drops and pools)
export function way(h, from, to) {
  const bad = (i, j) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.abs(h[key(i + a, j + b)] - h[key(i, j)]) > 0.55 + 0.45 * Math.max(Math.abs(a), Math.abs(b))) return true; return false; };
  // (a wide berth costs less than a wall: people don't skate with a shoulder on the bricks)
  const tight = (i, j) => { for (const [a, b] of [...DIRS, [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (Math.abs((h[key(i + a * 4, j + b * 4)] || 0) - h[key(i, j)]) > 2.4) return 3; return 0; };
  const s = key(ci(from.x), ci(from.z)), e = key(ci(to.x), ci(to.z)), ex = Math.floor(e / N), ez = e % N;
  const g = new Map([[s, 0]]), prev = new Map(), open = [[0, s]], D8 = [...DIRS, [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (open.length) {
    let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
    const k = open[m][1]; open[m] = open[open.length - 1]; open.pop();
    const i = Math.floor(k / N), j = k % N;
    if (Math.hypot(i - ex, j - ez) < 2) { const out = [to]; for (let c = k; c !== undefined; c = prev.get(c)) out.unshift({ x: Math.floor(c / N) - half, z: (c % N) - half }); return out; }
    for (const [a, b] of D8) {
      const I = i + a, J = j + b; if (I < 6 || J < 6 || I > N - 7 || J > N - 7) continue;
      if (Math.hypot(I - ex, J - ez) > 4 && Math.hypot(I - Math.floor(s / N), J - (s % N)) > 4 && bad(I, J)) continue;
      const c = g.get(k) + Math.hypot(a, b) + tight(I, J), n = key(I, J);
      if (c < (g.get(n) ?? Infinity)) { g.set(n, c); prev.set(n, k); open.push([c + Math.hypot(I - ex, J - ez), n]); }
    }
  }
  return null;
}
// skate through the points (one with a height, [x, z, r, y], is straight ahead: ramps and gaps); { t, slams, at: [seconds at each point] } or null if it never got there
export function ride(world, h, start, pts, { max = 240, r = 4.5, log, trace } = {}) {
  const s = createSkater(world, start), DT = 1 / 120, at = []; let t = 0, slams = 0, stuck = 0;
  for (const p of pts) {
    const to = { x: p[0], z: p[1] }, R = p[2] || r;
    const plot = () => (p[3] !== undefined ? [to] : way(h, s.pos, to)); let path = plot(), k = 0, plan = t; if (!path) return null;
    while (Math.hypot(s.pos.x - to.x, s.pos.z - to.z) >= R) {
      while (k < path.length - 1 && Math.hypot(path[k].x - s.pos.x, path[k].z - s.pos.z) < 3.2) k++;
      const a = path[k], want = Math.atan2(a.x - s.pos.x, a.z - s.pos.z), inp = emptyInput(), sp = Math.hypot(s.vel.x, s.vel.z);
      const off = wrapAngle(want - (sp > 0.6 ? Math.atan2(s.vel.x, s.vel.z) : s.yaw));
      inp.steer = Math.max(-1, Math.min(1, -off * 2.2)); inp.push = (Math.abs(off) < 0.6 || sp < 2.5) && sp < 8; inp.brake = Math.abs(off) > 0.8 && sp > 3.5;
      if (!s.grounded) inp.steer = 0;                    // (steering in the air spins the board)
      if (trace) trace(t, s, inp);
      for (const e of step(world, s, inp, DT)) if (e.type === 'bail') { slams++; if (log) log(t, s.pos, e.reason); }
      stuck = sp < 0.4 ? stuck + DT : 0; t += DT;
      if (t > max) return null;
      if (stuck > 1.5 || t - plan > 6) { if (log && stuck > 1.5) log(t, s.pos, 'stuck'); path = plot(); k = 0; plan = t; if (stuck > 1.5) s.yaw = want; stuck = 0; if (!path) return null; }
    }
    at.push(t);
  }
  return { t, slams, at };
}
// ride behind whoever leads a `follow` step, and hold on where it is a bus to hold on to: { why, t, far: the longest out of reach }
export function followRide(world, h, run) {
  const s = createSkater(world, run.st.start), DT = 1 / 120; let t = 0, far = 0, out = null, slams = 0, tow = null; const bus = new StoryBus(); run.live = true;
  while (!out && t < 150) {
    const q = run.rider(), gap = Math.hypot(q.x - s.pos.x, q.z - s.pos.z), inp = emptyInput(), sp = Math.hypot(s.vel.x, s.vel.z);
    if (run.st.hold) { const car = bus.put(q, false, DT), b = !tow && s.grounded && bumper([car], s.pos, { x: Math.sin(s.yaw), z: Math.cos(s.yaw) }); if (b) tow = { car, lat: 0, t: 0 }; if (tow) { if (!towStep(world, s, { ...inp, grab: true }, tow, DT)) tow = null; out = run.tick(DT, s.pos, world, !!tow); t += DT; continue; } }
    // aim a little behind them, on their line
    const d = Math.max(0, run.d - Math.min(3, gap * 0.4)), a = at(run.track, d), off = wrapAngle(Math.atan2(a.x - s.pos.x, a.z - s.pos.z) - (sp > 0.6 ? Math.atan2(s.vel.x, s.vel.z) : s.yaw));
    inp.steer = s.grounded ? Math.max(-1, Math.min(1, -off * 2.2)) : 0; inp.push = gap > 5 && sp < 8 && (Math.abs(off) < 0.6 || sp < 2.5); inp.brake = gap < 3.4 && sp > 2;
    for (const e of step(world, s, inp, DT)) if (e.type === 'bail') slams++;
    out = run.tick(DT, s.pos, world); far = Math.max(far, run.far); t += DT;
  }
  return { why: out === 'fail' ? run.why : out, t, far, slams };
}
