// Profile page numbers (src/profilepage.js) and the best-lines reel in progress.js: what the page
// shows must be exactly what you did, and the public card must never carry where you skate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Progress, mergeProgress, mergeTop, TOP_N, xpToNext, GEAR } from '../src/progress.js';
import { cardFrom, profileModel, profileHTML, titleFor, fmtDist, fmtTime, ownedGear, lookOf, parseSkaterHash, skaterLink } from '../src/profilepage.js';

let clock = 1_766_000_000_000;
const now = () => (clock += 60_000);

test('best lines: keeps the 5 biggest banked combos (1,000+), with tricks, park and trick count', () => {
  const p = new Progress(null, now);
  for (const v of [900, 1500, 4200, 2600, 12000, 3100, 8800, 1200]) p.combo(v, { label: `line ${v}`, park: 'Coleman', count: 3 });
  assert.deepEqual(p.d.top.map((h) => h.v), [12000, 8800, 4200, 3100, 2600]);
  assert.equal(p.d.top[0].l, 'line 12000'); assert.equal(p.d.top[0].p, 'Coleman'); assert.equal(p.d.top[0].n, 3);
  assert.equal(p.d.stats.combos, 8); assert.equal(p.d.stats.points, 900 + 1500 + 4200 + 2600 + 12000 + 3100 + 8800 + 1200);
  assert.equal(p.d.stats.bestCombo, 12000);
  // a combo without info (old callers) still counts but adds no highlight
  p.combo(50000); assert.equal(p.d.top[0].v, 12000); assert.equal(p.d.stats.bestCombo, 50000);
});

test('best lines merge between this device and the account without duplicates or loss', () => {
  const a = [{ v: 5000, l: 'a', p: 'X', n: 2, t: 1 }, { v: 3000, l: 'b', p: 'X', n: 2, t: 2 }];
  const b = [{ v: 5000, l: 'a', p: 'X', n: 2, t: 1 }, { v: 9000, l: 'c', p: 'Y', n: 4, t: 3 }, { v: 100, t: 4 }, null];
  assert.deepEqual(mergeTop(a, b).map((h) => h.v), [9000, 5000, 3000, 100]);
  const many = Array.from({ length: 12 }, (_, i) => ({ v: 1000 + i, t: i }));
  assert.equal(mergeTop(many).length, TOP_N);
  assert.equal(mergeTop([{ v: 2000, l: 'x'.repeat(500), p: 'y'.repeat(200), t: 1 }])[0].l.length, 120);
  const m = mergeProgress({ xp: 10, top: a }, { xp: 20, top: b });
  assert.deepEqual(m.top.map((h) => h.v), [9000, 5000, 3000, 100]);
  assert.deepEqual(mergeProgress({ xp: 1 }, { xp: 2 }).top, []);
});

test('the public card counts parks and stars but never lists the parks', () => {
  const p = new Progress(null, now);
  p.visit('way/1'); p.visit('way/2'); p.visit('city:vert');
  p.star('way/1', 'g1'); p.star('way/1', 'g2'); p.star('way/1', 'g3'); p.star('way/2', 'g1');
  const c = cardFrom(p.d);
  assert.equal(c.parks, 3); assert.equal(c.stars, 4); assert.equal(c.fullParks, 1);
  assert.ok(!JSON.stringify(c).includes('way/1'), 'park ids leak into the card');
  // a server card with counts already made passes straight through
  assert.deepEqual(cardFrom({ xp: 5, parks: 7, stars: 9, fullParks: 2 }).parks, 7);
  assert.equal(cardFrom({ stars: 9 }).stars, 9);
});

