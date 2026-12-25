// The river, when it comes: the water in Dry Fork's concrete river, up to `level` m deep behind a front that runs down it,
// and where the front is t seconds into a mission that has a `flood`. One flat strip a few meters at a time from bank to
// bank, moved along by the front: 2,000 triangles in one draw, and none at all while the river is dry.
// The numbers are in flood.js.
import * as THREE from '../vendor/three.module.min.js';
import { BORE, depthAt, reach } from './flood.js';

// brown water with everything in it that lay in the river: slow clouds of silt, the light on its ripples, laces of foam
function water() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#86694a'; g.fillRect(0, 0, S, S); const around = (x, y, m, fn) => { for (const u of [0, S, -S]) for (const v of [0, S, -S]) if (x + u > -m && x + u < S + m && y + v > -m && y + v < S + m) fn(x + u, y + v); };
  for (let i = 0; i < 70; i++) { const R = 14 + 34 * rnd(), c = ['112,86,58', '150,124,90', '98,76,54', '132,112,88'][i % 4]; around(rnd() * S, rnd() * S, R, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${c},.42)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); }); }
  // ripples: short, across the way it runs, bowed like the ones on any quick water
  g.lineCap = 'round'; const arc = (n, tone, w, l0, l1) => { for (let i = 0; i < n; i++) { const l = l0 + (l1 - l0) * rnd(), b = (rnd() - 0.2) * l * 0.5; g.strokeStyle = tone(); g.lineWidth = w * (0.5 + rnd()); around(rnd() * S, rnd() * S, l, (x, y) => { g.beginPath(); g.moveTo(x - l / 2, y); g.quadraticCurveTo(x, y + b, x + l / 2, y + (b > 0 ? 1 : -1)); g.stroke(); }); } };
  arc(300, () => `rgba(74,56,38,${0.12 + 0.2 * rnd()})`, 3, 8, 30); arc(260, () => `rgba(205,190,166,${0.1 + 0.22 * rnd()})`, 2, 6, 26); arc(70, () => `rgba(240,232,214,${0.3 + 0.3 * rnd()})`, 1.6, 4, 16); arc(9, () => 'rgba(46,34,24,.75)', 3, 9, 18);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

const BLUE = new THREE.Color('#4f7fb8');
export class River {
  // w: the river (drytown.js rivers()[0]); its line runs with z, a point every few meters
  constructor(root, w) {
    this.w = w; const { step, cols } = BORE, z0 = w.line[0].z, z1 = w.line.at(-1).z, n = this.n = Math.ceil((z1 - z0) / step) + 1; this.rows = [];
    let k = 0; for (let i = 0; i < n; i++) { const z = Math.min(z1, z0 + i * step); while (k < w.line.length - 2 && w.line[k + 1].z < z) k++; const a = w.line[k], b = w.line[k + 1], t = (z - a.z) / (b.z - a.z); this.rows.push({ z, x: a.x + (b.x - a.x) * t, y: -(a.D + (b.D - a.D) * t) }); }
    const g = this.geo = new THREE.BufferGeometry(), idx = []; for (const [name, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * cols * s), s).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j; idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); } g.setIndex(idx);
    // (color: how much of it is foam, red the front's and green the edge's. The sky lies on it, more the flatter you look at it, broken up by the ripples)
    const m = new THREE.MeshStandardMaterial({ map: water(), vertexColors: true, roughness: 0.8, metalness: 0 }); this.sky = { value: new THREE.Color('#8fa9c4') };
    m.onBeforeCompile = (s) => {
      s.uniforms.uSky = this.sky; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSky;').replace('#include <color_fragment>', `float rip = dot(diffuseColor.rgb, vec3(0.4)); float foam = smoothstep(0.35, 0.8, max(vColor.r, vColor.g * 0.75) * 0.85 + rip * 1.6 - 0.28); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.8, 0.7), foam);`)
        .replace('#include <opaque_fragment>', `vec3 nw = normalize(normal + vec3(0.0, (rip - 0.2) * 1.5, 0.0)); float fr = pow(1.0 - clamp(dot(nw, normalize(vViewPosition)), 0.0, 1.0), 2.5); outgoingLight = mix(outgoingLight, uSky * (0.55 + rip * 1.5), clamp(0.12 + fr * 0.85, 0.0, 0.85) * (1.0 - foam * 0.85));\n#include <opaque_fragment>`);
    };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; root.add(this.mesh); this.t = 0;
  }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mesh.material.map.dispose(); this.mesh.material.dispose(); }
  // front: z it has got to (Infinity: it fills the river); level: m deep, 0 for none
  // haze: the color of the air; clear: how much blue sky there is over it, 0 to 1
  set(dt, front, level, haze = null, clear = 0) {
    if (haze) this.sky.value.copy(haze).lerp(BLUE, clear * 0.85);
    this.mesh.visible = level > 0.01; if (!this.mesh.visible) return; this.t += dt; this.mesh.material.map.offset.y = -(this.t * 0.42) % 1;
    const { cols } = BORE, { w, geo } = this, P = geo.attributes.position.array, N = geo.attributes.normal.array, U = geo.attributes.uv.array, C = geo.attributes.color.array, T = this.t; let o = 0, q = 0, last = 0;
    this.rows.forEach((r, i) => {
      const near = front - r.z, deep = depthAt(r.z, front, level), half = deep ? reach(w, deep) + 0.05 : 0.01, foam = near < 0 ? 0 : Math.max(0, 1 - near / 13); if (deep) last = i;
      for (let j = 0; j < cols; j++) {
        const u = (j / (cols - 1)) * 2 - 1, lap = deep ? 0.07 * Math.sin(r.z * 0.7 + u * 5 - T * 5.5) + 0.05 * Math.sin(r.z * 1.7 - u * 9 - T * 8) + foam * deep * (0.42 + 0.2 * Math.sin(u * 11 + T * 9 + r.z)) : 0, k = Math.abs(u) > 0.99 ? 0 : 1;
        P[o] = r.x + u * half; P[o + 1] = r.y + (deep ? Math.max(0.03, deep + lap * k) : -0.3); P[o + 2] = r.z;
        const nx = deep ? -0.12 * Math.cos(u * 5 + r.z * 0.7 - T * 5.5) : 0, nz = deep ? -0.16 * Math.cos(r.z * 0.7 + u * 5 - T * 5.5) + foam * 0.7 : 0, l = Math.hypot(nx, 1, nz); N[o] = nx / l; N[o + 1] = 1 / l; N[o + 2] = nz / l;
        C[o] = deep ? foam : 0; C[o + 1] = k ? 0 : 1; C[o + 2] = 0; o += 3; U[q++] = (r.x + u * half) / 8; U[q++] = r.z / 8;
      }
    });
    geo.setDrawRange(0, (last + 1 < this.n ? last + 1 : last) * (cols - 1) * 6); for (const k of ['position', 'normal', 'uv', 'color']) geo.attributes[k].needsUpdate = true;
  }
}
