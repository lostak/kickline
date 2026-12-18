// Park rank on the recap card (#40), round 2 (Dec 18 2026): ordinals past 10, ties, board size, and the two
// backends that feed parkRank() (guest board on this device, Supabase board deduped to one row per skater).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parkRank } from '../src/rank.js';
import { LocalBackend, CloudBackend } from '../src/net/online.js';

const row = (name, value, you = false) => ({ name, value, you });
const board = (n, youAt, top = 100000, step = 1000) => Array.from({ length: n }, (_, i) => row(i === youAt ? 'You' : 'S' + i, top - i * step, i === youAt));

test('ordinals: 11th–13th, 21st–23rd, 101st, 111th–113th', () => {
  const ord = (pos) => parkRank(board(Math.max(pos, 2), pos - 1, 1e6, 10)).text.split(' ')[0];
  assert.deepEqual([11, 12, 13, 14, 21, 22, 23, 24, 101, 102, 111, 112, 113, 121].map(ord),
    ['11th', '12th', '13th', '14th', '21st', '22nd', '23rd', '24th', '101st', '102nd', '111th', '112th', '113th', '121st']);
});

test('points to pass: one more than the gap, a tie needs exactly 1, thousands separators', () => {
  assert.equal(parkRank([row('Al', 5000), row('You', 5000, true)]).text, '2nd of 2 on the park board · 1 to pass Al');
  assert.equal(parkRank([row('Al', 5001), row('You', 5000, true)]).text, '2nd of 2 on the park board · 2 to pass Al');
  assert.equal(parkRank([row('Big', 2345678), row('You', 1, true), row('Cy', 0)]).text, '2nd of 3 on the park board · 2,345,678 to pass Big');
  // last on a full board of 10
  assert.deepEqual(parkRank(board(10, 9)), { rank: 10, text: '10th of 10 on the park board · 1,001 to pass S8' });
  // top spot shows no "to pass"
  assert.deepEqual(parkRank(board(10, 0)), { rank: 1, text: '1st of 10 on the park board' });
});

test('off the board: exactly at the 10th score needs 1 point; already above it says nothing', () => {
  const rows = board(10, -1, 10000, 500);               // 10th = 5,500
  assert.equal(parkRank(rows, 5500).text, '1 off the top 10 here');
  assert.equal(parkRank(rows, 5499).text, '2 off the top 10 here');
  assert.equal(parkRank(rows, 1).text, '5,500 off the top 10 here');
  assert.equal(parkRank(rows, 5501), null, 'your line beats the 10th (board not refreshed yet): no claim');
  assert.equal(parkRank(rows, -5), null);
  // custom board size
  assert.equal(parkRank(board(5, -1, 1000, 100), 550, 5).text, '51 off the top 5 here');
  assert.equal(parkRank(board(4, -1, 1000, 100), 550, 5), null, 'a board with room on it');
});

test('names pass through untouched (main.js escapes them for the card)', () => {
  assert.equal(parkRank([row('<b>x</b>', 10), row('You', 5, true)]).text, '2nd of 2 on the park board · 6 to pass <b>x</b>');
});

// ---- the boards that feed it ----
function withStorage(fn) {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  return Promise.resolve().then(() => fn(store)).finally(() => { delete globalThis.localStorage; });
}

test('guest board: postLine keeps only your best per park, and a lone guest gets no rank line', () => withStorage(async () => {
  const b = new LocalBackend();
  try {
    await b.postLine('osm:1', 4000);
    await b.postLine('osm:1', 2500);
    await b.postLine('osm:1', 6200);
    await b.postLine('osm:2', 900);
    assert.deepEqual(b.localLines(), { 'osm:1': 6200, 'osm:2': 900 });
    const rows = await b.parkBoard('osm:1');
    assert.equal(rows.length, 1);
    assert.deepEqual([rows[0].value, rows[0].you, rows[0].name], [6200, true, b.profile.skater_name]);
    assert.deepEqual(await b.parkBoard('osm:404'), []);
    assert.equal(parkRank(rows, b.localLines()['osm:1']), null);
    // survives a reload (new backend, same storage)
    const again = new LocalBackend();
    try { assert.deepEqual(again.localLines(), { 'osm:1': 6200, 'osm:2': 900 }); assert.equal(again.profile.id, b.profile.id); } finally { if (again.bc) again.bc.close(); }
  } finally { if (b.bc) b.bc.close(); }
}));

// a fake Supabase query builder that records the query and answers with fixed rows
function fakeClient(data, log) {
  const q = {
    select: (s) => { log.push(['select', s]); return q; },
    eq: (k, v) => { log.push(['eq', k, v]); return q; },
    order: (k, o) => { log.push(['order', k, o.ascending]); return q; },
    limit: (n) => { log.push(['limit', n]); return Promise.resolve({ data, error: null }); },
  };
  return { from: (t) => { log.push(['from', t]); return q; } };
}

test('online board: best row per skater, capped at 10, your row marked, missing profiles named Skater', () => withStorage(async () => {
  const p = (name) => ({ skater_name: name, board_color: '#123456' });
  const data = [
    { user_id: 'u1', score: 12000, profiles: p('Al') },
    { user_id: 'u1', score: 11000, profiles: p('Al') },        // Al's second line: dropped
    { user_id: 'u2', score: 8000, profiles: p('Bo') },
    { user_id: 'me', score: 7500, profiles: p('Me') },
    { user_id: 'me', score: 7000, profiles: p('Me') },
    { user_id: 'u3', score: 3000, profiles: null },
    ...Array.from({ length: 12 }, (_, i) => ({ user_id: 'x' + i, score: 2000 - i, profiles: p('X' + i) })),
  ];
  const log = [];
  const b = new CloudBackend();
  try {
    b.client = fakeClient(data, log);
    b.user = { id: 'me' };
    const rows = await b.parkBoard('osm:55');
    assert.deepEqual(log, [['from', 'scores'], ['select', 'user_id, score, profiles(skater_name, board_color)'], ['eq', 'park_key', 'osm:55'], ['order', 'score', false], ['limit', 60]]);
    assert.equal(rows.length, 10);
    assert.deepEqual(rows.slice(0, 4).map((r) => [r.name, r.value, r.you]), [['Al', 12000, false], ['Bo', 8000, false], ['Me', 7500, true], ['Skater', 3000, false]]);
    assert.equal(rows[3].color, '#ffffff');
    assert.equal(new Set(rows.map((r) => r.user)).size, 10, 'one row per skater');
    assert.deepEqual(parkRank(rows, 7500), { rank: 3, text: '3rd of 10 on the park board · 501 to pass Bo' });
    // signed out: nobody is "you"; your device best decides the "off the top 10" line
    b.user = null;
    const guest = await b.parkBoard('osm:55');
    assert.ok(guest.every((r) => !r.you));
    assert.equal(parkRank(guest, 1990).text, '6 off the top 10 here');   // 10th = x5 at 1,995: 1,995 − 1,990 + 1
  } finally { if (b.bc) b.bc.close(); }
}));
