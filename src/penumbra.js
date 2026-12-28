// Shadows that soften the farther they fall. The sun is a disc, not a point: a curb's shadow has a sharp edge, a roof's is a hand
// or two wide where it meets the street. Three's own shadow has the same edge everywhere.
// Only the map three already draws is asked, and only the way it can be asked ("is this spot, moved toward the sun by d metres,
// still in shade?"), so nothing more is drawn. Most spots are plainly in the sun or plainly in shade: five looks settle those, as
// many as three takes. For the rest: how far off is the thing that shades it (a search by halves), how wide is the edge from that
// far, and how much of the sun's disc is covered. Near things keep their sharp edge. High only (light.shadow.radius < 0 asks for it).
// The same sums in plain numbers, for tests/penumbra.accuracy.test.js: softShadow().
import * as THREE from '../vendor/three.module.min.js';

export const EDGE = {
  SUN: 0.0105,                    // half the width of the edge for each metre to what shades it (the real sun: 0.0047; through summer haze more)
  NEAR: 3, FAR: 60,               // m: nearer than this an edge is sharp; farther than that it gets no wider
  ACROSS: 90, ALONG: 259,         // m the shadow map covers, and its depth (render.js: the sun's shadow camera)
  RING: 4, HALVES: 3, SOFT: 8, SHARP: 4,     // how many looks each step takes
  LONG: 5, STEEP: 1.6,            // on a wall the looks are drawn out along it: how far at most, and how much for each time it is taller than wide in the map (see `along`)
  FLAT: 0.35,                     // the share of that on the ground, where it widens the shadow of a post at sundown
  KEEP: 0.4,                      // of the distance to what shades it: things nearer than that are the sharp shadow's
  OWN: 0.03,                      // m: in the shade a near thing beside a far one shades too, but not the ground beside the spot itself (see `floor`)
};
export const LOOKS = 1 + EDGE.RING, MOST = LOOKS + 1 + EDGE.HALVES + EDGE.SOFT + EDGE.SHARP * 2;
/** Half the width of a shadow's edge (m) from something d metres away */
export const edgeOf = (d) => EDGE.SUN * Math.min(d, EDGE.FAR);

/** In the shade of something far, what stands near counts as well, or the sun shines through where the two meet: a wall and what is seen through its window, both dark, had a thin streak of
 *  light between them. Only what lies nearer than the ground beside the spot could be (w across, on a surface that falls away by `slope`) is left out; in the sun (c = 1) all of it, as it has a sharp shadow of its own */
export const floor = (keep, c, w, slope) => Math.min(keep, (w * slope + EDGE.OWN) * (1 - c) + keep * c);

/** lit(x, y, d): 1 if the sun reaches the spot moved (x, y) metres across the light and d metres toward the sun, by what stands farther off than that. turn: 0..1, any number; slope: how steeply the surface falls away from the light */
export function softShadow(lit, turn = 0.5, slope = 1) {
  const disc = (i, n) => { const r = Math.sqrt((i + 0.5) / n), a = i * 2.399963229728653 + turn * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; }, R = edgeOf(EDGE.FAR) * 0.7;
  const c = lit(0, 0, 0); let ring = 0, x = 0, y = 0, hit = false;
  for (let i = 0; i < EDGE.RING; i++) { const a = (turn + i / EDGE.RING) * Math.PI * 2, u = Math.cos(a) * R, v = Math.sin(a) * R, l = lit(u, v, EDGE.NEAR); ring += l; if (l < 0.5 && !hit) { x = u; y = v; hit = true; } }
  if (c >= 1 && ring >= EDGE.RING) return 1; if (c <= 0 && ring <= 0) return 0;
  if (lit(0, 0, EDGE.NEAR) < 0.5) { x = 0; y = 0; hit = true; }
  let far = 1, keep = 1e9;
  if (hit) {
    let a = Math.log2(EDGE.NEAR), b = Math.log2(EDGE.FAR); for (let i = 0; i < EDGE.HALVES; i++) { const m = (a + b) / 2; if (lit(x, y, 2 ** m) < 0.5) a = m; else b = m; }
    const d = 2 ** (a + (b - a) * turn), w = edgeOf(d); keep = d * EDGE.KEEP; const low = floor(keep, c, w, slope); far = 0; for (let i = 0; i < EDGE.SOFT; i++) { const [u, v] = disc(i, EDGE.SOFT); far += lit(u * w, v * w, low); } far /= EDGE.SOFT;
  }
  if (c >= 1) return far;                                         // (lit in the middle: no sharp edge here)
  let near = 0; const t = EDGE.ACROSS / 2048; for (let i = 0; i < EDGE.SHARP; i++) { const [u, v] = disc(i, EDGE.SHARP); near += lit(u * t, v * t, 0); if (hit) near += 1 - lit(u * t, v * t, keep); }
  return Math.min(far, Math.min(1, near / EDGE.SHARP));
}

