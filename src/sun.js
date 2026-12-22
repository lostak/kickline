// The real sun over a real place, right now: where it is in the sky (a standard low-precision solar
// position, good to a fraction of a degree) and the light and sky colours that go with that height:
// night, blue hour, golden hour, full day. Pure, so it is tested without a GPU.
const R = Math.PI / 180;

// date: a Date (UTC instant); lat/lon in degrees. Returns elevation above the horizon and azimuth
// clockwise from north, both in degrees.
export function sunPosition(date, lat, lon) {
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545.0;          // days since J2000
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = (((357.528 + 0.9856003 * n) % 360) + 360) % 360 * R;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R;
  const eps = (23.439 - 0.0000004 * n) * R;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst = ((18.697374558 + 24.06570982441908 * n) % 24 + 24) % 24;
  const ha = (gmst * 15 + lon) * R - ra;
  const la = lat * R;
  const elev = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha));
  return { elev: elev / R, az: ((az / R) % 360 + 360) % 360, dec: dec / R };
}

// The moon: height and bearing in degrees as seen from the ground (the Astronomical Almanac's
// low-precision lunar series, about 0.3 degrees, less the Earth's-radius parallax) and how much of its
// face is lit (0 new, 1 full). Same maths as Dirtline's night.js.
export function moonPosition(date, lat, lon) {
  const sin = (d) => Math.sin(d * R), cos = (d) => Math.cos(d * R);
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545.0, T = n / 36525;
  const lam = 218.32 + 481267.881 * T + 6.29 * sin(135.0 + 477198.87 * T) - 1.27 * sin(259.3 - 413335.36 * T) + 0.66 * sin(235.7 + 890534.22 * T)
    + 0.21 * sin(269.9 + 954397.74 * T) - 0.19 * sin(357.5 + 35999.05 * T) - 0.11 * sin(186.5 + 966404.03 * T);
  const bet = 5.13 * sin(93.3 + 483202.02 * T) + 0.28 * sin(228.2 + 960400.89 * T) - 0.28 * sin(318.3 + 6003.15 * T) - 0.17 * sin(217.6 - 407332.21 * T);
  const par = 0.9508 + 0.0518 * cos(135.0 + 477198.87 * T);
  const eps = 23.439 - 0.013 * T;
  const l = cos(bet) * cos(lam), m = cos(eps) * cos(bet) * sin(lam) - sin(eps) * sin(bet), k = sin(eps) * cos(bet) * sin(lam) + cos(eps) * sin(bet);
  const ra = Math.atan2(m, l), dec = Math.asin(k), la = lat * R;
  const gmst = ((18.697374558 + 24.06570982441908 * n) % 24 + 24) % 24, ha = (gmst * 15 + lon) * R - ra;
  let elev = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) / R;
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha)) / R;
  elev -= par * Math.cos(elev * R);
  const g = 357.528 + 0.9856003 * n, ls = 280.46 + 0.9856474 * n + 1.915 * sin(g) + 0.02 * sin(2 * g);
  const elong = Math.acos(Math.max(-1, Math.min(1, cos(bet) * cos(lam - ls))));
  return { elev, az: (az % 360 + 360) % 360, illum: (1 - Math.cos(elong)) / 2 };
}

// A direction (unit vector) in a level's local frame (x east, y up, z south, turned by the frame's rot,
// as geo.js makeFrame) for a sky position.
export function skyVector(elev, az, rot = 0) {
  const ce = Math.cos(elev * R), e = ce * Math.sin(az * R), nn = ce * Math.cos(az * R), up = Math.sin(elev * R);
  const x = e, z = -nn, c = Math.cos(rot), s = Math.sin(rot);
  return { x: x * c + z * s, y: up, z: -x * s + z * c };
}

