// The weather with no signal (src/usual.js, data/usual.json): every real park of the app has a year of it out of NOAA's records, the days are read right,
// and the climates are the real ones: snow lies in Helsinki in January and never in Kona, Jordan is dry all summer, Seattle is wet in winter.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { usualWeather, usualAt, dayThere, DEPTHS, BLOCK } from '../src/usual.js'; import { wanted, rainOf } from '../src/rain.js'; import { snowOf } from '../src/snow.js'; import { PARKS } from '../src/packlist.js'; import { FEATURED } from '../src/featured.js';
const text = readFileSync(new URL('../data/usual.json', import.meta.url), 'utf8'), A = JSON.parse(text), lonOf = (id) => FEATURED.find((f) => f.id === id).lon;
// every block of a whole year at a park, by its own clock
const year = (id) => { const lon = lonOf(id), off = Math.round(lon / 15) * 3600e3, out = []; for (let h = 0; h < 365 * 24; h += BLOCK) { const d = new Date(Date.UTC(2027, 0, 1) + h * 3600e3 - off); out.push({ m: new Date(d.getTime() + off).getUTCMonth(), day: Math.floor(h / 24), ...usualWeather(A[id], d, lon) }); } return out; };

test('every real park in the app has its year, whole and small', () => {
  assert.deepEqual(Object.keys(A).sort(), [...PARKS].sort()); assert.ok(text.length < 1150 * PARKS.length, `${text.length}`);
  for (const id of PARKS) assert.match(A[id], /^([bcdefg][a-j][a-z]){366}$/, id);
});

test('the day and hour are the park\'s own, leap day and New Year too', () => {
  const t = new Date('2027-01-01T23:30:00Z'); assert.deepEqual(dayThere(t, 139.7), { day: 1, hour: 8 }, 'Tokyo is in tomorrow'); assert.deepEqual(dayThere(t, -118.5), { day: 0, hour: 15 });
  assert.equal(dayThere(new Date('2027-12-31T12:00:00Z'), 0).day, 365); assert.equal(dayThere(new Date('2028-02-29T12:00:00Z'), 0).day, 59); assert.equal(dayThere(new Date('2027-03-01T12:00:00Z'), 0).day, 60); assert.equal(dayThere(new Date('2028-01-01T02:00:00Z'), -118).day, 365);
});

test('a day is read as it was written', () => {
  const day = (q) => usualWeather(q.repeat(366), new Date('2027-05-05T12:00:00Z'), 0); assert.deepEqual(day('eaz'), { code: 0, cloud: 10, depth: 0, temp: 27, past: true }); assert.deepEqual(day('gam'), { code: 0, cloud: 88, depth: 0, temp: 1, past: true });
  assert.equal(day('fek').depth, DEPTHS[4] / 100); assert.equal(day('fek').temp, -3); assert.deepEqual(wanted({ live: day('eaz') }), { rain: 0, grey: 0 }); assert.equal(wanted({ live: day('ejk') }).lie, 1); assert.ok(wanted({ live: day('gaz') }).grey > 0.6);
  // a wet day is wet for part of it, more of it the more came down; cold, it is snow
  const share = (q) => { let n = 0; for (let h = 0; h < 8760; h += BLOCK) { const w = usualWeather(q.repeat(366), new Date(Date.UTC(2027, 0, 1, h)), 0); if (w.code) { n++; assert.ok(q[2] >= 'o' ? rainOf(w.code) > 0 && !snowOf(w.code) : snowOf(w.code) > 0 && !rainOf(w.code), q); } } return (n * BLOCK) / 8760; };
  const S = ['bat', 'cat', 'dat', 'bcl', 'ccl', 'dcl'].map(share); [0.2, 0.45, 0.75].forEach((v, i) => { for (const k of [S[i], S[i + 3]]) assert.ok(Math.abs(k - v) < 0.03, `${k} for ${v}`); });
  const a = new Date('2027-05-05T12:10:00Z'), b = new Date('2027-05-05T13:50:00Z'); assert.deepEqual(usualWeather(A.ballard, a, 0), usualWeather(A.ballard, b, 0), 'it does not flicker'); assert.equal(usualWeather(null, a, 0), null);
});

test('the climates are the real ones', () => {
  const Y = Object.fromEntries(PARKS.map((id) => [id, year(id)])), per = (id, f, m) => { const q = Y[id].filter((w) => !m || m.includes(w.m)); return q.filter(f).length / q.length; }, white = (w) => wanted({ live: w }).lie > 0, wet = (w) => rainOf(w.code) > 0 || snowOf(w.code) > 0, warm = (id, m) => { const q = Y[id].filter((w) => w.m === m); return q.reduce((s, w) => s + w.temp, 0) / q.length; };
  assert.ok(per('suvilahti', white, [0]) > 0.9, 'Helsinki is white in January'); assert.equal(per('suvilahti', white, [5, 6, 7]), 0); assert.ok(per('suvilahti', (w) => snowOf(w.code) > 0, [0, 1, 11]) > 0.05);
  for (const id of ['kona', 'venice', 'bondi', 'taghazout', '7hills', 'vanshb', 'jamail']) assert.equal(per(id, (w) => w.depth > 0), 0, id); assert.ok(per('denver', white) > 0.03 && per('denver', white) < 0.2);
  assert.ok(per('7hills', wet, [5, 6, 7]) < 0.015, 'Amman in summer'); assert.ok(per('venice', wet, [5, 6, 7]) < 0.01); assert.ok(per('ballard', wet, [10, 11, 0]) > 2 * per('ballard', wet, [6, 7]), 'Seattle in winter'); assert.ok(per('livi', wet) > 2 * per('venice', wet));
  for (const id of ['bondi', 'monster', 'riverslide', 'vicpark']) assert.ok(warm(id, 0) > warm(id, 6) + 4, id + ' has its summer in January'); for (const id of ['venice', 'denver', 'komazawa', 'malmo', 'suvilahti', 'louisville']) assert.ok(warm(id, 6) > warm(id, 0) + 5, id);
  // most of a year is fit to skate, everywhere
  for (const id of PARKS) { const s = per(id, wet); assert.ok(s < 0.3, `${id} ${s}`); assert.ok(per(id, (w) => wanted({ live: w }).grey < 0.3) > 0.2, id + ' has blue skies'); }
});

test('it is asked for by the park, read once, and a place without one has none', async () => {
  let n = 0; const get = async () => { n++; return n === 1 ? { ok: false } : { ok: true, json: async () => A }; }, date = new Date('2027-01-15T12:00:00Z');
  assert.equal(await usualAt('venice', -118, { date, get }), null, 'no file'); assert.deepEqual(await usualAt('suvilahti', 24.97, { date, get }), usualWeather(A.suvilahti, date, 24.97)); assert.equal(await usualAt('1,2', 0, { date, get }), null); assert.equal(await usualAt('toString', 0, { date, get }), null); assert.equal(n, 2);
});
