// The even part of the sky's light on Medium and High as nine numbers a color, instead of a read of the sky's picture for every
// pixel: light that comes from all over the sky changes so slowly from one direction to the next that nine numbers hold it to within
// a hundredth (spherical harmonics, the same nine three's own LightProbe has). They are taken from the picture itself, each time it
// is painted (render.js bakeEnvironment): the sky is looked up in LOOKS directions into a strip of pixels, which comes back from the
// graphics chip without anybody waiting for it (asked for once you are in: render.js tendSky). Until it is there, and where it can't be had, the picture is read as before.
// Something as good as matt (MATT) mirrors nothing but that same even light: the second read, for what it reflects, goes as well.
// Low has no picture: skyprobe.js. tests/skynine.accuracy.test.js.
import * as THREE from '../vendor/three.module.min.js';

export const LOOKS = 64, MATT = 0.78;
/** Not all light in the shade is sky: about half of what a wall or a lawn sees is other walls and ground in the sun, and they send back a light that is
 *  no more blue than the sun's. Without it grass in the shade was the color of water. As bright as before; k: how much of the light, warm: its color */
export const TOWN = { k: 0.55, warm: [1.07, 1.001, 0.784] }, LUM = [0.2126, 0.7152, 0.0722];
export function inTown(n, k = TOWN.k) { for (let i = 0; i < n.length; i += 3) { const l = n[i] * LUM[0] + n[i + 1] * LUM[1] + n[i + 2] * LUM[2]; for (let c = 0; c < 3; c++) n[i + c] += (l * TOWN.warm[c] - n[i + c]) * k; } return n; }
/** The directions looked in, evenly spread over the whole ball */
export const way = (i) => { const y = 1 - 2 * (i + 0.5) / LOOKS, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
// what each of the nine is worth for a surface facing (x, y, z): three's shGetIrradianceAt
const worth = ([x, y, z]) => [0.886227, 1.023328 * y, 1.023328 * z, 1.023328 * x, 0.858086 * x * y, 0.858086 * y * z, 0.743125 * z * z - 0.247708, 0.858086 * x * z, 0.429043 * (x * x - y * y)];

// the nine that come nearest to LOOKS readings: how much of each reading goes into each number (least squares, worked out once)
let share = null;
function shares() {
  if (share) return share;
  const W = Array.from({ length: LOOKS }, (_, i) => worth(way(i))), M = Array.from({ length: 9 }, (_, a) => Array.from({ length: 18 }, (_, b) => (b < 9 ? W.reduce((s, w) => s + w[a] * w[b], 0) : +(b - 9 === a))));
  for (let p = 0; p < 9; p++) { const d = M[p][p]; for (let b = 0; b < 18; b++) M[p][b] /= d; for (let a = 0; a < 9; a++) if (a !== p) { const f = M[a][p]; for (let b = 0; b < 18; b++) M[a][b] -= f * M[p][b]; } }
  return share = M.map((row) => W.map((w) => w.reduce((s, v, k) => s + v * row[9 + k], 0)));
}
/** light: LOOKS readings, [red, green, blue, anything] one after the other. The 27 numbers of a LightProbe */
export function nineOf(light, out = new Float32Array(27)) {
  shares().forEach((row, a) => { for (let k = 0; k < 3; k++) { let s = 0; for (let i = 0; i < LOOKS; i++) s += row[i] * light[i * 4 + k]; out[a * 3 + k] = s; } }); return out;
}

/** Asks the graphics chip for them. env: the sky's picture (PMREM). done(27 numbers), some frames later; not called when it can't say */
export class SkyNine {
  constructor(renderer) {
    this.renderer = renderer; this.turn = 0;
    this.target = new THREE.WebGLRenderTarget(LOOKS, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.mat = new THREE.ShaderMaterial({ uniforms: { env: { value: null }, last: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform samplerCube env; uniform float last; void main() { float i = floor(gl_FragCoord.x), y = 1.0 - 2.0 * (i + 0.5) / ${LOOKS}.0, r = sqrt(1.0 - y * y), a = i * 2.399963; gl_FragColor = vec4(3.14159265 * textureLod(env, vec3(cos(a) * r, y, sin(a) * r), last).rgb, 1.0); }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
  }
  /** Its shader is built beside the game first, where the device can: false until then */
  ready() {
    if (this.built === undefined) { this.built = false; const R = this.renderer, was = R.getRenderTarget(); R.setRenderTarget(this.target); const p = R.compileAsync ? R.compileAsync(this.scene, this.cam) : Promise.resolve(); R.setRenderTarget(was); p.then(() => { this.built = true; }, () => { this.built = null; }); }
    return !!this.built;
  }
  ask(env, done) {
    const R = this.renderer, was = R.getRenderTarget(), turn = ++this.turn, half = new Uint16Array(LOOKS * 4);
    this.mat.uniforms.env.value = env; this.mat.uniforms.last.value = env.mipmaps ? env.mipmaps.length - 1 : 0;
    R.setRenderTarget(this.target); R.render(this.scene, this.cam); R.setRenderTarget(was);
    return R.readRenderTargetPixelsAsync(this.target, 0, 0, LOOKS, 1, half).then(() => { if (turn !== this.turn) return; const n = nineOf(Array.from(half, THREE.DataUtils.fromHalfFloat)); if (n.every(Number.isFinite) && n[0] > 0) done(inTown(n)); }).catch(() => {});
  }
  dispose() { this.turn++; this.target.dispose(); this.mat.dispose(); this.quad.geometry.dispose(); }
}

const PROBES = 'irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );', EVEN = 'iblIrradiance += getIBLIrradiance( geometryNormal );', MIRROR = 'vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );';
/** three's lights: with a picture of the sky the numbers stand for the even part of it (all nothing: not there yet), and are not a light of their own */
export function nineLights(chunk) { if (!chunk.includes(PROBES)) throw new Error('three\'s lights have changed'); return oneSun(chunk.replace(PROBES, `\n#ifndef ENVMAP_TYPE_PMREM\n${PROBES}\n#endif\n`)); }
const DIRECT = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
/** Only the sun has a mirror image. The soft light from the other side stands for a whole side of the sky, which the picture of the sky mirrors already: it was a second, purple sun on glass towers */
function oneSun(chunk) {
  const i = chunk.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), j = chunk.indexOf(DIRECT, i); if (i < 0 || j < 0) throw new Error('three\'s lights have changed');
  return chunk.slice(0, j) + `
		#if ( UNROLLED_LOOP_INDEX == 0 ) || ! defined( USE_LIGHT_PROBES ) || ! defined( ENVMAP_TYPE_PMREM )
			${DIRECT}
		#else
			{ vec3 kShine = reflectedLight.directSpecular; ${DIRECT} reflectedLight.directSpecular = kShine; }
		#endif` + chunk.slice(j + DIRECT.length);
}
export function nineMaps(chunk) {
  if (!chunk.includes(EVEN) || !chunk.includes(MIRROR)) throw new Error('three\'s reflections have changed');
  return chunk.replace(EVEN, `
			#ifdef USE_LIGHT_PROBES
				if ( lightProbe[ 0 ].g > 0.0 ) iblIrradiance += max( getLightProbeIrradiance( lightProbe, geometryNormal ), 0.0 ) * envMapIntensity; else
			#endif
			{ ${EVEN} iblIrradiance = mix( iblIrradiance, dot( iblIrradiance, vec3( ${LUM.join()} ) ) * vec3( ${TOWN.warm.join()} ), ${TOWN.k.toFixed(3)} ); }`).replace(MIRROR, `
		vec3 iblRadiance;
		if ( material.roughness > ${MATT} ) iblRadiance = iblIrradiance * RECIPROCAL_PI; else iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );`);
}
THREE.ShaderChunk.lights_fragment_begin = nineLights(THREE.ShaderChunk.lights_fragment_begin);
THREE.ShaderChunk.lights_fragment_maps = nineMaps(THREE.ShaderChunk.lights_fragment_maps);
