// Draws the people on the sidewalks (people.js): one instanced mesh for everybody, walking in the vertex
// shader (hips, knees and arms swing with the ground they cover, so feet don't slide), each with their own
// clothes, hair, skin and height, and one more for the soft shadows under them. Two draw calls. On Medium and High they
// are made like the rider (rider.js): a face, one of three haircuts, bare or covered arms that bend at the elbow, and
// some of them a cap or a backpack; all of it in the one shape, and the shader leaves out what somebody hasn't got.
import * as THREE from '../vendor/three.module.min.js';
import { SKULL, EYE, loft as round, ball, nose, smile, hairGeo, shoe } from './rider.js';
import { afterSun, skin } from './sss.js';
import { SWING, KNEE, EVEN, CARRY, HEEL_IN, TOE_OFF } from './people.js';
import { THIGH, SHIN, ANKLE, HIP, SHOULDER, ELBOW, WRIST, NECK } from './body.js';
import { FIT } from './cyclists.js';
import { BEHIND, SEAT } from './scooters.js';
import { MATTER, matter } from './matter.js';
import { dressed } from './clothes.js';

// slots: whose colour a vertex takes; parts: what it hangs from
const SKIN = 0, TOP = 1, LEGS = 2, HAIR = 3, SHOE = 4, INK = 5, SLEEVE = 6, CAP = 7, BAG = 8, HELMET = 9, HEM = 10, SCARF = 11, WOOL = 12;
const BODY = 0, THIGH_L = 1, THIGH_R = 2, SHIN_L = 3, SHIN_R = 4, ARM_L = 5, ARM_R = 6, FORE_L = 7, FORE_R = 8;
export { ELBOW };
export const SIT = { hip: 1.52, up: 0.085 };      // somebody who sits: how far forward the thighs go; m from the seat up to the hip
export const seatDrop = (scale) => (SIT.up - HIP) * scale;      // from the seat to where the feet would be if they stood in the same place
// what somebody has, as one number for the shader: a haircut (0 short, 1 long, 2 tied back) and yes or no to the rest
export const kindOf = (l) => (l.cut || 0) + (l.sleeves ? 4 : 0) + (l.cap ? 8 : 0) + (l.bag ? 16 : 0) + (l.white ? 32 : 0) + (l.helmet ? 512 : 0) + (l.on || 0);      // (64: an umbrella, 128: sits, 256: rides a bike, 1024: that is a scooter, 2048: behind on it; from 4096 up: clothes.js)

