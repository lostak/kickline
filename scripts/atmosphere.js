// The air, as it is: sunlight scattered by its molecules (Rayleigh: blue six times as much as red), by the dust and damp low down
// (Mie: all colours, mostly onwards) and taken out by ozone high up. Out of the sun's height, how clear the air is and how high up
// one stands come the colour of the sky in every direction, of the sun, and of the haze before a far mountain. One bounce is worked out along
// each ray, all further ones together (after S. Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering
// Technique", 2020). That is some milliseconds, once for each light; what is drawn is a short formula fitted to it (fitSky), which the
// sky and the haze share. Pure: no three.js, no DOM (Kickline has the same file).
export const AIR = {
  R: 6360000, TOP: 6460000,                       // m: the earth, and where the air ends
  RAY: [5.802e-6, 13.558e-6, 33.1e-6], RAY_H: 8000,        // a metre, at sea level; m over which it thins to a third
  MIE: 3.996e-6, MIE_A: 0.44e-6, MIE_H: 1200, G: 0.76,     // scattered and swallowed by dust in very clear air (times `dust`); how much of it goes onwards
  OZONE: [0.65e-6, 1.881e-6, 0.085e-6], OZONE_AT: [25000, 15000],
  STEPS: 20, SUN: [1, 0.95, 0.91],                // along a ray; sunlight before it meets the air
  GROUND: 0.25,                                   // of the light that falls on the land, so much goes up again
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), PI = Math.PI;
// what a metre of air does at height h: [Rayleigh, Mie, ozone], as shares
const airAt = (h) => [Math.exp(-h / AIR.RAY_H), Math.exp(-h / AIR.MIE_H), Math.max(0, 1 - Math.abs(h - AIR.OZONE_AT[0]) / AIR.OZONE_AT[1])];
const toEdge = (r, mu, R) => { const d = r * r * (mu * mu - 1) + R * R; return d < 0 ? -1 : -r * mu + Math.sqrt(d); };          // m to a sphere round the earth's middle, from inside it
const toGround = (r, mu) => { const d = r * r * (mu * mu - 1) + AIR.R * AIR.R; return mu >= 0 || d < 0 ? -1 : Math.max(0, -r * mu - Math.sqrt(d)); };   // -1: it misses the ground

