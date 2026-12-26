// The netting round a scaffold (works.js): you see the wall and the floors of planks through it. A sheet a bay wide and
// two floors high is laced to the poles by its hems, bellies out between them, moves a little in the wind and creases down
// from its ties. Straight on you look through its holes, along it the threads close up. Near you the threads show one by
// one; where they are thinner than a pixel they fade to how much they cover, so nothing crawls.
import * as THREE from '../vendor/three.module.min.js';
import { WORKS, worksAt } from './works.js';

// cover: how much of it is thread, seen straight on; weave: m from thread to thread; hem, band: m wide, band every `row` m; tie: m apart; wind: m
export const NETTING = { cover: 0.6, most: 0.96, weave: 0.03, hem: 0.05, band: 0.035, row: 1, tie: 0.5, wind: 0.035, cols: [0, 0.16, 0.5, 0.84, 1] };
// dark green, black, pale gray, blue
const HUES = [[0.035, 0.15, 0.085], [0.045, 0.05, 0.055], [0.42, 0.42, 0.4], [0.05, 0.14, 0.3]];
/** How much of what is behind it a sheet hides, seen at this cosine to its face */
export const covers = (cos, c = NETTING.cover) => Math.min(NETTING.most, 1 - Math.pow(1 - c, 1 / Math.max(0.12, Math.abs(cos))));

