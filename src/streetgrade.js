// Streets on a hillside. The land's heights come from the map every 4 m, and a street laid straight onto them tilts sideways with the hill,
// with every car parked on it. A real street is cut into the hill: it climbs along its length but lies level from sidewalk to sidewalk, and
// the ground beside it runs up or down to meet the hill. Here are the meters the ground is raised or lowered by for that. Numbers only.
export const GRADE = {
  cell: 2,        // m: between two points of the grid
  walk: 3.2,      // m: beyond the curb it stays level, for the sidewalk
  bank: 11,       // m: from there the ground runs back into the hill
  step: 4,        // m: the street's own height is read this often along its middle...
  ease: 2,        // ...and evened over so many of them to either side
  train: 10,      // ...a railway's over this many: trains don't climb every rise
  track: 3,       // m: half as wide as this is a single track with its ballast...
  bed: 14,        // ...but this far those beside it have their say, so they all share one level bed
  piece: 20,      // m: a street is worked through in pieces no longer than this
  soft: 2,        // times the whole is evened out, or a wheel would feel where one street hands over to the next
  most: 6,        // m: never raised or lowered by more than this
};

const ease = (t) => t * t * (3 - 2 * t);

/** A street's height every GRADE.step meters or a little less along its middle, evened (its ends keep theirs, so pieces of a street meet) */
export function profile(pts, ground, over = GRADE.ease) {
  const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const all = at[at.length - 1], n = Math.max(1, Math.ceil(all / GRADE.step)), step = all / n || 1, raw = [];
  for (let k = 0, i = 1; k <= n; k++) {
    const s = Math.min(all, k * step); while (i < pts.length - 1 && at[i] < s) i++;
    const a = pts[i - 1], b = pts[i], t = (s - at[i - 1]) / (at[i] - at[i - 1] || 1); raw.push(ground(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t));
  }
  const y = raw.map((_, i) => { const r = Math.min(over, i, n - i); let s = 0; for (let k = -r; k <= r; k++) s += raw[i + k]; return s / (2 * r + 1); });
  return { at, step, y };
}

// each point the mean of itself and its neighbors (1 2 1 both ways), rows then columns
function soften(v, n) {
  const row = new Float32Array(n);
  for (const [one, line] of [[1, n], [n, 1]]) for (let j = 0; j < n; j++) {
    const at = j * line; for (let k = 0; k < n; k++) row[k] = v[at + k * one];
    for (let k = 1; k < n - 1; k++) v[at + k * one] = (row[k - 1] + 2 * row[k] + row[k + 1]) / 4;
  }
}

/**
 * How much the ground is raised (or, below 0, lowered) at any point so the streets lie level across.
 * roads: [{ pts, hw, walk, bank, ease, bed }] (walk, bank: if not as GRADE has them; ease: over how many steps it is evened; bed: m, how far off it still counts beside others), ground(x, z): the land as it is, R: m from the middle that are looked after.
 * null where no street needs it.
 */
export function levelStreets(roads, ground, R) {
  const { cell, piece } = GRADE, n = Math.ceil((2 * R) / cell) + 1, sum = new Float32Array(n * n), wide = new Float32Array(n * n), most = new Float32Array(n * n);
  const near = new Float32Array(n * n).fill(Infinity), high = new Float32Array(n * n);      // (of the street in hand: how far off its middle is, squared, and how high that lies)
  const lo = (v) => Math.max(0, Math.ceil((v + R) / cell)), hi = (v) => Math.min(n - 1, Math.floor((v + R) / cell));
  for (const r of roads) {
    const flat = r.hw + (r.walk ?? GRADE.walk), bank = r.bank ?? GRADE.bank, far = flat + bank, { at, step, y } = profile(r.pts, ground, r.ease), mine = [];
    for (let i = 1; i < r.pts.length; i++) {
      const p = r.pts[i - 1], q = r.pts[i], len = at[i] - at[i - 1], m = Math.ceil(len / piece); if (!(len > 0)) continue;
      const ux = (q.x - p.x) / len, uz = (q.z - p.z) / len, l = len / m;
      for (let c = 0; c < m; c++) {      // (a long stretch in pieces, or most of the box round it would lie far off)
        const ax = p.x + ux * l * c, az = p.z + uz * l * c, bx = ax + ux * l, bz = az + uz * l, s0 = at[i - 1] + l * c;
        const x0 = lo(Math.min(ax, bx) - far), x1 = hi(Math.max(ax, bx) + far), z0 = lo(Math.min(az, bz) - far), z1 = hi(Math.max(az, bz) + far);
        for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) {
          const x = k * cell - R - ax, z = j * cell - R - az, t = Math.max(0, Math.min(l, x * ux + z * uz)), dx = x - ux * t, dz = z - uz * t, d = dx * dx + dz * dz, g = j * n + k;
          if (d >= far * far || d >= near[g]) continue; if (near[g] === Infinity) mine.push(g);
          const s = (s0 + t) / step, f = Math.min(y.length - 2, s | 0); near[g] = d; high[g] = y[f] + (y[f + 1] - y[f]) * (s - f);
        }
      }
    }
    for (const g of mine) {
      // where streets meet, the one whose middle is nearer says more, so each runs smoothly into the other
      const d = Math.sqrt(near[g]), w = d <= flat ? 1 : 1 - ease((d - flat) / bank), s = d / (r.bed || r.hw), o = r.bed ? Math.max(0, d - flat) / r.hw : 0, share = w / (0.05 + s * s * s * s + o * o * o * o);      // (o: a railway leaves the street beside it alone)
      near[g] = Infinity;
      sum[g] += share * high[g]; wide[g] += share; if (w > most[g]) most[g] = w;
    }
  }
  let any = false;
  for (let j = 0, at = 0; j < n; j++) for (let k = 0; k < n; k++, at++) {
    if (!(wide[at] > 0)) continue; const up = (sum[at] / wide[at] - ground(k * cell - R, j * cell - R)) * most[at];
    sum[at] = Math.max(-GRADE.most, Math.min(GRADE.most, up)); if (Math.abs(up) > 0.02) any = true;
  }
  if (!any) return null;
  for (let q = 0; q < GRADE.soft; q++) soften(sum, n);
  return (x, z) => {
    const u = (x + R) / cell, v = (z + R) / cell; if (!(u >= 0 && v >= 0 && u < n - 1 && v < n - 1)) return 0;
    const i = u | 0, j = v | 0, f = u - i, g = v - j, at = j * n + i;
    return (sum[at] * (1 - f) + sum[at + 1] * f) * (1 - g) + (sum[at + n] * (1 - f) + sum[at + n + 1] * f) * g;
  };
}