export class Air {
  // dust: 1 very clear .. 4 a hazy valley
  constructor(dust = 1.6) { this.dust = dust; this.nT = [40, 96]; this.T = this.through(); this.nM = [8, 24]; this.M = this.many(); }
  // light left after the way out of the air from height h, the way up being mu: worked out once in a table, finer near the horizon
  through() {
    const [H, U] = this.nT, out = new Float32Array(H * U * 3);
    for (let i = 0; i < H; i++) for (let j = 0; j < U; j++) {
      const r = AIR.R + 1 + (AIR.TOP - AIR.R - 2) * (i / (H - 1)) ** 2, x = j / (U - 1) * 2 - 1, mu = Math.sign(x) * x * x, L = toEdge(r, mu, AIR.TOP), n = 40, d = [0, 0, 0];
      if (toGround(r, mu) >= 0) continue;
      for (let k = 0; k < n; k++) { const a = L * (k / n) ** 2, b = L * ((k + 1) / n) ** 2, s = (a + b) / 2, p = airAt(Math.sqrt(r * r + s * s + 2 * r * mu * s) - AIR.R); for (let c = 0; c < 3; c++) d[c] += p[c] * (b - a); }
      for (let c = 0; c < 3; c++) out[(i * U + j) * 3 + c] = Math.exp(-(AIR.RAY[c] * d[0] + (AIR.MIE + AIR.MIE_A) * this.dust * d[1] + AIR.OZONE[c] * d[2]));
    }
    return out;
  }
  // (from the tables: between its four neighbours)
  read(A, [H, U], h, mu, out) {
    const y = Math.sqrt(clamp(h / (AIR.TOP - AIR.R), 0, 1)) * (H - 1), x = (Math.sign(mu) * Math.sqrt(Math.abs(clamp(mu, -1, 1))) + 1) / 2 * (U - 1), i = Math.min(H - 2, Math.floor(y)), j = Math.min(U - 2, Math.floor(x)), f = y - i, g = x - j;
    for (let c = 0; c < 3; c++) out[c] = (A[(i * U + j) * 3 + c] * (1 - g) + A[(i * U + j + 1) * 3 + c] * g) * (1 - f) + (A[((i + 1) * U + j) * 3 + c] * (1 - g) + A[((i + 1) * U + j + 1) * 3 + c] * g) * f;
    return out;
  }
  sunAt(h, mu, out = [0, 0, 0]) { return this.read(this.T, this.nT, h, mu, out); }
  // along a ray from height h, up by mu, with the sun muS up and nu between the two: what is scattered this way. M: with every further bounce
  along(h, mu, muS, nu, M, steps = AIR.STEPS, one = null) {
    const r = AIR.R + h, hit = toGround(r, mu), L = hit >= 0 ? hit : toEdge(r, mu, AIR.TOP), out = [0, 0, 0], T = [1, 1, 1], sun = [0, 0, 0], all = [0, 0, 0], full = [0, 0, 0], g = AIR.G;
    const pR = one ? 1 / (4 * PI) : 3 / (16 * PI) * (1 + nu * nu), pM = one ? 1 / (4 * PI) : 3 / (8 * PI) * (1 - g * g) * (1 + nu * nu) / ((2 + g * g) * (1 + g * g - 2 * g * nu) ** 1.5);
    for (let k = 0; k < steps; k++) {
      const a = L * (k / steps) ** 2, b = L * ((k + 1) / steps) ** 2, s = (a + b) / 2, q = Math.sqrt(r * r + s * s + 2 * r * mu * s), y = q - AIR.R, p = airAt(y), up = clamp((r * muS + s * nu) / q, -1, 1);
      this.sunAt(y, up, sun); if (M) this.read(this.M, this.nM, y, up, all);
      for (let c = 0; c < 3; c++) {
        const ray = AIR.RAY[c] * p[0], mie = AIR.MIE * this.dust * p[1], ext = ray + mie + AIR.MIE_A * this.dust * p[1] + AIR.OZONE[c] * p[2], t = Math.exp(-ext * (b - a)), held = ext > 0 ? T[c] * (1 - t) / ext : 0;
        out[c] += held * (sun[c] * (ray * pR + mie * pM) + (M ? all[c] * (ray + mie) : 0)); full[c] += held * (ray + mie); T[c] *= t;
      }
    }
    if (hit >= 0) { const q = AIR.R, up = clamp((r * muS + L * nu) / q, -1, 1); this.sunAt(1, up, sun); for (let c = 0; c < 3; c++) out[c] += T[c] * sun[c] * Math.max(0, up) * AIR.GROUND / PI; }
    return one ? [out, full] : out;
  }
  // light that has bounced twice and more, from all round, for heights and heights of the sun
  many() {
    const [H, U] = this.nM, out = new Float32Array(H * U * 3), n = 6;
    for (let i = 0; i < H; i++) for (let j = 0; j < U; j++) {
      const h = Math.max(10, (AIR.TOP - AIR.R) * (i / (H - 1)) ** 2 - 10), x = j / (U - 1) * 2 - 1, muS = Math.sign(x) * x * x, sS = Math.sqrt(1 - muS * muS), L = [0, 0, 0], F = [0, 0, 0];
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const mu = 1 - 2 * (a + 0.5) / n, s = Math.sqrt(1 - mu * mu), nu = clamp(mu * muS + s * sS * Math.cos((b + 0.5) / n * PI), -1, 1), [o, f] = this.along(h, mu, muS, nu, false, 12, true); for (let c = 0; c < 3; c++) { L[c] += o[c] / (n * n); F[c] += f[c] / (n * n); } }
      for (let c = 0; c < 3; c++) out[(i * U + j) * 3 + c] = L[c] / (1 - Math.min(0.95, F[c]));
    }
    return out;
  }
  // the sky in direction d with the sun at s (unit [x, y, z]), from h metres up: linear light, sunlight before the air being 1
  sky(d, s, h = 500) { return this.along(Math.max(1, h), d[1], s[1], clamp(d[0] * s[0] + d[1] * s[1] + d[2] * s[2], -1, 1), true).map((v, c) => v * AIR.SUN[c]); }
  // the sun itself, through the air
  sun(s, h = 500) { return this.sunAt(Math.max(1, h), s[1]).map((v, c) => v * AIR.SUN[c]); }
}
