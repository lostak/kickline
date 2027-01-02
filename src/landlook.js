// Three things of the made towns' views that real places use too: where the mesas of Dry Fork stand (madeland.js), the bands of rock in a cliff (hills.js) and the treads of a flight of steps. The views
// themselves, the bay and the desert (bayview.js, desertview.js), come with their towns.
import * as THREE from '../vendor/three.module.min.js';

const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b].map((v) => v.toFixed(4)).join(', '); };

/** The bands of rock in a cliff, by height (hills.js draws them into land that is steep): GLSL */
export const BANDS = `
  { vec3 at = vFar + cameraPosition; float y = at.y + 2.2 * sin(at.x * 0.011 + at.z * 0.017) + 4.0 * sin(at.y * 0.11), wall = smoothstep(0.32, 0.7, length(vUpN.xz)) * (1.0 - smoothstep(2500.0, 6000.0, length(vFar)));
    const vec3 rock[8] = vec3[8](${['#8f5238', '#a9694a', '#9f5f45', '#c0906a', '#955339', '#b17a55', '#c9a27c', '#a3634a'].map((c) => `vec3(${lin(c)})`).join(', ')});
    float b = y / 7.0, f = fract(b), w = clamp(1.6 * fwidth(b), 0.22, 1.0); int i = int(mod(floor(b), 8.0));
    vec3 band = mix(rock[i], rock[(i + 1) % 8], smoothstep(1.0 - w, 1.0, f));
    float stain = 0.5 + 0.5 * sin(at.x * 0.19 + 2.0 * sin(at.z * 0.07)) * sin(at.z * 0.23 + 2.0 * sin(at.x * 0.05));      // (dark streaks where the water comes down)
    diffuseColor.rgb = mix(diffuseColor.rgb, band * (0.92 - 0.2 * stain), 0.85 * wall); }`;
export const TREAD = { rise: 0.15, least: 0.42 };
/** The treads of a flight down the line pts ([{ x, z }]), width wide: [{ x, z, y, d }], y the top, d how deep, on ground(x, z) */
export function stepTreads(pts, ground) {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, at = (u) => ground(a.x + ux * u, a.z + uz * u);
    for (let u = 0; u < l - 0.05;) { let d = TREAD.least; const y0 = at(u); while (d < 2.4 && Math.abs(at(Math.min(l, u + d)) - y0) < TREAD.rise) d += 0.1; d = Math.min(d, l - u); out.push({ x: a.x + ux * (u + d / 2), z: a.z + uz * (u + d / 2), y: at(u + d / 2), d, yaw: Math.atan2(ux, uz) }); u += d; }
  }
  return out;
}

export const MESAS = [[-560, 470, 190, 120, 118, 0.4], [-790, 160, 120, 95, 92, 1.2], [120, 800, 260, 130, 134, 0.1], [560, 640, 130, 105, 106, 0.8], [830, 120, 170, 110, 128, 1.5], [640, -480, 210, 120, 112, 2.3], [-90, -860, 300, 120, 122, 0], [-640, -520, 110, 90, 146, 0.6], [-560, -590, 60, 52, 126, 0.2]];      // x, z, half as long, half as wide, how tall, turned