const pick = (k) => { const v = Math.sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
/** The sheets of one of the works, top: the wall's top edge. Adds to G = { pos, nor, col, net, size, idx } (newNets) */
export function sheets(G, w, top) {
  if (!w.net) return G;
  const W = WORKS, n = Math.max(2, Math.round(w.l / W.bay)), S = (i) => 0.1 + ((w.l - 0.2) * i) / n, d0 = W.off, d1 = W.off + W.deep, end = Math.min(top, w.y + W.net) + 1, from = w.shed ? w.y + W.deck + W.thick + W.board * 0.6 : w.y + 2.2;
  const rows = Math.max(1, Math.round((end - from) / (W.lift * 2))), hy = (end - from) / rows, hue = HUES[Math.floor(((w.tone * 7) % 1) * HUES.length)];
  // from (s0, dA) to (s1, dB) along the wall and out from it, facing (ns, nd)
  const sheet = (s0, dA, s1, dB, y0, y1, ns, nd, q) => {
    const l = Math.hypot(s1 - s0, dB - dA), K = NETTING.cols, belly = 0.05 + 0.08 * q, o = G.pos.length / 3, tone = 0.88 + 0.24 * q;
    for (const k of K) for (const y of [y0, y1]) {
      const loose = Math.sin(k * Math.PI), out = belly * loose, [x, z] = worksAt(w, s0 + (s1 - s0) * k + ns * out, dA + (dB - dA) * k + nd * out); G.pos.push(x, y, z); G.nor.push(w.tx * ns + w.nx * nd, 0, w.tz * ns + w.nz * nd);
      G.col.push(hue[0] * tone, hue[1] * tone, hue[2] * tone); G.net.push(k * l, y - y0, loose, q); G.size.push(l, y1 - y0);
    }
    for (let i = 0; i + 1 < K.length; i++) { const a = o + i * 2; G.idx.push(a, a + 2, a + 3, a, a + 3, a + 1); }
  };
  for (let f = 0; f < rows; f++) {
    const y0 = from + f * hy + 0.02, y1 = from + (f + 1) * hy - 0.02, q = (i) => pick(w.k * 997 + f * 40 + i);
    for (let i = 0; i < n; i++) sheet(S(i) + 0.02, d1 + 0.04, S(i + 1) - 0.02, d1 + 0.04, y0, y1, 0, 1, q(i));
    sheet(S(n) + 0.04, d1, S(n) + 0.04, d0, y0, y1, 1, 0, q(38)); sheet(S(0) - 0.04, d0, S(0) - 0.04, d1, y0, y1, -1, 0, q(39));
  }
  return G;
}
export const newNets = () => ({ pos: [], nor: [], col: [], net: [], size: [], idx: [] });

const f = (v) => v.toFixed(4), N = NETTING;
export function netMaterial(time) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  m.customProgramCacheKey = () => 'netting'; m.onBeforeCompile = (sh) => {
    sh.uniforms.uNetT = time;
    sh.vertexShader = 'uniform float uNetT; attribute vec4 aNet; attribute vec2 aSize; varying vec4 vNet; varying vec2 vSize; varying vec3 vAlong;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vNet = aNet; vSize = aSize; vAlong = normalize(normalMatrix * vec3(normal.z, 0.0, -normal.x));
      transformed += normal * aNet.z * ${f(N.wind)} * (sin(uNetT * 1.3 + position.x * 0.31 + position.z * 0.27 + aNet.w * 6.0) + 0.4 * sin(uNetT * 3.1 + position.y * 1.7));`);
    sh.fragmentShader = 'varying vec4 vNet; varying vec2 vSize; varying vec3 vAlong; float kNetA;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 kP = vNet.xy, kW = max(fwidth(kP), vec2(1e-4)), kE = min(kP, vSize - kP);      // m from its nearest edges
        #define kStrip(d, w, px) clamp(((w) - (d)) / (px) + 0.5, 0.0, 1.0)
        float kHem = max(kStrip(kE.x, ${f(N.hem)}, kW.x), kStrip(kE.y, ${f(N.hem)}, kW.y));
        float kBand = kStrip(abs(fract(kP.y / ${f(N.row)}) - 0.5) * ${f(N.row)}, ${f(N.band / 2)}, kW.y) * min(1.0, ${f(N.band)} / kW.y);
        // the threads, as far as they are wider than a pixel
        vec2 kT = abs(fract(kP / ${f(N.weave)}) - 0.5) * 2.0, kQ = 2.0 * kW / ${f(N.weave)}; float kOpen = ${f(Math.sqrt(1 - N.cover))}, kNear = clamp(1.6 - max(kW.x, kW.y) / ${f(N.weave * 0.4)}, 0.0, 1.0);
        float kHoles = smoothstep(kOpen + kQ.x, kOpen - kQ.x, kT.x) * smoothstep(kOpen + kQ.y, kOpen - kQ.y, kT.y);
        float kCos = max(0.12, abs(dot(normalize(vNormal), normalize(vViewPosition))));
        kNetA = min(${f(N.most)}, 1.0 - pow(1.0 - ${f(N.cover)}, 1.0 / kCos)); kNetA = mix(kNetA, 1.0 - 0.94 * kHoles, kNear);
        kNetA = max(kNetA, max(kHem, kBand) * 0.95);
        // laced to the pole by its hem
        float kTie = kStrip(length(vec2(kE.x - ${f(N.hem * 0.55)}, (fract(kP.y / ${f(N.tie)}) - 0.5) * ${f(N.tie)})), 0.016, kW.x + kW.y) * clamp(0.03 / kW.y, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.22 * max(kHem, kBand)), vec3(0.45), kTie); diffuseColor.a = kNetA;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        // creases: down between the poles, and slanting in from the ties
        float kUp = vNet.y / vSize.y, kS = vNet.w * 17.0, kIn = min(vNet.x, vSize.x - vNet.x);
        float kCrease = cos(vNet.x * 6.1 + kS + 1.3 * sin(vNet.y * 0.9 + kS)) * 0.5 + cos(vNet.x * 14.0 + vNet.y * 1.1 + kS * 2.0) * 0.3 + cos((kIn * 2.2 - abs(kUp - 0.5) * 6.0) * 4.0 + kS) * 0.35 * smoothstep(0.9, 0.0, kIn);
        normal = normalize(normal + vAlong * kCrease * 0.42);`);
  };
  return m;
}
/** One mesh for all of them, or null. list: [{ w, top }] */
export function netMesh(list, time) {
  const G = newNets(); for (const { w, top } of list) sheets(G, w, top); if (!G.idx.length) return null;
  const g = new THREE.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); set('position', G.pos, 3); set('normal', G.nor, 3); set('color', G.col, 3); set('aNet', G.net, 4); set('aSize', G.size, 2); g.setIndex(G.idx);
  // (it throws no shadow: the wall behind it stays bright enough to be seen through it)
  const m = new THREE.Mesh(g, netMaterial(time)); m.name = 'netting'; m.receiveShadow = true; return m;
}
