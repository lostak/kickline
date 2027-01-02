// Weather: a shower that comes over and passes, wet streets that mirror the sky and the lamps, puddles that take their
// time to dry. At a real park it is the weather there right now (Open-Meteo); in Kickline City a shower passes through
// now and then; Settings can hold it clear or raining. Looks only: how you ride never changes, so nobody in a party has
// it easier. Nothing here costs anything while it's dry. The timing is pure (tests/rain.accuracy.test.js); the wet look
// goes into every lit material by way of nightlight.js.
import * as THREE from '../vendor/three.module.min.js';
import { STIR_PARS, stirUniforms } from './stir.js';
import { SNOW, snowOf, coverOfSnow } from './snow.js';

export const RAIN = {
  up: 9, down: 14,                       // s from the first drops to the most of it, and back to none
  soak: 14, dry: 80,                     // s until the ground is wet through, and until it is dry again
  first: 270, every: 840, long: 190,     // Kickline City: the first shower this many s after you get there, then every so often, this long
  ask: 15 * 60000,                       // ms between looks at the real weather
  drops: { low: 350, medium: 1100, high: 2400 }, box: 20, fall: 9.5,       // streaks drawn, in a box this wide around you (m), at this speed (m/s)
  damp: 0.5,                             // how much darker wet ground is
};
// WMO weather codes, as Open-Meteo gives them: how hard it rains, 0..1
export function rainOf(code) {
  if (code >= 51 && code <= 57) return 0.35;                                        // drizzle
  if (code === 61 || code === 66 || code === 80) return 0.55; if (code === 63 || code === 81) return 0.8;
  return code === 65 || code === 67 || code === 82 || (code >= 95 && code <= 99) ? 1 : 0;
}
// and how grey the sky is: cloud from half cover up; fog, snow and rain are grey whatever the figure
export function greyOf(code, cover) {
  if (rainOf(code) > 0) return 1; if (code === 45 || code === 48 || (code >= 71 && code <= 77) || code === 85 || code === 86) return 0.9;
  return Math.max(0, Math.min(0.85, (cover - 55) / 45));
}
// with snow in it: how hard it falls, how much of the ground is white (snow.js)
const snowy = (w, snow, lie) => (snow > 0 || lie > 0 ? { ...w, snow, lie: snow > 0 ? Math.max(lie, SNOW.first) : lie } : w);
/** What the weather should be: { rain, grey }, and { snow, lie } where there is some. how: the setting; at: s since you got here; live: { code, cloud, depth } of a real place, null if not known; city: Kickline City; */
export function wanted({ how = 'live', at = 0, live = null, city = false } = {}) {
  if (how === 'snow') return { rain: 0, grey: 0.9, snow: 0.6, lie: 1 }; if (how === 'rain') return { rain: 0.85, grey: 1 }; if (how === 'clear') return { rain: 0, grey: 0 };
  if (!city) return live ? snowy({ rain: rainOf(live.code), grey: greyOf(live.code, live.cloud) }, snowOf(live.code), coverOfSnow(live.depth)) : { rain: 0, grey: 0 };
  const t = at - RAIN.first; if (t < 0) return { rain: 0, grey: 0 };
  // (the sky goes grey first, and clears after)
  const u = t % RAIN.every; return { rain: u > 25 && u < 25 + RAIN.long ? 0.55 + 0.45 * Math.sin(((u - 25) / RAIN.long) * Math.PI) : 0, grey: u < 45 + RAIN.long ? 1 : 0 };
}
const toward = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
export class Weather {
  constructor() { this.rain = 0; this.wet = 0; this.grey = 0; this.snow = 0; this.lie = 0; }
  // at once, for coming into a place where it already is so
  now(w) { this.rain = w.rain; this.grey = w.grey; this.wet = w.rain > 0 ? 1 : 0; this.snow = w.snow || 0; this.lie = w.lie || 0; }
  step(dt, w) {
    this.grey = toward(this.grey, w.grey, dt / 16); this.rain = toward(this.rain, this.grey > 0.5 ? w.rain : 0, dt / (w.rain > this.rain ? RAIN.up : RAIN.down));
    this.wet = toward(this.wet, this.rain > 0.02 ? 1 : 0, dt / (this.rain > 0.02 ? RAIN.soak / Math.max(0.3, this.rain) : RAIN.dry));
    // (while it falls more and more of it lies; what the place has is there at once, or you would watch it grow on the roofs)
    this.snow = toward(this.snow, this.grey > 0.5 ? w.snow || 0 : 0, dt / RAIN.up); const lie = Math.max(w.lie || 0, w.snow > 0 ? Math.min(1, this.lie + w.snow * dt / SNOW.settle) : 0);
    this.lie = lie >= this.lie ? toward(this.lie, lie, dt / 2.5) : toward(this.lie, lie, dt / SNOW.melt); return this;
  }
}
/** The weather at a place now: { code, cloud, depth, temp (°C), wind (m/s) }, or null. */
export async function fetchWeather(lat, lon, { ms = 5000, get = fetch } = {}) {
  const c = new AbortController(), timer = setTimeout(() => c.abort(), ms), at = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=`;
  try {
    let r = await get(at + 'weather_code,cloud_cover,snow_depth,temperature_2m,wind_speed_10m', { signal: c.signal }); if (!r.ok) r = await get(at + 'weather_code,cloud_cover', { signal: c.signal });      // (a model that doesn't know how deep the snow is)
    if (!r.ok) return null; const q = ((await r.json()) || {}).current; return q && Number.isFinite(q.weather_code) ? { code: q.weather_code, cloud: Number(q.cloud_cover) || 0, depth: Number(q.snow_depth) || 0, temp: Number.isFinite(q.temperature_2m) ? q.temperature_2m : null, ...(Number.isFinite(q.wind_speed_10m) && { wind: q.wind_speed_10m / 3.6 }) } : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

// ---- the look: one set of values for every material ----
export const WET = { k: { value: new THREE.Vector4(0, 0, 0, 5.2) }, hor: { value: new THREE.Color() }, top: { value: new THREE.Color() } };      // k: wet, rain, time (s), how high the lamps hang
export const WET_HEAD = 'uniform vec4 uWet;\nuniform vec3 uWetHor;\nuniform vec3 uWetTop;\n' + STIR_PARS;
// kLw: where the pixel is; kLn: how far it faces up; and the lamps' light field, to find them again in the mirror
export const WET_BODY = `if (uWet.x > 0.0) {
  float kUp = smoothstep(0.55, 0.9, kLn), kDamp = 1.0 - uWet.x * mix(0.14, ${RAIN.damp.toFixed(2)}, kUp);
  reflectedLight.directDiffuse *= kDamp; reflectedLight.indirectDiffuse *= kDamp;
  if (kUp > 0.0) {
    vec2 kP = kLw.xz; vec3 kV = normalize(cameraPosition - kLw); float kAway = distance(cameraPosition, kLw);
    float kPu = sin(kP.x * 0.41 + 1.7 * sin(kP.y * 0.23 + 0.6)) + sin(kP.y * 0.37 + 1.9 * sin(kP.x * 0.19 + 2.0)) + 0.5 * sin((kP.x + kP.y) * 0.93 + 1.3 * sin(kP.y * 0.71));
    kPu = smoothstep(0.6, 0.95, kPu) * smoothstep(0.975, 0.996, kLn) * smoothstep(0.25, 0.8, uWet.x);
    // drops: a ring runs out from each, only near you and only while it rains
    vec2 kD = vec2(0.0); float kNear = (1.0 - smoothstep(7.0, 18.0, kAway)) * uWet.y;
    if (kNear > 0.0) for (int i = 0; i < 2; i++) {
      vec2 q = kP * (3.4 + 1.1 * float(i)) + 7.3 * float(i), c = floor(q); float h = fract(sin(dot(mod(c, 97.0), vec2(12.9898, 78.233))) * 437.585), t = fract(uWet.z * 1.3 + h * 7.0);
      vec2 o = fract(q) - 0.5 - (vec2(h, fract(h * 31.0)) - 0.5) * 0.5; float r = length(o), w = r - t * 0.4;
      kD += o / max(r, 0.03) * sin(w * 45.0) * smoothstep(0.09, 0.0, abs(w)) * (1.0 - t) * kNear;
    }
    vec3 kSt = kPu > 0.05 ? kStir(kP) * kPu : vec3(0.0);      // (the puddle that somebody goes through: stir.js)
    vec3 kNr = normalize(vec3(kD.x * mix(0.03, 0.16, kPu) - kSt.x, 1.0, kD.y * mix(0.03, 0.16, kPu) - kSt.y)), kR = reflect(-kV, kNr); kR.y = max(kR.y, 0.03);
    float kF = 0.02 + 0.98 * pow(1.0 - max(dot(kV, kNr), 0.0), 5.0), kFilm = mix(0.36 * min(kF, 0.5), 0.07 + 0.93 * kF, kPu) * uWet.x * kUp;
    vec3 kM = mix(uWetHor, uWetTop, sqrt(kR.y)) * mix(0.75, 1.0, kPu);
    if (kSt != vec3(0.0)) { kM *= clamp(1.0 - 2.6 * dot(kSt.xy, normalize(kV.xz + 1e-4)), 0.35, 2.2); kFilm = mix(kFilm, 0.62, 0.7 * min(1.0, kSt.z * 1.6) * kUp * uWet.x); }      // (a wave's near side is dark, its far side has the bright sky low down; white where wheels cut through)
    reflectedLight.directDiffuse *= 1.0 - 0.45 * kPu; reflectedLight.indirectDiffuse *= 1.0 - 0.45 * kPu;
    if (uLampK > 0.0) {      // the lamps and the lit shop windows in it: where the mirrored look meets the height they hang at
      vec2 kH = (kP + kR.xz / kR.y * uWet.w + uLampBox.x) * uLampBox.y;
      if (kH.x > 0.0 && kH.x < 1.0 && kH.y > 0.0 && kH.y < 1.0) { vec3 l = texture2D(uLampTex, kH).rgb; l *= l; float m = max(l.r, max(l.g, l.b)), m2 = m * m, m8 = m2 * m2 * m2 * m2; kM += l / max(m, 0.01) * (m2 * 0.8 + m8 * mix(3.0, 9.0, kPu)) * uLampK; kFilm = max(kFilm, mix(0.09, 0.14, kPu) * uWet.x * kUp * min(1.0, m2 * 1.5)); }
    }
    reflectedLight.indirectSpecular += kM * kFilm * (1.0 - 0.88 * smoothstep(1.08, 1.45, diffuseColor.g / max(diffuseColor.r, 0.004)));      // (grass drinks it)
  }
}`;
export const wetUniforms = (sh) => { sh.uniforms.uWet = WET.k; sh.uniforms.uWetHor = WET.hor; sh.uniforms.uWetTop = WET.top; stirUniforms(sh); };

/** How deep in a puddle (x, z) is, 0..1, on level ground, as the shader has them (WET_BODY kPu). wet: 0..1 */
export function puddleAt(x, z, wet) {
  const { sin } = Math, st = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  return st(0.6, 0.95, sin(x * 0.41 + 1.7 * sin(z * 0.23 + 0.6)) + sin(z * 0.37 + 1.9 * sin(x * 0.19 + 2)) + 0.5 * sin((x + z) * 0.93 + 1.3 * sin(z * 0.71))) * st(0.25, 0.8, wet);
}

/** The falling rain: streaks in a box that goes where the camera goes, each one always at its own place in the world as it falls. One draw. */
export function rainMesh(quality = 'high') {
  const n = RAIN.drops[quality] || RAIN.drops.medium, g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(n * 4); let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < seed.length; i++) seed[i] = rnd();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uWet: WET.k, uCol: { value: new THREE.Color() }, uPx: { value: 0.0012 } },
    vertexShader: `attribute vec4 aSeed; uniform vec4 uWet; uniform float uPx; varying float vA;
      void main() {
        float B = ${RAIN.box.toFixed(1)}, v = ${RAIN.fall.toFixed(1)} * (0.85 + 0.3 * aSeed.w); vec3 fall = vec3(0.9, -v, 0.5);
        vec3 p = aSeed.xyz * B + fall * uWet.z; p = cameraPosition + mod(p - cameraPosition, B) - B * 0.5;
        vec3 to = p - cameraPosition; float d = length(to); vec3 dir = normalize(fall), side = normalize(cross(dir, to) + 1e-5);
        p += dir * (position.y - 0.5) * 0.34 + side * position.x * max(0.0022, d * uPx * 0.5);
        vA = (aSeed.w < uWet.y ? 1.0 : 0.0) * smoothstep(0.6, 1.6, d) * (1.0 - smoothstep(B * 0.3, B * 0.5, d)) * (1.0 - 0.5 * position.y);
        gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; void main() { gl_FragColor = vec4(uCol, 0.34 * vA);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 12; m.name = 'rain'; m.visible = false; return m;
}