// Sky and light keyframes by sun elevation (degrees). Colours are hex numbers; values blend linearly.
export const SKY_KEYS = [
  { elev: -12, top: 0x060a1a, mid: 0x101934, hor: 0x252f4c, fog: 0x18203a, near: 60, far: 430, hemi: 0x6d80b8, ground: 0x1c1a22, hemiI: 0.95, sun: 0xa6b8ff, sunI: 0.6, exposure: 1.1, cloud: 0.2, lamps: 1, stars: 1, cloudLit: 0x2a3048 },
  { elev: -4, top: 0x18214c, mid: 0x4a3a7a, hor: 0xe98a62, fog: 0x5a4a6e, near: 90, far: 520, hemi: 0x8c9cff, ground: 0x3a2a30, hemiI: 1.05, sun: 0xff9a66, sunI: 1.1, exposure: 1.05, cloud: 0.35, lamps: 1, stars: 0, cloudLit: 0x9a7c8c },
  { elev: 4, top: 0x335fb4, mid: 0x9db2d8, hor: 0xffc48c, fog: 0xe2c9ae, near: 140, far: 820, hemi: 0xd6d8ff, ground: 0x6b5a48, hemiI: 1.3, sun: 0xffc48a, sunI: 2.2, exposure: 0.95, cloud: 0.7, lamps: 0, stars: 0, cloudLit: 0xffe2c4 },
  { elev: 15, top: 0x2f6fd6, mid: 0x7fb0ec, hor: 0xd9e6f2, fog: 0xc9d8e6, near: 160, far: 900, hemi: 0xcfe0ff, ground: 0x6b6152, hemiI: 1.5, sun: 0xfff1dc, sunI: 2.6, exposure: 0.88, cloud: 0.9, lamps: 0, stars: 0, cloudLit: 0xffffff },
];
const COLOR_KEYS = ['top', 'mid', 'hor', 'fog', 'hemi', 'ground', 'sun', 'cloudLit'];
const mixHex = (a, b, t) => {
  const ch = (v, s) => (v >> s) & 255;
  let out = 0;
  for (const s of [16, 8, 0]) out |= Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t) << s;
  return out;
};
export function skyAt(elev) {
  const K = SKY_KEYS;
  if (elev <= K[0].elev) return { ...K[0] , elev };
  if (elev >= K[K.length - 1].elev) return { ...K[K.length - 1], elev };
  let i = 0;
  while (elev > K[i + 1].elev) i++;
  const a = K[i], b = K[i + 1], t = (elev - a.elev) / (b.elev - a.elev);
  const out = { elev };
  for (const k of Object.keys(a)) {
    if (k === 'elev') continue;
    out[k] = COLOR_KEYS.includes(k) ? mixHex(a[k], b[k], t) : a[k] + (b[k] - a[k]) * t;
  }
  return out;
}

/**
 * Everything the renderer needs for the real sky now: sky colours, where the sun glows in the sky
 * (sunDir), and where the light (and its shadows) comes from (lightDir): the sun, held at least 14°
 * up so shadows never stretch across the whole map; at night, a high moonlight opposite the sun.
 */
export function realSky(date, lat, lon, rot = 0) {
  const p = sunPosition(date, lat, lon);
  const sky = skyAt(p.elev);
  const sunDir = skyVector(Math.max(p.elev, -6), p.az, rot);
  // at night the light comes from the real moon while it's up (bright when full), else from high overhead, dim
  const m = moonPosition(date, lat, lon), up = Math.max(0, Math.min(1, (m.elev + 1) / 13)), moonDir = skyVector(m.elev, m.az, rot);
  const night = p.elev <= -2, moonlit = Math.pow(m.illum, 1.5) * up;
  const lightDir = !night ? skyVector(Math.max(14, p.elev), p.az, rot) : moonlit > 0.08 ? skyVector(Math.max(20, m.elev), m.az, rot) : skyVector(62, (p.az + 180) % 360, rot);
  if (sky.stars > 0) sky.sunI *= 1 - sky.stars * (0.6 - 0.75 * moonlit);
  // which side of the disc is lit: toward the true sun (t = moon x up, the sky's horizontal there)
  const td = skyVector(p.elev, p.az, rot), side = -moonDir.z * td.x + moonDir.x * td.z >= 0 ? 1 : -1;
  const moon = { x: moonDir.x, y: moonDir.y, z: moonDir.z, illum: m.illum, side, show: up * Math.max(0, Math.min(1, (4 - p.elev) / 8)) };
  return { ...sky, az: p.az, sunDir, lightDir, moon, mood: p.elev >= 8 ? 'day' : 'dusk' };
}
