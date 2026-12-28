// Deep-space backdrop behind the globe: parallax stars and a few made-up planets that drift
// around as you spin and tilt the Earth. Everything is drawn procedurally, no image assets.
import { rng as mulberry32 } from './daily.js';

// Each planet sits at a fixed "sky longitude" (az, degrees) and height (el, -1..1 of half the screen).
export const PLANETS = [
  { name: 'Ollie Prime', az: 20, el: -0.62, r: 46, kind: 'ringed', c1: '#e8c27a', c2: '#a8683a', ring: '#f3dfb0', depth: 0.55 },
  { name: 'Coping', az: 95, el: 0.55, r: 26, kind: 'rocky', c1: '#ff7a55', c2: '#7a2a1c', depth: 0.75 },
  { name: 'Griptape', az: 160, el: -0.45, r: 64, kind: 'banded', c1: '#7f6bff', c2: '#2b1f7a', depth: 0.4 },
  { name: 'Wax Moon', az: 225, el: 0.62, r: 18, kind: 'icy', c1: '#e6f6ff', c2: '#6f9fc0', depth: 0.9 },
  { name: 'Kickline-9', az: 290, el: -0.6, r: 38, kind: 'lush', c1: '#c8ff2e', c2: '#2d6b3a', depth: 0.6 },
  { name: 'Halfpipe Major', az: 335, el: 0.42, r: 30, kind: 'ringed', c1: '#58c4ff', c2: '#1d4f7a', ring: '#bfe8ff', depth: 0.7 },
];

// Wrap an angle to -180..180.
export const wrap180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

// Where a planet lands on screen for a given view. Pure, so it can be tested.
export function planetScreen(p, view, W, H) {
  const pxPerDeg = Math.max(W, 900) / 150;
  const spin = view.lng * 0.6 + view.bearing;
  const x = W / 2 + wrap180(p.az - spin * p.depth) * pxPerDeg;
  const y = H / 2 + p.el * (H / 2) * 0.92 + view.lat * 2.2 * p.depth + view.pitch * 3 * p.depth;
  const scale = 1 + Math.max(0, view.zoom - 1.6) * 0.18 * p.depth;
  const fade = Math.max(0, Math.min(1, (6 - view.zoom) / 2.5));
  return { x, y, r: p.r * scale * Math.min(1.25, Math.max(0.7, W / 1400)), alpha: fade };
}

function drawPlanet(p) {
  const pad = p.kind === 'ringed' ? 2.3 : 1.3;
  const S = Math.ceil(p.r * 2 * pad) * 2;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const c = S / 2, R = p.r * 2; // drawn at 2x for crisp edges
  const rnd = mulberry32(p.az * 97 + 13);
  const ring = (front) => {
    g.save(); g.translate(c, c); g.rotate(-0.35); g.scale(1, 0.28);
    g.beginPath();
    if (front) g.arc(0, 0, R * 2.05, 0, Math.PI); else g.arc(0, 0, R * 2.05, Math.PI, Math.PI * 2);
    g.lineWidth = R * 0.42; g.strokeStyle = p.ring; g.globalAlpha = 0.55; g.stroke();
    g.lineWidth = R * 0.1; g.globalAlpha = 0.8; g.stroke();
    g.restore();
  };
  if (p.kind === 'ringed') ring(false);
  // Atmosphere glow.
  const glow = g.createRadialGradient(c, c, R * 0.9, c, c, R * 1.25);
  glow.addColorStop(0, p.c1 + '55'); glow.addColorStop(1, p.c1 + '00');
  g.fillStyle = glow; g.beginPath(); g.arc(c, c, R * 1.25, 0, Math.PI * 2); g.fill();
  // Body.
  g.save(); g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.clip();
  const body = g.createRadialGradient(c - R * 0.35, c - R * 0.35, R * 0.1, c, c, R);
  body.addColorStop(0, p.c1); body.addColorStop(1, p.c2);
  g.fillStyle = body; g.fillRect(0, 0, S, S);
  if (p.kind === 'banded' || p.kind === 'ringed') {
    for (let i = 0; i < 9; i++) {
      g.globalAlpha = 0.12 + rnd() * 0.18;
      g.fillStyle = rnd() > 0.5 ? '#ffffff' : '#000000';
      const y = c - R + rnd() * R * 2;
      g.fillRect(0, y, S, R * (0.06 + rnd() * 0.14));
    }
  } else if (p.kind === 'rocky' || p.kind === 'icy') {
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2, d = rnd() * R * 0.85, cr = R * (0.05 + rnd() * 0.14);
      g.globalAlpha = 0.25; g.fillStyle = p.kind === 'icy' ? '#7fa9c7' : '#3c120c';
      g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, cr, 0, Math.PI * 2); g.fill();
    }
  } else if (p.kind === 'lush') {
    for (let i = 0; i < 10; i++) {
      const a = rnd() * Math.PI * 2, d = rnd() * R * 0.8;
      g.globalAlpha = 0.45; g.fillStyle = '#1b4fa0';
      g.beginPath(); g.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, R * (0.15 + rnd() * 0.3), R * (0.08 + rnd() * 0.15), rnd() * 3, 0, Math.PI * 2); g.fill();
    }
  }
  // Night side.
  g.globalAlpha = 1;
  const night = g.createLinearGradient(c - R, c - R, c + R, c + R);
  night.addColorStop(0.45, 'rgba(0,0,10,0)'); night.addColorStop(1, 'rgba(0,0,10,0.85)');
  g.fillStyle = night; g.fillRect(0, 0, S, S);
  g.restore();
  if (p.kind === 'ringed') ring(true);
  return cv;
}

