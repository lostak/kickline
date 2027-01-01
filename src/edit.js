// The edit: a replay cut into shots, each with a camera and a speed of its own, and how it plays. Everything is a plain sum of
// the clip's own time t, so that you can drag to any moment, forward or back, and see the very picture the video will have: no
// camera here has a memory. Pure (tests/edit.accuracy.test.js); studio.js is the panel.
import { CUT_JUMP, blendFrames, clearView, filmerSpot, isAction, slowFlags } from './replay.js';

export const CAMS = [
  { id: 'filmer', name: 'Filmer' }, { id: 'fisheye', name: 'Fisheye' }, { id: 'chase', name: 'Follow' }, { id: 'tripod', name: 'Tripod' },
  { id: 'drone', name: 'Drone' }, { id: 'orbit', name: 'Orbit' }, { id: 'nose', name: 'Nose' },
];
export const SPEEDS = [{ id: 'auto', name: 'Auto' }, { id: 1, name: '1x' }, { id: 0.5, name: '1/2' }, { id: 0.25, name: '1/4' }];
export const EDIT = { shot: 0.3, clip: 0.6, ramp: 0.12, slow: 0.5, most: 24 };      // s: the shortest shot, the shortest clip; how long a change of speed in 'auto' takes; its slow motion; shots at most
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;

/** The frame at t (and where it lies among them) */
export function frameAt(frames, t) {
  let a = 0, b = frames.length - 1; if (t <= frames[0].t) return { frame: frames[0], i: 0 }; if (t >= frames[b].t) return { frame: frames[b], i: b };
  while (b - a > 1) { const m = (a + b) >> 1; if (frames[m].t <= t) a = m; else b = m; } const k = (t - frames[a].t) / (frames[b].t - frames[a].t || 1); return { frame: k <= 0 ? frames[a] : blendFrames(frames[a], frames[b], k), i: a };
}
/** The longest stretch of the tape up to its end with no jump in it: what there is to cut */
export function wholeTape(frames, at = Infinity) {
  const jump = (i) => Math.hypot(frames[i].pos.x - frames[i - 1].pos.x, frames[i].pos.y - frames[i - 1].pos.y, frames[i].pos.z - frames[i - 1].pos.z) > CUT_JUMP;
  let a = frames.length - 1; while (a > 0 && frames[a].t > at) a--; let b = a; while (a > 0 && !jump(a)) a--; while (b < frames.length - 1 && !jump(b + 1)) b++; return frames.slice(a, b + 1);
}

export class Edit {
  /** frames: the tape (one stretch). a, b: where the clip begins and ends on it */
  constructor(frames, a = frames[0].t, b = frames[frames.length - 1].t) {
    this.f = frames; this.slow = slowFlags(frames); this.from = frames[0].t; this.to = frames[frames.length - 1].t; this.a = clamp(a, this.from, this.to); this.b = clamp(b, this.a, this.to); this.shots = [{ t: this.a, cam: 'filmer', speed: 'auto' }]; this.plans = new Map();
  }
  /** Which shot is on at t */
  shotAt(t) { let i = 0; while (i + 1 < this.shots.length && this.shots[i + 1].t <= t + 1e-9) i++; return i; }
  endOf(i) { return i + 1 < this.shots.length ? this.shots[i + 1].t : this.b; }
  /** Cut at t: a shot of its own from there on, as the one it was part of. False where the piece would be too short */
  cut(t) { const i = this.shotAt(t), s = this.shots[i]; if (this.shots.length >= EDIT.most || t - s.t < EDIT.shot || this.endOf(i) - t < EDIT.shot) return false; this.shots.splice(i + 1, 0, { ...s, t }); return true; }
  /** Takes the cut before shot i away: it goes with the one before (the first with the one after) */
  join(i) { if (this.shots.length < 2 || !this.shots[i]) return false; if (i) this.shots.splice(i, 1); else { this.shots.splice(0, 1); this.shots[0].t = this.a; } return true; }
  set(i, what) { Object.assign(this.shots[i], what); }
  /** New ends. What lies outside is gone from the cut, and comes back if you draw it out again */
  trim(a, b) {
    a = clamp(a, this.from, this.to - EDIT.clip); b = clamp(b, a + EDIT.clip, this.to); this.a = a; this.b = b; let k = this.shots.findLastIndex((s) => s.t <= a); if (k > 0) this.shots.splice(0, k); this.shots[0].t = a; while (this.shots.length > 1 && this.shots.at(-1).t > b - EDIT.shot) this.shots.pop();
    if (this.shots.length > 1 && this.shots[1].t - a < EDIT.shot) { this.shots.splice(1, 1); }
  }
  /** How fast it plays at t: 1 as it was */
  rateAt(t) {
    const s = this.shots[this.shotAt(t)]; if (s.speed !== 'auto') return s.speed; const { i } = frameAt(this.f, t); let near = Infinity; for (let k = i; k >= 0 && t - this.f[k].t < EDIT.ramp; k--) if (this.slow[k]) { near = t - this.f[k].t; break; } for (let k = i; k < this.f.length && this.f[k].t - t < EDIT.ramp; k++) if (this.slow[k]) { near = Math.min(near, Math.max(0, this.f[k].t - t)); break; }
    return near >= EDIT.ramp ? 1 : lerp(EDIT.slow, 1, near / EDIT.ramp);
  }
  /** How long it plays, s */
  get seconds() { let n = 0; const h = 1 / 120; for (let t = this.a; t < this.b; t += h) n += Math.min(h, this.b - t) / this.rateAt(t); return n; }
  /** The camera at t: { pos, look, fov } */
  camera(world, t) { const i = this.shotAt(t), s = this.shots[i], e = this.endOf(i), key = `${s.cam}|${s.t.toFixed(3)}|${e.toFixed(3)}`; let p = this.plans.get(key); if (!p) { if (this.plans.size > 60) this.plans.clear(); this.plans.set(key, (p = plan(s.cam, world, this.f, s.t, e))); } return p(t); }
}

