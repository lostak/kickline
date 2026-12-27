// What a roof is made of. A flat one used to be the aerial photo stretched over it, a green and brown smear from any height
// you can skate to. Now the photo only says what color it is, from a patch big enough to be sure of, and the rest is drawn:
// rolls of felt or a pale membrane laid along the building's longest side with their seams, or gravel; patches, and dark
// rings where the rain stands. A sloped roof has rows of shingles, clay tiles or slates, or iron
// sheets (rooftiles.js says which: the whole part of vLay.z). All of it fades out before it is too small to see.
// render.js puts roofingOn() on both roof materials; tests/roofing.accuracy.test.js checks the choice and the splices.
import { NOISE2, GRIT, withNoise } from './noise.js';

export const ROOFS = { roll: 1.05, sheet: 2.1, long: 11, row: 0.24, tab: 0.31, tile: [0.36, 0.22], slate: [0.22, 0.27], sheet2: [2.6, 0.9, 0.18], far: [70, 150], shingle: [28, 70], photo: 0.5, blur: 5.5 };   // m; m; m; m; m; where drawn detail begins and ends to fade, flat and sloped; how much the photo has to say; mip levels it is read down
const frac = (v) => v - Math.floor(v);
/** Which way the rolls run (along the longest side) and a number of its own, 0..1: [cos, sin, seed]. Two thirds of it: gravel, felt, membrane */
export function layOf(ring) {
  let best = 0, c = 1, s = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l > best + 1e-6) { best = l; c = (b.x - a.x) / l; s = (b.z - a.z) / l; } }
  if (c < -1e-9 || (Math.abs(c) <= 1e-9 && s < 0)) { c = -c; s = -s; } return [c, s, frac(Math.sin(ring[0].x * 12.9898 + ring[0].z * 78.233) * 43758.5453)];
}
/** 'gravel' | 'felt' | 'membrane', the way the shader tells them apart: a pale roof is a membrane, a dark one never */
export const kindOfRoof = (seed, light) => (light > 0.3 ? 'membrane' : seed < 0.45 ? 'gravel' : 'felt');
const f = (v) => v.toFixed(3);
const GLSL = `
      { vec3 kBase = vColor.rgb;
        #ifdef USE_MAP
          vec3 kPh = texture2D(map, vMapUv, ${f(ROOFS.blur)}).rgb; float kPl = dot(kPh, vec3(0.3, 0.6, 0.1));
          kPh = mix(vec3(kPl), kPh, kPh.g > max(kPh.r, kPh.b) ? 0.2 : 0.85);        // (no roof is green: that was a tree beside it)
          kBase = mix(kBase, kPh, ${f(ROOFS.photo)});
        #endif
        float kD = distance(vRp, cameraPosition), kL0 = dot(kBase, vec3(0.3, 0.6, 0.1)); vec3 kNr = normalize(vRn);
        if (abs(kNr.y) > 0.97) {
          float kF = 1.0 - smoothstep(${f(ROOFS.far[0])}, ${f(ROOFS.far[1])}, kD);
          if (kF > 0.0) {
            vec2 q = vec2(dot(vRp.xz, vLay.xy), dot(vRp.xz, vec2(-vLay.y, vLay.x))) + vLay.z * 37.0; float kPx = max(length(fwidth(q)), 0.004), kC = 1.0;
            float kPale = step(0.3, kL0), kGrav = (1.0 - kPale) * (1.0 - step(0.45, vLay.z)), kW = kPale > 0.5 ? ${f(ROOFS.sheet)} : ${f(ROOFS.roll)};
            float kWob = kN(q * vec2(1.7, 5.0));
            if (kGrav < 0.5) {
              float kRow = floor(q.y / kW), kLen = q.x + kH(vec2(kRow, 3.0)) * ${f(ROOFS.long)}; vec2 kE = vec2(abs(fract(q.y / kW + 0.5) - 0.5) * kW, abs(fract(kLen / ${f(ROOFS.long)} + 0.5) - 0.5) * ${f(ROOFS.long)});
              float kSeam = min(kE.x, kE.y), kWide = mix(0.02 + 0.05 * kWob, 0.018, kPale), kShow = min(1.0, kWide / kPx);
              kC *= 1.0 - mix(0.42, 0.24, kPale) * kShow * (1.0 - smoothstep(kWide, kWide + kPx, kSeam));                       // the seams, black where the tar ran
              kC *= 1.0 + 0.1 * (kH(vec2(kRow, floor(kLen / ${f(ROOFS.long)}))) - 0.5);                                         // no two rolls quite the same
            } else { float kMot = kN(q * 2.3); vec2 kQ = q + 0.09 * vec2(kWob, kMot), kS = kGrain(kQ * 26.0), kT = kGrain(vec2(kQ.x * 0.8 - kQ.y * 0.6, kQ.x * 0.6 + kQ.y * 0.8) * 41.0); kC *= 1.0 + mix((kT.x - 0.5) * 0.5 * kT.y - 0.1, (kS.x - 0.42) * 0.7, kS.y) * clamp(0.05 / kPx, 0.0, 1.0) + (kMot - 0.5) * 0.24; }   // pebbles, smaller ones between them and the dark in between, pushed about so they lie in no rows
            vec2 kCell = floor(q / 4.3), kAt = q - (kCell + 0.2 + 0.6 * vec2(kH(kCell), kH(kCell + 17.0))) * 4.3, kHalf = 0.25 + 0.6 * vec2(kH(kCell + 31.0), kH(kCell + 43.0));
            if (kH(kCell + 5.0) > 0.72) { vec2 kO = abs(kAt) - kHalf; float kIn = max(kO.x, kO.y); kC *= mix(1.0, kPale > 0.5 ? 1.12 : 0.78, 1.0 - smoothstep(0.0, kPx, kIn)) * (1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.02 + kPx, abs(kIn)))); }   // mended
            float kP = kN(q * 0.21 + 9.0) * 0.7 + kN(q * 0.8) * 0.3; kC *= 1.0 - 0.22 * smoothstep(0.55, 0.75, kP) + 0.12 * (1.0 - smoothstep(0.0, 0.03, abs(kP - 0.55)));                // where water stands, and its rim
            kBase *= mix(1.0, kC, kF);
          }
        } else if (abs(kNr.y) > 0.1) {
          float kF = 1.0 - smoothstep(${f(ROOFS.shingle[0])}, ${f(ROOFS.shingle[1])}, kD);
          if (kF > 0.0) {
            float kKind = floor(vLay.z), kRun = vRp.y / sqrt(max(0.02, 1.0 - kNr.y * kNr.y)), kAcross = dot(vRp.xz, normalize(vec2(kNr.z, -kNr.x) + 1e-5)), kC, kOld = kN(vRp.xz * 0.35) - 0.5; vec2 kPw = max(vec2(fwidth(kRun), fwidth(kAcross)), 0.002);
            if (kKind > 2.5) {                                              // sheets of iron or cement: ribs up the slope, laps, and rust running down from the nails
              float kRib = kAcross / ${f(ROOFS.sheet2[2])}, kSheet = floor(kAcross / ${f(ROOFS.sheet2[1])}), kLap = kRun / ${f(ROOFS.sheet2[0])} + 0.37 * kH(vec2(kSheet, 3.0)), kRust = smoothstep(0.52, 0.8, kN(vec2(kAcross * 1.7, kRun * 0.35)));
              kC = 1.0 + 0.24 * sin(kRib * 6.2832) * clamp(${f(ROOFS.sheet2[2] * 0.3)} / kPw.y, 0.0, 1.0) + 0.16 * (kH(vec2(kSheet, floor(kLap))) - 0.5) - 0.3 * (1.0 - smoothstep(0.012, 0.012 + kPw.x, fract(kLap) * ${f(ROOFS.sheet2[0])})) * clamp(0.03 / kPw.x, 0.0, 1.0);
              kBase = mix(kBase, kBase * vec3(0.92, 0.62, 0.46), 0.55 * kRust * kF);
            } else {
              vec2 kTile = kKind > 1.5 ? vec2(${ROOFS.slate.map(f)}) : kKind > 0.5 ? vec2(${ROOFS.tile.map(f)}) : vec2(${f(ROOFS.row)}, ${f(ROOFS.tab)}); float kClay = step(0.5, kKind) * step(kKind, 1.5);
              float kUp = kRun / kTile.x, kRow = floor(kUp), kIn = fract(kUp), kSide = kAcross / kTile.y + (1.0 - kClay) * (0.5 * mod(kRow, 2.0) + 0.3 * kH(vec2(kRow, 7.0)));
              float kPx = max(kPw.x / kTile.x, 0.01), kTab = kH(vec2(floor(kSide), kRow)), kGap = abs(fract(kSide) - 0.5) * 2.0, kSoft = clamp(0.35 / kPx, 0.0, 1.0);
              float kEdge = kClay > 0.5 ? 0.3 - 0.62 * kGap * kGap : -0.22 * smoothstep(0.9, 0.97, kGap);                      // (a clay tile is round: light on its back, dark in the channel beside it)
              kC = 1.0 + kSoft * (0.34 * (kTab - 0.5) - 0.4 * (1.0 - smoothstep(0.05, 0.05 + kPx * 1.5, kIn)) + kEdge * clamp(0.3 * kTile.y / kPw.y, 0.0, 1.0));
            }
            kC += kOld * (kKind > 0.5 ? 0.34 : 0.16);
            kBase *= mix(1.0, kC, kF);
          }
        }
        diffuseColor.rgb = kBase; }`;
/** A roof material (vertex colors, a photo or none) drawn like that */
export function roofingOn(mat) {
  mat.onBeforeCompile = (sh) => {
    withNoise(sh);
    sh.vertexShader = 'attribute vec3 aLay;\nvarying vec3 vLay;\nvarying vec3 vRp;\nvarying vec3 vRn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n        vLay = aLay; vRp = (modelMatrix * vec4(position, 1.0)).xyz; vRn = normal;');
    sh.fragmentShader = 'varying vec3 vLay;\nvarying vec3 vRp;\nvarying vec3 vRn;\n' + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE2 + GRIT).replace('#include <map_fragment>', '').replace('#include <color_fragment>', GLSL);
  };
  mat.customProgramCacheKey = () => 'roofing'; return mat;
}
