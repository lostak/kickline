// The weather a real park had on every day of one year, for when nobody can say what it is there now (no signal, or the weather service is out):
// writes data/usual.json from NOAA's Global Historical Climatology Network, daily (public domain), the station nearest to the park.
//   node scripts/usual.mjs
// A day is three letters: what fell (a none, b a little, c some, d a lot), how deep the snow lay (a none .. j), how warm it got (a letter for two degrees,
// m is 0 to 2 C); and for a dry day how clear it was, from how far apart day and night were: e clear, f some cloud, g grey, in place of a.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { DEPTHS } from '../src/usual.js';
// park: [station, year, a station and year for the warmth where that one has gaps]
const FROM = {
  venice: ['USC00049152', 2024], stoner: ['USC00049152', 2024], vanshb: ['USW00093184', 2020], lincoln: ['USC00356366', 2022], ballard: ['USW00094290', 2024], hastings: ['CAN01108824', 2024], denver: ['USC00052223', 2025], jamail: ['USW00012918', 2024],
  louisville: ['USW00093821', 2024], kona: ['USW00053860', 2024], pier62: ['USW00094728', 2024], livi: ['UKE00105888', 2024], bordeaux: ['FR000007510', 2021], malmo: ['SWE00137494', 2023], suvilahti: ['FIE00142080', 2024], taghazout: ['MOM00060220', 2020, ['MOM00060220', 2025]],
  '7hills': ['JOM00040265', 2019], komazawa: ['JA000047662', 2019, ['JA000047670', 2025]], monster: ['ASN00066124', 2024], bondi: ['ASN00066037', 2023], riverslide: ['ASN00086038', 2020], prado: ['FR000007650', 2023], faelled: ['SWE00137534', 2023], madridrio: ['SPE00120296', 2023], lauridsen: ['USW00014933', 2024], rom: ['UKE00107650', 2024], plainpalais: ['SZ000008440', 2024], petrusse: ['GME00127246', 2024], cunningham: ['USW00023293', 2024], vicpark: ['NZM00093110', 2022, ['NZM00093110', 2025]],
  potrero: ['USW00023272', 2022], encinitas: ['USW00003177', 2021], marbella: ['SPE00155991', 2023], maroubra: ['ASN00066037', 2024], eastcoast: ['SNM00048698', 2015], wanaka: ['GSOD:93831099999', 2023], reyes: ['CIM00085577', 2019], maloof: ['SF000068438', 2016],
  etnies: ['USW00093184', 2023], garvanza: ['USW00093134', 2023], derby: ['USW00023277', 2023], stockwell: ['UKE00107650', 2023], saughton: ['UKE00105888', 2023], seylynn: ['CAN01108446', 2023], mellow: ['GME00127930', 2023],
};
const TMP = process.env.GHCN || '/tmp/ghcn'; mkdirSync(TMP, { recursive: true });
const days = Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(5, 10).replace('-', ''));
// (New Zealand's south gives the daily network next to nothing: Queenstown is in NOAA's Global Summary of the Day, in inches and Fahrenheit)
function summary(id, year) {
  const f = `${TMP}/${id}-${year}.csv`; if (!existsSync(f)) execFileSync('curl', ['-sSf', '-m', '100', '-o', f, `https://noaa-gsod-pds.s3.amazonaws.com/${year}/${id}.csv`]);
  const rows = readFileSync(f, 'utf8').trim().split('\n').map((l) => l.slice(1, l.lastIndexOf('"')).split('","').map((v) => v.trim())), at = (n) => rows[0].indexOf(n), C = (v) => ((v - 32) * 5) / 9, out = {};
  for (const r of rows.slice(1)) { const q = out[r[at('DATE')].slice(5).replace('-', '')] = {}, hi = +r[at('MAX')], lo = +r[at('MIN')], mm = +r[at('PRCP')]; if (hi < 900) q.TMAX = C(hi); if (lo < 900) q.TMIN = C(lo); if (mm < 90) q.PRCP = mm * 25.4; } return out;
}
function read(id, year) {
  if (id.startsWith('GSOD:')) return summary(id.slice(5), year);
  const f = `${TMP}/${id}.csv`; if (!existsSync(f)) execFileSync('curl', ['-sSf', '-m', '100', '-o', f, `https://noaa-ghcn-pds.s3.amazonaws.com/csv/by_station/${id}.csv`]);
  const out = {}; for (const l of readFileSync(f, 'utf8').split('\n')) { const [, d, el, v, , bad] = l.split(','); if (d && d.startsWith(String(year)) && !bad && /^(PRCP|SNWD|TMAX|TMIN)$/.test(el)) (out[d.slice(4)] ||= {})[el] = Number(v) / 10; } return out;
}
const near = (D, i, el) => { for (let k = 0; k < 40; k++) for (const s of [-k, k]) { const v = D[days[(i + s + 366) % 366]]; if (v && Number.isFinite(v[el])) return v[el]; } return null; };
const out = {}; for (const [park, [id, year, warm]] of Object.entries(FROM)) {
  const D = read(id, year), T = warm ? read(...warm) : D, range = days.map((_, i) => near(T, i, 'TMAX') - near(T, i, 'TMIN')); let s = '', wet = 0, white = 0, sum = 0;
  days.forEach((d, i) => {
    const q = D[d] || (d === '0229' && D['0228']) || {}, mm = q.PRCP || 0, hi = near(T, i, 'TMAX'), cm = (q.SNWD || 0) * 1; let m = 0; for (let k = -15; k <= 15; k++) m += range[(i + k + 366) % 366] / 31;
    const sky = range[i] > m * 1.04 ? 'e' : range[i] > m * 0.72 ? 'f' : 'g', fell = mm < 0.3 ? sky : mm < 2.5 ? 'b' : mm < 10 ? 'c' : 'd'; let k = 0; while (k < DEPTHS.length - 1 && cm >= DEPTHS[k + 1]) k++;
    s += fell + String.fromCharCode(97 + k) + String.fromCharCode(97 + Math.max(0, Math.min(25, 12 + Math.floor(hi / 2)))); wet += mm >= 0.3; white += k > 0; sum += mm;
  });
  out[park] = s; console.log(park, id, year, `${wet} wet days, ${Math.round(sum)} mm, ${white} days of snow lying, warmest ${Math.max(...days.map((_, i) => near(T, i, 'TMAX')))}`);
}
writeFileSync(new URL('../data/usual.json', import.meta.url), JSON.stringify(out));
