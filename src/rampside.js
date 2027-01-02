// The sides and backs of ramps. The ground of the app's city is one surface, so where a ramp ends its side was the
// riding surface stretched down to the street: a black slab 16 m tall behind the mega ramp. A wooden ramp now shows the
// timber frame that holds it up (posts, beams, braces, with two more rows of them behind, seen by looking in at an
// angle), and a concrete one shows the panels it was poured in. All of it in the shader: no triangles.

import { ART, COLS, MH, MW } from './murallist.js';

export const POURED = 1.3;      // m: a concrete block this tall was poured in panels, and shows it
const NEAR = 0.7;      // this much of a drop has to happen within a couple of centimeters to be a wall and not a transition

// Is there an upright wall between two points `d` meters apart, one height above the other? A quarter pipe is steep at the
// lip as well, but the steepness is spread out: halve the way towards the bigger drop until about 1.5 cm are left.
export function isDrop(h, ax, az, ya, bx, bz, yb) {
  const all = Math.abs(ya - yb);
  if (all < 0.15 || Math.min(ya, yb) < -0.05) return false;      // (nor the wall of a pool: that one is ridden)
  for (let k = 0; k < 4; k++) {
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, ym = h(mx, mz);
    if (Math.abs(ya - ym) >= Math.abs(ym - yb)) { bx = mx; bz = mz; yb = ym; } else { ax = mx; az = mz; ya = ym; }
  }
  return Math.abs(ya - yb) >= NEAR * all;
}

// Marks the points of an n x n patch of ground that a wall stands on (d.uv[2 p] = 1): the material reads it (parkMaterial).
// `filled`: the height with the platforms on it. Behind the lip of a quarter pipe the surface ends inside its platform:
// nobody sees that wall, and marked, it would show in the last step of the transition.
export function markSides(d, base, n, h, filled = h) {
  let found = 0; const { pos, uv } = d;
  const look = (p, q) => {
    p *= 3; q *= 3;
    if (Math.abs(pos[p + 1] - pos[q + 1]) >= 0.15 && isDrop(h, pos[p], pos[p + 2], pos[p + 1], pos[q], pos[q + 2], pos[q + 1])) {
      const lo = pos[p + 1] < pos[q + 1] ? p : q, hi = lo === p ? q : p; if (filled(pos[lo], pos[lo + 2]) > pos[hi + 1] - 0.1) return;
      uv[p / 3 * 2] = uv[q / 3 * 2] = 1; found++;
    }
  };
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const p = base + a * n + b; if (b < n - 1) look(p, p + 1); if (a < n - 1) look(p, p + n); }
  // beside a platform the last piece of the wall has corners on the street only: they are part of it as well
  const more = [];
  if (found) for (let a = 0; a < n - 1; a++) for (let b = 0; b < n - 1; b++) {
    const p = base + a * n + b, q = [p, p + 1, p + n, p + n + 1], Y = q.map((k) => pos[k * 3 + 1]), low = Math.min(...Y) + 0.01;
    if (Math.max(...Y) - low > 0.14 && q.some((k) => uv[k * 2])) more.push(...q.filter((k) => !uv[k * 2] && pos[k * 3 + 1] <= low));
  }
  for (const k of more) uv[k * 2] = 1;
  return found;
}

// What each side of a box is, in the order of THREE.BoxGeometry (+x, -x, up, down, +z, -z): 0 poured concrete, 1 a timber
// frame, 2 ramp ply, where a transition comes up to it (the lip shows a hand's breadth of the platform behind it), 3 a
// concrete top (`plain`: a platform without a deck of ply)
export function boxSides(f, wood, h, plain = false, e = 0.3) {
  const cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2, up = (x, z) => (!wood ? 0 : h(x, z) > f.h * 0.5 ? 2 : 1);
  return [up(f.x1 + e, cz), up(f.x0 - e, cz), plain ? 3 : 2, 2, up(cx, f.z1 + e), up(cx, f.z0 - e)];
}

// Paintings along the sides of the long concrete ramps (muralart.js), smaller and smaller as the wall comes down.
export const RAMP_ART = { long: 30, high: 9, foot: 0.45, most: 6.2, least: 2.6, share: 0.72, gap: 20, first: 7, out: 0.04, lean: 0 };
/** features: the parts of a concrete ramp. Returns paintings as buildBuildings wants them: [{ art, quads: [{ pts, uv }], z0, z1, h }] */
export function rampArt(features) {
  const A = RAMP_ART, out = [], fine = ART.map((a, i) => i).filter((i) => !ART[i].old);
  for (const f of features) {
    if (f.type !== 'wedge' || f.axis !== 'z') continue;
    const L = f.z1 - f.z0, top = Math.max(f.h0, f.h1); if (L < A.long || top < A.high || Math.min(f.h0, f.h1) > 0) continue;
    const down = f.h0 > f.h1 ? 1 : -1, high = down > 0 ? f.z0 : f.z1, at = (z) => f.h0 + (f.h1 - f.h0) * (z - f.z0) / L;
    for (const side of [-1, 1]) {
      for (let s = A.first + (side > 0 ? 9 : 0); s < L;) {
        // as big as the wall lets it be at its lower end
        let h = A.most; for (let k = 0; k < 12; k++) h = Math.min(h, A.share * at(high + down * Math.min(L, s + h * MW / MH)));
        if (h < A.least) break;
        const w = h * MW / MH, z0 = Math.min(high + down * s, high + down * (s + w)), art = fine[(out.length * 4 + 1) % fine.length], c = art % COLS, r = Math.floor(art / COLS), px = 1.5, n = 4;
        const U = (t) => (c * MW + px + t * (MW - 2 * px)) / (MW * COLS), V = (t) => 1 - (r * MH + px + t * (MH - 2 * px)) / 1024;
        // (the ground is a net of points a quarter of a meter apart: a wall in it leans by that much, from its foot to its top)
        const P = (t, y) => { const z = side < 0 ? z0 + t * w : z0 + w - t * w; return [(side < 0 ? f.x0 : f.x1) + side * (A.lean * (1 - y / at(z)) + A.out), y, z]; }, quads = [];
        for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; quads.push({ pts: [P(a, A.foot), P(b, A.foot), P(b, A.foot + h), P(a, A.foot + h)], uv: [U(a), V(1), U(b), V(0)] }); }
        out.push({ art, quads, z0, z1: z0 + w, h }); s += w + A.gap;
      }
    }
  }
  return out;
}

