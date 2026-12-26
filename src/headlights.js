// What the headlights of the moving cars light: the street, the curb, walls, people and the car in front, from the side the car
// comes from. A small map round the picture says for every meter how much light falls there, where from and how high the car stands;
// it is worked out here for each picture after dark, and every lit material looks it up beside the street lamps (nightlight.js).
import * as THREE from '../vendor/three.module.min.js';

export const FAN = { reach: 19, N: 80, cell: 1, ahead: 26, edge: 8, tall: 32, power: 2.8 };      // m a low beam reaches; the map: texels, their size, how far ahead of you its middle is, the rim it fades out in, the heights it can tell apart
const HIGH = 3;                      // m above the street where the last of it ends
/** A low beam `a` meters ahead of the bumper and `s` to the side: 0..1, strongest some 4 m ahead */
export function fan(a, s) {
  if (a <= -1 || a >= FAN.reach) return 0;
  const w = 1.5 + 0.36 * Math.max(0, a), q = s / w, e = 1 - q * q; if (e <= 0) return 0;
  const far = 1 - a / FAN.reach; return Math.min(1, (a + 1) / 3.2) * far * Math.sqrt(far) * 1.2 * e;
}
/** How much of the light at x, z this map shows, 1 inside to 0 at its rim: past it the cars have their plain patch (trafficview.js) */
export const shown = (x, z, cx, cz) => Math.max(0, Math.min(1, (FAN.N * FAN.cell / 2 - Math.max(Math.abs(x - cx), Math.abs(z - cz))) / FAN.edge));

/** Lamps {x, y, z, dx, dz, k} (the middle of the bumper on the street, the way it points, how bright) into px, a map round cx, cz with heights from y0 */
export function headMap(px, lamps, cx, cz, y0) {
  const { N, cell, reach, tall } = FAN, x0 = cx - N * cell / 2, z0 = cz - N * cell / 2; px.fill(0);
  for (const l of lamps) {
    const W = 1.5 + 0.36 * reach + cell, mx = l.x + l.dx * reach / 2, mz = l.z + l.dz * reach / 2, ex = Math.abs(l.dx) * (reach / 2 + 2) + Math.abs(l.dz) * W, ez = Math.abs(l.dz) * (reach / 2 + 2) + Math.abs(l.dx) * W;
    const i0 = Math.max(0, Math.floor((mx - ex - x0) / cell)), i1 = Math.min(N - 1, Math.ceil((mx + ex - x0) / cell)), j0 = Math.max(0, Math.floor((mz - ez - z0) / cell)), j1 = Math.min(N - 1, Math.ceil((mz + ez - z0) / cell));
    const up = Math.max(0, Math.min(255, Math.round((l.y - y0) / tall * 255)));
    for (let j = j0; j <= j1; j++) {
      const z = z0 + (j + 0.5) * cell, dz = z - l.z;
      for (let i = i0, o = (j * N + i0) * 4; i <= i1; i++, o += 4) {
        const x = x0 + (i + 0.5) * cell, dx = x - l.x, a = dx * l.dx + dz * l.dz, s = dx * l.dz - dz * l.dx, w = 3.2 + 0.36 * Math.max(0, a);
        if (a < -2.5 || a > reach + 1.5 || s > w || s < -w) continue;
        const v = Math.round(255 * Math.sqrt(fan(a, s) * l.k * shown(x, z, cx, cz)));
        if (v < px[o] || (v === 0 && px[o + 3])) continue;                      // (the brighter one says where from; just past a fan the map goes on, dark, so its rim reads right)
        const d = 127.5 / (Math.sqrt(dx * dx + dz * dz) || 1); px[o] = v; px[o + 1] = Math.round(127.5 - dx * d); px[o + 2] = Math.round(127.5 - dz * d); px[o + 3] = up;
      }
    }
  }
  return px;
}