export class Space {
  constructor(canvas) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.view = { lng: -40, lat: 30, zoom: 1.6, bearing: 0, pitch: 0 };
    const rnd = mulberry32(4242);
    this.stars = Array.from({ length: 420 }, () => ({ u: rnd() * 360, v: rnd(), s: rnd() < 0.08 ? 1.6 : rnd() * 0.9 + 0.3, d: 0.15 + rnd() * 0.5, tw: rnd() * 6 }));
    this.sprites = null;
    this.queued = this.sized = false;
    this.set(this.view);
    addEventListener('resize', () => { this.sized = false; this.set(this.view); });
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.W = innerWidth; this.H = innerHeight;
    this.cv.width = this.W * dpr; this.cv.height = this.H * dpr;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.sized = true;
  }

  set(view) {
    this.view = view;
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => { this.queued = false; this.draw(); });
  }

  // The sky behind the globe, in a frame of its own: a start straight into a park never waits for it.

  draw() {
    if (!this.cv.clientWidth) return;                  // hidden: nobody is out there
    if (!this.sized) this.resize();
    this.sprites ||= PLANETS.map(drawPlanet);
    const { g, W, H, view } = this;
    g.clearRect(0, 0, W, H);
    const fade = Math.max(0, Math.min(1, (6 - view.zoom) / 2.5));
    if (fade <= 0) return;
    // Nebula wash.
    const neb = g.createRadialGradient(W * 0.2 - wrap180(view.lng) * 0.8, H * 0.25, 0, W * 0.2, H * 0.25, W * 0.7);
    neb.addColorStop(0, `rgba(120,70,255,${0.16 * fade})`); neb.addColorStop(1, 'rgba(120,70,255,0)');
    g.fillStyle = neb; g.fillRect(0, 0, W, H);
    // Stars.
    const pxPerDeg = Math.max(W, 900) / 120;
    const spin = view.lng * 0.6 + view.bearing;
    for (const s of this.stars) {
      const x = W / 2 + wrap180(s.u - spin * s.d) * pxPerDeg;
      if (x < -2 || x > W + 2) continue;
      const y = ((s.v * H * 1.2 + view.lat * 2 * s.d + view.pitch * 2 * s.d) % (H * 1.2) + H * 1.2) % (H * 1.2) - H * 0.1;
      g.globalAlpha = fade * (0.45 + 0.5 * Math.abs(Math.sin(s.tw)));
      g.fillStyle = '#fff';
      g.fillRect(x, y, s.s, s.s);
    }
    g.globalAlpha = 1;
    // Planets.
    PLANETS.forEach((p, i) => {
      const pos = planetScreen(p, view, W, H);
      if (pos.alpha <= 0) return;
      const spr = this.sprites[i];
      const size = (spr.width / (p.r * 2)) * pos.r;
      if (pos.x + size < 0 || pos.x - size > W) return;
      g.globalAlpha = pos.alpha;
      g.drawImage(spr, pos.x - size / 2, pos.y - size / 2, size, size);
    });
    g.globalAlpha = 1;
  }
}