// needs kH, kN and kConcrete (NOISE_GLSL in render.js)
export const FRAME = { post: 1.22, beam: 2.44, row: 1.22, wide: 0.1 };
export const SIDE_GLSL = `
// how much of a pixel (f meters wide) a line w wide covers, one of them every q meters; far away the average
float kLine(float x, float q, float w, float f) {
  float d = abs(fract(x / q) - 0.5) * q, c = clamp((w * 0.5 - d) / f + 0.5, 0.0, 1.0) * min(1.0, w / f);
  return mix(c, w / q, smoothstep(0.25, 0.9, f / q));
}
// one row of the frame: posts, beams on them, a brace in every other bay
float kRow(vec2 p, float f) {
  float bay = floor(p.x / ${FRAME.beam.toFixed(2)} + 0.25), up = floor(p.y / ${FRAME.beam.toFixed(2)}), way = mod(bay + up, 2.0) < 0.5 ? 1.0 : -1.0;
  float c = max(kLine(p.x, ${FRAME.post.toFixed(2)}, ${FRAME.wide.toFixed(2)}, f), kLine(p.y + 1.1, ${FRAME.beam.toFixed(2)}, 0.16, f));
  return max(c, kLine(p.x + p.y * way + 0.61, ${(FRAME.beam * 2).toFixed(2)}, 0.13, f * 1.4));
}
// p: along the wall and up; s: how far the look moves along it for each meter in; f: size of a pixel
vec3 kFrame(vec2 p, vec2 s, float f) {
  vec3 pine = vec3(0.60, 0.45, 0.28) * (0.8 + 0.3 * kN(p * vec2(9.0, 1.1)));
  vec2 b = p + s * ${FRAME.row.toFixed(2)}, e = b + s * ${FRAME.row.toFixed(2)};
  float c0 = kRow(p, f), c1 = kRow(b, f), c2 = kRow(e, f);
  vec3 c = mix(vec3(0.07, 0.06, 0.052), pine * 0.24, c2);
  c = mix(c, pine * 0.46, c1);
  c = mix(c, c * 0.45, kRow(p + vec2(0.05, -0.04), f) * (1.0 - c0));      // (its edge in shade)
  return mix(c, pine, c0);
}
// Poured in panels: joints, the holes of the ties that held the form, water marks from the top, dirt at the foot
vec3 kPanel(vec3 c, vec2 p, float f) {
  vec2 q = vec2(2.44, 1.22), cell = floor(p / q), r = (fract(p / q) - 0.5) * q;
  c *= 0.93 + 0.12 * kH(cell + 3.7);
  float j = max(kLine(p.x + q.x * 0.5, q.x, 0.024, f), kLine(p.y + q.y * 0.5, q.y, 0.018, f));
  vec2 t = abs(abs(r) - vec2(0.72, 0.31));
  float tie = clamp((0.03 - length(t)) / f + 0.5, 0.0, 1.0) * min(1.0, 0.0036 / (f * f));
  c *= 1.0 - 0.45 * j; c *= 1.0 - 0.6 * tie;
  c *= 1.0 - 0.2 * smoothstep(0.5, 0.85, kN(vec2(p.x * 2.3, p.y * 0.12)));
  return c * (1.0 - 0.28 * smoothstep(1.3, 0.0, p.y + kN(p * vec2(1.4, 0.2)) * 0.6));
}
// The way a face really looks (a point at the foot of a wall is lit like the street it is on), toward whoever sees it
vec3 kFacing(vec3 wp) { return normalize(cross(dFdx(wp), dFdy(wp)) + vec3(0.0, 1e-12, 0.0)); }
vec3 kSide(vec3 c, vec3 wp, vec3 g, float wood) {
  bool x = abs(g.x) > abs(g.z); vec2 p = x ? wp.zy : wp.xy;
  vec3 d = wp - cameraPosition; float f = length(d), k = max(-dot(d, g), 0.12 * f);
  f = max(f * ${(0.0016).toFixed(4)} * min(f / k, 4.0), 0.002);
  return wood > 0.5 ? kFrame(p, (x ? d.zy : d.xy) / k, f) : kPanel(c, p, f);
}
`;