export const personGeometry = (low = false, far = false) => (low ? plainPerson() : shapedPerson(far));
// far: the same body for somebody further away than CLEAR, with half the faces and nothing too small to see from there
export const CLEAR = 14;       // m
function shapedPerson(far = false) {
  const loft = far ? (rows, n, ends) => round(rows, Math.max(4, Math.round(n * 0.56)), ends) : round, hair = (k) => hairGeo(k, null, far ? 10 : 20);
  const pos = [], nor = [], tag = [], alt = [], alt2 = [], idx = [];
  // others: the same points in the other haircuts
  const add = (g, sl, pt, others = null) => {
    const at = tag.length / 2, p = g.attributes.position, m = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(m.getX(i), m.getY(i), m.getZ(i)); tag.push(sl, pt);
      for (const [to, o] of [[alt, 0], [alt2, 1]]) { const q = others ? others[o].attributes.position : p; to.push(q.getX(i), q.getY(i), q.getZ(i)); }
    }
    for (let i = 0; i < g.index.count; i++) idx.push(at + g.index.getX(i));
  };
  const head = (g) => g.clone().scale(0.93, 0.93, 0.93).rotateY(-Math.PI / 2).translate(0, 1.642, 0.004);   // (a rider faces +x, a walker +z)
  for (const s of [0, 1]) {
    const k = s ? -1 : 1, x = 0.095 * k, ax = 0.196 * k, knee = HIP - THIGH;
    add(loft([[knee - 0.045, 0.045, 0.045], [knee - 0.02, 0.064, 0.064], [knee + 0.03, 0.068, 0.068], [knee + 0.2, 0.078, 0.08], [HIP - 0.06, 0.084, 0.092], [HIP + 0.02, 0.07, 0.08]], 9, { low: knee - 0.055 }).translate(x * 0.92, 0, 0), LEGS, THIGH_L + s);
    add(loft([[0.062, 0.05, 0.052], [0.066, 0.061, 0.064], [0.1, 0.064, 0.067], [0.14, 0.057, 0.06], [knee - 0.12, 0.06, 0.063], [knee, 0.066, 0.066], [knee + 0.035, 0.045, 0.045]], 9).translate(x, 0, 0), LEGS, SHIN_L + s);
    add(shoe(far ? 5 : 8).translate(x, -0.016, 0.02), SHOE, SHIN_L + s);
    add(loft([[ELBOW - 0.035, 0.028, 0.028], [ELBOW - 0.01, 0.042, 0.042], [ELBOW + 0.08, 0.046, 0.048], [SHOULDER - 0.06, 0.053, 0.058], [SHOULDER - 0.01, 0.052, 0.056], [SHOULDER + 0.018, 0.036, 0.04]], 8, { high: SHOULDER + 0.03 }).translate(ax, 0, 0), TOP, ARM_L + s);
    add(loft([[0.888, 0.026, 0.028], [0.89, 0.03, 0.032], [0.97, 0.034, 0.036], [ELBOW - 0.06, 0.04, 0.042], [ELBOW, 0.042, 0.042], [ELBOW + 0.03, 0.026, 0.026]], 8).translate(ax, 0, 0), SLEEVE, FORE_L + s);
    add(loft([[0.79, 0.009, 0.016, -0.012 * k, 0.012], [0.82, 0.014, 0.03, -0.006 * k, 0.008], [0.86, 0.016, 0.034, 0, 0.004], [0.9, 0.017, 0.024]], 6, { low: 0.782 }).translate(ax, 0, 0), SKIN, FORE_L + s);
    if (far) continue; add(loft([[0.815, 0.007, 0.007, -0.004 * k, 0.05], [0.84, 0.0095, 0.0095, 0, 0.044], [0.87, 0.011, 0.011, 0, 0.026]], 5, { low: 0.808 }).translate(ax, 0, 0), SKIN, FORE_L + s);
    add(head(ball(-0.008, -0.008, 0.098 * k, 0.018, 0.029, 0.01, 5, 3)), SKIN, BODY);
    add(head(ball(EYE.x - 0.002, EYE.y, EYE.z * k, 0.006, 0.0095, 0.0125, 5, 3)), INK, BODY);
    add(head(ball(0.103, 0.033, 0.043 * k, 0.008, 0.0045, 0.022, 5, 2)), HAIR, BODY);
  }
  add(loft([[0.785, 0.08, 0.07], [0.81, 0.14, 0.105], [0.88, 0.162, 0.115], [0.94, 0.155, 0.11]], 10, { low: 0.775 }), LEGS, BODY);
  add(loft([[0.888, 0.158, 0.112], [0.892, 0.17, 0.122], [0.98, 0.164, 0.118], [1.1, 0.156, 0.11], [1.25, 0.176, 0.12], [1.36, 0.192, 0.115], [1.42, 0.186, 0.103], [1.455, 0.142, 0.086], [1.485, 0.085, 0.068], [1.507, 0.056, 0.056]], 12), TOP, BODY);
  add(loft([[1.46, 0.05, 0.05], [1.56, 0.046, 0.05, 0, 0.006]], 8), SKIN, BODY);
  add(head(loft(SKULL, 10, { low: -0.131, high: 0.133 })), SKIN, BODY); if (!far) { add(head(nose()), SKIN, BODY); add(head(smile()), INK, BODY); }
  add(head(hair('short')), HAIR, BODY, [head(hair('long')), head(hair('tail'))]);
  add(head(loft([[0.034, 0.126, 0.114], [0.08, 0.125, 0.113, -0.002], [0.115, 0.104, 0.095, -0.006], [0.14, 0.066, 0.06, -0.008]], 10, { high: 0.152 }).rotateZ(0.08)), CAP, BODY);
  add(head(loft([[0.041, 0.07, 0.085, 0.13], [0.048, 0.07, 0.085, 0.13]], 10).rotateZ(-0.05)), CAP, BODY);
  add(head(loft([[0.03, 0.134, 0.118, -0.004], [0.036, 0.146, 0.128, -0.004], [0.08, 0.148, 0.128, -0.006], [0.125, 0.128, 0.108, -0.012], [0.16, 0.09, 0.074, -0.018], [0.176, 0.04, 0.034, -0.02]], 10, { high: 0.179 }).rotateZ(0.05)), HELMET, BODY);
  add(loft([[1.0, 0.11, 0.05, 0, -0.16], [1.03, 0.135, 0.075, 0, -0.165], [1.2, 0.138, 0.078, 0, -0.165], [1.36, 0.12, 0.06, 0, -0.15], [1.41, 0.07, 0.035, 0, -0.13]], 10), BAG, BODY);
  // for the cold (clothes.js): a coat's skirt, a scarf with one end down the front, a wool hat with its brim turned up
  add(loft([[0.69, 0.187, 0.158], [0.71, 0.188, 0.158], [0.8, 0.186, 0.148], [0.91, 0.18, 0.134]], 10), HEM, BODY);
  add(loft([[1.452, 0.082, 0.08, 0, 0.004], [1.47, 0.1, 0.1, 0, 0.008], [1.505, 0.1, 0.1, 0, 0.01], [1.528, 0.08, 0.08, 0, 0.01]], 8), SCARF, BODY);
  add(loft([[1.2, 0.03, 0.012, 0.045, 0.142], [1.42, 0.03, 0.016, 0.042, 0.122], [1.475, 0.024, 0.016, 0.036, 0.094]], 5), SCARF, BODY);
  add(head(loft([[0.018, 0.13, 0.116, -0.004], [0.024, 0.141, 0.126, -0.004], [0.064, 0.139, 0.124, -0.006], [0.11, 0.122, 0.108, -0.01], [0.15, 0.08, 0.07, -0.014], [0.168, 0.034, 0.03, -0.016]], 10, { high: 0.172 }).rotateZ(0.1)), WOOL, BODY);
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['aTag', tag, 2], ['aAlt', alt, 3], ['aAlt2', alt2, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  return g;
}
function plainPerson(low = true) {
  const n = low ? 5 : 8, pos = [], nor = [], slot = [], part = [];
  const add = (g, sl, pt) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(m.getX(i), m.getY(i), m.getZ(i)); slot.push(sl); part.push(pt); } g.dispose(); };
  // a limb from y0 (top) to y1, radii r0 to r1
  const limb = (x, z, y0, y1, r0, r1) => new THREE.CylinderGeometry(r0, r1, y0 - y1, n, 1, low).translate(x, (y0 + y1) / 2, z);
  for (const s of [0, 1]) {
    const x = s ? -0.095 : 0.095, ax = s ? -0.225 : 0.225;
    add(limb(x * 0.92, 0, HIP - 0.01, HIP - THIGH - 0.02, 0.092, 0.066), LEGS, THIGH_L + s);
    add(limb(x, 0, HIP - THIGH + 0.02, 0.07, 0.066, 0.05), LEGS, SHIN_L + s);
    add(new THREE.BoxGeometry(0.095, 0.085, 0.26).translate(x, 0.043, 0.055), SHOE, SHIN_L + s);
    add(new THREE.SphereGeometry(0.058, n, low ? 2 : 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(ax * 0.92, SHOULDER - 0.012, 0), TOP, ARM_L + s);
    add(limb(ax * 0.92, 0, SHOULDER - 0.01, 1.0, 0.058, 0.044), TOP, ARM_L + s);
    add(limb(ax * 0.92, 0.01, 1.01, 0.8, 0.034, 0.03), SKIN, ARM_L + s);
  }
  add(new THREE.CylinderGeometry(1, 0.86, 0.2, low ? 6 : 10).scale(0.158, 1, 0.113).translate(0, 0.9, 0), LEGS, BODY);
  const torso = [[0.875, 0.182, 0.13], [1.06, 0.15, 0.105], [1.26, 0.19, 0.12], [1.42, 0.2, 0.11], [1.49, 0.07, 0.065]], T = low ? 6 : 10;
  const tg = new THREE.CylinderGeometry(1, 1, 1, T, torso.length - 1, true), p = tg.attributes.position;
  for (let i = 0; i < p.count; i++) { const r = torso[torso.length - 1 - Math.floor(i / (T + 1))]; p.setXYZ(i, p.getX(i) * r[1], r[0], p.getZ(i) * r[2]); }
  tg.computeVertexNormals(); add(tg, TOP, BODY);
  add(limb(0, 0, 1.56, 1.45, 0.05, 0.055), SKIN, BODY);
  add(new THREE.SphereGeometry(0.105, low ? 6 : 10, low ? 5 : 8).scale(0.92, 1.18, 1).translate(0, 1.645, 0.012), SKIN, BODY);
  add(new THREE.SphereGeometry(0.12, low ? 6 : 10, low ? 3 : 5, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.95, 1.12, 1.04).rotateX(-0.42).translate(0, 1.662, -0.014), HAIR, BODY);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aTag', new THREE.Float32BufferAttribute(slot.flatMap((q, i) => [q, part[i]]), 2));
  return g;
}

