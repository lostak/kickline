// Snow: it lies on whatever faces the sky, where it lies there right now (Open-Meteo's depth of snow) or where Settings want it, and falls in flakes
// while it snows. People have been out with shovels: the park itself is swept, streets are plowed to a bank along the curb, sidewalks are half clear.
// Looks only, like the rain (rain.js): the ground is as high and as fast as ever. It costs one comparison a pixel where there is none.
import * as THREE from '../vendor/three.module.min.js';

export const SNOW = {
  thin: 0.004, whole: 0.045,                    // m of it: less than this is none, this much covers everything
  first: 0.45, settle: 150, melt: 420,          // how much there is at least while it falls; s until falling snow has covered everything, and until it is gone
  edge: 0.1, deep: 0.03, wet: 0.24,             // how sharply it ends (share of the noise); m it stands up at its edge; how much darker the ground is where it has just melted
  white: [0.80, 0.84, 0.90],                    // (as light: fresh snow sends back nine tenths, a picture of it less, or a sunny lawn is a blank page)
  flakes: { low: 260, medium: 800, high: 1700 }, box: 22, fall: 1.15,       // drawn, in a box this wide around you (m), at this speed (m/s)
  // how much of it stays on things: everything else has all of it
  on: { none: 0, twig: 0.6, swept: 0.08, car: 0.85, walk: 0.34, road: 0.5 },
};
/** How hard it snows, 0..1, by the WMO weather code */
export const snowOf = (code) => ({ 71: 0.4, 73: 0.7, 75: 1, 77: 0.35, 85: 0.55, 86: 1 })[code] || 0;
/** How much of the ground is white where so many meters of it lie */
export const coverOfSnow = (depth) => { const t = Math.max(0, Math.min(1, ((Number(depth) || 0) - SNOW.thin) / (SNOW.whole - SNOW.thin))); return Math.sqrt(t); };
/** The share of a surface that is white, in numbers as in the shader. lie: how much there is, 0..1; keeps: how much of it stays there (SNOW.on); up: how far it faces the sky, -1..1; n: the noise, 0..1 */
export function whiteAt(lie, keeps, up, n) { const st = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }; return st(n * 0.8, n * 0.8 + SNOW.edge, lie * keeps) * st(0.42, 0.72, up + (n - 0.5) * 0.3); }