// ---- cameras. Each is planned for its whole shot (which side is clear, where to stand), then asked for any moment of it
const WAY = 0.35;      // s either side: the way you go is the way from there to there, so that it does not twitch
function wayAt(frames, t) { const a = frameAt(frames, t - WAY).frame.pos, b = frameAt(frames, t + WAY).frame.pos, l = Math.hypot(b.x - a.x, b.z - a.z); if (l > 0.25) return { x: (b.x - a.x) / l, z: (b.z - a.z) / l, v: l / (2 * WAY) }; const y = frameAt(frames, t).frame.yaw; return { x: Math.sin(y), z: Math.cos(y), v: 0 }; }
// where you are, without the last jolt in it: over a few moments round t
function bodyAt(frames, t, w = 0.1) { const o = { x: 0, y: 0, z: 0 }; for (const k of [-1, -0.5, 0, 0.5, 1]) { const p = frameAt(frames, t + k * w).frame.pos; o.x += p.x / 5; o.y += p.y / 5; o.z += p.z / 5; } return o; }
const RIG = {      // behind (-) or ahead, to the side, up (from your board), what it looks at over it, view angle
  fisheye: { go: -0.9, side: 1.75, up: 0.42, look: 0.72, fov: 98, calm: 0.16 }, chase: { go: -4.1, side: 0.5, up: 1.75, look: 0.95, fov: 66, calm: 0.3 }, drone: { go: -6.5, side: 2.5, up: 8.5, look: 0.4, fov: 52, calm: 0.7 }, nose: { go: 1.5, side: 0.25, up: 0.34, look: 0.95, fov: 92, calm: 0.06 },
};
const floorAt = (world, x, z, y) => world.height(x, z, false, y);
/** No camera in the ground or behind a wall: how far up it has to go and how near to you, found for the whole shot first and then
 *  evened out, so that it glides over a ledge and past a pillar and never hops. at(t): where it would be */