test('profile numbers: level, title, career stats and records are exact', () => {
  const p = new Progress(null, now);
  p.d.xp = xpToNext(1) + xpToNext(2) + xpToNext(3) + xpToNext(4) + 100;   // level 5 and 100 in
  Object.assign(p.d.stats, { distance: 12345, flips: 321, grinds: 45, grindTime: 754, manualTime: 59, grabs: 12, perfect: 7, dailies: 3, sessions: 2, jamsWon: 1, bails: 66, bestSpin: 540, bestHeight: 3.46, bestCombo: 41250, combos: 80, points: 250000 });
  p.d.done = ['first-push', 'flip-1'];
  const m = profileModel(cardFrom(p.d), { name: 'Rad_1' });
  assert.equal(m.level, 5); assert.equal(m.title, 'Local'); assert.equal(m.into, 100); assert.equal(m.need, xpToNext(5));
  assert.equal(m.pct, Math.round(100 * 100 / xpToNext(5)));
  const S = Object.fromEntries(m.stats), R = Object.fromEntries(m.records);
  assert.equal(S.Distance, '12.3 km'); assert.equal(S['Flip tricks'], '321'); assert.equal(S['On rails'], '12:34');
  assert.equal(S.Manuals, '0:59'); assert.equal(S.Points, '250,000'); assert.equal(S.Bails, '66');
  assert.equal(R['Best line'], '41,250'); assert.equal(R['Biggest spin'], '540°'); assert.equal(R['Biggest air'], '3.5 m');
  assert.equal(m.achDone, 2);
  // imperial
  const mi = profileModel(cardFrom(p.d), {}, 'mph');
  assert.equal(Object.fromEntries(mi.stats).Distance, '7.7 mi'); assert.equal(Object.fromEntries(mi.records)['Biggest air'], '11.4 ft');
});

test('formatters and titles', () => {
  assert.equal(fmtDist(0), '0.0 km'); assert.equal(fmtDist(250000), '250 km'); assert.equal(fmtDist(1609.344, 'mph'), '1.0 mi');
  assert.equal(fmtTime(3725), '1 h 02 m'); assert.equal(fmtTime(5), '0:05');
  assert.equal(titleFor(1), 'Grom'); assert.equal(titleFor(4), 'Grom'); assert.equal(titleFor(19), 'Ripper'); assert.equal(titleFor(40), 'Icon');
});

test('gear owned and the fit come from level and trophies, the same rules as the Locker', () => {
  const p = new Progress(null, now);
  const card = cardFrom(p.d);
  const mine = GEAR.filter((g) => p.unlocked(g)).map((g) => g.id).sort();
  assert.deepEqual(ownedGear(card).map((g) => g.id).sort(), mine);
  // a look naming gear you don't own falls back to the starter piece (like Progress.look)
  card.look.deck = 'deck-legend';
  assert.equal(lookOf(card).deck.id, 'deck-lime');
  card.done.push('flip-100'); card.look.deck = 'deck-checker';
  assert.equal(lookOf(card).deck.id, 'deck-checker');
});

test('the page escapes names and lists every best line', () => {
  const p = new Progress(null, now);
  p.combo(5000, { label: 'Kickflip + <b>Smith</b>', park: 'Coleman', count: 2 });
  const html = profileHTML(profileModel(cardFrom(p.d), { name: '<script>x</script>', color: 'red;}' }));
  assert.ok(!html.includes('<script>x'), 'name not escaped');
  assert.ok(html.includes('Kickflip + &lt;b&gt;Smith&lt;/b&gt;'));
  assert.ok(html.includes('5,000'));
  assert.ok(html.includes('color:#c8ff2e'), 'bad colour falls back');
});

test('#skater/NAME links', () => {
  assert.equal(parseSkaterHash('#skater/Rad_1'), 'Rad_1');
  assert.equal(parseSkaterHash('#skater/a'), null);
  assert.equal(parseSkaterHash('#skater/bad%20name'), null);
  assert.equal(parseSkaterHash('#party/ABC'), null);
  assert.equal(skaterLink('https://lostak.github.io/kickline/#city', 'Rad_1'), 'https://lostak.github.io/kickline/#skater/Rad_1');
});