export const SNOWY = { value: new THREE.Vector3(0, 0, 0) };      // how much lies, how hard it falls, time (s)
const f = (v) => v.toFixed(3);
export const SNOW_HEAD = `uniform vec3 uSnow; uniform float uSnowOn; float kWhite = 0.0;
float kSnowH(vec2 i) { return fract(sin(dot(mod(i, 289.0), vec2(12.9898, 78.233))) * 43758.5453); }
float kSnowN(vec2 p) { vec2 i = floor(p), q = p - i; q *= q * (3.0 - 2.0 * q); return mix(mix(kSnowH(i), kSnowH(i + vec2(1.0, 0.0)), q.x), mix(kSnowH(i + vec2(0.0, 1.0)), kSnowH(i + vec2(1.0, 1.0)), q.x), q.y); }
// where it goes first and stays longest, 0..1: patches, each size of them turned another way (laid on one grid they came out square); px: a pixel here, m (the crumbs at an edge are only there to be seen from near by)
float kSnowAt(vec2 p, float px) { float fine = 1.0 - smoothstep(0.008, 0.03, px); return kSnowN(mat2(0.8, 0.6, -0.6, 0.8) * p * 0.55) * 0.55 + kSnowN(mat2(0.28, 0.96, -0.96, 0.28) * p * 2.3 + 9.0) * 0.29 + kSnowN(mat2(0.98, 0.199, -0.199, 0.98) * p * 8.0 + 4.0) * 0.16 + (fine > 0.0 ? (kSnowN(p * 34.0) - 0.5) * 0.07 * fine : 0.0); }
`;
// kind: 'road' (vRd: meters from its middle, vGut.x: half its width), 'ground' (kPoured, kPaved: what is concrete there, what is sidewalk), or anything else
// (a tree without leaves: a little on every twig, whichever way the sheet they are on is turned)
const body = (kind, shaded, std) => kind === 'twigs' ? `if (uSnow.x > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${SNOW.white.map(f).join(', ')}), uSnow.x * mix(0.16 + 0.5 * smoothstep(0.3, 0.9, (normal * mat3(viewMatrix)).y), ${f(SNOW.on.twig)} * (0.55 + 0.45 * kSnowN(vFol.xy * 190.0)), step(0.5, max(vFol.z, 1.0 - uNearby))));
` : `if (uSnow.x > 0.0 && uSnowOn > 0.0) {
  vec3 kSw = cameraPosition - vViewPosition * mat3(viewMatrix); float kSu = (normal * mat3(viewMatrix)).y;
  if (kSu > 0.25) {
    float kSp = length(vViewPosition) * 0.0016, kSn = kSnowAt(kSw.xz, kSp), kKeep = uSnowOn;
    ${kind === 'road' ? `{ float hw = mod(vGut.x, 100.0), lat = abs(vRd.x), bank = smoothstep(0.95, 0.35, hw - lat + (kSn - 0.5) * 0.7); kKeep = mix(kKeep * mix(0.75, 0.2, smoothstep(0.75, 0.3, abs(lat - 1.6))), 1.0, hw > 1.0 ? bank : 0.0); }` : ''}
    ${kind === 'walk' ? 'kKeep = mix(kKeep, 1.0, kLawn);' : ''}
    ${kind === 'ground' ? `kKeep *= mix(mix(1.0, ${f(SNOW.on.walk)}, kPaved), ${f(SNOW.on.swept)}, kPoured);` : ''}
    ${shaded ? 'kKeep *= smoothstep(0.3, 0.55, texture2D(uKAO, (kSw.xz + uKAOr.x) * uKAOr.y).r);' : ''}
    #ifdef K_WATER
      kKeep *= 1.0 - kW;
    #endif
    float kSl = uSnow.x * kKeep, kSf = smoothstep(0.42, 0.72, kSu + (kSn - 0.5) * 0.3), kWh = kWhite = smoothstep(kSn * 0.8, kSn * 0.8 + ${f(SNOW.edge)}, kSl) * kSf;
    // what it has melted off is wet, darkest right beside it
    diffuseColor.rgb *= 1.0 - ${f(SNOW.wet)} * smoothstep(kSn * 0.8 - 0.2, kSn * 0.8, kSl) * kSf * step(0.001, kSl) * (1.0 - kWh);
    vec3 kSc = vec3(${SNOW.white.map(f).join(', ')}) * (0.9 + 0.14 * kSn);
    diffuseColor.rgb = mix(diffuseColor.rgb, kSc, kWh);
    // it lies some way up: its edge is a small slope, lit on the side of the light
    float kSk = 1.0 - smoothstep(0.012, 0.05, kSp); if (kSk > 0.0) { vec3 kX = dFdx(-vViewPosition), kY = dFdy(-vViewPosition), kA = cross(kY, normal), kB = cross(normal, kX); float kD = dot(kX, kA), kH = (kWh + (kSn - 0.5) * 0.25 * kWh) * ${f(SNOW.deep)} * kSk; if (abs(kD) > 1e-9) normal = normalize(abs(kD) * normal - clamp(sign(kD) * (dFdx(kH) * kA + dFdy(kH) * kB), -2.0 * abs(kD), 2.0 * abs(kD))); }${std ? ' roughnessFactor = mix(roughnessFactor, 0.92, kWh); metalnessFactor *= 1.0 - kWh;' : ''}
  }
}
`;
/** Puts it into a lit material as it compiles (nightlight.js withLamps). keeps: how much stays on this one */
export function withSnow(sh, keeps = 1) {
  let s = sh.fragmentShader; const std = s.includes('#include <lights_physical_fragment>'), at = std ? '#include <lights_physical_fragment>' : '#include <lights_lambert_fragment>'; if (!s.includes(at)) return;
  const kind = s.includes('varying vec3 vGut;') && s.includes('varying vec2 vRd;') ? 'road' : s.includes('float kPaved') ? 'ground' : s.includes('float kLawn') ? 'walk' : s.includes('uniform sampler2D uTwigs;') ? 'twigs' : 'thing';
  sh.uniforms.uSnow = SNOWY; sh.uniforms.uSnowOn = { value: keeps }; s = s.replace(at, body(kind, kind === 'ground' && s.includes('uniform sampler2D uKAO;'), std) + at);
  // (what is under snow doesn't shine, carview.js)
  s = s.replace(' radiance *= kShine;', ' radiance *= kShine * (1.0 - 0.9 * kWhite);').replace('clearcoatRadiance *= kShine;', 'clearcoatRadiance *= kShine * (1.0 - kWhite);').replace('kMuch = 1.0;', 'kMuch = 1.0 - 0.9 * kWhite;');
  sh.fragmentShader = s.replace('#include <common>', '#include <common>\n' + SNOW_HEAD);
}
/** Says how much of the snow stays on everything made of these materials, before they are first drawn. thing: a material or what is made of some */
export function keepsSnow(thing, k) {
  const set = (m) => { if (m && m.userData.snow === undefined) m.userData.snow = k; }; if (thing && thing.isMaterial) set(thing); else if (thing && thing.traverse) thing.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(set); }); return thing;
}

/** The falling snow: flakes that drift and turn, in a box that goes where the camera goes. One draw. */
export function snowMesh(quality = 'high') {
  const n = SNOW.flakes[quality] || SNOW.flakes.medium, g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(n * 4); let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < seed.length; i++) seed[i] = rnd();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uSnow: SNOWY, uCol: { value: new THREE.Color() } },
    vertexShader: `attribute vec4 aSeed; uniform vec3 uSnow; varying float vA; varying vec2 vQ;
      void main() {
        float B = ${SNOW.box.toFixed(1)}, t = uSnow.z, v = ${SNOW.fall.toFixed(2)} * (0.7 + 0.6 * aSeed.w);
        vec3 p = aSeed.xyz * B + vec3(0.55 * t, -v * t, 0.3 * t) + 0.35 * vec3(sin(t * 1.1 + aSeed.w * 40.0), 0.0, cos(t * 0.9 + aSeed.x * 40.0)); p = cameraPosition + mod(p - cameraPosition, B) - B * 0.5;
        vec4 e = viewMatrix * vec4(p, 1.0); float d = -e.z, r = max(0.013 + 0.015 * aSeed.w, d * 0.0016); e.xy += position.xy * r; vQ = position.xy;
        vA = (fract(aSeed.w * 7.3) < uSnow.y ? 1.0 : 0.0) * smoothstep(0.35, 1.0, d) * (1.0 - smoothstep(B * 0.34, B * 0.5, distance(p, cameraPosition)));
        gl_Position = vA > 0.0 ? projectionMatrix * e : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; varying vec2 vQ; void main() { gl_FragColor = vec4(uCol, 0.95 * vA * smoothstep(1.0, 0.5, length(vQ)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 12; m.name = 'snow'; m.visible = false; return m;
}