function glide(world, frames, at, chestAt, a, b) {
  const H = 0.05, n = Math.max(2, Math.ceil((b - a) / H) + 1), T = (i) => Math.min(b, a + i * H), lift = new Float64Array(n), pull = new Float64Array(n), LOW = 0.3;
  const put = (c, chest, up, k) => ({ x: lerp(chest.x, c.x, k), y: lerp(chest.y + 0.35, c.y + up, k), z: lerp(chest.z, c.z, k) });
  for (let i = 0; i < n; i++) {
    const c = at(T(i)), chest = chestAt(T(i)); for (const k of [1, 0.82, 0.66, 0.5, 0.36]) { const q = put(c, chest, 0, k), g = floorAt(world, q.x, q.z, chest.y + 1), up = g < chest.y + 2.5 ? Math.max(0, g + LOW - q.y) : 0; lift[i] = up / k; pull[i] = k; if (g < chest.y + 2.5 && clearView(world, { ...q, y: q.y + up }, chest)) break; }
  }
  const R = 6, even = (v, pick) => { const hard = v.map((_, i) => { let m = v[i]; for (let k = Math.max(0, i - R); k <= Math.min(n - 1, i + R); k++) m = pick(m, v[k]); return m; }); return hard.map((_, i) => { let sum = 0, w = 0; for (let k = Math.max(0, i - R); k <= Math.min(n - 1, i + R); k++) { const q = R + 1 - Math.abs(k - i); sum += hard[k] * q; w += q; } return sum / w; }); }, L = even(lift, Math.max), K = even(pull, Math.min);
  return (t) => { const u = clamp((t - a) / H, 0, n - 1), i = Math.min(n - 2, u | 0), k = Math.min(1, u - i); return put(at(t), chestAt(t), lerp(L[i], L[i + 1], k), lerp(K[i], K[i + 1], k)); };
}
function plan(kind, world, frames, a, b) {
  const chest = (p, up = 0.9) => ({ x: p.x, y: p.y + up, z: p.z }), times = Array.from({ length: 9 }, (_, i) => lerp(a, b, i / 8));
  if (RIG[kind]) {
    const R = RIG[kind], rig = (t, s) => { const p = bodyAt(frames, t, R.calm), d = wayAt(frames, t); return { x: p.x + d.x * R.go + d.z * R.side * s, y: p.y + R.up, z: p.z + d.z * R.go - d.x * R.side * s }; };
    const score = (s) => times.reduce((n, t) => n + (clearView(world, rig(t, s), chest(frameAt(frames, t).frame.pos)) ? 1 : 0), 0), s = score(1) >= score(-1) ? 1 : -1;
    const look = (t) => chest(bodyAt(frames, t, Math.min(R.calm, 0.08)), R.look), go = glide(world, frames, (t) => rig(t, s), look, a, b); return (t) => ({ pos: go(t), look: look(t), fov: R.fov });
  }
  if (kind === 'orbit') { const s0 = Math.atan2(-wayAt(frames, a).x, -wayAt(frames, a).z) + 0.6; const mid = (t) => chest(bodyAt(frames, t, 0.2)), go = glide(world, frames, (t) => { const p = mid(t), w = s0 + (t - a) * 0.75; return { x: p.x + Math.sin(w) * 4.6, y: p.y + 0.8, z: p.z + Math.cos(w) * 4.6 }; }, mid, a, b); return (t) => ({ pos: go(t), look: mid(t), fov: 60 }); }
  const look = (t) => chest(bodyAt(frames, t, 0.09)), zoom = (d, h) => clamp(2 * Math.atan(h / Math.max(0.5, d)) * 180 / Math.PI, 20, 78), stand = (c) => (t) => { const l = look(t); return { pos: { x: c.x, y: c.y, z: c.z }, look: l, fov: zoom(Math.hypot(c.x - l.x, c.y - l.y, c.z - l.z), 2.3) }; };
  if (kind === 'tripod') {      // (one spot for all of it: off to the side of its middle, where you are seen the longest and nearest to even)
    const m = bodyAt(frames, (a + b) / 2), d = wayAt(frames, (a + b) / 2); let best = null, top = -Infinity;
    for (const off of [6.5, -6.5, 9, -9, 4.5, -4.5]) for (const go of [0, 4, -4]) for (const up of [1.3, 2.6]) { const x = m.x + d.x * go + d.z * off, z = m.z + d.z * go - d.x * off, g = floorAt(world, x, z, m.y + 1); if (g > m.y + 3) continue; const c = { x, y: Math.max(g + up, m.y + 0.5), z }; let n = 0, far = 0; for (const t of times) { const p = frameAt(frames, t).frame.pos; if (clearView(world, c, chest(p))) n++; far = Math.max(far, Math.hypot(p.x - x, p.z - z)); } const v = n * 3 - far * 0.12 - Math.abs(off) * 0.05 - (up > 2 ? 0.4 : 0); if (v > top) { top = v; best = c; } }
    return stand(best || { x: m.x, y: m.y + 6, z: m.z + 4 });
  }
  // the filmer: plants, pans as you go by, and runs on when you are off; where and when is found once, from the shot's beginning
  const spots = []; let side = 1, at = null; for (let t = a; t <= b + 1e-6; t += 0.05) { const p = frameAt(frames, t).frame.pos, d = wayAt(frames, t), far = at && Math.hypot(at.x - p.x, at.z - p.z), gone = at && (at.x - p.x) * d.x + (at.z - p.z) * d.z < 0 && far > 8; if (!at || far > 13 || gone || !clearView(world, at, chest(p))) { if (at && t - spots.at(-1).t < 0.5) continue; at = filmerSpot(world, p, d.x, d.z, side); side = at.side; spots.push({ t, c: at }); } }
  return (t) => { let k = 0; while (k + 1 < spots.length && spots[k + 1].t <= t + 1e-9) k++; return stand(spots[k].c)(t); };
}

