// Smoothness harness: rides real physics through a scenario at a given frame rate exactly like
// main.js does (120 Hz fixed steps, the drawn pose blended between the last two), poses the real
// skater model and runs the real play camera, and records what the screen would show each frame.
// Modules are passed in so the same scenarios can measure any build.

export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// sc: { world, start, plan: [[seconds, (s, t) => input, (s, t) => void (optional: poke the state)]], mode }
export function ride(mods, sc, { fps = 60, cam: camOpts = {} } = {}) {
  const { createSkater, step, emptyInput, placeSkater, FixedClock, blendPose, buildSkater, ChaseCam, PoseSmoother, THREE } = mods;
  const world = sc.world, DT = 1 / 120, dt = 1 / fps;
  const s = createSkater(world, sc.start);
  if (sc.setup) sc.setup(s);
  const clock = new FixedClock(DT), sk = buildSkater(), cam = new ChaseCam(sc.start.yaw || 0), psm = PoseSmoother ? new PoseSmoother() : null;
  const out = [];
  let prev = null, t = 0;
  const fwd = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const [secs, inp, poke] of sc.plan) {
    const n = Math.round(secs * fps);
    for (let f = 0; f < n; f++, t += dt) {
      if (poke) poke(s, t, { placeSkater, cam });
      for (let k = clock.advance(dt); k > 0; k--) {
        prev = { pos: { ...s.pos }, yaw: s.yaw };
        const ev = step(world, s, { ...emptyInput(), ...inp(s, t) }, DT);
        for (const e of ev) {
          if (e.type === 'land') cam.kick(e.impact);
          if (e.type === 'bail') cam.kick(e.speed || 0, true);
        }
      }
      const bp = blendPose(prev, s, clock.alpha);
      const view = Object.assign(Object.create(s), { pos: psm ? psm.apply(bp.pos, s.vel, dt) : bp.pos, yaw: bp.yaw });
      const c = cam.update(dt, view, world, { mode: sc.mode || 0, fov: 70, ...camOpts });
      sk.update(view, dt, world);
      sk.root.updateMatrixWorld(true);
      sk.parts.tilt.getWorldQuaternion(q);
      fwd.set(0, 0, 1).applyQuaternion(q);
      const upv = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
      const l = Math.hypot(c.look.x - c.pos.x, c.look.y - c.pos.y, c.look.z - c.pos.z);
      out.push({
        t, s: { pos: { ...view.pos }, yaw: view.yaw, grounded: s.grounded, grind: !!s.grind, wall: !!s.wallride, bail: s.bail },
        cam: { ...c.pos }, dir: { x: (c.look.x - c.pos.x) / l, y: (c.look.y - c.pos.y) / l, z: (c.look.z - c.pos.z) / l },
        drawnYaw: sk.yawState ? sk.yawState().x : null, heading: Math.atan2(fwd.x, fwd.z), level: Math.hypot(fwd.x, fwd.z) > 0.3, up: { x: upv.x, y: upv.y, z: upv.z },
      });
    }
  }
  return out;
}

// what a viewer feels as jerk, per frame
export function measure(rec, fps = 60, skip = 2) {
  const dt = 1 / fps;
  let camRate = 0, camAcc = 0, riderRate = 0, riderAcc = 0, camAccel = 0;
  let w0 = null, r0 = null, v0 = null, u0 = null, tiltRate = 0, tiltAcc = 0;
  const at = { camRate: 0, camAcc: 0, riderRate: 0, riderAcc: 0, camAccel: 0, tiltRate: 0, tiltAcc: 0 };
  for (let i = 1; i < rec.length; i++) {
    const a = rec[i - 1].dir, b = rec[i].dir;
    // angular velocity of the view as a vector (cross product ≈ axis × angle for small steps)
    const w = { x: (a.y * b.z - a.z * b.y) / dt, y: (a.z * b.x - a.x * b.z) / dt, z: (a.x * b.y - a.y * b.x) / dt };
    const wm = Math.hypot(w.x, w.y, w.z);
    // the camera's own movement, relative to the rider (riding along at speed isn't jerk)
    const v = { x: (rec[i].cam.x - rec[i].s.pos.x - rec[i - 1].cam.x + rec[i - 1].s.pos.x) / dt, y: (rec[i].cam.y - rec[i - 1].cam.y) / dt, z: (rec[i].cam.z - rec[i].s.pos.z - rec[i - 1].cam.z + rec[i - 1].s.pos.z) / dt };
    const rr = rec[i].level && rec[i - 1].level ? wrap(rec[i].heading - rec[i - 1].heading) / dt : null;
    // the rider's lean and pitch (the board's up vector): how fast it tips, and how suddenly that changes
    const ua = rec[i - 1].up, ub = rec[i].up;
    const u = { x: (ua.y * ub.z - ua.z * ub.y) / dt, y: (ua.z * ub.x - ua.x * ub.z) / dt, z: (ua.x * ub.y - ua.y * ub.x) / dt };
    if (i > skip) {
      const um = Math.hypot(u.x, u.y, u.z);
      if (um > tiltRate) { tiltRate = um; at.tiltRate = rec[i].t; }
      if (u0) { const acc = Math.hypot(u.x - u0.x, u.y - u0.y, u.z - u0.z) / dt; if (acc > tiltAcc) { tiltAcc = acc; at.tiltAcc = rec[i].t; } }
      if (wm > camRate) { camRate = wm; at.camRate = rec[i].t; }
      if (w0) { const acc = Math.hypot(w.x - w0.x, w.y - w0.y, w.z - w0.z) / dt; if (acc > camAcc) { camAcc = acc; at.camAcc = rec[i].t; } }
      if (v0) { const acc = Math.hypot(v.x - v0.x, v.z - v0.z) / dt; if (acc > camAccel) { camAccel = acc; at.camAccel = rec[i].t; } }
      if (rr !== null) {
        if (Math.abs(rr) > riderRate) { riderRate = Math.abs(rr); at.riderRate = rec[i].t; }
        if (r0 !== null) { const acc = Math.abs(rr - r0) / dt; if (acc > riderAcc) { riderAcc = acc; at.riderAcc = rec[i].t; } }
      }
    }
    w0 = w; r0 = rr; v0 = v; u0 = u;
  }
  return { camRate, camAcc, riderRate, riderAcc, camAccel, tiltRate, tiltAcc, at };
}

