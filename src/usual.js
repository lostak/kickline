// The weather at a real park when nobody can say what it is there now: what it was on this day in a year gone by, at the nearest weather station
// (data/usual.json, out of NOAA's daily records; scripts/usual.mjs). So Helsinki has its snow and Seattle its rain with no signal at all. Pure
// (tests/usual.accuracy.test.js); main.js asks for it when rain.js fetchWeather came back with nothing.
export const DEPTHS = [0, 0.4, 2, 4, 7, 11, 16, 25, 40, 60];      // cm of snow lying, by letter
export const BLOCK = 2;                                            // h: it rains or it doesn't for so long
const SHARE = { b: 0.2, c: 0.45, d: 0.75 }, CODE = { b: [51, 71], c: [61, 73], d: [65, 75] }, CLOUD = { e: 10, f: 50, g: 88 };
const hash = (a, b) => { let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663); h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** The day there: its number in a leap year, 0..365, and the hour, by the sun */
export function dayThere(date, lon) { const t = new Date(date.getTime() + Math.round(lon / 15) * 3600e3); return { day: Math.round((Date.UTC(2024, t.getUTCMonth(), t.getUTCDate()) - Date.UTC(2024, 0, 1)) / 864e5), hour: t.getUTCHours() }; }
/** As fetchWeather gives it: { code, cloud, depth, temp, past: true }, or null. days: a park's letters */
export function usualWeather(days, date, lon) {
  if (!days) return null; const { day, hour } = dayThere(date, lon), q = days.slice(day * 3, day * 3 + 3); if (q.length < 3) return null;
  const k = q[0], cm = DEPTHS[q.charCodeAt(1) - 97] || 0, temp = (q.charCodeAt(2) - 97 - 12) * 2 + 1, block = Math.floor(hour / BLOCK), falls = k in SHARE && hash(day, block + 100) < SHARE[k];
  return { code: falls ? CODE[k][temp <= 2 ? 1 : 0] : 0, cloud: k in SHARE ? (falls ? 100 : 55 + Math.round(40 * hash(day, block + 7))) : CLOUD[k] ?? 0, depth: cm / 100, temp, past: true };
}
let all = null;
/** ... at one of the real parks, by its name in the game; null at any other place */
export async function usualAt(id, lon, { date = new Date(), get = fetch } = {}) {
  all ||= get(new URL('../data/usual.json', import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null); const A = await all; if (!A) { all = null; return null; }
  return Object.hasOwn(A, id) ? usualWeather(A[id], date, lon) : null;
}