// ---- cut for you
/** What happens in it: [{ kind: 'air' | 'grind' | 'manual' | 'bail', a, b, high }] in order */
export function actsOf(frames, a = -Infinity, b = Infinity) {
  const kindOf = (f) => (f.bail > 0 ? 'bail' : f.grind || f.lip ? 'grind' : f.manual ? 'manual' : !f.grounded ? 'air' : null), out = []; let y0 = 0;
  for (const f of frames) { if (f.t < a || f.t > b) continue; const k = kindOf(f), last = out.at(-1); if (!k || (k === 'air' && !isAction(f))) { if (last) last.open = false; y0 = f.pos.y; continue; } if (last && last.open && last.kind === k) { last.b = f.t; last.high = Math.max(last.high, f.pos.y - last.y0); } else { if (last) last.open = false; out.push({ kind: k, a: f.t, b: f.t, high: 0, y0, open: true }); } if (k !== 'air') y0 = f.pos.y; }
  return out.filter((e) => e.b - e.a > 0.12).map(({ kind, a, b, high }) => ({ kind, a, b, high }));
}
const PICK = { air: ['tripod', 'fisheye', 'filmer', 'nose'], big: ['drone', 'tripod', 'filmer', 'orbit'], grind: ['fisheye', 'chase', 'tripod'], manual: ['nose', 'fisheye', 'chase'], bail: ['tripod', 'orbit'] };
/** A cut of its own making: a shot for the way in, one from just before each trick, the last one wide while you ride off. turn: another one each time you ask */
export function cutForYou(edit, turn = 0) {
  const { a, b } = edit, acts = actsOf(edit.f, a, b), shots = [{ t: a, cam: ['chase', 'drone', 'filmer'][turn % 3], speed: 'auto' }], LEAD = 0.45, LEAST = 0.8; let n = turn;
  for (const e of acts) { const t = Math.max(a, e.a - LEAD), list = PICK[e.kind === 'air' && e.high > 1.3 ? 'big' : e.kind], last = shots.at(-1); let cam = list[n++ % list.length]; if (cam === last.cam) cam = list[n++ % list.length]; if (t - last.t < LEAST) { if (shots.length === 1 && t - a < LEAST) last.cam = cam; continue; } if (b - t < LEAST) break; shots.push({ t, cam, speed: 'auto' }); }
  const end = acts.at(-1), out = end && end.b + 0.35; if (end && b - out >= LEAST && out - shots.at(-1).t >= LEAST) shots.push({ t: out, cam: shots.at(-1).cam === 'drone' ? 'chase' : 'drone', speed: 1 });
  edit.shots = shots.slice(0, EDIT.most); return edit;
}

/** Plays it, like replay.js Playback, with a camera of its own; stands still while `held` */
export class EditPlay {
  constructor(edit) { this.edit = edit; this.t = edit.a; this.rate = 1; this.done = false; this.held = false; this.f = edit.f; }
  get end() { return this.edit.b; }
  get progress() { return clamp((this.t - this.edit.a) / Math.max(1e-6, this.edit.b - this.edit.a), 0, 1); }
  seek(t) { this.t = clamp(t, this.edit.from, this.edit.to); this.done = false; }
  advance(dt) {
    const was = this.t; if (!this.held) { let left = dt; while (left > 1e-9 && this.t < this.edit.b) { const h = Math.min(left, 1 / 120); this.rate = this.edit.rateAt(this.t); this.t = Math.min(this.edit.b, this.t + h * this.rate); left -= h; } if (this.t >= this.edit.b) this.done = true; }
    return { frame: frameAt(this.f, this.t).frame, dt: this.held ? 0 : this.t - was };
  }
  camera(world) { return this.edit.camera(world, clamp(this.t, this.edit.a, this.edit.b)); }
}
/** The picture's shape: what of a W x H one is kept, { w, h } */
export const SHAPES = [{ id: 'screen', name: 'As it is' }, { id: 'tall', name: 'Tall 9:16', k: 9 / 16 }, { id: 'square', name: 'Square', k: 1 }, { id: 'wide', name: 'Wide 16:9', k: 16 / 9 }];
export function cropOf(W, H, id) { const s = SHAPES.find((q) => q.id === id), k = s && s.k; if (!k) return { w: W, h: H }; return W / H > k ? { w: H * k, h: H } : { w: W, h: W / k }; }