const f = (v) => v.toFixed(5), AT = (uv, d) => `textureLod(shadowMap, vec3(shadowCoord.xy + ${uv}, shadowCoord.z - (${d}) * ${f(1 / EDGE.ALONG)}), 0.0)`;
// the spots looked at are the same for every pixel, only turned: one sine and one cosine a pixel, not one of each a look
const TURN = 'float kPhi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, kS = sin( kPhi ), kO = cos( kPhi ); mat2 kSpin = mat2( kO, kS, - kS, kO );';
/** On a wall under a high sun, one spot of the map is a hand wide and half a meter tall, and a roof's shadow hangs down it in teeth. So there the looks spread out along the wall, square to
 *  both the light and the wall, where the depth stays the same: the teeth run together. On the ground only a little (FLAT), or the shadow of a post at sundown would blur.
 *  n: the surface's normal as the light sees it (z: toward it); up: how far it faces the sky (0 a wall, 1 the ground). Returns the matrix [xx, xy, yy] the spots are put through */
export function along([x, y, z], up = 0) {
  const h = Math.hypot(x, y) || 1, t = Math.min(1, Math.max(0, (Math.abs(up) - 0.3) / 0.4)), k = (Math.min(EDGE.LONG, Math.max(1, EDGE.STEEP * h / Math.max(Math.abs(z), 1e-6))) - 1) * (1 - (1 - EDGE.FLAT) * t * t * (3 - 2 * t)), u = -y / h, v = x / h;
  return [1 + k * u * u, k * u * v, 1 + k * v * v];
}
const LONG = `vec3 kSc = vec3( ${EDGE.ACROSS.toFixed(1)}, ${EDGE.ACROSS.toFixed(1)}, ${EDGE.ALONG.toFixed(1)} ), kNo = cross( dFdx( shadowCoord.xyz ) * kSc, dFdy( shadowCoord.xyz ) * kSc ), kWa = cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ); float kH = max( length( kNo.xy ), 1e-12 ), kLo = ( clamp( ${EDGE.STEEP.toFixed(3)} * kH / max( abs( kNo.z ), 1e-12 ), 1.0, ${EDGE.LONG.toFixed(1)} ) - 1.0 ) * ( 1.0 - ${(1 - EDGE.FLAT).toFixed(2)} * smoothstep( 0.3, 0.7, abs( dot( kWa, viewMatrix[ 1 ].xyz ) ) / max( length( kWa ), 1e-12 ) ) ); vec2 kAl = vec2( - kNo.y, kNo.x ) / kH; mat2 kLong = mat2( 1.0 + kLo * kAl.x * kAl.x, kLo * kAl.x * kAl.y, kLo * kAl.x * kAl.y, 1.0 + kLo * kAl.y * kAl.y );`;
/** Spot i of n in three's disc (its vogelDiskSample) before it is turned, times k */
export const spot = (i, n, k = 1) => { const r = Math.sqrt((i + 0.5) / n) * k, a = i * 2.399963229728653; return `kSpin * vec2( ${(Math.cos(a) * r).toFixed(8)}, ${(Math.sin(a) * r).toFixed(8)} )`; };
const each = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('\n'), RING_R = edgeOf(EDGE.FAR) * 0.7 / EDGE.ACROSS;
export const PENUMBRA = `
			if ( frustumTest && shadowRadius < 0.0 ) {
				${TURN} ${LONG} float kTurn = kPhi / PI2, kC = ${AT('vec2(0.0)', '0.0')}, kRing = 0.0; vec2 kAt = vec2(0.0); bool kHit = false;
				${each(EDGE.RING, (i) => { const a = i / EDGE.RING * Math.PI * 2; return `{ vec2 o = kSpin * vec2( ${f(Math.cos(a) * RING_R)}, ${f(Math.sin(a) * RING_R)} ); float l = ${AT('o', f(EDGE.NEAR))}; kRing += l; if ( l < 0.5 && ! kHit ) { kAt = o; kHit = true; } }`; })}
				if ( kC >= 0.999 && kRing >= ${f(EDGE.RING - 0.001)} ) shadow = 1.0;
				else if ( kC <= 0.001 && kRing <= 0.001 ) shadow = 0.0;
				else {
					if ( ${AT('vec2(0.0)', f(EDGE.NEAR))} < 0.5 ) { kAt = vec2( 0.0 ); kHit = true; }
					float kFar = 1.0, kKeep = 0.0, kNear = 0.0;
					if ( kHit ) {
						float a = ${f(Math.log2(EDGE.NEAR))}, b = ${f(Math.log2(EDGE.FAR))};
						for ( int i = 0; i < ${EDGE.HALVES}; i ++ ) { float m = ( a + b ) * 0.5; if ( ${AT('kAt', 'exp2( m )')} < 0.5 ) a = m; else b = m; }
						float d = exp2( mix( a, b, kTurn ) ), w = d * ${f(EDGE.SUN / EDGE.ACROSS)}; kKeep = d * ${f(EDGE.KEEP)}; kFar = 0.0;
						float kLow = min( kKeep, mix( d * ${f(EDGE.SUN)} * kH / max( abs( kNo.z ), 1e-12 ) + ${f(EDGE.OWN)}, kKeep, kC ) );
						${each(EDGE.SOFT, (i) => `kFar += ${AT(`${spot(i, EDGE.SOFT)} * w`, 'kLow')};`)}
						kFar *= ${f(1 / EDGE.SOFT)};
					}
					if ( kC >= 0.999 && kLo < 0.01 ) kNear = ${f(EDGE.SHARP)}; else { ${each(EDGE.SHARP, (i) => `{ vec2 o = kLong * ( ${spot(i, EDGE.SHARP)} ) / shadowMapSize; kNear += ${AT('o', '0.0')}; if ( kHit ) kNear += 1.0 - ${AT('o', 'kKeep')}; }`)} }
					shadow = min( kFar, min( 1.0, kNear * ${f(1 / EDGE.SHARP)} ) );
				}
			} else`;