// ---------------- scenarios ----------------
const flatN = () => ({ x: 0, y: 1, z: 0 });
const normalOf = (H) => (x, z) => {
  const e = 0.05, hx = H(x + e, z) - H(x - e, z), hz = H(x, z + e) - H(x, z - e);
  const l = Math.hypot(hx, 2 * e, hz); return { x: -hx / l, y: 2 * e / l, z: -hz / l };
};
const W = (H, rails = []) => ({ size: 1000, round: false, rails, height: H, normal: normalOf(H) });
const flat = () => W(() => 0);
const push = () => ({ push: true });
const none = () => ({});

export const SCENARIOS = {
  // S-turns at speed, flicking the steer from full one way to full the other
  slalom: () => ({ world: flat(), start: { x: 0, z: 0, yaw: 0, speed: 8 },
    plan: [[0.5, push], ...[1, -1, 1, -1, 1].map((d) => [0.7, () => ({ steer: d })])] }),
  // ollie, spin ~150° in the air, land: physics squares the board to the travel line on touchdown
  spinLand: () => ({ world: flat(), start: { x: 0, z: 0, yaw: 0, speed: 7 },
    plan: [[0.4, push], [0.25, () => ({ ollie: true })], [0.32, () => ({ steer: 1 })], [1.2, none]] }),
  // roll off a 1.6 m drop and slam into the flat
  drop: () => ({ world: W((x, z) => (z < 4 ? 1.6 : 0)), start: { x: 0, z: 0, yaw: 0, speed: 7 }, plan: [[0.3, push], [2.0, none]] }),
  // ollie up onto a 0.6 m box, roll along it and off the end: the camera passes over its edges
  box: () => ({ world: W((x, z) => (Math.abs(x) < 2 && z > 6 && z < 16 ? 0.6 : 0)), start: { x: 0, z: 0, yaw: 0, speed: 8 },
    plan: [[0.35, push], [0.2, () => ({ ollie: true })], [3.0, none]] }),
  // glancing ollie into a 4 m wall: wallride along it, the board stands up and the yaw lines up
  wallride: () => ({ world: W((x) => (x > 5 ? 4 : 0)), start: { x: 3.4, z: 0, yaw: Math.atan2(2, 6), speed: 0 },
    setup: (s) => { s.vel = { x: 2, y: 0, z: 6 }; },
    plan: [[0.25, () => ({ ollie: true })], [2.0, none]] }),
  // ollie onto a rail at an angle: the yaw locks to the rail
  grind: () => {
    const rail = { id: 1, kind: 'rail', pts: [[0, 0.5, 2], [0, 0.5, 40]] };
    return { world: W(() => 0, [rail]), start: { x: -2.2, z: 0, yaw: 0.45, speed: 7 },
      plan: [[0.12, () => ({ ollie: true })], [2.0, none]] };
  },
  // flip too late: land mid-flip and slam, then get back up
  bail: () => ({ world: flat(), start: { x: 0, z: 0, yaw: 0, speed: 7 },
    plan: [[0.3, push], [0.25, () => ({ ollie: true })], [0.32, none], [0.03, () => ({ press: 'flip' })], [3.0, none]] }),
  // rolling backwards (fakie) from the start: the camera swings round behind the way you're going
  stanceFlip: () => ({ world: flat(), start: { x: 0, z: 0, yaw: 0, speed: 0 }, setup: (s) => { s.vel = { x: 0, y: 0, z: -3 }; },
    plan: [[2.5, none]] }),
  // up a 30° kicker and off its lip: the board pitches onto the ramp and back level after
  kicker: () => ({ world: W((x, z) => (z > 5 && z < 7.5 ? (z - 5) * 0.58 : 0)), start: { x: 0, z: 0, yaw: 0, speed: 8 },
    plan: [[0.3, push], [2.0, none]] }),
  // a 1/4 pipe: up the transition and back down fakie
  quarter: () => ({ world: W((x, z) => { const r = 3, d = z - 6; return d <= 0 ? 0 : d >= r ? 4 : r - Math.sqrt(r * r - d * d); }), start: { x: 0, z: 0, yaw: 0, speed: 8 },
    plan: [[0.3, push], [3.0, none]] }),
  // a tall building between the rider and the camera's spot as the rider rounds its corner
  corner: () => ({ world: W((x, z) => (x < -0.8 && z < 10 && z > -20 ? 12 : 0)), start: { x: 0, z: 0, yaw: 0, speed: 8 },
    plan: [[0.3, push], [0.9, none], [0.9, () => ({ steer: -1 })], [1.2, none]] }),
};
