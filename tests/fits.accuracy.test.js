// Saved fits, follows and you-vs-them (progress.js + profilepage.js): numbers and merge rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Progress, freshProgress, mergeProgress, mergePresets, mergeFollows, cleanFit, PRESET_N, FOLLOW_MAX, DEFAULT_LOOK, SLOTS, GEAR, gearById, levelFor, xpToNext } from '../src/progress.js';
import { cardFrom, compareCards, COMPARE, profileModel, profileHTML, followingHTML } from '../src/profilepage.js';

let clock = 1000;
const P = (d) => new Progress(d || null, () => clock);
const xpFor = (L) => { let x = 0; for (let n = 1; n < L; n++) x += xpToNext(n); return x; };
const lvGear = (slot) => GEAR.find((g) => g.slot === slot && g.unlock.level && g.unlock.level > 1);

test('saving a fit stores exactly what you wear, wearing it puts every owned piece back on', () => {
  clock = 1000;
  const p = P({ xp: xpFor(40) });
  const deck = lvGear('deck'), wh = lvGear('wheels');
  assert.ok(p.equip(deck.id) && p.equip(wh.id));
  assert.ok(p.savePreset(1));
  assert.equal(p.preset(0), null);
  const clothes = Object.fromEntries(SLOTS.map((k) => [k, DEFAULT_LOOK[k]]));
  assert.deepEqual(p.preset(1).ids, { ...clothes, deck: deck.id, wheels: wh.id }, 'clothes and board; your skin and hair are not part of a fit');
  assert.equal(p.wearingPreset(), 1);
  p.equip(DEFAULT_LOOK.deck); p.equip(DEFAULT_LOOK.wheels);
  assert.equal(p.wearingPreset(), -1);
  const r = p.wearPreset(1);
  assert.deepEqual(r.changed.sort(), ['deck', 'wheels']); assert.deepEqual(r.locked, []);
  assert.equal(p.look().deck.id, deck.id); assert.equal(p.look().wheels.id, wh.id);
  assert.equal(p.wearingPreset(), 1);
  assert.deepEqual(p.wearPreset(1).changed, [], 'wearing it again changes nothing');
});

test('a fit with gear you no longer own (another device) skips just those pieces', () => {
  const p = P({ presets: [{ ids: { deck: lvGear('deck').id, hat: DEFAULT_LOOK.hat }, t: 5 }] });
  const r = p.wearPreset(0);
  assert.deepEqual(r.locked.map((g) => g.id), [lvGear('deck').id]);
  assert.equal(p.look().deck.id, DEFAULT_LOOK.deck);
});

test('fits outside the 4 slots are refused; clearing leaves a dated marker', () => {
  clock = 50;
  const p = P();
  assert.equal(p.savePreset(PRESET_N), false); assert.equal(p.savePreset(-1), false);
  p.savePreset(2); clock = 60;
  assert.ok(p.clearPreset(2)); assert.equal(p.preset(2), null); assert.deepEqual(p.d.presets[2], { ids: null, t: 60 });
  assert.equal(p.clearPreset(2), false);
});

test('fits merge slot by slot: the newer save or clear wins, junk ids are dropped', () => {
  const a = [{ ids: { deck: 'deck-lime' }, t: 10 }, { ids: { deck: 'deck-lime' }, t: 30 }];
  const b = [{ ids: { deck: 'nope', wheels: 'wheels-white', hat: 'wheels-white' }, t: 20 }, { ids: null, t: 25 }, null, { ids: { shoes: 'shoes-white' }, t: 1 }];
  const m = mergePresets(a, b);
  assert.deepEqual(m[0], { ids: { wheels: 'wheels-white' }, t: 20 }, 'newer b wins; unknown deck and a wheel in the hat slot dropped');
  assert.deepEqual(m[1], { ids: { deck: 'deck-lime' }, t: 30 }, 'a save newer than the clear survives');
  assert.equal(m[2], null); assert.deepEqual(m[3], { ids: { shoes: 'shoes-white' }, t: 1 });
  assert.deepEqual(mergePresets([{ ids: { deck: 'deck-lime' }, t: 9 }], [{ ids: null, t: 10 }])[0], { ids: null, t: 10 }, 'a later clear wins');
  assert.deepEqual(mergePresets([], []), []);
  assert.equal(cleanFit({ deck: 'x' }), null);
  const merged = mergeProgress({ ...freshProgress(), presets: a }, { ...freshProgress(), presets: b });
  assert.deepEqual(merged.presets, m);
});