/** Three's own five looks, turned the same way */
const spun = (chunk) => chunk.replace('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;', TURN + ' ' + LONG).replace(/vogelDiskSample\( (\d), 5, phi \)/g, (_, i) => `( kLong * ( ${spot(+i, 5)} ) )`);
/** three's own shadow, with the soft one in front of it for a light that asks */
export function withPenumbra(chunk) {
  const i = chunk.indexOf('if ( frustumTest ) {'), g = chunk.lastIndexOf('float getShadow( sampler2DShadow', i); if (i < 0 || g < 0) throw new Error('three\'s shadows have changed');
  return chunk.slice(0, i) + PENUMBRA.trim() + ' ' + spun(chunk.slice(i));
}
THREE.ShaderChunk.shadowmap_pars_fragment = withPenumbra(THREE.ShaderChunk.shadowmap_pars_fragment);
/** Whether the sun is asked for at all: not on the side turned away from it, where it adds nothing whatever the answer (half the walls in town). K_BACK: how far round light still counts (sss.js skin); lacquer has a second surface of its own */
export function facing(chunk) {
  const i = chunk.indexOf('directionalLightShadow = directionalLightShadows[ i ];'), ask = '( directLight.visible && receiveShadow )', j = chunk.indexOf(ask, i); if (i < 0 || j < 0) throw new Error('three\'s lights have changed');
  return `#ifndef K_BACK\n#ifdef USE_CLEARCOAT\n#define K_BACK - 1.1\n#else\n#define K_BACK 0.0\n#endif\n#endif\n` + chunk.slice(0, j) + '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > K_BACK )' + chunk.slice(j + ask.length);
}
THREE.ShaderChunk.lights_fragment_begin = facing(THREE.ShaderChunk.lights_fragment_begin);
/** Nor is its glint worked out where none of its light arrives, in the shade and on the side turned away: the sum would be nothing, whatever its parts. (Lacquer has a second surface, turned its own way) */
export function unlit(chunk) {
  const i = chunk.indexOf('void RE_Direct_Physical('), at = 'vec3 irradiance = dotNL * directLight.color;', j = chunk.indexOf(at, i); if (i < 0 || j < 0) throw new Error('three\'s lights have changed');
  return chunk.slice(0, j + at.length) + '\n#ifndef USE_CLEARCOAT\n\tif ( irradiance.r + irradiance.g + irradiance.b <= 0.0 ) return;\n#endif' + chunk.slice(j + at.length);
}
/** How much a rough surface mirrors at each angle, x (times its own shine) and y (added to it): three reads that from a table for every pixel. From MATT on a short sum says the same: brick, paint and stone come out within 0.005 at the worst grazing angle, 0.001 elsewhere */
export const MATT = 0.6, MATT_FIT = [-2.8549, 1.4364, -0.9815, -0.1776, -0.9361, 1.5756, -4.4592, 0.6199, -1.1143, 0.5328];
export const mattShine = (r, v, p = MATT_FIT) => [p[1] + r * (p[2] + p[3] * r) + (p[4] + p[5] * r) * Math.exp(p[0] * v), (p[7] + r * (p[8] + p[9] * r)) * Math.exp(p[6] * v)];
export function noTable(chunk) {
  const at = 'material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;', i = chunk.indexOf(at); if (i < 0) throw new Error('three\'s lights have changed'); const p = MATT_FIT.map((v) => v.toFixed(4));
  return chunk.slice(0, i) + `if ( material.roughness >= ${MATT.toFixed(2)} ) { float kR = material.roughness; vec2 kE = exp( vec2( ${p[0]}, ${p[6]} ) * dotNVms ); material.dfg = vec2( ${p[1]} + kR * ( ${p[2]} + ${p[3]} * kR ) + ( ${p[4]} + ${p[5]} * kR ) * kE.x, ( ${p[7]} + kR * ( ${p[8]} + ${p[9]} * kR ) ) * kE.y ); }
	else material.dfg = textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 ).rg;` + chunk.slice(i + at.length);
}
THREE.ShaderChunk.lights_fragment_begin = noTable(THREE.ShaderChunk.lights_fragment_begin);
THREE.ShaderChunk.lights_physical_pars_fragment = unlit(THREE.ShaderChunk.lights_physical_pars_fragment);
/** For what is too fine to show a shadow's soft edge (blades of grass, leaves): one look at the map for each pixel, somewhere in the disc three would look at five spots of. Into its fragment shader */
export const oneLook = (chunk) => {
  const i = chunk.indexOf('if ( frustumTest ) {', chunk.indexOf('float getShadow( sampler2DShadow')), a = chunk.indexOf('shadow = (', i), b = chunk.indexOf(') * 0.2;', a); if (i < 0 || a < 0 || b < 0) throw new Error('three\'s shadows have changed');
  return chunk.slice(0, a) + `shadow = texture( shadowMap, vec3( shadowCoord.xy + ( ${spot(2, 5)} ) * radius, shadowCoord.z ) );` + chunk.slice(b + 8);
};
export const plainShadows = (frag) => frag.replace('#include <shadowmap_pars_fragment>', oneLook(THREE.ShaderChunk.shadowmap_pars_fragment.replace('shadowRadius < 0.0', 'false').replace(/shadowRadius \*/g, 'abs( shadowRadius ) *')));
