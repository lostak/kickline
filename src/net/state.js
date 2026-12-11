// What one skater sends to the others, ~12 times a second: small, and enough to pose the rider.
// Encoded as a flat array so it serialises to ~60 bytes of JSON.
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

export function encodeState(s, t) {
  const f = s.flip ? [r2(s.flip.spec.anim.roll || 0), r2(s.flip.spec.anim.yaw || 0), r2(s.flip.spec.anim.pitch || 0), r2(Math.min(1, s.flip.t / s.flip.dur))] : 0;
  return [
    Math.round(t), r2(s.pos.x), r3(s.pos.y), r2(s.pos.z), r2(s.vel.x), r2(s.vel.y), r2(s.vel.z), r3(s.yaw),
    (s.grounded ? 1 : 0) | (s.bail > 0 ? 2 : 0) | (s.switchStance ? 4 : 0) | (s.grab || s.lip ? 8 : 0),
    r2(s.crouch || 0), r2(s.pushPhase || 0), f,
    s.grind ? [s.grind.name, s.grind.kind === 'slide' ? 1 : 0, r2(s.grind.bal || 0)] : 0,
    s.manual ? [s.manual.name, r2(s.manual.bal || 0)] : 0,
    s.powerslide ? [s.powerslide.side, s.powerslide.save ? 1 : 0, r2(s.powerslide.time), s.powerslide.auto || 0] : 0,
  ];
}

// Back to a skater-shaped object the renderer can pose.
export function decodeState(a) {
  const [t, x, y, z, vx, vy, vz, yaw, fl, crouch, push, f, gr, man, ps] = a;
  return {
    t, pos: { x, y, z }, vel: { x: vx, y: vy, z: vz }, yaw,
    grounded: !!(fl & 1), bail: fl & 2 ? 1 : 0, switchStance: !!(fl & 4), grab: fl & 8 ? {} : null, lip: null,
    crouch, pushPhase: push,
    flip: f ? { t: f[3], dur: 1, spec: { anim: { roll: f[0], yaw: f[1], pitch: f[2] } } } : null,
    grind: gr ? { name: gr[0], kind: gr[1] ? 'slide' : 'straight', bal: gr[2] } : null,
    manual: man ? { name: man[0], bal: man[1] } : null,
    powerslide: ps ? { side: ps[0], save: !!ps[1], time: ps[2], auto: ps[3] || undefined } : null,
  };
}

const lerp = (a, b, k) => a + (b - a) * k;
const lerpAng = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };

// Remote skaters are drawn a little in the past (DELAY ms) so there are two snapshots to blend
// between; if updates stop, they coast forward on their last velocity for up to 250 ms.
export const DELAY = 100;
export class Interp {
  constructor() { this.buf = []; }
  push(snap) {
    if (this.buf.length && snap.t <= this.buf[this.buf.length - 1].t) return;   // late or duplicate
    this.buf.push(snap);
    if (this.buf.length > 30) this.buf.shift();
  }
  sample(now) {
    const b = this.buf;
    if (!b.length) return null;
    const t = now - DELAY;
    if (t <= b[0].t) return b[0];
    for (let i = b.length - 1; i > 0; i--) {
      const a = b[i - 1], c = b[i];
      if (t >= a.t && t <= c.t) {
        const k = (t - a.t) / (c.t - a.t || 1);
        return { ...c, pos: { x: lerp(a.pos.x, c.pos.x, k), y: lerp(a.pos.y, c.pos.y, k), z: lerp(a.pos.z, c.pos.z, k) }, yaw: lerpAng(a.yaw, c.yaw, k) };
      }
    }
    const last = b[b.length - 1], dt = Math.min(250, t - last.t) / 1000;
    return { ...last, pos: { x: last.pos.x + last.vel.x * dt, y: last.pos.y + last.vel.y * dt, z: last.pos.z + last.vel.z * dt } };
  }
  get lastT() { return this.buf.length ? this.buf[this.buf.length - 1].t : -Infinity; }
}