test('follow / unfollow by name, case-insensitive, newest wins across devices', () => {
  clock = 100;
  const p = P();
  assert.ok(p.follow('Ace_1')); assert.equal(p.follow('ace_1'), false, 'already following (any case)');
  assert.ok(p.isFollowing('ACE_1'));
  assert.equal(p.follow('x'), false, 'bad names refused'); assert.equal(p.follow('<script>'), false);
  assert.ok(p.follow('Bo-B')); assert.deepEqual(p.following(), ['Bo-B', 'Ace_1'], 'newest first');
  assert.ok(p.follow('Ace_1', false)); assert.deepEqual(p.following(), ['Bo-B']);
  // the other device still has Ace_1 followed from before the unfollow: the unfollow wins
  const other = { ...freshProgress(), follows: [{ n: 'Ace_1', t: 100 }] };
  assert.deepEqual(new Progress(mergeProgress(p.d, other)).following(), ['Bo-B']);
  // ...but a fresh follow after the unfollow brings them back
  const later = { ...freshProgress(), follows: [{ n: 'ace_1', t: 9999 }] };
  assert.deepEqual(new Progress(mergeProgress(p.d, later)).following(), ['ace_1', 'Bo-B']);
});

test('follow list is capped at 100', () => {
  const list = Array.from({ length: 130 }, (_, i) => ({ n: `sk${String(i).padStart(3, '0')}`, t: i }));
  const m = mergeFollows(list);
  assert.equal(m.filter((f) => !f.off).length, FOLLOW_MAX);
  assert.equal(m[0].n, 'sk129', 'keeps the newest');
  const p = new Progress({ follows: m });
  assert.equal(p.follow('newbie'), false);
});

test('follows and fits stay private: the public card never carries them', () => {
  const c = cardFrom({ ...freshProgress(), follows: [{ n: 'abc', t: 1 }], presets: [{ ids: { deck: 'deck-lime' }, t: 1 }] });
  assert.equal('follows' in c, false); assert.equal('presets' in c, false);
});

test('you vs them: higher wins each row, bars scale to the leader, tally adds up', () => {
  const me = cardFrom({ xp: xpFor(10), stats: { bestCombo: 12000, distance: 5000, flips: 10 }, parks: ['a', 'b'], stars: { a: ['x', 'y', 'z'] }, done: ['flip-1'] });
  const them = cardFrom({ xp: xpFor(5), stats: { bestCombo: 24000, distance: 5000, flips: 2, grinds: 3 }, parks: 7, stars: 1, done: [] });
  const c = compareCards(me, them, 'kmh');
  assert.equal(c.rows.length, COMPARE.length);
  const row = (l) => c.rows.find((r) => r.label === l);
  assert.deepEqual([row('Level').a, row('Level').b, row('Level').win], [10, 5, 'me']);
  assert.deepEqual([row('Best line').win, row('Best line').pa, row('Best line').pb, row('Best line').fb], ['them', 50, 100, '24,000']);
  assert.equal(row('Distance').win, 'tie'); assert.equal(row('Distance').fa, '5.0 km');
  assert.deepEqual([row('Parks skated').a, row('Parks skated').b, row('Parks skated').win], [2, 7, 'them']);
  assert.deepEqual([row('Park stars').a, row('Park stars').b], [3, 1]);
  assert.deepEqual([row('Trophies').a, row('Trophies').b], [1, 0]);
  assert.equal(row('Grinds').win, 'them'); assert.equal(row('Jams won').win, 'tie'); assert.equal(row('Jams won').pa, 0);
  assert.equal(c.me + c.them + c.ties, COMPARE.length);
  assert.equal(c.me, c.rows.filter((r) => r.a > r.b).length);
  assert.equal(compareCards(me, them, 'mph').rows.find((r) => r.label === 'Distance').fa, '3.1 mi');
});

test('the profile shows the compare and following sections, escaped', () => {
  const me = cardFrom(freshProgress()), them = cardFrom({ xp: 500 });
  const html = profileHTML(profileModel(them, { name: 'R<i>der' }), { compare: compareCards(me, them) });
  assert.match(html, /You vs R&lt;i&gt;der · R&lt;i&gt;der leads/);
  assert.equal((html.match(/class="(me|them|tie)"/g) || []).length, COMPARE.length);
  assert.match(html, /<div class="hd"><b>You<\/b>.*<b>R&lt;i&gt;der<\/b><\/div>/);
  const f = followingHTML(['Ace_1', 'Bo-B']);
  assert.match(f, /Following · 2/); assert.match(f, /data-skater="Ace_1"/);
  assert.match(followingHTML([]), /Follow skaters from their profile/);
});