const f = (x) => x.toFixed(4), yz = ([z, y]) => `vec2(${f(y)}, ${f(z)})`;
const NUMBERS = {
  LEAN0: f(FIT.down.lean), LEAN1: f(FIT.lean), HIP0: yz(FIT.down.hip), HIP1: yz(FIT.hip), NECK: f(NECK), HIP: f(HIP), TRUNK: f(SHOULDER - HIP), GRIP: yz(FIT.grip), WIDE: f(FIT.grip[2] - 0.196), SHOULDER: f(SHOULDER), WRIST: f(WRIST), ARM: f(SHOULDER - WRIST), UPPER: f(SHOULDER - ELBOW), FORE: f(ELBOW - WRIST),
  ELBOW: f(ELBOW), BOTTOM: yz(FIT.bottom), CRANK: f(FIT.crank), FOOT: yz(FIT.foot), DOWN: yz(FIT.down.foot), THIGH: f(THIGH), S_LEAN: f(SEAT.lean), S_HIP: yz(SEAT.hip), S_GRIP: yz(SEAT.grip), S_WIDE: f(SEAT.grip[2] - 0.196), S_FOOT: yz(SEAT.foot), S_DOWN: yz(SEAT.down.foot), S_OUT: f(SEAT.down.out), B_LEAN: f(BEHIND.lean), B_HIP: yz(BEHIND.hip), B_GRIP: yz(BEHIND.grip), B_WIDE: f(BEHIND.grip[2] - 0.196), B_FOOT: yz(BEHIND.foot), B_OUT: f(BEHIND.out), CALF: f(HIP - THIGH - ANKLE), OUT: f(FIT.down.out), ANKLE: f(ANKLE), KNEE: f(HIP - THIGH),
};
export const HEAD = `
attribute vec2 aTag; attribute vec4 aWalk; attribute vec3 aSkin, aTop, aLegs, aHair;
varying vec3 vWear; varying float vBare;
#define aSlot aTag.x
#define aPart aTag.y
bool has(float bit) { return mod(floor(aWalk.w / bit), 2.0) > 0.5; }
bool gloved() { return aPart > 4.5 && has(8192.0); }
bool shins() { return aPart > 2.5 && aPart < 4.5 && has(4096.0); }
vec3 wool() { float k = mod(floor(aWalk.w / 65536.0), 8.0); return k > 6.5 ? vec3(0.03) : k > 5.5 ? vec3(0.5, 0.47, 0.42) : pow(0.48 + 0.17 * cos(6.28318 * (k / 6.0 + vec3(0.0, 0.33, 0.67))), vec3(2.0)); }
vec2 spin(vec2 q, float a) { float c = cos(a), s = sin(a); return vec2(q.x * c + q.y * s, q.y * c - q.x * s); }   // (y, z), a > 0 swings the bottom forward
// two joints that put the end of a limb at t = (y, z) of where it hangs: how far each swings forward (cyclists.js reach)
vec2 bend(vec2 t, float a, float b, float knee) {
  float d = clamp(length(t), abs(a - b) + 0.002, a + b - 0.002);
  return vec2(atan(t.y, -t.x) + knee * acos((a * a + d * d - b * b) / (2.0 * a * d)), 3.14159265 - acos((a * a + b * b - d * d) / (2.0 * a * b)));
}
void turn(inout vec3 q, inout vec3 m, vec2 from, float a, vec2 to) { q.yz = spin(q.yz - from, a) + to; m.yz = spin(m.yz, a); }
// On a bike (cyclists.js seat): aWalk.x how far the pedals are round, y: 1 riding, 0 waiting with a foot down, z: 1 the left one
void rides(inout vec3 q, inout vec3 m) {
  float on = aWalk.y, motor = has(1024.0) ? 1.0 : 0.0, lean = mix(mix(%LEAN0%, %LEAN1%, on), %S_LEAN%, motor), right = mod(aPart, 2.0) < 0.5 ? 1.0 : 0.0, side = 1.0 - 2.0 * right; vec2 hip = mix(mix(%HIP0%, %HIP1%, on), %S_HIP%, motor);
  bool behind = has(2048.0); if (behind) { on = 1.0; lean = %B_LEAN%; hip = %B_HIP%; }
  if (aPart < 0.5) { turn(q, m, vec2(%NECK%, 0.0), 0.8 * lean * smoothstep(%NECK% - 0.03, %NECK% + 0.06, q.y), vec2(%NECK%, 0.0)); turn(q, m, vec2(%HIP%, 0.0), -lean, hip); return; }
  if (aPart > 4.5) {
    vec2 hangs = hip + %TRUNK% * vec2(cos(lean), sin(lean)), to = (behind ? %B_GRIP% : mix(%GRIP%, %S_GRIP%, motor)) - hangs; q.x += side * (behind ? %B_WIDE% : mix(%WIDE%, %S_WIDE%, motor)) * smoothstep(%SHOULDER%, %WRIST%, q.y);
#ifdef PLAIN
    q.y = %SHOULDER% + (q.y - %SHOULDER%) * length(to) / %ARM%; turn(q, m, vec2(%SHOULDER%, 0.0), atan(to.y, -to.x), hangs); return;
#endif
    vec2 arm = bend(to, %UPPER%, %FORE%, -1.0); if (aPart > 6.5) turn(q, m, vec2(%ELBOW%, 0.0), arm.y, vec2(%ELBOW%, 0.0)); turn(q, m, vec2(%SHOULDER%, 0.0), arm.x, hangs); return;
  }
  float a = aWalk.x + right * 3.14159265, down = (1.0 - on) * (abs(right + aWalk.z - 1.0) < 0.5 ? 1.0 : 0.0);
  vec2 foot = mix(mix(%BOTTOM% + %CRANK% * vec2(cos(a), sin(a)) + %FOOT%, %S_FOOT%, motor), mix(%DOWN%, %S_DOWN%, motor), down); if (behind) { foot = %B_FOOT%; q.x += side * %B_OUT% * smoothstep(%HIP%, %KNEE%, q.y); }
  vec2 leg = bend(foot - hip, %THIGH%, %CALF%, 1.0); q.x += side * mix(%OUT%, %S_OUT%, motor) * down * (1.0 - q.y / %HIP%);
  if (aSlot > 3.5 && aSlot < 4.5) turn(q, m, vec2(%ANKLE%, 0.0), leg.y - leg.x, vec2(%ANKLE%, 0.0));      // the foot stays flat
  if (aPart > 2.5) turn(q, m, vec2(%KNEE%, 0.0), -leg.y, vec2(%KNEE%, 0.0));
  turn(q, m, vec2(%HIP%, 0.0), leg.x, hip);
}
void limbs(inout vec3 q, inout vec3 m) {
  if (has(256.0)) { rides(q, m); return; }
  if (aPart < 0.5) return;
  float right = mod(aPart, 2.0) < 0.5 ? 1.0 : 0.0, sits = has(128.0) ? 1.0 : 0.0, held = right > 0.5 && has(64.0) ? 1.0 : 0.0, ph = aWalk.x + right * 3.14159265, amp = aWalk.y;
  if (aPart > 6.5) { float e = 0.16 + amp * (0.22 + 0.24 * max(0.0, -sin(ph))) + aWalk.z * 0.5; e = mix(mix(e, 0.95, sits * (1.0 - aWalk.z)), 1.9, held); q.yz = spin(q.yz - vec2(${f(ELBOW)}, 0.0), e) + vec2(${f(ELBOW)}, 0.0); m.yz = spin(m.yz, e); }   // the elbow, most as the hand comes forward
  if (aPart > 4.5) {
    float a = -${f(SWING * 0.8)} * amp * sin(ph) + aWalk.z * 2.1;                       // arms swing against the legs; up when startled; one holds an umbrella (rain.js)
    a = mix(mix(a, 0.36 + 0.12 * sin(ph), sits * (1.0 - aWalk.z)), 0.2 + 0.03 * sin(ph), held);      // (hands in the lap, somebody who sits)
    q.yz = spin(q.yz - vec2(${f(SHOULDER)}, 0.0), a) + vec2(${f(SHOULDER)}, 0.0); m.yz = spin(m.yz, a); return;
  }
  float hip = ${f(SWING / Math.asin(EVEN))} * amp * asin(${f(EVEN)} * sin(ph)) + ${f(CARRY)} * amp * pow(max(0.0, cos(ph)), 2.0), knee = ${f(KNEE)} * amp * pow(max(0.0, cos(ph)), 1.5);
  hip = mix(hip, ${f(SIT.hip)}, sits); knee = mix(knee, ${f(SIT.hip)} - 0.22 * max(0.0, sin(ph)), sits);      // (one foot a bit further out than the other)
  if (aSlot > 3.5 && aSlot < 4.5) {                                                                      // the shoe turns at the ankle: flat on the ground, not stiff on the shin
    float tip = amp * (${f(HEEL_IN)} * smoothstep(0.7, 1.0, sin(ph)) - ${f(TOE_OFF)} * smoothstep(0.6, 1.0, -sin(ph))) - (hip - knee);
    q.yz = spin(q.yz - vec2(${f(ANKLE)}, 0.0), tip) + vec2(${f(ANKLE)}, 0.0); m.yz = spin(m.yz, tip);
  }
  if (aPart > 2.5) { q.yz = spin(q.yz - vec2(${f(HIP - THIGH)}, 0.0), -knee) + vec2(${f(HIP - THIGH)}, 0.0); m.yz = spin(m.yz, -knee); }
  q.yz = spin(q.yz - vec2(${f(HIP)}, 0.0), hip) + vec2(${f(HIP)}, 0.0); m.yz = spin(m.yz, hip);
}
`.replace(/%(\w+)%/g, (_, k) => NUMBERS[k]);