const px = new Uint8Array(FAN.N * FAN.N * 4), tex = new THREE.DataTexture(px, FAN.N, FAN.N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
/** Shared by every lit material: the map; its corner, one over its width and how bright; the height its lowest car could stand at and the
 * height no lamp reaches; the piece of the map with light in it (middle, half its size), since most of a picture is outside it */
export const HEADS = { tex: { value: tex }, box: { value: new THREE.Vector4(0, 0, 1 / (FAN.N * FAN.cell), 0) }, y0: { value: new THREE.Vector2() }, lit: { value: new THREE.Vector4() } };
/** The piece of the world the lamps light: [middle x, z, half its width along x, z] */
export function litPart(lamps, on = null) {
  const b = [1e9, 1e9, -1e9, -1e9], W = 1.5 + 0.36 * FAN.reach + FAN.cell;
  for (const l of lamps) for (const [a, w] of [[-1.5, 2.5], [FAN.reach + 1, W]]) { const x = l.x + l.dx * a, z = l.z + l.dz * a, ex = Math.abs(l.dz) * w, ez = Math.abs(l.dx) * w; b[0] = Math.min(b[0], x - ex); b[1] = Math.min(b[1], z - ez); b[2] = Math.max(b[2], x + ex); b[3] = Math.max(b[3], z + ez); }
  if (on) for (const [i, c] of [[0, on[0]], [1, on[1]]]) { b[i] = Math.max(b[i], c - FAN.N * FAN.cell / 2); b[i + 2] = Math.min(b[i + 2], c + FAN.N * FAN.cell / 2); }      // (never past the map)
  return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, (b[2] - b[0]) / 2, (b[3] - b[1]) / 2];
}
/** The map's middle for an eye at x, z that looks along dx, dz: on whole texels, so the light doesn't swim when you move */
export const middle = (x, z, dx, dz) => { const d = Math.hypot(dx, dz) || 1, on = (v) => Math.round(v / FAN.cell) * FAN.cell; return [on(x + dx / d * FAN.ahead), on(z + dz / d * FAN.ahead)]; };
export function lightHeads(lamps, cx, cz, y, night) {
  const half = FAN.N * FAN.cell / 2, near = night > 0.02 ? lamps.filter((l) => Math.max(Math.abs(l.x - cx), Math.abs(l.z - cz)) < half + FAN.reach) : [];
  HEADS.box.value.set(cx - half, cz - half, 1 / (2 * half), near.length ? FAN.power * night : 0); if (!near.length) return 0;
  const y0 = y - FAN.tall / 2; HEADS.y0.value.set(y0, near.reduce((m, l) => Math.max(m, l.y), -1e9) + HIGH); HEADS.lit.value.set(...litPart(near, [cx, cz])); headMap(px, near, cx, cz, y0); tex.needsUpdate = true; return near.length;
}

export const HEADS_HEAD = 'uniform sampler2D uHeadTex;\nuniform vec4 uHeadBox;\nuniform vec2 uHeadY;\nuniform vec4 uHeadLit;\n';
// kLw: where the pixel is, kLm: which way it faces (nightlight.js). A low beam lights what stands up to the height of the
// lamps and little above, walls that face the car more than the street it skims, and nothing that faces away.
export const HEADS_BODY = `if (uHeadBox.w > 0.0 && kLw.y < uHeadY.y && abs(kLw.x - uHeadLit.x) < uHeadLit.z && abs(kLw.z - uHeadLit.y) < uHeadLit.w) {
      vec4 kHs = texture2D(uHeadTex, (kLw.xz - uHeadBox.xy) * uHeadBox.z);
      if (kHs.r > 0.02) {
        float kHy = kLw.y - uHeadY.x - kHs.a * ${FAN.tall.toFixed(1)}, kHg = kHs.r * kHs.r * uHeadBox.w * (0.62 * max(kLm.y, 0.0) + max(dot(kLm.xz, kHs.gb * 2.0 - 1.0), 0.0));
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.94, 0.8) * (kHg * clamp((1.5 - kHy) * 1.3, 0.07, 1.0) * clamp(${(HIGH / 1.5).toFixed(1)} - kHy / 1.5, 0.0, 1.0) * clamp(1.7 + kHy * 0.6, 0.0, 1.0));
      }
    }`;
