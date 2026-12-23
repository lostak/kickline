// Grind sparks: trucks on a metal rail or steel coping throw a spray of short-lived sparks back along
// the rail. A fixed pool (no allocation while skating) so it never costs frame rate; the renderer
// draws the pool as one Points object (render.js). Pure module, tested in tests/feel.grind.accuracy.
export const SPARK_MAX = 64, SPARK_LIFE = 0.32, SPARK_G = 12.5;
// sparks per second for a grind at `speed` m/s on a rail kind; concrete ledges don't spark
export function sparkRate(kind, speed) {
  if (kind !== 'rail' && kind !== 'coping') return 0;
  return Math.max(0, Math.min(140, (speed - 1.5) * 22));
}
export class SparkPool {
  constructor(n = SPARK_MAX) {
    this.n = n; this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n);
    this.next = 0; this.carry = 0; this.seed = 1;
    for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -1e4;     // parked out of sight until emitted
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  // emit for dt seconds of grinding at p, travelling along unit (dx, dz) at speed
  emit(p, dx, dz, speed, kind, dt) {
    this.carry += sparkRate(kind, speed) * dt;
    let k = 0;
    while (this.carry >= 1) {
      this.carry -= 1; k++;
      const i = this.next; this.next = (this.next + 1) % this.n;
      const fwd = -0.2 + this.rnd() * 0.6, side = (this.rnd() - 0.5) * 2.4, up = 0.8 + this.rnd() * 1.8;
      // scraped off the rail, which isn't moving: they keep little of your speed, so they trail
      // behind you, fanned sideways and flicked up
      this.vel[i * 3] = dx * speed * fwd - dz * side;
      this.vel[i * 3 + 1] = up;
      this.vel[i * 3 + 2] = dz * speed * fwd + dx * side;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.life[i] = SPARK_LIFE * (0.6 + this.rnd() * 0.4);
    }
    return k;
  }
  // a splash at p: every point of the pool thrown up and out at once, in a crown
  splash(p) {
    for (let i = 0; i < this.n; i++) {
      const a = (i / this.n) * Math.PI * 2 * 5 + this.rnd(), out = 0.6 + this.rnd() * 2.2;
      this.vel[i * 3] = Math.cos(a) * out; this.vel[i * 3 + 1] = 2.2 + this.rnd() * 3.4; this.vel[i * 3 + 2] = Math.sin(a) * out;
      this.pos[i * 3] = p.x + Math.cos(a) * 0.25; this.pos[i * 3 + 1] = p.y + 0.05; this.pos[i * 3 + 2] = p.z + Math.sin(a) * 0.25;
      this.life[i] = 0.45 + this.rnd() * 0.45;
    }
  }
  update(dt) {
    let alive = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.life[i] = 0; this.pos[i * 3 + 1] = -1e4; continue; }
      alive++;
      this.vel[i * 3 + 1] -= SPARK_G * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    return alive;
  }
}