// Medium and High: the haircut, and what somebody hasn't got gone to a point inside them
const SHAPED = `
void shaped(inout vec3 q) {
  if (aSlot > 2.5 && aSlot < 3.5) { float cut = mod(aWalk.w, 4.0); q = cut < 0.5 ? q : cut < 1.5 ? aAlt : aAlt2; }
  if ((aSlot > 6.5 && aSlot < 7.5 && !has(8.0)) || (aSlot > 7.5 && aSlot < 8.5 && !has(16.0)) || (aSlot > 8.5 && aSlot < 9.5 && !has(512.0))
    || (aSlot > 9.5 && aSlot < 10.5 && (!has(8192.0) || has(128.0) || has(256.0))) || (aSlot > 10.5 && aSlot < 11.5 && !has(16384.0)) || (aSlot > 11.5 && !has(32768.0))) q = vec3(0.0, 1.3, 0.0);      // (who sits has the coat's skirt under them)
  else if (aSlot > 9.5 && aSlot < 10.5) q.z += sign(q.z) * aWalk.y * 0.32 * (0.91 - q.y);      // (and gives way to the legs)
  else if (has(8192.0) && ((aSlot > 0.5 && aSlot < 1.5) || (aSlot > 5.5 && aSlot < 6.5))) q += normal * 0.014;      // (a coat is thick)
}
vec3 worn() {
  if (aSlot < 0.5) return gloved() ? vec3(0.03) : aSkin; if (aSlot < 1.5) return aTop; if (aSlot < 2.5) return shins() ? aSkin : aLegs; if (aSlot < 3.5) return aHair;
  if (aSlot < 4.5) return has(32.0) ? vec3(0.72) : vec3(0.05); if (aSlot < 5.5) return vec3(0.02);
  if (aSlot > 10.5) return wool(); if (aSlot > 9.5) return aTop;
  if (aSlot > 8.5) return has(32.0) ? vec3(0.62) : aTop * 0.5 + 0.02;
  if (aSlot < 6.5) return has(4.0) ? aTop : aSkin; return aSlot < 7.5 ? aLegs * 1.25 + 0.02 : mix(aLegs, aTop, 0.3);
}
`;
// An umbrella in their right hand, up in the rain: eight panels between ribs, a shaft and a handle; coat: 1 takes its colour
export const BROLLY = { x: -0.15, z: 0.28, hand: 1.2, top: 2.2, r: 0.56, share: 6 };       // (share: of 8 people, how many have one with them)
const CLOTHS = ['#1b1d22', '#1b1d22', '#23304f', '#7a1f24', '#2f5b4a', '#c9a227'];
export function brollyGeometry() {
  const pos = [], nor = [], col = [], { x, z, hand, top, r } = BROLLY, tri = (a, b, c, k) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; for (const p of [a, b, c]) { pos.push(...p); nor.push(...n.map((v) => v / l)); col.push(k, k, k); } };
  const at = (i, q, y) => [x + Math.cos(i / 8 * 6.28319) * q, y, z + Math.sin(i / 8 * 6.28319) * q];
  for (let i = 0; i < 8; i++) { const k = i % 2 ? 1 : 0.9, a = at(i, r * 0.6, top - 0.08), b = at(i + 1, r * 0.6, top - 0.08), m = at(i + 0.5, r * 0.93, top - 0.235); tri([x, top, z], b, a, k); tri(a, b, m, k); tri(a, m, at(i, r, top - 0.27), k); tri(b, at(i + 1, r, top - 0.27), m, k); }
  for (let i = 0; i < 4; i++) { const P = (j, y, q) => [x + Math.cos((j + 0.5) * 1.5708) * q, y, z + Math.sin((j + 0.5) * 1.5708) * q]; for (const [y0, y1, q, k] of [[hand, top + 0.06, 0.009, 0.25], [hand - 0.1, hand + 0.04, 0.018, 0.12]]) { tri(P(i, y0, q), P(i, y1, q), P(i + 1, y1, q), k); tri(P(i, y0, q), P(i + 1, y1, q), P(i + 1, y0, q), k); } }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g;
}
export const FAR = 35, HOP = 0.15;              // m
const VIEW = new THREE.Matrix4(), OUT = new THREE.Matrix4(), EDGES = new THREE.Frustum(), ROUND = new THREE.Sphere(new THREE.Vector3(), 1.6);
// over to its left about where its wheels stand; s: the sine of how far (scooterview.js rideAt is the same)
export function tipped(m, s) { const e = m.elements, c = Math.sqrt(1 - s * s); for (let i = 0; i < 3; i++) { const x = e[i], y = e[4 + i]; e[i] = x * c - y * s; e[4 + i] = y * c + x * s; } return m; }
export class PeopleView {
  constructor({ max, low = false }) {
    this.max = max; this.root = new THREE.Group(); this.root.name = 'people';
    const inst = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    const mat = matter('cloth', { color: 0xffffff });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + (low ? '\n#define PLAIN' : '') + HEAD + (low ? '' : 'attribute vec3 aAlt, aAlt2;' + SHAPED))
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); vec3 walked = vec3(position); ' + (low ? '' : 'shaped(walked); ') + 'limbs(walked, objectNormal);\n  vBare = (aSlot < 0.5 && !gloved()) || (aSlot > 1.5 && aSlot < 2.5 && shins()) ? 1.0 : 0.0; vWear = ' + (low ? 'aSlot < 0.5 ? (gloved() ? aTop : aSkin) : aSlot < 1.5 ? aTop : aSlot < 2.5 ? (shins() ? aSkin : aLegs) : aSlot < 3.5 ? (has(32768.0) ? wool() : aHair) : vec3(0.05);' : 'worn();'))
        .replace('#include <begin_vertex>', 'vec3 transformed = walked;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWear; varying float vBare;').replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vWear;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  if (vBare > 0.5) roughnessFactor = ' + MATTER.skin[0].toFixed(2) + ';')
        .replace('#include <lights_fragment_begin>', afterSun(skin('vBare')));
    };
    mat.customProgramCacheKey = () => (low ? 'people' : 'people shaped');
    // everybody of one shape: { mesh, walk, wear, who }. The view itself is that for those near you, `far` for the rest (not on Low, where all are plain)
    const make = (o, g) => {
      o.walk = inst(4); g.setAttribute('aWalk', o.walk); o.wear = {}; for (const [k, a] of [['skin', 'aSkin'], ['top', 'aTop'], ['legs', 'aLegs'], ['hair', 'aHair']]) { o.wear[k] = inst(3); g.setAttribute(a, o.wear[k]); }
      o.mesh = new THREE.InstancedMesh(g, mat, max); o.mesh.frustumCulled = false; o.mesh.receiveShadow = true; o.mesh.count = 0; o.who = []; return o;
    };
    make(this, personGeometry(low)); this.far = low ? null : make({}, personGeometry(false, true));
    const N = 32, px = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const r = Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2), v = Math.round(255 * 0.5 * Math.max(0, 1 - r) ** 1.2), o = (j * N + i) * 4; px[o] = px[o + 1] = px[o + 2] = v; px[o + 3] = 255; }
    const tex = new THREE.DataTexture(px, N, N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, alphaMap: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), max);
    this.shade.frustumCulled = false; this.shade.renderOrder = 4; this.shade.count = 0;
    const all = [this.mesh, this.shade]; if (this.far) all.push(this.far.mesh); for (const m of all) m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.root.add(...all); this.m = new THREE.Matrix4(); this.c = new THREE.Color(); this.eye = new THREE.Vector3(); this.feet = []; this.wears = new WeakMap();
  }
  // from: where it is seen from. Somebody far off gets the ground under their feet looked up every HOP metres, not every frame
  update(folk, height, from = null, rain = 0) {
    this.wet = rain > 0.1; if (this.wet && !this.brolly) this.addBrollies(); this.folk = folk; const n = Math.min(this.max, folk.length); for (let i = 0; i < n; i++) this.ground(i, folk[i], height, from); this.feet.length = n; if (!this.seen) this.lay();
  }
  /** Before each frame: only who is in the picture is drawn (a body is two thousand triangles), and not behind a house. A little more than that: the rest of a step, a hat, a long shadow's start */
  cull(camera, houses = null) { this.seen = true; if (this.folk) { VIEW.multiplyMatrices(camera.projectionMatrix, OUT.copy(camera.matrixWorld).invert()); this.lay(EDGES.setFromProjectionMatrix(VIEW), houses, this.eye.setFromMatrixPosition(camera.matrixWorld)); } }
  /** What they have on, for so many °C (clothes.js). Nobody changes while you look at them: those near you in the picture wait until they are out of it */
  on(w, seen) {
    const t = this.temp === undefined ? null : this.temp, was = this.wears.get(w); if (was && was.look === w.look && (was.t === t || seen)) return was.c;
    const c = dressed(w.look, t); this.wears.set(w, { look: w.look, t, c }); return c;
  }
  lay(edges = null, houses = null, eye = null) {
    const { m, c, folk, far } = this, sets = far ? [this, far] : [this]; let up = 0, all = 0; for (const o of sets) { o.n = 0; o.dressed = false; }
    for (let k = 0; k < this.feet.length; k++) {
      const w = folk[k], s = w.scale * (w.rides ? w.grow : 1), y = this.feet[k].y, bob = w.rides ? 0 : 0.022 * w.amp * Math.cos(w.phase * 2);     // (tallest with the legs together)
      if (edges) { ROUND.center.set(w.x, y + 1, w.z); if (!edges.intersectsSphere(ROUND) || (houses && houses.hides(w.x - 0.8, y + 2.6, w.z - 0.8, w.x + 0.8, w.z + 0.8))) { this.on(w, false); continue; } }
      const on = this.on(w, !!edges && !!eye && (w.x - eye.x) ** 2 + (w.z - eye.z) ** 2 < FAR * FAR), o = far && eye && (w.x - eye.x) ** 2 + (w.z - eye.z) ** 2 > CLEAR * CLEAR ? far : this, i = o.n++;
      m.set(w.dz * s, 0, w.dx * s, w.x, 0, s, 0, y + bob - 0.02 * w.amp, -w.dx * s, 0, w.dz * s, w.z, 0, 0, 0, 1);
      // (on a bike: as the bike stands, on a hill too)
      if (w.rides) { const u = w.rise, h = Math.sqrt(1 - u * u); m.set(w.dz * s, -w.dx * u * s, w.dx * h * s, w.x, 0, h * s, u * s, y, -w.dx * s, -w.dz * u * s, w.dz * h * s, w.z, 0, 0, 0, 1); if (w.tilt) tipped(m, w.tilt); }
      o.mesh.setMatrixAt(i, m);
      const own = this.wet && !w.sit && !w.play && !w.rides && w.look.brolly < BROLLY.share; if (own) { this.brolly.setMatrixAt(up, m); this.brolly.setColorAt(up++, c.setStyle(CLOTHS[w.look.brolly])); }
      if (w.rides) m.set(w.dz * 0.6 * s, 0, w.dx * w.grow * 1.9, w.x, 0, 1, w.rise * 1.9, y + 0.025, -w.dx * 0.6 * s, 0, w.dz * w.grow * 1.9, w.z, 0, 0, 0, 1);
      else m.set(0.75, 0, 0, w.x, 0, 1, 0, (w.sit ? w.foot : y) + 0.02, 0, 0, 0.75, w.z, 0, 0, 0, 1); if (!w.behind) this.shade.setMatrixAt(all++, m);
      o.walk.setXYZW(i, w.phase, w.amp, w.alarm, kindOf(on) + (own ? 64 : 0) + (w.sit ? 128 : 0) + (w.rides ? 256 : 0) + (w.moped ? 1024 : 0) + (w.behind ? 2048 : 0));
      if (o.who[i] !== on) { o.who[i] = on; o.dressed = true; for (const q in o.wear) { c.setStyle(on[q]); o.wear[q].setXYZ(i, c.r, c.g, c.b); } }
    }
    for (const { mesh, walk, wear, n, dressed } of sets) { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = walk.needsUpdate = true; if (dressed) for (const q in wear) wear[q].needsUpdate = true; }
    this.shade.count = all; this.shade.visible = all > 0; if (all) this.shade.instanceMatrix.needsUpdate = true;
    if (this.brolly) { this.brolly.count = up; this.brolly.visible = up > 0; if (up) this.brolly.instanceMatrix.needsUpdate = this.brolly.instanceColor.needsUpdate = true; }
  }
  // basketballs (hangout.js): made when there is a court near, shown when their program is ready
  drawBalls(balls, ready) {
    if (!balls.length && !this.ball) return;
    if (!this.ball) { const b = this.ball = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 12, 9), new THREE.MeshStandardMaterial({ color: '#b4541a', roughness: 0.8 }), 2); b.frustumCulled = false; b.visible = false; b.name = 'balls'; b.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (this.lit) this.lit(b); this.root.add(b); ready([b]).then(() => { this.rolls = true; }); }
    const b = this.ball; b.count = Math.min(2, balls.length); b.visible = !!this.rolls && b.count > 0; for (let i = 0; i < b.count; i++) b.setMatrixAt(i, this.m.makeTranslation(balls[i].x, balls[i].y, balls[i].z)); b.instanceMatrix.needsUpdate = true;
  }
  // (made the first time it rains)
  addBrollies() {
    const b = this.brolly = new THREE.InstancedMesh(brollyGeometry(), matter('nylon', { vertexColors: true, side: THREE.DoubleSide }), this.max); b.setColorAt(0, this.c.setRGB(1, 1, 1));
    b.instanceMatrix.setUsage(THREE.DynamicDrawUsage); b.frustumCulled = false; b.count = 0; b.name = 'brollies'; if (this.lit) this.lit(b); this.root.add(b);
  }
  ground(i, w, height, from) {
    const l = this.feet[i] || (this.feet[i] = { w: null, x: 0, z: 0, y: 0 });
    if (w.rides) { l.w = null; return (l.y = w.y); }
    if (w.sit || w.play) { l.w = null; return (l.y = w.sit ? w.y + seatDrop(w.scale) : w.y); }      // (hangout.js knows)
    if (from && l.w === w && (w.x - from.x) ** 2 + (w.z - from.z) ** 2 > FAR * FAR && Math.abs(w.x - l.x) + Math.abs(w.z - l.z) < HOP) return l.y;
    l.w = w; l.x = w.x; l.z = w.z; return (l.y = height(w.x, w.z));
  }
}
